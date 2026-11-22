import type Phaser from 'phaser';
import { CYTOKINE, CYTOKINE_DARK } from '../../game/effects';
import type { Rect } from '../layout';
import { clamp01 } from './logic';
import type { HudModel } from './model';
import { OUTLINE, PANEL_SHADE, drawCytokineIcon } from './style';

/**
 * Hold-to-release button. Its teal fill shows how much charge the cells hold (against the
 * meter's maximum, the most one hold can matter); it sinks while held and greys out when empty.
 */
export function drawRelease(g: Phaser.GameObjects.Graphics, rect: Rect | null, m: HudModel): void {
  if (!rect || !m.release) return;
  const { stored, max, held } = m.release;
  const ready = stored >= 0.5;
  const sink = held ? 4 : 0;
  const r = { ...rect, y: rect.y + sink };
  if (!held) g.fillStyle(PANEL_SHADE, 1).fillRoundedRect(r.x, r.y + 4, r.w, r.h, 22);
  g.fillStyle(held ? 0xd7ece9 : 0xfbf3ef, 1).fillRoundedRect(r.x, r.y, r.w, r.h, 22);
  const share = clamp01(stored / max);
  if (share > 0) {
    const glow = held ? 0.55 + 0.25 * Math.sin(m.now / 90) : 0.4;
    g.fillStyle(CYTOKINE, glow).fillRoundedRect(r.x + 4, r.y + 4, Math.max(18, (r.w - 8) * share), r.h - 8, 18);
  }
  g.lineStyle(held ? 5 : 4, held ? CYTOKINE_DARK : OUTLINE, 1).strokeRoundedRect(r.x, r.y, r.w, r.h, 22);
  // The cytokine icon at the button's centre, in ink when charge is stored and grey when it is not.
  drawCytokineIcon(g, r.x + r.w / 2, r.y + r.h / 2, 1.5, ready ? 0x3a2a2a : 0x9c8a87);
}
