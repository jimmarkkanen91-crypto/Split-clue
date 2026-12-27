import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ErrorCode,
  FragmentsMessage,
  Result,
  ResumedSession,
  ServerToClientEvents,
} from './events.js';
import { Game } from './game/game.js';
import { toFinishedGame, type GameResultStore } from './game/results.js';
import type { QuizRepository } from './quiz/repository.js';
import type { QuizPack } from './quiz/types.js';
import type { RoomManager } from './rooms.js';
import { SessionStore } from './sessions.js';
import { parseSettings } from './settings.js';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;
type ClientSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

/** Extra time so an answer sent in the last moment still reaches the server. */
const TIMER_GRACE_MS = 250;
/** How long a player who lost the connection keeps their place before they are removed. */
export const RECONNECT_GRACE_MS = 60_000;

const fail = (error: ErrorCode): { ok: false; error: ErrorCode } => ({ ok: false, error });
const done: Result<null> = { ok: true, data: null };

/** A Socket.IO room that only the player's current connection is in, for private messages. */
const playerChannel = (playerId: string) => `player:${playerId}`;

export function registerSocketHandlers(
  io: IO,
  rooms: RoomManager,
  quizzes: QuizRepository,
  results: GameResultStore,
  sessions: SessionStore = new SessionStore(),
) {
  const games = new Map<string, Game>();
  const roundTimers = new Map<string, NodeJS.Timeout>();
  const removalTimers = new Map<string, NodeJS.Timeout>();
  // A player keeps the same id across connections. These maps link it to the current socket.
  const playerBySocket = new Map<string, string>();
  const socketByPlayer = new Map<string, string>();

  function broadcastGame(code: string) {
    const game = games.get(code);
    io.to(code).emit('game:state', game ? game.state(Date.now()) : null);
  }

  function fragmentsMessage(game: Game, playerId: string): FragmentsMessage {
    return { round: game.roundNumber, fragments: game.fragmentsFor(playerId) };
  }

  /** Fragments go to each player's own channel only, never to the whole room. */
  function sendFragments(game: Game) {
    for (const playerId of game.players) {
      io.to(playerChannel(playerId)).emit('game:fragments', fragmentsMessage(game, playerId));
    }
  }

  function clearRoundTimer(code: string) {
    clearTimeout(roundTimers.get(code));
    roundTimers.delete(code);
  }

  function scheduleRoundTimer(code: string, game: Game) {
    clearRoundTimer(code);
    const endsAt = game.roundEndsAt;
    if (endsAt === null) return;

    const timer = setTimeout(
      () => {
        roundTimers.delete(code);
        if (games.get(code) === game && game.timeUp(Date.now())) broadcastGame(code);
      },
      Math.max(0, endsAt - Date.now()) + TIMER_GRACE_MS,
    );
    roundTimers.set(code, timer);
  }

  function endGame(code: string) {
    clearRoundTimer(code);
    games.delete(code);
  }

  function saveResult(code: string, game: Game) {
    results.save(toFinishedGame(code, game, Date.now())).catch((error: unknown) => {
      // The game itself is already over, so a failed save must not affect the players.
      console.error(`Could not save the result of the game in room ${code}`, error);
    });
  }

  /** Returns the game the player is in, or an error code. */
  function gameOf(playerId: string): { code: string; game: Game } | ErrorCode {
    const code = rooms.getRoomCodeOf(playerId);
    if (!code) return 'NOT_IN_ROOM';
    const game = games.get(code);
    if (!game) return 'WRONG_PHASE';
    return { code, game };
  }

  /** Links a socket to a player. An older socket for the same player (another tab) is closed. */
  function bind(socket: ClientSocket, playerId: string, code: string) {
    const oldSocketId = socketByPlayer.get(playerId);
    if (oldSocketId && oldSocketId !== socket.id) {
      playerBySocket.delete(oldSocketId);
      io.sockets.sockets.get(oldSocketId)?.disconnect(true);
    }
    playerBySocket.set(socket.id, playerId);
    socketByPlayer.set(playerId, socket.id);
    socket.join([code, playerChannel(playerId)]);
  }

  /** Returns the player only if this socket is still the player's current socket. */
  function unbind(socketId: string): string | undefined {
    const playerId = playerBySocket.get(socketId);
    playerBySocket.delete(socketId);
    if (!playerId || socketByPlayer.get(playerId) !== socketId) return undefined;
    socketByPlayer.delete(playerId);
    return playerId;
  }

  function cancelRemoval(playerId: string) {
    clearTimeout(removalTimers.get(playerId));
    removalTimers.delete(playerId);
  }

  /** Puts an offline player back into their room and running game, with a new token. */
  function rejoin(socket: ClientSocket, playerId: string): Result<ResumedSession> {
    const code = rooms.getRoomCodeOf(playerId);
    if (!code) {
      sessions.remove(playerId);
      return fail('SESSION_EXPIRED');
    }

    cancelRemoval(playerId);
    bind(socket, playerId, code);
    const room = rooms.setConnected(playerId, true);
    if (!room) return fail('SESSION_EXPIRED');
    socket.to(code).emit('room:state', room);

    const game = games.get(code);
    return {
      ok: true,
      data: {
        room,
        playerId,
        // A new token each time, so an old copy of the token stops working.
        token: sessions.create(playerId),
        game: game ? game.state(Date.now()) : null,
        fragments: game?.currentPhase === 'round' ? fragmentsMessage(game, playerId) : null,
      },
    };
  }

  function removePlayer(playerId: string) {
    cancelRemoval(playerId);
    sessions.remove(playerId);

    const left = rooms.leave(playerId);
    if (!left) return;
    if (!left.room) {
      endGame(left.code);
      return;
    }
    games.get(left.code)?.removePlayer(playerId);
    io.to(left.code).emit('room:state', left.room);
  }

  io.on('connection', (socket: ClientSocket) => {
    // Payloads come from the network, so every handler treats them as untrusted.
    const playerOf = () => playerBySocket.get(socket.id);

    socket.on('client:ping', (ack) => {
      if (typeof ack === 'function') ack(Date.now());
    });

    socket.on('room:create', (payload, ack) => {
      if (typeof ack !== 'function') return;
      if (playerOf()) return ack(fail('ALREADY_IN_ROOM'));

      const playerId = randomUUID();
      const result = rooms.createRoom(playerId, payload?.nickname);
      if (!result.ok) return ack(result);

      bind(socket, playerId, result.data.code);
      ack({
        ok: true,
        data: {
          room: result.data,
          playerId,
          token: sessions.create(playerId),
          game: null,
          fragments: null,
        },
      });
    });

    socket.on('screen:create', (ack) => {
      if (typeof ack !== 'function') return;
      if (playerOf()) return ack(fail('ALREADY_IN_ROOM'));

      const screenId = randomUUID();
      const result = rooms.createScreenRoom(screenId);
      if (!result.ok) return ack(result);

      // The screen joins the room channel, so it gets room and game state like everyone else.
      // Clues go to each player's own channel, so the screen never receives any.
      bind(socket, screenId, result.data.code);
      ack({
        ok: true,
        data: {
          room: result.data,
          playerId: screenId,
          token: sessions.create(screenId),
          game: null,
          fragments: null,
        },
      });
    });

    socket.on('room:join', (payload, ack) => {
      if (typeof ack !== 'function') return;
      if (playerOf()) return ack(fail('ALREADY_IN_ROOM'));

      // Someone who closed the tab comes back with the same code and nickname.
      const returning = rooms.findOfflinePlayer(payload?.code, payload?.nickname);
      if (returning) return ack(rejoin(socket, returning));

      const playerId = randomUUID();
      const result = rooms.joinRoom(playerId, payload?.code, payload?.nickname);
      if (!result.ok) return ack(result);

      bind(socket, playerId, result.data.code);
      ack({
        ok: true,
        data: {
          room: result.data,
          playerId,
          token: sessions.create(playerId),
          game: null,
          fragments: null,
        },
      });
      socket.to(result.data.code).emit('room:state', result.data);
    });

    socket.on('session:resume', (payload, ack) => {
      if (typeof ack !== 'function') return;
      if (playerOf()) return ack(fail('ALREADY_IN_ROOM'));

      const playerId = sessions.playerFor(payload?.token);
      if (!playerId) return ack(fail('SESSION_EXPIRED'));
      ack(rejoin(socket, playerId));
    });

    socket.on('player:ready', (payload) => {
      const playerId = playerOf();
      if (!playerId) return;
      const room = rooms.setReady(playerId, payload?.ready);
      if (room) io.to(room.code).emit('room:state', room);
    });

    socket.on('room:settings', async (payload, ack) => {
      if (typeof ack !== 'function') return;
      const playerId = playerOf();
      if (!playerId) return ack(fail('NOT_IN_ROOM'));
      if (!rooms.isHost(playerId)) return ack(fail('NOT_HOST'));

      let packIds: Set<string>;
      try {
        packIds = new Set((await quizzes.listPacks()).map((pack) => pack.id));
      } catch (error) {
        console.error('Could not list quiz packs', error);
        return ack(fail('PACK_NOT_FOUND'));
      }

      // Read the current settings after the await, so a change in the meantime is not lost.
      const current = rooms.getSettings(playerId);
      if (!current) return ack(fail('NOT_IN_ROOM'));
      const settings = parseSettings(payload, current, packIds);
      if (!settings) return ack(fail('INVALID_SETTINGS'));

      const result = rooms.setSettings(playerId, settings);
      if (!result.ok) return ack(result);
      ack(done);
      io.to(result.data.code).emit('room:state', result.data);
    });

    socket.on('game:start', async (ack) => {
      if (typeof ack !== 'function') return;
      const playerId = playerOf();
      if (!playerId) return ack(fail('NOT_IN_ROOM'));

      const check = rooms.checkCanStart(playerId);
      if (!check.ok) return ack(check);

      let pack: QuizPack | null = null;
      try {
        pack = await quizzes.getPack(check.data.settings.packId);
      } catch (error) {
        console.error('Could not load the quiz pack', error);
      }
      if (!pack) return ack(fail('PACK_NOT_FOUND'));

      // Check again after the await: someone may have started, left, changed ready or
      // changed the settings meanwhile.
      const recheck = rooms.checkCanStart(playerId);
      if (!recheck.ok) return ack(recheck);
      const room = recheck.data;
      if (games.has(room.code)) return ack(fail('GAME_IN_PROGRESS'));
      if (room.settings.packId !== pack.id) return ack(fail('INVALID_SETTINGS'));

      const game = new Game(pack, room.players, Date.now(), {
        rounds: room.settings.rounds,
        roundSeconds: room.settings.roundSeconds,
      });
      games.set(room.code, game);

      const updatedRoom = rooms.setInGame(room.code, true);
      if (updatedRoom) io.to(room.code).emit('room:state', updatedRoom);

      ack(done);
      sendFragments(game);
      broadcastGame(room.code);
      scheduleRoundTimer(room.code, game);
    });

    socket.on('game:answer', (payload, ack) => {
      if (typeof ack !== 'function') return;
      const playerId = playerOf();
      if (!playerId) return ack(fail('NOT_IN_ROOM'));

      const found = gameOf(playerId);
      if (typeof found === 'string') return ack(fail(found));

      const result = found.game.submitAnswer(playerId, payload?.answer, Date.now());
      // TIME_UP also ends the round, so everyone needs the new state either way.
      if (result.ok || result.error === 'TIME_UP') {
        clearRoundTimer(found.code);
        broadcastGame(found.code);
      }
      ack(result.ok ? done : fail(result.error));
    });

    socket.on('game:next', (ack) => {
      if (typeof ack !== 'function') return;
      const playerId = playerOf();
      if (!playerId) return ack(fail('NOT_IN_ROOM'));
      if (!rooms.isHost(playerId)) return ack(fail('NOT_HOST'));

      const found = gameOf(playerId);
      if (typeof found === 'string') return ack(fail(found));

      const result = found.game.next(Date.now());
      if (!result.ok) return ack(fail(result.error));

      ack(done);
      if (result.data === 'round') sendFragments(found.game);
      if (result.data === 'finished') saveResult(found.code, found.game);
      broadcastGame(found.code);
      scheduleRoundTimer(found.code, found.game);
    });

    socket.on('game:reset', (ack) => {
      if (typeof ack !== 'function') return;
      const playerId = playerOf();
      if (!playerId) return ack(fail('NOT_IN_ROOM'));
      if (!rooms.isHost(playerId)) return ack(fail('NOT_HOST'));

      const found = gameOf(playerId);
      if (typeof found === 'string') return ack(fail(found));
      if (found.game.currentPhase !== 'finished') return ack(fail('WRONG_PHASE'));

      endGame(found.code);
      const room = rooms.setInGame(found.code, false);
      ack(done);
      broadcastGame(found.code);
      if (room) io.to(found.code).emit('room:state', room);
    });

    socket.on('room:leave', () => {
      const playerId = unbind(socket.id);
      if (!playerId) return;

      const code = rooms.getRoomCodeOf(playerId);
      if (code) socket.leave(code);
      socket.leave(playerChannel(playerId));
      removePlayer(playerId);
    });

    socket.on('disconnect', () => {
      const playerId = unbind(socket.id);
      if (!playerId) return;

      // Keep the place for a while, so a reload or a short network drop does not end the game.
      const room = rooms.setConnected(playerId, false);
      if (!room) return;
      io.to(room.code).emit('room:state', room);

      cancelRemoval(playerId);
      removalTimers.set(
        playerId,
        setTimeout(() => removePlayer(playerId), RECONNECT_GRACE_MS),
      );
    });
  });
}
