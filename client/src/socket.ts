import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../../server/src/events';
import { SERVER_URL } from './api';

const options = { autoConnect: false };

// One shared connection for the whole app. Without SERVER_URL it connects to the same origin.
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = SERVER_URL
  ? io(SERVER_URL, options)
  : io(options);
