import type Phaser from 'phaser';
import { UI_FONT } from '../../game/effects';
import { PAUSE_ACTIONS, type PauseAction } from '../../game/pause';
import { t } from '../../i18n';
import { CANVAS, PAUSE_PANEL, PAUSE_TITLE, pauseMenuButtons, type PauseMenuButton, type Rect } from '../layout';
import { INK, INK_LIGHT, OUTLINE, PANEL_SHADE, SELECTED, panel } from './style';

const PAUSE_LABELS: Record<PauseAction, string> = { resume: 'action.resume', restart: 'action.restart', menu: 'action.menu' };

/** Pause button: two bars, centred in its square. */
export function drawPauseButton(g: Phaser.GameObjects.Graphics, r: Rect): void {
  panel(g, r, 16);
  const barW = 10;
  const barH = 32;
  const gap = 8;
  const left = r.x + (r.w - (2 * barW + gap)) / 2;
  const top = r.y + (r.h - barH) / 2;
  g.fillStyle(OUTLINE, 1);
  g.fillRoundedRect(left, top, barW, barH, 3).fillRoundedRect(left + barW + gap, top, barW, barH, 3);
}

/** The pause overlay: dim backdrop with a centred panel, "Pausa" and its buttons. */
export class PauseMenu {
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private buttonList: PauseMenuButton[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** Buttons currently on screen (empty while not paused). */
  get buttons(): PauseMenuButton[] {
    return this.buttonList;
  }

  /** Idempotent. */
  show(): void {
    if (this.overlay.length > 0) return;
    const scene = this.scene;
    const dim = scene.add.graphics().setDepth(20);
    dim.fillStyle(OUTLINE, 0.6).fillRect(0, 0, CANVAS.w, CANVAS.h);
    panel(dim, PAUSE_PANEL, 26);
    const title = scene.add
      .text(PAUSE_TITLE.x, PAUSE_TITLE.y, t('action.pause'), { fontFamily: UI_FONT, fontSize: '44px', fontStyle: 'bold', color: INK })
      .setOrigin(0.5)
      .setDepth(21);
    this.buttonList = pauseMenuButtons(PAUSE_ACTIONS);
    const labels = this.buttonList.map(({ action, rect }) => {
      const primary = action === 'resume';
      dim.fillStyle(PANEL_SHADE, 1).fillRoundedRect(rect.x, rect.y + 5, rect.w, rect.h, 18);
      dim.fillStyle(primary ? SELECTED : 0xfbf3ef, 1).fillRoundedRect(rect.x, rect.y, rect.w, rect.h, 18);
      dim.lineStyle(4, OUTLINE, 1).strokeRoundedRect(rect.x, rect.y, rect.w, rect.h, 18);
      return scene.add
        .text(rect.x + rect.w / 2, rect.y + rect.h / 2, t(PAUSE_LABELS[action]), {
          fontFamily: UI_FONT,
          fontSize: '30px',
          fontStyle: 'bold',
          color: primary ? INK_LIGHT : INK,
        })
        .setOrigin(0.5)
        .setDepth(21);
    });
    this.overlay = [dim, title, ...labels];
  }

  hide(): void {
    for (const o of this.overlay) o.destroy();
    this.overlay = [];
    this.buttonList = [];
  }
}
