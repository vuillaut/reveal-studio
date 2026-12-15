// Serveur local de reveal-studio : lit et écrit les dossiers de decks, sert l'interface et les présentations.

import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import JSZip from 'jszip';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,80}$/i;

const FONTS = [
  ['montserrat', [400, 700]],
  ['open-sans', [400, 700]],
  ['lato', [400, 700]],
  ['league-gothic', [400]],
  ['josefin-sans', [400, 700]],
  ['merriweather-sans', [400, 700]],
  ['oxygen', [400, 700]],
  ['quicksand', [400, 700]],
];

/** Fichiers de lib/ copiés dans chaque deck : [source absolue, chemin dans le deck]. */
function libFiles() {
  const reveal = path.dirname(require.resolve('reveal.js/package.json'));
  const files = [
    [path.join(reveal, 'dist/reveal.css'), 'lib/reveal/reveal.css'],
    [path.join(reveal, 'dist/reveal.js'), 'lib/reveal/reveal.js'],
    [path.join(reveal, 'plugin/notes/notes.js'), 'lib/reveal/plugin/notes/notes.js'],
    [path.join(reveal, 'plugin/highlight/highlight.js'), 'lib/reveal/plugin/highlight/highlight.js'],
    [path.join(reveal, 'plugin/highlight/monokai.css'), 'lib/reveal/plugin/highlight/monokai.css'],
    [path.join(ROOT, 'deck-assets/gui.css'), 'lib/gui.css'],
    [path.join(ROOT, 'deck-assets/gui-runtime.js'), 'lib/gui-runtime.js'],
  ];
  for (const [slug, weights] of FONTS) {
    const dir = path.join(path.dirname(require.resolve(`@fontsource/${slug}/package.json`)), 'files');
    for (const w of weights) {
      const name = `${slug}-latin-${w}-normal.woff2`;
      files.push([path.join(dir, name), `lib/fonts/${name}`]);
    }
  }
  return files;
}

function slugify(s) {
  return (
    String(s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'presentation'
  );
}

async function writeAtomic(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, file);
}

async function walk(dir, base = dir) {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full, base)));
    else out.push(path.relative(base, full));
  }
  return out;
}

export async function createServer({ decksDir, distDir, logger = false }) {
  await fs.mkdir(decksDir, { recursive: true });
  const app = Fastify({ logger, bodyLimit: 200 * 1024 * 1024 });

  for (const type of ['text/html', 'text/css', 'text/plain']) {
    app.addContentTypeParser(type, { parseAs: 'string' }, (_req, body, done) => done(null, body));
  }
  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
  app.addContentTypeParser(/^(image|video|audio|font)\//, { parseAs: 'buffer' }, (_req, body, done) => done(null, body));

  const deckDir = (id) => {
    if (!ID_RE.test(id)) {
      const err = new Error('Identifiant de deck invalide');
      err.statusCode = 400;
      throw err;
    }
    return path.join(decksDir, id);
  };

  /**
   * Copie dans le deck les fichiers de lib/ qu'il charge. Un deck reveal-studio (lib/gui.css) reçoit tout ;
   * un deck écrit à la main ne reçoit que lib/gui-blocks.css, et seulement s'il le charge.
   * `refresh` réécrit les fichiers présents (à l'ouverture) ; sinon seuls les manquants sont copiés.
   */
  async function ensureLib(dir, refresh = true) {
    // Seuls les vrais <link> du <head> comptent : pas ceux d'un commentaire ou d'un script.
    const file = await fs.readFile(path.join(dir, 'index.html'), 'utf8').catch(() => '');
    const html = (/<head[\s>][\s\S]*?<\/head>/i.exec(file)?.[0] ?? '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<script\b[\s\S]*?<\/script>/gi, '');
    const links = (name) => new RegExp(`<link\\b[^>]*\\shref\\s*=\\s*["']?(\\./)?lib/${name.replace('.', '\\.')}["'\\s>]`, 'i').test(html);
    const studio = links('gui.css');
    let files;
    if (studio) files = libFiles();
    else if (links('gui-blocks.css')) files = [[path.join(ROOT, 'deck-assets/gui-blocks.css'), 'lib/gui-blocks.css']];
    else return;
    for (const [src, rel] of files) {
      const dest = path.join(dir, rel);
      if (!refresh && existsSync(dest)) continue;
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.copyFile(src, dest);
    }
    if (!studio) return;
    const css = path.join(dir, 'custom.css');
    if (!existsSync(css)) await fs.writeFile(css, '/* Vos styles personnalisés */\n');
    await fs.mkdir(path.join(dir, 'media'), { recursive: true });
  }

  // --- API

  app.get('/api/decks', async () => {
    const entries = await fs.readdir(decksDir, { withFileTypes: true });
    const decks = [];
    for (const e of entries) {
      if (!e.isDirectory() || !ID_RE.test(e.name)) continue;
      const file = path.join(decksDir, e.name, 'index.html');
      if (!existsSync(file)) continue;
      const [html, stat] = await Promise.all([fs.readFile(file, 'utf8'), fs.stat(file)]);
      const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() || e.name;
      decks.push({ id: e.name, title, updated: stat.mtimeMs });
    }
    decks.sort((a, b) => b.updated - a.updated);
    return decks;
  });

  app.post('/api/decks', async (req, reply) => {
    const { title, html } = req.body || {};
    if (typeof html !== 'string' || !html.includes('class="slides"')) {
      return reply.code(400).send({ error: 'HTML de deck attendu' });
    }
    const base = slugify(title || 'presentation');
    let id = base;
    for (let i = 2; existsSync(path.join(decksDir, id)); i++) id = `${base}-${i}`;
    const dir = deckDir(id);
    await fs.mkdir(dir, { recursive: true });
    await writeAtomic(path.join(dir, 'index.html'), html);
    await ensureLib(dir);
    return { id };
  });

  app.get('/api/decks/:id', async (req, reply) => {
    const dir = deckDir(req.params.id);
    const file = path.join(dir, 'index.html');
    if (!existsSync(file)) return reply.code(404).send({ error: 'Deck introuvable' });
    await ensureLib(dir);
    const [html, customCss] = await Promise.all([
      fs.readFile(file, 'utf8'),
      fs.readFile(path.join(dir, 'custom.css'), 'utf8').catch(() => ''),
    ]);
    return { id: req.params.id, html, customCss };
  });

  app.put('/api/decks/:id/index.html', async (req, reply) => {
    const dir = deckDir(req.params.id);
    if (!existsSync(dir)) return reply.code(404).send({ error: 'Deck introuvable' });
    if (typeof req.body !== 'string') return reply.code(400).send({ error: 'HTML attendu' });
    await writeAtomic(path.join(dir, 'index.html'), req.body);
    await ensureLib(dir, false);
    return { ok: true };
  });

  app.put('/api/decks/:id/custom.css', async (req, reply) => {
    const dir = deckDir(req.params.id);
    if (!existsSync(dir)) return reply.code(404).send({ error: 'Deck introuvable' });
    await writeAtomic(path.join(dir, 'custom.css'), typeof req.body === 'string' ? req.body : '');
    return { ok: true };
  });

  app.post('/api/decks/:id/media', async (req, reply) => {
    const dir = deckDir(req.params.id);
    if (!existsSync(dir)) return reply.code(404).send({ error: 'Deck introuvable' });
    const raw = String(req.query.name || 'fichier');
    const ext = path.extname(raw).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const stem = slugify(path.basename(raw, path.extname(raw))) || 'fichier';
    let name = `${stem}${ext}`;
    for (let i = 2; existsSync(path.join(dir, 'media', name)); i++) name = `${stem}-${i}${ext}`;
    await writeAtomic(path.join(dir, 'media', name), req.body);
    return { path: `media/${name}` };
  });

  app.get('/api/decks/:id/export.zip', async (req, reply) => {
    const dir = deckDir(req.params.id);
    if (!existsSync(dir)) return reply.code(404).send({ error: 'Deck introuvable' });
    await ensureLib(dir);
    const zip = new JSZip();
    const root = zip.folder(req.params.id);
    for (const rel of await walk(dir)) {
      if (rel.split(path.sep)[0] === '.reveal-studio' || rel.endsWith('.tmp') || path.basename(rel) === '.DS_Store') continue;
      root.file(rel.split(path.sep).join('/'), await fs.readFile(path.join(dir, rel)));
    }
    const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    reply
      .header('content-type', 'application/zip')
      .header('content-disposition', `attachment; filename="${req.params.id}.zip"`)
      .send(buf);
  });

  // --- Présentations (le dossier du deck, servi tel quel)

  await app.register(fastifyStatic, {
    root: decksDir,
    prefix: '/decks/',
    decorateReply: false,
    cacheControl: false,
    etag: false,
    lastModified: false,
    setHeaders: (res) => res.setHeader('cache-control', 'no-store'),
  });

  // --- Interface compilée

  if (distDir && existsSync(distDir)) {
    await app.register(fastifyStatic, { root: distDir, prefix: '/', decorateReply: false });
  }

  return app;
}
