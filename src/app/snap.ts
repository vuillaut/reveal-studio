// Guides intelligents : accroche les bords et centres d'une boîte à ceux des autres blocs et de la slide.

import type { Frame } from '../core/deck';

export interface SnapResult {
  dx: number;
  dy: number;
  vx: number[]; // lignes verticales à afficher (x)
  hy: number[]; // lignes horizontales à afficher (y)
}

export function snapBox(box: Frame, targets: Frame[], W: number, H: number, threshold: number): SnapResult {
  const linesX = [0, W / 2, W];
  const linesY = [0, H / 2, H];
  for (const t of targets) {
    linesX.push(t.x, t.x + t.w / 2, t.x + t.w);
    linesY.push(t.y, t.y + t.h / 2, t.y + t.h);
  }
  const best = (cands: number[], lines: number[]) => {
    let d = Infinity;
    for (const c of cands) for (const l of lines) if (Math.abs(l - c) < Math.abs(d)) d = l - c;
    return Math.abs(d) <= threshold ? d : 0;
  };
  const cx = [box.x, box.x + box.w / 2, box.x + box.w];
  const cy = [box.y, box.y + box.h / 2, box.y + box.h];
  const dx = best(cx, linesX);
  const dy = best(cy, linesY);
  const eps = 0.5;
  const vx = [...new Set(linesX.filter((l) => cx.some((c) => Math.abs(c + dx - l) < eps)))];
  const hy = [...new Set(linesY.filter((l) => cy.some((c) => Math.abs(c + dy - l) < eps)))];
  return { dx, dy, vx: Math.abs(dx) <= threshold ? vx : [], hy: Math.abs(dy) <= threshold ? hy : [] };
}

export const GRID_SIZE = 20;
export const toGrid = (v: number) => Math.round(v / GRID_SIZE) * GRID_SIZE;
