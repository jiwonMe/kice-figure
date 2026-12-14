import {writeFile} from "node:fs/promises";
import {basename, dirname, join, relative, sep} from "node:path";

import type {ComparisonMetrics} from "./compare-reference.js";

export interface GalleryCase {
  id: string;
  reference: string;
  description?: string;
  width: number;
  height: number;
  global: ComparisonMetrics["global"];
}

const escapeTable: Record<string, string> = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"};
const escape = (s: string) => String(s).replace(/[&<>"']/g, ch => escapeTable[ch]);
const modes: Record<string, string> = {original: "원본", render: "재현", overlay: "겹쳐 보기"};

const initialMode = "render";

export async function writeReferenceGallery(root: string, cases: GalleryCase[], filename = "index.html") {
  const directory = join(root, "test-results", "reference");
  const subject = ({"circuits.html":"회로", "science.html":"과탐", "social.html":"사탐", "math.html":"수학"})[filename] ?? "";
  const heading = subject ? subject + " 기출 " + cases.length + "건 원본 대조" : "기출 도판 원본 대조";
  const percent = (v: number | null) => v === null ? "계산 불가" : (v*100).toFixed(2) + "%";
  const url = (file: string) => relative(directory, file).split(sep).map(encodeURIComponent).join("/");
  const options: string[] = [], panels: string[] = [];
  for (const {id, reference, description, width, height, global} of cases) {
    const [title, ...details] = (description || id).trim().split(/\.\s+/u);
    const category = basename(dirname(reference));
    const label = title.replace(/ 도판\.?$/u, "");
    options.push(`<option value="${escape(id)}">${escape(label)} · ${escape(category)}</option>`);
    const result = join(directory, id);
    const images = {original: join(root, reference), render: join(result, "render.png"), overlay: join(result, "overlay.png")};
    const layers = Object.entries(images).map(([mode, path]) =>
      `<img data-mode="${mode}" src="${escape(url(path))}" width="${width}" height="${height}" alt="${escape(label)} ${modes[mode]}" ${mode === initialMode ? "" : "hidden"}>`
    );
    const iou = global.inkIoU == null ? "계산 불가" : global.inkIoU.toFixed(3);
    panels.push(`<section class="case" ${panels.length ? "hidden" : ""}>
      <p class="description">${escape(details.join(". ") || title)}</p>
      <div class="paper">${layers.join("\n")}</div>
      <p class="measure">${width} × ${height} px · 잉크 IoU ${iou} · 회색조 평균 절대 오차 ${global.meanAbsoluteGrayError.toFixed(2)} / 255</p>
      ${subject ? `<p class="measure">1px 이내 잉크 정밀도 ${percent(global.ink.precisionAt1Px)} · 재현율 ${percent(global.ink.recallAt1Px)}</p>` : ""}
      <nav aria-label="도판 파일"><a href="${escape(url(join(root, "examples", "reference", id + ".figure.json")))}">편집용 명세</a>
        <a href="${escape(url(join(result, "portable.svg")))}">배포용 SVG</a>
        <a href="${escape(url(join(result, "figure.svg")))}">텍스트 편집용 SVG</a>
        <a href="${escape(url(join(result, "metrics.json")))}">영역별 측정값</a></nav>
    </section>`);
  }
  const choices = Object.entries(modes).map(([mode, label]) =>
    `<label><input type="radio" name="mode" value="${mode}" ${mode === initialMode ? "checked" : ""}> ${label}</label>`
  );
  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${heading}</title><style>
*{box-sizing:border-box}[hidden]{display:none!important}body{max-width:66rem;margin:0 auto;padding:clamp(1rem,4vw,3rem);font:1rem/1.55 system-ui,sans-serif;color:#222;background:#fafaf9;word-break:keep-all}
h1{margin:0 0 1rem;font-size:1.6rem}header{display:flex;align-items:center;flex-wrap:wrap;gap:.6rem 1.5rem}
select{font:inherit;max-width:100%;background:white;color:#222;padding:.35rem}fieldset{border:0;padding:0;margin:0;display:flex;gap:.7rem}fieldset label{white-space:nowrap;cursor:pointer}
.description{margin:.9rem 0 .6rem}.paper{background:white;border:1px solid #d5d5d5;padding:1rem;overflow:auto}.paper img{max-width:100%;height:auto;display:block;margin:auto}
.key,.measure,nav{font-size:.88rem}.key{margin:.7rem 0;color:#444}.key i{display:inline-block;width:.7em;height:.7em;border-radius:50%;margin:0 .3em 0 .6em}.key i:first-child{margin-left:0}nav{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem}a{color:#104b81}
</style></head><body><main><h1>${heading}</h1>
${subject ? '<p>원본과 잉크 영역이 덜 겹치는 순서로 정렬했습니다. 좌우 방향키로 문항을 바꿀 수 있습니다.</p>' : ''}
<header><select aria-label="비교할 도판">${options.join("\n")}</select><fieldset aria-label="비교 방식">${choices.join("\n")}</fieldset></header>
<p class="key" hidden><i style="background:#d63232"></i>원본이 더 진함 <i style="background:#008a90"></i>재현이 더 진함 <i style="background:#666"></i>두 밝기가 같음</p>
${panels.join("\n")}
</main><script>
const select = document.querySelector("select");
const modes = document.querySelector("fieldset");
const panels = [...document.querySelectorAll(".case")];
function show() {
  const mode = modes.querySelector(":checked").value;
  panels.forEach((panel, index) => { panel.hidden = index !== select.selectedIndex; });
  for (const image of panels[select.selectedIndex].querySelectorAll("img")) image.hidden = image.dataset.mode !== mode;
  document.querySelector(".key").hidden = mode !== "overlay";
}
if (location.hash && [...select.options].some(o => o.value === location.hash.slice(1))) select.value = location.hash.slice(1);
document.addEventListener("keydown", e => {
  if (e.target !== document.body || !["ArrowLeft","ArrowRight"].includes(e.key)) return;
  select.selectedIndex = (select.selectedIndex + (e.key === "ArrowRight" ? 1 : -1) + panels.length) % panels.length;
  show();
});
select.addEventListener("change", show);
modes.addEventListener("change", show);
show();
</script></body></html>\n`;
  const file = join(directory, filename);
  await writeFile(file, html);
  return file;
}
