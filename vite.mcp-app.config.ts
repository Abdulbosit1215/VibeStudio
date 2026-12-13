import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';

// Builds the component picker into one self-contained HTML file, served as an MCP App
// (ui://vibestudio/components.html) that hosts render inline in the chat.
export default defineConfig({
  plugins: [viteSingleFile()],
  root: path.resolve(import.meta.dirname, 'src/mcp-app'),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/mcp-app'),
    emptyOutDir: true,
    rollupOptions: { input: path.resolve(import.meta.dirname, 'src/mcp-app/components.html') },
  },
});
