import {t as tr} from "../i18n/index.js";
import {detail, event, limit, q} from "./common.js";
import type {Model} from "./model.js";

export const systems = {
  quake({distance, depth, pSpeed, sSpeed}) {
    const r = Math.hypot(distance, depth), p = r / pSpeed, s = r / sSpeed;
    const pulse = (u: number, f: number) =>
      u < 0 ? 0 : (Math.sin(2 * Math.PI * f * u) + 0.29 * Math.sin(11.5 * f * u)) * Math.exp(-u / 4);
    return {
      quantities: [q("지진 기록", "상댓값", 2), q("P파 진행 거리", "km"), q("진원 거리", "km"), q("PS시", "s", 2)],
      events: [event(p, "P파 도착"), event(s, "S파 도착")],
      read: t => [0.38 * pulse(t - p, 1.55) + pulse(t - s, 1.1), pSpeed * t, r, s - p],
      note: t => t < p ? tr("두 파가 진원에서 관측소로 전파됩니다.") : t < s ? tr("P파가 먼저 도착했습니다. S파는 아직 도달하지 않았습니다.") :
        tr("두 파의 첫 도착 시각은 {0}초 차이입니다.", detail(s - p, 2)),
    };
  },
  fall({height, speed, gravity}) {
    const hit = Math.sqrt(2 * height / gravity);
    return {
      quantities: [q("A와 B의 높이", "m", 2), q("B의 수평 거리", "m", 2), q("낙하 속력", "m/s", 2), q("낙하 시간", "s", 3)],
      events: [event(0, "동시 출발"), event(hit / Math.SQRT2, "절반 높이"), event(hit, "지면 도착")],
      read(t) {
        const elapsed = Math.min(hit, t);
        return [t >= hit ? 0 : height - gravity * elapsed ** 2 / 2, speed * elapsed, gravity * elapsed, hit];
      },
      note: t => t >= hit ? tr("두 구슬이 동시에 도착했습니다. 속력은 충돌 직전 값입니다.") :
        tr("두 구슬의 수직 운동은 같습니다. 같은 시각에 촬영한 점의 높이를 비교하세요."),
    };
  },
  impact({mass, speed, contact, rebound}) {
    const impulse = (1 + rebound) * mass * speed;
    const max = Math.PI * impulse / (2 * contact / 1000);
    return {
      quantities: [q("힘의 크기", "N"), q("누적 충격량", "N·s", 2), q("수레 속도", "m/s", 2), q("최대 힘", "N")],
      events: [event(30, "접촉 시작"), event(30 + contact / 2, "최대 힘"), event(30 + contact, "접촉 끝")],
      read(t) {
        const phase = limit((t - 30) / contact) * Math.PI;
        const j = impulse * (1 - Math.cos(phase)) / 2;
        return [t <= 30 || t >= 30 + contact ? 0 : max * Math.sin(phase), j, speed - j / mass, max];
      },
      note: (t, v) => t < 30 ? tr("수레가 힘 센서를 향해 움직입니다.") :
        t < 30 + contact ? tr("힘과 시간 그래프 아래의 넓이가 누적 충격량입니다.") :
          tr("충격량은 운동량 변화량의 크기 {0} N·s와 같습니다.", detail(v[1], 2)),
    };
  },
  osmosis({left, right, permeability}) {
    const transfer = 30 * (right - left) / (left + right + 3);
    const k = 0.002 * permeability;
    return {
      quantities: [q("왼쪽 부피", "mL"), q("오른쪽 부피", "mL"), q("왼쪽 농도", "상댓값", 2), q("오른쪽 농도", "상댓값", 2)],
      events: [event(0, "처음 상태"), event(30, "30분 후")],
      read(t) {
        const move = transfer * (1 - Math.exp(-k * t));
        return [60 - move, 60 + move, 60 * left / (60 - move), 60 * right / (60 + move)];
      },
      note: () => !k ? tr("막이 물을 통과시키지 않아 액면이 변하지 않습니다.") :
        !transfer ? tr("두 용액의 농도가 같아 순이동이 없습니다.") :
          transfer > 0 ? tr("물이 오른쪽으로 더 많이 이동합니다. 양쪽의 부피 합은 일정합니다.") :
          tr("물이 왼쪽으로 더 많이 이동합니다. 양쪽의 부피 합은 일정합니다."),
    };
  },
  enzyme({match, catalyst, substrate}) {
    const k = match ? 0 : catalyst / 35;
    const half = Math.log(2) / k;
    return {
      quantities: [q("남은 기질", "상댓값"), q("생성물 쌍", "상댓값"), q("효소", "상댓값"), q("전환율", "%")],
      events: [event(0, "처음 상태"), ...half <= 40 ? [event(half, "절반 전환")] : [], event(40, "관찰 끝")],
      read(t) {
        const remaining = substrate * Math.exp(-k * t);
        return [remaining, substrate - remaining, catalyst, 100 * (1 - remaining / substrate)];
      },
      note: () => !catalyst ? tr("효소가 없어 결합이 일어나지 않습니다.") :
        match ? tr("기질의 모양이 결합 부위와 맞지 않아 결합하지 않습니다.") : tr("기질은 분해되고 효소는 다시 결합에 참여합니다."),
    };
  },
} satisfies Record<string, Model>;
