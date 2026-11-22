import { describe, expect, it } from 'vitest';
import { boardRight, cellCenter, createBoardLayout, pixelToCell } from '../../../src/game/layout';
import {
  BARRIER_W,
  FOOT_INSET,
  areaCells,
  boardMiddle,
  cellGround,
  cellRect,
  courierX,
  enemyFoot,
  lerp,
  lifeLeft,
  noise,
  signalSources,
  slideRow,
  sourcePoint,
  spanFactor,
  trapAlpha,
} from '../../../src/game/views/geometry';
import { TICKS_PER_SECOND, type UnitState } from '../../../src/sim';

const layout = createBoardLayout(5, 9);

function unit(uid: number, row: number, col: number): UnitState {
  return { uid, defId: 'x', row, col, hp: 1, bornAt: 0, attackReadyAt: 0, alarmed: false, charge: 0, chargedAt: 0, statuses: {} };
}

describe('board geometry', () => {
  it('gives a stable noise value in [0, 1) for the same inputs', () => {
    const v = noise(2, 3, 4);
    expect(v).toBe(noise(2, 3, 4));
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
    expect(noise(2, 3, 5)).not.toBe(v);
  });

  it('frames a cell as a rectangle around its centre that maps back to the same cell', () => {
    const rect = cellRect(layout, 2, 4);
    const { x, y } = cellCenter(layout, 2, 4);
    expect(rect).toEqual({ x: x - layout.cellW / 2, y: y - layout.cellH / 2, w: layout.cellW, h: layout.cellH });
    expect(pixelToCell(layout, rect.x + 1, rect.y + 1)).toEqual({ row: 2, col: 4 });
  });

  it('stands a figure on its cell, a few pixels above the bottom edge', () => {
    const { x, y } = cellCenter(layout, 1, 3);
    expect(cellGround(layout, 1, 3)).toEqual({ x, foot: y + layout.cellH / 2 - FOOT_INSET });
  });

  it('finds the middle of the board', () => {
    expect(boardMiddle(layout)).toEqual({ x: layout.x + (layout.cols * layout.cellW) / 2, y: layout.y + (layout.rows * layout.cellH) / 2 });
  });

  it('lists every unit and then every open wound as a signal source', () => {
    expect(signalSources({ units: [unit(7, 0, 0), unit(9, 1, 1)], openLanes: [3] })).toEqual([
      { kind: 'unit', uid: 7 },
      { kind: 'unit', uid: 9 },
      { kind: 'wound', lane: 3 },
    ]);
  });

  it('draws a unit source above its cell and a wound source on its breach', () => {
    const units = [unit(7, 2, 4)];
    const { x, y } = cellCenter(layout, 2, 4);
    expect(sourcePoint(layout, units, { kind: 'unit', uid: 7 })).toEqual({ x: x + 30, y: y - layout.cellH * 0.32 });
    expect(sourcePoint(layout, units, { kind: 'wound', lane: 1 })).toEqual({ x: boardRight(layout) + 4 + BARRIER_W / 2, y: cellCenter(layout, 1, 0).y });
    expect(sourcePoint(layout, units, { kind: 'unit', uid: 99 })).toBeNull();
  });

  it('interpolates between ticks', () => {
    expect(lerp(100, 200, 0)).toBe(100);
    expect(lerp(100, 200, 0.25)).toBe(125);
    expect(lerp(100, 200, 1)).toBe(200);
  });

  it('places a courier by its position in thousandths of a cell', () => {
    expect(courierX(layout, 0)).toBe(layout.x + layout.cellW / 2);
    expect(courierX(layout, 2000)).toBe(layout.x + 2.5 * layout.cellW);
  });

  it('slides an enemy toward its new lane and snaps once close', () => {
    expect(slideRow(1, 2)).toBeCloseTo(1.18);
    expect(slideRow(1.99, 2)).toBe(2);
    expect(slideRow(2, 2)).toBe(2);
  });

  it('draws a wide enemy bigger and on the lowest lane it covers', () => {
    expect(spanFactor(0)).toBe(1);
    expect(spanFactor(1)).toBeCloseTo(2.7);
    expect(enemyFoot(layout, 1, 0)).toBe(cellGround(layout, 1, 0).foot);
    expect(enemyFoot(layout, 1, 1)).toBe(cellGround(layout, 2, 0).foot);
  });

  it('counts down the life left of a short-lived unit, never below zero', () => {
    expect(lifeLeft(0, 0, 100)).toBe(1);
    expect(lifeLeft(25, 0, 100)).toBe(0.75);
    expect(lifeLeft(500, 0, 100)).toBe(0);
  });

  it('fades a trap in as it is laid and out over its last second', () => {
    const trap = { laidAt: 0, until: 10 * TICKS_PER_SECOND };
    expect(trapAlpha(trap, 0)).toBeCloseTo(0.3);
    expect(trapAlpha(trap, 4 * TICKS_PER_SECOND)).toBe(1);
    expect(trapAlpha(trap, trap.until - TICKS_PER_SECOND / 2)).toBeCloseTo(0.5);
  });

  it('lists the cells of a power area, clipped to the board', () => {
    expect(areaCells(layout, { row: 2, col: 4 }, 0)).toEqual([{ row: 2, col: 4 }]);
    expect(areaCells(layout, { row: 2, col: 4 }, 1)).toHaveLength(9);
    expect(areaCells(layout, { row: 0, col: 0 }, 1)).toEqual([
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 1, col: 0 },
      { row: 1, col: 1 },
    ]);
  });
});
