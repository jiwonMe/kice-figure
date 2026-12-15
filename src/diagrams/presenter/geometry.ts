import type {ExamPresenterMark as Presenter, PresenterPose} from "./types.js";
import plates from "./originals.json" with {type: "json"};
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";

export const poses = Object.keys(plates) as PresenterPose[];
export const poseInfo = (key: PresenterPose) => plates[key];
const round = (v: number) => Math.round(v * 1000) / 1000;

export function makePresenter(cx: number, cy: number, unit = 1, pose: PresenterPose = "lecture"): Presenter {
  const plate = plates[pose],
    height = round(unit * (plate.hand ? 230 : 94));
  return {
    type: "examPresenter",
    x: round(cx - (height * plate.width) / plate.height / 2),
    y: cy - height / 2,
    height,
    pose,
  };
}

export function presenterLayout(m: Presenter) {
  const source = plates[m.pose];
  const scale = m.height / source.height;
  const width = source.width * scale;
  const mirrored = !!m.facing && m.facing !== source.facing;
  const hand = source.hand;
  const tip = hand && {x: (mirrored ? source.width - hand.x : hand.x) * scale, y: hand.y * scale};
  const print = m.detail === "print" || (m.detail !== "native" && m.height > source.height);
  return {
    source,
    width,
    height: m.height,
    scale,
    mirrored,
    tip,
    print,
    facing: m.facing ?? source.facing,
    center: {x: width / 2, y: m.height / 2},
  };
}
export function thumbnail(pose: PresenterPose, facing?: Presenter["facing"]) {
  const p = plates[pose];
  return "data:image/png;base64," + (facing && facing !== p.facing ? p.reflected : p.normal);
}

/** Changing an illustration preserves the bottom centre or the target at
 * the hand. A target still points to the same data after a pose swap. */
export function reframePresenter(
  m: Presenter,
  patch: Partial<Pick<Presenter, "pose" | "facing" | "height">>,
  pin = false,
): Presenter {
  const before = presenterLayout(m);
  const next = {...m, ...patch};
  const after = presenterLayout(next);
  const anchor = (q: typeof before): Point =>
    pin && q.tip && before.tip && after.tip ? q.tip : {x: q.center.x, y: q.height};
  const a = anchor(before),
    b = anchor(after);
  return {...next, x: round(m.x + a.x - b.x), y: round(m.y + a.y - b.y)};
}
export function movePresenterHand(m: Presenter, x: number, y: number, axis = false) {
  const q = presenterLayout(m);
  if (!q.tip) return m;
  let dx = x - q.tip.x,
    dy = y - q.tip.y;
  if (axis) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
  return {...m, x: round(m.x + dx), y: round(m.y + dy)};
}
