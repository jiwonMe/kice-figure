import {divisionKey, divisionRows, divisionKeys, worldDivisions} from "./division-index.js";
import type {WorldMapMark} from "./world-map.js";
import {countryIds, visibleCountries} from "./world-scope.js";
import {koreaRegions, type KoreaMapMark} from "./korea-map.js";
import {allRegions} from "./korea-geography.js";

export type MapObject = KoreaMapMark | WorldMapMark;
export type Place = {id: string; name: string; group?: string; alias?: string[]};
export const provinceNames: Record<string, string> = {
  "11": "서울",
  "26": "부산",
  "27": "대구",
  "28": "인천",
  "29": "광주",
  "30": "대전",
  "31": "울산",
  "36": "세종",
  "41": "경기",
  "43": "충북",
  "44": "충남",
  "46": "전남",
  "47": "경북",
  "48": "경남",
  "50": "제주",
  "51": "강원",
  "52": "전북",
};
const alternatives: Record<string, string[]> = {
  "410": ["한국", "남한", "South Korea"],
  "408": ["조선", "North Korea"],
  "840": ["미합중국", "USA", "United States", "아메리카 합중국"],
  "792": ["터키"],
  "826": ["영국", "UK", "United Kingdom"],
  "156": ["중화인민공화국"],
  "764": ["타이"],
  "158": ["대만", "타이완"],
  "392": ["일본"],
  "104": ["버마"],
  "643": ["러시아 연방"],
  "203": ["체코", "체코 공화국"],
  "748": ["스와질란드"],
  "807": ["마케도니아"],
  "384": ["코트디부아르"],
  "180": ["민주 콩고", "콩고 민주 공화국"],
  "178": ["콩고 공화국"],
  "784": ["UAE"],
  "096": ["브루나이"],
};
const ko = new Intl.DisplayNames(["ko"], {type: "region"});
const en = new Intl.DisplayNames(["en"], {type: "region"});
export const countries: Place[] = countryIds
  .map((id) => {
    const code = new Intl.Locale("und-" + id).region ?? id;
    return {id, name: ko.of(code) ?? id, alias: [code, en.of(code) ?? id, ...(alternatives[id] ?? [])]};
  })
  .sort((a, b) => a.name.localeCompare(b.name, "ko"));
function regionPlace(r: {id: string; name: string; province?: string}): Place {
  const short = provinceNames[r.id.slice(0, 2)];
  const extra =
    r.id.slice(0, 2) === "52"
      ? ["전라북도"]
      : r.id.slice(0, 2) === "51"
        ? ["강원도"]
        : r.id.slice(0, 2) === "50"
          ? ["제주도"]
          : [];
  return r.province
    ? {
        id: r.id,
        name: r.name,
        group: short,
        alias: [r.province + r.name, short + r.name, ...extra.map((x) => x + r.name)],
      }
    : {id: r.id, name: r.name, alias: [short, ...extra]};
}
export function koreaPlaces(level: KoreaMapMark["level"]): Place[] {
  return allRegions(level).map(regionPlace);
}
const byCountry = new Map<string, Place[]>();
export function divisionPlaces(country: string): Place[] {
  let places = byCountry.get(country);
  if (!places) {
    if (worldDivisions(country)) {
      const owners = new Set(divisionKeys(country));
      const result = countries.filter((p) => owners.has(p.id)).flatMap((p) => divisionPlaces(p.id));
      if (byCountry.size < 240) byCountry.set(country, result);
      return result;
    }
    const group = countries.find((p) => p.id === country.slice(0, 3))?.name;
    places = divisionRows(country)
      .map(([id, name, english]) => {
        const alias = [english, group + name];
        if (country === "056:language") {
          if (id === "BE-BI") alias.push("브뤼셀", "수도 브뤼셀", "이중 언어권", "브뤼셀 수도권");
          else alias.push(name.slice(0, -1));
          if (id === "BE-NL") alias.push("플라망어권", "네덜란드어 사용 지역");
        }
        if (country === "392:regions") {
          alias.push(name + "지방");
          const translated: Record<string, string> = {
            "JP-R2": "동북",
            "JP-R3": "관동",
            "JP-R4": "중부",
            "JP-R5": "근기",
          };
          if (translated[id]) alias.push(translated[id], translated[id] + " 지방");
          if (id === "JP-R8") alias.push("규슈", "오키나와", "규슈 지방");
          if (id === "JP-R5") alias.push("간사이", "간사이 지방");
        }
        if (country === "410") {
          const current: Record<string, string> = {"KR-42": "강원특별자치도", "KR-45": "전북특별자치도"};
          if (current[id]) alias.push(current[id]);
          const short = name.replace(/(?:특별자치[시도]|광역시|특별시|도)$/, "");
          alias.push(short, "한국" + name, "한국" + short, "South Korea " + english);
          if (/^[가-힣]{2}[남북]도$/.test(name)) alias.push(name[0] + name[2]);
        }
        if (id === "US-R1") alias.push("동북부");
        if (id === "GB-WLS") alias.push("웨일즈");
        if (id === "US-DC")
          alias.splice(
            0,
            1,
            "DC",
            "Washington DC",
            "컬럼비아 특별구",
            "워싱턴 디시",
            "워싱턴 DC",
            "District of Columbia",
          );
        else if (country === "840") alias.push(id.slice(3), name + "주", english + " State");
        if (["124", "036", "356", "076", "276"].includes(country)) alias.push(name + "주");
        if ((country === "392" || country === "156") && /[현시성부도]$/.test(name)) alias.push(name.slice(0, -1));
        if (id === "CN-SN") alias.push("섬서성", "산시성(陝西省)", "陕西省");
        if (id === "CN-SX") alias.push("산서성", "산시성(山西省)", "山西省");
        const owner = countries.find((p) => p.id === country);
        if (owner) {
          const englishOwner = owner.alias?.[1];
          if (englishOwner) alias.push(englishOwner + english);
          if (group)
            alias.push(
              group + english,
              ...alias.filter((a) => a.endsWith("주") && !a.startsWith(group)).map((a) => group + a),
            );
        }
        return {id, name, group, alias};
      })
      .sort((a, b) => a.name.localeCompare(b.name, "ko"));
    byCountry.set(country, places);
  }
  return places;
}
export function mapPlaces(m: MapObject): Place[] {
  return m.type === "koreaMap"
    ? koreaRegions(m).map(regionPlace)
    : m.divisions
      ? divisionPlaces(divisionKey(m.divisions))
      : m.include || m.exclude
        ? scopedPlaces(m)
        : countries;
}
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\s·,._()\-]/g, "");
export function placeName(p: Place) {
  return p.group ? p.group + " " + p.name : p.name;
}
export function shortName(p: Place) {
  return provinceNames[p.id] ?? p.name;
}
export function placeKeys(p: Place) {
  return [...new Set([p.id, p.name, placeName(p), ...(p.alias ?? [])].filter(Boolean).map(normalize))];
}
/** A clipboard may have thousands of rows. Index exact names once and keep
 * every ambiguous match so it cannot silently paint the wrong province. */
export function lookupPlaces(places: Place[]) {
  const byName = new Map<string, Place[]>();
  const byId = new Map<string, Place>();
  for (const p of places) {
    byId.set(normalize(p.id), p);
    for (const key of placeKeys(p)) {
      const list = byName.get(key) ?? [];
      list.push(p);
      byName.set(key, list);
    }
  }
  return (value: string) => {
    const key = normalize(value);
    const match = byId.get(key);
    return match ? [match] : (byName.get(key) ?? []);
  };
}
export function searchPlaces(places: Place[], input: string, exact = false) {
  const q = normalize(input);
  if (!q) return exact ? [] : places;
  return places
    .map((p) => {
      const keys = placeKeys(p);
      const rank =
        normalize(p.id) === q
          ? 0
          : keys.includes(q)
            ? 1
            : exact
              ? 9
              : keys.some((k) => k.startsWith(q))
                ? 2
                : keys.some((k) => k.includes(q))
                  ? 3
                  : 9;
      return {p, rank};
    })
    .filter((s) => s.rank < 9)
    .sort((a, b) => a.rank - b.rank)
    .map((s) => s.p);
}
function scopedPlaces(m: WorldMapMark) {
  const allowed = new Set(visibleCountries(m));
  return countries.filter((p) => allowed.has(p.id));
}
