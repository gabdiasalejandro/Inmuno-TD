import type Phaser from 'phaser';
import { CYTOKINE } from '../../game/effects';
import { LEFT_COLUMN, LINK_X, LINK_Y, MARROW_PANEL, type Rect } from '../layout';
import { isSpedUp } from '../format';
import { linkStubs } from './logic';
import type { HudModel } from './model';

/**
 * A thin teal line ties the meter to the things it speeds up: it runs along the gap under the
 * top bar, then down the gap beside the left column to the marrow panel and every card whose
 * redeploy is boosted. Only while the multipliers are above x1.
 */
export function drawLinks(g: Phaser.GameObjects.Graphics, meter: Rect | null, boostedCards: Rect[], m: HudModel): void {
  if (!meter || !m.effects) return;
  const marrowOn = isSpedUp(m.effects.marrow);
  const cards = boostedCards;
  if (!marrowOn && cards.length === 0) return;
  const meterX = meter.x + 24;
  const columnEdge = LEFT_COLUMN.x + LEFT_COLUMN.w;
  const stubs = linkStubs(marrowOn, MARROW_PANEL, cards);
  g.lineStyle(3, CYTOKINE, 0.85);
  g.lineBetween(meterX, meter.y + meter.h, meterX, LINK_Y);
  g.lineBetween(LINK_X, LINK_Y, meterX, LINK_Y);
  g.lineBetween(LINK_X, LINK_Y, LINK_X, Math.max(...stubs));
  g.fillStyle(CYTOKINE, 0.85).fillCircle(meterX, meter.y + meter.h, 4);
  for (const y of stubs) {
    g.lineBetween(columnEdge, y, LINK_X, y);
    g.fillStyle(CYTOKINE, 0.85).fillCircle(columnEdge, y, 4);
  }
  if (marrowOn) g.lineStyle(4, CYTOKINE, 0.7).strokeRoundedRect(MARROW_PANEL.x - 3, MARROW_PANEL.y - 3, MARROW_PANEL.w + 6, MARROW_PANEL.h + 6, 19);
  for (const c of cards) g.lineStyle(4, CYTOKINE, 0.7).strokeRoundedRect(c.x - 3, c.y - 3, c.w + 6, c.h + 6, 17);
}
