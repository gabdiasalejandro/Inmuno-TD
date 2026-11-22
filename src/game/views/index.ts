import { AntigenView } from './antigen';
import { ChargesView } from './charges';
import type { BoardContext, View } from './context';
import { CursorView } from './cursor';
import { EnemiesView } from './enemies';
import { HudSyncView } from './hudSync';
import { PowersView } from './powers';
import { StatusesView } from './statuses';
import { TissueView } from './tissue';
import { TrapsView } from './traps';
import { UnitsView } from './units';

export type { BoardContext, PlayState, View } from './context';

/**
 * The board's views in the order they run, like `sim/sim.ts` for the systems. Each frame draws in
 * this order (figures with equal depth stack in creation order, and the shared `bars` layer in
 * drawing order); a new mechanic's rendering is one more view here.
 */
export function createViews(ctx: BoardContext): View[] {
  return [
    new TissueView(ctx),
    new CursorView(ctx),
    new ChargesView(ctx),
    new TrapsView(ctx),
    new StatusesView(ctx),
    new UnitsView(ctx),
    new AntigenView(ctx),
    new EnemiesView(ctx),
    new PowersView(ctx),
    new HudSyncView(ctx),
  ];
}
