import type Phaser from 'phaser';
import type { EnemyDef, LevelDef, SignalDef, Sim, SimEvent, UnitDef } from '../../sim';
import type { Hud } from '../../ui/Hud';
import type { Figure } from '../figures';
import type { BoardLayout, Cell } from '../layout';
import type { gaugeSignal } from '../levelView';

/**
 * What the player is doing right now. The input controller writes it; the views read it to draw
 * the cursor, the charges and the HUD.
 */
export interface PlayState {
  /** Card or power in hand, or null. */
  selected: string | null;
  hover: Cell | null;
  cardShake: { defId: string; until: number } | null;
  cellFlash: (Cell & { until: number }) | null;
  /** The pointer holding the release button and when the hold began (scene ms); null when not held. */
  hold: { pointer: number; since: number } | null;
  /** Enemies released during play (virions of burst cells), for the progress total. */
  released: number;
}

/**
 * Everything a board view shares with the others, built once per play by `GameScene`. The figure
 * maps are shared because one mechanic's event often moves another's figure (a phagocyte swallows
 * an enemy, a dendritic cell becomes a courier).
 */
export interface BoardContext {
  readonly scene: Phaser.Scene;
  readonly levelId: string;
  readonly level: LevelDef;
  readonly sim: Sim;
  readonly layout: BoardLayout;
  /** Assigned right after the views are built: the board layers must exist before the HUD. */
  hud: Hud;
  readonly unitDefs: ReadonlyMap<string, UnitDef>;
  readonly enemyDefs: ReadonlyMap<string, EnemyDef>;
  /** Content signals as this level (and difficulty) tunes them. */
  readonly signals: Record<string, SignalDef>;
  readonly signalNames: string[];
  /** The level's damaging gauge (inflammation), or null when it has none. */
  readonly gauge: ReturnType<typeof gaugeSignal>;
  readonly unitViews: Map<number, Figure>;
  readonly enemyViews: Map<number, Figure>;
  /** Couriers (dendritic cells walking to the lymph node): their figure, kept from the unit they were. */
  readonly courierViews: Map<number, Figure>;
  /** How each unit that left the sim this step went, for its exit animation. */
  readonly deathCause: Map<number, 'killed' | 'expired'>;
  /** Enemy positions before the most recent step, for smooth rendering between ticks. */
  prevPos: Map<number, number>;
  prevCourierPos: Map<number, number>;
  /** Drawn lane (fractional while an enemy slides into its new lane after spreading). */
  readonly enemyRow: Map<number, number>;
  /** How far the frame is between the last two sim steps (0 to 1). */
  alpha: number;
  readonly play: PlayState;
  /** Overlay layer for bars, loads and enemy rings; the scene clears it once per frame before drawing. */
  readonly bars: Phaser.GameObjects.Graphics;
}

/**
 * One mechanic's rendering, like a system in `sim/systems/`. The scene calls every view in list
 * order: `beginStep` once per sim step, then each of that step's events goes to every `onEvent` in turn, and `draw`
 * once per frame.
 */
export interface View {
  beginStep?(events: readonly SimEvent[]): void;
  onEvent?(event: SimEvent): void;
  draw?(now: number): void;
}
