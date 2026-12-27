// Copies the quiz packs from src/quiz/packs into the database. Safe to run again after editing
// the content: packs and questions are updated in place, so saved game history keeps its links.
import { PrismaClient } from '@prisma/client';
import { loadEnv } from '../env.js';
import { allPacks } from '../quiz/packs/index.js';
import { validatePack } from '../quiz/validation.js';

loadEnv();

const problems = allPacks.flatMap(validatePack);
if (problems.length > 0) {
  console.error(`Quiz content is invalid, nothing was written:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

const db = new PrismaClient();

try {
  for (const pack of allPacks) {
    await db.$transaction(
      async (tx) => {
        await tx.quizPack.upsert({
          where: { id: pack.id },
          create: { id: pack.id, title: pack.title, description: pack.description },
          update: { title: pack.title, description: pack.description },
        });

        const keys = pack.questions.map((question) => question.id);
        await tx.question.deleteMany({ where: { packId: pack.id, key: { notIn: keys } } });

        for (const [position, question] of pack.questions.entries()) {
          const fields = {
            position,
            prompt: question.prompt,
            answer: question.answer,
            alternatives: question.alternatives,
          };
          const row = await tx.question.upsert({
            where: { packId_key: { packId: pack.id, key: question.id } },
            create: { packId: pack.id, key: question.id, ...fields },
            update: fields,
          });

          await tx.clueFragment.deleteMany({ where: { questionId: row.id } });
          await tx.clueFragment.createMany({
            data: question.fragments.map((text, index) => ({
              questionId: row.id,
              position: index,
              text,
            })),
          });
        }
      },
      // A remote database needs more than the default 5 seconds for many small queries.
      { timeout: 60_000 },
    );
    console.log(`Seeded pack "${pack.id}" with ${pack.questions.length} questions`);
  }
} finally {
  await db.$disconnect();
}
