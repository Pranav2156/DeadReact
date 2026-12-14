import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { attachRoomRelay } from './server/roomRelay.js';

function roomRelayPlugin() {
  return {
    name: 'deadreact-room-relay',
    configureServer(server) {
      attachRoomRelay(server.httpServer);
    },
    configurePreviewServer(server) {
      attachRoomRelay(server.httpServer);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), roomRelayPlugin()],
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
