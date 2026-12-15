import svgpath from "svgpath";
import type {ContourDrawingMark, DrawingContour} from "../../drawing/contour-types.js";
import type {CurveKnot} from "../../graphics/cubic.js";
import {ellipse} from "../../graphics/projected.js";

/** Centerline trace of examples/illustrations/suspension/vehicle.png.
 * Keep the source pixel coordinates so joints can be compared to the master.
 * Each stroke is one editable contour, with shared edges drawn only once. */
export type VehiclePath = {title: string; d: string; fill?: string; pen: number};
const line = (title: string, d: string, fill?: string, pen = 3.6): VehiclePath => ({title, d, fill, pen});
const glass = "#e6e6e6", trim = "#c8c8c8";
export const shell: VehiclePath[] = [
  line("차체 외곽", "M190 542 C189 457 192 441 220 415 C276 329 410 326 469 420 C493 457 494 492 492 542 L1243 542 C1241 500 1242 458 1270 417 C1329 330 1458 326 1519 417 C1547 457 1549 490 1546 542 C1582 542 1646 537 1657 530 C1677 518 1672 496 1655 480 C1672 454 1668 437 1671 392 C1673 365 1657 365 1657 347 C1651 280 1559 249 1319 235 C1240 167 1131 85 1083 66 C1039 42 951 42 752 43 C531 43 322 56 258 71 C241 75 232 81 228 86 L263 99 C223 135 172 199 142 222 C114 251 118 277 117 327 C117 356 96 366 96 386 L97 446 C89 451 86 489 96 509 C116 543 143 541 190 542Z", "white", 5),
  line("뒤 범퍼", "M98 447 L115 447 C130 448 126 489 164 487 L165 541 C130 539 111 537 96 509 C85 483 92 453 98 447Z", trim),
  line("앞 범퍼", "M1575 499 L1628 499 C1642 499 1648 488 1655 480 C1671 499 1674 519 1657 530 C1641 537 1594 540 1575 542Z", trim),
  line("차체 하단", "M521 499 L1214 499 L1215 541 L521 541Z", trim),
  line("뒤 바퀴 덮개", "M164 541 C148 250 538 248 521 541"),
  line("앞 바퀴 덮개", "M1215 541 C1190 250 1599 248 1575 541"),
  line("뒤 유리", "M145 219 L263 99 L288 107 L198 208 C191 217 177 217 145 219Z", glass),
  line("지붕 이음선", "M288 107 L337 60"),
  line("뒤쪽 창", "M398 220 C344 210 290 201 318 175 C383 100 404 77 462 78Z", glass),
  line("뒷문 유리", "M433 220 C434 195 464 126 487 76 C567 71 704 70 776 71 L788 229 C660 228 510 226 433 220Z", glass),
  line("앞문 유리", "M834 71 C1121 68 1004 55 1224 235 L865 230Z", glass),
  line("앞 유리", "M1075 81 L1096 74 C1155 105 1252 178 1319 235 C1300 242 1289 242 1274 243 C1201 176 1137 124 1075 81Z", glass),
  line("창 아래 선", "M398 220 C468 238 1051 244 1274 243"),
  line("뒷문 뒤쪽", "M398 220 C384 256 397 276 408 332"),
  line("문 가운데", "M805 71 L828 239 C836 297 833 377 833 541"),
  line("앞문 앞쪽", "M1204 217 L1235 244 C1254 274 1252 343 1252 390"),
  line("옆 거울 받침", "M1165 246 L1170 268 C1171 278 1214 278 1212 265 L1205 239Z", "white"),
  line("옆 거울", "M1110 225 C1106 176 1218 174 1211 226 C1211 249 1196 250 1165 250 C1128 250 1110 251 1110 225Z", "white"),
  line("옆 거울 아래 선", "M1110 225 L1210 225", undefined, 2.6),
  line("뒷문 손잡이", "M461 273 L526 273 C542 273 542 292 526 292 L461 292 C447 292 447 273 461 273Z", "white"),
  line("앞문 손잡이", "M874 275 L939 275 C955 275 955 294 939 294 L874 294 C860 294 860 275 874 275Z", "white"),
  line("후미등", "M121 255 C161 253 254 248 240 264 L190 319 C185 325 180 324 117 324 L117 283Z", "#f2f2f2"),
  line("후미등 안쪽", "M118 287 L147 287 L160 314 L179 314 L224 264 L119 264", undefined, 2.8),
  line("뒤 패널", "M201 309 L244 356"),
  line("보닛", "M1287 242 C1321 269 1453 251 1524 290"),
  line("전조등", "M1502 299 C1485 282 1573 293 1645 312 C1650 320 1656 339 1657 351 L1621 351 L1611 357 L1577 357 C1559 357 1547 345 1502 299Z", "#f2f2f2"),
  line("전조등 안쪽", "M1516 298 L1564 342 C1570 349 1583 348 1606 348 L1614 341 L1656 341", undefined, 2.8),
  line("앞 패널", "M1553 347 L1527 377"),
  line("앞 범퍼 홈", "M1601 479 L1614 407 C1616 395 1618 394 1627 394 L1652 394 C1661 394 1661 401 1653 403 L1637 409 L1620 472 C1618 481 1613 479 1601 479Z", glass),
];

// Circularize the generated tire and repeat a single traced opening about
// its hub. This avoids wobble when rotating either wheel independently.
export const tireRadius = 146, rearAxle = 341, frontAxle = 1395;
export const tire = [
  line("타이어", ellipse({x: 0, y: 0}, tireRadius, tireRadius), "#595959", 5),
  line("휠", ellipse({x: 0, y: 0}, 110, 110), "white", 4),
  ...Array.from({length: 5}, (_, i) =>
    line("휠 구멍 " + (i + 1),
      svgpath("M-34 90 C-11 99 11 99 34 90 L5 32 L-5 32Z").rotate(72 * i).round(2).toString(), glass)),
  line("바퀴 축", ellipse({x: 0, y: 0}, 21, 21), "white"),
];

export interface PartPlacement {
  x: number;
  y: number;
  scale: number;
  rotation?: number;
}
export function placePath(path: string, at: PartPlacement): ReturnType<typeof svgpath> {
  return svgpath(path).rotate(at.rotation ?? 0).scale(at.scale).translate(at.x, at.y).round(4);
}

/** Reuse the same artwork as a conventional pen object in the asset library.
 * Only the M/L/C/Z strokes of this master are accepted. */
function contour(p: VehiclePath, at: PartPlacement, group: string, i: number): DrawingContour {
  const knots: CurveKnot[] = [];
  let closed = false;
  const delta = (x: number, y: number) => ({x: +x.toFixed(4), y: +y.toFixed(4)});
  placePath(p.d, at).abs().iterate((s, _, x, y) => {
    if (s[0] === "M" || s[0] === "L") knots.push({x: s[1], y: s[2]});
    else if (s[0] === "C") {
      knots.at(-1)!.out = delta(s[1] - x, s[2] - y);
      knots.push({x: s[5], y: s[6], in: delta(s[3] - s[5], s[4] - s[6])});
    } else if (s[0] === "Z" || s[0] === "z") closed = true;
    else throw new Error("Unexpected car contour: " + s[0]);
  });
  const last = knots.at(-1)!;
  if (closed && last.x === knots[0].x && last.y === knots[0].y) {
    if (last.in) knots[0].in = last.in;
    knots.pop();
  }
  return {
    id: group + "-" + i, group, title: p.title, knots, closed,
    strokeWidth: +(p.pen * at.scale).toFixed(4), ...(p.fill && {fill: p.fill}),
  };
}

export function carPart(paths: VehiclePath[], at: PartPlacement, name: string): ContourDrawingMark {
  return {type: "contourDrawing", name, x: at.x, y: at.y,
    shapes: paths.map((p, i) => contour(p, {...at, x: 0, y: 0}, name, i))};
}

export function makeCar(cx: number, cy: number, unit = 1): ContourDrawingMark {
  const scale = 0.23 * unit;
  const wheel = (x: number, label: string) =>
    tire.map((p, i) => contour(p, {x: x * scale, y: 520 * scale, scale: 0.91 * scale}, label, i));
  return {
    type: "contourDrawing", name: "자동차 옆모습", x: cx - 880 * scale, y: cy - 348 * scale,
    shapes: [
      ...shell.map((p, i) => contour(p, {x: 0, y: 0, scale}, "차체", i)),
      ...wheel(rearAxle, "뒷바퀴"), ...wheel(frontAxle, "앞바퀴"),
    ],
  };
}
