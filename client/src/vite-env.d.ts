/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Server address in production, for example https://split-clue-server.onrender.com */
  readonly VITE_SERVER_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
