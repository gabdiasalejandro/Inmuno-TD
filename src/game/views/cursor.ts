import type Phaser from 'phaser';
import { createFigure, type Figure } from '../figures';
import { cellCenter } from '../layout';
import type { BoardContext, View } from './context';
import { FOOT_INSET } from './geometry';
import { HIGHLIGHT, WOUND_RING } from './palette';
import { drawPowerArea } from './powers';
import { canPlace, isPower } from './readouts';

/** Target cell while a card is selected: a ghost of the unit if it fits, a refusal mark if not. */
export class CursorView implements View {
  private readonly cursorG: Phaser.GameObjects.Graphics;
  private ghost: Figure | null = null;

  constructor(private readonly ctx: BoardContext) {
    this.cursorG = ctx.scene.add.graphics().setDepth(1.5);
  }

  draw(now: number): void {
    const g = this.cursorG.clear();
    const { layout, play, sim, level } = this.ctx;
    const powerSelected = play.selected !== null && isPower(level, play.selected);
    if (powerSelected && play.hover && sim.state.status === 'playing') drawPowerArea(this.ctx, g, play.selected!, play.hover, now);
    const showGhost = play.selected !== null && play.hover !== null && sim.state.status === 'playing' && !powerSelected;
    if (this.ghost && (!showGhost || this.ghost.defId !== play.selected)) {
      this.ghost.destroy();
      this.ghost = null;
    }
    if (play.cellFlash && now < play.cellFlash.until) {
      const { x, y } = cellCenter(layout, play.cellFlash.row, play.cellFlash.col);
      g.lineStyle(6, WOUND_RING, 1).strokeRoundedRect(x - layout.cellW / 2 + 4, y - layout.cellH / 2 + 4, layout.cellW - 8, layout.cellH - 8, 20);
    }
    if (!showGhost || !play.selected || !play.hover) return;
    const { x, y } = cellCenter(layout, play.hover.row, play.hover.col);
    const left = x - layout.cellW / 2 + 4;
    const top = y - layout.cellH / 2 + 4;
    const w = layout.cellW - 8;
    const h = layout.cellH - 8;
    if (canPlace(sim.state, level, this.ctx.unitDefs, play.selected, play.hover)) {
      const pulse = 0.75 + 0.25 * Math.sin(now / 160);
      g.fillStyle(0xfbf7f2, 0.3).fillRoundedRect(left, top, w, h, 20);
      g.lineStyle(5, HIGHLIGHT, pulse).strokeRoundedRect(left, top, w, h, 20);
      if (!this.ghost) this.ghost = createFigure(this.ctx.scene, play.selected, x, y).setAlpha(0.5).setDepth(1.6);
      this.ghost.setPosition(x, y + layout.cellH / 2 - FOOT_INSET).setVisible(true);
    } else {
      this.ghost?.setVisible(false);
      g.fillStyle(WOUND_RING, 0.14).fillRoundedRect(left, top, w, h, 20);
      g.lineStyle(5, WOUND_RING, 0.9).strokeRoundedRect(left, top, w, h, 20);
      // "Not here": a circle with a slash in the top corner of the cell.
      const ix = left + w - 20;
      const iy = top + 20;
      g.fillStyle(0xfbf7f2, 0.95).fillCircle(ix, iy, 14);
      g.lineStyle(4, WOUND_RING, 1).strokeCircle(ix, iy, 14);
      g.lineBetween(ix - 9, iy + 9, ix + 9, iy - 9);
    }
  }
}
