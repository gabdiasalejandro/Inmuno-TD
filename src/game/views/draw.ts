import type Phaser from 'phaser';
import type { BoardLayout } from '../layout';
import { ANTIGEN, ANTIGEN_EDGE, BAR_BACK } from './palette';

export function drawBar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fraction: number, color: number): void {
  g.fillStyle(BAR_BACK, 0.85).fillRoundedRect(x - 2, y - 2, w + 4, h + 4, (h + 4) / 2);
  const fw = w * Math.max(0, Math.min(1, fraction));
  if (fw > 1) g.fillStyle(color, 1).fillRoundedRect(x, y, fw, h, Math.min(h / 2, fw / 2));
}

/** Antigen slots over a dendritic cell's head: gold for each fragment it carries, empty for the room left. */
export function drawLoad(g: Phaser.GameObjects.Graphics, layout: BoardLayout, x: number, foot: number, load: number, capacity: number): void {
  const r = 7;
  const y = foot - layout.cellH * 0.92;
  for (let i = 0; i < capacity; i++) {
    const cx = x + (i - (capacity - 1) / 2) * (r * 2 + 6);
    if (i < load) g.fillStyle(ANTIGEN, 1).fillCircle(cx, y, r);
    g.lineStyle(3, ANTIGEN_EDGE, i < load ? 1 : 0.35).strokeCircle(cx, y, r);
  }
}
