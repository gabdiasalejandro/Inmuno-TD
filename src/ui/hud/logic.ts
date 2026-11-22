// Phaser-free decisions the HUD widgets make each frame: what to show, how far, how opaque.
import { HINT_BUBBLE, type Rect } from '../layout';

export const SHAKE_MS = 350;
export const TOAST_MS = 1500;
export const HINT_MS = 5200;

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function lerpHex(a: number, b: number, k: number): number {
  const mix = (shift: number): number => Math.round(((a >> shift) & 0xff) + (((b >> shift) & 0xff) - ((a >> shift) & 0xff)) * k);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

/** Ticks left until a ready tick, never negative; a missing entry means ready. */
export function ticksLeft(readyAt: number | undefined, tick: number): number {
  return Math.max(0, (readyAt ?? 0) - tick);
}

/** A card shakes sideways while the scene says it was refused; returns the horizontal offset. */
export function cardShake(shake: { defId: string; until: number } | null, defId: string, now: number): { shaking: boolean; dx: number } {
  const shaking = shake?.defId === defId && now < shake.until;
  return { shaking, dx: shaking ? Math.sin((now / SHAKE_MS) * Math.PI * 8) * 7 : 0 };
}

/** The darkened cooldown veil on a card: its height and corner radii (square at the bottom until nearly full). */
export function cooldownVeil(cooling: number, total: number, cardH: number): { h: number; radii: { tl: number; tr: number; bl: number; br: number } } {
  const h = (cardH - 8) * Math.min(1, cooling / total);
  const full = h > cardH - 20;
  return { h, radii: { tl: 10, tr: 10, bl: full ? 10 : 0, br: full ? 10 : 0 } };
}

/** Phase 0..1 of the k-th of three boost arrows climbing a card, and its opacity (fades at both ends). */
export function boostArrow(now: number, k: number): { t: number; alpha: number } {
  const t = (now / 520 + k / 3) % 1;
  return { t, alpha: 1 - Math.abs(t - 0.5) * 1.6 };
}

/** Share of the recharge already done, 0..1. */
export function rechargeShare(cooling: number, total: number): number {
  return 1 - cooling / total;
}

/** Fill fraction of the boss bar (health against max, max never below 1). */
export function bossFraction(hp: number, max: number): number {
  return clamp01(hp / Math.max(1, max));
}

/** Boss health as a whole percentage, rounded up so a living boss never reads 0%. */
export function bossPercent(hp: number, max: number): number {
  return Math.ceil((100 * hp) / Math.max(1, max));
}

export function antigenFraction(delivered: number, needed: number): number {
  return needed > 0 ? Math.min(1, delivered / needed) : 0;
}

/** The survive timer's bar: fill fraction, whether it is in its last seconds, and the pulse opacity while low. */
export function timerBar(remaining: number, total: number, now: number): { fraction: number; low: boolean; pulse: number } {
  const low = remaining <= 10;
  return { fraction: clamp01(remaining / total), low, pulse: low ? 0.75 + 0.25 * Math.sin(now / 120) : 1 };
}

/** Where the bacterium riding a progress bar sits: on the fill edge, kept inside the bar. */
export function progressMarkerX(bar: Rect, progress: number, size: number): number {
  const half = (size * 1.1) / 2;
  return Math.min(bar.x + bar.w - half, Math.max(bar.x + half, bar.x + bar.w * progress));
}

/** Width of a progress fill: at least a pill (the bar's height), at most the bar. */
export function progressFillWidth(bar: Rect, progress: number): number {
  return Math.max(bar.h, Math.min(bar.w, bar.w * progress));
}

/**
 * Inflammation gauge numbers: the level against the defeat threshold, where each damage tier starts
 * (0..1 along the bar), the first one (where harm begins) and whether the level is past it.
 */
export function gaugeModel(inflammation: number, defeatAt: number, tiers: number[]): { level: number; marks: number[]; harm: number; harming: boolean } {
  const level = clamp01(inflammation / defeatAt);
  const marks = tiers.map((from) => Math.min(1, from / defeatAt));
  const harm = marks[0] ?? 1;
  return { level, marks, harm, harming: level >= harm };
}

/** The fill throbs once the level reaches the last tier. */
export function gaugeThrob(level: number, marks: number[], now: number): number {
  return level >= (marks[marks.length - 1] ?? 0.8) ? 0.75 + 0.25 * Math.sin(now / 90) : 1;
}

/** Y of each stub the meter's link line reaches: the marrow panel's middle (when sped up) and every boosted card's middle. */
export function linkStubs(marrowOn: boolean, marrowPanel: Rect, cards: Rect[]): number[] {
  const stubs: number[] = [];
  if (marrowOn) stubs.push(marrowPanel.y + marrowPanel.h / 2);
  for (const c of cards) stubs.push(c.y + c.h / 2);
  return stubs;
}

/** Hint bubble height: its base height, grown when the body text needs more room. */
export function hintHeight(bodyHeight: number): number {
  return Math.max(HINT_BUBBLE.h, 40 + bodyHeight + 14);
}

/** Hint opacity: fades in over 250 ms and out over the last 400 ms. */
export function hintAlpha(now: number, until: number): number {
  return Math.max(0, Math.min(1, (now - (until - HINT_MS)) / 250, (until - now) / 400));
}

/** Toast opacity and its small upward rise as it appears. */
export function toastFrame(until: number, now: number): { alpha: number; rise: number } {
  const alpha = Math.max(0, Math.min(1, (until - now) / 400));
  const rise = (1 - Math.min(1, (TOAST_MS - (until - now)) / 150)) * 10;
  return { alpha, rise };
}
