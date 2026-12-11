import { describe, expect, it } from 'vitest';
import type { Result, RoomState } from './events.js';
import { MAX_PLAYERS, RoomManager, normalizeCode, normalizeNickname } from './rooms.js';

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
    expect(room.players).toEqual([{ id: 'p1', nickname: 'Sara', isHost: true, ready: false }]);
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
      { id: 'host', nickname: 'Sara', isHost: true, ready: false },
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
