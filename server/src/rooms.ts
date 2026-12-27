import { randomInt } from 'node:crypto';
import type { ErrorCode, GameSettings, Result, RoomState } from './events.js';
import { DEFAULT_SETTINGS } from './settings.js';

export const MAX_PLAYERS = 6;
export const MIN_PLAYERS = 2;
export const CODE_LENGTH = 5;
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 16;

// No O/0 or I/1, so codes are easy to read aloud and type.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const NICKNAME_PATTERN = /^[\p{L}\p{N} _-]+$/u;

interface Player {
  id: string;
  nickname: string;
  ready: boolean;
  connected: boolean;
}

interface Room {
  code: string;
  hostId: string;
  players: Map<string, Player>;
  inGame: boolean;
  settings: GameSettings;
}

export interface LeaveResult {
  code: string;
  /** Updated room, or null if the room was closed because it became empty. */
  room: RoomState | null;
}

const ok = <T>(data: T): Result<T> => ({ ok: true, data });
const fail = <T>(error: ErrorCode): Result<T> => ({ ok: false, error });

/** Trims and collapses whitespace. Returns null if the nickname is not allowed. */
export function normalizeNickname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const nickname = raw.trim().replace(/\s+/g, ' ');
  if (nickname.length < NICKNAME_MIN || nickname.length > NICKNAME_MAX) return null;
  return NICKNAME_PATTERN.test(nickname) ? nickname : null;
}

/** Uppercases and validates a room code. Returns null if it can never be a valid code. */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) return null;
  return [...code].every((char) => CODE_ALPHABET.includes(char)) ? code : null;
}

/**
 * Keeps all active rooms in memory. The server is the single source of truth:
 * clients only send intents and receive the resulting room state.
 */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly roomByPlayer = new Map<string, string>();

  constructor(private readonly random: (max: number) => number = (max) => randomInt(max)) {}

  createRoom(playerId: string, rawNickname: unknown): Result<RoomState> {
    if (this.roomByPlayer.has(playerId)) return fail('ALREADY_IN_ROOM');

    const nickname = normalizeNickname(rawNickname);
    if (!nickname) return fail('INVALID_NICKNAME');

    const room: Room = {
      code: this.generateCode(),
      hostId: playerId,
      players: new Map(),
      inGame: false,
      settings: { ...DEFAULT_SETTINGS },
    };
    room.players.set(playerId, { id: playerId, nickname, ready: false, connected: true });

    this.rooms.set(room.code, room);
    this.roomByPlayer.set(playerId, room.code);
    return ok(toState(room));
  }

  joinRoom(playerId: string, rawCode: unknown, rawNickname: unknown): Result<RoomState> {
    if (this.roomByPlayer.has(playerId)) return fail('ALREADY_IN_ROOM');

    const nickname = normalizeNickname(rawNickname);
    if (!nickname) return fail('INVALID_NICKNAME');

    const code = normalizeCode(rawCode);
    if (!code) return fail('INVALID_CODE');

    const room = this.rooms.get(code);
    if (!room) return fail('ROOM_NOT_FOUND');
    // Joining mid-game would give the new player no fragments, so it waits for the next game.
    if (room.inGame) return fail('GAME_IN_PROGRESS');
    if (room.players.size >= MAX_PLAYERS) return fail('ROOM_FULL');

    const taken = [...room.players.values()].some(
      (player) => player.nickname.toLocaleLowerCase() === nickname.toLocaleLowerCase(),
    );
    if (taken) return fail('NICKNAME_TAKEN');

    room.players.set(playerId, { id: playerId, nickname, ready: false, connected: true });
    this.roomByPlayer.set(playerId, code);
    return ok(toState(room));
  }

  /** Removes the player. Hands the host role to the next player, or closes an empty room. */
  leave(playerId: string): LeaveResult | null {
    const code = this.roomByPlayer.get(playerId);
    if (!code) return null;
    this.roomByPlayer.delete(playerId);

    const room = this.rooms.get(code);
    if (!room) return null;
    room.players.delete(playerId);

    if (room.players.size === 0) {
      this.rooms.delete(code);
      return { code, room: null };
    }

    if (room.hostId === playerId) {
      // Map keeps insertion order, so the longest-waiting player becomes host.
      room.hostId = room.players.keys().next().value as string;
    }
    return { code, room: toState(room) };
  }

  setReady(playerId: string, ready: unknown): RoomState | null {
    if (typeof ready !== 'boolean') return null;
    const room = this.getRoomOf(playerId);
    const player = room?.players.get(playerId);
    if (!room || !player || room.inGame) return null;

    player.ready = ready;
    return toState(room);
  }

  /** Checks that the player may start a game. Returns the room if so. */
  checkCanStart(playerId: string): Result<RoomState> {
    const room = this.getRoomOf(playerId);
    if (!room) return fail('NOT_IN_ROOM');
    if (room.hostId !== playerId) return fail('NOT_HOST');
    if (room.inGame) return fail('GAME_IN_PROGRESS');
    if (room.players.size < MIN_PLAYERS) return fail('NOT_ENOUGH_PLAYERS');
    // A player who is offline would get fragments they cannot see, so they count as not ready.
    const notReady = [...room.players.values()].some(
      (player) => !player.ready || !player.connected,
    );
    if (notReady) return fail('NOT_ALL_READY');
    return ok(toState(room));
  }

  /** Marks the room as playing or back in the lobby. Going back to the lobby clears ready. */
  setInGame(code: string, inGame: boolean): RoomState | null {
    const room = this.rooms.get(code);
    if (!room) return null;

    room.inGame = inGame;
    if (!inGame) {
      for (const player of room.players.values()) player.ready = false;
    }
    return toState(room);
  }

  /**
   * Finds an offline player by room code and nickname, so someone who closed the tab can take
   * their place back. Online players are never matched, so a seat in use cannot be taken over.
   */
  findOfflinePlayer(rawCode: unknown, rawNickname: unknown): string | null {
    const code = normalizeCode(rawCode);
    const nickname = normalizeNickname(rawNickname);
    if (!code || !nickname) return null;

    const room = this.rooms.get(code);
    if (!room) return null;

    const wanted = nickname.toLocaleLowerCase();
    const match = [...room.players.values()].find(
      (player) => !player.connected && player.nickname.toLocaleLowerCase() === wanted,
    );
    return match?.id ?? null;
  }

  /** Marks a player as online or offline. Offline players keep their place and nickname. */
  setConnected(playerId: string, connected: boolean): RoomState | null {
    const room = this.getRoomOf(playerId);
    const player = room?.players.get(playerId);
    if (!room || !player) return null;

    player.connected = connected;
    return toState(room);
  }

  getSettings(playerId: string): GameSettings | null {
    const room = this.getRoomOf(playerId);
    return room ? { ...room.settings } : null;
  }

  /** Host only, and only in the lobby. The settings must already be validated. */
  setSettings(playerId: string, settings: GameSettings): Result<RoomState> {
    const room = this.getRoomOf(playerId);
    if (!room) return fail('NOT_IN_ROOM');
    if (room.hostId !== playerId) return fail('NOT_HOST');
    if (room.inGame) return fail('GAME_IN_PROGRESS');

    room.settings = { ...settings };
    return ok(toState(room));
  }

  isHost(playerId: string): boolean {
    return this.getRoomOf(playerId)?.hostId === playerId;
  }

  getRoomCodeOf(playerId: string): string | undefined {
    return this.roomByPlayer.get(playerId);
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  private getRoomOf(playerId: string): Room | undefined {
    const code = this.roomByPlayer.get(playerId);
    return code ? this.rooms.get(code) : undefined;
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) {
        code += CODE_ALPHABET[this.random(CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Could not generate a unique room code');
  }
}

function toState(room: Room): RoomState {
  return {
    code: room.code,
    maxPlayers: MAX_PLAYERS,
    inGame: room.inGame,
    settings: { ...room.settings },
    players: [...room.players.values()].map((player) => ({
      id: player.id,
      nickname: player.nickname,
      ready: player.ready,
      connected: player.connected,
      isHost: player.id === room.hostId,
    })),
  };
}
