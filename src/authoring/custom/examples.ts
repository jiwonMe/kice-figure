import {observations} from "../science/observations.js";
import {editablePreset} from "./derive.js";
import type {ToolSpec} from "./spec.js";

const state = (id: string) => ({$state: "/" + id});
const calc = ($calc: string) => ({$calc});
const field = (type: string, id: string, label: string, props: Record<string, unknown> = {}) => ({
  type,
  props: {value: {$bindState: "/" + id}, label, ...props},
});
const slider = (id: string, label: string, min: number, max: number, step = 1) =>
  field("Slider", id, label, {min, max, step, integer: Number.isInteger(step)});
const shape = (type: string, props: Record<string, unknown>) => ({type, props});

export const dial: ToolSpec = {
  version: 1,
  title: "숫자 회전판",
  subject: "math",
  description: "첫 번째 칸은 12시 방향입니다. 바늘은 시계 방향으로 칸을 셉니다.",
  root: "root",
  state: {n: 8, first: 1, target: 2, shading: "even", show: true},
  computed: {step: calc("360 / n"), angle: calc("(target-1)*step")},
  elements: {
    root: {type: "Figure", children: ["count", "start", "shade", "toggle", "slot", "paper"]},
    count: slider("n", "칸 수", 3, 16),
    start: field("Integer", "first", "첫 번호", {min: 0, max: 50}),
    shade: field("Select", "shading", "칸 음영", {options: {none: "없음", odd: "홀수 칸", even: "짝수 칸"}}),
    toggle: field("Toggle", "show", "바늘 표시"),
    slot: {
      ...field("Slider", "target", "바늘이 가리킬 칸", {min: 1, max: state("n"), step: 1, integer: true}),
      visible: state("show"),
    },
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
      fills: {
        $if: {$state: "/shading", eq: "odd"},
        then: ["#e3e3e3", "white"],
        else: {$if: {$state: "/shading", eq: "even"}, then: ["white", "#e3e3e3"], else: ["white"]},
      },
    }),
    needle: {
      ...shape("Arrow", {
        name: "바늘",
        from: [calc("-19*sind(angle)"), calc("19*cosd(angle)")],
        to: [calc("87*sind(angle)"), calc("-87*cosd(angle)")],
        strokeWidth: 4.2,
        headSize: 16,
      }),
      visible: state("show"),
    },
    hub: shape("Circle", {name: "중심축", r: 6, fill: "white", strokeWidth: 2.2}),
  },
};
export const ramp: ToolSpec = {
  version: 1,
  title: "두 물체의 운동 비교",
  subject: "science",
  description:
    "처음 속력과 가속 시간으로 같은 방향으로 출발한 두 물체의 속도 변화를 비교합니다. 두 그래프는 축척이 같습니다.",
  root: "root",
  state: {v: 2, t: 4, f: 8, values: true},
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
        ceiling: 12,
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
        ceiling: 12,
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
export const lensPair: ToolSpec = {
  version: 1,
  title: "렌즈 장치와 광선 비교",
  subject: "science",
  description: "물체 거리를 바꾸면 (가)의 장치와 (나)의 상이 함께 바뀝니다. 거리는 cm 단위입니다.",
  root: "root",
  state: {distance: 25, profile: "convex", labels: true, foci: true},
  elements: {
    root: {type: "Figure", props: {columns: 2}, children: ["lens", "distance", "labels", "foci", "setup", "answer"]},
    lens: field("Select", "profile", "렌즈", {options: {convex: "볼록 렌즈", concave: "오목 렌즈"}}),
    distance: slider("distance", "물체 거리 (cm)", 15, 40),
    labels: field("Toggle", "labels", "이름 표시"),
    foci: field("Toggle", "foci", "초점 표시"),
    setup: {
      type: "thinLens",
      caption: "(가)",
      props: {
        profile: state("profile"),
        focal: 10,
        distance: state("distance"),
        view: "setup",
        labels: state("labels"),
        foci: state("foci"),
      },
    },
    answer: {
      type: "thinLens",
      caption: "(나)",
      props: {
        profile: state("profile"),
        focal: 10,
        distance: state("distance"),
        view: "rays",
        labels: state("labels"),
        foci: state("foci"),
      },
    },
  },
};
export const swingPair: ToolSpec = {
  version: 1,
  title: "두 진자의 최대각 비교",
  subject: "science",
  description:
    "줄 길이가 같은 두 진자입니다. 양쪽 추를 원호를 따라 끌면 최대각이 달라집니다. Shift를 누르면 5°씩 맞춥니다.",
  root: "root",
  state: {first: 30, second: 50, angleLabel: "value", at: "left", arrow: false},
  elements: {
    root: {type: "Figure", props: {columns: 2}, children: ["a", "b", "label", "position", "motion", "one", "two"]},
    a: slider("first", "(가) 최대각(°)", 15, 65),
    b: slider("second", "(나) 최대각(°)", 15, 65),
    label: field("Select", "angleLabel", "최대각 표시", {options: {value: "각도", symbol: "θ", none: "없음"}}),
    position: field("Select", "at", "추의 위치", {options: {left: "왼쪽 끝", center: "최저점", right: "오른쪽 끝"}}),
    motion: field("Toggle", "arrow", "진행 방향 표시"),
    one: {
      type: "swing",
      caption: "(가)",
      props: {
        angle: state("first"),
        at: state("at"),
        angleLabel: state("angleLabel"),
        arrow: state("arrow"),
        letters: ["A", "B", "C"],
        heightLabel: "",
      },
    },
    two: {
      type: "swing",
      caption: "(나)",
      props: {
        angle: state("second"),
        at: state("at"),
        angleLabel: state("angleLabel"),
        arrow: state("arrow"),
        letters: ["P", "Q", "R"],
        heightLabel: "",
      },
    },
  },
};
export const measurement = editablePreset(observations);
export const linkedPresets = {
  measurementChart: measurement,
  numberDial: dial,
  motionComparison: ramp,
  marketComparison: markets,
  lensComparison: lensPair,
  swingComparison: swingPair,
};
export type LinkedPreset = keyof typeof linkedPresets;
export function isLinkedPreset(id: string): id is LinkedPreset {
  return Object.hasOwn(linkedPresets, id);
}
export const starterTools = Object.values(linkedPresets);
