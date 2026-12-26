import {t as tr} from "../i18n/index.js";
import {detail, event, limit, q, range} from "./common.js";
import type {Model} from "./model.js";

// Representative visible lines in air (nm), rounded from the NIST handbook.
export const wavelengths = [[410.17, 434.05, 486.13, 656.28], [447.15, 501.57, 587.56, 667.82, 706.52], [589, 589.6]];
export const elements = ["수소", "헬륨", "나트륨"];
export const lines = (i: number) => i === 3 ? [...wavelengths[0], ...wavelengths[1]] : wavelengths[i];
export const ticks = [0.1, 0.5, 1, 2];

export const foundations = {
  density({metal, edge, water, scale}) {
    const mass = Math.round([8.96, 2.7, 7.87][metal] * edge ** 3 * 100) / 100;
    const step = ticks[scale], read = (x: number) => step * Math.round(x / step + 1e-9);
    return {
      quantities: [q("밀어낸 물의 부피", "mL", 2), q("눈금 읽기", "mL", 1, true), q("질량", "g", 2),
        {...q("측정 밀도", "g/cm³", 2), available: x => x === 100 && read(water + edge ** 3) > read(water)}],
      events: [event(0, "잠기기 전"), event(100, "완전히 잠김")],
      knots: range(Math.ceil((water + edge ** 3) / step)).map(i => 100 * ((i + 0.5) * step - water) / edge ** 3),
      read(x) {
        const displaced = x * edge ** 3 / 100, measured = read(water + displaced), change = measured - read(water);
        return [displaced, measured, mass, x === 100 && change > 0 ? mass / change : 0];
      },
      note: (x, v) => x < 100 ? tr("완전히 잠기면 물체의 부피를 구할 수 있습니다.") :
        v[3] ? tr("질량을 두 눈금의 차로 나누면 밀도가 됩니다.") : tr("두 눈금이 같습니다. 최소 눈금을 더 작게 해 보세요."),
    };
  },
  sampling({frequency, amplitude, rate, bits}) {
    const wave = (x: number) => amplitude * Math.sin(2 * Math.PI * frequency * x);
    // Mid-rise ADC, uniform bins with both polarities represented.
    const bins = 2 ** bits, step = 2 * amplitude / bins;
    return {
      quantities: [q("원래 신호", "V", 2), q("디지털 신호", "V", 2, true), q("절대 오차", "V", 2), q("측정 횟수", "회", 0, true)],
      events: [event(1 / rate, "측정 간격"), event(1 / frequency, "한 주기")],
      knots: range(rate + 1).map(i => i / rate),
      read(t) {
        const i = Math.floor(t * rate + 1e-9);
        const bin = limit(Math.floor((wave(i / rate) + amplitude) / step + 1e-9), 0, bins - 1);
        const v = (bin + 0.5) * step - amplitude;
        return [wave(t), v, Math.abs(v - wave(t)), i + 1];
      },
      note: () => rate <= 2 * frequency ? tr("한 주기에 두 번 이하로 측정해 원래 파형을 구별하기 어렵습니다.") :
        tr("한 주기에 평균 {0}번 측정합니다. 두 점 사이에는 직전 값이 유지됩니다.", detail(rate / frequency)),
    };
  },
  spectrum({source, element, sigma}) {
    const star = lines(source), comparison = lines(element);
    const profile = (nm: number, peaks: number[]) =>
      Math.max(...peaks.map(p => Math.exp(-0.5 * ((nm - p) / sigma) ** 2)));
    return {
      quantities: [q("별빛 세기", "상댓값", 2), q("방출 세기", "상댓값", 2), q("가까운 밝은 선", "nm", 2), q("두 선의 간격", "nm", 2)],
      events: comparison.map(n => event(n, detail(n, 2) + " nm")), knots: star,
      read(x) {
        const nearest = comparison.reduce((a, b) => Math.abs(x - a) <= Math.abs(x - b) ? a : b);
        return [1 - 0.87 * profile(x, star), profile(x, comparison), nearest, Math.min(...star.map(s => Math.abs(s - nearest)))];
      },
      note: (_, v) => v[3] === 0 ? tr("{0} nm의 {1} 방출선이 별빛의 흡수선과 일치합니다.", detail(v[2], 2), tr(elements[element])) :
        tr("{0} nm의 {1} 방출선과 같은 파장에 흡수선이 없습니다.", detail(v[2], 2), tr(elements[element])),
    };
  },
  conductivity({material, gap, area}) {
    const conductance = [6, 0.004, 0.001, 0, 0][material] * area / gap; // mS
    return {
      quantities: [q("전류", "mA", 3), q("전구 소비 전력", "mW", 3), q("시료 양단 전압", "V", 2), q("시료 컨덕턴스", "mS", 3)],
      events: [event(0, "전원 끄기"), event(6, "최대 전압")],
      read(x) {
        const voltage = x / (1 + conductance * 50 / 1000), current = voltage * conductance;
        return [current, current ** 2 * 50 / 1000, voltage, conductance];
      },
      note: x => !x ? tr("전압이 0이므로 전류가 흐르지 않습니다.") : tr([
        "물속의 양이온과 음이온이 반대 방향으로 이동합니다.", "설탕은 물에 녹아도 대부분 분자로 존재합니다.",
        "증류수에는 전류를 운반하는 이온이 매우 적습니다.", "고체 소금의 이온은 격자에 묶여 있습니다.", "고체 설탕에는 자유롭게 움직이는 전하가 거의 없습니다.",
      ][material]),
    };
  },
} satisfies Record<string, Model>;
