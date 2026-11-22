import type Phaser from 'phaser';
import { drawEnergyOrb, specks } from '../../game/effects';
import { createFigure, type Figure } from '../../game/figures';
import { t } from '../../i18n';
import { MARROW_ANCHOR, MARROW_FIGURE_SCALE, MARROW_LABEL, MARROW_CORE, MARROW_RING } from '../layout';
import { lerpHex } from './logic';
import type { HudModel } from './model';
import { OUTLINE, PANEL, text } from './style';

const ENERGY_HOT = 0xe8602c;
const ENERGY_BASE = 0xf3a23a;

/** The bone marrow figure with its name tag, charge ring and the batch growing in its cavity. */
export class MarrowPanel {
  private readonly figure: Figure;
  /** The marrow is presenting a tutorial: it animates as if talking. */
  private talking = false;
  private readonly core: Phaser.GameObjects.Graphics;
  private lastSpark = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.figure = createFigure(scene, 'medula_osea', MARROW_ANCHOR.x, MARROW_ANCHOR.y, MARROW_FIGURE_SCALE).setDepth(6.5).idle();
    // Above the marrow figure: the batch growing inside its cavity.
    this.core = scene.add.graphics().setDepth(6.8);

    // Name tag over the marrow's feet: the one place the HUD says what produces the energy.
    const marrowName = text(scene, 12, true).setText(t('hud.marrow')).setOrigin(0.5, 0.5).setPosition(MARROW_LABEL.x, MARROW_LABEL.y);
    const tagW = marrowName.width + 12;
    const tag = scene.add.graphics().setDepth(6.9);
    tag.fillStyle(PANEL, 1).fillRoundedRect(MARROW_LABEL.x - tagW / 2, MARROW_LABEL.y - 10, tagW, 20, 10);
    tag.lineStyle(3, OUTLINE, 1).strokeRoundedRect(MARROW_LABEL.x - tagW / 2, MARROW_LABEL.y - 10, tagW, 20, 10);
  }

  /** The marrow talks (a tutorial bubble comes out of it): livelier idle and a rhythmic swell. */
  setTalking(talking: boolean): void {
    this.talking = talking;
  }

  /** A short squeeze, for when it starts a new line or releases a batch. */
  squeeze(): void {
    this.figure.squeeze();
  }

  draw(g: Phaser.GameObjects.Graphics, m: HudModel): void {
    const { charge, excite } = m;
    const { x, y: cy, r: ring } = MARROW_RING;
    // Cytokines make the marrow work harder: faster idle, a livelier swell, a hotter and
    // throbbing ring, and sparks flying off it.
    const throb = 0.5 + 0.5 * Math.sin(m.now / (150 - 80 * excite));
    // Charge ring around the whole marrow figure: fills clockwise toward the next batch.
    g.lineStyle(9, OUTLINE, 0.12).strokeCircle(x, cy, ring);
    if (excite > 0) g.fillStyle(ENERGY_HOT, 0.12 * excite * (0.5 + throb)).fillCircle(x, cy, ring + 4);
    if (charge > 0) {
      g.lineStyle(9 + 4 * excite * throb, lerpHex(ENERGY_BASE, ENERGY_HOT, excite), 1);
      g.beginPath();
      g.arc(x, cy, ring, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2, false);
      g.strokePath();
    }
    // The batch itself grows inside the marrow cavity and glows when nearly ready.
    const talk = this.talking ? 0.5 + 0.5 * Math.sin(m.now / 120) : 0;
    this.figure
      .setExcite(this.talking ? Math.max(excite, 0.6) : excite)
      .setSwell(0.04 * charge * charge + 0.03 * excite * throb + (this.talking ? 0.035 * talk : 0));
    const glow = charge > 0.8 ? 0.5 + 0.5 * Math.sin(m.now / 60) : 0;
    if (glow > 0) g.fillStyle(0xf7c56e, 0.25 * glow).fillCircle(x, cy, ring - 8);
    drawEnergyOrb(this.core.clear(), MARROW_CORE.x, MARROW_CORE.y, 3 + 8 * charge, 0.6 + 0.4 * charge);
    if (excite > 0.15 && m.now - this.lastSpark > 140 - 90 * excite) {
      this.lastSpark = m.now;
      const angle = Math.random() * Math.PI * 2;
      specks(this.scene, x + Math.cos(angle) * (ring - 4), cy + Math.sin(angle) * (ring - 4), ENERGY_HOT, 2, 7);
    }
  }
}
