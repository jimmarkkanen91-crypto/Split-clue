import { describe, expect, it } from 'vitest';
import type { QuizPack } from '../quiz/types.js';
import { BASE_POINTS, Game, MAX_TIME_BONUS } from './game.js';
import { toFinishedGame } from './results.js';

const pack: QuizPack = {
  id: 'test',
  title: 'Test',
  description: '',
  questions: [
    { id: 'paris', prompt: 'City?', answer: 'Paris', alternatives: [], fragments: ['a', 'b'] },
    { id: 'mars', prompt: 'Planet?', answer: 'Mars', alternatives: [], fragments: ['c', 'd'] },
  ],
};

const START = 1_000_000;

describe('toFinishedGame', () => {
  it('describes a finished game, including players who left', () => {
    const game = new Game(
      pack,
      [
        { id: 'a', nickname: 'Sara' },
        { id: 'b', nickname: 'Omar' },
      ],
      START,
      { shuffle: (items) => [...items], roundSeconds: 60 },
    );
    game.submitAnswer('a', 'Paris', START);
    game.next(START);
    game.removePlayer('b');
    game.submitAnswer('a', 'Venus', START);
    game.next(START);

    const finished = toFinishedGame('ABCDE', game, START + 5000);

    expect(finished).toEqual({
      roomCode: 'ABCDE',
      packId: 'test',
      startedAt: new Date(START),
      finishedAt: new Date(START + 5000),
      totalScore: BASE_POINTS + MAX_TIME_BONUS,
      nicknames: ['Sara', 'Omar'],
      rounds: [
        {
          questionId: 'paris',
          roundNumber: 1,
          answer: 'Paris',
          correct: true,
          points: BASE_POINTS + MAX_TIME_BONUS,
        },
        { questionId: 'mars', roundNumber: 2, answer: 'Venus', correct: false, points: 0 },
      ],
    });
  });

  it('keeps question ids out of the state that is sent to clients', () => {
    const game = new Game(pack, [{ id: 'a', nickname: 'Sara' }], START, {
      shuffle: (items) => [...items],
    });
    game.submitAnswer('a', 'Paris', START);
    game.next(START);
    game.submitAnswer('a', 'Mars', START);
    game.next(START);

    const json = JSON.stringify(game.state(START));

    expect(json).not.toContain('"paris"');
    expect(json).not.toContain('"mars"');
  });
});
