import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    // Default key baked into the bundle by the owner's choice; it is publicly readable
    // GEMINI_API_KEYS holds optional backup keys, used when the first one hits its limit
    const defaultKey = [env.GEMINI_API_KEY, env.GEMINI_API_KEYS].filter(Boolean).join(',');
    return {
      // GitHub Pages serves this project from a subfolder
      base: '/Tool_TBS/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), tailwindcss()],
      define: {
        'process.env.API_KEY': JSON.stringify(defaultKey),
        'process.env.GEMINI_API_KEY': JSON.stringify(defaultKey)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
