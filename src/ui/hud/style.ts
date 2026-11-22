import type Phaser from 'phaser';
import { UI_FONT } from '../../game/effects';
import type { Rect } from '../layout';

export const INK = '#3A2A2A';
export const INK_LIGHT = '#FBF7F2';
export const WARN_TEXT = '#A8392F';
export const OUTLINE = 0x3a2a2a;
export const PANEL = 0xf3e4e0;
export const PANEL_SHADE = 0xc9a6a1;
/** The left column's own fill, a notch darker than the cards standing on it. */
export const COLUMN = 0xe9d6d1;
export const SELECTED = 0x7b4fa3;
export const WARN = 0xb5483f;

export function text(scene: Phaser.Scene, size: number, bold = false, color = INK): Phaser.GameObjects.Text {
  return scene.add
    .text(0, 0, '', { fontFamily: UI_FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' })
    .setDepth(7);
}

export function panel(g: Phaser.GameObjects.Graphics, r: Rect, radius: number, fill = PANEL, alpha = 1): void {
  g.fillStyle(PANEL_SHADE, alpha).fillRoundedRect(r.x, r.y + 5, r.w, r.h, radius);
  g.fillStyle(fill, alpha).fillRoundedRect(r.x, r.y, r.w, r.h, radius);
  g.lineStyle(4, OUTLINE, alpha).strokeRoundedRect(r.x, r.y, r.w, r.h, radius);
}

/** Cytokine icon: three signal dots joined in a triangle, centred on (x, y), `scale` times its size. */
export function drawCytokineIcon(g: Phaser.GameObjects.Graphics, x: number, y: number, scale: number, color: number): void {
  const p = (dx: number, dy: number): [number, number] => [x + dx * scale, y + dy * scale];
  const [a, b, c] = [p(-8, 6), p(0, -7), p(8, 6)];
  g.lineStyle(2.5 * scale, color, 1).lineBetween(a[0], a[1], b[0], b[1]).lineBetween(b[0], b[1], c[0], c[1]).lineBetween(a[0], a[1], c[0], c[1]);
  for (const [px, py] of [a, b, c]) g.fillStyle(color, 1).fillCircle(px, py, 4 * scale);
}
