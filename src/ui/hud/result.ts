import type Phaser from 'phaser';
import { UI_FONT } from '../../game/effects';
import { createFigure, type Figure } from '../../game/figures';
import type { ResultAction } from '../../game/flow';
import { t } from '../../i18n';
import { CANVAS, RESULT_PANEL, resultButtons, type ResultButton } from '../layout';
import { INK, INK_LIGHT, OUTLINE, PANEL_SHADE, SELECTED, WARN, panel } from './style';

const RESULT_FIGURE_SCALE = 0.62;

/** The end-of-level overlay: dim backdrop, the translated result, a few characters and the action buttons. */
export class ResultOverlay {
  private overlay: Array<Phaser.GameObjects.GameObject | Figure> = [];
  private buttonList: ResultButton[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  get shown(): boolean {
    return this.overlay.length > 0;
  }

  /** Buttons currently on screen (empty while playing). */
  get buttons(): ResultButton[] {
    return this.buttonList;
  }

  /** Idempotent: the caller checks `shown` first, since it has to close the hint before the first show. */
  show(status: 'won' | 'lost', actions: ResultAction[], clear: boolean, lostKey: string): void {
    if (this.shown) return;
    const scene = this.scene;
    const dim = scene.add.graphics().setDepth(20);
    dim.fillStyle(OUTLINE, 0.6).fillRect(0, 0, CANVAS.w, CANVAS.h);
    panel(dim, RESULT_PANEL, 26);
    const ribbon = { x: RESULT_PANEL.x + 40, y: RESULT_PANEL.y + 30, w: RESULT_PANEL.w - 80, h: 84 };
    dim.fillStyle(status === 'won' ? SELECTED : WARN, 1).fillRoundedRect(ribbon.x, ribbon.y, ribbon.w, ribbon.h, 20);
    dim.lineStyle(4, OUTLINE, 1).strokeRoundedRect(ribbon.x, ribbon.y, ribbon.w, ribbon.h, 20);
    // Ground the characters stand on.
    dim.fillStyle(PANEL_SHADE, 0.6).fillEllipse(CANVAS.w / 2, 420, 420, 30);

    const title = scene.add
      .text(CANVAS.w / 2, ribbon.y + ribbon.h / 2, t(status === 'won' ? (clear ? 'result.won.clear' : 'result.won') : lostKey), {
        fontFamily: UI_FONT,
        fontSize: '32px',
        fontStyle: 'bold',
        color: INK_LIGHT,
        align: 'center',
        wordWrap: { width: ribbon.w - 40 },
      })
      .setOrigin(0.5)
      .setDepth(21);

    const cast =
      status === 'won'
        ? ['moco', 'medula_osea', 'epitelio']
        : lostKey === 'result.lost'
          ? ['bacteria_gram_pos', 'bacteria_gram_pos', 'bacteria_gram_pos']
          : // Lost to the body's own response: the own cells, worn out.
            ['neutrofilo', 'epitelio', 'macrofago'];
    const figures = cast.map((id, i) => {
      const f = createFigure(scene, id, CANVAS.w / 2 + (i - 1) * 140, 424, RESULT_FIGURE_SCALE).setDepth(21).idle();
      if (status === 'lost' && lostKey !== 'result.lost') {
        f.setWear(1, scene.time.now);
      } else if (status === 'won') {
        scene.tweens.add({ targets: f.root, y: 404, duration: 260, yoyo: true, repeat: -1, delay: i * 120, ease: 'Quad.easeOut' });
      } else {
        f.setMoving(true);
      }
      return f;
    });

    this.buttonList = resultButtons(actions);
    const labels = this.buttonList.map(({ action, rect }, i) => {
      const primary = i === 0;
      dim.fillStyle(PANEL_SHADE, 1).fillRoundedRect(rect.x, rect.y + 5, rect.w, rect.h, 18);
      dim.fillStyle(primary ? SELECTED : 0xfbf3ef, 1).fillRoundedRect(rect.x, rect.y, rect.w, rect.h, 18);
      dim.lineStyle(4, OUTLINE, 1).strokeRoundedRect(rect.x, rect.y, rect.w, rect.h, 18);
      return scene.add
        .text(rect.x + rect.w / 2, rect.y + rect.h / 2, t(`action.${action}`), {
          fontFamily: UI_FONT,
          fontSize: '28px',
          fontStyle: 'bold',
          color: primary ? INK_LIGHT : INK,
          align: 'center',
          wordWrap: { width: rect.w - 20 },
        })
        .setOrigin(0.5)
        .setDepth(21);
    });
    this.overlay = [dim, title, ...labels, ...figures];
  }
}
