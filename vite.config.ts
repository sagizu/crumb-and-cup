import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks: {
          'three-addons': [
            'three/examples/jsm/environments/RoomEnvironment.js',
            'three/examples/jsm/loaders/GLTFLoader.js',
            'three/examples/jsm/geometries/RoundedBoxGeometry.js',
          ],
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
