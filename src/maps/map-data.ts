import { localeTag, t as tr } from "../i18n/index.js";
import {parseClipboard, clipboardField} from "../workspace/sheet.js";
import {type MapObject, placeName, lookupPlaces, mapPlaces} from "./map-places.js";
import {patchRows, rowsOf, fontOf} from "./map-edit.js";
import {regionFill, type MapClasses, type MapRegion} from "./map-regions.js";

/** A numeric legend is shared across both administrative levels. Freeze all of its fills,
 * including rows at the level that is currently hidden in the editor. */
export function clearMapClasses(m: MapObject): MapObject {
  if (!m.classes) return m;
  const freeze = (rows?: MapRegion[]) =>
    rows?.map((r) => {
      const {value, ...rest} = r;
      return value === undefined ? r : {...rest, fill: regionFill(r, m.classes)};
    });
  const {classes: unused, ...map} = m;
  if (map.type === "koreaMap") return {...map, regions: freeze(map.regions)};
  return {
    ...map,
    countries: freeze(map.countries),
    ...(map.divisions && {divisions: {...map.divisions, regions: freeze(map.divisions.regions)}}),
  };
}
export function defaultLegend(m: MapObject) {
  const s = Math.round(Math.min(fontOf(m) * 0.67, m.width / 23, m.height / 16) * 10) / 10;
  return {x: Math.max(1, s * 0.6), y: Math.max(1, s * 0.6), fontSize: Math.max(0.1, s)};
}
export function mapBreaks(data: number[], count: number, method: "quantile" | "equal" = "equal") {
  const values = [...new Set(data)].sort((a, b) => a - b);
  if (values.length < 2) return [values[0] ?? 0];
  const low = values[0],
    high = values.at(-1)!;
  const n = Math.max(2, Math.min(count, values.length));
  const breaks: number[] = [];
  for (let i = 1; i < n; i++) {
    const value = method === "quantile" ? values[Math.floor((values.length * i) / n)] : low + ((high - low) * i) / n;
    // Keep exact observation values in quantile mode. Bins are left-closed.
    const v = method === "equal" ? Number(value.toPrecision(5)) : value;
    const last = breaks.at(-1) ?? low;
    if (v > last && v <= high) breaks.push(v);
    else if (value > last && value <= high) breaks.push(value);
  }
  return breaks.length ? breaks : [high];
}
export function grayClasses(breaks: number[], legend?: MapClasses["legend"]): MapClasses {
  const colors = Array.from(
    {length: breaks.length + 1},
    (_, i) =>
      "#" +
      Math.round(241 - (i * 167) / breaks.length)
        .toString(16)
        .repeat(3),
  );
  return {
    breaks,
    colors,
    ...(legend && {legend: {...legend, labels: legend.labels?.length === colors.length ? legend.labels : undefined}}),
  };
}
export function readMapData(m: MapObject, raw: string) {
  const matrix = parseClipboard(raw.replace(/^\ufeff/, ""), raw.includes("\t") ? "\t" : ",");
  const places = mapPlaces(m);
  const errors: string[] = [];
  const entries = new Map<string, {value?: number; label?: string}>();
  const first = matrix[0]?.map((x) => x.trim().toLocaleLowerCase()) ?? [];
  const header =
    /^(지역|시군구|시군|시도|국가|주|주명|주·도|도도부현|성|state|province|지명|지역명|국가명|코드|id|name|country|지역 코드|지역코드)$/.test(
      first[0],
    );
  const labelFirst = header && /^(라벨|기호|이름|label)$/.test(first[1]);
  const multi = m.type === "worldMap" && m.divisions?.country === "world";
  const limit = multi ? 5000 : 1000;
  if (matrix.length > limit + (header ? 1 : 0))
    return {errors: [tr("한 번에 {0}행까지 붙여 넣을 수 있습니다.", limit.toLocaleString(localeTag()))], entries, map: m};
  const lookup = lookupPlaces(places);
  matrix.forEach((line, i) => {
    const cells = line.map((x) => x.trim());
    if ((header && !i) || cells.every((x) => !x)) return;
    const [name, x = "", y = ""] = cells;
    const prefix = tr("{0}행 · {1} · ", i + 1, name || tr("지명 없음"));
    if (cells.length > 3 || (!x && !y)) {
      errors.push(prefix + tr("지명과 값 또는 기호를 입력하세요."));
      return;
    }
    const found = lookup(
      m.type === "worldMap" && !m.divisions && /^\d{1,2}$/.test(name) ? name.padStart(3, "0") : name,
    );
    if (found.length !== 1) {
      errors.push(
        prefix +
          (found.length
            ? m.type === "worldMap" && m.divisions
              ? tr("행정구역 코드를 적어 주세요. ") +
                found
                  .slice(0, 3)
                  .map((p) => placeName(p) + "(" + p.id + ")")
                  .join(", ")
              : tr("시도를 함께 적어 주세요. ") + found.slice(0, 3).map(placeName).join(", ")
            : tr("현재 범위와 단위를 확인하세요.")),
      );
      return;
    }
    const id = found[0].id;
    if (entries.has(id)) {
      errors.push(prefix + tr("이미 입력한 지역입니다."));
      return;
    }
    const value = (labelFirst ? y : x)
      .replace(/^(?=[+-]?\d{1,3}(,\d{3})+(\.\d+)?$).+$/, (s) => s.replaceAll(",", ""))
      .replace(/%$/, "");
    const label = labelFirst ? x : y;
    if (value && (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) || !Number.isFinite(Number(value)))) {
      errors.push(prefix + tr("자료 값은 숫자로 적고, 기호는 별도 열에 적어 주세요."));
      return;
    }
    entries.set(id, {...(value && {value: Number(value)}), ...(label && {label})});
  });
  if (errors.length || !entries.size) return {errors, entries, map: m};
  const values = [...entries.values()].flatMap((e) => (e.value === undefined ? [] : [e.value]));
  let map = patchRows(m, [...entries.keys()], (r) => {
    const entry = entries.get(r.id)!;
    return {
      ...r,
      ...entry,
      ...(entry.value !== undefined && {fill: undefined, ...(r.category && {category: undefined})}),
    };
  });
  if (values.length && !m.classes)
    map = {...map, classes: grayClasses(mapBreaks(values, 4, "quantile"), defaultLegend(m))};
  return {map, entries, errors};
}
export function mapDataText(m: MapObject, ids?: string[]) {
  const names = mapPlaces(m);
  const lookup = lookupPlaces(names);
  const places = new Map(names.map((p) => [p.id, lookup(placeName(p)).length === 1 ? placeName(p) : p.id]));
  const rows = new Map(rowsOf(m).map((r) => [r.id, r]));
  return [
    ["지역", "값", "기호"],
    ...(ids ?? [...rows.keys()])
      .filter((id) => places.has(id))
      .map((id) => [places.get(id), rows.get(id)?.value, rows.get(id)?.label]),
  ]
    .map((line) => line.map(clipboardField).join("\t"))
    .join("\n");
}
