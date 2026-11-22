import { t } from '../../i18n';
import type { SimEvent } from '../../sim';
import { banner, flyParticle, floatText, ring } from '../effects';
import { createFigure } from '../figures';
import { cellCenter } from '../layout';
import type { BoardContext, View } from './context';
import { drawLoad } from './draw';
import { boardMiddle, cellGround, courierX, lerp } from './geometry';
import { ANTIGEN } from './palette';

/**
 * Antigen (from level 1-7): the dendritic cell picks up fragments, leaves for the lymph node as a
 * courier and delivers them; the pathogen coming back is announced here too.
 */
export class AntigenView implements View {
  constructor(private readonly ctx: BoardContext) {}

  onEvent(event: SimEvent): void {
    const { scene, layout, unitViews, enemyViews, courierViews } = this.ctx;
    switch (event.type) {
      case 'antigen_taken': {
        // A golden fragment flies from the dead bacterium to the dendritic cell's tray.
        const from = enemyViews.get(event.enemy);
        const to = unitViews.get(event.uid);
        if (from && to) {
          flyParticle(scene, { x: from.root.x, y: from.root.y - 30 }, { x: to.root.x + 30, y: to.root.y - 110 }, ANTIGEN, () => to.squeeze(), 520);
        }
        break;
      }
      case 'unit_migrated': {
        // The full dendritic cell keeps its figure and sets off for the lymph node.
        const view = unitViews.get(event.uid);
        if (view) {
          unitViews.delete(event.uid);
          courierViews.set(event.uid, view);
          floatText(scene, view.root.x, view.root.y - 120, t('game.to_lymph_node'), '#F2C230', 24);
        }
        break;
      }
      case 'antigen_delivered': {
        const view = courierViews.get(event.uid);
        const { y } = cellCenter(layout, event.row, 0);
        ring(scene, layout.x, y, ANTIGEN, 14, 70, 520);
        floatText(scene, layout.x + 60, y - 40, `+${event.amount}`, '#F2C230', 34);
        view?.die('expired');
        courierViews.delete(event.uid);
        this.ctx.prevCourierPos.delete(event.uid);
        break;
      }
      case 'pathogen_returned': {
        const middle = boardMiddle(layout);
        banner(scene, t('game.pathogen_returned'), middle.x, middle.y);
        break;
      }
      default:
        break;
    }
  }

  /** Couriers walk left along their lane, bobbing, with their full load over their head. */
  draw(now: number): void {
    const { scene, sim, layout, courierViews, prevCourierPos, alpha, bars } = this.ctx;
    for (const courier of sim.state.couriers) {
      const prev = prevCourierPos.get(courier.uid) ?? courier.pos;
      const x = courierX(layout, lerp(prev, courier.pos, alpha));
      const foot = cellGround(layout, courier.row, 0).foot - Math.abs(Math.sin(now / 150)) * 6;
      let view = courierViews.get(courier.uid);
      if (!view) {
        view = createFigure(scene, courier.defId, x, foot).idle();
        courierViews.set(courier.uid, view);
      }
      view.setPosition(x, foot).setDepth(2.08 + courier.row * 0.1);
      drawLoad(bars, layout, x, foot, courier.antigen, courier.antigen);
    }
  }
}
