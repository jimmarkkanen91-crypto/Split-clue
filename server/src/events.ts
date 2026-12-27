// Shared event contract between client and server.
// The client imports these types too, so keep this file free of Node-specific imports.

export type ErrorCode =
  | 'INVALID_NICKNAME'
  | 'NICKNAME_TAKEN'
  | 'INVALID_CODE'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ALREADY_IN_ROOM'
  | 'NOT_IN_ROOM'
  | 'GAME_IN_PROGRESS'
  | 'NOT_HOST'
  | 'NOT_ENOUGH_PLAYERS'
  | 'NOT_ALL_READY'
  | 'PACK_NOT_FOUND'
  | 'WRONG_PHASE'
  | 'INVALID_ANSWER'
  | 'TIME_UP'
  | 'SESSION_EXPIRED';

export type Result<T> = { ok: true; data: T } | { ok: false; error: ErrorCode };

export interface PlayerState {
  id: string;
  nickname: string;
  isHost: boolean;
  ready: boolean;
  /** False while the player has lost the connection but still keeps their place. */
  connected: boolean;
}

export interface RoomState {
  code: string;
  players: PlayerState[];
  maxPlayers: number;
  inGame: boolean;
}

export interface JoinedRoom {
  room: RoomState;
  playerId: string;
  /** Secret that lets this player get back into the room after a reload or lost connection. */
  token: string;
}

/** Sent when a player enters a room. Game and fragments are set when they return to a running game. */
export interface ResumedSession extends JoinedRoom {
  game: GameState | null;
  fragments: FragmentsMessage | null;
}

export type GamePhase = 'round' | 'result' | 'finished';

export interface RoundResultState {
  round: number;
  prompt: string;
  correct: boolean;
  /** The team's answer, or null if time ran out. */
  answer: string | null;
  /** Nickname of the player who submitted the answer. */
  answeredBy: string | null;
  correctAnswer: string;
  points: number;
}

/**
 * What everyone in the room may see. Never contains fragments (those are sent privately
 * per player) or the correct answer before the round is over.
 */
export interface GameState {
  phase: GamePhase;
  /** 1-based. */
  round: number;
  totalRounds: number;
  prompt: string;
  /** Time left in the round when the state was sent, or null if the round has no timer. */
  remainingMs: number | null;
  roundSeconds: number | null;
  score: number;
  lastResult: RoundResultState | null;
  history: RoundResultState[];
}

export interface FragmentsMessage {
  round: number;
  fragments: string[];
}

type Ack<T> = (result: Result<T>) => void;

export interface ServerToClientEvents {
  'room:state': (room: RoomState) => void;
  /** null means the game is over and the room is back in the lobby. */
  'game:state': (game: GameState | null) => void;
  /** Sent only to the player who owns the fragments. */
  'game:fragments': (message: FragmentsMessage) => void;
}

export interface ClientToServerEvents {
  'client:ping': (ack: (serverTime: number) => void) => void;
  'room:create': (payload: { nickname: string }, ack: Ack<ResumedSession>) => void;
  /** Also lets an offline player take their place back with the same code and nickname. */
  'room:join': (payload: { code: string; nickname: string }, ack: Ack<ResumedSession>) => void;
  'session:resume': (payload: { token: string }, ack: Ack<ResumedSession>) => void;
  'room:leave': () => void;
  'player:ready': (payload: { ready: boolean }) => void;
  'game:start': (ack: Ack<null>) => void;
  'game:answer': (payload: { answer: string }, ack: Ack<null>) => void;
  'game:next': (ack: Ack<null>) => void;
  'game:reset': (ack: Ack<null>) => void;
}
