import type { QuizPackSummary } from '../events.js';
import type { QuizPack } from './types.js';
import { validatePack } from './validation.js';

// Defined in events.ts because the client uses it too.
export type { QuizPackSummary };

/**
 * Where quiz content comes from. Async on purpose, so the in-memory version can be
 * swapped for a PostgreSQL version without changing the callers.
 */
export interface QuizRepository {
  listPacks(): Promise<QuizPackSummary[]>;
  getPack(id: string): Promise<QuizPack | null>;
}

export class InMemoryQuizRepository implements QuizRepository {
  private readonly packs = new Map<string, QuizPack>();

  /** Throws if any pack is invalid, so broken content stops the server at startup. */
  constructor(packs: readonly QuizPack[]) {
    const problems = packs.flatMap(validatePack);
    for (const pack of packs) {
      if (this.packs.has(pack.id)) problems.push(`Duplicate pack id "${pack.id}"`);
      this.packs.set(pack.id, pack);
    }
    if (problems.length > 0) {
      throw new Error(`Invalid quiz content:\n- ${problems.join('\n- ')}`);
    }
  }

  async listPacks(): Promise<QuizPackSummary[]> {
    return [...this.packs.values()].map((pack) => ({
      id: pack.id,
      title: pack.title,
      description: pack.description,
      questionCount: pack.questions.length,
    }));
  }

  async getPack(id: string): Promise<QuizPack | null> {
    return this.packs.get(id) ?? null;
  }
}
