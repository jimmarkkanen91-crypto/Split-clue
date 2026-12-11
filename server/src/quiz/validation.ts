import { MAX_PLAYERS } from '../rooms.js';
import { containsAnswer } from './answers.js';
import type { QuizPack } from './types.js';

/** Every player must get at least one fragment, even in a full room. */
export const FRAGMENTS_PER_QUESTION = MAX_PLAYERS;
export const MIN_QUESTIONS_PER_PACK = 5;

/** Returns a list of problems. An empty list means the pack is valid. */
export function validatePack(pack: QuizPack): string[] {
  const problems: string[] = [];
  const where = (questionId: string) => `Pack "${pack.id}", question "${questionId}"`;

  if (!pack.id.trim()) problems.push('Pack is missing an id');
  if (!pack.title.trim()) problems.push(`Pack "${pack.id}" is missing a title`);
  if (pack.questions.length < MIN_QUESTIONS_PER_PACK) {
    problems.push(
      `Pack "${pack.id}" has ${pack.questions.length} questions, needs at least ${MIN_QUESTIONS_PER_PACK}`,
    );
  }

  const seenIds = new Set<string>();
  for (const question of pack.questions) {
    if (seenIds.has(question.id)) problems.push(`${where(question.id)} has a duplicate id`);
    seenIds.add(question.id);

    if (!question.prompt.trim()) problems.push(`${where(question.id)} is missing a prompt`);
    if (!question.answer.trim()) problems.push(`${where(question.id)} is missing an answer`);

    if (question.fragments.length !== FRAGMENTS_PER_QUESTION) {
      problems.push(
        `${where(question.id)} has ${question.fragments.length} fragments, needs exactly ${FRAGMENTS_PER_QUESTION}`,
      );
    }

    question.fragments.forEach((fragment, index) => {
      if (!fragment.trim()) {
        problems.push(`${where(question.id)} has an empty fragment (#${index + 1})`);
        return;
      }
      // A fragment that gives away the answer would make the team play pointless.
      for (const answer of [question.answer, ...question.alternatives]) {
        if (containsAnswer(fragment, answer)) {
          problems.push(
            `${where(question.id)}: fragment #${index + 1} reveals the answer "${answer}"`,
          );
        }
      }
    });
  }

  return problems;
}
