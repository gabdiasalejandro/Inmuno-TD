import Phaser from 'phaser';
import type { SimEvent } from '../../sim';
import { ring, specks } from '../effects';
import { boardRight, cellCenter } from '../layout';
import type { BoardContext, View } from './context';
import { BARRIER_W, noise } from './geometry';
import { CELL_A, CELL_B, CELL_NUCLEUS, LINING, LINING_NUCLEUS, LINING_SHADE, MATRIX, OUTLINE, WOUND, WOUND_DEEP, WOUND_RING } from './palette';

/** The tissue itself: the static board, the epithelial lining at each lane's edge and its wounds. */
export class TissueView implements View {
  private readonly lanesG: Phaser.GameObjects.Graphics;

  constructor(private readonly ctx: BoardContext) {
    this.drawBoard();
    this.lanesG = ctx.scene.add.graphics().setDepth(1);
  }

  onEvent(event: SimEvent): void {
    if (event.type !== 'wound_opened') return;
    const { scene, layout } = this.ctx;
    const { y } = cellCenter(layout, event.lane, 0);
    const x = boardRight(layout) + BARRIER_W / 2 + 4;
    ring(scene, x, y, WOUND_RING, 20, 110, 700);
    ring(scene, x, y, WOUND_RING, 10, 70, 500);
    specks(scene, x, y, LINING, 7);
    scene.cameras.main.shake(180, 0.004);
  }

  draw(now: number): void {
    this.drawLanes(now);
  }

  /** Static tissue: rounded cells with faint nuclei over darker matrix, and a vessel on the left. */
  private drawBoard(): void {
    const { x, y, cellW, cellH, rows, cols } = this.ctx.layout;
    const g = this.ctx.scene.add.graphics().setDepth(0);
    const w = cols * cellW;
    const h = rows * cellH;
    g.fillStyle(MATRIX, 1).fillRoundedRect(x - 6, y - 6, w + 12, h + 12, 18);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = x + c * cellW;
        const cy = y + r * cellH;
        const j = (k: number): number => (noise(r, c, k) - 0.5) * 6;
        g.fillStyle((r + c) % 2 === 0 ? CELL_A : CELL_B, 1);
        g.fillRoundedRect(cx + 4 + j(1), cy + 4 + j(2), cellW - 8 + j(3), cellH - 8 + j(4), 22);
        // One faint nucleus per cell, off-centre, plus a couple of granules.
        const nx = cx + cellW * (0.25 + 0.5 * noise(r, c, 5));
        const ny = cy + cellH * (0.3 + 0.4 * noise(r, c, 6));
        g.fillStyle(CELL_NUCLEUS, 0.55).fillEllipse(nx, ny, 22 + j(7) * 2, 14 + j(8));
        g.fillStyle(CELL_NUCLEUS, 0.4).fillCircle(cx + cellW * noise(r, c, 9), cy + cellH * noise(r, c, 10), 3);
      }
    }
  }

  /**
   * Right edge of every lane: an intact epithelial lining while closed; once a wound opens, a torn
   * breach and a reddened trail across the lane showing where bacteria pour in.
   */
  private drawLanes(now: number): void {
    const g = this.lanesG.clear();
    const { layout } = this.ctx;
    const right = boardRight(layout);
    const x0 = right + 4;
    for (let lane = 0; lane < layout.rows; lane++) {
      const top = layout.y + lane * layout.cellH;
      const open = this.ctx.sim.state.openLanes.includes(lane);
      const cells = 3;
      const ch = (layout.cellH - 4) / cells;
      if (!open) {
        for (let i = 0; i < cells; i++) this.liningCell(g, x0, top + 2 + i * ch, BARRIER_W, ch);
        continue;
      }
      // Reddened trail along the open lane, strongest at the breach.
      const steps = 24;
      for (let k = 0; k < steps; k++) {
        const w = (right - layout.x) * (1 - k / steps);
        g.fillStyle(WOUND, 0.009).fillRect(right - w, top + 6, w, layout.cellH - 12);
      }
      // Torn lining: the outer cells are pushed apart, leaving a ragged dark gap.
      const pulse = 0.5 + 0.5 * Math.sin(now / 300);
      this.liningCell(g, x0 + 4, top - 4, BARRIER_W - 8, ch * 0.75);
      this.liningCell(g, x0 + 4, top + layout.cellH - ch * 0.75 + 4, BARRIER_W - 8, ch * 0.75);
      const gy0 = top + ch * 0.75 - 2;
      const gy1 = top + layout.cellH - ch * 0.75 + 6;
      const pts = [
        [x0 + BARRIER_W + 6, gy0 - 4],
        [x0 + 18, gy0 + 6],
        [x0 + 2, gy0 + 14],
        [x0 - 10, (gy0 + gy1) / 2],
        [x0 + 2, gy1 - 14],
        [x0 + 18, gy1 - 6],
        [x0 + BARRIER_W + 6, gy1 + 4],
      ].map(([px, py]) => new Phaser.Math.Vector2(px, py));
      g.fillStyle(WOUND_RING, 1).fillPoints(pts, true);
      const inner = pts.map((p) => new Phaser.Math.Vector2(p.x + (x0 + BARRIER_W - p.x) * 0.18, p.y + ((gy0 + gy1) / 2 - p.y) * 0.22));
      g.fillStyle(WOUND, 1).fillPoints(inner, true);
      g.fillStyle(WOUND_DEEP, 0.6 + 0.3 * pulse).fillEllipse(x0 + 22, (gy0 + gy1) / 2, 30, (gy1 - gy0) * 0.6);
      g.lineStyle(4, OUTLINE, 1).strokePoints(pts, true);
    }
  }

  /** One cuboid epithelial cell of the lining, with microvilli toward the outside (right). */
  private liningCell(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
    for (let i = 0; i < 3; i++) g.fillStyle(LINING_SHADE, 1).fillCircle(x + w + 1, y + h * (0.25 + i * 0.25), 4);
    g.fillStyle(LINING, 1).fillRoundedRect(x, y + 1, w, h - 2, 8);
    g.fillStyle(LINING_SHADE, 1).fillRoundedRect(x + w * 0.62, y + 3, w * 0.38 - 2, h - 6, 6);
    g.lineStyle(3, OUTLINE, 1).strokeRoundedRect(x, y + 1, w, h - 2, 8);
    g.fillStyle(LINING_NUCLEUS, 1).fillCircle(x + w * 0.4, y + h / 2, Math.min(5, h / 5));
  }
}
