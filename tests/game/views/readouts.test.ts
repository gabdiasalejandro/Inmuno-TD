import { describe, expect, it } from 'vitest';
import { boardAction, bossModel, canPlace, carriedStatuses, isPower, signalLevels, storedCharge } from '../../../src/game/views/readouts';
import type { EnemyDef, EnemyState, LevelDef, UnitDef, UnitState } from '../../../src/sim';

const level = { powers: ['complemento'] } as Pick<LevelDef, 'powers'>;
const macrofago = { id: 'macrofago', cost: 100, cooldown: 5, hp: 200 } as UnitDef;
const unitDefs = new Map([[macrofago.id, macrofago]]);

function unit(row: number, col: number, statuses: Record<string, number> = {}): UnitState {
  return { uid: row * 10 + col, defId: 'macrofago', row, col, hp: 1, bornAt: 0, attackReadyAt: 0, alarmed: false, charge: 0, chargedAt: 0, statuses };
}

function state(overrides: Partial<{ tick: number; energy: number; units: UnitState[]; powerReadyAt: Record<string, number>; deployReadyAt: Record<string, number> }> = {}) {
  return { tick: 100, energy: 150, units: [], powerReadyAt: {}, deployReadyAt: {}, ...overrides };
}

describe('readouts', () => {
  it('tells the level powers from the deck', () => {
    expect(isPower(level, 'complemento')).toBe(true);
    expect(isPower(level, 'macrofago')).toBe(false);
    expect(isPower({}, 'complemento')).toBe(false);
  });

  it('previews a placement only on a free cell with enough energy and the card ready', () => {
    const cell = { row: 1, col: 2 };
    expect(canPlace(state(), level, unitDefs, 'macrofago', cell)).toBe(true);
    expect(canPlace(state({ units: [unit(1, 2)] }), level, unitDefs, 'macrofago', cell)).toBe(false);
    expect(canPlace(state({ energy: 99 }), level, unitDefs, 'macrofago', cell)).toBe(false);
    expect(canPlace(state({ deployReadyAt: { macrofago: 101 } }), level, unitDefs, 'macrofago', cell)).toBe(false);
    expect(canPlace(state(), level, unitDefs, 'desconocido', cell)).toBe(false);
  });

  it('previews a power by its recharge only, even over an occupied cell', () => {
    const cell = { row: 1, col: 2 };
    expect(canPlace(state({ units: [unit(1, 2)], energy: 0 }), level, unitDefs, 'complemento', cell)).toBe(true);
    expect(canPlace(state({ powerReadyAt: { complemento: 101 } }), level, unitDefs, 'complemento', cell)).toBe(false);
  });

  it('names a board click as a power play or a placement for the tutorial', () => {
    expect(boardAction('complemento', true, { row: 1, col: 2 })).toEqual({ type: 'power', power: 'complemento', row: 1, col: 2 });
    expect(boardAction('macrofago', false, { row: 3, col: 0 })).toEqual({ type: 'place', unit: 'macrofago', row: 3, col: 0 });
  });

  it('collects the statuses units carry right now, ignoring expired ones', () => {
    const units = [unit(0, 0, { infectada: 120 }), unit(0, 1, { protegida: 100, infectada: 150 }), unit(0, 2, { protegida: 90 })];
    expect(carriedStatuses({ tick: 100, units })).toEqual(new Set(['infectada']));
  });

  it('reads every signal level and sums the charge stored for the shown signals', () => {
    const sim = { state: { signals: { citocinas: 1, inflamacion: 2 } }, signal: (name: string) => (name === 'citocinas' ? 0.5 : 0.25) };
    expect(signalLevels(sim as never)).toEqual({ citocinas: 0.5, inflamacion: 0.25 });
    expect(storedCharge({ stored: (name) => (name === 'citocinas' ? 30 : 5) }, ['citocinas', 'inflamacion'])).toBe(35);
    expect(storedCharge({ stored: () => 30 }, [])).toBe(0);
  });

  describe('boss model', () => {
    const def = { id: 'aureus', hp: 500, shield: { hp: 80 } } as EnemyDef;
    const enemyDefs = new Map([[def.id, def]]);
    const bossLevel = { win: { type: 'boss', enemy: 'aureus' } } as Pick<LevelDef, 'win'>;
    const boss = { defId: 'aureus', hp: 320, shield: 40 } as EnemyState;

    it('is null on a level without a boss', () => {
      expect(bossModel({}, { enemies: [], status: 'playing' }, enemyDefs)).toBeNull();
    });

    it('shows full health before the boss comes and none once the level is won', () => {
      expect(bossModel(bossLevel, { enemies: [], status: 'playing' }, enemyDefs)).toEqual({ hp: 500, max: 500, shield: 0, shieldMax: 80 });
      expect(bossModel(bossLevel, { enemies: [], status: 'won' }, enemyDefs)).toEqual({ hp: 0, max: 500, shield: 0, shieldMax: 80 });
    });

    it('follows the boss health and shield, never below zero', () => {
      expect(bossModel(bossLevel, { enemies: [boss], status: 'playing' }, enemyDefs)).toEqual({ hp: 320, max: 500, shield: 40, shieldMax: 80 });
      expect(bossModel(bossLevel, { enemies: [{ ...boss, hp: -5 }], status: 'playing' }, enemyDefs)?.hp).toBe(0);
    });
  });
});
