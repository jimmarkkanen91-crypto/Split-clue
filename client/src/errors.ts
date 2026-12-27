import type { ErrorCode } from '../../server/src/events';

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 16;
export const CODE_LENGTH = 5;
export const ANSWER_MAX_LENGTH = 100;
export const ACK_TIMEOUT_MS = 5000;

export type ErrorKey = ErrorCode | 'TIMEOUT' | 'OFFLINE';

export const errorMessages: Record<ErrorKey, string> = {
  INVALID_NICKNAME: `Nickname must be ${NICKNAME_MIN}-${NICKNAME_MAX} characters: letters, numbers, spaces, - or _.`,
  NICKNAME_TAKEN: 'That nickname is already used in this room. Choose another one.',
  INVALID_CODE: `Room code must be ${CODE_LENGTH} characters.`,
  ROOM_NOT_FOUND: 'No room with that code. Check the code and try again.',
  ROOM_FULL: 'That room is full.',
  ALREADY_IN_ROOM: 'You are already in a room.',
  NOT_IN_ROOM: 'You are not in a room any more.',
  GAME_IN_PROGRESS: 'A game is already running in that room. Wait until it is over.',
  NOT_HOST: 'Only the host can do that.',
  NOT_ENOUGH_PLAYERS: 'You need at least 2 players to start.',
  NOT_ALL_READY: 'Everyone must be ready before the game can start.',
  PACK_NOT_FOUND: 'The quiz could not be loaded. Try again.',
  WRONG_PHASE: 'Your team has already answered this round.',
  INVALID_ANSWER: `Write an answer (at most ${ANSWER_MAX_LENGTH} characters).`,
  TIME_UP: 'Time ran out before the answer arrived.',
  SESSION_EXPIRED: 'Your place in the room has expired. Join again with the room code.',
  INVALID_SETTINGS: 'That setting is not allowed. The settings were not changed.',
  TIMEOUT: 'The server did not answer. Try again.',
  OFFLINE: 'Not connected to the server. Wait a moment and try again.',
};

/** Fields an error belongs to, so the message can be shown next to the right input. */
export const errorField: Partial<Record<ErrorKey, 'nickname' | 'code'>> = {
  INVALID_NICKNAME: 'nickname',
  NICKNAME_TAKEN: 'nickname',
  INVALID_CODE: 'code',
  ROOM_NOT_FOUND: 'code',
  ROOM_FULL: 'code',
  GAME_IN_PROGRESS: 'code',
};
