import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from './events.js';

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

const app = express();

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
});

const httpServer = createServer(app);

// CORS only matters when client and server are hosted on different domains (production).
// In development the Vite proxy makes them same-origin.
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CLIENT_ORIGIN },
});

function broadcastPlayerCount() {
  io.emit('server:playerCount', io.of('/').sockets.size);
}

io.on('connection', (socket) => {
  broadcastPlayerCount();

  socket.on('client:ping', (ack) => {
    if (typeof ack === 'function') ack(Date.now());
  });

  socket.on('disconnect', broadcastPlayerCount);
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
