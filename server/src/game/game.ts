import { randomInt } from 'node:crypto';
import type { ErrorCode, GamePhase, GameState, Result, RoundResultState } from '../events.js';
import { isCorrectAnswer } from '../quiz/answers.js';
import { assignFragments } from '../quiz/fragments.js';
import type { Question, QuizPack } from '../quiz/types.js';

export const DEFAULT_ROUNDS = 5;
export const DEFAULT_ROUND_SECONDS = 90;
export const BASE_POINTS = 100;
export const MAX_TIME_BONUS = 50;
export const ANSWER_MAX_LENGTH = 100;

export type Shuffle = <T>(items: readonly T[]) => T[];

/** Fisher-Yates with a cryptographic random source. */
export const cryptoShuffle: Shuffle = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export interface GamePlayer {
  id: string;
  nickname: string;
}

/** A round result together with its question. Server side only: question ids can reveal answers. */
export interface RoundRecord {
  questionId: string;
  result: RoundResultState;
}

export interface GameOptions {
  rounds?: number;
  /** null turns the timer off, so teams can take the time they need. */
  roundSeconds?: number | null;
  shuffle?: Shuffle;
}

interface Round {
  question: Question;
  startedAt: number;
  endsAt: number | null;
  fragments: Map<string, string[]>;
}

const ok = <T>(data: T): Result<T> => ({ ok: true, data });
const fail = <T>(error: ErrorCode): Result<T> => ({ ok: false, error });

/**
 * One game in one room. Pure logic: the caller passes in the current time,
 * which keeps the class deterministic and easy to test.
 */
export class Game {
  private readonly questions: Question[];
  private readonly roundSeconds: number | null;
  private readonly shuffle: Shuffle;
  private readonly nicknames: Map<string, string>;
  private playerIds: string[];
  readonly packId: string;
  readonly startedAt: number;

  private phase: GamePhase = 'round';
  private roundIndex = -1;
  private current: Round | null = null;
  private score = 0;
  private readonly history: RoundRecord[] = [];

  /** Creates the game and starts round 1. */
  constructor(
    pack: QuizPack,
    players: readonly GamePlayer[],
    now: number,
    options: GameOptions = {},
  ) {
    if (players.length === 0) throw new Error('A game needs at least one player');
    if (pack.questions.length === 0) throw new Error('A game needs at least one question');

    this.packId = pack.id;
    this.startedAt = now;

    this.shuffle = options.shuffle ?? cryptoShuffle;
    this.roundSeconds =
      options.roundSeconds === undefined ? DEFAULT_ROUND_SECONDS : options.roundSeconds;

    const rounds = Math.min(Math.max(options.rounds ?? DEFAULT_ROUNDS, 1), pack.questions.length);
    this.questions = this.shuffle(pack.questions).slice(0, rounds);

    this.nicknames = new Map(players.map((player) => [player.id, player.nickname]));
    this.playerIds = players.map((player) => player.id);

    this.startNextRound(now);
  }

  get currentPhase(): GamePhase {
    return this.phase;
  }

  get players(): readonly string[] {
    return this.playerIds;
  }

  /** When the running round times out, or null if there is no timer or no running round. */
  get roundEndsAt(): number | null {
    return this.phase === 'round' ? (this.current?.endsAt ?? null) : null;
  }

  get roundNumber(): number {
    return this.roundIndex + 1;
  }

  fragmentsFor(playerId: string): string[] {
    if (this.phase !== 'round') return [];
    return this.current?.fragments.get(playerId) ?? [];
  }

  /** The team's single answer for the round. The first answer ends the round. */
  submitAnswer(playerId: string, rawAnswer: unknown, now: number): Result<RoundResultState> {
    if (this.phase !== 'round' || !this.current) return fail('WRONG_PHASE');
    if (!this.playerIds.includes(playerId)) return fail('NOT_IN_ROOM');

    // Arrived after the deadline but before the server timer fired: count it as time up.
    if (this.current.endsAt !== null && now >= this.current.endsAt) {
      this.finishRound(null, null, now);
      return fail('TIME_UP');
    }

    if (typeof rawAnswer !== 'string') return fail('INVALID_ANSWER');
    const answer = rawAnswer.trim();
    if (!answer || answer.length > ANSWER_MAX_LENGTH) return fail('INVALID_ANSWER');

    return ok(this.finishRound(answer, playerId, now));
  }

  /** Ends the round if its time is up. Returns the result, or null if nothing changed. */
  timeUp(now: number): RoundResultState | null {
    if (this.phase !== 'round' || !this.current) return null;
    if (this.current.endsAt === null || now < this.current.endsAt) return null;
    return this.finishRound(null, null, now);
  }

  /** Moves from a round result to the next round, or to the final score after the last one. */
  next(now: number): Result<GamePhase> {
    if (this.phase !== 'result') return fail('WRONG_PHASE');

    if (this.roundIndex + 1 >= this.questions.length) {
      this.phase = 'finished';
      this.current = null;
    } else {
      this.startNextRound(now);
    }
    return ok(this.phase);
  }

  /** A player who leaves keeps their place in the history, but gets no more fragments. */
  removePlayer(playerId: string): void {
    this.playerIds = this.playerIds.filter((id) => id !== playerId);
  }

  get totalScore(): number {
    return this.score;
  }

  /** Everyone who played, including players who left during the game. */
  allNicknames(): string[] {
    return [...this.nicknames.values()];
  }

  records(): RoundRecord[] {
    return [...this.history];
  }

  state(now: number): GameState {
    const round = this.current;
    const lastResult = this.history.at(-1)?.result ?? null;

    return {
      phase: this.phase,
      round: this.roundNumber,
      totalRounds: this.questions.length,
      prompt: round?.question.prompt ?? lastResult?.prompt ?? '',
      remainingMs:
        this.phase === 'round' && round?.endsAt != null ? Math.max(0, round.endsAt - now) : null,
      roundSeconds: this.roundSeconds,
      score: this.score,
      lastResult: this.phase === 'round' ? null : lastResult,
      history: this.phase === 'finished' ? this.history.map((record) => record.result) : [],
    };
  }

  private startNextRound(now: number): void {
    this.roundIndex += 1;
    const question = this.questions[this.roundIndex];

    // New player order each round, so the same player does not always get the same share.
    const fragments = assignFragments(
      this.shuffle(question.fragments),
      this.shuffle(this.playerIds),
    );

    this.current = {
      question,
      startedAt: now,
      endsAt: this.roundSeconds === null ? null : now + this.roundSeconds * 1000,
      fragments,
    };
    this.phase = 'round';
  }

  private finishRound(
    answer: string | null,
    playerId: string | null,
    now: number,
  ): RoundResultState {
    const round = this.current!;
    const correct = answer !== null && isCorrectAnswer(answer, round.question);
    const points = correct ? BASE_POINTS + this.timeBonus(round, now) : 0;

    const result: RoundResultState = {
      round: this.roundNumber,
      prompt: round.question.prompt,
      correct,
      answer,
      answeredBy: playerId ? (this.nicknames.get(playerId) ?? null) : null,
      correctAnswer: round.question.answer,
      points,
    };

    this.score += points;
    this.history.push({ questionId: round.question.id, result });
    this.phase = 'result';
    return result;
  }

  /** Up to MAX_TIME_BONUS extra points for answering early. No bonus without a timer. */
  private timeBonus(round: Round, now: number): number {
    if (round.endsAt === null) return 0;
    const total = round.endsAt - round.startedAt;
    const left = Math.max(0, round.endsAt - now);
    return Math.floor((MAX_TIME_BONUS * left) / total);
  }
}
