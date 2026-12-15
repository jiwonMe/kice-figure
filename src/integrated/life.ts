import {gridTable} from "../authoring/table.js";
import {detail, limit} from "./common.js";
import {type Diagram, type Picture, ink, paper, place} from "./picture.js";
import {stamp} from "./trace.js";

const darkBark = ["#292929", "#595959", "#777", "#888", "#999", "#aaa"];
export const darkWing = [ink, "#424242", "#555", "#777", "#aaa", "#ccc"];

export const selection: Diagram = (p, s, n, v) => {
  stamp(p, "bark", "나무껍질", 103, 20, 262, 218, 0, s.bark ? darkBark : undefined);
  stamp(p, "lightMoth", "밝은색 나방", 130, 56, 133, undefined, -8);
  stamp(p, "darkMoth", "어두운색 나방", 202, 122, 134, undefined, 10, darkWing);
  p.leader(160, 75, 93, 53, "밝은색", 18);
  p.leader(308, 173, 381, 156, "어두운색", 18);
  p.label(230, 266, "(가)  나무껍질 위의 나방");
  p.use({type: "columnChart", name: "세대에 따른 형질의 비율", x: 552, y: 208, width: 354, height: 146,
    min: 0, max: 100, barWidth: 49, fontSize: 17, strokeWidth: 1.3, mode: "stacked", arrow: false,
    divisions: 4, grid: true, gridWidth: 0.8, gridDash: [4, 3], gridStroke: "#aaa",
    series: [{id: "dark", label: {text: "어두운색"}, fill: "#666"}, {id: "light", label: {text: "밝은색"}, fill: paper}],
    groups: [{label: {text: "처음"}, values: [{value: s.initial}, {value: 100 - s.initial}]},
      {label: {text: n + "세대"}, values: [{value: v[0]}, {value: 100 - v[0]}]}],
    legend: {x: 118, y: -196, columns: 2, frame: false, swatchWidth: 20, swatchHeight: 14},
    valueTitle: {text: "비율 (%)", dx: 0, dy: -27},
  });
  p.label(722, 266, "(나)  나방의 비율 변화");
  p.target("bark", 69, 12, 334, 233);
  p.target("initial", 568, 53, 153, 180, "y", 146);
  p.target("position", 737, 53, 158, 180, "x", 134);
};

export const population: Diagram = (p, s, t, v) => {
  stamp(p, "forest", "숲과 초지", 25, 145, 503, 89);
  stamp(p, "rabbit", "토끼", 76, 91, 114);
  stamp(p, "fox", "여우", 334, 78, 176);
  p.keepBackground();
  p.label(132, 41, "토끼 " + Math.round(v[0]) + "마리");
  p.label(418, 41, "여우 " + Math.round(v[1]) + "마리");
  p.arrow(199, 126, 317, 126, 2.3);
  p.label(258, 104, "먹이", 17);
  p.label(281, 266, "(가)  먹이 관계");
  const table = gridTable("처음과 현재의 개체 수", [
    ["구분", "토끼", "여우"], ["처음", s.rabbits, s.foxes],
    [detail(t) + "개월 후", Math.round(v[0]), Math.round(v[1])],
  ], 1, 1, 18);
  const m = table.marks[0];
  if (m.type === "table") {
    m.x = 565; m.y = 72;
    m.columns = [{width: 147}, {width: 100}, {width: 100}];
    for (const row of m.rows!) row.height = 44;
    p.use(m);
  }
  p.label(910, 48, "(단위 마리)", 17, "right");
  p.label(741, 266, "(나)  개체 수 변화");
  p.target("rabbits", 55, 21, 145, 184, "y");
  p.target("foxes", 335, 20, 187, 188, "y");
  p.target("growth", 199, 85, 119, 73);
  p.target("position", 564, 70, 347, 153, "x", 347);
};

// The socket and the two substrate halves share the same vertices. The
// triangular alternative cannot occupy the socket, even at full progress.
export function enzymeBody(p: Picture, x: number, y: number) {
  p.part("효소", () => {
    p.path(place("M-41 -15L-25 -15V9H-6L5 -5H26V-15H42C65 -51 99 -10 90 20C115 49 74 84 43 70C16 96 -3 69 -19 72C-55 93 -97 65 -90 37C-107 22 -90 -23 -65 -28Q-49 -33 -41 -15Z", x, y), 1.8, "#d6d6d6");
  });
}
function substrate(p: Picture, x: number, y: number, mismatch: boolean, split: number) {
  p.part("기질과 생성물", () => {
    if (mismatch) {
      p.path(place("M-38 -16V-50H38V-16H25L0 13L-25 -16Z", x, y), 1.8, "#888");
      return;
    }
    p.path(place("M-40 -16V-53H0V-30L-6 -23V8H-24V-16Z", x - split, y), 1.6, "#888");
    p.path(place("M0 -53H41V-16H25V-6H5L-6 8V-23L0 -30Z", x + split, y), 1.6, paper);
  });
}

export const enzyme: Diagram = (p, s, _t, v) => {
  const fit = !s.match && s.catalyst > 0;
  const progress = limit(v[3] / 100);
  const y = 142;
  for (const [i, x] of [157, 480, 803].entries()) {
    if (s.catalyst) enzymeBody(p, x, y);
    else {
      p.line(x - 89, y + 40, x + 89, y + 40, 1, "#999", [5, 4]);
      p.label(x, y + 40, "효소 없음", 18, "center", 5);
    }
    const distance = !i ? 48 : i === 1 ? fit ? 0 : 36 : 47;
    substrate(p, x, y - distance, !!s.match, i === 2 && fit ? 12 + 23 * progress : 0);
    if (!i) {
      p.leader(x - 21, 54, x - 76, 31, "기질", 18);
      if (s.catalyst) p.leader(x - 57, 179, x - 91, 206, "효소", 18);
    }
    if (i === 1 && fit) p.leader(x + 23, 99, x + 53, 55, "결합", 18);
    if (i === 2 && fit) p.label(x, 21, "생성물", 18);
    if (i !== 2) p.arrow(x + 115, 127, x + 202, 127, 2.75);
  }
  p.label(157, 266, "(가)  반응 전");
  p.label(480, 266, fit ? "(나)  효소와 기질의 결합" : "(나)  결합하지 않음");
  p.label(803, 266, "(다)  기질의 전환율 " + detail(v[3]) + " %");
  p.target("match", 64, 16, 170, 101);
  p.target("catalyst", 48, 122, 211, 116, "y", 106);
  p.target("substrate", 393, 28, 190, 163, "y", 139);
  p.target("position", 677, 16, 247, 212, "x", 247);
};
