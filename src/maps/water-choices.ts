import {mapProjection, onGlobe} from "./world-projection.js";
import {atlasPaths} from "./world-water.js";
import type {WorldMapMark} from "./world-types.js";
import rivers from "./data/rivers.json" with {type: "json"};
import lakes from "./data/lakes.json" with {type: "json"};

// Natural Earth uses separate names for successive reaches. Keep the source
// names in the document so a choice stays stable across UI translations.
const courses: Record<string, string[]> = {
  황허강: ["Yellow", "Huang"],
  창장강: ["Yangtze", "Tongtian", "Tuotuo"],
  랴오허강: ["Liao", "Xiliao", "Xar Moron"],
  쑹화강: ["Sungari", "Di’er Songhua"],
  "한강 · 한수이강": ["Han"],
  압록강: ["Yalu"],
  두만강: ["Tumen"],
  아무르강: ["Amur"],
  메콩강: ["Mekong"],
  나일강: ["Nile", "Mountain Nile", "Rosetta Branch", "Damietta Branch"],
  백나일강: ["White Nile"],
  청나일강: ["Blue Nile", "Abay"],
  아마존강: ["Amazonas"],
  갠지스강: ["Ganges"],
  브라마푸트라강: ["Brahmaputra", "Dihang"],
  인더스강: ["Indus", "Shiquan"],
  미시시피강: ["Mississippi"],
  미주리강: ["Missouri"],
  콩고강: ["Congo", "Lualaba"],
  다뉴브강: ["Danube"],
  라인강: ["Rhine"],
  볼가강: ["Volga"],
  레나강: ["Lena"],
  오비강: ["Ob"],
  유프라테스강: ["Euphrates", "Firat", "Al Furat"],
  티그리스강: ["Tigris"],
  니제르강: ["Niger"],
  머리강: ["Murray"],
  매켄지강: ["Mackenzie"],
  유콘강: ["Yukon"],
  파라나강: ["Paraná"],
};
const aliases: Record<string, string> = {
  황허강: "황하",
  창장강: "장강 양쯔강 양자강",
  랴오허강: "요하 랴오허 서요하",
  아무르강: "헤이룽강 흑룡강",
  다뉴브강: "도나우강",
  쑹화강: "송화강",
};
const keys = new Map(Object.entries(courses).flatMap(([k, arr]) => arr.map((value) => [value, k] as const)));
export type WaterType = "rivers" | "lakes";
export type WaterChoice = {label: string; names: string[]; rank: number; visible: boolean; search: string};
const normalize = (s: string) =>
  s.normalize("NFKD").replace(/\p{M}/gu, "").normalize("NFC").replace(/\s/g, "").toLowerCase();
export function findWater(list: WaterChoice[], q: string) {
  const n = normalize(q);
  return list.filter((r) => r.search.includes(n));
}
export function waterChoices(m: WorldMapMark, type: WaterType) {
  const project = mapProjection(m);
  const choices = new Map<string, WaterChoice>();
  function visible([lon, lat]: number[]) {
    if (!onGlobe(m, lon, lat)) return false;
    const point = project([lon, lat]);
    return !!point && point[0] >= 0 && point[0] <= m.width && point[1] >= 0 && point[1] <= m.height;
  }
  for (const [rank, name, paths] of (type === "rivers" ? rivers : lakes) as [number, string, string[]][]) {
    if (!name) continue;
    const label = (type === "rivers" && keys.get(name)) || name;
    const choice = choices.get(label) ?? ({label, names: [], rank, visible: false, search: ""} as WaterChoice);
    if (!choice.names.includes(name)) choice.names.push(name);
    choice.rank = Math.min(choice.rank, rank);
    if (!choice.visible && atlasPaths(paths).some((line) => line.some(visible))) choice.visible = true;
    choice.search = normalize([label, ...choice.names, aliases[label] ?? ""].join(" "));
    choices.set(label, choice);
  }
  return [...choices.values()].sort(
    (a, b) => Number(b.visible) - Number(a.visible) || a.rank - b.rank || a.label.localeCompare(b.label, "ko"),
  );
}

// RAG uses only explicitly named water features, without building a viewport.
export function waterMentions(text: string) {
  const terms = normalize(text);
  const names: string[] = [];
  for (const [label, ids] of Object.entries(courses)) {
    const words = [label, ...(aliases[label]?.split(" ") ?? [])];
    if (
      label.endsWith("강") &&
      !label.includes("·") &&
      (label.length >= 5 || ["황허강", "창장강", "랴오허강", "갠지스강", "나일강"].includes(label))
    )
      words.push(label.slice(0, -1));
    if (words.some((word) => word && terms.includes(normalize(word)))) names.push(...ids);
  }
  const lakeNames = [
    ...new Set(
      (lakes as [number, string, string[]][]).flatMap(([, name]) =>
        name && name.length >= 3 && name.endsWith("호") && terms.includes(normalize(name)) ? [name] : [],
      ),
    ),
  ];
  return {rivers: names, lakes: lakeNames};
}
export function waterTitle(name: string) {
  return keys.get(name) ?? name;
}
