// Shared event contract between client and server.
// The client imports these types too, so keep this file free of Node-specific imports.

export type ErrorCode =
  | 'INVALID_NICKNAME'
  | 'NICKNAME_TAKEN'
  | 'INVALID_CODE'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ALREADY_IN_ROOM';

export type Result<T> = { ok: true; data: T } | { ok: false; error: ErrorCode };

export interface PlayerState {
  id: string;
  nickname: string;
  isHost: boolean;
  ready: boolean;
}

export interface RoomState {
  code: string;
  players: PlayerState[];
  maxPlayers: number;
}

export interface JoinedRoom {
  room: RoomState;
  playerId: string;
}

export interface ServerToClientEvents {
  'room:state': (room: RoomState) => void;
}

export interface ClientToServerEvents {
  'client:ping': (ack: (serverTime: number) => void) => void;
  'room:create': (
    payload: { nickname: string },
    ack: (result: Result<JoinedRoom>) => void,
  ) => void;
  'room:join': (
    payload: { code: string; nickname: string },
    ack: (result: Result<JoinedRoom>) => void,
  ) => void;
  'room:leave': () => void;
  'player:ready': (payload: { ready: boolean }) => void;
}
