import { t } from "../../i18n/index.js";
import type {MotionBody, MotionTrackMark} from "../../physics/mechanics/motion-types.js";
import {choice, ensure, flag, names, numberField, numbers, optional} from "../fields.js";
import {defineTool} from "../model.js";
import {label} from "../plot.js";

function speedText(value: number) {
  const n = Math.abs(value);
  if (Math.abs(Math.round(n * 100) - n * 100) < 1e-8) return Math.round(n * 100) / 100 + " m/s";
  for (let k = 3; k <= 99; k++) {
    const v = n * k;
    if (Math.abs(v - Math.round(v)) < 1e-9) return "\\frac{" + Math.round(v) + "}{" + k + "} m/s";
  }
  return "≒" + Math.round(n * 100) / 100 + " m/s";
}
export function collisionResult([m, n]: number[], [u, v]: number[], e: number) {
  const p = m * u + n * v;
  return [(p - n * e * (u - v)) / (m + n), (p + m * e * (u - v)) / (m + n)];
}
export const collision = defineTool({
  id: "collision",
  title: "두 물체의 충돌 전후",
  subject: "science",
  topic: "물리학",
  description:
    "외부 충격량이 없는 직선 충돌입니다. 오른쪽 속도는 양수입니다. 반발 계수가 0이면 붙고 1이면 탄성 충돌합니다. 모르는 속도는 방향도 숨깁니다.",
  match: /탄성충돌|충돌전|충돌후|운동량보존|반발계수|(?:물체|수레|공이|두공).{0,20}충돌/,
  example:
    "수평면에서 질량 2 kg, 1 kg인 A, B의 충돌 전 속도는 +3 m/s, −3 m/s이다. 반발 계수는 0.5이다. 충돌 후 B의 속도는 묻는 값으로 비워 줘.",
  fields: {
    masses: numbers("왼쪽·오른쪽 질량(kg)", [2, 1], 2, 2),
    velocities: numbers("충돌 전 속도(m/s)", [3, -3], 2, 2),
    restitution: numberField("반발 계수", 0.5, 0, 1),
    names: optional(names("물체 이름", ["A", "B"], 2, 2, 3)),
    display: choice("표시 시점", {before: "충돌 전", after: "충돌 후", both: "전과 후"}, "both"),
    hide: choice("충돌 후 숨길 속도", {none: "없음", left: "왼쪽 물체", right: "오른쪽 물체", both: "두 물체"}, "both"),
    object: choice("물체 모양", {block: "상자", cart: "수레", ball: "공"}, "block"),
    titles: flag("시점 표시", true),
    showMass: flag("질량 표시", true),
  },
  scenario: {hide: "right"},
  draw({masses, velocities, restitution, names, display, hide, object, titles, showMass}) {
    ensure(
      masses.every((m) => m >= 0.01 && m <= 999 && Math.abs(m * 100 - Math.round(m * 100)) < 1e-8),
      t('질량은 0.01~999 kg 범위에서 소수 둘째 자리까지 입력하세요.'),
    );
    ensure(
      velocities.every((v) => Math.abs(v) <= 999 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-8),
      t('속도는 −999~999 m/s 범위에서 소수 둘째 자리까지 입력하세요.'),
    );
    ensure(
      velocities[0] > velocities[1],
      t('두 물체가 가까워져야 합니다. 왼쪽 속도가 오른쪽 속도보다 커야 하며, 왼쪽으로 갈 때는 음수로 적으세요.'),
    );
    const post = collisionResult(masses, velocities, restitution);
    const states = display === "both" ? [false, true] : [display === "after"];
    const length = 608,
      tall = titles ? 131 : 111,
      joined = restitution === 0;
    let approximate = false;
    const marks: MotionTrackMark[] = states.map((after, j) => {
      const title = after ? "충돌 후" : "충돌 전";
      const connected = after && joined;
      const velocitiesNow = after ? post : velocities;
      const bodies: MotionBody[] = velocitiesNow.map((v, i) => {
        const sign = Math.abs(v) < 1e-10 ? 0 : Math.sign(v);
        const show = !after || hide === "none" || (!joined && hide === (i ? "left" : "right"));
        const owns = !connected || i === (sign > 0 ? 1 : 0);
        const width = object === "ball" ? Math.max(57, ...masses.map((m) => String(m).length * 9 + 31)) : 84;
        const position = connected
          ? i
            ? {body: "a", side: "right" as const}
            : length / 2 - width / 2
          : i
            ? length - 146
            : 146;
        const result: MotionBody = {
          id: i ? "b" : "a",
          at: position,
          width,
          height: object === "ball" ? width : 51,
          shape: object === "cart" ? "trolley" : object,
          fill: i ? "#e7e7e7" : "#f9f9f9",
          ...(names[i] && {label: label(names[i], 0, object === "cart" ? -1 : 0)}),
          ...(showMass && {title: label(masses[i] + " kg", 0, undefined, 16)}),
        };
        if (show && owns) {
          const text = speedText(v);
          approximate ||= text.includes("≒");
          if (sign)
            result.arrow = {
              length: sign * 75,
              headSize: 8,
              gap: 17,
              strokeWidth: 1.75,
              label: label(text, 0, text.startsWith("\\") ? -21 : -15, 17),
            };
          else
            result.title = label(
              (showMass ? masses[i] + " kg\n" : "") + "정지",
              0,
              -(result.height! / 2 + (showMass ? 23 : 13)),
              16,
            );
        }
        return result;
      });
      return {
        type: "motionTrack",
        name: title,
        x: 1,
        y: tall * j + 104,
        length,
        fontSize: 18,
        strokeWidth: 1.3,
        bodies,
        ...(titles && {caption: label(title, 0, 16)}),
      };
    });
    return {
      width: length + 2,
      height: tall * states.length,
      marks,
      checks: ["충돌 전 접근 방향 확인", ...(display === "before" ? [] : ["총운동량 보존 · 반발 계수 반영"])],
      warnings: [
        ...(joined && display !== "before" && (hide === "left" || hide === "right")
          ? ["두 물체가 붙어 함께 움직이므로 공통 속도를 숨겼습니다."]
          : []),
        ...(approximate ? ["소수 둘째 자리까지 표시한 근삿값에는 ≒ 기호를 붙였습니다."] : []),
      ],
    };
  },
});
