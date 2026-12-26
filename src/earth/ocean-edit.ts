import { t } from "../i18n/index.js";
import {changeTangent, splitSegment, type CurveKnot} from "../graphics/cubic.js";
import {oceanLayout, oceanSurface} from "./ocean-geometry.js";
import type {OceanAnchor, OceanWaveMark} from "./ocean-types.js";
import {nextId, scienceSheet} from "../science-edit.js";
import type {Path} from "../workspace/figure-path.js";
import {delta} from "../graphics/geometry-clip.js";
import {between} from "../graphics/diagram-vector.js";
import type {Sheet} from "../workspace/sheet.js";

export function oceanPart(m: OceanWaveMark, key: string) {
  if (key === "surface" || key === "depth" || (key === "travel" && m.travel) || (key === "bottom" && m.bottom))
    return {kind: key, i: 0} as const;
  for (const kind of ["particles", "stations"] as const) {
    if (!key.startsWith(kind + ":")) continue;
    const i = m[kind]?.findIndex((s) => s.id === key.slice(kind.length + 1)) ?? -1;
    if (i >= 0) return {kind, i} as const;
  }
  const match = /^(guides|bottom|profile):(\d+)$/.exec(key);
  if (match) {
    const kind = match[1] as "guides" | "bottom" | "profile",
      i = Number(match[2]);
    if (m[kind]?.[i]) return {kind, i} as const;
  }
}

export function removeOceanPart(m: OceanWaveMark, key: string) {
  const part = oceanPart(m, key);
  if (!part) return m;
  const next = structuredClone(m),
    {kind, i} = part;
  if (kind === "travel" || key === "bottom") delete next[kind as "bottom" | "travel"];
  else if (kind === "particles" || kind === "stations") {
    const item = next[kind]!.splice(i, 1)[0],
      pos = oceanLayout(m).anchor(item.id);
    for (const guide of next.guides ?? []) {
      if (guide.from === item.id) guide.from = pos;
      if (guide.to === item.id) guide.to = pos;
    }
  } else if (kind === "guides") next.guides!.splice(i, 1);
  else if (kind === "bottom" || kind === "profile") {
    if (next[kind]!.length < 3 || i === 0 || i === next[kind]!.length - 1) return m;
    next[kind]!.splice(i, 1);
  } else return m;
  return next;
}

export function addOceanPart(
  m: OceanWaveMark,
  kind: "particles" | "stations" | "tree" | "guides" | "bottom" | "travel",
) {
  const {width: w, depth: d, wavelength: L, amplitude: a, fontSize: fs = 23} = m;
  const next = structuredClone(m);
  const id = nextId(
    [...(m.stations ?? []), ...(m.particles ?? [])],
    kind === "particles" ? "P" : kind === "tree" ? "T" : "A",
  );
  let key: string = kind;
  if (kind === "particles") {
    const n = m.particles?.length ?? 0;
    const phase = Math.round((w * 0.5 - m.crest) / L) + [0, 0.25, -0.25, 0.5, -0.5][n % 5];
    (next.particles ??= []).push({id, phase, rx: a * 1.45, label: {text: id}});
    key = kind + ":" + id;
  } else if (kind === "stations" || kind === "tree") {
    const at = kind === "tree" ? w * 0.91 : w * 0.5;
    (next.stations ??= []).push(
      kind === "tree"
        ? {id, at, on: "bed", dot: 0, tree: {height: 2 * fs}}
        : {id, at, label: {text: id}, depth: {label: {text: "*h*", dx: -fs * 0.7}}},
    );
    key = "stations:" + id;
  } else if (kind === "bottom") {
    next.bottom = [
      {x: 0, y: d * 0.8, out: {x: w * 0.45, y: 0}},
      {x: w, y: d * 0.25, in: {x: -w * 0.4, y: 0}},
    ];
  } else if (kind === "guides") {
    key = "guides:" + (m.guides?.length ?? 0);
    const from: OceanAnchor = {on: "crest", at: w * 0.07},
      to: OceanAnchor = {on: "trough", at: w * 0.07};
    (next.guides ??= []).push({kind: "double", from, to, label: "*H*", dx: -fs});
  } else next.travel = {x: w * 0.32, y: -a - fs * 2, length: w * 0.36, label: {text: "파의 진행 방향"}};
  return {key, next};
}

export function editOceanCurve(
  m: OceanWaveMark,
  field: "bottom" | "profile",
  i: number,
  action: "split" | "smooth" | "straight",
) {
  const knots = structuredClone(m[field]!);
  if (action === "split") return {...m, [field]: splitSegment(knots, i)};
  const k = knots[i];
  if (action === "straight") {
    delete k.in;
    delete k.out;
    delete k.smooth;
  } else {
    const a = knots[i - 1],
      b = knots[i + 1];
    if (a && !k.in) k.in = delta(between(k, a, 1 / 3), k);
    if (b && !k.out) k.out = delta(between(k, b, 1 / 3), k);
    if (k.in && k.out) knots[i] = changeTangent({...k, smooth: true}, "out", k.out);
  }
  return {...m, [field]: knots};
}

export function setOceanProfile(m: OceanWaveMark, custom: boolean) {
  if (!custom) {
    const next = {...m};
    delete next.profile;
    return next;
  }
  return {...m, profile: oceanSurface(m).knots};
}
export function particleSheet(m: OceanWaveMark, base: Path): Sheet {
  return scienceSheet(
    m.particles ?? [],
    [...base, "particles"],
    [
      {key: "id", name: t("물 입자"), locked: true},
      {key: "phase", name: t("위상"), numeric: true},
      {key: "rx", name: t("가로 반지름"), numeric: true},
      {key: "ry", name: t("세로 반지름"), numeric: true, optional: true},
      {key: "depth", name: t("아래로"), numeric: true, optional: true},
    ],
    (particles) => {
      if (particles.some((p) => p.rx <= 0 || (p.ry ?? 1) <= 0)) throw Error(t('궤도 반지름은 양수로 입력하세요.'));
      oceanLayout({...m, particles});
    },
  );
}
export function oceanCurveSheet(knots: CurveKnot[], path: Path) {
  return scienceSheet(
    knots,
    path,
    [
      {key: "x", name: t("가로"), numeric: true},
      {key: "y", name: t("깊이"), numeric: true},
    ],
    (rows) => {
      if (rows.some((k, i) => i > 0 && k.x <= rows[i - 1].x))
        throw new RangeError(t('단면의 가로 위치를 왼쪽부터 순서대로 입력하세요.'));
    },
  );
}

/** Resize the section together with its sounding stations and the seabed's tangent handles. */
export function resizeOcean(m: OceanWaveMark, width: number, depth: number) {
  const sx = width / m.width,
    sy = depth / m.depth;
  const scale = (p: {x: number; y: number}, yScale: number) => ({x: p.x * sx, y: p.y * yScale});
  const knots = (a: CurveKnot[], v: number) =>
    a.map((p) => ({...p, ...scale(p, v), ...(p.in && {in: scale(p.in, v)}), ...(p.out && {out: scale(p.out, v)})}));
  const anchor = (q: OceanAnchor): OceanAnchor =>
    typeof q === "string" ? q : "at" in q ? {...q, at: q.at * sx} : scale(q, q.y > 0 ? sy : 1);
  return {
    ...m,
    width,
    depth,
    ...(m.bottom && {bottom: knots(m.bottom, sy)}),
    ...(m.profile && {profile: knots(m.profile, 1)}),
    ...(m.stations && {stations: m.stations.map((p) => ({...p, at: p.at * sx}))}),
    ...(m.guides && {guides: m.guides.map((g) => ({...g, from: anchor(g.from), to: anchor(g.to)}))}),
    ...(m.mean?.solidFrom !== undefined && {mean: {...m.mean, solidFrom: m.mean.solidFrom * sx}}),
    ...(m.stop !== undefined && {stop: m.stop * sx}),
  };
}
