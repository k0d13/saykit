import { readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'tsdown';

const CLIENT_IMPORT = '"use client"; import { useSay as GET_SAY } from "./client.mjs";';
const SERVER_IMPORT = 'import { getSay as GET_SAY } from "./server.mjs";';

export default defineConfig({
  entry: [
    'src/runtime/index.ts',
    'src/runtime/client.ts',
    'src/runtime/client.server.ts',
    'src/runtime/server.ts',
  ],
  target: 'es2022',
  // Unbundled so the server build of the client entry imports the `"use client"` module, keeping
  // the boundary. The specifiers are rewritten to the built names below
  deps: { neverBundle: ['./client.js', './server.js'] },
  outputOptions: { comments: { jsdoc: false } },
  async onSuccess() {
    const clientServer = await readFile('dist/client.server.mjs', 'utf8');
    await writeFile(
      'dist/client.server.mjs',
      clientServer.replace(/(["'])\.\/(client|server)\.js\1/g, '$1./$2.mjs$1'),
    );

    const index = await readFile('dist/index.mjs', 'utf8');
    await writeFile('dist/index.server.mjs', SERVER_IMPORT + index);
    // The `"use client"` build stays `dist/index.mjs`: as `index.client.mjs`, import guards denying
    // `**/*.client.*` on the server (TanStack Start) rejected it
    await writeFile('dist/index.mjs', CLIENT_IMPORT + index);
  },
});
