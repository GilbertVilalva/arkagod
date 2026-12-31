import { defineConfig } from 'vite';
import { localTelemetryPlugin } from './scripts/telemetry-plugin';

export default defineConfig({
  base: './',
  plugins: [localTelemetryPlugin()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
