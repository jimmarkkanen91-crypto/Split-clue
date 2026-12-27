import { describe, expect, it } from 'vitest';
import type { Result, RoomState } from './events.js';
import { MAX_PLAYERS, RoomManager, normalizeCode, normalizeNickname } from './rooms.js';
import { DEFAULT_SETTINGS } from './settings.js';

/** Unwraps a successful result, failing the test with the error code otherwise. */
function expectOk(result: Result<RoomState>): RoomState {
  if (!result.ok) throw new Error(`Expected ok, got ${result.error}`);
  return result.data;
}

function expectError(result: Result<RoomState>): string {
  if (result.ok) throw new Error('Expected an error, got ok');
  return result.error;
}

describe('normalizeNickname', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeNickname('  Jim   Markkanen ')).toBe('Jim Markkanen');
  });

  it('accepts non-English letters, numbers, - and _', () => {
    expect(normalizeNickname('Åsa_Öberg-2')).toBe('Åsa_Öberg-2');
  });

  it.each([
    ['too short', 'A'],
    ['too long', 'A'.repeat(17)],
    ['only spaces', '    '],
    ['html', '<b>hi</b>'],
    ['emoji', 'Jim 😀'],
  ])('rejects a nickname that is %s', (_label, value) => {
    expect(normalizeNickname(value)).toBeNull();
  });

  it.each([undefined, null, 42, {}, ['Jim']])('rejects non-string input %j', (value) => {
    expect(normalizeNickname(value)).toBeNull();
  });
});

describe('normalizeCode', () => {
  it('uppercases and trims', () => {
    expect(normalizeCode(' abcde ')).toBe('ABCDE');
  });

  it.each([
    ['too short', 'ABCD'],
    ['too long', 'ABCDEF'],
    ['ambiguous O', 'ABCDO'],
    ['ambiguous 0', 'ABCD0'],
    ['ambiguous I', 'ABCDI'],
    ['ambiguous 1', 'ABCD1'],
  ])('rejects a code that is %s', (_label, value) => {
    expect(normalizeCode(value)).toBeNull();
  });

  it('rejects non-string input', () => {
    expect(normalizeCode(12345)).toBeNull();
  });
});

describe('RoomManager.createRoom', () => {
  it('creates a room with the creator as the only player and host', () => {
    const rooms = new RoomManager();

    const room = expectOk(rooms.createRoom('p1', 'Sara'));

    expect(room.code).toMatch(/^[A-Z2-9]{5}$/);
    expect(room.maxPlayers).toBe(MAX_PLAYERS);
    expect(room.players).toEqual([
      { id: 'p1', nickname: 'Sara', isHost: true, ready: false, connected: true },
    ]);
    expect(rooms.roomCount).toBe(1);
  });

  it('rejects an invalid nickname without creating a room', () => {
    const rooms = new RoomManager();

    expect(expectError(rooms.createRoom('p1', 'A'))).toBe('INVALID_NICKNAME');
    expect(rooms.roomCount).toBe(0);
  });

  it('rejects a player who is already in a room', () => {
    const rooms = new RoomManager();
    rooms.createRoom('p1', 'Sara');

    expect(expectError(rooms.createRoom('p1', 'Sara'))).toBe('ALREADY_IN_ROOM');
    expect(rooms.roomCount).toBe(1);
  });

  it('generates a new code when the first one is already taken', () => {
    // First 10 draws give AAAAA twice (a collision), then BBBBB.
    let calls = 0;
    const rooms = new RoomManager(() => (calls++ < 10 ? 0 : 1));

    const first = expectOk(rooms.createRoom('p1', 'Sara'));
    const second = expectOk(rooms.createRoom('p2', 'Omar'));

    expect(first.code).toBe('AAAAA');
    expect(second.code).toBe('BBBBB');
  });
});

describe('RoomManager.joinRoom', () => {
  function roomWithHost() {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    return { rooms, code };
  }

  it('adds the player to the room', () => {
    const { rooms, code } = roomWithHost();

    const room = expectOk(rooms.joinRoom('p2', code, 'Omar'));

    expect(room.players.map((p) => p.nickname)).toEqual(['Sara', 'Omar']);
    expect(room.players[1]).toMatchObject({ isHost: false, ready: false });
    expect(rooms.getRoomCodeOf('p2')).toBe(code);
  });

  it('accepts a lowercase code', () => {
    const { rooms, code } = roomWithHost();

    expectOk(rooms.joinRoom('p2', code.toLowerCase(), 'Omar'));
  });

  it('rejects an unknown code', () => {
    const { rooms } = roomWithHost();

    expect(expectError(rooms.joinRoom('p2', 'ZZZZZ', 'Omar'))).toBe('ROOM_NOT_FOUND');
  });

  it('rejects a malformed code', () => {
    const { rooms } = roomWithHost();

    expect(expectError(rooms.joinRoom('p2', 'abc', 'Omar'))).toBe('INVALID_CODE');
  });

  it('rejects a nickname already used in the room, ignoring case', () => {
    const { rooms, code } = roomWithHost();

    expect(expectError(rooms.joinRoom('p2', code, 'sARA'))).toBe('NICKNAME_TAKEN');
  });

  it('rejects an invalid nickname before looking up the room', () => {
    const { rooms } = roomWithHost();

    expect(expectError(rooms.joinRoom('p2', 'ZZZZZ', ''))).toBe('INVALID_NICKNAME');
  });

  it('rejects a player who is already in a room', () => {
    const { rooms, code } = roomWithHost();

    expect(expectError(rooms.joinRoom('host', code, 'Other'))).toBe('ALREADY_IN_ROOM');
  });

  it(`rejects player ${MAX_PLAYERS + 1} when the room is full`, () => {
    const { rooms, code } = roomWithHost();
    for (let i = 2; i <= MAX_PLAYERS; i++) {
      expectOk(rooms.joinRoom(`p${i}`, code, `Player ${i}`));
    }

    expect(expectError(rooms.joinRoom('late', code, 'Late'))).toBe('ROOM_FULL');
  });

  it('keeps rooms separate from each other', () => {
    const rooms = new RoomManager();
    const roomA = expectOk(rooms.createRoom('a1', 'Sara'));
    const roomB = expectOk(rooms.createRoom('b1', 'Omar'));

    // The same nickname is allowed in a different room.
    const updatedB = expectOk(rooms.joinRoom('b2', roomB.code, 'Sara'));

    expect(roomA.code).not.toBe(roomB.code);
    expect(updatedB.players.map((p) => p.id)).toEqual(['b1', 'b2']);
  });
});

describe('RoomManager.leave', () => {
  it('returns null for a player who is not in a room', () => {
    const rooms = new RoomManager();

    expect(rooms.leave('nobody')).toBeNull();
  });

  it('removes the player and keeps the host when a guest leaves', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');

    const left = rooms.leave('p2');

    expect(left?.code).toBe(code);
    expect(left?.room?.players).toEqual([
      { id: 'host', nickname: 'Sara', isHost: true, ready: false, connected: true },
    ]);
    expect(rooms.getRoomCodeOf('p2')).toBeUndefined();
  });

  it('hands the host role to the next player when the host leaves', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');
    rooms.joinRoom('p3', code, 'Linnea');

    const left = rooms.leave('host');

    expect(left?.room?.players.map((p) => [p.nickname, p.isHost])).toEqual([
      ['Omar', true],
      ['Linnea', false],
    ]);
  });

  it('closes the room when the last player leaves', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));

    expect(rooms.leave('host')).toEqual({ code, room: null });
    expect(rooms.roomCount).toBe(0);
    expect(expectError(rooms.joinRoom('p2', code, 'Omar'))).toBe('ROOM_NOT_FOUND');
  });

  it('lets a player create a new room after leaving', () => {
    const rooms = new RoomManager();
    rooms.createRoom('host', 'Sara');
    rooms.leave('host');

    expectOk(rooms.createRoom('host', 'Sara'));
  });
});

describe('RoomManager.setReady', () => {
  it('updates the ready state of the player', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');

    const room = rooms.setReady('p2', true);

    expect(room?.players.map((p) => p.ready)).toEqual([false, true]);
  });

  it('can set a player back to not ready', () => {
    const rooms = new RoomManager();
    rooms.createRoom('host', 'Sara');
    rooms.setReady('host', true);

    expect(rooms.setReady('host', false)?.players[0].ready).toBe(false);
  });

  it.each(['true', 1, null, undefined])('ignores non-boolean value %j', (value) => {
    const rooms = new RoomManager();
    rooms.createRoom('host', 'Sara');

    expect(rooms.setReady('host', value)).toBeNull();
  });

  it('returns null for a player who is not in a room', () => {
    const rooms = new RoomManager();

    expect(rooms.setReady('nobody', true)).toBeNull();
  });
});

describe('RoomManager.checkCanStart', () => {
  function readyRoom() {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');
    rooms.setReady('host', true);
    rooms.setReady('p2', true);
    return { rooms, code };
  }

  it('allows the host to start when everyone is ready', () => {
    const { rooms } = readyRoom();

    expect(rooms.checkCanStart('host').ok).toBe(true);
  });

  it('only allows the host to start', () => {
    const { rooms } = readyRoom();

    expect(expectError(rooms.checkCanStart('p2'))).toBe('NOT_HOST');
  });

  it('needs at least two players', () => {
    const rooms = new RoomManager();
    rooms.createRoom('host', 'Sara');
    rooms.setReady('host', true);

    expect(expectError(rooms.checkCanStart('host'))).toBe('NOT_ENOUGH_PLAYERS');
  });

  it('needs every player to be ready', () => {
    const { rooms } = readyRoom();
    rooms.setReady('p2', false);

    expect(expectError(rooms.checkCanStart('host'))).toBe('NOT_ALL_READY');
  });

  it('cannot start a second game while one is running', () => {
    const { rooms, code } = readyRoom();
    rooms.setInGame(code, true);

    expect(expectError(rooms.checkCanStart('host'))).toBe('GAME_IN_PROGRESS');
  });

  it('fails for a player who is not in a room', () => {
    expect(expectError(new RoomManager().checkCanStart('nobody'))).toBe('NOT_IN_ROOM');
  });
});

describe('RoomManager.setInGame', () => {
  it('blocks new players and ready changes while a game is running', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));

    expect(rooms.setInGame(code, true)?.inGame).toBe(true);
    expect(expectError(rooms.joinRoom('p2', code, 'Omar'))).toBe('GAME_IN_PROGRESS');
    expect(rooms.setReady('host', true)).toBeNull();
  });

  it('clears ready for everyone when the room goes back to the lobby', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.setReady('host', true);
    rooms.setInGame(code, true);

    const room = rooms.setInGame(code, false);

    expect(room?.inGame).toBe(false);
    expect(room?.players[0].ready).toBe(false);
  });

  it('returns null for an unknown room', () => {
    expect(new RoomManager().setInGame('ZZZZZ', true)).toBeNull();
  });
});

describe('RoomManager.setConnected', () => {
  it('marks a player offline but keeps their place and nickname', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');

    const room = rooms.setConnected('p2', false);

    expect(room?.players.map((p) => [p.nickname, p.connected])).toEqual([
      ['Sara', true],
      ['Omar', false],
    ]);
    expect(expectError(rooms.joinRoom('p3', code, 'Omar'))).toBe('NICKNAME_TAKEN');
  });

  it('blocks the start while a ready player is offline', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');
    rooms.setReady('host', true);
    rooms.setReady('p2', true);

    rooms.setConnected('p2', false);
    expect(expectError(rooms.checkCanStart('host'))).toBe('NOT_ALL_READY');

    rooms.setConnected('p2', true);
    expect(rooms.checkCanStart('host').ok).toBe(true);
  });

  it('returns null for a player who is not in a room', () => {
    expect(new RoomManager().setConnected('nobody', false)).toBeNull();
  });
});

describe('RoomManager settings', () => {
  const custom = { packId: 'science', rounds: 3, roundSeconds: null };

  it('gives a new room the default settings', () => {
    const rooms = new RoomManager();

    const room = expectOk(rooms.createRoom('host', 'Sara'));

    expect(room.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('lets the host change the settings and shares them in the room state', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');

    const room = expectOk(rooms.setSettings('host', custom));

    expect(room.settings).toEqual(custom);
    expect(rooms.getSettings('p2')).toEqual(custom);
  });

  it('only lets the host change the settings', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');

    expect(expectError(rooms.setSettings('p2', custom))).toBe('NOT_HOST');
    expect(rooms.getSettings('host')).toEqual(DEFAULT_SETTINGS);
  });

  it('does not change settings during a game', () => {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.setInGame(code, true);

    expect(expectError(rooms.setSettings('host', custom))).toBe('GAME_IN_PROGRESS');
  });

  it('keeps settings separate per room', () => {
    const rooms = new RoomManager();
    rooms.createRoom('a', 'Sara');
    rooms.createRoom('b', 'Omar');

    rooms.setSettings('a', custom);

    expect(rooms.getSettings('b')).toEqual(DEFAULT_SETTINGS);
  });

  it('returns a copy, so callers cannot change the room by accident', () => {
    const rooms = new RoomManager();
    rooms.createRoom('host', 'Sara');

    const settings = rooms.getSettings('host')!;
    settings.rounds = 99;

    expect(rooms.getSettings('host')?.rounds).toBe(DEFAULT_SETTINGS.rounds);
  });

  it('fails for a player who is not in a room', () => {
    const rooms = new RoomManager();

    expect(rooms.getSettings('nobody')).toBeNull();
    expect(expectError(rooms.setSettings('nobody', custom))).toBe('NOT_IN_ROOM');
  });
});

describe('RoomManager.findOfflinePlayer', () => {
  function roomWithOfflineOmar() {
    const rooms = new RoomManager();
    const { code } = expectOk(rooms.createRoom('host', 'Sara'));
    rooms.joinRoom('p2', code, 'Omar');
    rooms.setConnected('p2', false);
    return { rooms, code };
  }

  it('finds an offline player by code and nickname, ignoring case', () => {
    const { rooms, code } = roomWithOfflineOmar();

    expect(rooms.findOfflinePlayer(code.toLowerCase(), '  oMAR ')).toBe('p2');
  });

  it('never matches a player who is online, so a seat in use cannot be taken', () => {
    const { rooms, code } = roomWithOfflineOmar();

    expect(rooms.findOfflinePlayer(code, 'Sara')).toBeNull();
  });

  it('works while a game is running', () => {
    const { rooms, code } = roomWithOfflineOmar();
    rooms.setInGame(code, true);

    expect(rooms.findOfflinePlayer(code, 'Omar')).toBe('p2');
  });

  it.each([
    ['an unknown code', 'ZZZZZ', 'Omar'],
    ['an unknown nickname', null, 'Linnea'],
    ['an invalid nickname', null, '<b>'],
    ['an invalid code', 'abc', 'Omar'],
  ])('returns null for %s', (_label, codeOverride, nickname) => {
    const { rooms, code } = roomWithOfflineOmar();

    expect(rooms.findOfflinePlayer(codeOverride ?? code, nickname)).toBeNull();
  });
});
