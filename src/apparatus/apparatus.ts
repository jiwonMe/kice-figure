import type {LinearGradient} from "vega";
import {drawCoilRim, drawRig, drawSuspension} from "./rig.js";
import {apparatusLabelY} from "./rig-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {diagramAngle, diagramGuide} from "../graphics/diagram-guides.js";
import {apparatusLayout, type ApparatusFrame} from "./apparatus-geometry.js";
import type {ApparatusSceneMark} from "./apparatus-types.js";
import {ellipse, ellipsePath, oblique, polygon, polyline, quad, xy, type Plane} from "../graphics/projected.js";

const steel: LinearGradient = {
  gradient: "linear",
  x1: 0,
  x2: 1,
  y1: 0,
  y2: 0,
  stops: [
    {offset: 0, color: "#8b8b8b"},
    {offset: 0.5, color: "#f5f5f5"},
    {offset: 1, color: "#868686"},
  ],
};
const shade: LinearGradient = {...steel, x1: 0, x2: 0, y1: 0, y2: 1};
const disk = (face: Plane, u: number, v: number, rx: number, ry: number) =>
  ellipsePath((a, b) => face(u + rx * a, v + ry * b));

function drawSpeaker(p: DiagramPainter, f: ApparatusFrame, sw: number) {
  const {body, plane, unit: u, arcs} = f;
  const {top, side, face} = plane;
  const sensor = u.kind === "sensor";
  p.path(quad(top), sw, sensor || u.grille ? "#eee" : "white");
  p.path(quad(side), sw, "#b3b3b3");
  p.path(quad(face), sw, u.fill ?? (sensor ? "#c8c8c8" : "#ccc"));
  if (sensor) p.path(disk(face, 0.47, 0.85, 0.22, 0.078), sw * 0.75, "#444");
  if (u.grille || sensor) {
    const r = sensor ? 0.243 : 0.305,
      mid = sensor ? 0.646 : 0.5;
    p.path(disk(body, 0.51, mid, 0.37, r), sw * 0.75, "#222");
    for (let i = -3; i <= 3; i++)
      for (let j = -4; j <= 4; j++) {
        const a = (i + Math.abs(j % 2) * 0.5) * 0.099,
          b = j * 0.221;
        if ((a / 0.33) ** 2 + b * b < 1) p.path(disk(body, 0.51 + a, mid + b * r, 0.025, r * 0.066), 0, "white");
      }
  } else {
    for (const [r, fill] of [
      [0.77, "#747474"],
      [0.526, "#959595"],
      [0.346, "#555"],
    ] as const)
      p.path(disk(body, 0.5, 0.5, r * 0.5, r * 0.36), 0, fill);
  }
  for (const a of arcs) p.path(a.d, u.waves?.strokeWidth ?? sw * 1.55, undefined, "black", "round");
}

function drawComputer(p: DiagramPainter, f: ApparatusFrame, sw: number) {
  const {unit: u, plane, lid} = f,
    {width: w} = u;
  const deck = (a: number, b: number) => plane.at(a, 0, b);
  const lower = (a: number, b: number) => {
    const v = deck(a, b);
    return {...v, y: v.y + w * 0.043};
  };
  p.path(polygon(deck(0, 0), lower(0, 0), lower(1, 0), lower(1, 1), deck(1, 1)), sw, "#bababa");
  p.path(quad(deck), sw, u.fill ?? "#e4e4e4");
  p.path(
    polygon(
      lid(0, 1),
      {x: lid(1, 1).x + 2, y: lid(1, 1).y + 1.1},
      {x: lid(1, 0).x + 2, y: lid(1, 0).y + 0.94},
      deck(1, 1),
      deck(0, 1),
    ),
    sw,
    "#858585",
  );
  p.path(quad(lid), sw, "#c8c8c8");
  p.path(quad(lid, 0.055, 0.08, 0.945, 0.92), sw * 0.75, "white");
  if (u.display === "peak") {
    p.arrow(lid(0.14, 0.2), lid(0.14, 0.8), sw * 0.85, w * 0.098, w * 0.07);
    p.arrow(lid(0.14, 0.2), lid(0.89, 0.2), sw * 0.85, w * 0.098, w * 0.07);
    p.path(
      "M" +
        xy(lid(0.19, 0.2)) +
        "C" +
        [lid(0.31, 0.2), lid(0.33, 0.64), lid(0.46, 0.64), lid(0.6, 0.64), lid(0.62, 0.2), lid(0.72, 0.2)]
          .map(xy)
          .join(" "),
      sw * 0.9,
    );
  } else if (u.display !== "empty") {
    p.path(
      "M" +
        xy(lid(0.055, 0.47)) +
        "C" +
        [
          lid(0.1, 0.81),
          lid(0.19, 0.81),
          lid(0.28, 0.47),
          lid(0.36, 0.13),
          lid(0.42, 0.13),
          lid(0.5, 0.47),
          lid(0.6, 0.81),
          lid(0.67, 0.81),
          lid(0.75, 0.47),
          lid(0.83, 0.13),
          lid(0.9, 0.13),
          lid(0.945, 0.47),
        ]
          .map(xy)
          .join(" "),
      sw * 0.84,
    );
  }
  p.path(quad(deck, 0.36, 0.068, 0.64, 0.258), sw * 0.74, "white");
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 5; j++)
      p.path(
        quad(deck, 0.079 + 0.085 * i, 0.354 + 0.114 * j, 0.154 + 0.085 * i, 0.446 + 0.114 * j),
        sw * 0.58,
        "#818181",
      );
}

function drawReceiver(p: DiagramPainter, f: ApparatusFrame, sw: number) {
  const {
    unit: u,
    body: b,
    base,
    radius: r,
    pins: {center},
  } = f;
  const {width: w, height: h} = u;
  if (u.kind === "meter") {
    p.path(quad(b, 0.39, 0.5, 0.61, 1), sw, "#ddd");
    p.path(
      polygon(
        b(0.16, 0),
        b(0.84, 0),
        b(0.98, 0.05),
        b(0.94, 0.6),
        b(0.61, 0.734),
        b(0.39, 0.734),
        b(0.06, 0.6),
        b(0.02, 0.05),
      ),
      sw,
      u.fill ?? "#e7e7e7",
    );
    p.path(quad(b, 0.28, 0.34, 0.72, 0.52), sw * 0.81, "#777");
    for (const x of [0.32, 0.68]) p.circle(b(x, 0.29).x, b(x, 0.29).y, w * 0.068, 0, "#333");
    p.circle(base.x, base.y, r, sw * 0.91, "#6d6d6d");
  } else {
    p.path(ellipse(base, w * 0.253, h * 0.15), sw * 0.76, steel);
    p.path(
      polygon(
        {x: base.x - w * 0.037, y: base.y},
        {x: base.x + w * 0.037, y: base.y},
        {x: center.x + w * 0.037, y: center.y},
        {x: center.x - w * 0.037, y: center.y},
      ),
      sw * 0.75,
      "#888",
    );
    p.path(quad(b, -0.073, 0.29, 0.11, 0.71), sw * 0.84, "#494949");
    p.path(quad(b, 0, 0.19, 0.19, 0.81), sw * 0.84, "#c3c3c3");
    p.path(polygon(b(0.053, 0.1), b(0.74, -0.025), b(0.74, 1.025), b(0.053, 0.9)), sw * 0.91, shade);
    p.path(quad(b, 0.354, 0.37, 0.52, 0.65), sw * 0.62, "#555");
    p.path(disk(b, 0.9, 0.5, r / w, r / (w * 0.22)), sw, "#282828");
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++)
        if (i * i + j * j <= 18) {
          const a = b(0.9 + (((i + (j % 2) * 0.35) * r) / w) * 0.205, 0.5 + ((j * r) / (w * 0.22)) * 0.205);
          p.circle(a.x, a.y, w * 0.006, 0, "#e3e3e3");
        }
  }
}

function drawSupport(p: DiagramPainter, f: ApparatusFrame, sw: number) {
  const {
    unit: u,
    plane: {at, top, face, side},
    radius: r,
  } = f;
  const {width: w, height: h, kind} = u;
  if (kind === "bench" && u.legs) {
    for (const z of [0.92, 0.046])
      for (const x of [0.047, 0.953]) {
        const foot = at(x, 0, z),
          width = Math.min(0.093 * w, u.legs * 0.44);
        const leg = oblique({...foot, y: foot.y + u.legs}, width, u.legs, {
          x: ((u.depth?.x ?? 0) * width) / w,
          y: ((u.depth?.y ?? 0) * width) / w,
        });
        p.path(quad(leg.side), sw, "#aeaeae");
        p.path(quad(leg.face), sw, u.fill ?? "white");
      }
  }
  if (kind === "gate") {
    const depth = u.depth ?? {x: 0, y: 0};
    const post = oblique(at(0.5, 0, 1), w, h, {x: depth.x * 0.25, y: depth.y * 0.25});
    p.path(quad(post.face), sw, "#b2b2b2");
    p.path(quad(post.side), sw, "#888");
    p.path(quad(side, 0, 0.838, 1.25, 1), sw, "#ccc");
    p.path(quad(top, 0, 0, 1, 1.25), sw, "#eee");
    p.path(quad(face), sw, u.fill ?? "#bbb");
    return;
  }
  const cart = kind === "cart";
  const rail = kind === "rail",
    bench = kind === "bench";
  const bottom = cart ? Math.min(0.52, (r * 0.97) / h) : 0;
  const fill = u.fill ?? (bench ? "white" : rail ? "#d7d7d7" : "#ccc");
  p.path(quad(side, 0, bottom, 1, 1), sw, "#b3b3b3");
  if (u.openEnd) {
    const a = top(0, 0),
      b = top(0, 1);
    p.path(polyline({x: a.x, y: b.y}, top(1, 1), top(1, 0), a), sw, fill);
    p.path(polyline(at(0, 0), at(1, 0), at(1, 1), at(0, 1)), sw, "#d4d4d4");
  } else {
    p.path(quad(top), sw, bench ? "white" : "#e4e4e4");
    p.path(quad(face, 0, bottom, 1, 1), sw, fill);
  }
  if (rail) {
    for (const z of [0.195, 0.727]) p.path(polyline(top(0, z), top(1, z)), sw * 1.41, undefined, "#555");
  }
  if (cart) {
    if (u.stops)
      for (const x of [0, 0.925]) {
        const lip = oblique(at(x + 0.0375, bottom), w * 0.075, h * (1 - bottom + 0.405), u.depth);
        p.path(quad(lip.side), sw, "#aaa");
        p.path(quad(lip.top), sw, "#eee");
        p.path(quad(lip.face), sw, fill);
      }
    for (const x of [0.274, 0.726]) {
      const center = at(x, r / h);
      for (const [rr, s] of [
        [r, "#aaa"],
        [r * 0.822, "#555"],
        [r * 0.528, "#eee"],
      ] as const)
        p.circle(center.x, center.y, rr, sw * 0.78, s);
    }
  }
}

export function apparatusScene(m: ApparatusSceneMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 0.98);
  const {units, guides, angles, cables, fs} = apparatusLayout(m);
  function draw(f: ApparatusFrame) {
    const sw = f.unit.strokeWidth ?? p.strokeWidth;
    if (f.rig) return drawRig(p, f, f.rig, sw);
    switch (f.unit.kind) {
      case "sensor":
      case "speaker":
        drawSpeaker(p, f, sw);
        break;
      case "laptop":
        drawComputer(p, f, sw);
        break;
      case "meter":
      case "microphone":
        drawReceiver(p, f, sw);
        break;
      default:
        drawSupport(p, f, sw);
    }
  }
  for (const f of units) if (f.unit.coil?.vertical) drawCoilRim(p, f);
  for (const f of units) if (!f.unit.foreground) draw(f);
  for (const f of units) if (f.suspension) drawSuspension(p, f, fs);
  for (const {cable: c, d} of cables) p.path(d, c.strokeWidth ?? p.strokeWidth, undefined, "black", "round", c.dash);
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const {item, p: v, a, b} of angles) diagramAngle(p, item, v, a, b, fs);
  for (const f of units) if (f.unit.foreground) draw(f);
  for (const {
    unit: u,
    pins: {target, base},
  } of units) {
    offsetLabel(p, u.label, target, fs, 0, apparatusLabelY(u, fs));
    offsetLabel(p, u.caption, base, fs, 0, fs * 0.81);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
