import type {ToolSpec} from "./spec.js";

const state = (id: string) => ({$state: "/" + id});
const calc = ($calc: string) => ({$calc});
const field = (type: string, id: string, label: string, props: Record<string, unknown> = {}) => ({
  type,
  props: {value: {$bindState: "/" + id}, label, ...props},
});
const slider = (id: string, label: string, min: number, max: number, step = 1) =>
  field("Slider", id, label, {min, max, step});
const shape = (type: string, props: Record<string, unknown>) => ({type, props});

export const dial: ToolSpec = {
  version: 1,
  title: "등분한 원판과 바늘",
  subject: "math",
  description: "칸 수와 출발 번호, 바늘이 가리키는 칸을 바꿔 회전판을 만듭니다. 첫 번째 칸은 12시 방향입니다.",
  root: "root",
  state: {n: 8, first: 1, target: 2, alternate: true, show: true},
  computed: {step: calc("360 / n"), angle: calc("(target-1)*step")},
  elements: {
    root: {type: "Figure", children: ["count", "start", "shade", "toggle", "slot", "paper"]},
    count: slider("n", "칸 수", 3, 16),
    start: field("Integer", "first", "첫 번호", {min: 0, max: 50}),
    shade: field("Toggle", "alternate", "한 칸씩 건너뛰어 음영"),
    toggle: field("Toggle", "show", "바늘 표시"),
    slot: {...slider("target", "바늘이 가리킬 칸", 1, 16), visible: state("show")},
    paper: {type: "Stage", props: {width: 340, height: 340}, children: ["wheel"]},
    wheel: {type: "Group", props: {x: 170, y: 170}, children: ["disk", "needle", "hub"]},
    disk: shape("Radial", {
      name: "회전판",
      radius: 144,
      start: calc("-step/2"),
      fontSize: 22,
      strokeWidth: 1.4,
      depth: 0.79,
      values: {$map: state("n"), value: 1},
      labels: {$map: state("n"), value: calc("i+first")},
      fills: {$if: state("alternate"), then: ["white", "#e3e3e3"], else: ["white"]},
    }),
    needle: {
      ...shape("Arrow", {
        from: [calc("-19*sind(angle)"), calc("19*cosd(angle)")],
        to: [calc("87*sind(angle)"), calc("-87*cosd(angle)")],
        strokeWidth: 4.2,
        headSize: 16,
      }),
      visible: state("show"),
    },
    hub: shape("Circle", {r: 6, fill: "white", strokeWidth: 2.2}),
  },
};
export const ramp: ToolSpec = {
  version: 1,
  title: "두 물체의 운동 비교",
  subject: "science",
  description:
    "처음 속력과 가속 시간으로 같은 방향으로 출발한 두 물체의 속도 변화를 비교합니다. 두 그래프는 축척이 같습니다.",
  root: "root",
  state: {v: 2, t: 4, f: 6, values: true},
  elements: {
    root: {type: "Figure", props: {columns: 2}, children: ["speed", "time", "end", "show", "one", "two"]},
    speed: slider("v", "처음 속력(m/s)", 1, 5),
    time: slider("t", "가속 시간(s)", 1, 6),
    end: slider("f", "나중 속력(m/s)", 6, 12),
    show: field("Toggle", "values", "눈금값 표시"),
    one: {
      type: "motion",
      caption: "(가)",
      props: {
        data: [
          [0, state("v")],
          [state("t"), state("f")],
          [8, state("f")],
        ],
        values: state("values"),
      },
    },
    two: {
      type: "motion",
      caption: "(나)",
      props: {
        data: [
          [0, state("v")],
          [calc("8-t"), state("v")],
          [8, state("f")],
        ],
        values: state("values"),
      },
    },
  },
};
export const markets: ToolSpec = {
  version: 1,
  title: "수요·공급의 이동 비교",
  subject: "social",
  description:
    "동일한 시장에서 가격 기준 이동 폭을 조절해 수요가 증가한 경우와 공급이 증가한 경우를 나란히 비교합니다.",
  root: "root",
  state: {amount: 2, labels: "symbol"},
  elements: {
    root: {type: "Figure", props: {columns: 2}, children: ["move", "marks", "d", "s"]},
    move: slider("amount", "가격 기준 이동 폭", 1, 4, 0.5),
    marks: field("Select", "labels", "초기 균형 눈금", {options: {symbol: "기호", none: "없음", number: "수치"}}),
    d: {
      type: "market",
      caption: "(가)",
      props: {a: 18, b: 2, c: 6, d: 1, shift: "demand", delta: state("amount"), projection: state("labels")},
    },
    s: {
      type: "market",
      caption: "(나)",
      props: {a: 18, b: 2, c: 6, d: 1, shift: "supply", delta: calc("-amount"), projection: state("labels")},
    },
  },
};
export const starterTools = [dial, ramp, markets];
