import type Phaser from 'phaser';
import { TOAST_POS } from '../layout';
import { TOAST_MS, toastFrame } from './logic';
import { INK_LIGHT, OUTLINE, text } from './style';

/** The placement-feedback message that pops up over the board and fades. */
export class Toast {
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private until = 0;

  constructor(scene: Phaser.Scene) {
    this.box = scene.add.graphics().setDepth(9);
    this.label = text(scene, 24, true, INK_LIGHT).setOrigin(0.5, 0.5).setPosition(TOAST_POS.x, TOAST_POS.y).setDepth(10).setAlpha(0);
  }

  show(message: string, now: number): void {
    this.label.setText(message);
    this.until = now + TOAST_MS;
  }

  draw(now: number): void {
    const { alpha, rise } = toastFrame(this.until, now);
    this.label.setAlpha(alpha);
    this.box.clear();
    if (alpha <= 0) return;
    const w = this.label.width + 48;
    const h = 48;
    this.label.setY(TOAST_POS.y + rise);
    this.box.fillStyle(OUTLINE, 0.9 * alpha).fillRoundedRect(TOAST_POS.x - w / 2, TOAST_POS.y + rise - h / 2, w, h, 24);
  }
}
