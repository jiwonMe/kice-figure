import { t } from "../../i18n/index.js";
import {scaleChart} from "../../workspace/layer-resize.js";
import type {IsolineMapMark as Field} from "./types.js";

/** Copy the measured background only. The two frames may have different aspect
 * ratios. Scaling both axes by the same factor preserves the distance bar. */
export function fitTerrain(base: Field, source: Field): Field {
  if (!source.grid?.geo) throw Error(t('경위도가 있는 지형 자료가 필요합니다.'));
  const {width, height, fontSize, frameWidth, strokeWidth, grid, scaleBar} = scaleChart(
    source,
    Math.min(base.width / source.width, base.height / source.height),
  );
  const frame: Field = {
    ...base,
    x: base.x + (base.width - width) / 2,
    y: base.y + (base.height - height) / 2,
    width,
    height,
    fontSize,
    frameWidth,
    strokeWidth,
    grid,
    scaleBar,
    interval: source.grid.step,
    lines: [],
  };
  delete frame.stations;
  delete frame.areas;
  delete frame.annotations;
  delete frame.north;
  delete frame.gap;
  delete frame.follow;
  return frame;
}
