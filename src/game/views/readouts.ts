/** Read-only questions about the play that views, input and the tutorial share. Phaser-free. */

import type { EnemyDef, LevelDef, Sim, SimState, UnitDef } from '../../sim';
import { isCellFree, type Cell } from '../layout';
import type { TutorialAction } from '../tutorial';

/** Whether this id is one of the level's powers (played on a cell, outside the deck). */
export function isPower(level: Pick<LevelDef, 'powers'>, id: string): boolean {
  return level.powers?.includes(id) ?? false;
}

/** Whether `defId` could be placed on `cell` right now (for the preview only; the sim decides). */
export function canPlace(
  state: Pick<SimState, 'tick' | 'energy' | 'units' | 'powerReadyAt' | 'deployReadyAt'>,
  level: Pick<LevelDef, 'powers'>,
  unitDefs: ReadonlyMap<string, UnitDef>,
  defId: string,
  cell: Cell,
): boolean {
  if (isPower(level, defId)) return state.tick >= (state.powerReadyAt[defId] ?? 0);
  const def = unitDefs.get(defId);
  if (!def) return false;
  return isCellFree(state.units, cell) && state.energy >= def.cost && state.tick >= (state.deployReadyAt[defId] ?? 0);
}

/** What a click on `cell` with `selected` in hand means to the tutorial: a power play or a placement. */
export function boardAction(selected: string, power: boolean, cell: Cell): TutorialAction {
  return power
    ? { type: 'power', power: selected, row: cell.row, col: cell.col }
    : { type: 'place', unit: selected, row: cell.row, col: cell.col };
}

/** Statuses some unit on the board carries right now. */
export function carriedStatuses(state: Pick<SimState, 'tick' | 'units'>): Set<string> {
  const { tick, units } = state;
  return new Set(units.flatMap((unit) => Object.keys(unit.statuses).filter((name) => (unit.statuses[name] ?? 0) > tick)));
}

/** Level (0 to 1) of every signal active in this level, for tutorial steps that wait for one. */
export function signalLevels(sim: Pick<Sim, 'state' | 'signal'>): Record<string, number> {
  return Object.fromEntries(Object.keys(sim.state.signals).map((name) => [name, sim.signal(name)]));
}

/** Charge stored in every source of the signals this level shows, in signal points. */
export function storedCharge(sim: Pick<Sim, 'stored'>, signalNames: readonly string[]): number {
  return signalNames.reduce((sum, name) => sum + sim.stored(name), 0);
}

export interface BossModel {
  hp: number;
  max: number;
  shield: number;
  shieldMax: number;
}

/** Health of the level's boss for the HUD, or null when the level has none or it has not come yet. */
export function bossModel(
  level: Pick<LevelDef, 'win'>,
  state: Pick<SimState, 'enemies' | 'status'>,
  enemyDefs: ReadonlyMap<string, EnemyDef>,
): BossModel | null {
  const win = level.win;
  if (win?.type !== 'boss') return null;
  const boss = state.enemies.find((enemy) => enemy.defId === win.enemy);
  const def = enemyDefs.get(win.enemy);
  if (!def) return null;
  if (!boss) return { hp: state.status === 'won' ? 0 : def.hp, max: def.hp, shield: 0, shieldMax: def.shield?.hp ?? 0 };
  return { hp: Math.max(0, boss.hp), max: def.hp, shield: boss.shield ?? 0, shieldMax: def.shield?.hp ?? 0 };
}
