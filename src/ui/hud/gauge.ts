import type Phaser from 'phaser';
import { t } from '../../i18n';
import type { Rect } from '../layout';
import { gaugeModel, gaugeThrob } from './logic';
import type { HudModel } from './model';
import { INK, OUTLINE, WARN, WARN_TEXT, text } from './style';

const INFLAMMATION = 0xe39a6c;
const INFLAMMATION_HOT = 0xc9503f;

/** The tiers' start levels (0..1) and the level where the game is lost. */
export interface GaugeOptions {
  tiers: number[];
  defeatAt: number;
}

/**
 * Inflammation gauge: a bar split into its tiers (calm, then each collateral damage tier, darker as
 * it hurts more, defeat at the end). The marks sit where the rules change; the fill turns warm in
 * the damaging bands and throbs near defeat.
 */
export class InflammationGauge {
  private readonly label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, private readonly slot: Rect, private readonly options: GaugeOptions) {
    this.label = text(scene, 16, true).setText(t('hud.inflammation')).setPosition(slot.x + 16, slot.y + 7);
  }

  draw(g: Phaser.GameObjects.Graphics, m: HudModel): void {
    if (m.inflammation === null) return;
    const slot = this.slot;
    const bar = { x: slot.x + 16, y: slot.y + 38, w: slot.w - 32, h: 16 };
    const { level, marks, harm, harming } = gaugeModel(m.inflammation, this.options.defeatAt, this.options.tiers);
    // Tier bands under the fill: calm, then each damaging tier a little hotter than the last.
    g.fillStyle(OUTLINE, 0.12).fillRoundedRect(bar.x, bar.y, bar.w * harm, bar.h, { tl: 8, bl: 8, tr: 0, br: 0 });
    marks.forEach((start, i) => {
      const end = marks[i + 1] ?? 1;
      const last = i === marks.length - 1;
      g.fillStyle(INFLAMMATION_HOT, 0.22 + 0.2 * i).fillRoundedRect(bar.x + bar.w * start, bar.y, bar.w * (end - start), bar.h, {
        tl: 0,
        bl: 0,
        tr: last ? 8 : 0,
        br: last ? 8 : 0,
      });
    });
    const w = bar.w * level;
    if (w > 2) {
      const throb = gaugeThrob(level, marks, m.now);
      g.fillStyle(harming ? INFLAMMATION_HOT : INFLAMMATION, throb).fillRoundedRect(bar.x, bar.y, Math.max(w, 16), bar.h, 8);
      g.fillStyle(0xfbe3d6, 0.5).fillRoundedRect(bar.x + 3, bar.y + 2, Math.max(w, 16) - 6, 4, 2);
    }
    g.lineStyle(3, OUTLINE, 1).strokeRoundedRect(bar.x, bar.y, bar.w, bar.h, 8);
    // A mark where each damage tier begins, and a little flame at the end where the level is lost.
    for (const mark of marks) {
      const x = bar.x + bar.w * mark;
      g.lineStyle(3, OUTLINE, 1).lineBetween(x, bar.y - 6, x, bar.y + bar.h + 4);
    }
    const ex = bar.x + bar.w;
    g.fillStyle(WARN, 1).fillTriangle(ex - 7, bar.y - 2, ex + 7, bar.y - 2, ex, bar.y - 16);
    g.lineStyle(2, OUTLINE, 1).strokeTriangle(ex - 7, bar.y - 2, ex + 7, bar.y - 2, ex, bar.y - 16);
    this.label.setColor(harming ? WARN_TEXT : INK);
  }
}
