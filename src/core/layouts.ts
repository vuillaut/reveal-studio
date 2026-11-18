// Mises en page proposées par le sélecteur de nouvelle slide.

import { getConfig } from './deck';
import { createTextBlock, newSlide } from './ops';

export interface Layout {
  id: string;
  label: string;
  build: (doc: Document) => Element;
}

function dims(doc: Document) {
  const c = getConfig(doc);
  return { W: c.width, H: c.height, M: Math.round(c.width * 0.07) };
}

export const LAYOUTS: Layout[] = [
  { id: 'blank', label: 'Vide', build: (doc) => newSlide(doc) },
  {
    id: 'title',
    label: 'Titre',
    build: (doc) => {
      const { W, H, M } = dims(doc);
      const s = newSlide(doc);
      s.appendChild(createTextBlock(doc, { x: M, y: H * 0.3, w: W - 2 * M, h: 130 }, '<h1>Titre de la présentation</h1>'));
      s.appendChild(createTextBlock(doc, { x: M, y: H * 0.3 + 150, w: W - 2 * M, h: 60 }, '<p>Sous-titre</p>'));
      return s;
    },
  },
  {
    id: 'title-text',
    label: 'Titre et texte',
    build: (doc) => {
      const { W, H, M } = dims(doc);
      const s = newSlide(doc);
      s.appendChild(createTextBlock(doc, { x: M, y: 50, w: W - 2 * M, h: 90 }, '<h2>Titre</h2>'));
      s.appendChild(
        createTextBlock(
          doc,
          { x: M, y: 160, w: W - 2 * M, h: H - 220 },
          '<ul><li>Premier point</li><li>Deuxième point</li><li>Troisième point</li></ul>',
        ),
      );
      return s;
    },
  },
  {
    id: 'two-columns',
    label: 'Deux colonnes',
    build: (doc) => {
      const { W, H, M } = dims(doc);
      const s = newSlide(doc);
      const colW = (W - 2 * M - 40) / 2;
      s.appendChild(createTextBlock(doc, { x: M, y: 50, w: W - 2 * M, h: 90 }, '<h2>Titre</h2>'));
      s.appendChild(createTextBlock(doc, { x: M, y: 160, w: colW, h: H - 220 }, '<p>Colonne de gauche</p>'));
      s.appendChild(createTextBlock(doc, { x: M + colW + 40, y: 160, w: colW, h: H - 220 }, '<p>Colonne de droite</p>'));
      return s;
    },
  },
  {
    id: 'section',
    label: 'Intertitre',
    build: (doc) => {
      const { W, H, M } = dims(doc);
      const s = newSlide(doc);
      s.appendChild(createTextBlock(doc, { x: M, y: H / 2 - 60, w: W - 2 * M, h: 120 }, '<h1>Partie 1</h1>'));
      return s;
    },
  },
];
