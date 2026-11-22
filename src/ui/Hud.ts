import type Phaser from 'phaser';
import type { ResultAction } from '../game/flow';
import type { PowerDef, UnitDef } from '../sim';
import { CytokineHint } from './hud/hint';
import { CardList } from './hud/cards';
import { EnergyCounter } from './hud/energy';
import { InflammationGauge, type GaugeOptions } from './hud/gauge';
import { drawLinks } from './hud/links';
import { MarrowPanel } from './hud/marrow';
import { SignalMeter } from './hud/meter';
import type { HudModel } from './hud/model';
import { PauseMenu, drawPauseButton } from './hud/pause';
import { PowerButtons } from './hud/powers';
import { drawRelease } from './hud/release';
import { ResultOverlay } from './hud/result';
import { COLUMN, panel } from './hud/style';
import { TimerPanel } from './hud/timer';
import { Toast } from './hud/toast';
import { LEFT_COLUMN, MARROW_PANEL, hudLayout, type HudLayout, type PauseMenuButton, type Rect, type ResultButton } from './layout';

export type { HudModel } from './hud/model';

/**
 * Bone marrow and energy, cards, countdown, menu button, placement feedback toast and the
 * end-of-level overlay. A facade: each part lives in its own widget under `hud/`, and this class
 * builds them, runs them in drawing order each frame and forwards the scene's calls.
 */
export class Hud {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly layout: HudLayout;
  private readonly marrow: MarrowPanel;
  private readonly energy: EnergyCounter;
  private readonly cards: CardList;
  private readonly powers: PowerButtons;
  private readonly timer: TimerPanel;
  private readonly meter: SignalMeter;
  /** Inflammation gauge; null without it. */
  private readonly gauge: InflammationGauge | null = null;
  private readonly hint: CytokineHint;
  private readonly toast: Toast;
  private readonly result: ResultOverlay;
  private readonly pauseMenu: PauseMenu;

  constructor(
    scene: Phaser.Scene,
    defs: UnitDef[],
    options: { meter: boolean; clear: boolean; gauge?: GaugeOptions | null; powers?: PowerDef[] },
  ) {
    const powers = options.powers ?? [];
    this.layout = hudLayout(defs.length, options.meter, powers.length);
    const { timer, meter } = this.layout;
    const statics = scene.add.graphics().setDepth(5);
    panel(statics, LEFT_COLUMN, 22, COLUMN);
    panel(statics, MARROW_PANEL, 16);
    panel(statics, timer, 16);
    if (meter) panel(statics, meter, 16);
    if (options.gauge) panel(statics, this.layout.inflammation, 16);
    drawPauseButton(statics, this.layout.pause);

    this.g = scene.add.graphics().setDepth(6);
    // Widgets are built in the order their game objects were always created, which fixes the draw order among equal depths.
    this.marrow = new MarrowPanel(scene);
    this.cards = new CardList(scene, defs, this.layout.cards);
    this.powers = new PowerButtons(scene, powers, this.layout.powers);
    this.energy = new EnergyCounter(scene);
    this.timer = new TimerPanel(scene, timer, options.clear);
    this.meter = new SignalMeter(scene, this.layout);
    if (options.gauge) this.gauge = new InflammationGauge(scene, this.layout.inflammation, options.gauge);
    this.toast = new Toast(scene);
    this.hint = new CytokineHint(scene, meter);
    this.result = new ResultOverlay(scene);
    this.pauseMenu = new PauseMenu(scene);
  }

  get cardCount(): number {
    return this.cards.count;
  }

  get powerCount(): number {
    return this.powers.count;
  }

  /** The power's button in the top bar, or null in levels without a power. */
  get powerRect(): Rect | null {
    return this.layout.powers[0] ?? null;
  }

  /** Id of the power at this index (the levels have one). */
  powerId(index: number): string | undefined {
    return this.powers.id(index);
  }

  /** Where cytokine particles should land: the middle of the meter, or null without one. */
  get meterTarget(): { x: number; y: number } | null {
    return this.meter.target;
  }

  /** The hold-to-release button, or null in levels without the meter. */
  get releaseRect(): Rect | null {
    return this.layout.release;
  }

  /** The inflammation gauge's panel, or null in levels without it. */
  get gaugeRect(): Rect | null {
    return this.gauge ? this.layout.inflammation : null;
  }

  /** A cytokine arrived: the meter bumps. */
  bumpMeter(now: number): void {
    this.meter.bump(now);
  }

  cardId(index: number): string | undefined {
    return this.cards.id(index);
  }

  /** Buttons of the result overlay currently on screen (empty while playing). */
  get resultButtons(): ResultButton[] {
    return this.result.buttons;
  }

  showToast(message: string, now: number): void {
    this.toast.show(message, now);
  }

  /** The marrow talks (a tutorial bubble comes out of it): livelier idle and a rhythmic swell. */
  setMarrowTalking(talking: boolean): void {
    this.marrow.setTalking(talking);
  }

  /** A short squeeze of the marrow, for when it starts a new line. */
  nudgeMarrow(): void {
    this.marrow.squeeze();
  }

  /**
   * A batch of energy leaves the marrow and flies to the counter; the counter only counts it
   * on arrival, so the number visibly comes from the marrow.
   */
  produce(amount: number): void {
    this.energy.produce(amount, () => this.marrow.squeeze());
  }

  update(m: HudModel): void {
    const g = this.g.clear();
    const shown = this.energy.shown(m.energy);
    this.marrow.draw(g, m);
    this.energy.draw(g, shown, m.now);
    this.cards.draw(g, m, shown);
    this.powers.draw(g, m);
    this.timer.draw(g, m);
    this.meter.draw(g, m);
    drawRelease(g, this.layout.release, m);
    this.gauge?.draw(g, m);
    drawLinks(g, this.layout.meter, this.cards.boostedRects(m.boosted), m);
    this.hint.draw(m.now);
    this.toast.draw(m.now);
  }

  /** Shows the one-time explanation of the meter for a few seconds; a tap anywhere on it closes it. */
  showCytokineHint(now: number): void {
    this.hint.show(now);
  }

  /** True when a tap at this point lands on the visible hint. It closes it and the tap goes no further. */
  tapHint(x: number, y: number): boolean {
    return this.hint.tap(x, y);
  }

  /** True when the point is over the visible hint, without closing it (for the cursor). */
  overHint(x: number, y: number): boolean {
    return this.hint.over(x, y);
  }

  /** The pause button's rectangle, for hit tests. */
  get pauseRect(): Rect {
    return this.layout.pause;
  }

  /** Buttons of the pause panel currently on screen (empty while not paused). */
  get pauseButtons(): PauseMenuButton[] {
    return this.pauseMenu.buttons;
  }

  /** Dim overlay with a centred panel: "Pausa" and its buttons. Idempotent. */
  showPause(): void {
    this.pauseMenu.show();
  }

  hidePause(): void {
    this.pauseMenu.hide();
  }

  /** Dim overlay with the translated result, a few characters and the given buttons. Idempotent. */
  showResult(status: 'won' | 'lost', actions: ResultAction[], clear = false, lostKey = 'result.lost'): void {
    if (this.result.shown) return;
    this.hint.close();
    this.result.show(status, actions, clear, lostKey);
  }
}
