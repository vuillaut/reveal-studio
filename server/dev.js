// Mode développement : API sur 5174, Vite (avec rechargement à chaud) sur 5173.
import path from 'node:path';
import { createServer as createVite } from 'vite';
import { createServer } from './server.js';

const apiPort = 5174;
process.env.REVEAL_STUDIO_API_PORT = String(apiPort);
const decksDir = path.resolve(process.argv[2] || process.env.REVEAL_STUDIO_DECKS || 'decks');
const api = await createServer({ decksDir, logger: false });
await api.listen({ host: '127.0.0.1', port: apiPort });
const vite = await createVite({ configFile: path.resolve('vite.config.ts') });
await vite.listen();
vite.printUrls();
console.log(`Decks : ${decksDir}`);
