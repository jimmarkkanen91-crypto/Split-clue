import { describe, expect, it } from 'vitest';
import type { QuizPack } from '../quiz/types.js';
import { BASE_POINTS, Game, MAX_TIME_BONUS, type GameOptions, type Shuffle } from './game.js';

// Keeps the original order, so tests know which question and fragments come first.
const noShuffle: Shuffle = (items) => [...items];

const pack: QuizPack = {
  id: 'test',
  title: 'Test',
  description: '',
  questions: ['Paris', 'Mars', 'Banana'].map((answer, i) => ({
    id: `q${i + 1}`,
    prompt: `Question ${i + 1}?`,
    answer,
    alternatives: [],
    fragments: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'],
  })),
};

const players = [
  { id: 'a', nickname: 'Sara' },
  { id: 'b', nickname: 'Omar' },
];

const START = 1_000_000;
const SECOND = 1000;

function newGame(options: GameOptions = {}) {
  return new Game(pack, players, START, { shuffle: noShuffle, roundSeconds: 60, ...options });
}

describe('Game setup', () => {
  it('starts round 1 straight away', () => {
    const game = newGame();

    expect(game.state(START)).toMatchObject({
      phase: 'round',
      round: 1,
      totalRounds: 3,
      prompt: 'Question 1?',
      remainingMs: 60 * SECOND,
      score: 0,
      lastResult: null,
    });
  });

  it('limits the number of rounds to the questions in the pack', () => {
    expect(newGame({ rounds: 10 }).state(START).totalRounds).toBe(3);
    expect(newGame({ rounds: 2 }).state(START).totalRounds).toBe(2);
    expect(newGame({ rounds: 0 }).state(START).totalRounds).toBe(1);
  });

  it('splits the fragments between the players', () => {
    const game = newGame();

    expect(game.fragmentsFor('a')).toEqual(['c1', 'c3', 'c5']);
    expect(game.fragmentsFor('b')).toEqual(['c2', 'c4', 'c6']);
    expect(game.fragmentsFor('stranger')).toEqual([]);
  });

  it('never puts fragments or the answer in the shared state', () => {
    const json = JSON.stringify(newGame().state(START));

    expect(json).not.toContain('c1');
    expect(json).not.toContain('Paris');
  });

  it('throws without players', () => {
    expect(() => new Game(pack, [], START)).toThrow();
  });
});

describe('Game.submitAnswer', () => {
  it('ends the round with points for a correct answer', () => {
    const game = newGame();

    const result = game.submitAnswer('b', ' paris ', START + 30 * SECOND);

    expect(result).toEqual({
      ok: true,
      data: {
        round: 1,
        prompt: 'Question 1?',
        correct: true,
        answer: 'paris',
        answeredBy: 'Omar',
        correctAnswer: 'Paris',
        points: BASE_POINTS + MAX_TIME_BONUS / 2,
      },
    });
    expect(game.state(START).phase).toBe('result');
    expect(game.state(START).score).toBe(BASE_POINTS + MAX_TIME_BONUS / 2);
  });

  it('gives the full time bonus for an instant answer', () => {
    const game = newGame();

    const result = game.submitAnswer('a', 'Paris', START);

    expect(result.ok && result.data.points).toBe(BASE_POINTS + MAX_TIME_BONUS);
  });

  it('gives no time bonus when the timer is off', () => {
    const game = newGame({ roundSeconds: null });

    const result = game.submitAnswer('a', 'Paris', START + 999 * SECOND);

    expect(game.state(START).remainingMs).toBeNull();
    expect(result.ok && result.data.points).toBe(BASE_POINTS);
  });

  it('ends the round with 0 points for a wrong answer', () => {
    const game = newGame();

    const result = game.submitAnswer('a', 'London', START);

    expect(result.ok && result.data).toMatchObject({ correct: false, points: 0 });
    expect(game.state(START).lastResult?.correctAnswer).toBe('Paris');
  });

  it('accepts only one answer per round', () => {
    const game = newGame();
    game.submitAnswer('a', 'London', START);

    expect(game.submitAnswer('b', 'Paris', START)).toEqual({ ok: false, error: 'WRONG_PHASE' });
    expect(game.state(START).score).toBe(0);
  });

  it.each([
    ['', 'empty'],
    ['   ', 'only spaces'],
    ['x'.repeat(101), 'too long'],
    [42, 'a number'],
  ])('rejects an invalid answer (%j, %s) and keeps the round open', (answer) => {
    const game = newGame();

    expect(game.submitAnswer('a', answer, START)).toEqual({ ok: false, error: 'INVALID_ANSWER' });
    expect(game.state(START).phase).toBe('round');
  });

  it('rejects answers from players who are not in the game', () => {
    expect(newGame().submitAnswer('stranger', 'Paris', START)).toEqual({
      ok: false,
      error: 'NOT_IN_ROOM',
    });
  });

  it('treats an answer after the deadline as time up', () => {
    const game = newGame();

    expect(game.submitAnswer('a', 'Paris', START + 60 * SECOND)).toEqual({
      ok: false,
      error: 'TIME_UP',
    });
    expect(game.state(START).lastResult).toMatchObject({ correct: false, answer: null, points: 0 });
  });
});

describe('Game.timeUp', () => {
  it('does nothing before the deadline', () => {
    const game = newGame();

    expect(game.timeUp(START + 59 * SECOND)).toBeNull();
    expect(game.state(START).phase).toBe('round');
  });

  it('ends the round without points at the deadline', () => {
    const game = newGame();

    const result = game.timeUp(START + 60 * SECOND);

    expect(result).toMatchObject({ correct: false, answer: null, answeredBy: null, points: 0 });
    expect(game.state(START).phase).toBe('result');
  });

  it('never ends a round without a timer', () => {
    expect(newGame({ roundSeconds: null }).timeUp(START + 10_000 * SECOND)).toBeNull();
  });
});

describe('Game.next', () => {
  it('is only allowed after a round result', () => {
    expect(newGame().next(START)).toEqual({ ok: false, error: 'WRONG_PHASE' });
  });

  it('starts the next round with a new question and a fresh timer', () => {
    const game = newGame();
    game.submitAnswer('a', 'Paris', START);

    const later = START + 5 * SECOND;
    expect(game.next(later)).toEqual({ ok: true, data: 'round' });
    expect(game.state(later)).toMatchObject({
      phase: 'round',
      round: 2,
      prompt: 'Question 2?',
      remainingMs: 60 * SECOND,
      lastResult: null,
    });
    expect(game.fragmentsFor('a')).toHaveLength(3);
  });

  it('finishes after the last round with the full history and total score', () => {
    const game = newGame();
    game.submitAnswer('a', 'Paris', START);
    game.next(START);
    game.submitAnswer('a', 'Wrong', START);
    game.next(START);
    game.submitAnswer('b', 'Banana', START);

    expect(game.next(START)).toEqual({ ok: true, data: 'finished' });

    const state = game.state(START);
    expect(state.phase).toBe('finished');
    expect(state.score).toBe(2 * (BASE_POINTS + MAX_TIME_BONUS));
    expect(state.history.map((round) => round.correct)).toEqual([true, false, true]);
    expect(game.fragmentsFor('a')).toEqual([]);
  });
});

describe('Game.removePlayer', () => {
  it('stops the player from answering and gives them no fragments next round', () => {
    const game = newGame();
    game.removePlayer('b');

    expect(game.submitAnswer('b', 'Paris', START)).toEqual({ ok: false, error: 'NOT_IN_ROOM' });

    game.submitAnswer('a', 'Paris', START);
    game.next(START);
    expect(game.fragmentsFor('a')).toHaveLength(6);
    expect(game.fragmentsFor('b')).toEqual([]);
  });
});
