import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from './events.js';
import { RoomManager } from './rooms.js';
import { allPacks } from './quiz/packs/index.js';
import { InMemoryQuizRepository } from './quiz/repository.js';

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

const app = express();
const rooms = new RoomManager();
// Throws at startup if any quiz content is invalid.
const quizzes = new InMemoryQuizRepository(allPacks);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: Math.round(process.uptime()), rooms: rooms.roomCount });
});

// Only summaries: answers and fragments never leave the server through this endpoint.
app.get('/api/packs', async (_req, res) => {
  res.json(await quizzes.listPacks());
});

const httpServer = createServer(app);

// CORS only matters when client and server are hosted on different domains (production).
// In development the Vite proxy makes them same-origin.
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CLIENT_ORIGIN },
});

io.on('connection', (socket) => {
  // Payloads come from the network, so every handler treats them as untrusted.

  socket.on('client:ping', (ack) => {
    if (typeof ack === 'function') ack(Date.now());
  });

  socket.on('room:create', (payload, ack) => {
    if (typeof ack !== 'function') return;

    const result = rooms.createRoom(socket.id, payload?.nickname);
    if (!result.ok) return ack(result);

    socket.join(result.data.code);
    ack({ ok: true, data: { room: result.data, playerId: socket.id } });
  });

  socket.on('room:join', (payload, ack) => {
    if (typeof ack !== 'function') return;

    const result = rooms.joinRoom(socket.id, payload?.code, payload?.nickname);
    if (!result.ok) return ack(result);

    socket.join(result.data.code);
    ack({ ok: true, data: { room: result.data, playerId: socket.id } });
    socket.to(result.data.code).emit('room:state', result.data);
  });

  socket.on('player:ready', (payload) => {
    const room = rooms.setReady(socket.id, payload?.ready);
    if (room) io.to(room.code).emit('room:state', room);
  });

  const leaveRoom = () => {
    const left = rooms.leave(socket.id);
    if (!left) return;
    socket.leave(left.code);
    if (left.room) io.to(left.code).emit('room:state', left.room);
  };

  socket.on('room:leave', leaveRoom);
  // Reconnecting into the same room is handled in sprint 2. For now a lost connection means leaving.
  socket.on('disconnect', leaveRoom);
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
