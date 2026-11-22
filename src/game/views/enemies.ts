import type Phaser from 'phaser';
import { t } from '../../i18n';
import type { EnemyState, SimEvent } from '../../sim';
import { banner, flyParticle, ring, specks } from '../effects';
import { BOARD_SCALE, createFigure, frontOffset, type Figure } from '../figures';
import { cellCenter, enemyFrontX } from '../layout';
import type { BoardContext, View } from './context';
import { drawBar } from './draw';
import { boardMiddle, enemyFoot, lerp, slideRow, spanFactor } from './geometry';
import { ANTIGEN, BAR_LOW, FIBRIN, FIBRIN_EDGE, LINING, OPSONIN, SPREAD_SPECK, TOXIN } from './palette';

/** Enemies: their figures sliding between ticks and lanes, the opsonized ring, boss overlays and exits. */
export class EnemiesView implements View {
  constructor(private readonly ctx: BoardContext) {}

  onEvent(event: SimEvent): void {
    const { scene, layout, sim, enemyDefs, unitViews, enemyViews } = this.ctx;
    switch (event.type) {
      case 'enemy_attacked': {
        const attackerView = enemyViews.get(event.uid);
        attackerView?.attack();
        const target = sim.state.units.find((u) => u.uid === event.target);
        const reaching = (enemyDefs.get(sim.state.enemies.find((e) => e.uid === event.uid)?.defId ?? '')?.attack.range ?? 0) > 0;
        if (reaching && attackerView && target) {
          // A boss with reach spits a golden glob at the unit it hits.
          const at = cellCenter(layout, target.row, target.col);
          flyParticle(scene, { x: attackerView.root.x - layout.cellW * 0.4, y: at.y - 10 }, { x: at.x, y: at.y - 10 }, ANTIGEN, () => {}, 320);
        }
        unitViews.get(event.target)?.hit();
        if (target) {
          const { x, y } = cellCenter(layout, target.row, target.col);
          specks(scene, x + layout.cellW * 0.32, y + 6, LINING, 3);
        }
        break;
      }
      case 'enemy_switched_lane': {
        const view = enemyViews.get(event.uid);
        if (view) specks(scene, view.root.x, view.root.y - 25, SPREAD_SPECK, 5);
        break;
      }
      case 'boss_phase': {
        const view = enemyViews.get(event.uid);
        const middle = boardMiddle(layout);
        banner(scene, t(`game.boss_phase.${event.phase}`), middle.x, middle.y);
        if (view) ring(scene, view.root.x, view.root.y - layout.cellH * 1.4, event.phase === 'aura' ? TOXIN : FIBRIN_EDGE, 40, 260, 700);
        break;
      }
      default:
        break;
    }
  }

  draw(now: number): void {
    const { scene, sim, layout, enemyDefs, enemyViews, enemyRow, prevPos, alpha, bars } = this.ctx;
    const { state } = sim;
    const liveEnemies = new Set<number>();
    for (const enemy of state.enemies) {
      liveEnemies.add(enemy.uid);
      const prev = prevPos.get(enemy.uid) ?? enemy.pos;
      const pos = lerp(prev, enemy.pos, alpha);
      // An enemy that spreads to another lane slides across instead of jumping.
      const row = slideRow(enemyRow.get(enemy.uid) ?? enemy.lane, enemy.lane);
      enemyRow.set(enemy.uid, row);
      const def = enemyDefs.get(enemy.defId);
      // A wide enemy (the boss) stands on the lowest lane it covers and is drawn big enough to fill them.
      const span = def?.span ?? 0;
      const scale = BOARD_SCALE * spanFactor(span);
      const foot = enemyFoot(layout, row, span);
      const x = enemyFrontX(layout, pos) + frontOffset(enemy.defId) * scale;
      let view = enemyViews.get(enemy.uid);
      if (!view) {
        view = createFigure(scene, enemy.defId, x, foot, scale).setDepth(2.05 + enemy.lane * 0.1).idle().pop();
        enemyViews.set(enemy.uid, view);
      }
      view.setPosition(x, foot).setMoving(enemy.pos !== prev || row !== enemy.lane);
      view.setDepth(2.05 + (row + span) * 0.1);
      if (span > 0) this.drawBossOverlays(bars, enemy, view, now);
      else if (def && enemy.hp < def.hp) drawBar(bars, x - 30, foot - 70, 60, 6, enemy.hp / def.hp, BAR_LOW);
      // Opsonized: a pulsing purple ring tells the player phagocytes can now see this enemy.
      if ((enemy.statuses?.opsonizado ?? 0) > state.tick) {
        const pulse = 0.5 + 0.5 * Math.sin(now / 110 + enemy.uid);
        bars.lineStyle(5, OPSONIN, 0.55 + 0.35 * pulse).strokeCircle(x, foot - 44, 32 + 4 * pulse);
      }
    }
    for (const [uid, view] of enemyViews) {
      if (liveEnemies.has(uid)) continue;
      specks(scene, view.root.x, view.root.y - 25, 0x7452e0, 6);
      view.die('killed');
      enemyViews.delete(uid);
      enemyRow.delete(uid);
    }
  }

  /**
   * Boss phases on the board: a pulsing haze of leukocidins once its toxins are out, and the
   * fibrin wall of the abscess around it while its shield holds, thinner as it breaks.
   */
  private drawBossOverlays(g: Phaser.GameObjects.Graphics, enemy: EnemyState, view: Figure, now: number): void {
    const { layout } = this.ctx;
    const def = this.ctx.enemyDefs.get(enemy.defId);
    if (!def) return;
    const cx = view.root.x;
    const cy = view.root.y - layout.cellH * 1.4;
    const rx = layout.cellW * 1.25;
    const ry = layout.cellH * 1.55;
    if (enemy.phases?.includes('aura')) {
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2 + now / 1400;
        const wobble = 1.05 + 0.08 * Math.sin(now / 260 + i * 1.7);
        g.fillStyle(TOXIN, 0.55).fillCircle(cx + Math.cos(angle) * rx * wobble, cy + Math.sin(angle) * ry * wobble, 9);
      }
    }
    const shieldMax = def.shield?.hp ?? 0;
    const shield = enemy.shield ?? 0;
    if (shield > 0 && shieldMax > 0) {
      const thickness = 6 + 16 * (shield / shieldMax);
      g.lineStyle(thickness + 6, FIBRIN_EDGE, 0.9).strokeEllipse(cx, cy, rx * 1.9, ry * 1.9);
      g.lineStyle(thickness, FIBRIN, 0.95).strokeEllipse(cx, cy, rx * 1.9, ry * 1.9);
    }
  }
}
