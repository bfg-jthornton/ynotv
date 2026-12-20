import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { createHash } from 'crypto';
import { readFileSync } from 'fs';

/**
 * The database set-up's own source text, hashed at build time (db/index.ts,
 * from applySchema up to cleanUpOrphans). initSchema skips the set-up when this
 * matches the last full run. Hashing the minified function instead changed on
 * every build (the minifier renames variables), so every update re-ran it.
 */
function dbSchemaSourceHash(): string {
  const source = readFileSync(path.resolve(__dirname, 'src/db/index.ts'), 'utf8').replace(/\r\n/g, '\n');
  const start = source.indexOf('private async applySchema(');
  const end = source.indexOf('private async cleanUpOrphans(');
  if (start < 0 || end < start) throw new Error('db/index.ts: applySchema not found for the schema hash');
  return createHash('sha256').update(source.slice(start, end)).digest('hex').slice(0, 16);
}

export default defineConfig({
  plugins: [react()],
  define: {
    __DB_SCHEMA_SOURCE_HASH__: JSON.stringify(dbSchemaSourceHash()),
  },
  base: './', // Relative paths for Tauri app loading
  resolve: {
    alias: {
      '@root': path.resolve(__dirname, '../..'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    cssMinify: true,
    // Ensure CSS is properly extracted and not inlined
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        // Ensure proper asset naming
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  esbuild: {
    // Strip console.* and debugger in production builds
    drop: process.env.NODE_ENV === 'production' ? ['console', 'debugger'] : [],
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  // Optimize CSS handling
  css: {
    devSourcemap: true,
  },
});
