import type {RouteStripMark, RouteRow, RouteStop} from "./types.js";
export type RoutePreset = "routeStrip" | "sectionLegend" | "directRoute" | "compareRoutes" | "routeHub";
export function makeRouteStrip(cx: number, cy: number, unit = 1, kind: RoutePreset = "routeStrip"): RouteStripMark {
  const u = (v: number) => +(unit * v).toFixed(4);
  if (kind === "sectionLegend") {
    const stop = (id: string): RouteStop => ({
      id,
      fill: "white",
      below: true,
      caption: {text: "시점\n또는\n종점", fontSize: u(17.5), leading: u(21), dy: u(23)},
    });
    return {
      type: "routeStrip",
      name: "측선 범례",
      x: cx - u(26),
      y: cy - u(32),
      width: u(52),
      strokeWidth: u(1.9),
      fontSize: u(18),
      endRadius: u(3.65),
      stopRadius: u(3),
      line: {strokeWidth: u(1.3), frame: {paddingX: u(9), paddingY: u(5), strokeWidth: u(1)}},
      rows: [{id: "R1", stops: [stop("S1"), stop("S2")]}],
    };
  }
  const empty = kind === "directRoute";
  const rows: RouteRow[] = [];
  const add = (destination: string, via: string[], dist: string[]) => {
    const stops: RouteStop[] = [{id: "S1", label: {text: empty ? "출발" : "A"}}];
    for (const [j, name] of via.entries())
      stops.push({id: "S" + (j + 2), caption: {text: name}, distance: {text: dist[j]}});
    stops.push({id: "S" + (stops.length + 1), label: {text: destination}, distance: {text: dist.at(-1)!}});
    rows.push({id: "R" + (rows.length + 1), stops});
  };
  if (kind === "routeHub") {
    add("(가)", ["나들목 A", "분기점 B"], ["29 km", "22 km", "20 km"]);
    add("(나)", ["나들목 C", "분기점 D"], ["38 km", "36 km", "41 km"]);
    add("(다)", ["휴게소 E", "나들목 F"], ["39 km", "38 km", "43 km"]);
    for (const row of rows) {
      const last = row.stops.at(-1)!;
      row.stops[0].label = last.label;
      delete last.label;
    }
    return {
      type: "routeStrip",
      name: "공통 도착지 경로",
      x: cx - u(214),
      y: cy - u(92),
      width: u(354),
      rowGap: u(92),
      rows,
      hub: {label: {text: "도착"}},
      fontSize: u(20),
      strokeWidth: u(0.94),
    };
  }
  if (empty) add("도착", [], ["30 km"]);
  else if (kind === "compareRoutes") {
    add("(가)", ["나들목 A", "나들목 B"], ["17 km", "39 km", "60 km"]);
    add("(나)", ["나들목 C", "휴게소 A"], ["7.2 km", "57 km", "33 km"]);
    add("(다)", ["나들목 C", "휴게소 B"], ["7.2 km", "27 km", "19 km"]);
  } else add("B", ["경유지 1", "경유지 2"], ["15 km", "24 km", "18 km"]);
  const width = u(empty ? 253 : 390);
  return {
    type: "routeStrip",
    name: empty ? "빈 이동 경로" : rows.length > 1 ? "이동 경로 비교" : "경유지와 구간 거리",
    x: cx - width / 2,
    y: cy - u((rows.length - 1) * 48 - (empty ? 0 : 8)),
    width,
    rows,
    fontSize: u(20),
    rowGap: u(96),
    strokeWidth: u(1.05),
  };
}
