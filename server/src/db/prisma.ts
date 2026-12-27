import type { PrismaClient } from '@prisma/client';
import type { FinishedGame, GameResultStore } from '../game/results.js';
import type { QuizPackSummary, QuizRepository } from '../quiz/repository.js';
import type { QuizPack } from '../quiz/types.js';
import { validatePack } from '../quiz/validation.js';

export class PrismaQuizRepository implements QuizRepository {
  constructor(private readonly db: PrismaClient) {}

  async listPacks(): Promise<QuizPackSummary[]> {
    const packs = await this.db.quizPack.findMany({
      orderBy: { title: 'asc' },
      include: { _count: { select: { questions: true } } },
    });
    return packs.map((pack) => ({
      id: pack.id,
      title: pack.title,
      description: pack.description,
      questionCount: pack._count.questions,
    }));
  }

  async getPack(id: string): Promise<QuizPack | null> {
    const row = await this.db.quizPack.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { position: 'asc' },
          include: { fragments: { orderBy: { position: 'asc' } } },
        },
      },
    });
    if (!row) return null;

    const pack: QuizPack = {
      id: row.id,
      title: row.title,
      description: row.description,
      questions: row.questions.map((question) => ({
        id: question.key,
        prompt: question.prompt,
        answer: question.answer,
        alternatives: question.alternatives,
        fragments: question.fragments.map((fragment) => fragment.text),
      })),
    };

    // The seed script validates too, but data can also be edited directly in the database.
    const problems = validatePack(pack);
    if (problems.length > 0) {
      console.error(`Quiz pack "${id}" in the database is invalid:\n- ${problems.join('\n- ')}`);
      return null;
    }
    return pack;
  }
}

export class PrismaGameResultStore implements GameResultStore {
  constructor(private readonly db: PrismaClient) {}

  async save(game: FinishedGame): Promise<void> {
    const keys = game.rounds.map((round) => round.questionId);
    const questions = await this.db.question.findMany({
      where: { packId: game.packId, key: { in: keys } },
      select: { id: true, key: true },
    });
    const idByKey = new Map(questions.map((question) => [question.key, question.id]));

    await this.db.game.create({
      data: {
        roomCode: game.roomCode,
        packId: game.packId,
        startedAt: game.startedAt,
        finishedAt: game.finishedAt,
        totalScore: game.totalScore,
        players: { create: game.nicknames.map((nickname) => ({ nickname })) },
        rounds: {
          create: game.rounds.map((round) => ({
            questionId: idByKey.get(round.questionId) ?? null,
            roundNumber: round.roundNumber,
            submittedAnswer: round.answer,
            isCorrect: round.correct,
            points: round.points,
          })),
        },
      },
    });
  }
}
