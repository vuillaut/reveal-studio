// Rendu d'une slide dans un shadow DOM : le CSS du deck n'atteint pas l'interface, et inversement.

import hljs from 'highlight.js/lib/common';
import guiCss from '../../deck-assets/gui.css?raw';
import monokaiCss from 'reveal.js/plugin/highlight/monokai.css?raw';

hljs.configure({ ignoreUnescapedHTML: true });

const BASE_CSS = `
:host { display: block; position: relative; }
.gui-stage { position: absolute; left: 0; top: 0; overflow: hidden; transform-origin: 0 0; background-color: var(--gui-bg); }
.gui-stage .slide-bg { position: absolute; inset: 0; background-position: center; background-repeat: no-repeat; }
.gui-stage .slides { position: absolute; inset: 0; }
.gui-stage .slides > section { position: absolute; inset: 0; display: block; }
.gui-stage .fragment { opacity: 1 !important; visibility: inherit !important; transform: none !important; }
.gui-stage aside.notes { display: none; }
.gui-stage .sl-block { user-select: none; -webkit-user-select: none; }
.gui-stage [contenteditable] { outline: none; cursor: text; user-select: text; -webkit-user-select: text; }
.gui-stage a { pointer-events: none; }
`;

const sheets = {
  base: new CSSStyleSheet(),
  gui: new CSSStyleSheet(),
  code: new CSSStyleSheet(),
  theme: new CSSStyleSheet(),
  custom: new CSSStyleSheet(),
};
sheets.base.replaceSync(BASE_CSS);
// Les @font-face ne fonctionnent pas dans un shadow DOM : les polices sont chargées par la page.
sheets.gui.replaceSync(guiCss.replace(/@font-face\s*{[^}]*}/g, ''));
sheets.code.replaceSync(monokaiCss);

let lastTheme = '';
let lastCustom = '';

export function setDeckCss(themeCss: string, customCss: string) {
  if (themeCss !== lastTheme) {
    sheets.theme.replaceSync(themeCss);
    lastTheme = themeCss;
  }
  if (customCss !== lastCustom) {
    try {
      sheets.custom.replaceSync(customCss);
    } catch {
      /* CSS invalide : on garde la version précédente */
    }
    lastCustom = customCss;
  }
}

const allSheets = () => [sheets.base, sheets.gui, sheets.code, sheets.theme, sheets.custom];

export interface StageOptions {
  width: number;
  height: number;
  scale: number;
  highlight?: boolean;
}

/** Affiche une copie de `section` dans `host`. Renvoie la copie (pour les retours visuels pendant un glisser). */
export function renderSlide(host: HTMLElement, section: Element, o: StageOptions): HTMLElement {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = allSheets();
  root.replaceChildren();
  const stage = document.createElement('div');
  stage.className = 'reveal gui-stage';
  stage.style.width = `${o.width}px`;
  stage.style.height = `${o.height}px`;
  stage.style.transform = `scale(${o.scale})`;

  const bg = document.createElement('div');
  bg.className = 'slide-bg';
  const color = section.getAttribute('data-background-color');
  const image = section.getAttribute('data-background-image');
  const size = section.getAttribute('data-background-size') || 'cover';
  if (color) bg.style.backgroundColor = color;
  if (image) {
    bg.style.backgroundImage = `url("${image.replace(/"/g, '\\"')}")`;
    bg.style.backgroundSize = size === 'original' ? 'auto' : size;
  }

  const slides = document.createElement('div');
  slides.className = 'slides';
  const clone = document.importNode(section, true) as HTMLElement;
  clone.querySelectorAll('section').forEach((s) => s.remove());
  slides.appendChild(clone);
  stage.append(bg, slides);
  root.appendChild(stage);
  host.style.width = `${o.width * o.scale}px`;
  host.style.height = `${o.height * o.scale}px`;

  if (o.highlight !== false) {
    clone.querySelectorAll('pre code').forEach((c) => {
      try {
        hljs.highlightElement(c as HTMLElement);
      } catch {
        /* langage inconnu */
      }
    });
  }
  return clone;
}

export function stageBlock(host: HTMLElement, id: string): HTMLElement | null {
  return host.shadowRoot?.querySelector(`.sl-block[data-block-id="${id}"]`) ?? null;
}
