import {writeFileSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import {poses, poseInfo} from "../../../dist/src/diagrams/presenter/geometry.js";
import {portraitSVG} from "../../../dist/src/diagrams/presenter/svg.js";

const folder = process.argv[2] ?? "test-results/kice-classroom";
mkdirSync(join(folder, "portraits"), {recursive: true});
const people = poses.map((pose, i) => {
  const p = poseInfo(pose);
  const svg = portraitSVG({type: "examPresenter", pose, x: 0, y: 0, height: p.height});
  writeFileSync(join(folder, "portraits", String(i + 1).padStart(2, "0") + "-" + pose + ".svg"), svg);
  return {pose, ...p};
});
const gap = 18;
const teachers = people.filter((p) => p.hand),
  students = people.filter((p) => !p.hand);
const width = teachers.reduce((w, p) => w + p.width + gap, gap);
const ruler = (group, bottom) => {
  const pitch = (width - group.reduce((w, p) => w + p.width, 0)) / (group.length + 1);
  let x = pitch;
  return group.map(({pose, width: w, height: h}) => {
    const m = {type: "examPresenter", x: +x.toFixed(3), y: bottom - h, pose, height: h};
    x += w + pitch;
    return m;
  });
};
const bottom = Math.max(...teachers.map((p) => p.height)) + gap;
const height = bottom + gap * 3 + Math.max(...students.map((p) => p.height));
const marks = [...ruler(teachers, bottom), ...ruler(students, height - gap)];
writeFileSync(
  join(folder, "portraits.figure.json"),
  JSON.stringify(
    {figureVersion: 1, page: {width, height}, description: "교실 인물 삽화 · 교사와 학생 아홉 명", marks},
    null,
    2,
  ) + "\n",
);
const body = marks
  .map((m) => {
    const svg = portraitSVG(m)
      .replace(/<svg [^>]+>/, "")
      .replace("</svg>", "");
    // Keep gradient and layer IDs unique when more than one master is reused.
    return `<g id="${m.pose}" transform="translate(${m.x} ${m.y})">${svg.replaceAll('id="', 'id="' + m.pose + "-").replaceAll("url(#", "url(#" + m.pose + "-")}</g>`;
  })
  .join("\n");
writeFileSync(
  join(folder, "portraits.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n<title>교실 인물 삽화</title>\n${body}\n</svg>\n`,
);
