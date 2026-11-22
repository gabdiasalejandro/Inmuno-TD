import type Phaser from 'phaser';
import { levels, worlds } from '../data';
import { t } from '../i18n';
import type { PlaceFailure, PowerFailure } from '../sim';
import type { FullscreenButton } from '../ui/FullscreenButton';
import { cardAt, introHit, pauseMenuButtonAt, pointInRect, resultButtonAt } from '../ui/layout';
import type { TutorialGuide } from '../ui/TutorialGuide';
import { bindCursor } from './cursor';
import { nextLevelId } from './flow';
import type { PauseAction } from './pause';
import { pixelToCell, type Cell } from './layout';
import type { Tutorial, TutorialAction } from './tutorial';
import type { BoardContext } from './views';
import { boardAction, isPower } from './views/readouts';

const FLASH_MS = 400;

/** What the input needs from the scene that owns the play's flow (intro, pause, tutorial). */
export interface InputHost {
  readonly paused: boolean;
  readonly phase: 'intro' | 'play';
  readonly fullscreen: FullscreenButton | null;
  readonly tutorial: Tutorial | null;
  readonly guide: TutorialGuide | null;
  beginPlay(): void;
  setPaused(paused: boolean): void;
  onPauseAction(action: PauseAction | null): void;
}

/**
 * Pointer input on the game screen: buttons, cards, cells and the held release button, with the
 * tutorial's gating. It writes what the player is doing into `ctx.play` for the views to draw.
 */
export class InputController {
  constructor(
    private readonly ctx: BoardContext,
    private readonly host: InputHost,
  ) {}

  /** Starts listening; everything is unbound when the scene shuts down. */
  bind(): void {
    const { scene } = this.ctx;
    bindCursor(scene, (p) => this.overClickable(p.worldX, p.worldY));
    scene.input.on('pointerdown', this.onPointerDown, this);
    scene.input.on('pointermove', this.onPointerMove, this);
    scene.input.on('pointerup', this.onPointerUp, this);
    scene.input.on('pointerupoutside', this.onPointerUp, this);
  }

  unbind(): void {
    const { scene } = this.ctx;
    scene.input.off('pointerdown', this.onPointerDown, this);
    scene.input.off('pointermove', this.onPointerMove, this);
    scene.input.off('pointerup', this.onPointerUp, this);
    scene.input.off('pointerupoutside', this.onPointerUp, this);
  }

  private onPointerDown(p: Phaser.Input.Pointer): void {
    const { worldX: x, worldY: y } = p;
    const { scene, hud, sim, play, levelId } = this.ctx;
    const { host } = this;
    if (host.fullscreen?.hit(x, y)) {
      host.fullscreen.toggle();
      return;
    }
    if (host.paused) {
      host.onPauseAction(pauseMenuButtonAt(hud.pauseButtons, x, y));
      return;
    }
    if (host.phase === 'intro') {
      if (introHit(x, y) === 'start') host.beginPlay();
      return;
    }
    if (sim.state.status !== 'playing') {
      const action = resultButtonAt(hud.resultButtons, x, y);
      if (action === 'retry') scene.scene.restart({ levelId, retry: true });
      else if (action === 'menu') scene.scene.start('menu');
      else if (action === 'next') {
        const next = nextLevelId(levelId, worlds, levels);
        if (next) scene.scene.restart({ levelId: next });
      }
      return;
    }
    if (hud.tapHint(x, y)) return;
    if (pointInRect(hud.pauseRect, x, y)) {
      host.setPaused(true);
      return;
    }
    if (this.tutorialPointerDown(x, y)) return;
    if (this.overRelease(x, y)) {
      if (!this.tutorialAllows({ type: 'hold', seconds: 0 })) {
        this.blockedByTutorial();
        return;
      }
      this.startHold(p.id);
      return;
    }
    const cardIndex = cardAt(x, y, hud.cardCount);
    if (cardIndex !== null) {
      const id = hud.cardId(cardIndex) ?? null;
      if (id !== null && !this.tutorialAllows({ type: 'select', unit: id })) {
        this.blockedByTutorial();
        return;
      }
      play.selected = play.selected === id ? null : id;
      return;
    }
    if (hud.powerRect && pointInRect(hud.powerRect, x, y)) {
      const id = hud.powerId(0) ?? null;
      play.selected = play.selected === id ? null : id;
      return;
    }
    const cell = pixelToCell(this.ctx.layout, x, y);
    play.hover = cell;
    if (cell && play.selected) {
      const action = boardAction(play.selected, isPower(this.ctx.level, play.selected), cell);
      if (!this.tutorialAllows(action)) {
        this.blockedByTutorial();
        return;
      }
      this.tryPlace(play.selected, cell);
    }
  }

  private onPointerMove(p: Phaser.Input.Pointer): void {
    if (this.host.paused) return;
    this.ctx.play.hover = pixelToCell(this.ctx.layout, p.worldX, p.worldY);
    // Sliding off the button lets go of it, as with any held button.
    if (this.ctx.play.hold?.pointer === p.id && !this.overRelease(p.worldX, p.worldY)) this.endHold();
  }

  private onPointerUp(p: Phaser.Input.Pointer): void {
    // A finger leaves no hover; a mouse keeps it.
    if (p.wasTouch) this.ctx.play.hover = null;
    if (this.ctx.play.hold?.pointer === p.id) this.endHold();
  }

  // ---- tutorial ----

  /** Whether the tutorial lets the player do this right now (always, without a tutorial). */
  private tutorialAllows(action: TutorialAction): boolean {
    return this.host.tutorial?.allows(action) ?? true;
  }

  private blockedByTutorial(): void {
    this.ctx.hud.showToast(t('tutorial.blocked'), this.ctx.scene.time.now);
  }

  /** Handles the clicks that belong to the tutorial itself; true when it swallowed this one. */
  private tutorialPointerDown(x: number, y: number): boolean {
    const tutorial = this.host.tutorial;
    if (!tutorial || tutorial.finished || !tutorial.active) return false;
    if (this.host.guide?.overNext(x, y)) {
      tutorial.perform({ type: 'tap' });
      return true;
    }
    return false;
  }

  /** Mirrors `tutorialPointerDown`: the "Siguiente" button of a tap-to-continue step. */
  private overTutorial(x: number, y: number): boolean {
    const tutorial = this.host.tutorial;
    if (!tutorial || tutorial.finished || !tutorial.active) return false;
    return this.host.guide?.overNext(x, y) ?? false;
  }

  /** Mirrors `onPointerDown`: true when a click at this point would do something. */
  private overClickable(x: number, y: number): boolean {
    const { hud, sim, play } = this.ctx;
    const { host } = this;
    if (host.fullscreen?.hit(x, y)) return true;
    if (host.paused) return pauseMenuButtonAt(hud.pauseButtons, x, y) !== null;
    if (host.phase === 'intro') return introHit(x, y) === 'start';
    if (sim.state.status !== 'playing') return resultButtonAt(hud.resultButtons, x, y) !== null;
    if (hud.overHint(x, y)) return true;
    if (pointInRect(hud.pauseRect, x, y)) return true;
    if (this.overTutorial(x, y)) return true;
    const cardIndex = cardAt(x, y, hud.cardCount);
    if (cardIndex !== null) return this.tutorialAllows({ type: 'select', unit: hud.cardId(cardIndex) ?? '' });
    if (hud.powerRect && pointInRect(hud.powerRect, x, y)) return this.tutorialAllows({ type: 'select', unit: hud.powerId(0) ?? '' });
    if (this.overRelease(x, y)) return this.tutorialAllows({ type: 'hold', seconds: 0 });
    const cell = play.selected === null ? null : pixelToCell(this.ctx.layout, x, y);
    if (cell === null || play.selected === null) return false;
    return this.tutorialAllows(boardAction(play.selected, isPower(this.ctx.level, play.selected), cell));
  }

  // ---- release button ----

  private overRelease(x: number, y: number): boolean {
    const rect = this.ctx.hud.releaseRect;
    return rect !== null && pointInRect(rect, x, y);
  }

  /** The player pressed the release button: stored charge flows into the meter until let go. */
  private startHold(pointer: number): void {
    this.ctx.play.hold = { pointer, since: this.ctx.scene.time.now };
    this.ctx.sim.setReleasing(true);
  }

  endHold(): void {
    if (!this.ctx.play.hold) return;
    this.ctx.play.hold = null;
    this.ctx.sim.setReleasing(false);
  }

  /** Tells the tutorial how long the button has been held, every frame it is. */
  reportHold(): void {
    const { hold } = this.ctx.play;
    if (!hold) return;
    this.host.tutorial?.perform({ type: 'hold', seconds: (this.ctx.scene.time.now - hold.since) / 1000 });
  }

  // ---- placing ----

  private tryPlace(defId: string, cell: Cell): void {
    if (isPower(this.ctx.level, defId)) {
      this.tryPower(defId, cell);
      return;
    }
    const result = this.ctx.sim.placeUnit(defId, cell.row, cell.col);
    if (result.ok) {
      this.ctx.play.selected = null;
      this.host.tutorial?.perform({ type: 'place', unit: defId, row: cell.row, col: cell.col });
      return;
    }
    this.giveFeedback(result.reason, defId, cell);
  }

  /** Plays a power on the cell; its cascade is shown step by step as its events arrive. */
  private tryPower(defId: string, cell: Cell): void {
    const result = this.ctx.sim.playPower(defId, cell.row, cell.col);
    if (result.ok) {
      this.ctx.play.selected = null;
      this.host.tutorial?.perform({ type: 'power', power: defId, row: cell.row, col: cell.col });
      return;
    }
    this.giveFeedback(result.reason, defId, cell);
  }

  private giveFeedback(reason: PlaceFailure | PowerFailure, defId: string, cell: Cell): void {
    const now = this.ctx.scene.time.now;
    if (reason === 'insufficient_energy' || reason === 'on_cooldown') {
      this.ctx.play.cardShake = { defId, until: now + FLASH_MS };
    } else {
      this.ctx.play.cellFlash = { ...cell, until: now + FLASH_MS };
    }
    this.ctx.hud.showToast(t(`feedback.${reason}`), now);
  }
}
