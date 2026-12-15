import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const projectDir = path.dirname(fileURLToPath(import.meta.url));

function emitPwaManifestPlugin(): Plugin {
  return {
    name: 'emit-pwa-manifest',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: JSON.stringify(
          {
            name: 'MyanRena',
            short_name: 'MyanRena',
            description: 'Myanmar mini-game arena: Connect Four, Tic-Tac-Toe, RPS and Wise Owl Quiz',
            start_url: './',
            scope: './',
            display: 'standalone',
            orientation: 'portrait',
            background_color: '#070b14',
            theme_color: '#0a0e17',
            icons: [
              {
                src: 'icon.svg',
                sizes: 'any',
                type: 'image/svg+xml',
                purpose: 'any maskable',
              },
            ],
          },
          null,
          2
        ),
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), emitPwaManifestPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(projectDir, './src'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: { output: { manualChunks: (id: string) => {
      if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) return 'firebase';
      if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react';
      if (id.includes('node_modules/three')) return 'three3d';
      if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) return 'motion';
      return undefined;
    } } },
  },
});
