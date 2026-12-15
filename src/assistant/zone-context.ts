import {territoryRequest} from "./territories.js";
import type {MapObject} from "../maps/map-places.js";
import {maxWaypoints, type MapZone, type RouteWaypoint} from "../maps/world-types.js";

// Keep map-only words out of generic geometry requests such as "도형 두 개의 공통 영역".
const geography = /지도|지리|해안|대륙|세계사|해역|국경|육지|경위도|위경도|koreamap|worldmap/;
const area =
  /빙하분포|빙상분포|자유영역|영역지도|영역경계|국경과무관|해안.{0,9}(?:음영|영역|빗금|채우|칠하|분포)|(?:음영|빗금|영역).{0,9}해안|지배(?:한|했던|하던)?(?:영역|지역|범위|권)|세력(?:범위|권|판도)|분포(?:범위|지역|영역)|세력확장|역사영역|식민지|영토|번짐|문화권|세력도|판도|역사지도/;
export function zoneRequest(q: string) {
  return (
    territoryRequest(q) ||
    /세력범위|지배영역|영역지도|해안음영|해안빗금/.test(q) ||
    (geography.test(q) &&
      (area.test(q) || /자유곡선|불규칙.{0,6}(?:영역|지대)|육지만채우|폴리곤|다각형|zones\b/.test(q)))
  );
}
export function zoneTerms(m: MapObject) {
  const zones = m.zones ?? [];
  if (!zones.length) return "";
  const terms = new Set(["자유 영역 분포 영역도 음영 지역"]);
  for (const z of zones) {
    terms.add(z.clip === "none" ? "바다 포함 해역" : "육지 해안선 따라");
    if ((z.fillOpacity ?? 1) < 1) terms.add("반투명 음영");
    if (z.feather) terms.add("세력 범위 번짐 흐린 경계");
    if (z.pattern?.kind === "hatch") terms.add("빗금 사선 무늬");
    if (z.pattern?.kind === "dots") terms.add("점 무늬");
  }
  if (zones.length > 1) terms.add("여러 영역 비교");
  if (/지배|제국|세력|영토|식민지|역사/.test([m.name, ...zones.map((z) => z.name)].join(" ")))
    terms.add("세계사 역사 지도 지배 영역");
  return [...terms].join(" ");
}

/** Read only an explicitly ordered list of decimal coordinate pairs. A
 * partial guess is worse than omitting the executable example altogether. */
export function explicitZone(task: string): MapZone | undefined {
  const text = task.normalize("NFKC").replace(/\s/g, "").toLowerCase();
  const direction = /(경도[,·/→]?위도|위도[,·/→]?경도|lon[,/]lat|lat[,/]lon)(?:순(?:서)?로?)?[:=]?/.exec(text);
  if (!direction || !zoneRequest(text) || /여러영역|두영역|영역[2-9]개/.test(text)) return;
  const rest = text.slice(direction.index + direction[0].length);
  const pairs = [...rest.matchAll(/\(([+-]?\d+(?:\.\d+)?)°?,([+-]?\d+(?:\.\d+)?)°?\)/g)];
  if (pairs.length < 3 || pairs.length !== rest.split("(").length - 1 || pairs.length !== rest.split(")").length - 1)
    return;
  if (
    pairs.some(
      (q, i) => i > 0 && !/^[-,·;→>와과]*$/.test(rest.slice(pairs[i - 1].index! + pairs[i - 1][0].length, q.index)),
    )
  )
    return;
  const reverse = /^(위도|lat)/.test(direction[1]);
  const vertices: RouteWaypoint[] = pairs.map((q) => ({
    lon: Number(q[reverse ? 2 : 1]),
    lat: Number(q[reverse ? 1 : 2]),
  }));
  if (vertices.some((p) => !(Math.abs(p.lon) <= 180 && Math.abs(p.lat) <= 90))) return;
  const key = (p: RouteWaypoint) => p.lon + "," + p.lat;
  if (key(vertices[0]) === key(vertices.at(-1)!)) vertices.pop();
  if (vertices.length < 3 || vertices.length > maxWaypoints || new Set(vertices.map(key)).size !== vertices.length)
    return;
  const [a, b] = vertices;
  if (!vertices.some((p) => Math.abs((b.lon - a.lon) * (p.lat - a.lat) - (b.lat - a.lat) * (p.lon - a.lon)) > 1e-8))
    return;
  return {
    vertices,
    ...(/직선|다각형/.test(text) && {mode: "straight" as const}),
    ...(/(?:바다|해역|해상)(?:도|까지|포함|를포함)|해안선무시/.test(text) && {clip: "none" as const}),
    ...(/빗금|해칭/.test(text) &&
      !/빗금없이|빗금제외/.test(text) && {pattern: {kind: "hatch" as const, angle: 45, spacing: 6, size: 1}}),
  };
}

export function denseZones(m: MapObject) {
  return (m.zones?.reduce((n, z) => n + z.vertices.length, 0) ?? 0) > 128;
}

/** Only compact the context sent to the model. Keep the source and every
 * array index intact so a vertex patch is applied to the original mark. */
export function describeZones(m: MapObject) {
  if (!denseZones(m)) return m;
  return {
    ...m,
    zones: m.zones!.map((z) => {
      if (z.vertices.length <= 12) return z;
      const xs = z.vertices.map((p) => p.lon),
        ys = z.vertices.map((p) => p.lat);
      const bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => +v.toFixed(4));
      return {...z, vertices: "[" + z.vertices.length + " local vertices, lon/lat bounds " + bounds.join(",") + "]"};
    }),
  };
}

export function zoneGuide(q: string, m?: MapObject, path?: string, provided = false) {
  const existing = m?.zones;
  if (!existing?.length && !zoneRequest(q) && !(m && area.test(q))) return [];
  const notes: string[] = [];
  if (m && denseZones(m))
    notes.push(
      "대괄호 안의 local vertices는 원본을 보관한 점 목록의 요약이다. 이 문구를 쓰거나 배열 전체를 덮어쓰지 않는다. 선택 범위와 확인된 숫자 경로만 수정한다.",
    );
  if (existing?.length && path) {
    notes.push(
      path +
        "/zones 순번·꼭짓점 수·채움 범위·무늬 " +
        JSON.stringify(
          existing.slice(0, 20).map((z, i) => [i, z.vertices.length, z.clip ?? "land", z.pattern?.kind ?? "단색"]),
        ) +
        ". 선택한 꼭짓점은 해당 /zones/i/vertices/j/lon 또는 /lat 숫자만 수정한다. 색과 무늬는 그 점의 상위 영역에서 바꾼다. 다른 점·핀·영역은 유지한다.",
    );
  }
  if (!existing?.length || area.test(q) || /영역|꼭짓점|꼭지점|음영|도형|경계|채우|빗금|번짐/.test(q)) {
    notes.push(
      '국경과 다른 음영은 지도 자체의 zones에 넣는다. 육지에 맞추는 clip은 "land"(기본), 바다까지 "none". vertices는 픽셀 대신 경도 lon(-180~180)·위도 lat(-90~90) 순으로 경계를 따라 3~500개, 끝에 첫 점을 반복하지 않는다. 핀이나 별도 도형은 필요 없다. mode는 "curve"(기본) 또는 "straight". 모서리는 점에 corner:true. 떨어진 영역은 항목을 나눈다.',
    );
    if (!provided && !existing?.length)
      notes.push(
        "구조 예시, 실제 좌표는 요청·원본에 맞춘다. " +
          JSON.stringify({
            zones: [
              {
                vertices: [
                  {lon: 102, lat: 18},
                  {lon: 108, lat: 14},
                  {lon: 105, lat: 10},
                ],
                clip: "land",
                fill: "#aaaaaa",
              },
            ],
          }),
      );
    if (/역사|영토|지배|세력|제국|세계사|식민지|판도/.test(q))
      notes.push(
        "시대별 영역은 제공된 자료의 개략 경계를 따른다. 현대 국가 전체로 대신 칠하거나 근거 없는 영토를 추가하지 않는다. 현대 국경은 요청이 없으면 숨긴다.",
      );
    if (/빙하|빙상|투명|번짐|부드럽|흐리|세력|그라데이션|빗금|점무늬|패턴|무늬|해칭/.test(q))
      notes.push(
        '바다까지 이어지는 빙하 분포는 clip="none", fill="#000000", fillOpacity=0.3을 권한다. fillOpacity는 0~1로 채움 농도만 조절한다. 각 영역의 feather는 바깥 번짐 폭(0 이상), pattern 예시는 {"kind":"hatch","spacing":5,"angle":45,"size":1}. 점 무늬는 kind="dots". 기존 영역에 새 필드를 넣을 때는 add를 쓴다.',
      );
  }
  return notes;
}
