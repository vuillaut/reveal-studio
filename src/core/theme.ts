// Préréglages de thème et lecture/écriture du bloc <style id="gui-theme">.

export interface ThemeVars {
  bg: string;
  text: string;
  heading: string;
  accent: string;
  'font-heading': string;
  'font-body': string;
}

export interface ColorPreset {
  id: string;
  label: string;
  bg: string;
  text: string;
  heading: string;
  accent: string;
}

export const COLOR_PRESETS: ColorPreset[] = [
  { id: 'white-blue', label: 'Blanc / bleu', bg: '#ffffff', text: '#333333', heading: '#111111', accent: '#2a76dd' },
  { id: 'sand-blue', label: 'Sable / bleu', bg: '#f0f1eb', text: '#333333', heading: '#222222', accent: '#3b759e' },
  { id: 'beige-brown', label: 'Beige / brun', bg: '#f7f2d3', text: '#333333', heading: '#5c3d1e', accent: '#8b743d' },
  { id: 'silver-green', label: 'Argent / vert', bg: '#dddddd', text: '#333333', heading: '#222222', accent: '#2f855a' },
  { id: 'sky-blue', label: 'Ciel / bleu', bg: '#dceefc', text: '#333333', heading: '#1d3557', accent: '#2a76dd' },
  { id: 'mint-beige', label: 'Menthe / beige', bg: '#a3e4d7', text: '#1f2d2a', heading: '#0e1d1a', accent: '#7a5c2e' },
  { id: 'coral-blue', label: 'Corail / bleu', bg: '#f8a488', text: '#1d2433', heading: '#111827', accent: '#1d4ed8' },
  { id: 'yellow-black', label: 'Jaune / noir', bg: '#fff000', text: '#000000', heading: '#000000', accent: '#000000' },
  { id: 'grey-blue', label: 'Gris / bleu', bg: '#4b5563', text: '#f3f4f6', heading: '#ffffff', accent: '#93c5fd' },
  { id: 'cobalt-orange', label: 'Cobalt / orange', bg: '#13335a', text: '#f1f5f9', heading: '#ffffff', accent: '#f59e0b' },
  { id: 'asphalt-orange', label: 'Asphalte / orange', bg: '#2c3e50', text: '#ecf0f1', heading: '#ffffff', accent: '#ff9f1a' },
  { id: 'forest-yellow', label: 'Forêt / jaune', bg: '#1f3a2c', text: '#f0f4ef', heading: '#ffffff', accent: '#ffd166' },
  { id: 'black-blue', label: 'Noir / bleu', bg: '#111111', text: '#eeeeee', heading: '#ffffff', accent: '#4ea1ff' },
  { id: 'black-mint', label: 'Noir / menthe', bg: '#111111', text: '#eeeeee', heading: '#ffffff', accent: '#3ed6b0' },
  { id: 'black-orange', label: 'Noir / orange', bg: '#222222', text: '#eeeeee', heading: '#ffffff', accent: '#ff8a00' },
];

export interface FontPreset {
  id: string;
  label: string;
  heading: string;
  body: string;
}

export const FONT_PRESETS: FontPreset[] = [
  { id: 'montserrat', label: 'Montserrat / Open Sans', heading: '"Montserrat", sans-serif', body: '"Open Sans", sans-serif' },
  { id: 'league', label: 'League Gothic / Lato', heading: '"League Gothic", sans-serif', body: '"Lato", sans-serif' },
  { id: 'opensans', label: 'Open Sans', heading: '"Open Sans", sans-serif', body: '"Open Sans", sans-serif' },
  { id: 'josefine', label: 'Josefin Sans / Lato', heading: '"Josefin Sans", sans-serif', body: '"Lato", sans-serif' },
  { id: 'merriweather', label: 'Merriweather Sans / Oxygen', heading: '"Merriweather Sans", sans-serif', body: '"Oxygen", sans-serif' },
  { id: 'quicksand', label: 'Quicksand / Open Sans', heading: '"Quicksand", sans-serif', body: '"Open Sans", sans-serif' },
  { id: 'helvetica', label: 'Helvetica', heading: 'Helvetica, Arial, sans-serif', body: 'Helvetica, Arial, sans-serif' },
  { id: 'palatino', label: 'Palatino', heading: 'Palatino, "Palatino Linotype", serif', body: 'Palatino, "Palatino Linotype", serif' },
];

export const THEME_KEYS: (keyof ThemeVars)[] = ['bg', 'text', 'heading', 'accent', 'font-heading', 'font-body'];

export const DEFAULT_THEME: ThemeVars = {
  bg: COLOR_PRESETS[0].bg,
  text: COLOR_PRESETS[0].text,
  heading: COLOR_PRESETS[0].heading,
  accent: COLOR_PRESETS[0].accent,
  'font-heading': FONT_PRESETS[0].heading,
  'font-body': FONT_PRESETS[0].body,
};

/** Texte canonique du bloc <style id="gui-theme">. `:host` sert au rendu dans l'éditeur (shadow DOM). */
export function themeCss(vars: ThemeVars): string {
  const lines = THEME_KEYS.map((k) => `  --gui-${k}: ${vars[k]};`);
  return `\n:root, :host {\n${lines.join('\n')}\n}\n`;
}

export function parseThemeCss(css: string): ThemeVars {
  const vars: ThemeVars = { ...DEFAULT_THEME };
  const re = /--gui-([a-z-]+)\s*:\s*([^;}]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    const k = m[1] as keyof ThemeVars;
    if (THEME_KEYS.includes(k)) vars[k] = m[2].trim();
  }
  return vars;
}
