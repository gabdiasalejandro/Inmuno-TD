import { describe, expect, it } from 'vitest';
import {
  HINT_MS,
  TOAST_MS,
  antigenFraction,
  bossFraction,
  bossPercent,
  boostArrow,
  cardShake,
  clamp01,
  cooldownVeil,
  gaugeModel,
  gaugeThrob,
  hintAlpha,
  hintHeight,
  lerpHex,
  linkStubs,
  progressFillWidth,
  progressMarkerX,
  rechargeShare,
  ticksLeft,
  timerBar,
  toastFrame,
} from '../../src/ui/hud/logic';
import { HINT_BUBBLE } from '../../src/ui/layout';

describe('hud logic: colours and clamps', () => {
  it('lerpHex mixes each channel and hits both ends', () => {
    expect(lerpHex(0xf3a23a, 0xe8602c, 0)).toBe(0xf3a23a);
    expect(lerpHex(0xf3a23a, 0xe8602c, 1)).toBe(0xe8602c);
    expect(lerpHex(0x000000, 0xfefefe, 0.5)).toBe(0x7f7f7f);
  });

  it('clamp01 limits to the unit range', () => {
    expect([clamp01(-1), clamp01(0.4), clamp01(3)]).toEqual([0, 0.4, 1]);
  });
});

describe('hud logic: cards and powers', () => {
  it('ticksLeft counts down to zero and treats a missing entry as ready', () => {
    expect(ticksLeft(100, 40)).toBe(60);
    expect(ticksLeft(100, 140)).toBe(0);
    expect(ticksLeft(undefined, 5)).toBe(0);
  });

  it('cardShake only shakes the refused card while the shake lasts', () => {
    const shake = { defId: 'neutrofilo', until: 1000 };
    expect(cardShake(shake, 'macrofago', 500)).toEqual({ shaking: false, dx: 0 });
    expect(cardShake(shake, 'neutrofilo', 1000)).toEqual({ shaking: false, dx: 0 });
    expect(cardShake(null, 'neutrofilo', 0).shaking).toBe(false);
    const on = cardShake(shake, 'neutrofilo', 100);
    expect(on.shaking).toBe(true);
    expect(Math.abs(on.dx)).toBeLessThanOrEqual(7);
  });

  it('cooldownVeil shrinks with the cooldown and squares its bottom corners until nearly full', () => {
    expect(cooldownVeil(5, 10, 100)).toEqual({ h: 46, radii: { tl: 10, tr: 10, bl: 0, br: 0 } });
    expect(cooldownVeil(10, 10, 100)).toEqual({ h: 92, radii: { tl: 10, tr: 10, bl: 10, br: 10 } });
    expect(cooldownVeil(20, 10, 100).h).toBe(92);
  });

  it('boostArrow wraps its phase and fades at both ends', () => {
    expect(boostArrow(0, 0)).toEqual({ t: 0, alpha: 1 - 0.5 * 1.6 });
    expect(boostArrow(260, 0).alpha).toBeCloseTo(1);
    expect(boostArrow(520, 0).t).toBeCloseTo(0);
    expect(boostArrow(0, 2).t).toBeCloseTo(2 / 3);
  });

  it('rechargeShare is the done fraction', () => {
    expect(rechargeShare(30, 120)).toBe(0.75);
  });
});

describe('hud logic: timer panel', () => {
  it('boss fraction and percent never divide by zero and round a living boss up', () => {
    expect(bossFraction(50, 200)).toBe(0.25);
    expect(bossFraction(5, 0)).toBe(1);
    expect(bossFraction(-5, 100)).toBe(0);
    expect(bossPercent(1, 1000)).toBe(1);
    expect(bossPercent(0, 0)).toBe(0);
  });

  it('antigenFraction caps at 1 and survives needed 0', () => {
    expect(antigenFraction(3, 6)).toBe(0.5);
    expect(antigenFraction(9, 6)).toBe(1);
    expect(antigenFraction(1, 0)).toBe(0);
  });

  it('timerBar goes low in the last 10 seconds and only then pulses', () => {
    expect(timerBar(30, 60, 0)).toEqual({ fraction: 0.5, low: false, pulse: 1 });
    const low = timerBar(10, 60, 0);
    expect(low.low).toBe(true);
    expect(low.pulse).toBeGreaterThanOrEqual(0.5);
    expect(low.pulse).toBeLessThanOrEqual(1);
    expect(timerBar(-1, 60, 0).fraction).toBe(0);
  });

  it('progress fill is at least a pill and the marker stays inside the bar', () => {
    const bar = { x: 100, y: 0, w: 200, h: 24 };
    expect(progressFillWidth(bar, 0.01)).toBe(24);
    expect(progressFillWidth(bar, 0.5)).toBe(100);
    expect(progressFillWidth(bar, 2)).toBe(200);
    const size = 26;
    const half = (size * 1.1) / 2;
    expect(progressMarkerX(bar, 0, size)).toBe(100 + half);
    expect(progressMarkerX(bar, 1, size)).toBe(300 - half);
    expect(progressMarkerX(bar, 0.5, size)).toBe(200);
  });
});

describe('hud logic: inflammation gauge', () => {
  it('places each tier mark along the bar and flags harm once the first tier is reached', () => {
    const calm = gaugeModel(0.2, 1, [0.3, 0.6]);
    expect(calm).toEqual({ level: 0.2, marks: [0.3, 0.6], harm: 0.3, harming: false });
    expect(gaugeModel(0.3, 1, [0.3, 0.6]).harming).toBe(true);
  });

  it('scales by the defeat threshold and caps marks at 1', () => {
    const m = gaugeModel(0.4, 0.8, [0.4, 0.9]);
    expect(m.level).toBe(0.5);
    expect(m.marks).toEqual([0.5, 1]);
  });

  it('without tiers the harm mark sits at the end and nothing harms before it', () => {
    const m = gaugeModel(0.5, 1, []);
    expect(m.harm).toBe(1);
    expect(m.harming).toBe(false);
  });

  it('throbs only from the last tier on', () => {
    expect(gaugeThrob(0.5, [0.3, 0.7], 0)).toBe(1);
    expect(gaugeThrob(0.7, [0.3, 0.7], 0)).toBeLessThanOrEqual(1);
    expect(gaugeThrob(0.7, [0.3, 0.7], 0)).toBeGreaterThanOrEqual(0.5);
  });
});

describe('hud logic: meter links', () => {
  const marrow = { x: 0, y: 10, w: 50, h: 40 };
  const cards = [
    { x: 0, y: 100, w: 50, h: 20 },
    { x: 0, y: 200, w: 50, h: 40 },
  ];

  it('ends a stub in the middle of the marrow panel (when sped up) and each boosted card, in that order', () => {
    expect(linkStubs(true, marrow, cards)).toEqual([30, 110, 220]);
    expect(linkStubs(false, marrow, cards)).toEqual([110, 220]);
    expect(linkStubs(false, marrow, [])).toEqual([]);
  });
});

describe('hud logic: hint and toast', () => {
  it('hint grows only when its body needs more room', () => {
    expect(hintHeight(0)).toBe(HINT_BUBBLE.h);
    expect(hintHeight(500)).toBe(554);
  });

  it('hint fades in over 250 ms and out over its last 400 ms', () => {
    const until = 10_000;
    const start = until - HINT_MS;
    expect(hintAlpha(start, until)).toBe(0);
    expect(hintAlpha(start + 125, until)).toBeCloseTo(0.5);
    expect(hintAlpha(start + 2000, until)).toBe(1);
    expect(hintAlpha(until - 200, until)).toBeCloseTo(0.5);
    expect(hintAlpha(until + 50, until)).toBe(0);
  });

  it('toast is invisible before and after, rises while appearing and settles', () => {
    expect(toastFrame(0, 100).alpha).toBe(0);
    const fresh = toastFrame(TOAST_MS, 0);
    expect(fresh.alpha).toBe(1);
    expect(fresh.rise).toBe(10);
    expect(toastFrame(TOAST_MS, 150).rise).toBe(0);
    expect(toastFrame(TOAST_MS, TOAST_MS - 200).alpha).toBeCloseTo(0.5);
  });
});
