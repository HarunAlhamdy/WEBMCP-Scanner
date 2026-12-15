import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const isProd = mode === 'production';
  const isStandalone = env.VITE_STANDALONE === '1';
  return {
    base: isStandalone ? '/' : isProd ? '/webMCP/' : '/',
    build: {
      // emptyOutDir wipes sibling vibecodesurvey/; root build:scanner rebuilds it after.
      outDir: isStandalone
        ? path.resolve(__dirname, '../build/scanner-dist')
        : path.resolve(__dirname, '../build/web/webMCP'),
      emptyOutDir: true,
    },
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
