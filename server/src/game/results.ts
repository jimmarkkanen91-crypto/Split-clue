import type { Game } from './game.js';

export interface FinishedRound {
  /** The question id from the quiz content, for example "paris". */
  questionId: string;
  roundNumber: number;
  answer: string | null;
  correct: boolean;
  points: number;
}

export interface FinishedGame {
  roomCode: string;
  packId: string;
  startedAt: Date;
  finishedAt: Date;
  totalScore: number;
  nicknames: string[];
  rounds: FinishedRound[];
}

/** Where finished games are stored. */
export interface GameResultStore {
  save(game: FinishedGame): Promise<void>;
}

export class NoopGameResultStore implements GameResultStore {
  async save(): Promise<void> {
    // Without a database, results are only shown on the final score screen.
  }
}

export function toFinishedGame(roomCode: string, game: Game, finishedAt: number): FinishedGame {
  return {
    roomCode,
    packId: game.packId,
    startedAt: new Date(game.startedAt),
    finishedAt: new Date(finishedAt),
    totalScore: game.totalScore,
    nicknames: game.allNicknames(),
    rounds: game.records().map(({ questionId, result }) => ({
      questionId,
      roundNumber: result.round,
      answer: result.answer,
      correct: result.correct,
      points: result.points,
    })),
  };
}
