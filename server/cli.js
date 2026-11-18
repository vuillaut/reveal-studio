#!/usr/bin/env node
// Lance reveal-studio : `reveal-studio [dossier-des-decks] [--port 4173] [--no-open]`
import { exec } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from './server.js';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const port = Number(flag('--port') || process.env.PORT || 4173);
const noOpen = args.includes('--no-open');
const positional = args.filter((a) => !a.startsWith('--'));
const decksDir = path.resolve(positional[0] || process.env.REVEAL_STUDIO_DECKS || 'decks');
const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');

const app = await createServer({ decksDir, distDir });
await app.listen({ host: '127.0.0.1', port });
const url = `http://127.0.0.1:${port}/`;
console.log(`reveal-studio : ${url}`);
console.log(`Decks : ${decksDir}`);
if (!noOpen) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start ""' : 'xdg-open';
  exec(`${cmd} ${url}`);
}
