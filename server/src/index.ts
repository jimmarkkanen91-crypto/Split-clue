import { PrismaClient } from '@prisma/client';
import express from 'express';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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
// Same relative path from src/ (development) and dist/ (production).
const CLIENT_DIST = fileURLToPath(new URL('../../client/dist', import.meta.url));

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

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// In production the server also delivers the built client, so both share one address.
// In development the client runs on Vite instead and this folder is usually missing.
if (existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => {
    // index.html must not be cached, so a new deploy reaches everyone straight away.
    res.set('Cache-Control', 'no-cache');
    res.sendFile(join(CLIENT_DIST, 'index.html'));
  });
}

const httpServer = createServer(app);

// CORS only matters when the client is served from another address, as in development where
// it runs on Vite. In production the client is served by this server, so it is same-origin.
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
