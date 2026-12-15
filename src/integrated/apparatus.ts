import type {SignalTrace} from "../charts/signal-types.js";
import {metal} from "../graphics/projected.js";
import {ink, pale, paper, type Picture, place, silver} from "./picture.js";
import {limit, range} from "./common.js";
import {vessel} from "./native.js";
import {instrumentDevice} from "./device.js";

// Centerline reconstructions of the image sheets. Keep pivots, lens planes
// and wire terminals in original crop coordinates. Repeated ticks and ribs
// share one pitch, and outline width is independent of the source pixels.
function master(p: Picture, x: number, y: number, k: number) {
  const path = (d: string, fill?: string | typeof metal, sw = 1.25) => p.path(place(d, x, y, k), sw, fill);
  const oval = (a: number, b: number, w: number, h: number, fill = paper, sw = 1.15) =>
    p.oval(x + k * a, y + k * b, k * w, k * h, fill, sw);
  return {path, oval};
}

export function camera(p: Picture, x: number, y: number, w: number) {
  p.component("고속 카메라", inner => cameraParts(inner, x, y, w));
}
function cameraParts(p: Picture, x: number, y: number, w: number) {
  const {path, oval} = master(p, x, y, w / 342);
  p.part("삼각대", () => {
    path("M96 174H162V195H96ZM104 195H145V218H104ZM70 218H166V237H70Z", metal);
    path("M85 236L1 428L18 436L108 245L148 450L169 449L140 241L249 429L268 420L155 230Z", pale);
    path("M81 227L29 230Q18 225 25 213L85 203ZM162 201H182V222H162Z", "#aaa", 1);
    path("M31 355l23 10-8 19-23-10ZM130 361l28-5 3 20-28 5ZM209 354l23-13 11 18-25 12Z", silver);
  });
  p.part("카메라 본체", () => {
    path("M34 60Q38 43 57 43L99 40L111 13L165 8L201 31L212 96L198 164L131 179L57 171Q30 168 30 149Z", silver);
    path("M40 55L104 58L115 23L163 21L199 35L149 44L135 71L41 74ZM55 34H100V51H55Z", pale);
    oval(77, 33, 23, 6, paper);
    path("M41 79L117 84L121 164L55 159Q41 158 41 145Z", "#bbb", 0.95);
    oval(118, 66, 11, 7);
    oval(153, 119, 25, 56, "#888");
  });
  p.part("렌즈", () => {
    path("M155 70L213 67L248 63L307 74V177L239 170L210 157L155 161Q130 117 155 70Z", pale);
    path("M218 67L255 64Q227 108 242 171L208 164Q190 112 218 67Z", "#aaa");
    path("M175 69Q150 105 171 160M185 69Q162 110 180 159M248 65Q221 106 234 168M263 67Q235 117 248 171", undefined, 1);
    oval(305, 124, 35, 53, silver);
    oval(309, 124, 26, 45, "#777");
    oval(313, 123, 19, 38, paper);
  });
}

const meterScale = 0.406;
export const meterDevice = instrumentDevice({id: "labMeter", title: "검류계", width: 176, height: 151,
  label: "지침 위치", min: -1, max: 1, step: 0.01, initial: 0}, meterParts);
export function meter(p: Picture, x: number, y: number, angle: number, name = "검류계") {
  meterDevice.place(p, x, y, angle, name);
  return [x + 80 * meterScale, x + 327 * meterScale, y + 297 * meterScale];
}
function meterParts(p: Picture, angle: number) {
  const k = meterScale, {path, oval} = master(p, 0, 0, k);
  const cx = 210 * k, cy = 212 * k;
  p.part("눈금과 단자", () => {
    path("M20 341H63V371H20ZM343 341H386V371H343Z", "#999");
    path("M18 41L52 5H389Q408 5 410 23L431 295L400 352L372 66Z", silver);
    path("M20 43L51 6H398L380 38Z", pale);
    path("M21 50Q22 30 44 30H365Q385 30 386 51L403 333Q404 354 383 354H23Q2 354 3 333Z", "#ddd", 1.5);
    path("M36 62Q37 44 55 44H348Q369 44 370 61L377 221Q377 243 357 243H52Q29 243 29 223Z", paper);
    const point = (a: number, r: number) => [cx + r * k * Math.sin(a), cy - r * k * Math.cos(a)];
    let d = "M" + point(-1.01, 143) + "A" + [143 * k, 143 * k] + " 0 0 1 " + point(1.01, 143);
    for (let i = -12; i <= 12; i++) d += "M" + point(i * 0.084, 143) + "L" + point(i * 0.084, i % 4 ? 132 : 122);
    p.path(d, 1.08);
    for (const u of [80, 327]) {
      oval(u, 310, 25, 8, "#aaa");
      path("M" + [u - 15, 271] + "v36q15 11 30 0v-36Z", metal);
      oval(u, 271, 15, 6, ink);
    }
    for (const u of [29, 379]) oval(u, 329, 6, 6, pale, 1);
  });
  p.part("지침", () => {
    const a = limit(angle, -1, 1) * 1.01;
    p.line(cx, cy, cx + 55 * Math.sin(a), cy - 55 * Math.cos(a), 2.05);
    p.dot(cx, cy, 4, "#777", 1.25);
  });
}

export function scope(p: Picture, x: number, y: number, w: number, trace: SignalTrace,
  end: number, min: number, max: number) {
  return p.component("오실로스코프", inner => scopeParts(inner, x, y, w, trace, end, min, max));
}
function scopeParts(p: Picture, x: number, y: number, w: number, trace: SignalTrace,
  end: number, min: number, max: number) {
  const k = w / 448, {path, oval} = master(p, x, y, k);
  p.part("기록 장치", () => {
    path("M27 315H66V339H27ZM354 315H393V339H354Z", "#999");
    path("M5 50L56 5H427Q444 4 444 24V257L402 320Z", silver);
    path("M6 50L56 5H432L396 50Z", pale);
    p.rect(x + 3, y + 48 * k, 399 * k, 271 * k, "#ddd", 1.55, 6);
    p.rect(x + 24 * k, y + 73 * k, 269 * k, 219 * k, silver, 1.1, 6);
    p.rect(x + 36 * k, y + 84 * k, 247 * k, 197 * k, paper, 1.25, 5);
    for (const j of [108, 177, 238]) {
      oval(349, j, 24, 24, "#999"); oval(349, j - 3, 19, 19);
      path("M349 " + (j - 3) + "l6 -17");
    }
    for (const a of [322, 352]) oval(a, 281, 8, 8, "#555");
    for (let i = 0; i < 5; i++) path("M414 " + (88 + i * 17) + "l21 -23", undefined, 1.2);
    let grid = "";
    for (const i of range(9)) grid += "M" + [48 + 28 * i, 98] + "v168";
    for (const i of range(7)) grid += "M48 " + (98 + 28 * i) + "h224";
    p.path(place(grid, x, y, k), 0.8, undefined, "#bbb");
    p.path(place("M48 182h224", x, y, k), 1, undefined, "#777");
    const unit = 162 * k / (max - min);
    p.use({type: "signalPlot", name: "화면 파형", x: x + 48 * k, y: y + 101 * k + max * unit,
      xAxis: {max: end, unit: 224 * k / end, hidden: true},
      yAxis: {min, max, unit, hidden: true}, series: [trace], strokeWidth: 1.85});
  });
  return [x + 322 * k, x + 352 * k, y + 281 * k];
}

export function beaker(p: Picture, x: number, base: number, width: number, height: number,
  level: number, fill = "#d9d9d9") {
  vessel(p, "비커", {kind: "beaker", x, y: base - height, width, height, level, fill,
    depth: width * 0.105, wall: width * 0.024});
  return base - height * level;
}

export const thermometerDevice = instrumentDevice({id: "labThermometer", title: "온도계", width: 18, height: 177,
  label: "온도 (℃)", min: 0, max: 45, step: 0.1, initial: 25}, thermometerParts);
export function thermometer(p: Picture, x: number, y: number, temperature: number) {
  thermometerDevice.place(p, x - 9, y, temperature);
}
function thermometerParts(p: Picture, temperature: number) {
  const x = 9, y = 0, h = 168, bottom = y + h;
  p.part("온도계", () => {
    p.rect(x - 6, y, 12, h, paper, 1.35, 6);
    for (let j = 0; j <= 30; j++) {
      const top = y + 10 + (h - 22) * j / 30;
      p.line(x + 6, top, x + (j % 5 ? 3 : 1), top, 0.8);
    }
  });
  p.part("액주와 구부", () => {
    p.line(x - 1, bottom - 12 - temperature / 45 * (h - 22), x - 1, bottom, 3.3, "#444");
    p.dot(x, bottom, 8.5, "#aaa", 1.3);
    p.dot(x, bottom, 5.7, "#555", 0);
  });
}
export function temperatureDetail(p: Picture, cx: number, cy: number, temperature: number) {
    const low = Math.floor(temperature) - 2;
    const top = cy - 67, x = cx - 30;
    p.part("확대 눈금", () => {
        p.rect(x - 7, top - 8, 14, 150, paper, 1.3, 2);
        const tip = top + 130 - (temperature - low) * 26;
        p.rect(x - 3, tip, 6, top + 140 - tip, "#444", 0);
        p.line(x - 22, tip, x + 52, tip, 1.2, ink, [4, 3]);
        for (let j = 0; j <= 25; j++) {
            const y = top + 130 - 5.2 * j;
            p.line(x + 9, y, x + (j % 5 ? 16 : 24), y, 1);
            if (!(j % 5))
                p.label(x + 29, y, String(low + j / 5), 16, "left");
        }
        p.label(cx + 29, cy - 76, "℃", 17);
    });
}
