import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    // Only local dev may read the key; production bundles are public
    const devKey = mode === 'development' ? env.GEMINI_API_KEY || '' : '';
    return {
      // GitHub Pages serves this project from a subfolder
      base: '/Tool_TBS/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(devKey),
        'process.env.GEMINI_API_KEY': JSON.stringify(devKey)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
