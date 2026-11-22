import type Phaser from 'phaser';
import { content } from '../../data';
import { t } from '../../i18n';
import type { SimEvent } from '../../sim';
import { floatText, ring, specks } from '../effects';
import { cellCenter, type Cell } from '../layout';
import type { BoardContext, View } from './context';
import { areaCells, boardMiddle } from './geometry';
import { MEMBRANE_ATTACK, OPSONIN } from './palette';

/** Powers (the complement cascade): each step of the cascade as its event arrives. */
export class PowersView implements View {
  constructor(private readonly ctx: BoardContext) {}

  onEvent(event: SimEvent): void {
    if (event.type === 'power_step') this.showPowerStep(event);
  }

  /**
   * One step of the complement cascade: its name floats over the board, marked enemies get a ring
   * (opsonins and the membrane attack), and the recruit appears by itself as a unit.
   */
  private showPowerStep(event: Extract<SimEvent, { type: 'power_step' }>): void {
    const { scene, layout } = this.ctx;
    const labelColor = event.kind === 'attack' ? '#8E2C6B' : '#7B4FA3';
    const line = t(`power.step.${event.kind}.short`);
    const middle = boardMiddle(layout);
    floatText(scene, middle.x, middle.y, line, labelColor, 28, 32);
    for (const uid of event.enemies) {
      const view = this.ctx.enemyViews.get(uid);
      if (!view) continue;
      if (event.kind === 'attack') {
        ring(scene, view.root.x, view.root.y - 40, MEMBRANE_ATTACK, 16, 96, 480);
        specks(scene, view.root.x, view.root.y - 40, MEMBRANE_ATTACK, 8);
      } else if (event.kind === 'opsonize') {
        ring(scene, view.root.x, view.root.y - 44, OPSONIN, 22, 72, 560);
      }
    }
  }
}

/** Area a selected power would reach around the hovered cell; faint while the power recharges. */
export function drawPowerArea(ctx: BoardContext, g: Phaser.GameObjects.Graphics, id: string, hover: Cell, now: number): void {
  const radius = content.powers?.find((p) => p.id === id)?.radius ?? 0;
  const ready = ctx.sim.state.tick >= (ctx.sim.state.powerReadyAt[id] ?? 0);
  const alpha = ready ? 0.16 + 0.08 * (0.5 + 0.5 * Math.sin(now / 160)) : 0.05;
  const { layout } = ctx;
  for (const { row, col } of areaCells(layout, hover, radius)) {
    const { x, y } = cellCenter(layout, row, col);
    g.fillStyle(0x7b4fa3, alpha).fillRoundedRect(x - layout.cellW / 2 + 4, y - layout.cellH / 2 + 4, layout.cellW - 8, layout.cellH - 8, 20);
  }
}
