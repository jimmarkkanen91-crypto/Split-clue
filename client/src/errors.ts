import type { ErrorCode } from '../../server/src/events';

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 16;
export const CODE_LENGTH = 5;

export const errorMessages: Record<ErrorCode | 'TIMEOUT' | 'OFFLINE', string> = {
  INVALID_NICKNAME: `Nickname must be ${NICKNAME_MIN}-${NICKNAME_MAX} characters: letters, numbers, spaces, - or _.`,
  NICKNAME_TAKEN: 'That nickname is already used in this room. Choose another one.',
  INVALID_CODE: `Room code must be ${CODE_LENGTH} characters.`,
  ROOM_NOT_FOUND: 'No room with that code. Check the code and try again.',
  ROOM_FULL: 'That room is full.',
  ALREADY_IN_ROOM: 'You are already in a room.',
  TIMEOUT: 'The server did not answer. Try again.',
  OFFLINE: 'Not connected to the server. Wait a moment and try again.',
};

/** Fields an error belongs to, so the message can be shown next to the right input. */
export const errorField: Partial<Record<keyof typeof errorMessages, 'nickname' | 'code'>> = {
  INVALID_NICKNAME: 'nickname',
  NICKNAME_TAKEN: 'nickname',
  INVALID_CODE: 'code',
  ROOM_NOT_FOUND: 'code',
  ROOM_FULL: 'code',
};
