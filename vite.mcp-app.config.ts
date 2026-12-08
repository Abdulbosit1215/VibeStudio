import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';

// Builds the component picker into one self-contained HTML file, served as an MCP App
// (ui://vibestudio/components.html) that hosts render inline in the chat.
export default defineConfig({
  plugins: [viteSingleFile()],
  root: path.resolve(__dirname, 'src/mcp-app'),
  build: {
    outDir: path.resolve(__dirname, 'dist/mcp-app'),
    emptyOutDir: true,
    rollupOptions: { input: path.resolve(__dirname, 'src/mcp-app/components.html') },
  },
});
