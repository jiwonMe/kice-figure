import type {ApparatusUnit} from "./apparatus-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {ellipse, polygon, quad, xy, oblique} from "../graphics/projected.js";
import {between, directionOf, offsetPoint} from "../graphics/diagram-vector.js";
import {rodFrame, sphereFrame} from "./electrostatic.js";
import {coilPath} from "../physics/mechanics/motion-body.js";

export function suspensionFrame(u: ApparatusUnit, top: Point) {
  const h = u.hang;
  if (!h || !u.support || h.kind === "none") return;
  const a = {x: top.x - u.x, y: top.y - u.y},
    b = {x: top.x + (h.offset ?? 0), y: top.y},
    mid = between(a, b),
    angle = directionOf(a, b);
  const radius = h.radius ?? u.width * 0.178,
    coils = h.coils ?? 6,
    length = Math.hypot(b.x - a.x, b.y - a.y);
  const lead = h.corners === "both" ? 0.284 : h.corners ? 0.202 : 0.216;
  const d =
    h.kind === "spring"
      ? coilPath(a, b, -radius, coils, lead, (1 - 2 * lead) / (1 + 0.9 / coils))
      : "M" + xy(a) + "L" + xy(b);
  return {a, b, mid, d, angle, radius, coils, length, across: offsetPoint(mid, angle + 90, radius)};
}

export function rigGeometry(u: ApparatusUnit, base: Point) {
  const {width: w, height: h, kind} = u,
    {x, y} = base;
  const plane = oblique(base, w, h, u.depth, u.skew, u.backWidth);
  const center = {x, y: y - h / 2},
    top = {x, y: y - h};
  const box = {center, seat: top, hook: base, readout: center, leftRope: base, rightRope: base, outline: plane.outline};
  const r = w / 2;
  switch (kind) {
    case "chargingRod":
      return {...box, kind, ...rodFrame(u, base)} as const;
    case "metalSphere":
      return {...box, kind, ...sphereFrame(u, base)} as const;
    case "load": {
      const a = Math.min(w / 2, h / 2, u.corner ?? 0);
      if (!a || u.depth) return {...box, kind, seat: plane.top(0.5, 0.5)} as const;
      const outline =
        "M" +
        [x - r + a, top.y] +
        "h" +
        (w - 2 * a) +
        "a" +
        [a, a, 0, 0, 1, a, a] +
        "v" +
        (h - 2 * a) +
        "a" +
        [a, a, 0, 0, 1, -a, a] +
        "h" +
        (2 * a - w) +
        "a" +
        [a, a, 0, 0, 1, -a, -a] +
        "v" +
        (2 * a - h) +
        "a" +
        [a, a, 0, 0, 1, a, -a] +
        "Z";
      return {...box, kind, outline} as const;
    }
    case "ceiling":
    case "floor": {
      const surface = kind === "ceiling" ? base : top;
      return {...box, kind, center: surface, seat: surface, hook: surface} as const;
    }
    case "pulley": {
      const center = {x, y: y - r};
      const leftRope = {x: x - r, y: center.y},
        rightRope = {x: x + r, y: center.y};
      const outline =
        ellipse(center, r, r) + "M" + [x - r * 0.33, top.y] + "h" + r * 0.66 + "V" + center.y + "h" + -r * 0.66 + "Z";
      return {...box, kind, center, leftRope, rightRope, outline, r, top} as const;
    }
    case "stand": {
      const {reach = w * 0.647, altitude = h * 0.913, foot = w * 0.303, round = false} = u.stand ?? {};
      const rod = Math.min(h * 0.034, w * 0.064),
        bar = Math.min(h * 0.023, w * 0.049);
      const end = x + (u.stand?.overhang ?? w * 0.102),
        start = end - w,
        rail = y - altitude;
      const hook = {x: x - reach, y: rail + bar / 2};
      const outline =
        "M" +
        [x - rod * 0.5, y] +
        "v" +
        -h +
        "h" +
        rod +
        "v" +
        h +
        "Z" +
        "M" +
        [start, rail - bar / 2] +
        "h" +
        w +
        "v" +
        bar +
        "h" +
        -w +
        "Z" +
        (round
          ? ellipse({x, y: y - foot * 0.186}, foot * 0.5, foot * 0.186)
          : "M" + [x - foot / 2, y] + "h" + foot + "v" + -rod * 0.8 + "h" + -foot + "Z");
      return {
        ...box,
        kind,
        rod,
        bar,
        round,
        foot,
        reach,
        altitude,
        start,
        end,
        rail,
        hook,
        seat: hook,
        outline,
      } as const;
    }
    case "springScale": {
      const {extension = w * 0.6, ticks = 20, max, fontSize = w * 0.387} = u.gauge ?? {};
      const edge = y + extension,
        cap = w * 0.135;
      const hook = {x, y: edge + w * 0.607},
        outline =
          quad(plane.face, -0.05, 0, 1.05, 1) +
          "M" +
          [x - w * 0.37, y] +
          "h" +
          w * 0.74 +
          "V" +
          (edge + cap) +
          "H" +
          (x - w * 0.37) +
          "Z";
      return {...box, kind, hook, extension, ticks, max, fontSize, edge, cap, outline} as const;
    }
    case "scale": {
      const {
        style = "digital",
        buttons = 1,
        plate = 0.746,
        screen = buttons ? 0.57 : 0.773,
        columnX = w * 0.441,
        columnHeight = w * 0.55,
      } = u.scale ?? {};
      const pan = style === "pan",
        column = style === "column";
      const foot = h * (pan ? 0.03 : column ? 0.54 : 0.113),
        ledge = column ? h * 0.46 : pan ? h * 0.42 : Math.min(h * 0.65, u.scale?.plateHeight ?? h * 0.096);
      const bodyTop = y - h + ledge,
        bodyBottom = y - foot,
        bodyHeight = bodyBottom - bodyTop;
      const seat = pan ? {x, y: y - h * 0.838} : top;
      const readout = column
        ? {x: x + columnX, y: y - columnHeight}
        : pan
          ? {x: x - w * 0.178, y: y - h * 0.302}
          : {
              x: x - (buttons ? (u.scale?.stacked ? 0.102 : buttons === 1 ? 0.092 : 0.162) * w : 0),
              y: (bodyTop + bodyBottom) * 0.5,
            };
      const displayWidth = w * screen,
        displayHeight = pan ? h * 0.209 : column ? w * 0.168 : bodyHeight * 0.68;
      let outline = quad(plane.face, 0, 0, 1, 1);
      if (column)
        outline +=
          "M" +
          [readout.x - displayWidth * 0.575, readout.y - displayHeight * 0.665] +
          "h" +
          displayWidth * 1.15 +
          "v" +
          displayHeight * 1.33 +
          "h" +
          -displayWidth * 1.15 +
          "Z";
      return {
        ...box,
        kind,
        style,
        readout,
        displayWidth,
        displayHeight,
        plate,
        screen,
        seat,
        buttons,
        columnX,
        columnHeight,
        ledge,
        bodyTop,
        bodyBottom,
        bodyHeight,
        foot,
        outline,
      } as const;
    }
    case "solenoid": {
      const {turns = 5, vertical} = u.coil ?? {};
      const lead = vertical ? h * 0.07 : h * 1.15;
      const {startLead = lead, endLead = lead} = u.coil ?? {};
      const depth = Math.min(u.coil?.depth ?? Math.min(w * 0.126, h * 0.14), w * 0.465, vertical ? h * 0.35 : Infinity);
      const pitch = (w - 2 * depth) / (turns - 0.5),
        cy = center.y;
      const left = x - r,
        right = x + r;
      const rim = vertical ? {x, y: top.y, rx: r, ry: depth} : undefined;
      const a = vertical ? {x: x - w * 0.34, y: y + startLead} : {x: left, y: cy + startLead};
      const b = vertical ? {x: x + w * 0.34, y: y + endLead} : {x: right, y: cy + endLead};
      // Each quarter-turn is an affine projection of a helix. Composite the back halves first.
      const point = (i: number, tangent = 0) => {
        const theta = (i * Math.PI) / 2,
          k = 0.55228474983;
        const s = Math.sin(theta),
          c = Math.cos(theta);
        return {
          x: left + (pitch * i) / 4 + depth * (1 - c) + tangent * (pitch / 12 + depth * k * s),
          y: cy - 0.5 * h * (s + tangent * k * c),
        };
      };
      const arcs = Array.from({length: vertical ? 0 : turns * 4 - 2}, (_, i) => ({
        front: (i + 1) % 4 < 2 !== !!u.coil?.reverse,
        d: "M" + xy(point(i)) + "C" + [point(i, 1), point(i + 1, -1), point(i + 1)].map(xy).join(" "),
      }));
      return {...box, kind, a, b, depth, turns, pitch, startLead, endLead, left, right, arcs, point, rim} as const;
    }
    case "magnet":
    case "cylinder": {
      const magnet = kind === "magnet",
        cyl = !!u.cylinder || !magnet;
      const horizontal = !!(u.cylinder?.horizontal ?? u.magnet?.horizontal);
      const width = horizontal ? h : w,
        length = horizontal ? w : h;
      const arc = cyl ? (u.cylinder?.arc ?? width * 0.128) : 0;
      const at = (t: number, b = 0) =>
        horizontal ? {x: x + w * (t - 0.5), y: center.y + b * width * 0.5} : {x: x + b * width * 0.5, y: top.y + h * t};
      const edge = (t: number, back = false) =>
        "A" +
        [horizontal ? arc : width / 2, horizontal ? width / 2 : arc, 0, 0, +(!horizontal !== back)] +
        "," +
        xy(at(t, 1));
      const body = (a: number, b: number, first = false) => {
        if (!cyl) return polygon(at(a, -1), at(a, 1), at(b, 1), at(b, -1));
        const reverse =
          "A" + [horizontal ? arc : width / 2, horizontal ? width / 2 : arc, 0, 0, +!horizontal] + "," + xy(at(b, -1));
        return "M" + xy(at(a, -1)) + edge(a, !first) + "L" + xy(at(b, 1)) + reverse + "Z";
      };
      const cap = (t: number) => ellipse(at(t), horizontal ? arc : width / 2, horizontal ? width / 2 : arc);
      const split = u.magnet?.split ?? 0.5;
      const first = u.magnet?.first ?? "N";
      const fontSize = u.magnet?.fontSize ?? Math.min(width * 0.79, length * 0.432);
      return {
        ...box,
        kind,
        horizontal,
        magnet,
        cyl,
        arc,
        length,
        width,
        at,
        cap,
        body,
        edge,
        first,
        split,
        fontSize,
        outline: body(0, 1, true),
      } as const;
    }
  }
}
export type RigFrame = NonNullable<ReturnType<typeof rigGeometry>>;
export function apparatusLabelY(u: ApparatusUnit, fs: number) {
  return u.kind === "load" || u.kind === "metalSphere"
    ? 0
    : u.kind === "chargingRod"
      ? -u.height / 2 - fs
      : -u.height * 0.5 - fs;
}
