import { t } from '../../i18n';
import { secondsToTicks, type SimEvent } from '../../sim';
import { digestFraction } from '../levelView';
import { floatText, ring, specks } from '../effects';
import { createFigure, type Figure } from '../figures';
import { enemyFrontX } from '../layout';
import type { BoardContext, View } from './context';
import { drawBar, drawLoad } from './draw';
import { cellGround, lifeLeft } from './geometry';
import { ANTIGEN, BAR_LOW, BAR_OK, BAR_TIME, IMPACT, LINING, OUTLINE } from './palette';

/** Where a swallowed bacterium is pulled to, relative to the phagocyte's ground point. */
const MOUTH = { dx: 24, dy: -42 };

/** Own units: their figures, bars and exits, and how they attack (bites, phagocytosis, strikes). */
export class UnitsView implements View {
  /** Enemies that die in the current step: a phagocyte's bite on one of them swallows it. */
  private died = new Set<number>();

  constructor(private readonly ctx: BoardContext) {}

  beginStep(events: readonly SimEvent[]): void {
    this.died = new Set(events.flatMap((e) => (e.type === 'enemy_died' ? [e.uid] : [])));
  }

  onEvent(event: SimEvent): void {
    const { scene, sim, unitDefs, unitViews, enemyViews, layout } = this.ctx;
    switch (event.type) {
      case 'unit_attacked': {
        if (event.kind) {
          this.showStrike(event.uid, event.target, event.kind);
          break;
        }
        const attacker = sim.state.units.find((u) => u.uid === event.uid);
        const swallows = attacker && unitDefs.get(attacker.defId)?.attack?.type === 'fagocitosis' && this.died.has(event.target);
        const prey = enemyViews.get(event.target);
        if (attacker && unitDefs.get(attacker.defId)?.attack?.type === 'fagocitosis') {
          // Every bite shows digestion; a swallowed prey keeps the vacuole busy for longer.
          unitViews.get(event.uid)?.digest(swallows ? 1400 : 700);
        }
        if (swallows && attacker) {
          // Phagocytosis: the phagocyte lunges and the bacterium is pulled into it and shrinks away.
          unitViews.get(event.uid)?.engulf();
          if (prey) {
            const { x, foot } = cellGround(layout, attacker.row, attacker.col);
            enemyViews.delete(event.target);
            this.reachFor(prey, x + MOUTH.dx, foot + MOUTH.dy);
            prey.engulfedInto(x + MOUTH.dx, foot + MOUTH.dy);
            scene.time.delayedCall(300, () => specks(scene, x + MOUTH.dx, foot + MOUTH.dy, 0x9e86f2, 4));
          }
        } else {
          prey?.hit();
        }
        break;
      }
      case 'unit_died':
        this.ctx.deathCause.set(event.uid, event.cause);
        break;
      default:
        break;
    }
  }

  /** Units: create on placement (with a pop), update, and play an exit when they leave the sim. */
  draw(now: number): void {
    const { scene, sim, layout, unitDefs, unitViews, deathCause, bars } = this.ctx;
    const { state } = sim;
    const liveUnits = new Set<number>();
    for (const unit of state.units) {
      liveUnits.add(unit.uid);
      const def = unitDefs.get(unit.defId);
      const { x, foot } = cellGround(layout, unit.row, unit.col);
      let view = unitViews.get(unit.uid);
      if (!view) {
        view = createFigure(scene, unit.defId, x, foot).setDepth(2 + unit.row * 0.1).idle().pop();
        unitViews.set(unit.uid, view);
      }
      view.setPosition(x, foot);
      if (!def) continue;
      // Detection: the receptors glow (the cytokine charge is drawn by the charges view).
      // Digestion: a bite leaves the phagocyte full for a while.
      view.setAlarm(unit.alarmed, now);
      if (def.attack?.type === 'fagocitosis') view.setDigest(digestFraction(unit.attackReadyAt, state.tick, def.attack.rate), now);
      const barW = layout.cellW * 0.56;
      if (def.lifespan !== undefined) {
        const left = lifeLeft(state.tick, unit.bornAt, secondsToTicks(def.lifespan));
        view.setWear(1 - left, now);
        drawBar(bars, x - barW / 2, foot + 1, barW, 5, left, BAR_TIME);
      } else if (unit.hp < def.hp) {
        drawBar(bars, x - barW / 2, foot - 2, barW, 7, unit.hp / def.hp, unit.hp / def.hp < 0.35 ? BAR_LOW : BAR_OK);
      }
      if (def.collects) drawLoad(bars, layout, x, foot, unit.antigen ?? 0, def.collects.capacity);
    }
    for (const [uid, view] of unitViews) {
      if (liveUnits.has(uid)) continue;
      const cause = deathCause.get(uid) ?? 'killed';
      if (cause === 'killed') specks(scene, view.root.x, view.root.y - 40, LINING, 6);
      view.die(cause);
      unitViews.delete(uid);
      deathCause.delete(uid);
    }
  }

  /**
   * A macrophage against the colony: a punch with a burst of golden fragments where it lands, or,
   * once the colony is weak enough, the final engulfing that pulls the whole colony into it.
   */
  private showStrike(uid: number, target: number, kind: 'strike' | 'engulf'): void {
    const { scene, layout } = this.ctx;
    const attacker = this.ctx.unitViews.get(uid);
    const prey = this.ctx.enemyViews.get(target);
    if (!attacker) return;
    const boss = this.ctx.sim.state.enemies.find((enemy) => enemy.uid === target);
    const mouth = { x: attacker.root.x + MOUTH.dx, y: attacker.root.y + MOUTH.dy };
    const contact = { x: boss ? enemyFrontX(layout, boss.pos) + 18 : attacker.root.x + layout.cellW * 0.55, y: mouth.y };
    if (kind === 'strike') {
      attacker.punch();
      // The pseudopod shoots out to the colony like a fist and snaps back, as when it phagocytoses.
      this.jab(mouth, contact);
      scene.time.delayedCall(200, () => {
        prey?.hit();
        ring(scene, contact.x, contact.y, IMPACT, 10, 46, 260, 5);
        specks(scene, contact.x, contact.y, ANTIGEN, 5, 5);
      });
      return;
    }
    attacker.engulf();
    floatText(scene, attacker.root.x, attacker.root.y - layout.cellH, t('game.engulfed'), '#F2C230', 36);
    if (prey) {
      this.ctx.enemyViews.delete(target);
      this.reachFor(prey, attacker.root.x + MOUTH.dx, attacker.root.y + MOUTH.dy);
      prey.engulfedInto(attacker.root.x + MOUTH.dx, attacker.root.y + MOUTH.dy);
    }
    scene.time.delayedCall(360, () => specks(scene, attacker.root.x, attacker.root.y - 40, ANTIGEN, 10));
  }

  /** A pseudopod stretched from `from` to `to` with a knob at its tip, out fast and back a little slower. */
  private jab(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const { scene } = this.ctx;
    const g = scene.add.graphics().setDepth(2.04);
    const draw = (k: number): void => {
      const tip = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
      g.clear();
      g.lineStyle(20, OUTLINE, 1).lineBetween(from.x, from.y, tip.x, tip.y);
      g.lineStyle(11, 0xe1d9e8, 1).lineBetween(from.x, from.y, tip.x, tip.y);
      g.fillStyle(OUTLINE, 1).fillCircle(tip.x, tip.y, 15);
      g.fillStyle(0xfbf7f2, 1).fillCircle(tip.x, tip.y, 10);
    };
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      delay: 110,
      duration: 110,
      ease: 'Quad.easeIn',
      onUpdate: (tween) => draw(tween.getValue() ?? 0),
      onComplete: () =>
        scene.tweens.addCounter({
          from: 1,
          to: 0,
          duration: 220,
          ease: 'Quad.easeOut',
          onUpdate: (tween) => draw(tween.getValue() ?? 0),
          onComplete: () => g.destroy(),
        }),
    });
  }

  /** A pseudopod stretches from the phagocyte's mouth to the prey and retracts with it. */
  private reachFor(prey: Figure, mx: number, my: number): void {
    const { scene } = this.ctx;
    const g = scene.add.graphics().setDepth(2.04);
    const start = { x: prey.root.x, y: prey.root.y - 22 };
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 340,
      ease: 'Quad.easeIn',
      onUpdate: (tween) => {
        const k = tween.getValue() ?? 0;
        const px = start.x + (mx - start.x) * k;
        const py = start.y + (my - start.y) * k;
        g.clear();
        g.lineStyle(20 * (1 - 0.4 * k), OUTLINE, 1).lineBetween(mx, my, px, py);
        g.lineStyle(11 * (1 - 0.4 * k), 0xe1d9e8, 1).lineBetween(mx, my, px, py);
      },
      onComplete: () => g.destroy(),
    });
  }
}
