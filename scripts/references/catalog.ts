import {mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {scienceFormats} from "../../src/science-formats.js";
import {primarySources, referenceInventory, type SourceEntry} from "./inventory.js";

const groups = [
  {label: "수학", path: "math", subjects: ["math_common","math_prob","math_calc","math_geo","math_sample"]},
  {
    label: "과학탐구",
    path: "science",
    subjects: ["physics1", "physics2", "chem1", "chem2", "biology1", "biology2", "earth1", "earth2"],
  },
  {
    label: "사회탐구",
    path: "social",
    subjects: ["hangukji", "segyeji", "dongasa", "segyesa", "kyungje", "jungchi", "sahoe", "saengwun", "yulli"],
  },
];
const exams = {JUN: "6월", SEP: "9월", CSAT: "수능", SAMPLE: "예시문항"};
const names: Record<string, string> = {
  ...scienceFormats,
  mathDiagram: "수학 작도",
  circuit: "회로도",
  koreaMap: "한국 지도",
  worldMap: "세계 지도",
  table: "표",
  plotSeries: "좌표 그래프",
  interval: "구간",
  pointLinks: "점과 연결선",
  barSeries: "막대그래프",
  ordinalCube: "순위 큐브",
  nodeLink: "연결망",
  radialDiagram: "방사형 도식",
  tetrahedralNet: "정사면체 전개도",
  plateauSeries: "계단 그래프",
  sectorPattern: "부채꼴",
  timeline: "연표",
  pointCloud: "산점도",
  orbitalBoxes: "오비탈 상자",
  setDiagram: "집합",
};

type Item = {type: string; marks?: Item[]};
function formats(marks: Item[]) {
  const found = new Set<string>();
  function collect(items: Item[]) {
    for (const m of items) {
      if (Object.hasOwn(names, m.type)) found.add(names[m.type]);
      if (m.type === "group") collect(m.marks ?? []);
    }
  }
  collect(marks);
  return [...found].join(" · ") || "기본 도형·글자";
}

const subject = (r: SourceEntry) => r.id.split("-")[2];
const byDate = (a: SourceEntry, b: SourceEntry) =>
  b.year - a.year ||
  ["CSAT", "SEP", "JUN", "SAMPLE"].indexOf(a.exam) - ["CSAT", "SEP", "JUN", "SAMPLE"].indexOf(b.exam) ||
  a.number - b.number ||
  (a.id < b.id ? -1 : Number(a.id > b.id));
const escape = (s: string) => s.replaceAll("|", "\\|").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const linkPath = (s: string) =>
  s
    .normalize()
    .replaceAll("\\", "/")
    .replace(/[ %#?()]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
const header = "<!-- npm run catalog:build -->\n";
const editor = "https://kice-figure.vercel.app/";

export function buildCatalog(root: string) {
  const {rows, fixtures, examples, ids, original} = referenceInventory(root);
  const index = primarySources(rows);
  const entries = [...index.values()].sort(byDate);
  const details = new Map<string, string>();
  const pages = new Map<string, string>();
  for (const id of ids) {
    const r = index.get(id);
    if (!r) throw Error("Unindexed figure: " + id);
    const json = id + ".figure.json";
    const types = formats(JSON.parse(readFileSync(join(fixtures, json), "utf8")).marks ?? []);
    const svg = examples.has(id + ".svg") ? " · [SVG](../../reference/" + id + ".svg)" : "";
    const files = "[JSON](../../reference/" + json + ") · [원본](../../../" + linkPath(original(r)) + ")" + svg;
    const actions = "[편집](" + editor + "?figure=" + id + ") · [백지](" + editor + "?recreate=" + id + ")";
    details.set(id, [escape(r.sub), types, actions, files].join(" | "));
  }
  const ready = (row: SourceEntry) => details.has(row.id);
  const maps = new Set(rows.filter((r) => r.scope === "사탐" && r.code === "map").map((r) => r.id));
  const geography = entries.filter((r) => maps.has(r.id));
  const path = "catalog/social/maps.md";
  const legend =
    "**편집**을 누르면 기출 도판이 새 작업 탭에 열립니다. **백지**를 누르면 같은 크기의 빈 도판 옆에 원본을 띄웁니다.";
  const main = [
    header,
    "# 편집 가능한 기출 도판",
    "",
    legend,
    "",
    "기출 " +
      entries.length +
      "개 중 " +
      ids.length +
      "개를 편집할 수 있습니다. [사회탐구 지도·공간 분포 " +
      geography.filter(ready).length +
      "개](" +
      path +
      ")를 한눈에 보거나 과목별로 찾아보세요.",
    "",
    "같은 도판이 여러 유형에 속해도 한 번만 셉니다. 학년도, 시험, 문항 번호, 문항 안의 자료 순서로 구분합니다. F는 그림, T는 표입니다.",
  ];
  const total = (rows: SourceEntry[]) => rows.filter(ready).length + " / " + rows.length;
  let count = 0;
  const mapIndex = [
    header,
    "# 사회탐구 지도·공간 분포",
    "",
    "[과목 목록](../../README.md) · " + total(geography) + "개 편집 가능",
    "",
    "지도와 함께 쓰인 표와 그래프 등 보조 분류를 포함합니다. " + legend,
  ];
  function list(out: string[], title: string, items: SourceEntry[], withYear: boolean) {
    if (!items.length) return;
    out.push(
      "",
      "## " + title,
      "",
      "| 시험 | 문항 | 유형 | 주요 요소 | 에디터 | 파일 |",
      "| --- | --- | --- | --- | --- | --- |",
    );
    for (const r of items) {
      const row = [
        (withYear ? r.year + " " : "") + exams[r.exam],
        r.number + "번 " + r.id.split("-").at(-1),
        details.get(r.id),
      ];
      out.push("| " + row.join(" | ") + " |");
    }
  }
  for (const group of groups) {
    const all = entries.filter((r) => group.subjects.includes(subject(r)));
    count += all.length;
    main.push("", "## " + group.label, "", "| 과목 | 편집 가능 / 전체 |", "| --- | ---: |");
    for (const code of group.subjects) {
      const items = all.filter((r) => subject(r) === code);
      const title = items[0].subject;
      const url = "catalog/" + group.path + "/" + code + ".md";
      main.push("| [" + title + "](" + url + ") | " + total(items) + " |");
      const out = [
        header,
        "# " + title,
        "",
        "[과목 목록](../../README.md) · " + total(items) + "개 편집 가능",
        "",
        legend,
      ];
      const examples = items.filter(ready);
      if (!examples.length) out.push("", "아직 편집 가능한 도판이 없습니다.");
      for (const year of new Set(examples.map((r) => r.year)))
        list(
          out,
          year + "학년도",
          examples.filter((r) => r.year === year),
          false,
        );
      pages.set(url, out.join("\n") + "\n");
      list(
        mapIndex,
        title,
        examples.filter((r) => maps.has(r.id)),
        true,
      );
    }
    main.push("| 합계 | " + total(all) + " |");
  }
  if (count !== index.size) throw Error("Check subject codes in the catalog");
  main.push(
    "",
    "## 파일과 도구",
    "",
    "- [편집기에서 새로 그리기](" +
      editor +
      "?new) · [지도 사용법](../docs/maps.md) · [프로젝트 길잡이](../docs/project-layout.md)",
    "- [기출 원본 분류](../reference/index.html)와 [저장된 도판](reference)은 파일 이름에 같은 기출 ID를 씁니다.",
    "- 예제를 추가한 뒤 `npm run catalog:build`로 목차를 갱신합니다. `npm run catalog:check`는 내용과 링크 대상을 확인합니다.",
  );
  pages.set(path, mapIndex.join("\n") + "\n");
  pages.set("README.md", main.join("\n") + "\n");
  return pages;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL("../", import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
  const check = process.argv.includes("--check");
  const pages = buildCatalog(root);
  for (const [rel, text] of pages) {
    const target = join(root, "examples", rel);
    if (check) {
      if (readFileSync(target, "utf8") !== text) throw Error("Run npm run catalog:build to refresh examples/" + rel);
    } else {
      mkdirSync(dirname(target), {recursive: true});
      writeFileSync(target, text);
    }
  }
  console.log(check ? "Verified" : "Wrote", pages.size, "catalog pages");
}
