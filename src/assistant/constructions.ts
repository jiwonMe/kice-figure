import {mathLibrary, mathEntry} from "../math/library.js";
import {mathMark} from "../math/presets.js";

// Offer compact, existing constructions only for distinctive math requests.
// The title code resolves locally, so no generated copy of a long DSL is needed.
const catalogue = mathLibrary.filter((q) => q.category === "catalogue");
const normalized = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s_–·-]+/g, "");
const cues: [RegExp, string][] = [
  [/삼차함수.*(?:변곡점|극점)|변곡점.*삼차/, "CAL-07"],
  [/삼차함수.*수평선/, "CAL-08"],
  [/도함수.*(?:부호|극값)/, "CAL-09"],
  [/역함수.*(?:적분|넓이)/, "CAL-10"],
  [/절댓값함수/, "CAL-06"],
  [/삼차함수.*접선/, "CAL-05"],
  [/포물선.*(?:빗금|넓이|정적분)/, "CAL-01"],
  [/지수.*로그.*직각삼각형/, "EXP-04"],
  [/지수.*로그|로그.*지수/, "EXP-01"],
  [/유리함수/, "EXP-02"],
  [/무리함수/, "EXP-03"],
  [/지수함수.*(?:절편|이동)/, "EXP-05"],
  [/절댓값.*로그/, "EXP-06"],
  [/활꼴|현.*음영/, "TRI-02"],
  [/내접.*사각형|사각형.*내접/, "TRI-03"],
  [/사인함수|sin\(?x/, "TRI-05"],
  [/내접원.*외접원|외접원.*내접원/, "TRI-06"],
  [/각의이등분선/, "TRI-07"],
  [/포물선.*점열/, "SEQ-02"],
  [/정삼각형.*반복/, "SEQ-03"],
  [/사분원.*정사각형/, "SEQ-04"],
  [/동심원.*격자점/, "SEQ-05"],
  [/자연수.*수열/, "SEQ-01"],
  [/포물선.*(?:준선|초점)/, "CON-01"],
  [/타원.*삼각형/, "CON-02"],
  [/쌍곡선/, "CON-03"],
  [/타원.*중심.*원|원과타원/, "CON-04"],
  [/포물선.*접선/, "CON-05"],
  [/(?:내분|외분).*벡터|벡터.*(?:내분|외분)/, "VEC-01"],
  [/원위.*벡터/, "VEC-02"],
  [/정육각형.*벡터/, "VEC-03"],
  [/단위벡터/, "VEC-04"],
  [/정육면체.*(?:이면각|단면)/, "SPC-02"],
  [/정육면체/, "SPC-01"],
  [/삼수선/, "SPC-03"],
  [/원기둥.*정사영/, "SPC-04"],
  [/구의.*단면.*중심/, "SPC-05"],
];
export function relatedConstruction(task: string) {
  const s = normalized(task);
  const code =
    catalogue.find((q) => s.includes(normalized(q.code)) || s.includes(normalized(q.title)))?.code ??
    cues.find(([re]) => re.test(s))?.[1];
  return code ? "math." + code : undefined;
}
export function createConstruction(
  key: string,
  at: {x: number; y: number} | undefined,
  page: {width: number; height: number},
) {
  if (!key.startsWith("math.")) return;
  const q = mathEntry(key.slice(5));
  if (q?.category !== "catalogue") return;
  return mathMark(
    q.dsl,
    at?.x ?? page.width / 2,
    at?.y ?? page.height / 2,
    Math.min(page.width / 660, page.height / 353),
  );
}
