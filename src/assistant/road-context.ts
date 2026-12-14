import type {MapObject} from "../maps/map-places.js";
import type {City} from "../maps/world-cities.js";
import type {KoreaMapMark} from "../maps/korea-map.js";
import type {MapRoute} from "../maps/world-types.js";
import {formatSequence} from "../maps/map-edit.js";

export const roadRequest =
  /고속국도|고속도로|철도노선|철도망|고속철도|철길|철도지도|간선도로|도로망|도로노선|경부선|경인선|호남선|경의선|영동선|교통로|철도경로|침목|ktx노선/;
export const domesticLine =
  /경부(?:선|고속)|경인(?:선|고속)|서해안고속|호남(?:선|고속)|경의선|영동(?:선|고속)|중부고속|경부축|ktx/;
export function routeTerms(m: MapObject) {
  const words = new Set<string>();
  for (const r of m.routes ?? []) {
    if (r.via?.length) words.add("노선도 경유점 교통로");
    if (r.track === "rail") words.add("철도 철길 침목");
    if (r.track === "double") words.add("도로 이중선 고속 국도");
    if (r.arrow) words.add("화살표 방향");
  }
  return [...words].join(" ");
}
export function routeGuide(q: string, current?: MapObject, path?: string) {
  const notes: string[] = [];
  if (
    !current?.routes?.length &&
    !roadRequest.test(q) &&
    !/경유점|경유지|경로|노선|분기점|이중선|대권항로|항공로/.test(q)
  )
    return notes;
  notes.push(
    '지도 위 노선은 pins와 routes에 저장한다. from,to는 서로 다른 0부터의 핀 인덱스. 표시 없는 끝점은 {"lon":126.978,"lat":37.5665,"label":"","symbol":"none","routeAnchor":true}. 굽은 도로라면 {"from":0,"to":1,"mode":"curve","via":[{"lon":127.2,"lat":37.27}],"track":"double","strokeWidth":4.2} 형식을 쓴다. via는 중간점만 순서대로 넣고 꺾을 곳만 corner:true. via가 있을 때 bend 생략. 직선 구간은 mode:"straight", 항로는 "greatCircle". track은 이중선 double, 침목 있는 철길 rail, 단선이면 생략. 기출과 일치하는 선 모양을 우선한다. 분기점은 양 노선에서 같은 핀을 공유한다. 실제 선형을 모르면 확인한 도시를 잇는 개략도로 한정한다.',
  );
  if (current?.routes?.length && path) {
    notes.push(
      path +
        "/routes [순번,시작 핀,끝 핀,경유점 수,선 모양] " +
        JSON.stringify(
          current.routes.slice(0, 20).map((r, i) => [i, r.from, r.to, r.via?.length ?? 0, r.track ?? "단선"]),
        ) +
        "이다. 일부만 수정할 때는 해당 경로의 via 안에서 지정한 순번의 경도 lon, 위도 lat만 바꾸고 같은 경로의 나머지 점은 유지한다.",
    );
  }
  if (/범례|이중선|철길|침목/.test(q))
    notes.push(
      '독립 범례는 symbolLegend의 entries에 symbol:"line" 또는 "arrow"로 넣고 해당 routes 항목의 track,stroke,strokeWidth,dash,innerRatio,tieSpacing과 화살표 방향을 복사한다. 선의 이름은 text에 쓴다.',
    );
  return notes;
}
/** Only use unambiguous domestic cities. A city-to-city sketch makes no
 * assertions about the location of a station or the surveyed alignment. */
export function koreanJourney(query: string, cities: City[]): Partial<KoreaMapMark> | undefined {
  if (
    cities.length < 2 ||
    cities.length > 16 ||
    cities.some((c) => c.country !== "대한민국") ||
    new Set(cities.map((c) => c.lon + "," + c.lat)).size !== cities.length
  )
    return;
  const names = /지명|도시명|이름/.test(query);
  const numbered = /기호|문자|라벨|\(가\)|가나다|a[,·]?b/.test(query);
  const hidden = /지명없이|도시명없이|이름없이|라벨없이|표시없이|선만|경로만|노선만/.test(query);
  const seq = /\(가\)|가나다/.test(query) ? "korean" : /㉠/.test(query) ? "jamo" : "latin";
  const sites = cities.map(({lon, lat}) => ({lon, lat}));
  const base: Partial<MapRoute> = {
    mode: /직선|꺾은선/.test(query) ? "straight" : "curve",
    ...(/이중선|겹선|두줄/.test(query)
      ? {track: "double", strokeWidth: 4.2}
      : /침목|철길|철도기호/.test(query)
        ? {track: "rail", strokeWidth: 1.4}
        : {strokeWidth: 2}),
    ...(/점선/.test(query) && {dash: [5, 3]}),
    ...(/화살표|화살촉/.test(query) &&
      !/화살(?:표|촉)(?:없이|제거|빼)/.test(query) && {arrow: /양쪽|양방향/.test(query) ? "both" : "end"}),
  };
  if (hidden || (!names && !numbered)) {
    const pins = [sites[0], sites.at(-1)!].map((p) => ({...p, label: "", symbol: "none" as const, routeAnchor: true}));
    return {pins, routes: [{from: 0, to: 1, ...base, ...(sites.length > 2 && {via: sites.slice(1, -1)})}]};
  }
  const pins = sites.map((p, i) => ({
    ...p,
    label: names ? cities[i].name : formatSequence(seq, i),
    radius: 3.5,
    dy: -15,
    haloWidth: 3,
  }));
  const routes = pins.slice(1).map((_, i) => ({...base, from: i, to: i + 1}));
  return {pins, routes};
}
