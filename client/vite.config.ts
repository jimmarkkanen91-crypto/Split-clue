import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const SERVER_URL = 'http://localhost:3001';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Proxy so the client talks to the server on the same origin during development.
    proxy: {
      '/socket.io': { target: SERVER_URL, ws: true },
      '/health': SERVER_URL,
      '/api': SERVER_URL,
    },
  },
});
