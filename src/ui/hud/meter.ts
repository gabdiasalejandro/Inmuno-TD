import type Phaser from 'phaser';
import { CYTOKINE, drawEnergyOrb } from '../../game/effects';
import { formatMultiplier, isSpedUp } from '../format';
import { meterChips, type HudLayout, type Rect } from '../layout';
import { clamp01 } from './logic';
import type { HudModel } from './model';
import { INK, OUTLINE, drawCytokineIcon, text } from './style';

/** The cytokine meter in the top bar: a teal bar that bumps when particles arrive, plus its two effect chips. */
export class SignalMeter {
  private bumpAt = -Infinity;
  private readonly chipTexts: { marrow: Phaser.GameObjects.Text; recruit: Phaser.GameObjects.Text } | null = null;

  constructor(scene: Phaser.Scene, private readonly layout: HudLayout) {
    if (layout.meter) {
      this.chipTexts = { marrow: text(scene, 13, true).setOrigin(1, 0.5), recruit: text(scene, 13, true).setOrigin(1, 0.5) };
    }
  }

  /** Where cytokine particles should land: the middle of the meter, or null without one. */
  get target(): { x: number; y: number } | null {
    const m = this.layout.meter;
    return m ? { x: m.x + m.w / 2, y: m.y + m.h - 14 } : null;
  }

  /** A cytokine arrived: the meter bumps. */
  bump(now: number): void {
    this.bumpAt = now;
  }

  draw(g: Phaser.GameObjects.Graphics, m: HudModel): void {
    const rect = this.layout.meter;
    const bar = this.layout.meterBar;
    if (!rect || !bar || m.cytokines === null) return;
    const level = clamp01(m.cytokines);
    const bump = Math.max(0, 1 - (m.now - this.bumpAt) / 220);
    g.fillStyle(OUTLINE, 0.16).fillRoundedRect(bar.x, bar.y, bar.w, bar.h, 8);
    const w = bar.w * level;
    if (w > 2) {
      g.fillStyle(CYTOKINE, 1).fillRoundedRect(bar.x, bar.y, Math.max(w, 16), bar.h, 8);
      g.fillStyle(0xe8fbf8, 0.5).fillRoundedRect(bar.x + 3, bar.y + 2, Math.max(w, 16) - 6, 4, 2);
    }
    if (bump > 0) {
      g.lineStyle(4, CYTOKINE, bump).strokeRoundedRect(rect.x - 3 * bump, rect.y - 3 * bump, rect.w + 6 * bump, rect.h + 6 * bump, 18);
    }
    g.lineStyle(3, OUTLINE, 1).strokeRoundedRect(bar.x, bar.y, bar.w, bar.h, 8);
    // Cytokine icon: teal while the meter holds any signal.
    drawCytokineIcon(g, rect.x + 30, rect.y + 18, 1, level > 0.05 ? 0x1b7f76 : 0x9c8a87);
    if (m.effects) this.drawChips(g, m.effects, rect, bar);
  }

  /** Two chips under the label: what the meter does right now. Idle (grey) at x1, teal when it speeds things up. */
  private drawChips(g: Phaser.GameObjects.Graphics, effects: { marrow: number; recruit: number }, meter: Rect, bar: Rect): void {
    const chips = meterChips(meter, bar);
    const entries = [
      { rect: chips.marrow, value: effects.marrow, text: this.chipTexts?.marrow, icon: 'orb' },
      { rect: chips.recruit, value: effects.recruit, text: this.chipTexts?.recruit, icon: 'cell' },
    ] as const;
    for (const { rect, value, text: label, icon } of entries) {
      const lit = isSpedUp(value);
      g.fillStyle(lit ? CYTOKINE : OUTLINE, lit ? 0.3 : 0.1).fillRoundedRect(rect.x, rect.y, rect.w, rect.h, 10);
      g.lineStyle(2, lit ? CYTOKINE : OUTLINE, lit ? 1 : 0.35).strokeRoundedRect(rect.x, rect.y, rect.w, rect.h, 10);
      const ix = rect.x + 11;
      const iy = rect.y + rect.h / 2;
      if (icon === 'orb') {
        drawEnergyOrb(g, ix, iy, 6, lit ? 1 : 0.45);
      } else {
        // A tiny neutrophil: pale body, purple lobes.
        g.fillStyle(0xfbf7f2, lit ? 1 : 0.5).fillCircle(ix, iy, 6.5);
        g.lineStyle(2, OUTLINE, lit ? 1 : 0.45).strokeCircle(ix, iy, 6.5);
        g.fillStyle(0x7b4fa3, lit ? 1 : 0.5).fillCircle(ix - 2, iy - 1, 2).fillCircle(ix + 2, iy + 1, 2);
      }
      label
        ?.setText(formatMultiplier(value))
        .setColor(lit ? '#145F58' : INK)
        .setAlpha(lit ? 1 : 0.55)
        .setPosition(rect.x + rect.w - 6, rect.y + rect.h / 2 + 1);
    }
  }
}
