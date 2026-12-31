import { defineConfig } from 'vite';

export default defineConfig({
    // Relative paths, so the build works from any folder (itch.io, GitHub Pages, a sub-directory...).
    base: './',
    build: { chunkSizeWarningLimit: 900 },
});
