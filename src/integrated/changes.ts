import {detail, event, q} from "./common.js";
import type {Model} from "./model.js";

export const plates = ["Zn", "Cu"], metals = ["Cu", "Ag", "Zn"], ions = ["Cu²⁺", "Ag⁺", "Zn²⁺"];
export function neutralPoint(acid: number, base: number) {
  return 50 * acid / (acid + base);
}
export const acidity = (excess: number) => excess > 0 ? "산성" : excess < 0 ? "염기성" : "중성";
export const indicator = (excess: number) => excess > 0 ? "노란색" : excess < 0 ? "파란색" : "초록색";

export const changes = {
  selection({bark, initial, pressure}) {
    const fitness = 1 - pressure / 100;
    return {
      quantities: [q("어두운 나방", "%"), q("밝은 나방", "%"), q("어두운 형 생존율", "%", 0), q("밝은 형 생존율", "%", 0)],
      events: [event(0, "처음 집단"), event(10, "10세대"), event(20, "20세대")],
      read(n) {
        const dark = bark ? 1 : fitness, light = bark ? fitness : 1;
        const d = initial * dark ** n, l = (100 - initial) * light ** n;
        return [100 * d / (d + l), 100 * l / (d + l), dark * 100, light * 100];
      },
      note: () => !pressure || initial === 100 || !initial ? "집단에서 두 형질이 차지하는 비율은 일정합니다." :
        (bark ? "어두운색" : "밝은색") + " 나방의 생존율이 높아 그 형질의 비율이 늘어납니다.",
    };
  },
  redox({plate, ion, ions: count}) {
    const possible = plate < ion + 1 && ion !== 2; // Zn reduces Cu²⁺ and Ag⁺, Cu only Ag⁺.
    const perAtom = ion === 1 ? 2 : 1;
    const end = possible ? count / perAtom : 0;
    return {
      quantities: [q("남은 " + ions[ion], "개", 0), q("석출 원자", "개", 0), q("녹은 금속 원자", "개", 0), q("이동한 전자", "개", 0)],
      events: [event(0, "반응 전"), ...possible ? [event(end, "반응 완료")] : []],
      read(n) {
        const consumed = Math.min(end, n);
        return [count - consumed * perAtom, consumed * perAtom, consumed, 2 * consumed];
      },
      note: n => !possible ? "이 조합에서는 금속 이온의 환원이 일어나지 않습니다." :
        n >= end ? ions[ion] + "이 모두 환원되어 더 이상 석출되지 않습니다." :
          plates[plate] + " 원자 1개가 내놓은 전자 2개를 " + ions[ion] + " " + perAtom + "개가 받습니다.",
    };
  },
  neutral({acid, base, initial, loss}) {
    const point = neutralPoint(acid, base);
    return {
      quantities: [q("혼합액 온도", "°C", 2), q("남은 H⁺ 또는 OH⁻", "mmol", 2), q("생성된 물", "mmol", 2), q("방출한 열", "J", 1)],
      events: [event(0, "산만 넣음"), event(point, "중화점"), event(50, "염기만 넣음")],
      read(x) {
        const h = acid * (50 - x), oh = base * x, water = Math.min(h, oh), heat = water * 57;
        return [initial + heat * (1 - loss / 100) / (4.18 * 50), Math.abs(h - oh) < 1e-9 ? 0 : Math.abs(h - oh), water, heat];
      },
      note: (x, v) => v[1] === 0 ? "중화점입니다. H⁺과 OH⁻의 처음 양이 같고 온도가 가장 높습니다." :
        (x < point ? "H⁺" : "OH⁻") + "이 " + detail(v[1], 3) + " mmol 남아 " + (x < point ? "산성" : "염기성") + "을 띱니다.",
    };
  },
  heat({direction, energy, water, leak}) {
    const total = (direction ? -1 : 1) * energy * 1000, r = 0.04, k = leak / 10000;
    const peak = k ? Math.log(r / k) / (r - k) : Infinity;
    return {
      quantities: [q("물의 온도", "°C", 2), q("물의 열량 변화", "J"), q("온도 변화", "°C", 2), q("주위로 나간 열", "J")],
      events: [event(0, "반응 시작"), ...peak <= 300 ? [event(peak, direction ? "최저 온도" : "최고 온도")] : [], event(300, "5분 후")],
      read(t) {
        const heat = total * r / (r - k) * (Math.exp(-k * t) - Math.exp(-r * t)), delta = heat / (4.18 * water);
        return [20 + delta, heat, delta, total * (1 - Math.exp(-r * t)) - heat];
      },
      note: t => t > peak ? "주변과 열을 주고받으며 처음 온도에 가까워집니다." :
        direction ? "반응이 주위의 열을 흡수해 물의 온도가 내려갑니다." : "반응이 열을 방출해 물의 온도가 올라갑니다.",
    };
  },
} satisfies Record<string, Model>;
