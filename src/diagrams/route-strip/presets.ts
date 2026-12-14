import type {RouteStripMark, RouteRow, RouteStop} from "./types.js";
export type RoutePreset = "routeStrip" | "directRoute" | "compareRoutes";
export function makeRouteStrip(cx: number, cy: number, unit = 1, kind: RoutePreset = "routeStrip"): RouteStripMark {
  const u = (v: number) => +(unit * v).toFixed(4);
  const empty = kind === "directRoute";
  const rows: RouteRow[] = [];
  const add = (destination: string, via: string[], dist: string[]) => {
    const stops: RouteStop[] = [{id: "S1", label: {text: empty ? "출발" : "A"}}];
    for (const [j, name] of via.entries())
      stops.push({id: "S" + (j + 2), caption: {text: name}, distance: {text: dist[j]}});
    stops.push({id: "S" + (stops.length + 1), label: {text: destination}, distance: {text: dist.at(-1)!}});
    rows.push({id: "R" + (rows.length + 1), stops});
  };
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
