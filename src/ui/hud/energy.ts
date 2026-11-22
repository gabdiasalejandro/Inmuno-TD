import type Phaser from 'phaser';
import { drawEnergyOrb, floatText, flyEnergy } from '../../game/effects';
import { fitScale, formatGain } from '../format';
import { ENERGY_COUNTER, ENERGY_ICON, ENERGY_VALUE, MARROW_CORE } from '../layout';
import { text } from './style';

/** The energy counter: an orb and the number, which only counts a batch once it has flown in from the marrow. */
export class EnergyCounter {
  private readonly value: Phaser.GameObjects.Text;
  /** Energy already in the sim but still flying toward the counter. */
  private pending = 0;
  private bumpAt = -Infinity;

  constructor(private readonly scene: Phaser.Scene) {
    this.value = text(scene, 36, true).setOrigin(0.5, 0.5).setPosition(ENERGY_VALUE.x, ENERGY_VALUE.y);
  }

  /** The sim's energy minus what is still in flight: what the counter shows. */
  shown(energy: number): number {
    return Math.max(0, energy - this.pending);
  }

  /**
   * A batch of energy leaves the marrow and flies to the counter; the counter only counts it
   * on arrival, so the number visibly comes from the marrow. `onLaunch` is the marrow's squeeze.
   */
  produce(amount: number, onLaunch: () => void): void {
    this.pending += amount;
    onLaunch();
    flyEnergy(this.scene, MARROW_CORE, ENERGY_ICON, 14, () => {
      this.pending = Math.max(0, this.pending - amount);
      this.bumpAt = this.scene.time.now;
      floatText(this.scene, ENERGY_ICON.x + 30, ENERGY_ICON.y - 18, formatGain(amount), '#F7C56E', 26, 11);
    });
  }

  draw(g: Phaser.GameObjects.Graphics, energy: number, now: number): void {
    const k = Math.max(0, 1 - (now - this.bumpAt) / 260);
    const bump = 1 + 0.2 * Math.sin(k * Math.PI);
    drawEnergyOrb(g, ENERGY_ICON.x, ENERGY_ICON.y, ENERGY_ICON.r * bump);
    this.value.setText(String(Math.floor(energy)));
    this.value.setScale(fitScale(this.value.width, ENERGY_COUNTER.w - 6) * bump);
  }
}
