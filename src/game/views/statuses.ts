import type Phaser from 'phaser';
import { content } from '../../data';
import { TICKS_PER_SECOND, secondsToTicks, type SimEvent } from '../../sim';
import { ring, specks } from '../effects';
import { cellCenter } from '../layout';
import type { BoardContext, View } from './context';
import { OUTLINE, SHIELD, VIRUS } from './palette';

/**
 * Unit statuses (from level 1-5): infection of own cells, interferon shields, the burst of an
 * infected cell and the NK cell killing it.
 */
export class StatusesView implements View {
  private readonly statusG: Phaser.GameObjects.Graphics;

  constructor(private readonly ctx: BoardContext) {
    this.statusG = ctx.scene.add.graphics().setDepth(4.3);
  }

  onEvent(event: SimEvent): void {
    const { scene, layout, sim, unitViews, enemyViews } = this.ctx;
    switch (event.type) {
      case 'enemy_consumed': {
        // The virion slips into the cell it infects instead of dying.
        const view = enemyViews.get(event.uid);
        const cell = sim.state.units.find((u) => u.uid === event.target);
        if (view && cell) {
          const { x, y } = cellCenter(layout, cell.row, cell.col);
          enemyViews.delete(event.uid);
          view.engulfedInto(x, y);
          unitViews.get(event.target)?.hit();
        }
        break;
      }
      case 'status_applied':
        if (event.status === 'protegida') {
          const cell = sim.state.units.find((u) => u.uid === event.uid);
          if (cell) {
            const { x, y } = cellCenter(layout, cell.row, cell.col);
            ring(scene, x, y, SHIELD, 14, 44, 420);
          }
        }
        break;
      case 'status_burst': {
        const { x, y } = cellCenter(layout, event.row, event.col);
        this.ctx.play.released += event.released.length;
        ring(scene, x, y, VIRUS, 16, 90, 520);
        specks(scene, x, y, VIRUS, 9);
        this.ctx.deathCause.set(event.uid, 'killed');
        break;
      }
      case 'cell_attacked': {
        // The NK cell strikes: a quick squeeze of its own and a hit on the infected cell.
        unitViews.get(event.uid)?.squeeze();
        unitViews.get(event.target)?.hit();
        const cell = sim.state.units.find((u) => u.uid === event.target);
        if (cell) {
          const { x, y } = cellCenter(layout, cell.row, cell.col);
          specks(scene, x, y - 20, 0xb8324a, 5);
        }
        break;
      }
      default:
        break;
    }
  }

  /**
   * Unit statuses: a pale shield bubble around cells protected by interferon, and on infected cells
   * a pulsing green ring with an arc that empties as the burst approaches.
   */
  draw(now: number): void {
    const g = this.statusG.clear();
    const { layout, sim } = this.ctx;
    const { tick } = sim.state;
    const burstTicks = secondsToTicks(content.statuses?.infectada?.duration ?? 1);
    for (const unit of sim.state.units) {
      const { x, y } = cellCenter(layout, unit.row, unit.col);
      const r = Math.min(layout.cellW, layout.cellH) * 0.46;
      const shieldUntil = unit.statuses.protegida ?? 0;
      if (shieldUntil > tick) {
        const fade = Math.min(1, (shieldUntil - tick) / TICKS_PER_SECOND);
        const pulse = 0.5 + 0.5 * Math.sin(now / 300 + unit.uid);
        g.fillStyle(SHIELD, (0.16 + 0.06 * pulse) * fade).fillCircle(x, y, r);
        g.lineStyle(3, SHIELD, 0.85 * fade).strokeCircle(x, y, r);
      }
      const infectedUntil = unit.statuses.infectada ?? 0;
      if (infectedUntil > tick) {
        const left = Math.max(0, Math.min(1, (infectedUntil - tick) / burstTicks));
        const beat = 0.5 + 0.5 * Math.sin(now / (60 + 140 * left));
        g.lineStyle(5, VIRUS, 0.5 + 0.4 * beat).strokeCircle(x, y, r * (0.92 + 0.06 * beat));
        g.lineStyle(6, OUTLINE, 0.8).beginPath();
        g.arc(x, y - r - 10, 9, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2, false).strokePath();
        g.lineStyle(4, VIRUS, 1).beginPath();
        g.arc(x, y - r - 10, 9, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2, false).strokePath();
      }
    }
  }
}
