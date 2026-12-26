import {t as tr} from "../i18n/index.js";
import {detail, event, integrate, q, range} from "./common.js";
import type {Model} from "./model.js";

export const sigma = 5.670374419e-8;
export const surfaceRadiation = (celsius: number) => sigma * (273.15 + celsius) ** 4;
export const daylight = (hour: number, cloud: number) =>
  800 * Math.max(0, Math.sin((hour - 6) * Math.PI / 12)) * (1 - cloud / 100);

export const energy = {
  population({rabbits, foxes, growth}) {
    const dt = 0.05;
    const series = integrate([rabbits, foxes], ([x, y]) => [
      x * (growth / 100 - 0.02 * y), y * (0.003 * x - 0.18),
    ], dt, 1440);
    function peak(i: number) {
      const index = series.states.findIndex((a, k, states) => k && k < states.length - 1 &&
        states[k - 1][i] < a[i] && a[i] >= states[k + 1][i]);
      return index < 0 ? 0 : dt * index;
    }
    const first = peak(0), second = peak(1);
    return {
      quantities: [q("토끼", "마리", 0), q("여우", "마리", 0), q("토끼 증감", "마리/월"), q("여우 증감", "마리/월")],
      events: first === second ? [] : [event(first, "토끼 정점"), event(second, "여우 정점")].sort((a, b) => a.at - b.at),
      read(t) {
        const [x, y] = series.read(t);
        return [x, y, x * (growth / 100 - 0.02 * y), y * (0.003 * x - 0.18)];
      },
      note: (_, v) => tr("토끼는 {0}, 여우는 {1} 상태입니다.", tr(trend(v[2])), tr(trend(v[3]))),
    };
  },
  climate({solar, albedo, absorptivity}) {
    const absorbed = solar * (1 - albedo / 100), fraction = 1 - absorptivity / 200;
    const balance = (absorbed / (fraction * sigma)) ** 0.25 - 273.15;
    const outgoing = (c: number) => fraction * surfaceRadiation(c);
    // A single radiatively equilibrated atmospheric layer above a mixed surface.
    const series = integrate([15], ([c]) => [(absorbed - outgoing(c)) * 31557600 / 2.1e8], 0.1, 600);
    return {
      quantities: [q("지표 온도", "°C"), q("순복사", "W/m²", 2), q("우주로 방출", "W/m²"), q("평형 온도", "°C")],
      events: [event(0, "처음 상태"), event(60, "60년 후")],
      read(t) {
        const [c] = series.read(t);
        return [c, absorbed - outgoing(c), outgoing(c), balance];
      },
      note: (_, v) => Math.abs(v[1]) < 0.01 ? tr("흡수와 방출이 거의 같아 지표 온도가 일정합니다.") :
        v[1] > 0 ? tr("흡수하는 에너지가 더 많아 지표 온도가 올라갑니다.") : tr("방출하는 에너지가 더 많아 지표 온도가 내려갑니다."),
    };
  },
  induction({release, turns, pole, stack}) {
    const height = release / 100, g = 9.8, width = 0.045;
    const crossing = Math.sqrt(2 * height / g);
    // Flux per turn in µWb. The rate is analytic, independent of the frame rate.
    const read = (t: number): [number, number, number, number] => {
      const z = height - g * t * t / 2;
      const flux = (pole ? -1 : 1) * 24 * stack * Math.exp(-0.5 * (z / width) ** 2);
      const emf = -turns * flux * z * g * t / (width ** 2 * 1000); // mV
      return [emf / 20, flux, emf, 100 * z];
    };
    function peak(a: number, b: number) {
      for (let i = 0; i < 36; i++) {
        const lo = (2 * a + b) / 3, hi = (a + 2 * b) / 3;
        if (Math.abs(read(lo)[0]) > Math.abs(read(hi)[0])) b = hi;
        else a = lo;
      }
      return (a + b) / 2;
    }
    return {
      quantities: [q("유도 전류", "mA", 2), q("자기 선속", "µWb", 2), q("유도 기전력", "mV"), q("중심 기준 높이", "cm")],
      events: [event(peak(0, crossing), "진입 극값"), event(crossing, "중심 통과"), event(peak(crossing, 0.4), "이탈 극값")],
      read,
      note: (t, v) => Math.abs(t - crossing) < 1e-6 ? tr("코일 중심에서 선속의 변화율이 0이 되어 전류의 방향이 바뀝니다.") :
        Math.abs(v[0]) < 0.005 ? tr("자기 선속의 변화가 작아 전류가 거의 흐르지 않습니다.") :
          t < crossing ? tr("자석이 다가오면서 자기 선속의 크기가 커집니다.") : tr("자석이 멀어지면서 반대 방향의 전류가 흐릅니다."),
    };
  },
  power({sun, wind, panel, turbine}) {
    const a = sun * panel / 100, b = wind * turbine / 100;
    return {
      quantities: [q("태양광 발전량", "kWh", 2), q("풍력 발전량", "kWh", 2), q("태양광 손실", "kWh", 2), q("풍력 손실", "kWh", 2)],
      events: [event(1, "1시간 후"), event(8, "8시간 후")],
      read: t => [t * a, t * b, t * (sun - a), t * (wind - b)],
      note: () => tr("1시간마다 태양광은 {0} kWh, 풍력은 {1} kWh를 생산합니다.", detail(a, 3), detail(b, 3)),
    };
  },
  light({threshold, interval, cloud, power}) {
    const minutes = range(Math.floor(1440 / interval) + 1).map(i => i * interval);
    const lux = minutes.map(m => daylight(m / 60, cloud));
    const on = lux.map(x => x < threshold);
    const elapsed = [0];
    const events = [];
    for (let i = 1; i < minutes.length; i++) {
      elapsed.push(elapsed[i - 1] + (on[i - 1] ? interval : 0));
      if (on[i] !== on[i - 1]) events.push(event(minutes[i] / 60, on[i] ? "점등" : "소등"));
    }
    return {
      quantities: [q("센서 측정값", "lx", 0, true), q("사용 전력량", "Wh"), q("실제 조도", "lx", 0), q("점등 시간", "h", 2)],
      events, knots: minutes.map(m => m / 60),
      read(t) {
        const i = Math.floor(t * 60 / interval + 1e-9);
        const hours = (elapsed[i] + (on[i] ? t * 60 - minutes[i] : 0)) / 60;
        return [lux[i], hours * power, daylight(t, cloud), hours];
      },
      note: (_, v) => v[0] < threshold ? tr("직전 측정값이 기준보다 낮아 가로등이 켜져 있습니다.") :
        tr("직전 측정값이 기준 이상이어서 가로등이 꺼져 있습니다."),
    };
  },
} satisfies Record<string, Model>;

function trend(n: number) { return Math.abs(n) < 0.01 ? "정체" : n > 0 ? "증가" : "감소"; }
