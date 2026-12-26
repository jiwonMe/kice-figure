import { t as tr } from "../../i18n/index.js";
import {parseClipboard, clipboardField} from "../../workspace/sheet.js";
import {countries, mapPlaces, placeName, lookupPlaces, type MapObject, type Place} from "../map-places.js";
import {divisionParent} from "../division-index.js";
import {patchRows, rowsOf} from "../map-edit.js";
import type {MapCategory} from "./model.js";
import {newCategory, paletteStyle, sampleStyle, type MapPalette} from "./palette.js";

type Field = "name" | "id" | "parent" | "group" | "fill" | "label";
const keys: Record<Field, RegExp> = {
  name: /^(지명|지역명?|이름|시군구?|도도부현|주|주명|주·?도|행정구역|도시|name|region|province|state|division)$/,
  id: /^(코드|지역코드|국가코드|행정구역코드|코드번호|id|code|iso|iso3166-2)$/,
  parent: /^(국가명?|나라|시도|상위지역|country|parent)$/,
  group: /^(분류명?|범례|명칭|계열|권역|유형|그룹|구분|구분명|범주|class|category|legend|group)$/,
  fill: /^(색|색상|색상코드|음영|채움|color|colour|hex|fill)$/,
  label: /^(기호|라벨|표시기호|label|symbol)$/,
};
function field(name: string) {
  const token = name.normalize("NFKC").toLowerCase().replace(/\s/g, "");
  return (Object.keys(keys) as Field[]).find((k) => keys[k].test(token));
}
function cells(raw: string) {
  return parseClipboard(raw.replace(/^\ufeff/, ""), raw.includes("\t") ? "\t" : ",");
}
/** Explicit headings only. A value/label table must not turn into categories
 * because one cell happens to contain a non-numeric value. */
export function isCategoryTable(raw: string) {
  const head = (cells(raw.split(/[\n\r]/, 1)[0])[0] ?? []).map(field);
  return head.includes("group") && head.some((k) => k === "id" || k === "name" || k === "parent");
}
type ImportOptions = {palette?: MapPalette; replaceColors?: boolean};
export type CategoryEntry = {
  id: string;
  where: string;
  line: number;
  group?: MapCategory;
  label?: string;
  was?: string;
};
export type CategoryImport = {
  map: MapObject;
  entries: Map<string, CategoryEntry>;
  errors: string[];
  added: number;
  conflicts: string[];
  repeats: boolean;
};
function colorCode(text: string) {
  const hex = text.replace(/^#/, "");
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return;
  return "#" + (hex.length === 3 ? [...hex].map((v) => v + v).join("") : hex).toLowerCase();
}
const keyOf = (s: string) => s.trim().normalize("NFC");
const countryCode = (s: string) => (/^\d{1,2}$/.test(s) ? s.padStart(3, "0") : s);
function qualify(m: MapObject, lookup: ReturnType<typeof lookupPlaces>, name: string, parent: string) {
  const norm = m.type === "worldMap" && !m.divisions ? countryCode(name) : name;
  const direct = lookup(norm);
  if (!parent) return direct;
  if (m.type === "worldMap" && m.divisions) {
    const owner = lookupCountry(countryCode(parent));
    if (owner.length !== 1) return [];
    const parentId = owner[0].id;
    const candidates = direct.length ? direct : lookup(owner[0].name + name);
    return candidates.filter(
      (p) => divisionParent(p.id) === parentId || (!divisionParent(p.id) && m.divisions?.country === parentId),
    );
  }
  return lookup(parent + " " + norm);
}
const lookupCountry = lookupPlaces(countries);
function explain(matches: Place[], withDivisions: boolean) {
  return matches.length
    ? tr("이름이 겹칩니다. 코드를 입력하세요. ") +
        matches
          .slice(0, 4)
          .map((p) => placeName(p) + " (" + p.id + ")")
          .join(", ")
    : withDivisions
      ? tr("현재 범위에서 주·도를 찾을 수 없습니다. 국가와 지역 코드를 확인하세요.")
      : tr("현재 지도의 범위와 행정 단위를 확인하세요.");
}
/** Resolve the complete sheet before editing. A shared colour change affects
 * every member, so it is opt-in even when the table includes a fill column. */
export function readCategoryTable(m: MapObject, raw: string, options: ImportOptions = {}): CategoryImport {
  const errors: string[] = [];
  const entries = new Map<string, CategoryEntry>();
  const report: CategoryImport = {map: m, entries, errors, added: 0, conflicts: [], repeats: false};
  if (!raw.trim()) return report;
  const matrix = cells(raw);
  const header = isCategoryTable(raw);
  if (matrix.length > 5000 + Number(header)) {
    errors.push(tr("한 번에 5,000행까지 입력하세요."));
    return report;
  }
  const columns = header ? matrix[0].map(field) : (["name", "group", "fill", "label"] as Field[]);
  if (header) {
    for (const [i, k] of columns.entries()) {
      if (!k && matrix[0][i].trim()) errors.push(tr("알 수 없는 열입니다. {0}", matrix[0][i].trim()));
      if (k && columns.indexOf(k) !== i) errors.push(tr("두 번 들어간 열입니다. {0}", matrix[0][i].trim()));
    }
    if (errors.length) return report;
  }
  const lookup = lookupPlaces(mapPlaces(m));
  const prior = new Map(rowsOf(m).map((r) => [r.id, r]));
  const groups = m.categories?.groups.map((g) => ({...g})) ?? [];
  const firstNew = groups.length;
  const palette = options.palette ?? "print";
  const drafts = new Map<string, {fill?: string; members: CategoryEntry[]}>();
  matrix.forEach((row, i) => {
    if ((!i && header) || row.every((c) => !c.trim())) return;
    const val = (k: Field) => row[columns.indexOf(k)]?.trim() ?? "";
    const name = val("id") || val("name") || val("parent");
    const parent =
      (val("name") || val("id")) && val("parent") && !(val("id") && m.type === "worldMap" && !m.divisions)
        ? val("parent")
        : "";
    const group = keyOf(val("group"));
    const prefix = tr("{0}행 · {1} · ", i + 1, name || tr("지역 없음"));
    if (row.some((v, j) => v.trim() && !columns[j])) {
      errors.push(prefix + tr("열 이름과 순서를 확인하세요."));
      return;
    }
    if (!name || !group) {
      errors.push(prefix + tr("지역과 분류를 모두 적으세요. 분류만 지우려면 - 를 입력하세요."));
      return;
    }
    const matches = qualify(m, lookup, name, parent);
    if (matches.length !== 1) {
      errors.push(prefix + explain(matches, m.type === "worldMap" && !!m.divisions));
      return;
    }
    const p = matches[0];
    const found = entries.get(p.id);
    if (found) {
      errors.push(prefix + tr("{0}행과 같은 지역입니다.", found.line));
      return;
    }
    const value = val("fill");
    const fill = colorCode(value);
    if (value && !fill) {
      errors.push(prefix + tr("색은 #777 또는 #777777처럼 적으세요."));
      return;
    }
    const entry: CategoryEntry = {
      id: p.id,
      where: placeName(p),
      line: i + 1,
      was: prior.get(p.id)?.category,
      label: val("label") || undefined,
    };
    entries.set(p.id, entry);
    if (group === "-") return;
    if (!drafts.has(group)) drafts.set(group, {members: []});
    const draft = drafts.get(group)!;
    if (fill && draft.fill && fill !== draft.fill)
      errors.push(prefix + tr("{0}에 두 가지 색이 지정됐습니다. {1}행부터 확인하세요.", group, draft.members[0].line));
    if (fill) draft.fill = fill;
    draft.members.push(entry);
  });
  if (!entries.size || errors.length) return report;
  if (drafts.size > 64) {
    errors.push(tr("분류를 64개 이하로 줄여 주세요."));
    return report;
  }
  const seen = new Set<string>();
  for (const [text, {fill, members}] of drafts) {
    const existing = groups.slice(0, firstNew).filter((g) => keyOf(g.text) === text);
    if (existing.length > 1) {
      errors.push(tr("{0}행 · 기존 지도에서 같은 이름의 분류가 여러 개입니다. {1}", members[0].line, text));
      continue;
    }
    let g = existing[0];
    if (!g) {
      const style = fill ? {fill} : paletteStyle(m, palette, groups.length);
      g = {...newCategory(m, groups, style), text};
      groups.push(g);
    } else if (fill && colorCode(g.fill) !== fill) {
      report.conflicts.push(text);
      if (options.replaceColors) g.fill = fill;
    }
    const style = sampleStyle(g);
    if (seen.has(style)) report.repeats = true;
    seen.add(style);
    for (const row of members) row.group = g;
  }
  if (groups.length > 64)
    errors.push(tr("기존 분류를 포함해 64개까지 만들 수 있습니다. 사용하지 않는 분류를 합치거나 지워 주세요."));
  if (errors.length) return report;
  report.added = groups.length - firstNew;
  const withData = patchRows(m, [...entries.keys()], (row) => {
    const {group, label} = entries.get(row.id)!;
    const next = {...row};
    if (group) next.category = group.id;
    else delete next.category;
    if (label) next.label = label;
    return next;
  });
  report.map = groups.length ? {...withData, categories: {...m.categories, groups}} : withData;
  return report;
}
export function categoryTableText(m: MapObject, ids?: string[]) {
  const index = new Map(mapPlaces(m).map((p) => [p.id, p]));
  const groups = new Map(m.categories?.groups.map((g) => [g.id, g]));
  const source = new Map(rowsOf(m).map((r) => [r.id, r]));
  const rows = [["코드", "지역", "분류", "색상", "기호"]];
  for (const id of ids ?? source.keys()) {
    const place = index.get(id);
    if (!place) continue;
    const current = source.get(id);
    const group = groups.get(current?.category ?? "");
    if (!ids && !group) continue;
    rows.push([id, placeName(place), group?.text ?? "-", group?.fill ?? "", current?.label ?? ""]);
  }
  return rows.map((r) => r.map(clipboardField).join("\t")).join("\n");
}
