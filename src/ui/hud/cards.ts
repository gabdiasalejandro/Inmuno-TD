import type Phaser from 'phaser';
import { CYTOKINE, CYTOKINE_DARK, drawEnergyOrb } from '../../game/effects';
import { createFigure, type Figure } from '../../game/figures';
import { t } from '../../i18n';
import { secondsToTicks, type UnitDef } from '../../sim';
import { fitScale } from '../format';
import { cardSlots, type Rect } from '../layout';
import { boostArrow, cardShake, cooldownVeil, ticksLeft } from './logic';
import type { HudModel } from './model';
import { INK, OUTLINE, PANEL, PANEL_SHADE, SELECTED, WARN, WARN_TEXT, text } from './style';

interface CardView {
  def: UnitDef;
  figure: Figure;
  name: Phaser.GameObjects.Text;
  cost: Phaser.GameObjects.Text;
}

/** The deck down the left column: one card per unit with its figure, name, cost, cooldown veil and cytokine boost marks. */
export class CardList {
  private readonly cards: CardView[];

  constructor(scene: Phaser.Scene, defs: UnitDef[], private readonly rects: Rect[]) {
    this.cards = defs.map((def, i) => ({
      def,
      figure: createFigure(scene, def.id, 0, 0, cardSlots((rects[i] as Rect).w, (rects[i] as Rect).h).figureScale).setDepth(6.5).idle(),
      name: text(scene, 18, true).setOrigin(0.5, 0),
      cost: text(scene, cardSlots((rects[i] as Rect).w, (rects[i] as Rect).h).costFont, true).setOrigin(1, 0.5),
    }));
  }

  get count(): number {
    return this.cards.length;
  }

  id(index: number): string | undefined {
    return this.cards[index]?.def.id;
  }

  /** Rectangles of the cards whose redeploy is boosted by cytokines right now. */
  boostedRects(boosted: ReadonlySet<string>): Rect[] {
    return this.rects.filter((_, i) => boosted.has(this.cards[i]?.def.id ?? ''));
  }

  draw(g: Phaser.GameObjects.Graphics, m: HudModel, energy: number): void {
    this.cards.forEach((card, i) => this.drawCard(g, card, i, m, energy));
  }

  private drawCard(g: Phaser.GameObjects.Graphics, card: CardView, index: number, m: HudModel, energy: number): void {
    const { def } = card;
    const r = this.rects[index] as Rect;
    const selected = m.selected === def.id;
    const cooldownTotal = secondsToTicks(def.cooldown);
    const cooling = ticksLeft(m.deployReadyAt[def.id], m.tick);
    const affordable = energy >= def.cost;
    const usable = affordable && cooling === 0;
    const { shaking, dx } = cardShake(m.shake, def.id, m.now);
    const boosted = m.boosted.has(def.id);
    const x = r.x + dx;
    const y = r.y;
    const alpha = usable ? 1 : 0.7;
    const slots = cardSlots(r.w, r.h);
    const figureX = x + slots.figureX;

    g.fillStyle(PANEL_SHADE, 1).fillRoundedRect(x, y + 4, r.w, r.h, 14);
    g.fillStyle(selected ? 0xfff6d8 : PANEL, 1).fillRoundedRect(x, y, r.w, r.h, 14);
    // Figure plinth: a soft disc the character stands on.
    g.fillStyle(PANEL_SHADE, 0.55).fillEllipse(figureX, y + slots.figureGround - 2, Math.min(64, slots.figureZone.w), 12);
    g.lineStyle(selected ? 7 : 4, selected ? SELECTED : shaking ? WARN : OUTLINE, 1);
    g.strokeRoundedRect(x, y, r.w, r.h, 14);

    card.figure.setPosition(figureX, y + slots.figureGround).setDim(!usable);

    if (cooling > 0 && cooldownTotal > 0) {
      const { h, radii } = cooldownVeil(cooling, cooldownTotal, r.h);
      g.fillStyle(boosted ? CYTOKINE_DARK : OUTLINE, boosted ? 0.45 : 0.3).fillRoundedRect(x + 4, y + 4, r.w - 8, h, radii);
      // Cytokines at work: arrows climb the card, and the cooldown edge glows, so it reads as "refilling faster".
      if (boosted) {
        g.fillStyle(CYTOKINE, 0.95).fillRect(x + 4, y + 4 + h - 3, r.w - 8, 3);
        for (let k = 0; k < 3; k++) {
          const arrow = boostArrow(m.now, k);
          const ay = y + r.h - 12 - arrow.t * (r.h - 24);
          this.arrow(g, x + slots.figureX + 30, ay, arrow.alpha);
        }
      }
    }
    if (boosted) {
      // Badge in the corner while the boost lasts, even when the card is ready.
      const bx = x + slots.badge.x;
      const by = y + slots.badge.y;
      const pulse = 0.5 + 0.5 * Math.sin(m.now / 140);
      const k = slots.badge.r / 14;
      g.fillStyle(CYTOKINE, 1).fillCircle(bx, by, (11 + pulse * 1.5) * k);
      g.lineStyle(3, OUTLINE, 1).strokeCircle(bx, by, (11 + pulse * 1.5) * k);
      g.fillStyle(0xe8fbf8, 1).fillTriangle(bx, by - 6 * k, bx - 6 * k, by + 4 * k, bx + 6 * k, by + 4 * k);
    }

    card.name.setText(t(`unit.${def.id}.name`)).setScale(fitScale(card.name.width, slots.name.w)).setPosition(x + slots.name.x + slots.name.w / 2, y + slots.name.y + 2).setAlpha(alpha);
    const costRight = x + slots.cost.x + slots.cost.w;
    const costY = y + slots.cost.y + slots.cost.h / 2;
    card.cost.setText(String(def.cost)).setPosition(costRight, costY).setAlpha(alpha);
    drawEnergyOrb(g, costRight - card.cost.width - 16, costY, 10, affordable ? 1 : 0.5);
    card.cost.setColor(affordable ? INK : WARN_TEXT);
  }

  private arrow(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    g.fillStyle(CYTOKINE, Math.max(0, Math.min(1, alpha))).fillTriangle(x, y - 7, x - 8, y + 5, x + 8, y + 5);
  }
}
