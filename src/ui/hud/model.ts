export interface HudModel {
  /** Scene clock in ms, used for UI-only animation. */
  now: number;
  tick: number;
  energy: number;
  deployReadyAt: Record<string, number>;
  selected: string | null;
  /** Remaining and total survive time in seconds, or null when the level has no timer. */
  remainingSeconds: number | null;
  totalSeconds: number | null;
  /** Bacteria still to defeat in a clear level, or null in a timed one. */
  remainingEnemies: number | null;
  totalEnemies: number;
  /** Antigen delivered to the lymph node and needed to win, or null when the level does not ask for it. */
  antigen?: { delivered: number; needed: number } | null;
  /** The boss's health and the shield of its abscess, or null on levels without a boss. */
  boss?: { hp: number; max: number; shield: number; shieldMax: number } | null;
  /** Marrow progress toward its next energy batch, 0..1. */
  charge: number;
  /** How hard the marrow is working because of cytokines, 0..1. */
  excite: number;
  /** Cytokine level 0..1, or null in levels where the signal is not active. */
  cytokines: number | null;
  /** Live speed multipliers cytokines grant (marrow production, neutrophil redeploy), or null without the signal. */
  effects: { marrow: number; recruit: number } | null;
  /** Ids of the cards whose redeploy is currently speeded up by cytokines. */
  boosted: ReadonlySet<string>;
  /**
   * Hold-to-release button: cytokine charge stored in the cells (points), the meter maximum it is
   * compared with, and whether the player is holding it. Null without the signal.
   */
  release: { stored: number; max: number; held: boolean } | null;
  /** Inflammation level 0..1, or null in levels without it. */
  inflammation: number | null;
  shake: { defId: string; until: number } | null;
  /** Tick from which each power can be played again. */
  powerReadyAt?: Record<string, number>;
}
