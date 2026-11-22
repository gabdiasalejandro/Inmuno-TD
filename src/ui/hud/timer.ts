import type Phaser from 'phaser';
import { t } from '../../i18n';
import { levelProgress } from '../../game/levelView';
import { formatClock } from '../format';
import type { Rect } from '../layout';
import { antigenFraction, bossFraction, bossPercent, progressFillWidth, progressMarkerX, timerBar } from './logic';
import type { HudModel } from './model';
import { OUTLINE, text } from './style';

const TIME_FILL = 0x8aa9b8;
const TIME_LOW = 0xc98a6a;
/** Antigen gold: the fragment the dendritic cell carries (S. aureus body colour of the style guide). */
const ANTIGEN = 0xf2c230;
const BOSS_FILL = 0xd9a21b;
const FIBRIN = 0xe8c9a0;
const PROGRESS = 0x8db28a;
const PROGRESS_LIGHT = 0xb9d3a8;

/** The top-bar panel's content: the survive countdown, or the level's own goal (boss health, antigen, clear progress). */
export class TimerPanel {
  private readonly label: Phaser.GameObjects.Text;
  private readonly value: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, private readonly rect: Rect, clear: boolean) {
    // Label and value share one row: label left, value right, and the bar under both.
    // Clear levels have neither: only the progress bar and its little bacterium.
    this.label = text(scene, 17, true)
      .setText(clear ? '' : t('hud.time_left'))
      .setVisible(!clear)
      .setOrigin(0, 0)
      .setPosition(rect.x + 16, rect.y + 9);
    this.value = text(scene, 26, true)
      .setVisible(!clear)
      .setOrigin(1, 0)
      .setPosition(rect.x + rect.w - 16, rect.y + 4);
  }

  draw(g: Phaser.GameObjects.Graphics, m: HudModel): void {
    const rect = this.rect;
    // Boss levels show the boss's health, with the abscess wall laid over it while it stands.
    if (m.boss) {
      const { hp, max, shield, shieldMax } = m.boss;
      this.label.setText(t('hud.boss')).setVisible(true);
      this.value.setText(`${bossPercent(hp, max)}%`).setVisible(true);
      const bar = { x: rect.x + 16, y: rect.y + 40, w: rect.w - 32, h: 18 };
      g.fillStyle(OUTLINE, 0.14).fillRoundedRect(bar.x, bar.y, bar.w, bar.h, 9);
      const fraction = bossFraction(hp, max);
      if (fraction > 0) g.fillStyle(BOSS_FILL, 1).fillRoundedRect(bar.x, bar.y, Math.max(bar.w * fraction, 18), bar.h, 9);
      if (shield > 0 && shieldMax > 0) {
        g.fillStyle(FIBRIN, 0.95).fillRoundedRect(bar.x, bar.y + 4, Math.max(bar.w * (shield / shieldMax), 18), bar.h - 8, 5);
      }
      g.lineStyle(3, OUTLINE, 1).strokeRoundedRect(bar.x, bar.y, bar.w, bar.h, 9);
      return;
    }
    // Antigen levels count what reached the lymph node, the win condition, instead of time or bacteria.
    if (m.antigen) {
      const { delivered, needed } = m.antigen;
      this.label.setText(t('hud.antigen')).setVisible(true);
      this.value.setText(`${Math.min(delivered, needed)}/${needed}`).setVisible(true);
      const bar = { x: rect.x + 16, y: rect.y + 40, w: rect.w - 32, h: 18 };
      g.fillStyle(OUTLINE, 0.14).fillRoundedRect(bar.x, bar.y, bar.w, bar.h, 9);
      const fraction = antigenFraction(delivered, needed);
      if (fraction > 0) g.fillStyle(ANTIGEN, 1).fillRoundedRect(bar.x, bar.y, Math.max(bar.w * fraction, 18), bar.h, 9);
      g.lineStyle(3, OUTLINE, 1).strokeRoundedRect(bar.x, bar.y, bar.w, bar.h, 9);
      return;
    }
    // Clear levels have no countdown and no remaining count: only how much of the level is done.
    if (m.remainingEnemies !== null) {
      this.label.setVisible(false);
      this.value.setVisible(false);
      const progress = levelProgress(m.remainingEnemies, m.totalEnemies);
      this.drawProgressBar(g, { x: rect.x + 16, y: rect.y + 22, w: rect.w - 32, h: 24 }, progress, 12);
      return;
    }
    const remaining = m.remainingSeconds;
    const total = m.totalSeconds;
    const visible = remaining !== null && total !== null && total > 0;
    this.label.setVisible(visible);
    this.value.setVisible(visible);
    if (!visible || remaining === null || total === null) return;
    const { fraction, low, pulse: lowPulse } = timerBar(remaining, total, m.now);
    this.value.setText(formatClock(remaining));
    const bar = { x: rect.x + 16, y: rect.y + 40, w: rect.w - 32, h: 18 };
    g.fillStyle(OUTLINE, 0.14).fillRoundedRect(bar.x, bar.y, bar.w, bar.h, 9);
    const w = bar.w * fraction;
    if (w > 2) {
      g.fillStyle(low ? TIME_LOW : TIME_FILL, lowPulse).fillRoundedRect(bar.x, bar.y, Math.max(w, 18), bar.h, 9);
    }
    g.lineStyle(3, OUTLINE, 1).strokeRoundedRect(bar.x, bar.y, bar.w, bar.h, 9);
  }

  /** A soft green bar that fills as the level is cleared, with a tiny bacterium riding its edge. */
  private drawProgressBar(g: Phaser.GameObjects.Graphics, bar: Rect, progress: number, radius: number): void {
    g.fillStyle(OUTLINE, 0.14).fillRoundedRect(bar.x, bar.y, bar.w, bar.h, radius);
    if (progress > 0) {
      const w = progressFillWidth(bar, progress);
      g.fillStyle(PROGRESS, 1).fillRoundedRect(bar.x, bar.y, w, bar.h, radius);
      if (bar.h >= 20) g.fillStyle(PROGRESS_LIGHT, 0.5).fillRoundedRect(bar.x + 3, bar.y + 3, Math.max(w - 6, 4), 5, 2.5);
    }
    g.lineStyle(3, OUTLINE, 1).strokeRoundedRect(bar.x, bar.y, bar.w, bar.h, radius);
    const size = bar.h + 2;
    this.drawMiniBacterium(g, progressMarkerX(bar, progress, size), bar.y + bar.h / 2, size);
  }

  /** A violet capsule with one eye and a little tail: the level's progress marker. */
  private drawMiniBacterium(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number): void {
    const w = size * 1.1;
    const h = size * 0.7;
    const left = x - w / 2;
    const top = y - h / 2;
    g.lineStyle(Math.max(1.5, size * 0.07), OUTLINE, 1).lineBetween(left, y, left - size * 0.32, y - size * 0.16);
    g.fillStyle(0x7452e0, 1).fillRoundedRect(left, top, w, h, h / 2);
    g.lineStyle(Math.max(2, size * 0.12), OUTLINE, 1).strokeRoundedRect(left, top, w, h, h / 2);
    const eye = Math.max(1.2, size * 0.075);
    g.fillStyle(0xfbf7f2, 1).fillCircle(x + w * 0.14, y - h * 0.12, eye * 1.5);
    g.fillStyle(OUTLINE, 1).fillCircle(x + w * 0.16, y - h * 0.12, eye * 0.75);
  }
}
