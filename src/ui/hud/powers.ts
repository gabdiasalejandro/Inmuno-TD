import type Phaser from 'phaser';
import { TICKS_PER_SECOND, secondsToTicks, type PowerDef } from '../../sim';
import type { Rect } from '../layout';
import { rechargeShare, ticksLeft } from './logic';
import type { HudModel } from './model';
import { OUTLINE, PANEL_SHADE, text } from './style';

const POWER_FILL = 0x7b4fa3;
const POWER_TRACK = 0xe1d9e8;
const POWER_CURRENT = 0xf7c56e;

interface PowerView {
  def: PowerDef;
  /** The button's name, and its state: the seconds left to recharge, or "Listo". */
  name: Phaser.GameObjects.Text;
  caption: Phaser.GameObjects.Text;
}

/** The power buttons in the top bar (the levels have one). */
export class PowerButtons {
  private readonly views: PowerView[];

  constructor(scene: Phaser.Scene, powers: PowerDef[], private readonly rects: Rect[]) {
    this.views = powers.map((def) => ({
      def,
      name: text(scene, 15, true).setOrigin(0.5, 0.5),
      caption: text(scene, 14, true).setOrigin(0.5, 0.5),
    }));
  }

  get count(): number {
    return this.views.length;
  }

  /** Id of the power at this index. */
  id(index: number): string | undefined {
    return this.views[index]?.def.id;
  }

  draw(g: Phaser.GameObjects.Graphics, m: HudModel): void {
    this.views.forEach((view) => this.drawPower(g, view, m));
  }

  /**
   * The power's button, beside the cytokine release button: a pill that fills from the left as it
   * recharges and turns purple and ready. Selecting it arms the power for the next click on the board.
   */
  private drawPower(g: Phaser.GameObjects.Graphics, view: PowerView, m: HudModel): void {
    const r = this.rects[0];
    if (!r) return;
    const { def } = view;
    const selected = m.selected === def.id;
    const cooling = ticksLeft(m.powerReadyAt?.[def.id], m.tick);
    const total = secondsToTicks(def.cooldown);
    const ready = cooling === 0;
    const cx = r.x + r.w / 2;

    g.fillStyle(PANEL_SHADE, 1).fillRoundedRect(r.x, r.y + 4, r.w, r.h, 22);
    g.fillStyle(ready ? POWER_FILL : 0xfbf3ef, 1).fillRoundedRect(r.x, r.y, r.w, r.h, 22);
    if (!ready && total > 0) {
      // Recharge: the filled share grows from the left.
      const share = rechargeShare(cooling, total);
      g.fillStyle(POWER_TRACK, 1).fillRoundedRect(r.x, r.y, Math.max(22, r.w * share), r.h, 22);
    }
    g.lineStyle(selected ? 6 : 4, selected ? POWER_CURRENT : OUTLINE, 1).strokeRoundedRect(r.x, r.y, r.w, r.h, 22);

    // Icon: a rosette of four dots, the complement's four steps around one centre.
    const ink = ready ? 0xfbf7f2 : POWER_FILL;
    const rx = cx;
    const ry = r.y + r.h / 2 - 2;
    for (const [dx, dy] of [[0, -7], [7, 0], [0, 7], [-7, 0]] as const) g.fillStyle(ink, 1).fillCircle(rx + dx, ry + dy, 4);
    g.fillStyle(ink, 1).fillCircle(rx, ry, 3);
    view.name.setVisible(false);
    // Recharging: seconds left under the icon; ready: a tick, drawn rather than written.
    view.caption.setPosition(cx, r.y + r.h - 9).setColor('#3A2A2A');
    if (ready) {
      view.caption.setText('');
      const ty = r.y + r.h - 12;
      g.lineStyle(3.5, 0xfbf7f2, 1).beginPath().moveTo(cx - 7, ty).lineTo(cx - 2, ty + 5).lineTo(cx + 7, ty - 5).strokePath();
    } else {
      view.caption.setText(`${Math.ceil(cooling / TICKS_PER_SECOND)} s`);
    }
  }
}
