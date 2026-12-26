import { t } from "../../i18n/index.js";
import {formatSequence, rowsOf} from "../map-edit.js";
import {placeKeys, type Place, type MapObject} from "../map-places.js";
import {parseClipboard} from "../../workspace/sheet.js";

export type SheetKind = "compare" | "matrix" | "trip";
export type SheetSymbol = "latin" | "korean" | "jamo" | "circle" | "existing";
export type SheetField = {label: string; cells: Record<string, string>};
export type MapSheet = {
  kind: SheetKind;
  ids: string[];
  symbol: SheetSymbol;
  fields: SheetField[];
  title: string;
  paper: boolean;
  side: "left" | "right" | "bottom";
  shade: boolean;
  answers: boolean;
  ratio: number;
};

export const sheetTitles = {compare: "지역 비교표", matrix: "시설 유무표", trip: "답사 계획서"};
export const maxFields = 8;
export const maxRegions = 14;

export function sheetDefaults(m: MapObject, ids: string[], kind: SheetKind, wide = true): MapSheet {
  if (ids.length < 1 || ids.length > maxRegions || new Set(ids).size !== ids.length)
    throw RangeError(t('1~14곳의 서로 다른 지역을 선택하세요.'));
  const source = new Map(rowsOf(m).map((r) => [r.id, r]));
  const values = ids.some((id) => source.get(id)?.value != null);
  const trip = kind === "trip";
  const names = ids.map((id) => source.get(id)?.label);
  const symbols =
    names.every((name) => name && /^(?:[A-Z]|\([가-힣]\)|[㉠-㉭①-⑳])$/.test(name)) &&
    new Set(names).size === ids.length;
  const colors = ids.some((id) => source.get(id)?.fill || source.get(id)?.pattern || source.get(id)?.value != null);
  const titles = trip
    ? ["답사 활동 내용"]
    : kind === "matrix"
      ? ["고속 철도역", "지하철역", "공항", "항만"]
      : values
        ? ["값"]
        : ["자료 1", "자료 2"];
  return {
    kind,
    ids: [...ids],
    symbol: symbols ? "existing" : "latin",
    paper: trip,
    title: trip ? sheetTitles.trip : "",
    side: wide ? "right" : "bottom",
    shade: !colors,
    answers: trip,
    ratio: wide ? 0.52 : 0.45,
    fields: titles.map((label, i) => ({
      label,
      cells: Object.fromEntries(
        ids.map((id) => [id, kind === "compare" && !i ? String(source.get(id)?.value ?? "") : ""]),
      ),
    })),
  };
}

export function sheetSymbols(m: MapObject, sheet: MapSheet) {
  const rows = new Map(rowsOf(m).map((r) => [r.id, r.label?.trim()]));
  const symbols = sheet.ids.map((id, i) =>
    sheet.symbol === "existing" ? rows.get(id) : formatSequence(sheet.symbol, i),
  );
  if (symbols.some((s) => !s) || new Set(symbols).size !== sheet.ids.length)
    throw Error(t('서로 다른 기호를 지정하거나 새 기호를 선택하세요.'));
  return symbols as string[];
}

export function reorderRegions(sheet: MapSheet, from: number, to: number) {
  const ids = sheet.ids.slice();
  if (from < 0 || from >= ids.length || to < 0 || to >= ids.length || from === to) return sheet;
  ids.splice(to, 0, ...ids.splice(from, 1));
  return {...sheet, ids};
}

export function editSheetField(sheet: MapSheet, i: number, value: string, id?: string): MapSheet {
  return {
    ...sheet,
    fields: sheet.fields.map((q, k) =>
      k !== i ? q : id ? {...q, cells: {...q.cells, [id]: value}} : {...q, label: value},
    ),
  };
}
/** When the first column identifies regions, match by key. Never silently
 * shift later observations because of a repeated or misspelled region. */
export function pasteSheet(
  sheet: MapSheet,
  text: string,
  names: string[],
  symbols: string[],
  places: (Place | undefined)[] = [],
): MapSheet {
  const [header, ...body] = parseClipboard(text);
  if (!header?.length || !body.length) throw Error(t('첫 줄에 항목 이름, 다음 줄부터 지역별 자료를 넣으세요.'));
  if (body.length !== sheet.ids.length)
    throw Error(t('지역 수에 맞춰 제목 아래에 {0}개 행을 넣으세요.', sheet.ids.length));
  if (body.some((row) => row.length !== header.length)) throw Error(t('모든 행의 열 수를 제목 행에 맞추세요.'));
  const key = (v: string) => v.trim().normalize("NFC");
  const keys = body.map((row) => key(row[0]));
  const keyed = /^(지역명?|구분|기호|명칭|코드|시군구|국가|이름|지역\s*코드)?$/.test(key(header[0]));
  const normalized = (s: string) =>
    key(s)
      .toLocaleLowerCase()
      .replace(/[\s·,._()\-]/g, "");
  const aliases = sheet.ids.map((id, i) => {
    const place = places[i];
    return new Set(
      [
        names[i],
        symbols[i],
        ...(place ? placeKeys(place).filter((k) => keyed || k !== id) : []),
        ...(keyed ? [id] : []),
      ]
        .filter(Boolean)
        .map(normalized),
    );
  });
  const indices = keys.map((k) => {
    const candidates = aliases.flatMap((list, i) => (list.has(normalized(k)) ? [i] : []));
    if (candidates.length > 1) throw Error(t('이름이 같은 지역은 기호로 구분하세요.'));
    return candidates[0] ?? -1;
  });
  const matched = indices.every((i) => i >= 0);
  if (!matched && (keyed || indices.some((i) => i >= 0)))
    throw Error(t('첫 열의 지역 이름이나 기호를 선택 목록과 맞추세요.'));
  if (matched && new Set(indices).size !== indices.length) throw Error(t('같은 지역이 두 번 들어 있으면 안 됩니다.'));
  const start = matched ? 1 : 0;
  const fields = header.slice(start).map((v, i) => {
    const label = key(v);
    if (!label) throw Error(t('{0}열의 항목 이름을 입력하세요.', start + i + 1));
    const cells = Object.fromEntries(
      body.map((row, j) => {
        const id = sheet.ids[matched ? indices[j] : j];
        const s = row[start + i].trim();
        return [id, sheet.kind === "matrix" && /^[oOxX]$/.test(s) ? (/o/i.test(s) ? "○" : "×") : s];
      }),
    );
    return {label, cells};
  });
  if (sheet.kind === "trip" && fields.length !== 1) throw Error(t('활동 내용은 한 열로 붙여넣으세요.'));
  if (!fields.length || fields.length > maxFields) throw Error(t('항목은 1~8개까지 만들 수 있습니다.'));
  return {...sheet, fields};
}
