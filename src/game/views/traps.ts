import type Phaser from 'phaser';
import type { SimEvent } from '../../sim';
import { ring } from '../effects';
import { cellCenter } from '../layout';
import type { BoardContext, View } from './context';
import { noise, trapAlpha } from './geometry';
import { NET_GRANULE, NET_STRAND, OUTLINE } from './palette';

/** Traps on the board (NETs), drawn under the figures. */
export class TrapsView implements View {
  private readonly trapG: Phaser.GameObjects.Graphics;

  constructor(private readonly ctx: BoardContext) {
    this.trapG = ctx.scene.add.graphics().setDepth(1.8);
  }

  onEvent(event: SimEvent): void {
    switch (event.type) {
      case 'trap_laid': {
        // The neutrophil casts its net: a burst of strands from its cell.
        const { x, y } = cellCenter(this.ctx.layout, event.row, event.col);
        ring(this.ctx.scene, x, y, NET_STRAND, 12, 60, 420);
        break;
      }
      case 'trap_hit':
        this.ctx.enemyViews.get(event.target)?.hit();
        break;
      default:
        break;
    }
  }

  /**
   * NETs: a web of chromatin strands over the cell, with granules caught in it. It fades out over
   * its last second.
   */
  draw(now: number): void {
    const g = this.trapG.clear();
    const { layout, sim } = this.ctx;
    const { tick } = sim.state;
    for (const trap of sim.state.traps) {
      const alpha = trapAlpha(trap, tick);
      const { x, y } = cellCenter(layout, trap.row, trap.col);
      const r = Math.min(layout.cellW, layout.cellH) * 0.44;
      const sway = Math.sin(now / 260 + trap.uid) * 0.06;
      const spokes = 7;
      const ends: Array<[number, number]> = [];
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2 + sway + noise(trap.uid, i, 1) * 0.4;
        const k = 0.8 + 0.2 * noise(trap.uid, i, 2);
        ends.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k * 0.85]);
      }
      g.lineStyle(4, OUTLINE, 0.55 * alpha);
      for (const [ex, ey] of ends) g.lineBetween(x, y, ex, ey);
      g.lineStyle(2.5, NET_STRAND, 0.95 * alpha);
      for (const [ex, ey] of ends) g.lineBetween(x, y, ex, ey);
      // Two loose rings of strands joining the spokes.
      for (const ring of [0.45, 0.8]) {
        for (let i = 0; i < spokes; i++) {
          const [ax, ay] = ends[i] as [number, number];
          const [bx, by] = ends[(i + 1) % spokes] as [number, number];
          g.lineBetween(x + (ax - x) * ring, y + (ay - y) * ring, x + (bx - x) * ring, y + (by - y) * ring);
        }
      }
      // Granule proteins caught in the web.
      g.fillStyle(NET_GRANULE, 0.9 * alpha);
      for (let i = 0; i < 5; i++) {
        const [ex, ey] = ends[i] as [number, number];
        const k = 0.3 + 0.5 * noise(trap.uid, i, 3);
        g.fillCircle(x + (ex - x) * k, y + (ey - y) * k, 3);
      }
    }
  }
}
