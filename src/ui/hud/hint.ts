import type Phaser from 'phaser';
import { CYTOKINE } from '../../game/effects';
import { t } from '../../i18n';
import { HINT_BUBBLE, hintTail, pointInRect, type Rect } from '../layout';
import { HINT_MS, hintAlpha, hintHeight } from './logic';
import { PANEL, text } from './style';

/** The one-time explanation of the cytokine meter: a bubble pointing at it, closed by a tap or after a few seconds. */
export class CytokineHint {
  private hint: { until: number; box: Phaser.GameObjects.Graphics; title: Phaser.GameObjects.Text; body: Phaser.GameObjects.Text } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly meter: Rect | null,
  ) {}

  /** Shows it for a few seconds; a tap anywhere on it closes it. */
  show(now: number): void {
    const meter = this.meter;
    if (!meter || this.hint) return;
    const pad = 16;
    const title = text(this.scene, 22, true, '#145F58').setText(t('hint.cytokines.title')).setDepth(9.2).setPosition(HINT_BUBBLE.x + pad, HINT_BUBBLE.y + 10);
    const body = text(this.scene, 18)
      .setText(t('hint.cytokines.body'))
      .setDepth(9.2)
      .setWordWrapWidth(HINT_BUBBLE.w - pad * 2)
      .setLineSpacing(2)
      .setPosition(HINT_BUBBLE.x + pad, HINT_BUBBLE.y + 40);
    const h = hintHeight(body.height);
    const box = this.scene.add.graphics().setDepth(9.1);
    const tail = hintTail(meter);
    box.fillStyle(PANEL, 0.97).fillRoundedRect(HINT_BUBBLE.x, HINT_BUBBLE.y, HINT_BUBBLE.w, h, 20);
    box.fillTriangle(tail.baseX - 16, tail.baseY + 2, tail.baseX + 16, tail.baseY + 2, tail.tipX, tail.tipY);
    box.lineStyle(4, CYTOKINE, 1).strokeRoundedRect(HINT_BUBBLE.x, HINT_BUBBLE.y, HINT_BUBBLE.w, h, 20);
    // The tail is drawn over the border so the bubble and its pointer read as one shape.
    box.fillStyle(PANEL, 0.97).fillTriangle(tail.baseX - 14, tail.baseY + 3, tail.baseX + 14, tail.baseY + 3, tail.tipX, tail.tipY + 1);
    box.lineStyle(4, CYTOKINE, 1).lineBetween(tail.baseX - 16, tail.baseY, tail.tipX, tail.tipY).lineBetween(tail.baseX + 16, tail.baseY, tail.tipX, tail.tipY);
    this.hint = { until: now + HINT_MS, box, title, body };
    for (const o of [box, title, body]) o.setAlpha(0);
  }

  /** True when a tap at this point lands on the visible hint. It closes it and the tap goes no further. */
  tap(x: number, y: number): boolean {
    if (!this.over(x, y)) return false;
    this.close();
    return true;
  }

  /** True when the point is over the visible hint, without closing it (for the cursor). */
  over(x: number, y: number): boolean {
    if (!this.hint) return false;
    const meter = this.meter;
    const h = hintHeight(this.hint.body.height);
    const onTail = meter ? Math.abs(x - hintTail(meter).tipX) < 24 && y >= meter.y + meter.h && y <= HINT_BUBBLE.y : false;
    return pointInRect({ ...HINT_BUBBLE, h }, x, y) || onTail;
  }

  close(): void {
    if (!this.hint) return;
    for (const o of [this.hint.box, this.hint.title, this.hint.body]) o.destroy();
    this.hint = null;
  }

  draw(now: number): void {
    const hint = this.hint;
    if (!hint) return;
    if (now >= hint.until) {
      this.close();
      return;
    }
    const alpha = hintAlpha(now, hint.until);
    for (const o of [hint.box, hint.title, hint.body]) o.setAlpha(alpha);
  }
}
