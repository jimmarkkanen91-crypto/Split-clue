import { describe, expect, it } from 'vitest';
import { containsAnswer, isCorrectAnswer, normalizeAnswer } from './answers.js';
import type { Question } from './types.js';

const question: Question = {
  id: 'telephone',
  prompt: 'Which invention is this?',
  answer: 'Telephone',
  alternatives: ['Phone'],
  fragments: [],
};

describe('normalizeAnswer', () => {
  it.each([
    ['Paris', 'paris'],
    ['  PARIS  ', 'paris'],
    ['The  Eiffel-tower!', 'eiffel tower'],
    ['Malmö', 'malmo'],
    ['an apple', 'apple'],
    ['A', 'a'],
  ])('normalizes %j to %j', (input, expected) => {
    expect(normalizeAnswer(input)).toBe(expected);
  });
});

describe('isCorrectAnswer', () => {
  it.each(['Telephone', 'telephone', ' TELEPHONE ', 'the telephone', 'phone', 'Phone!'])(
    'accepts %j',
    (guess) => {
      expect(isCorrectAnswer(guess, question)).toBe(true);
    },
  );

  it.each(['telefon', 'smartphone', 'tele phone', '', '   ', '!!!'])('rejects %j', (guess) => {
    expect(isCorrectAnswer(guess, question)).toBe(false);
  });

  it.each([undefined, null, 42, ['telephone']])('rejects non-string input %j', (guess) => {
    expect(isCorrectAnswer(guess, question)).toBe(false);
  });
});

describe('containsAnswer', () => {
  it('finds the answer as whole words', () => {
    expect(containsAnswer('Many people visit Paris every year.', 'paris')).toBe(true);
  });

  it('ignores case and accents', () => {
    expect(containsAnswer('Welcome to MALMO!', 'Malmö')).toBe(true);
  });

  it('does not match part of a longer word', () => {
    expect(containsAnswer('I like marshmallows.', 'Mars')).toBe(false);
  });

  it('finds multi-word answers', () => {
    expect(containsAnswer('Ice hockey is popular.', 'Ice hockey')).toBe(true);
    expect(containsAnswer('It is played on ice.', 'Ice hockey')).toBe(false);
  });
});
