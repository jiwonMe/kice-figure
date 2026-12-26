import { t } from "../i18n/index.js";
import type {FigureGroupMark, FigureMark, FigureTextMark} from "../types.js";
import type {ExamPaperMark} from "../diagrams/exam-paper-types.js";
import {formatSequence, frameCountries, rowsOf} from "./map-edit.js";
import type {MapBox} from "./map-labels.js";
import type {MapObject} from "./map-places.js";
import {resolveCategory} from "./categories/model.js";
import {regionFill, type MapRegion} from "./map-regions.js";
import {koreaLayout, type KoreaMapMark} from "./korea-map.js";
import {divisionParent} from "./division-index.js";
import {cameraKey, frameChoice, type ChoiceCamera} from "./choice-camera.js";
import type {WorldMapMark} from "./world-map.js";

/** Panels are ordinary maps, so individual frames can be edited or ungrouped afterwards. */
export interface ChoiceOptions {
  columns: number;
  sequence: "letter" | "jamo" | "latin" | "korean" | "circle";
  context: boolean;
  title: string;
  zoom: number;
  uniform: boolean;
  regional?: boolean;
  coordinates?: "ticks" | "line";
  cameras?: Record<string, ChoiceCamera>;
}
export function choiceSymbol(sequence: ChoiceOptions["sequence"], i: number) {
  return sequence === "letter" ? "ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ"[i] + "." : formatSequence(sequence, i);
}
export const validPanelCount = (n: number) => n >= 2 && n <= 12;

/** Keep first occurrence order even when a range is selected in reverse.
 * Equal shades may represent one trade bloc spread over several countries. */
export function choiceGroups(m: MapObject, ids: string[]) {
  const rows = new Map(rowsOf(m).map((row) => [row.id, resolveCategory(row, m.categories)]));
  const groups = new Map<string, string[]>();
  for (const id of ids) {
    const r = rows.get(id);
    const style = r && (regionFill(r, m.classes) || r.pattern);
    if (!r || !style) continue;
    const key = r.category ?? JSON.stringify([regionFill(r, m.classes), r.pattern]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(id);
  }
  return [...groups.values()];
}
export function choiceDefaults(count: number): ChoiceOptions {
  return {
    columns: count <= 4 ? count : Math.ceil(count / Math.ceil(count / 4)),
    sequence: "letter",
    context: true,
    title: "〈보 기〉",
    zoom: 1,
    uniform: false,
  };
}
export function choiceTemplate(count: number, template: "list" | "number" | "coordinates"): ChoiceOptions {
  const base = choiceDefaults(count);
  if (template === "list") return base;
  return {
    ...base,
    title: "",
    sequence: "circle",
    uniform: true,
    ...(template === "coordinates" && {coordinates: "ticks" as const, regional: true}),
  };
}
type Tile = {map: MapObject; label: FigureTextMark; symbol: string; x: number; y: number};
const round = (v: number) => Math.round(v * 1e4) / 1e4;
function choiceMap(
  source: MapObject,
  box: MapBox,
  regions: MapRegion[],
  options: ChoiceOptions,
  sw: number,
): MapObject {
  const ids = regions.map((r) => r.id);
  const style = {
    ...box,
    stroke: source.stroke,
    landFill: source.landFill,
    strokeWidth: sw,
    detail: Math.min(0.6, source.detail ?? 0.43),
  };
  if (source.type === "koreaMap") {
    const crop: KoreaMapMark = {
      ...style,
      type: "koreaMap",
      level: source.level,
      province: source.province,
      provinces: source.provinces,
      include: ids,
      frameWidth: sw,
      regions,
      islandMinKm2: source.islandMinKm2,
      provinceLines: source.provinceLines,
    };
    const view = koreaLayout(crop).view;
    return {
      ...crop,
      include: options.context ? undefined : ids,
      view: {...view, km: (view.km * (options.context ? 1.35 : 1.12)) / options.zoom},
    };
  }
  const d = source.divisions;
  // A comparison shows the selected countries' internal boundaries only.
  // The context switch still controls the neighbouring countries independently.
  const parents = d?.country === "world" ? [...new Set(ids.flatMap((id) => divisionParent(id) ?? []))] : [];
  const seed: WorldMapMark = {
    ...style,
    type: "worldMap",
    scale: 1,
    centralMeridian: 0,
    equator: 0,
    projection: "miller",
    frame: true,
    borders: source.borders ?? true,
    borderScope: source.borderScope,
    borderOverrides: source.borderOverrides,
    borderOverridesOnly: source.borderOverridesOnly,
    coastStyle: source.coastStyle,
    frameStyle: source.frameStyle,
    fillOnly: true,
    joins: source.joins,
    borderStyle: source.borderStyle ?? {strokeWidth: round(sw * 0.78), dash: [2, 1.7]},
    waterFill: source.waterFill,
    islandMinArea: source.islandMinArea ?? 0.55,
    ...(d
      ? {divisions: {...d, ...(parents.length && {countries: parents}), regions, isolate: !options.context}}
      : {countries: regions, include: options.context ? undefined : ids}),
  };
  const m = frameCountries(seed, ids);
  const mid = m.height / 2;
  // A location question needs some geography around the answer. Give small
  // countries more context without losing islands to a fixed minimum span.
  const span = m.width / m.scale;
  const margin = options.context && options.regional ? Math.max(0.42, Math.min(0.9, 0.8 * (span / 30) ** 0.44)) : 1;
  const zoom = options.zoom * margin;
  return {...m, scale: m.scale * zoom, equator: mid + (m.equator - mid) * zoom};
}
const val = <const T>(value: T) => ({value});
export function mapChoices(source: MapObject, groups: string[][], box: MapBox, opts: ChoiceOptions) {
  const count = groups.length;
  if (!validPanelCount(count) || groups.some((g) => !g.length)) throw Error(t('비교할 지역을 2~12개로 나누세요.'));
  const cols = Math.max(1, Math.min(count, Math.round(opts.columns)));
  const rows = Math.ceil(count / cols);
  const unit = Math.min(box.width / 620, box.height / (rows * 128 + 40));
  const margin = unit * 14;
  const title = opts.title.trim();
  const width = box.width;
  const header = (title ? 36 : 13) * unit;
  const slot = (width - 2 * margin) / cols;
  const fs = round(Math.min(20 * unit, slot * 0.142));
  const gap = fs * (opts.sequence === "korean" ? 2.24 : 1.55);
  const w = round(slot - gap - fs * 0.38);
  const h = round(Math.min(w * 0.94, (box.height - header - margin - (rows - 1) * margin) / rows));
  const height = round(header + (h + margin) * rows);
  const x = round(box.x),
    y = round(box.y + (box.height - height) / 2);
  const sw = round(Math.max(0.2, Math.min(1.5, unit * 0.81, w * 0.008)));
  const paper: ExamPaperMark | undefined = title
    ? {
        type: "examPaper",
        name: "보기 테두리",
        x: 0,
        y: round(14 * unit),
        width,
        height: round(height - 14 * unit),
        strokeWidth: sw,
        title,
        fontSize: round(Math.min(unit * 21, (width / Math.max(title.length, 1)) * 0.88)),
      }
    : undefined;
  const marks: FigureMark[] = paper ? [paper] : [];
  const tiles: Tile[] = [];
  const rowsById = new Map(rowsOf(source).map((row) => [row.id, resolveCategory(row, source.categories)]));
  for (const [i, ids] of groups.entries()) {
    const symbol = choiceSymbol(opts.sequence, i);
    const top = round(header + Math.floor(i / cols) * (h + margin));
    const left = round(margin + (i % cols) * slot);
    const px = round(left + gap * 0.46),
      py = round(top + fs * 0.47);
    const regions = ids.map((id) => {
      const r = rowsById.get(id);
      return {
        id,
        fill: !opts.uniform && r ? (regionFill(r, source.classes) ?? "#b3b3b3") : "#b3b3b3",
        ...(!opts.uniform && r?.pattern && {pattern: r.pattern}),
      };
    });
    const base = choiceMap(source, {x: round(left + gap), y: top, width: w, height: h}, regions, opts, sw);
    const map = frameChoice(
      base,
      opts.cameras?.[cameraKey(ids)],
      source.type === "worldMap" ? opts.coordinates : undefined,
    );
    map.name = "보기 " + symbol + " 지도";
    const label: FigureTextMark = {
      type: "text",
      name: "보기 " + symbol + " 기호",
      encode: {
        update: {
          text: val(symbol),
          x: val(px),
          y: val(py),
          align: val("center"),
          baseline: val("middle"),
          fontSize: val(fs),
          fill: val("#111111"),
        },
      },
    };
    marks.push(label, map);
    tiles.push({map, label, symbol, x: px, y: py});
  }
  const group: FigureGroupMark = {
    type: "group",
    name: "지역 비교 보기",
    encode: {update: {x: val(x), y: val(y)}},
    marks,
  };
  return {group, tiles, paper, width, height, fs};
}
