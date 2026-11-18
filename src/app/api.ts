// Appels au serveur local.

export interface DeckSummary {
  id: string;
  title: string;
  updated: number;
}

async function check(res: Response) {
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      msg = (await res.json()).error || msg;
    } catch {
      /* corps non JSON */
    }
    throw new Error(msg);
  }
  return res;
}

export async function listDecks(): Promise<DeckSummary[]> {
  return (await check(await fetch('/api/decks'))).json();
}

export async function createDeck(title: string, html: string): Promise<string> {
  const res = await check(
    await fetch('/api/decks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title, html }),
    }),
  );
  return (await res.json()).id;
}

export async function loadDeck(id: string): Promise<{ id: string; html: string; customCss: string }> {
  return (await check(await fetch(`/api/decks/${encodeURIComponent(id)}`))).json();
}

export async function saveHtml(id: string, html: string) {
  await check(
    await fetch(`/api/decks/${encodeURIComponent(id)}/index.html`, {
      method: 'PUT',
      headers: { 'content-type': 'text/html' },
      body: html,
    }),
  );
}

export async function saveCss(id: string, css: string) {
  await check(
    await fetch(`/api/decks/${encodeURIComponent(id)}/custom.css`, {
      method: 'PUT',
      headers: { 'content-type': 'text/css' },
      body: css,
    }),
  );
}

export async function uploadMedia(id: string, file: File): Promise<string> {
  const res = await check(
    await fetch(`/api/decks/${encodeURIComponent(id)}/media?name=${encodeURIComponent(file.name || 'image.png')}`, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: file,
    }),
  );
  return (await res.json()).path;
}
