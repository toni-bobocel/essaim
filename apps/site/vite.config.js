import { defineConfig } from 'vite'

// Relative base so the build also works from a GitHub Pages sub-path.
export default defineConfig({
  base: './',
  server: { port: 5190 },
  // three.js alone is ~550 kB; splitting it would only add a request before the first frame.
  build: { chunkSizeWarningLimit: 700 },
})
