import { t as tr } from "../i18n/index.js";
import {withReadout} from "./pin-readout.js";
import {makePinScale, type ScaleMode} from "./pin-scale-edit.js";
import {validatePinScale} from "./pin-scale.js";
import {clipboardField, parseClipboard} from "../workspace/sheet.js";
import {parseCoordinate} from "./coordinate-input.js";
import {frameKoreaPins, framePins} from "./map-edit.js";
import {pinProjector} from "./pin-coordinates.js";
import {arrangeLabels, mapItems, pinIndex} from "./map-labels.js";
import type {MapObject} from "./map-places.js";
import type {MapPin} from "./world-types.js";

const headerNames = {
  row: /^(순번|기존순번|행번호|index)$/,
  label: /^(기호|지점|지명|지점명|관측소|관측소명|지역|라벨|이름|name|label|station|site)$/,
  lon: /^(경도|lon|lng|longitude)$/,
  lat: /^(위도|lat|latitude)$/,
  radius: /^(반지름|점반지름|radius)$/,
  value: /^(값|수치|인구|규모|value|amount|population)$/,
  band: /^(구간|구간번호|band|class)$/,
};
type Column = keyof typeof headerNames;
const headings = Object.keys(headerNames) as Column[];
function column(text: string) {
  const name = text
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/\((?:도|°|deg|px)\)$/, "");
  return headings.find((k) => headerNames[k].test(name));
}
function table(raw: string) {
  return parseClipboard(raw.replace(/^\ufeff/, ""), raw.includes("\t") ? "\t" : ",");
}
export function isPointTable(raw: string) {
  const head = table(raw.split(/\r?\n/, 1)[0])[0]?.map(column) ?? [];
  return head.includes("lat") && head.includes("lon");
}

export function pinDataText(m: MapObject, ids?: string[]) {
  const pins = m.pins ?? [];
  const indices = ids?.length ? ids.map(pinIndex) : pins.map((_, i) => i);
  const data = !!m.pinScale || pins.some((p) => p.value !== undefined || p.band !== undefined);
  return [
    ["순번", "기호", "경도", "위도", "반지름", ...(data ? ["값", "구간"] : [])],
    ...indices
      .filter((i) => pins[i])
      .map((i) => {
        const {label, lon, lat, radius, value, band} = pins[i];
        return [i + 1, label, lon, lat, radius, ...(data ? [value, band] : [])];
      }),
  ]
    .map((row) => row.map(clipboardField).join("\t"))
    .join("\n");
}

type Entry = {i: number; pin: MapPin; added: boolean; outside: boolean; line: number};
export type PinImport = {
  map: MapObject;
  entries: Entry[];
  errors: string[];
  outside: number;
  added: number;
};

/** Only an explicit, one-based 순번 updates a site. Duplicate names are intentional in exam maps. */
export function readPinData(m: MapObject, raw: string, fit = false, mode?: ScaleMode | "readout"): PinImport {
  const result: PinImport = {map: m, entries: [], errors: [], outside: 0, added: 0};
  const {errors, entries} = result;
  const matrix = table(raw);
  const head = matrix[0]?.map(column) ?? [];
  const header = head.includes("lon") || head.includes("lat");
  if (matrix.length > 1000 + (header ? 1 : 0)) {
    errors.push(tr("한 번에 1,000행까지 붙여 넣을 수 있습니다."));
    return result;
  }
  if (header) {
    if (!head.includes("lon") || !head.includes("lat")) errors.push(tr("경도와 위도 열이 모두 필요합니다."));
    if (head.some((c) => !c)) errors.push(tr("머리글에는 순번, 기호, 경도, 위도, 반지름, 값, 구간만 쓸 수 있습니다."));
    if (new Set(head).size !== head.length) errors.push(tr("같은 열을 두 번 넣었습니다."));
    if (errors.length) return result;
  }
  const old = m.pins ?? [];
  const pins = old.slice();
  const replaced = new Set<number>();
  for (const [pos, cells] of matrix.entries()) {
    const line = pos + 1;
    if ((header && !pos) || cells.every((v) => !v.trim())) continue;
    const cols: (Column | undefined)[] = header
      ? head
      : cells.length === 2
        ? ["lon", "lat"]
        : ["label", "lon", "lat", "radius"];
    const cell = (key: Column) => cells[cols.indexOf(key)]?.trim() ?? "";
    const error = (message: string) => errors.push(tr("{0}행 · {1}", line, message));
    if (cells.length > cols.length) {
      error(tr("열 수를 확인하세요. 쉼표가 든 기호는 따옴표로 감쌉니다."));
      continue;
    }
    const row = cell("row");
    const i = row ? Number(row) - 1 : pins.length;
    if (row && (!/^\d+$/.test(row) || !old[i])) {
      error(tr("현재 지도에 없는 순번입니다. 새 지점은 순번을 비워 두세요."));
      continue;
    }
    if (replaced.has(i)) {
      error(tr("같은 순번을 두 번 지정했습니다."));
      continue;
    }
    const lon = parseCoordinate(cell("lon"), "lon");
    const lat = parseCoordinate(cell("lat"), "lat");
    if (lon === undefined || lat === undefined) {
      const flipped =
        lon !== undefined &&
        lat === undefined &&
        parseCoordinate(cell("lat"), "lon") !== undefined &&
        Math.abs(lon) <= 90;
      error(
        flipped
          ? tr("위도가 범위를 벗어났습니다. 경도와 위도 순서를 확인하세요.")
          : lon === undefined
            ? tr("경도는 동서 180° 이내입니다.")
            : tr("위도는 남북 90° 이내입니다."),
      );
      continue;
    }
    const size = cell("radius");
    if (size && (!/^(?:\d+\.?\d*|\.\d+)$/.test(size) || !Number.isFinite(+size) || +size <= 0)) {
      error(tr("반지름은 0보다 큰 숫자로 입력하세요."));
      continue;
    }
    const value = cell("value").replace(/^\d{1,3}(,\d{3})+(\.\d+)?$/, (s) => s.replaceAll(",", ""));
    const band = cell("band");
    if (value && band) {
      error(tr("값과 구간 중 하나만 입력하세요."));
      continue;
    }
    if (value && (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(+value))) {
      error(tr("값은 0 이상의 숫자입니다."));
      continue;
    }
    if (band && !/^[1-9]$/.test(band)) {
      error(tr("구간 번호는 1~9 사이의 정수입니다."));
      continue;
    }
    if ((band || value) && old[i]?.area) {
      error(tr("영역을 점으로 바꾼 뒤 값을 넣으세요."));
      continue;
    }
    const pin: MapPin = {
      ...old[i],
      lon,
      lat,
      label: cols.includes("label") ? cell("label") : (old[i]?.label ?? ""),
      ...(size && {radius: Number(size)}),
    };
    if (cols.includes("value") || cols.includes("band")) {
      delete pin.value;
      delete pin.band;
      if (value) pin.value = Number(value);
      if (band) pin.band = Number(band);
    }
    if (row) replaced.add(i);
    else result.added++;
    entries.push({i, pin, added: !row, outside: false, line});
    pins[i] = pin;
  }
  if (errors.length || !entries.length) return result;
  const next: MapObject = {...m, pins};
  if (head.includes("value") || head.includes("band")) {
    const order = pins.some((p) => p.band !== undefined);
    try {
      const boxes = mode === "readout" || (!mode && !m.pinScale && entries.some((q) => q.pin.readout));
      if (!order && boxes) {
        delete next.pinScale;
        for (const {pin} of entries) if (pin.value !== undefined) pin.readout = withReadout(pin);
      } else if (order || pins.some((p) => p.value !== undefined))
        next.pinScale = makePinScale(
          next,
          order ? "bands" : mode === "readout" ? "area" : (mode ?? m.pinScale?.mode ?? "area"),
        );
      validatePinScale(next);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : tr("지점 기호 설정을 확인하세요."));
      return result;
    }
  }
  const indices = entries.map((e) => e.i);
  const map = fit ? (next.type === "koreaMap" ? frameKoreaPins(next, indices) : framePins(next, indices)) : next;
  const project = pinProjector(map);
  for (const e of entries) {
    const [x, y] = project([e.pin.lon, e.pin.lat]);
    if (!Number.isFinite(x + y) && m.type === "koreaMap") {
      errors.push(tr("{0}행 · 한국 지도에 투영할 수 없습니다. 세계 지도를 사용하세요.", e.line));
    }
    if (!(x >= 0 && x <= map.width && y >= 0 && y <= map.height)) {
      e.outside = true;
      result.outside++;
    }
  }
  if (!errors.length) result.map = map;
  return result;
}

/** Only newly inserted labels can move. Existing cards, routes and formatting are retained. */
export function placePinData(result: PinImport) {
  if (result.errors.length || !result.entries.length) return result.map;
  const ids = result.entries
    .filter((e) => e.added && !e.outside && (e.pin.label || e.pin.readout))
    .map((e) => "pin:" + e.i);
  return ids.length ? arrangeLabels(result.map, mapItems(result.map, []), ids) : result.map;
}
