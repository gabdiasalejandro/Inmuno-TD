import { TICKS_PER_SECOND, type SimEvent } from '../../sim';
import { cytokineEffects, enemiesRemaining, isClearLevel, isRecruitBoosted, scheduledEnemies } from '../levelView';
import { marrowCharge, marrowExcitement } from '../marrow';
import type { BoardContext, View } from './context';
import { bossModel, storedCharge } from './readouts';

/** Feeds the HUD: marrow energy as it is produced, and the whole HUD model once per frame (drawn last). */
export class HudSyncView implements View {
  constructor(private readonly ctx: BoardContext) {}

  onEvent(event: SimEvent): void {
    if (event.type === 'energy_gained') this.ctx.hud.produce(event.amount);
  }

  draw(now: number): void {
    const { sim, level, signals, signalNames, gauge, play, unitDefs } = this.ctx;
    const { state } = sim;
    const total = level.win?.type === 'survive' ? level.win.seconds : null;
    const cytokines = signalNames.length > 0 ? sim.signal(signalNames[0] as string) : null;
    this.ctx.hud.update({
      now,
      tick: state.tick,
      energy: state.energy,
      deployReadyAt: state.deployReadyAt,
      selected: play.selected,
      remainingSeconds: total === null ? null : Math.max(0, total - state.tick / TICKS_PER_SECOND),
      totalSeconds: total,
      remainingEnemies: isClearLevel(level) ? enemiesRemaining(level, state.nextSpawn, state.enemies.length) : null,
      totalEnemies: scheduledEnemies(level) + play.released,
      antigen: level.win?.type === 'antigen' ? { delivered: state.antigenDelivered, needed: level.win.count } : null,
      boss: bossModel(level, state, this.ctx.enemyDefs),
      charge: marrowCharge(sim.marrowFraction()),
      excite: marrowExcitement(cytokines ?? 0),
      cytokines,
      effects: cytokines === null ? null : cytokineEffects(signals, signalNames, sim.signal),
      boosted: new Set([...unitDefs.values()].filter((d) => isRecruitBoosted(d, signals, signalNames, sim.signal)).map((d) => d.id)),
      release:
        cytokines === null ? null : { stored: storedCharge(sim, signalNames), max: signals?.[signalNames[0] as string]?.max ?? 100, held: play.hold !== null },
      inflammation: gauge ? sim.signal(gauge.name) : null,
      shake: play.cardShake,
      powerReadyAt: state.powerReadyAt,
    });
  }
}
