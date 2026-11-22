import Phaser from 'phaser';
import { content, levelIntros, levels, resolveLevel, tutorials, worlds, type TutorialTarget } from '../data';
import { t } from '../i18n';
import { SIM_TICK_MS, createSim, type Sim, type SimEvent, type UnitDef } from '../sim';
import { tunedSignals } from '../sim/world';
import { Hud } from '../ui/Hud';
import { IntroCard } from '../ui/IntroCard';
import { TutorialGuide } from '../ui/TutorialGuide';
import { createFullscreenButton, type FullscreenButton } from '../ui/FullscreenButton';
import { HUD_FULLSCREEN } from '../ui/fullscreenLayout';
import { MARROW_PANEL, cardRect, hudLayout, type Rect } from '../ui/layout';
import { banner } from './effects';
import { createStepper, type Stepper } from './fixedStep';
import { nextLevelId, resultActions } from './flow';
import { InputController } from './input';
import { boardRight, createBoardLayout, enemyFrontX, pixelToCell } from './layout';
import { shouldShowIntro } from './intro';
import { canPause, togglePause, type PauseAction } from './pause';
import { gaugeSignal, isClearLevel, lostResultKey, shownSignalNames } from './levelView';
import { progressStore } from './progress';
import { preloadSprites } from './sprites';
import { difficultyStore } from './difficulty';
import { countEnemies, createTutorial, needsNext, shouldRunTutorial, targetsFor, type Tutorial } from './tutorial';
import { createViews, type BoardContext, type View } from './views';
import { BREACH_HIT_W, boardMiddle, cellRect, signalSources } from './views/geometry';
import { carriedStatuses, isPower, signalLevels, storedCharge } from './views/readouts';

/** Longest catch-up per frame: 5 steps = 250 ms of simulated time. */
const MAX_STEPS_PER_FRAME = 5;

export interface GameSceneData {
  levelId: string;
  /** True when restarting the same level from the result screen: skips the concept card. */
  retry?: boolean;
}

/**
 * One play of a level. Like `sim/sim.ts` for the systems, it only fixes the order: it steps the sim,
 * hands each step's events and each frame to the board views (`views/`), and owns the play's flow
 * (concept card, pause, tutorial guide, result). Input lives in `input.ts`.
 */
export class GameScene extends Phaser.Scene {
  private levelId = '1-1';
  private sim!: Sim;
  private stepper!: Stepper;
  private hud!: Hud;
  private ctx!: BoardContext;
  private views: View[] = [];
  private inputs!: InputController;
  private fullscreen: FullscreenButton | null = null;
  private resultShown = false;
  private retry = false;
  private phase: 'intro' | 'play' = 'play';
  private introCard: IntroCard | null = null;
  /** Types of the sim events seen so far in this play, for tutorial steps that wait for one. */
  private seenEvents = new Set<string>();
  /** Guided tutorial of this level; null when it has none or the level was already beaten. */
  private tutorial: Tutorial | null = null;
  private guide: TutorialGuide | null = null;
  /** The pause panel is open: the sim, the clocks and the tweens are frozen. */
  private paused = false;

  constructor() {
    super('game');
  }

  init(data: Partial<GameSceneData>): void {
    this.levelId = data?.levelId ?? '1-1';
    this.retry = data?.retry ?? false;
    // Scene instances are reused on restart: every play explains the meter again.
  }

  preload(): void {
    preloadSprites(this);
  }

  create(): void {
    const level = resolveLevel(this.levelId, difficultyStore().load());
    if (!level) throw new Error(`Unknown level ${this.levelId}`);

    this.sim = createSim(level, content, (Math.random() * 2 ** 31) >>> 0);
    this.stepper = createStepper(SIM_TICK_MS, MAX_STEPS_PER_FRAME);
    const unitDefs = new Map(content.units.map((d) => [d.id, d]));
    const signals = tunedSignals(level, content.signals);
    const signalNames = shownSignalNames(level, signals, content.units);
    const gauge = gaugeSignal(level, signals);
    this.resultShown = false;
    this.seenEvents = new Set();
    this.introCard = null;
    this.tutorial = null;
    this.guide = null;
    // The scene's clock and tween manager outlive a restart: never carry a pause into the next play.
    this.paused = false;
    this.time.paused = false;
    this.tweens.resumeAll();

    this.ctx = {
      scene: this,
      levelId: this.levelId,
      level,
      sim: this.sim,
      layout: createBoardLayout(level.grid.rows, level.grid.cols),
      // Set right after the views: the board layers must exist before the HUD (equal depths stack in creation order).
      hud: null!,
      unitDefs,
      enemyDefs: new Map(content.enemies.map((d) => [d.id, d])),
      signals,
      signalNames,
      gauge,
      unitViews: new Map(),
      enemyViews: new Map(),
      courierViews: new Map(),
      deathCause: new Map(),
      prevPos: new Map(),
      prevCourierPos: new Map(),
      enemyRow: new Map(),
      alpha: 0,
      play: { selected: null, hover: null, cardShake: null, cellFlash: null, hold: null, released: 0 },
      bars: this.add.graphics().setDepth(4.5),
    };
    this.views = createViews(this.ctx);
    const deck = level.deck.map((id) => unitDefs.get(id)).filter((d): d is UnitDef => d !== undefined);
    const powers = (level.powers ?? []).flatMap((id) => content.powers?.find((p) => p.id === id) ?? []);
    this.hud = new Hud(this, deck, { meter: signalNames.length > 0, clear: isClearLevel(level), gauge, powers });
    this.ctx.hud = this.hud;
    // Above the result overlay and the concept card, so the player can still toggle it there.
    this.fullscreen = createFullscreenButton(this, HUD_FULLSCREEN, { fill: 0xf3e4e0, shade: 0xc9a6a1, depth: 22, iconOnly: true });

    const tutorialDef = tutorials[this.levelId];
    if (shouldRunTutorial(tutorialDef, progressStore().load().completed.includes(this.levelId)) && tutorialDef) {
      this.tutorial = createTutorial(tutorialDef.steps);
      this.guide = new TutorialGuide(this, this.hud);
    }

    // The concept card holds the simulation until the player starts; a retry goes straight to play.
    const intro = levelIntros[this.levelId];
    if (intro && shouldShowIntro(intro, this.retry)) {
      this.phase = 'intro';
      this.introCard = new IntroCard(this, intro);
    } else {
      this.beginPlay();
    }

    const scene = this;
    this.inputs = new InputController(this.ctx, {
      get paused() {
        return scene.paused;
      },
      get phase() {
        return scene.phase;
      },
      get fullscreen() {
        return scene.fullscreen;
      },
      get tutorial() {
        return scene.tutorial;
      },
      get guide() {
        return scene.guide;
      },
      beginPlay: () => this.beginPlay(),
      setPaused: (paused) => this.setPaused(paused),
      onPauseAction: (action) => this.onPauseAction(action),
    });
    this.inputs.bind();
    this.input.keyboard?.on('keydown-ESC', this.onPauseKey, this);
    this.input.keyboard?.on('keydown-P', this.onPauseKey, this);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ESC', this.onPauseKey, this);
      this.input.keyboard?.off('keydown-P', this.onPauseKey, this);
      this.inputs.unbind();
      this.fullscreen?.destroy();
      this.fullscreen = null;
      this.guide?.destroy();
      this.guide = null;
    });
  }

  update(_time: number, delta: number): void {
    const state = this.sim.state;
    const { ctx } = this;
    // Paused: nothing advances and the frame stays as it was; the panel on top is the only thing alive.
    if (this.paused) return;
    this.tutorial?.observe({
      stored: storedCharge(this.sim, ctx.signalNames),
      signals: signalLevels(this.sim),
      seen: this.seenEvents,
      enemies: countEnemies(this.sim.state.enemies.map((enemy) => enemy.defId)),
      statuses: carriedStatuses(this.sim.state),
      bossPhases: new Set(this.sim.state.enemies.flatMap((enemy) => enemy.phases ?? [])),
    });
    this.inputs.reportHold();
    if (state.status === 'playing' && this.phase === 'play') {
      // A tutorial step can stop the clock or slow it while it waits for the player.
      const { steps, alpha } = this.stepper.advance(delta * (this.tutorial?.timeScale ?? 1));
      ctx.alpha = alpha;
      for (let i = 0; i < steps && this.sim.state.status === 'playing'; i++) {
        ctx.prevPos = new Map(state.enemies.map((e) => [e.uid, e.pos]));
        ctx.prevCourierPos = new Map(state.couriers.map((c) => [c.uid, c.pos]));
        this.handleEvents(this.sim.step());
      }
    }
    if (state.status !== 'playing' && !this.resultShown) {
      this.inputs.endHold();
      ctx.alpha = 1;
      this.resultShown = true;
      ctx.play.selected = null;
      const next = nextLevelId(this.levelId, worlds, levels);
      this.hud.showResult(state.status, resultActions(state.status, next), isClearLevel(ctx.level), lostResultKey(state.defeat));
    }
    this.render(this.time.now);
    this.updateGuide(this.time.now);
  }

  /** Closes the concept card (if any) and starts the clock with the level's banner. */
  private beginPlay(): void {
    this.phase = 'play';
    this.introCard?.destroy();
    this.introCard = null;
    const intro = levelIntros[this.levelId];
    if (!intro) return;
    const middle = boardMiddle(this.ctx.layout);
    banner(this, t(intro.banner), middle.x, middle.y);
  }

  /** Hands one sim step's events to every view, event by event, in view order. */
  private handleEvents(events: SimEvent[]): void {
    for (const view of this.views) view.beginStep?.(events);
    for (const event of events) {
      this.seenEvents.add(event.type);
      if (event.type === 'won') progressStore().markCompleted(this.levelId);
      for (const view of this.views) view.onEvent?.(event);
    }
  }

  /** Draws every view in order; the shared overlay layer starts each frame empty. */
  private render(now: number): void {
    this.ctx.bars.clear();
    for (const view of this.views) view.draw?.(now);
  }

  // ---- pause ----

  private onPauseKey(): void {
    this.setPaused(togglePause(this.paused, canPause(this.phase, this.sim.state.status)));
  }

  private onPauseAction(action: PauseAction | null): void {
    if (action === 'resume') this.setPaused(false);
    else if (action === 'restart') this.scene.restart({ levelId: this.levelId, retry: true });
    else if (action === 'menu') this.scene.start('menu');
  }

  /**
   * Freezes everything that advances the play (the sim loop, the clock, every tween) and opens the
   * pause panel, or undoes it. The tutorial, the selection and the sim keep their state untouched.
   */
  private setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    if (paused && !canPause(this.phase, this.sim.state.status)) return;
    this.paused = paused;
    if (paused) {
      this.inputs.endHold();
      this.ctx.play.hover = null;
      this.guide?.update(null, this.time.now);
      this.hud.showPause();
      this.tweens.pauseAll();
      this.time.paused = true;
      return;
    }
    this.time.paused = false;
    this.tweens.resumeAll();
    this.hud.hidePause();
    const pointer = this.input.activePointer;
    if (!pointer.wasTouch) this.ctx.play.hover = pixelToCell(this.ctx.layout, pointer.worldX, pointer.worldY);
  }

  // ---- tutorial guide ----

  /** Screen rectangle a tutorial target stands for right now, or null when it is not there. */
  private targetRect(target: TutorialTarget): Rect | null {
    const { layout, level, sim, hud } = this.ctx;
    switch (target.type) {
      case 'card': {
        const index = level.deck.indexOf(target.unit);
        return index < 0 ? null : cardRect(index, level.deck.length);
      }
      case 'cell':
        return cellRect(layout, target.row, target.col);
      case 'power':
        return isPower(level, target.power) ? hud.powerRect : null;
      case 'unit': {
        const unit = sim.state.units.find((u) => u.defId === target.unit);
        return unit ? cellRect(layout, unit.row, unit.col) : null;
      }
      case 'marrow':
        return MARROW_PANEL;
      case 'meter':
        return hudLayout(hud.cardCount, this.ctx.signalNames.length > 0, hud.powerCount).meter;
      case 'release_button':
        return hud.releaseRect;
      case 'gauge':
        return hud.gaugeRect;
      case 'enemy': {
        const enemies = sim.state.enemies.filter((e) => e.defId === target.enemy);
        if (enemies.length === 0) return null;
        const front = enemies.reduce((a, b) => (b.pos < a.pos ? b : a));
        const x = enemyFrontX(layout, front.pos);
        return { x: x - 10, y: layout.y + (this.ctx.enemyRow.get(front.uid) ?? front.lane) * layout.cellH, w: layout.cellW, h: layout.cellH };
      }
      case 'status': {
        const { tick } = sim.state;
        const unit = sim.state.units.find((u) => (u.statuses[target.status] ?? 0) > tick);
        return unit ? cellRect(layout, unit.row, unit.col) : null;
      }
      case 'charged_source': {
        const source = signalSources(sim.state).find((s) => (target.kind === undefined || s.kind === target.kind) && (sim.charge(s) ?? 0) > 0);
        if (!source) return null;
        if (source.kind === 'wound') return { x: boardRight(layout), y: layout.y + source.lane * layout.cellH, w: BREACH_HIT_W, h: layout.cellH };
        const unit = sim.state.units.find((u) => u.uid === source.uid);
        return unit ? cellRect(layout, unit.row, unit.col) : null;
      }
    }
  }

  private updateGuide(now: number): void {
    const { tutorial, guide } = this;
    if (!tutorial || !guide) return;
    const step = tutorial.step;
    if (!step || !tutorial.active || this.phase !== 'play' || this.sim.state.status !== 'playing') {
      guide.update(null, now);
      return;
    }
    const targets = targetsFor(step).flatMap((target) => this.targetRect(target) ?? []);
    guide.update({ text: t(step.text), targets, next: needsNext(step) }, now);
  }
}
