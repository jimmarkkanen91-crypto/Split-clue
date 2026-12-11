import { describe, expect, it } from 'vitest';
import { allPacks } from './packs/index.js';
import { InMemoryQuizRepository } from './repository.js';
import type { QuizPack, Question } from './types.js';
import { FRAGMENTS_PER_QUESTION, MIN_QUESTIONS_PER_PACK, validatePack } from './validation.js';

function makeQuestion(id: string, overrides: Partial<Question> = {}): Question {
  return {
    id,
    prompt: 'Which thing is this?',
    answer: `Answer ${id}`,
    alternatives: [],
    fragments: Array.from({ length: FRAGMENTS_PER_QUESTION }, (_, i) => `Clue number ${i + 1}.`),
    ...overrides,
  };
}

function makePack(overrides: Partial<QuizPack> = {}): QuizPack {
  return {
    id: 'test',
    title: 'Test pack',
    description: '',
    questions: Array.from({ length: MIN_QUESTIONS_PER_PACK }, (_, i) => makeQuestion(`q${i}`)),
    ...overrides,
  };
}

describe('validatePack', () => {
  it('accepts a valid pack', () => {
    expect(validatePack(makePack())).toEqual([]);
  });

  it('rejects a pack with too few questions', () => {
    const problems = validatePack(makePack({ questions: [makeQuestion('q1')] }));

    expect(problems.join()).toMatch(/needs at least/);
  });

  it('rejects a question with the wrong number of fragments', () => {
    const pack = makePack();
    pack.questions[0] = makeQuestion('q0', { fragments: ['Only one clue.'] });

    expect(validatePack(pack).join()).toMatch(/needs exactly/);
  });

  it('rejects a fragment that reveals the answer', () => {
    const pack = makePack();
    const fragments = [...pack.questions[0].fragments];
    fragments[2] = 'The answer is Paris, obviously.';
    pack.questions[0] = makeQuestion('q0', { answer: 'Paris', fragments });

    expect(validatePack(pack).join()).toMatch(/fragment #3 reveals the answer "Paris"/);
  });

  it('rejects a fragment that reveals an alternative answer', () => {
    const pack = makePack();
    const fragments = [...pack.questions[0].fragments];
    fragments[0] = 'You can call it a phone.';
    pack.questions[0] = makeQuestion('q0', {
      answer: 'Telephone',
      alternatives: ['Phone'],
      fragments,
    });

    expect(validatePack(pack).join()).toMatch(/reveals the answer "Phone"/);
  });

  it('rejects duplicate question ids and empty fields', () => {
    const pack = makePack();
    pack.questions[1] = makeQuestion('q0', { prompt: ' ', answer: '' });

    const problems = validatePack(pack).join();

    expect(problems).toMatch(/duplicate id/);
    expect(problems).toMatch(/missing a prompt/);
    expect(problems).toMatch(/missing an answer/);
  });
});

describe('quiz content', () => {
  // Catches mistakes in the real packs before they reach a game.
  it.each(allPacks.map((pack) => [pack.id, pack] as const))('pack %s is valid', (_id, pack) => {
    expect(validatePack(pack)).toEqual([]);
  });
});

describe('InMemoryQuizRepository', () => {
  it('lists summaries without answers or fragments', async () => {
    const repository = new InMemoryQuizRepository([makePack()]);

    const packs = await repository.listPacks();

    expect(packs).toEqual([
      { id: 'test', title: 'Test pack', description: '', questionCount: MIN_QUESTIONS_PER_PACK },
    ]);
  });

  it('returns a pack by id, or null if it does not exist', async () => {
    const repository = new InMemoryQuizRepository([makePack()]);

    expect((await repository.getPack('test'))?.title).toBe('Test pack');
    expect(await repository.getPack('missing')).toBeNull();
  });

  it('throws at startup when content is invalid', () => {
    expect(() => new InMemoryQuizRepository([makePack({ questions: [] })])).toThrow(
      /Invalid quiz content/,
    );
  });

  it('throws when two packs share an id', () => {
    expect(() => new InMemoryQuizRepository([makePack(), makePack()])).toThrow(/Duplicate pack id/);
  });
});
