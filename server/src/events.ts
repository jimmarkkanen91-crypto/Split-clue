// Shared event contract between client and server.
// The client imports these types too, so keep this file free of Node-specific imports.

export interface ServerToClientEvents {
  'server:playerCount': (count: number) => void;
}

export interface ClientToServerEvents {
  'client:ping': (ack: (serverTime: number) => void) => void;
}
