import {readFileSync} from "node:fs";
import {join} from "node:path";
import type {SourceEntry} from "./inventory.js";

type Crop = {id: string; sub: string; title: string; source: string; page: number; widthMm: number};
const subjects: Record<string, string> = {
  math_common: "수학 공통",
  math_prob: "확률과 통계",
  math_calc: "미적분",
  math_geo: "기하",
  math_sample: "수학 예시문항",
};
export function mathSources(root: string): SourceEntry[] {
  const crops: Crop[] = JSON.parse(readFileSync(join(root, "reference/math/index.json"), "utf8"));
  const papers: Record<string, {url: string}> = JSON.parse(
    readFileSync(join(root, "scripts/math/references/sources.json"), "utf8"),
  );
  return crops.map(({id, sub, title, source, page, widthMm}) => {
    const [yr, term, part, q] = id.split("-");
    const year = Number(yr),
      subject = subjects[part],
      number = Number(q.slice(1));
    if (!subject || !Number.isInteger(number) || !papers[source] || !["JUN", "SEP", "CSAT", "SAMPLE"].includes(term))
      throw Error("Invalid math reference " + id);
    return {
      id,
      scope: "수학",
      subject,
      number,
      year,
      exam: term as SourceEntry["exam"],
      mode: "수학",
      sub,
      placement: "대표",
      code: "math",
      evidence: title,
      paper: papers[source].url + "#page=" + page,
      paperPage: page,
      widthMm,
      file: "math/" + yr + "/" + id + ".png",
    };
  });
}
