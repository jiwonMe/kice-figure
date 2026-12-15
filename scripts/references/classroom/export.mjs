import {writeFileSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import {poses, poseInfo} from "../../../dist/src/diagrams/presenter/geometry.js";
import {portraitEntry, portraitGroups} from "../../../dist/src/diagrams/presenter/catalog.js";
import {portraitSVG} from "../../../dist/src/diagrams/presenter/svg.js";
import {assertFigureSchema} from "../../../dist/src/index.js";

const folder = process.argv[2] ?? "test-results/kice-classroom";
for (const dir of ["portraits", "collections"]) mkdirSync(join(folder, dir), {recursive: true});
const round = (n) => Math.round(n * 1e4) / 1e4;
const people = poses.map((pose, i) => {
  const p = poseInfo(pose);
  const svg = portraitSVG({type: "examPresenter", pose, x: 0, y: 0, height: p.height});
  if (/<image\b|data:|base64|NaN|Infinity/.test(svg)) throw Error("Expected plain vector art " + pose);
  const file = `portraits/${String(i + 1).padStart(3, "0")}-${pose}.svg`;
  writeFileSync(join(folder, file), svg);
  return {pose, ...p, file, reference: portraitEntry(pose).sourceCaption};
});

function sheet(items, name, title, columns) {
  const rows = Math.ceil(items.length / columns);
  const pitch = 192,
    gap = 16;
  const width = columns * pitch + gap,
    height = rows * 226 + gap;
  const marks = items.map((p, i) => {
    const scale = Math.min((pitch - gap) / p.width, 210 / p.height);
    const left = (i % columns) * pitch + gap;
    const bottom = (1 + Math.floor(i / columns)) * 226;
    return {
      type: "examPresenter",
      pose: p.pose,
      name: p.title,
      x: round(left + (pitch - gap - scale * p.width) / 2),
      y: round(bottom - p.height * scale),
      height: round(p.height * scale),
    };
  });
  const doc = {figureVersion: 1, page: {width, height}, description: title, marks};
  assertFigureSchema(doc);
  writeFileSync(join(folder, name + ".figure.json"), JSON.stringify(doc, null, 2) + "\n");
  const body = marks
    .map((m) => {
      const inner = portraitSVG(m)
        .replace(/<svg [^>]+>/, "")
        .replace("</svg>", "");
      const scale = m.height / poseInfo(m.pose).height;
      const id = m.pose;
      return `<g id="${id}" transform="translate(${m.x} ${m.y}) scale(${scale})">${inner.replaceAll('id="', 'id="' + id + "-").replaceAll("url(#", "url(#" + id + "-")}</g>`;
    })
    .join("\n");
  writeFileSync(
    join(folder, name + ".svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n<title>${title}</title>\n${body}\n</svg>\n`,
  );
}
function csv(row) {
  return row.map((s) => '"' + String(s).replaceAll('"', '""') + '"').join(",");
}
const entries = people.map((p) =>
  csv([p.file, p.pose, p.title, portraitGroups[p.group], p.reference, p.source, p.keywords, p.width, p.height]),
);
const header = csv(["파일", "pose", "인물", "분류", "출처", "문항 ID", "검색어", "너비", "높이"]);
writeFileSync(join(folder, "index.csv"), "\ufeff" + [header, ...entries].join("\r\n") + "\r\n");
sheet(people, "portraits", "기출 인물 삽화 · " + people.length + "개", Math.ceil(Math.sqrt(people.length * 1.32)));
for (const [group, title] of Object.entries(portraitGroups)) {
  const set = people.filter((p) => p.group === group);
  sheet(set, "collections/" + group, "기출 인물 삽화 · " + title, Math.ceil(Math.sqrt(set.length * 1.4)));
}
console.log(
  "Exported",
  people.length,
  "standalone SVGs and",
  1 + Object.keys(portraitGroups).length,
  "editable sheets.",
);
