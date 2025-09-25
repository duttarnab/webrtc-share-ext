import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteStaticCopy } from 'vite-plugin-static-copy';

// https://vite.dev/config/
// export default defineConfig({
//   plugins: [react()],
// })

export default defineConfig({
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        {
          src: 'public/manifest.json',
          dest: '.',
        }
      ],
    }),
  ],
  build: {
    minify: false,
    outDir: 'dist',
    assetsDir: '', 
    rollupOptions: {
      input: {
        main: './index.html',
        background: './src/background/background.js',
        content: './src/content/content.js',
      },
      output: {
        entryFileNames: (chunkInfo) => {
          return chunkInfo.name === 'background'
          ? 'background.js'
          : chunkInfo.name === 'content'
            ? 'content.js'
            : '[name]-[hash].js';
        },
      },
    },
  },
});