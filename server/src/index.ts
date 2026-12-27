import { PrismaClient } from '@prisma/client';
import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { PrismaGameResultStore, PrismaQuizRepository } from './db/prisma.js';
import { loadEnv } from './env.js';
import type { ClientToServerEvents, ServerToClientEvents } from './events.js';
import { NoopGameResultStore, type GameResultStore } from './game/results.js';
import { allPacks } from './quiz/packs/index.js';
import { InMemoryQuizRepository, type QuizRepository } from './quiz/repository.js';
import { RoomManager } from './rooms.js';
import { registerSocketHandlers } from './socket.js';

loadEnv();

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

// With a database, quiz content and results live in PostgreSQL. Without one (tests, quick
// local runs) the server uses the built-in packs and does not save results.
const db = process.env.DATABASE_URL ? new PrismaClient() : null;
// The in-memory repository throws at startup if any built-in quiz content is invalid.
const quizzes: QuizRepository = db
  ? new PrismaQuizRepository(db)
  : new InMemoryQuizRepository(allPacks);
const results: GameResultStore = db ? new PrismaGameResultStore(db) : new NoopGameResultStore();

const app = express();
const rooms = new RoomManager();

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    rooms: rooms.roomCount,
    database: db !== null,
  });
});

// Only summaries: answers and fragments never leave the server through this endpoint.
app.get('/api/packs', async (_req, res) => {
  try {
    res.json(await quizzes.listPacks());
  } catch (error) {
    console.error('Could not list quiz packs', error);
    res.status(503).json({ error: 'Quiz packs are not available right now' });
  }
});

const httpServer = createServer(app);

// CORS only matters when client and server are hosted on different domains (production).
// In development the Vite proxy makes them same-origin.
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CLIENT_ORIGIN },
});

registerSocketHandlers(io, rooms, quizzes, results);

httpServer.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(
    db
      ? 'Using PostgreSQL for quiz packs and results'
      : 'No DATABASE_URL set: using the built-in quiz packs, results are not saved',
  );
});
