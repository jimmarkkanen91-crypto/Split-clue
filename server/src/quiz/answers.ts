import type { Question } from './types.js';

/**
 * Makes answers comparable: ignores case, accents, punctuation, extra spaces
 * and a leading "the", "a" or "an". So "The  Eiffel-tower!" matches "eiffel tower".
 */
export function normalizeAnswer(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|a|an) /, '');
}

export function isCorrectAnswer(input: unknown, question: Question): boolean {
  if (typeof input !== 'string') return false;
  const guess = normalizeAnswer(input);
  if (!guess) return false;
  return [question.answer, ...question.alternatives].some(
    (answer) => normalizeAnswer(answer) === guess,
  );
}

/** True if the answer appears as whole words in the text ("mars" is not found in "marshmallow"). */
export function containsAnswer(text: string, answer: string): boolean {
  const needle = normalizeAnswer(answer);
  if (!needle) return false;
  return ` ${normalizeAnswer(text)} `.includes(` ${needle} `);
}
