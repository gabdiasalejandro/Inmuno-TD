/** Board geometry shared by the views and the input. Phaser-free so it can be tested headless. */

import type { Rect } from '../../ui/layout';
import type { SignalSource, SimState, TrapState, UnitState } from '../../sim';
import { TICKS_PER_SECOND } from '../../sim';
import { boardRight, cellCenter, type BoardLayout, type Cell } from '../layout';

/** Vertical gap between a cell's bottom edge and the figure's ground point. */
export const FOOT_INSET = 8;
export const BARRIER_W = 44;
/** Strip right of the board where a wound's breach is drawn. */
export const BREACH_HIT_W = BARRIER_W + 16;
/** How much bigger than one cell a wide enemy is drawn, per lane it covers on each side. */
export const SPAN_SCALE = 0.85;

type Point = { x: number; y: number };

/** Small deterministic hash so the tissue texture looks irregular but never changes. */
export function noise(i: number, j: number, k: number): number {
  const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

export function cellRect(layout: BoardLayout, row: number, col: number): Rect {
  const { x, y } = cellCenter(layout, row, col);
  return { x: x - layout.cellW / 2, y: y - layout.cellH / 2, w: layout.cellW, h: layout.cellH };
}

/** Where a figure standing on a cell is drawn: the cell's centre x and its ground point. */
export function cellGround(layout: BoardLayout, row: number, col: number): { x: number; foot: number } {
  const { x, y } = cellCenter(layout, row, col);
  return { x, foot: y + layout.cellH / 2 - FOOT_INSET };
}

/** Centre of the whole board, where banners and cascade labels go. */
export function boardMiddle(layout: BoardLayout): Point {
  return { x: layout.x + (layout.cols * layout.cellW) / 2, y: layout.y + (layout.rows * layout.cellH) / 2 };
}

/** Every source that can hold signal charge: each unit and each open wound. */
export function signalSources(state: Pick<SimState, 'units' | 'openLanes'>): SignalSource[] {
  return [
    ...state.units.map((u): SignalSource => ({ kind: 'unit', uid: u.uid })),
    ...state.openLanes.map((lane): SignalSource => ({ kind: 'wound', lane })),
  ];
}

/** Where a source's charge is drawn: above a unit, or on a lane's breach. */
export function sourcePoint(layout: BoardLayout, units: ReadonlyArray<UnitState>, source: SignalSource): Point | null {
  if (source.kind === 'wound') return { x: boardRight(layout) + 4 + BARRIER_W / 2, y: cellCenter(layout, source.lane, 0).y };
  const unit = units.find((u) => u.uid === source.uid);
  if (!unit) return null;
  const { x, y } = cellCenter(layout, unit.row, unit.col);
  return { x: x + 30, y: y - layout.cellH * 0.32 };
}

/** Position between the last two ticks, `alpha` of the way from `prev` to `current`. */
export function lerp(prev: number, current: number, alpha: number): number {
  return prev + (current - prev) * alpha;
}

/** Screen x of a courier at `pos` (thousandths of a cell from the grid's left edge). */
export function courierX(layout: BoardLayout, pos: number): number {
  return layout.x + (pos / 1000 + 0.5) * layout.cellW;
}

/** Drawn lane of an enemy sliding from `shownRow` toward its `lane`: eases in, snaps when close. */
export function slideRow(shownRow: number, lane: number): number {
  return Math.abs(lane - shownRow) < 0.02 ? lane : shownRow + (lane - shownRow) * 0.18;
}

/** Size factor of an enemy covering `span` lanes on each side (0 for an ordinary one). */
export function spanFactor(span: number): number {
  return 1 + 2 * span * SPAN_SCALE;
}

/** Ground point of a wide enemy: it stands on the lowest lane it covers. */
export function enemyFoot(layout: BoardLayout, row: number, span: number): number {
  const y = layout.y + (row + span + 0.5) * layout.cellH;
  return y + layout.cellH / 2 - FOOT_INSET;
}

/** Share of a short-lived unit's life still left, from 1 (just placed) to 0. */
export function lifeLeft(tick: number, bornAt: number, lifespanTicks: number): number {
  return Math.max(0, 1 - (tick - bornAt) / lifespanTicks);
}

/** Opacity of a trap: fades in as it is laid and out over its last second. */
export function trapAlpha(trap: Pick<TrapState, 'laidAt' | 'until'>, tick: number): number {
  const left = (trap.until - tick) / TICKS_PER_SECOND;
  return Math.min(1, left) * Math.min(1, (tick - trap.laidAt) / 4 + 0.3);
}

/** Cells within `radius` of `center` (a square), clipped to the board, row by row. */
export function areaCells(layout: BoardLayout, center: Cell, radius: number): Cell[] {
  const cells: Cell[] = [];
  for (let row = Math.max(0, center.row - radius); row <= Math.min(layout.rows - 1, center.row + radius); row++) {
    for (let col = Math.max(0, center.col - radius); col <= Math.min(layout.cols - 1, center.col + radius); col++) {
      cells.push({ row, col });
    }
  }
  return cells;
}
