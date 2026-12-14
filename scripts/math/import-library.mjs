// Maintainer import, never runs during build or when a file is opened.
import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
const version = "b9f289156a3168ddbeeb92b528ed1d9475275011";
const root = resolve(process.argv.slice(2).find((value) => !value.startsWith("--")) ?? "../kicedraw-skills");
const read = (path) =>
  execFileSync("git", ["-C", root, "show", version + ":skills/kicedraw/references/" + path], {encoding: "utf8"});
const extra = {
  C04: "구간별 함수와 편측극한",
  C14: "평행이동한 함수와 두 직선",
  CA26: "삼각형 단면의 입체",
  GE27: "육각기둥의 단면",
  GE29: "포물선과 쌍곡선의 교점",
  GE30: "구와 절단 평면",
};
function edit(source, mm) {
  return source
    .replace(/^# @\w+:.*\n/gm, "")
    .replace(/^(@version:.*)$/m, "$1\n@printWidthMm: " + mm)
    .trim();
}
const reproductions = Object.entries(extra).map(([code, title]) => {
  const raw = read("reproductions/fig-" + code.toLowerCase() + ".dsl");
  const mm = Number(raw.match(/@widthMm: ([\d.]+)/)?.[1]);
  if (!mm) throw Error(code + " missing printed width");
  return {code, title, summary: raw.split("\n")[0].slice(2), dsl: edit(raw, mm)};
});
const catalogue = JSON.parse(read("catalogue/manifest.json")).entries.map(({code, title, summary, widthMm, sha256}) => {
  const raw = read("catalogue/" + code + ".dsl");
  if (createHash("sha256").update(raw).digest("hex") !== sha256.dsl) throw Error("Unexpected change in " + code);
  // Keep the published source pinned. Local editions add shared dimensions
  // and drag instructions and are also usable as standalone KICEDraw files.
  const local = "examples/math/catalogue/" + code + ".kicedraw";
  if (existsSync(local)) {
    const dsl = readFileSync(local, "utf8").trim();
    if (!dsl.includes("@printWidthMm: " + widthMm + "\n")) throw Error("Check print width for " + code);
    return {code, title, summary, dsl, interactive: true};
  }
  return {code, title, summary, dsl: edit(raw, widthMm)};
});
const path = "src/math/kicedraw.json";
const text = JSON.stringify({version, reproductions, catalogue}, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(path, "utf8") !== text) throw Error("Run node scripts/math/import-library.mjs");
} else writeFileSync(path, text);
console.log(reproductions.length + " reproductions, " + catalogue.length + " catalogue diagrams.");
