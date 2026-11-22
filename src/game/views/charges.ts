import type Phaser from 'phaser';
import type { SimEvent } from '../../sim';
import { CYTOKINE, flyParticle } from '../effects';
import type { BoardContext, View } from './context';
import { signalSources, sourcePoint } from './geometry';
import { OUTLINE } from './palette';

/** While the release is held, each charged source sends a cytokine particle to the meter this often. */
const FLOW_EVERY_MS = 140;
/** Most sources that send a particle on one flow beat, so a crowded board stays readable. */
const FLOW_SOURCES = 8;

/** Cytokine charge held by each source and its flow into the meter while the player releases it. */
export class ChargesView implements View {
  private readonly chargeG: Phaser.GameObjects.Graphics;
  private lastFlowAt = -Infinity;

  constructor(private readonly ctx: BoardContext) {
    this.chargeG = ctx.scene.add.graphics().setDepth(4.4);
  }

  onEvent(event: SimEvent): void {
    if (event.type === 'signal_released') this.showFlow();
  }

  /**
   * Charge is flowing: every few beats each source still holding some sends a particle to the
   * meter, so the player sees where the cytokines come from.
   */
  private showFlow(): void {
    const { scene, hud, sim, layout } = this.ctx;
    const now = scene.time.now;
    const target = hud.meterTarget;
    if (!target || now - this.lastFlowAt < FLOW_EVERY_MS) return;
    this.lastFlowAt = now;
    const holding = signalSources(sim.state).filter((source) => (sim.charge(source) ?? 0) > 0);
    for (const source of holding.slice(0, FLOW_SOURCES)) {
      const at = sourcePoint(layout, sim.state.units, source);
      if (at) flyParticle(scene, at, target, CYTOKINE, () => hud.bumpMeter(scene.time.now));
    }
  }

  /**
   * Cytokine charge of every source in play: a small teal dial that fills toward the source's
   * capacity, so the player sees which cells hold charge for the release button.
   */
  draw(now: number): void {
    const g = this.chargeG.clear();
    const { sim, layout, play } = this.ctx;
    if (sim.state.status !== 'playing') return;
    for (const source of signalSources(sim.state)) {
      const charge = sim.charge(source);
      if (charge === null || charge <= 0) continue;
      const at = sourcePoint(layout, sim.state.units, source);
      if (!at) continue;
      const r = 10;
      if (charge >= 1) {
        // Full: a faint halo while the player releases, so the flowing sources stand out.
        if (play.hold) g.fillStyle(CYTOKINE, 0.2 + 0.15 * Math.sin(now / 120)).fillCircle(at.x, at.y, r + 6);
        g.fillStyle(CYTOKINE, 1).fillCircle(at.x, at.y, r);
        g.fillStyle(0xe8fbf8, 1).fillCircle(at.x - 3, at.y - 3, 2.5);
        g.lineStyle(3, OUTLINE, 1).strokeCircle(at.x, at.y, r);
        continue;
      }
      g.fillStyle(0xfbf7f2, 0.85).fillCircle(at.x, at.y, r);
      g.fillStyle(CYTOKINE, 0.9).slice(at.x, at.y, r, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2, false).fillPath();
      g.lineStyle(3, OUTLINE, 0.9).strokeCircle(at.x, at.y, r);
    }
  }
}
