import { t } from "../i18n/index.js";
import type {FiberFeature, FiberAnchor, NerveDiagramMark, NerveFiber} from "./nerve-types.js";
import {nerveLayout} from "./nerve-geometry.js";
import {nextId, scienceSheet} from "../science-edit.js";
import type {Path} from "../workspace/figure-path.js";

const fine = (v: number) => +v.toFixed(5);

export function nervePart(m: NerveDiagramMark, key: string) {
  if (key === "diagram" || (key === "ruler" && m.ruler)) return {kind: key, i: 0, j: 0} as const;
  for (const kind of ["fibers", "sites"] as const) {
    const i = m[kind].findIndex((q) => key === kind + ":" + q.id);
    if (i !== -1) return {kind, i, j: 0} as const;
  }
  const matched = /^features:(\d+):(\d+)$/.exec(key);
  if (matched) {
    const i = Number(matched[1]),
      j = Number(matched[2]);
    if (m.fibers[i]?.features?.[j]) return {kind: "features", i, j} as const;
  }
  if (key.startsWith("distances:")) {
    const i = Number(key.slice(10));
    if (m.distances?.[i]) return {kind: "distances", i, j: 0} as const;
  }
}
export function removeNervePart(m: NerveDiagramMark, key: string): NerveDiagramMark {
  const part = nervePart(m, key);
  if (!part || part.kind === "diagram") return m;
  const {i, j} = part,
    next = structuredClone(m);
  switch (part.kind) {
    case "ruler":
      delete next.ruler;
      break;
    case "distances":
      next.distances!.splice(i, 1);
      break;
    case "features":
      next.fibers[i].features!.splice(j, 1);
      break;
    case "fibers": {
      if (next.fibers.length === 1) return m;
      const [removed] = next.fibers.splice(i, 1);
      for (const site of next.sites) {
        if (site.from === removed.id) delete site.from;
        if (site.to === removed.id) delete site.to;
      }
      if (next.distances) next.distances = next.distances.filter((d) => d.row !== removed.id);
      break;
    }
    case "sites": {
      if (next.sites.length === 1) return m;
      const {value} = nerveLayout(m),
        [removed] = next.sites.splice(i, 1);
      // A deleted site must never move the remaining printed labels.
      for (const row of next.fibers)
        for (const feature of row.features ?? []) {
          const a = feature.at;
          if (a === removed.id || (typeof a === "object" && (a.from === removed.id || a.to === removed.id)))
            feature.at = fine(value(a));
        }
      if (next.distances) next.distances = next.distances.filter((d) => d.from !== removed.id && d.to !== removed.id);
      break;
    }
  }
  return next;
}
export function addFiber(m: NerveDiagramMark) {
  const {bottom, fs} = nerveLayout(m);
  const source = m.fibers.at(-1)!,
    id = nextId(m.fibers, "F");
  const row: NerveFiber = {
    id,
    y: bottom + 2.1 * fs,
    start: source.start,
    end: source.end,
    label: {text: id},
    plain: source.plain,
  };
  const next = {...m, fibers: [...m.fibers, row]};
  if (m.ruler && row.y > m.ruler.y - fs * 2) next.ruler = {...m.ruler, y: m.ruler.y + 2.1 * fs};
  return {next, key: "fibers:" + id};
}
export function addSite(m: NerveDiagramMark) {
  const {fs, unit} = nerveLayout(m),
    id = nextId(m.sites, "d");
  const ats = m.sites.map((q) => q.at).sort((a, b) => a - b);
  let at = ats.at(-1)! + 1,
    span = 0;
  for (let i = 1; i < ats.length; i++) {
    const d = ats[i] - ats[i - 1];
    if (d > span && d * unit >= fs * 2) {
      at = ats[i - 1] + d * 0.5;
      span = d;
    }
  }
  const site = {id, at: fine(at), label: {text: "*d*_" + id.slice(1)}, value: {text: "auto"}};
  return {next: {...m, sites: [...m.sites, site]}, key: "sites:" + id};
}
export function addFiberFeature(m: NerveDiagramMark, i: number, kind: FiberFeature["kind"]) {
  const next = structuredClone(m),
    f = next.fibers[i],
    items = (f.features ??= []),
    fs = m.fontSize ?? 25;
  const {value} = nerveLayout(m),
    sites = m.sites.filter((q) => q.at >= f.start && q.at <= f.end).sort((a, b) => a.at - b.at);
  const candidates: FiberAnchor[] =
    kind === "stimulus" ? sites.map((q) => q.id) : sites.slice(1).map((q, i) => ({from: sites[i].id, to: q.id}));
  const at =
    candidates.find((q) => items.every((v) => Math.abs(value(q) - value(v.at)) * m.unit > fs)) ??
    (f.start + f.end) * 0.5;
  switch (kind) {
    case "stimulus":
      items.push({kind, at, label: {text: "자극", fontSize: fs * 0.84}});
      break;
    case "box":
      items.push({
        kind,
        at,
        width: fs * 1.57,
        height: fs * 1.42,
        corner: fs * 0.28,
        label: {text: "ㄱ", circle: fs * 0.47, fontSize: fs * 0.72},
      });
      break;
    case "relay":
      items.push({kind, at});
      break;
    case "break":
      items.push({kind, at, onRuler: true});
      break;
  }
  return {next, key: "features:" + i + ":" + (items.length - 1)};
}

/** Keep a relative anchor while dragging inside its interval. A drag out of
 * the interval detaches it. Nearby sites and interval midpoints can reattach. */
export function placeFeature(m: NerveDiagramMark, a: FiberAnchor, at: number, snap = true): FiberAnchor {
  const {value, unit, fs} = nerveLayout(m);
  if (snap) {
    const candidates: FiberAnchor[] = [];
    const sites = [...m.sites].sort((a, b) => a.at - b.at);
    for (const [i, q] of sites.entries()) {
      candidates.push(q.id);
      if (i) candidates.push({from: sites[i - 1].id, to: q.id});
    }
    const nearest = candidates.sort((a, b) => Math.abs(at - value(a)) - Math.abs(at - value(b)))[0];
    if (Math.abs(at - value(nearest)) * unit < Math.min(6, fs * 0.19)) return nearest;
  }
  if (typeof a === "object") {
    const from = value(a.from),
      to = value(a.to),
      f = (at - from) / (to - from);
    if (f >= 0 && f <= 1) return {...a, fraction: fine(f)};
  }
  return fine(at);
}

export function nerveSheets(m: NerveDiagramMark, base: Path) {
  const sites = scienceSheet(
    m.sites,
    [...base, "sites"],
    [
      {key: "id", name: t("기준점"), locked: true},
      {key: "at", name: t("거리"), numeric: true},
      {key: "above", name: t("위 여백"), numeric: true, optional: true},
      {key: "below", name: t("아래 여백"), numeric: true, optional: true},
    ],
    (rows) => {
      if (rows.some((r) => (r.above ?? 0) < 0 || (r.below ?? 0) < 0)) throw Error(t('여백은 0 이상으로 입력하세요.'));
    },
  );
  const rows = scienceSheet(
    m.fibers,
    [...base, "fibers"],
    [
      {key: "id", name: t("섬유"), locked: true},
      {key: "y", name: t("높이"), numeric: true},
      {key: "start", name: t("시작"), numeric: true},
      {key: "end", name: t("끝"), numeric: true},
    ],
    (fibers) => {
      if (fibers.some((f) => f.start >= f.end)) throw Error(t('끝은 시작보다 오른쪽이어야 합니다.'));
    },
  );
  return {sites, rows};
}
export function makeNerveDiagram(x: number, y: number, k = 1): NerveDiagramMark {
  const fibers: NerveFiber[] = ["A", "B", "C"].map((id, i) => ({
    id,
    y: (i - 1) * 50 * k,
    start: -0.68,
    end: 4.94,
    label: {text: id},
  }));
  fibers[0].features = [{kind: "relay", at: {from: "d3", to: "d4"}}];
  fibers[1].features = [
    {
      kind: "box",
      at: {from: "d2", to: "d3"},
      width: 39 * k,
      height: 35 * k,
      corner: 8 * k,
      label: {text: "ㄱ", circle: 12 * k, fontSize: 19 * k},
    },
  ];
  fibers[2].features = [{kind: "stimulus", at: "d4", label: {text: "자극", fontSize: 18 * k}}];
  return {
    type: "nerveDiagram",
    x: x - 100 * k,
    y: y - 26 * k,
    unit: 55 * k,
    scale: 0.87 * k,
    strokeWidth: 2.13 * k,
    fontSize: 21 * k,
    fibers,
    sites: Array.from({length: 5}, (_, i) => ({
      id: "d" + (i + 1),
      at: i,
      label: {text: "*d*_" + (i + 1)},
      value: {text: "auto"},
    })),
    ruler: {y: 105 * k, label: {text: "(cm)"}},
  };
}
