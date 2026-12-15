import {describe} from "../../src/assistant/engine.js";
import {explicitZone} from "../../src/assistant/zone-context.js";
import {relatedPresets} from "../../src/assistant/native.js";
import {mapProjection} from "../../src/maps/world-projection.js";
import {mapSearchQuery} from "../../src/assistant/world-context.js";
import assert from "node:assert/strict";
import test from "node:test";
import {mapGuidance, mapTerms} from "../../src/assistant/geography.js";
import {applyResult, parseResult} from "../../src/assistant/patch.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {referenceIndex} from "../../src/assistant/references.js";
import {koreaMap, type KoreaMapMark} from "../../src/maps/korea-map.js";
import {worldMap, type WorldMapMark} from "../../src/maps/world-map.js";
import type {FigureSpec} from "../../src/types.js";

const blank: FigureSpec = {figureVersion: 1, page: {width: 660, height: 353}, marks: []};
const frame = {x: 0, y: 0, width: 410, height: 236};
const create = (type: string) =>
  type === "koreaMap"
    ? {...frame, type, level: "province", regions: []}
    : {...frame, type, centralMeridian: 150, scale: 1.12, equator: 136, pins: []};
test("port composition is a geographic observation with a shared key", () => {
  const g = mapGuidance("한국 지도에 항만별 품목 구성비를 원그래프로", blank, {}, create)!;
  assert.equal(g.type, "koreaMap");
  assert.match(g.hint, /pieStyle/);
  assert.match(g.hint, /slices/);
  assert(!mapGuidance("원의 넓이와 원그래프", blank, {}, create));
  assert(!mapGuidance("한국 지도에 경주시 표시", blank, {}, create)!.hint.includes("pieStyle"));
});
test("a proportional point map gets map-specific data and symbol guidance", () => {
  const task = "남미 지도에 도시 인구 규모를 원의 크기로 나타내 줘";
  const g = mapGuidance(task, blank, {}, create)!;
  assert.equal(g.type, "worldMap");
  assert.match(g.hint, /pinScale/);
  assert.match(g.hint, /referenceRadius/);
  assert.match(g.hint, /band/);
  assert(!relatedPresets(task).includes("bubbleChart"));
  assert(relatedPresets("한국 지도와 비례원 그래프").includes("bubbleChart"));
  assert(!mapGuidance("한국 지도에 세종시 표시", blank, {}, create)!.hint.includes("pinScale"));
});
function inserted(task: string) {
  const geography = mapGuidance(task, blank, {}, create)!;
  const lines = operationGuide({doc: blank, scope: {}, task, create, geography, presets: [geography.type]}).split("\n");
  const step = lines.find((l) => l.startsWith(geography.type + " → "))!;
  return applyResult(blank, parseResult(step.split(" → ")[1]), {}, new Map(), create).doc.marks![0];
}
test("named map guides and perimeter ticks use valid native parameters instead of a global grid", () => {
  const m = inserted("세계지도에 적도와 남북 회귀선 넣어 줘") as WorldMapMark;
  assert.deepEqual(
    m.graticules?.map((g) => g.degrees),
    [23.5, 0, -23.5],
  );
  assert(!m.grid);
  const t = inserted("세계 지도에 남위 30° 눈금만 도곽 양쪽 바깥에 표시") as WorldMapMark;
  assert.deepEqual(t.graticules, [{axis: "lat", degrees: -30, mode: "ticks", twin: true, outside: true, edge: "end"}]);
  assert.match(mapGuidance("본초 자오선을 그려줘", blank, {}, create)!.hint, /graticules/);
  assert(!mapGuidance("기온 그래프에서 추세선을 계산", blank, {}, create));
  assert(!mapGuidance("산점도에 회귀선을 그려줘", blank, {}, create));
  const pin = mapGuidance("세계지도에 북위 32도 동경 134도 지점과 좌표 카드", blank, {}, create)!;
  assert(!pin.set?.graticules);
});
test("peninsular climate requests choose the Korean projection and country comparisons stay global", () => {
  const m = inserted("한반도 백지도에 군사분계선은 점선, 주변국 해안선도 표시") as KoreaMapMark;
  assert.equal(m.type, "koreaMap");
  assert.deepEqual(m.peninsula, {border: "dashed", neighbors: "all"});
  assert.equal(m.boundaries, false);
  const north = inserted("한반도 지도에 접경 해안만 표시") as KoreaMapMark;
  assert.equal(north.peninsula?.neighbors, "adjacent");
  assert.doesNotThrow(() => koreaMap(m));
  assert.equal(inserted("세계지도에서 한반도와 일본 색칠").type, "worldMap");
});
test("coordinate cards bind to geographic sites and remain discoverable without typing the printed number", () => {
  const g = mapGuidance("한반도 위도와 경도 좌표 카드를 직각으로 연결", blank, {}, create)!;
  assert.equal(g.type, "koreaMap");
  assert.match(g.hint, /"coordinates":\{"axis":"lat","format":"dms"\}/);
  const m: KoreaMapMark = {
    ...frame,
    type: "koreaMap",
    level: "province",
    pins: [{lon: 124.66, lat: 38, label: "가", card: {width: 130, coordinates: {axis: "lon"}}}],
  };
  assert.match(mapTerms([m]), /위도 경도 도분초/);
  assert.doesNotMatch(mapGuidance("한국 지도에 충청권 표시", blank, {}, create)!.hint, /"coordinates":/);
});
test("regional map examples are runnable and never expose atlas lookup keys as country IDs", () => {
  for (const [task, country, scheme, ids] of [
    ["벨기에 언어권 지도에 독일어권, 수도 브뤼셀과 프랑스어권을 칠해", "056", "language", ["BE-DE", "BE-BI", "BE-FR"]],
    ["영국 구성국 지도에 웨일스와 북아일랜드를 기호로 표시", "826", "nations", ["GB-WLS", "GB-NIR"]],
    ["일본 8개 지방 지도에 간토와 간사이 지방을 칠해", "392", "regions", ["JP-R3", "JP-R5"]],
    ["미국 인구조사 4대 권역 지도에서 중서부 음영", "840", "regions", ["US-R2"]],
    ["미국 인구조사 9개 소권역 지도에서 뉴잉글랜드 색칠", "840", "divisions", ["US-D1"]],
  ] as const) {
    const m = inserted(task) as WorldMapMark;
    assert.equal(m.divisions?.scheme, scheme, task);
    assert.equal(m.divisions?.country, country);
    assert.deepEqual(
      m.divisions?.regions?.map((r) => r.id),
      ids,
    );
    assert.doesNotThrow(() => worldMap(m));
    const hint = mapGuidance("기호를 (가)로 고쳐", {...blank, marks: [m]}, {selected: ["0"]}, create, true)!.hint;
    assert.ok(hint.includes('"scheme":"' + scheme + '"') && hint.includes(ids[0]));
    assert.ok(!hint.includes(country + ":" + scheme));
    assert.match(hint, /\/marks\/0\/divisions\/regions/);
    if (country === "056") assert.match(mapTerms([m]), /벨기에.*독일어권|언어권.*벨기에/);
  }
});
test("US states are native regions, distinct from cities and country IDs in new and selected maps", () => {
  const m = inserted(
    "미국 주별 지도에 오대호를 넣고 캘리포니아, 텍사스, 미시간과 워싱턴주에 회색 음영과 기호 표시",
  ) as WorldMapMark;
  assert.equal(m.type, "worldMap");
  assert.equal(m.divisions?.country, "840");
  assert.ok(!m.countries?.length && !m.pins?.length);
  assert.deepEqual(
    m.divisions?.regions?.map((r) => [r.id, r.label]),
    [
      ["US-CA", "A"],
      ["US-TX", "B"],
      ["US-MI", "C"],
      ["US-WA", "D"],
    ],
  );
  assert.ok(m.lakes?.names?.includes("휴런호"));
  assert.ok(m.scale > 4 && m.centralMeridian < 0);
  assert.doesNotThrow(() => worldMap(m));
  assert.match(mapTerms([m]), /미국 캘리포니아/);
  const hint = mapGuidance("오하이오주 기호를 E로", {...blank, marks: [m]}, {selected: ["0"]}, create, true)!.hint;
  assert.match(hint, /\/marks\/0\/divisions\/regions/);
  assert.ok(hint.includes("US-OH") && hint.includes("US-MI") && !hint.includes("US-AK"));
  const jp = inserted("일본 도도부현 지도에 홋카이도를 칠해") as WorldMapMark;
  assert.equal(jp.divisions?.regions?.[0].id, "JP-01");
  assert.ok(jp.divisions?.regions?.[0].fill);
  const cn = mapGuidance("중국 행정구역 지도에서 산시성을 칠해", blank, {}, create)!;
  assert.ok(cn.hint.includes("CN-SN") && cn.hint.includes("CN-SX"));
  assert.ok(!(cn.set?.divisions as WorldMapMark["divisions"])?.regions?.length);
  assert.ok(!(inserted("국가별 미국과 캐나다의 경계 지도") as WorldMapMark).divisions);
});
test("world province requests bind the administrative codes of more than one country", () => {
  const m = inserted("미국과 캐나다의 주별 지도에서 캘리포니아주와 온타리오주를 칠해") as WorldMapMark;
  assert.equal(m.divisions?.country, "world");
  assert.deepEqual(m.divisions?.countries, ["124", "840"]);
  assert.deepEqual(
    m.divisions?.regions?.map((r) => r.id),
    ["US-CA", "CA-ON"],
  );
  assert.match(mapTerms([m]), /프로빈스/);
  const all = mapGuidance("전 세계 프로빈스 지도에 주·도 경계 표시", blank, {}, create)!;
  assert.equal((all.set!.divisions as WorldMapMark["divisions"])?.country, "world");
  assert.equal(all.type, "worldMap");
  assert.equal((all.set!.divisions as WorldMapMark["divisions"])?.countries, undefined);
  assert.equal(mapGuidance("한국 행정구역 지도에 부산 표시", blank, {}, create)?.type, "koreaMap");
});
test("Korean river prompts provide scoped codes, joined sections and map-specific RAG terms", () => {
  const m = inserted("서울 구별 지도에 한강과 청계천, 중랑천 표시") as KoreaMapMark;
  assert.equal(m.type, "koreaMap");
  assert.equal(m.province, "11");
  assert.equal(m.level, "district");
  assert.deepEqual(m.rivers?.ids, ["1000010", "1015270", "1025271", "1005090"]);
  assert.ok(!m.regions?.some((r) => r.id === "11260"));
  assert.match(mapTerms([m]), /하천.*한강.*청계천/);
  assert.doesNotThrow(() => koreaMap(m));
  const northern = inserted("북한강 유역 지도") as KoreaMapMark;
  assert.equal(northern.type, "koreaMap");
  assert.deepEqual(northern.rivers?.ids, ["1002710"]);
  assert.equal((inserted("전국 5대강을 표시한 지도") as KoreaMapMark).rivers?.ids.length, 5);
  assert.equal((inserted("국가별 아시아 지도에 북한 표시") as WorldMapMark).type, "worldMap");
  assert.equal((inserted("인천과 순천 시군 지도") as KoreaMapMark).rivers, undefined);
  const edit = mapGuidance("중랑천만 지우기", {...blank, marks: [m]}, {selected: ["0"]}, create, true)!;
  assert.match(edit.hint, /\/marks\/0\/rivers/);
  assert.match(edit.hint, /중랑천=1005090/);
  assert.ok(!edit.hint.includes("2000010"));
});
test("the ready-to-apply route suggestion uses native line style and direction", () => {
  const m = inserted(
    "서울에서 도쿄를 거쳐 오사카로 가는 경로를 점선 직선으로 잇고 도착 화살표를 넣어 줘",
  ) as WorldMapMark;
  assert.deepEqual(m.routes?.[1], {from: 1, to: 2, mode: "straight", dash: [5, 3], arrow: "end"});
  assert.doesNotThrow(() => worldMap(m));
});
test("geography suggestions compile in the same order as the prompt and respect the chosen administrative level", () => {
  const m = inserted("충청권 시군 지도에 청주시, 대전, 충주를 (가)부터 표시해 줘") as KoreaMapMark;
  assert.equal(m.type, "koreaMap");
  assert.equal(m.level, "city");
  assert.deepEqual(m.provinces, ["30", "36", "43", "44"]);
  assert.deepEqual(
    m.regions?.map((r) => [r.id, r.label]),
    [
      ["43110", "(가)"],
      ["30", "(나)"],
      ["43130", "(다)"],
    ],
  );
  assert.doesNotThrow(() => koreaMap(m));
  assert.match(mapTerms([m]), /충청권.*청주시/);
  assert.equal((inserted("용인시 수지구에 음영을 넣은 지도") as KoreaMapMark).regions?.[0].id, "41465");
  const multi = inserted("경기 광주시와 강원도 고성군을 지도에 표시") as KoreaMapMark;
  assert.deepEqual(
    multi.regions?.map((v) => v.id),
    ["41610", "51820"],
  );
  assert.deepEqual((inserted("수도권과 경남을 지도에 표시") as KoreaMapMark).provinces, ["11", "28", "41", "48"]);
  const amb = mapGuidance("시군 지도에 고성군 표시", blank, {}, create)!;
  assert.match(amb.hint, /동명/);
  assert.match(amb.hint, /강원 고성군/);
  assert.match(amb.hint, /경남 고성군/);
  assert.equal(amb.set?.regions, undefined);
});
test("world maps preserve leading zeroes, select a projection window and reject ungrounded inference", () => {
  const m = inserted("동남아시아 지도에 브루나이, 타이, 인도네시아를 회색으로") as WorldMapMark;
  assert.equal(m.type, "worldMap");
  assert.equal(m.centralMeridian, 110);
  assert.deepEqual(
    m.countries?.map((r) => r.id),
    ["096", "764", "360"],
  );
  assert.doesNotThrow(() => worldMap(m));
  const asia = inserted("세계지도 동아시아 한국, 중국, 일본 기호 표시") as WorldMapMark;
  assert.deepEqual(
    asia.countries?.map((c) => c.id),
    ["410", "156", "392"],
  );
  assert.equal(mapGuidance("대전된 두 물체", blank, {}, create), undefined);
  assert.equal(mapGuidance("한국지리 인구 피라미드", blank, {}, create), undefined);
});
test("existing map guidance is bound to selected layers and current region row indices", () => {
  const world = inserted("세계지도에 터키를 표시") as WorldMapMark;
  const local = inserted("수도권 지도에 서울을 표시") as KoreaMapMark;
  const doc = {...blank, marks: [world, local]};
  const hints = mapGuidance("기호 위치를 바꿔 줘", doc, {selected: ["1"]}, create, true)!;
  assert.equal(hints.type, "koreaMap");
  assert.equal(hints.set, undefined);
  assert.match(hints.hint, /\/marks\/1\/regions/);
  assert.doesNotMatch(hints.hint, /792|튀르키예|\/marks\/0/);
  assert.equal(mapGuidance("지도", doc, {selected: ["0"], hidden: new Set(["0"])}, create, true), undefined);
});
test("an explicit social subject and number beat generic geography and distractors", () => {
  const r = {
    subject: "한국지리",
    id: "a",
    number: 11,
    exam: "JUN",
    year: 2027,
    mode: "지도",
    sub: "공간",
    formats: ["geographic"],
    editable: true,
    evidence: "수도권",
  };
  const search = referenceIndex([
    r,
    {...r, id: "b", subject: "세계지리", terms: "중국 인구"},
    {...r, id: "c", subject: "동아시아사"},
  ]);
  assert.equal(search("2027학년도 6월 세계지리 11번")[0].item.id, "b");
  assert.equal(search("2027학년도 6월 한국지리 11번")[0].reason, "지정한 기출");
  assert.equal(search("2027학년도 6월 동아시아사 11번")[0].item.id, "c");
});

test("city journeys use real coordinates and zero-based routes in executable preset examples", () => {
  const task = "서울에서 도쿄를 거쳐 오사카로 가는 경로를 그려 줘. 기호를 (가)부터 붙이고 10° 간격의 위경선을 넣어 줘.";
  const m = inserted(task) as WorldMapMark;
  assert.deepEqual(
    m.pins!.map((p) => [p.label, p.lon, p.lat]),
    [
      ["(가)", 126.9978, 37.5683],
      ["(나)", 139.7495, 35.687],
      ["(다)", 135.5038, 34.6911],
    ],
  );
  assert.deepEqual(m.routes, [
    {from: 0, to: 1},
    {from: 1, to: 2},
  ]);
  assert.equal(m.grid!.longitude, 10);
  assert.equal(m.grid!.latitude, 10);
  assert.match(mapTerms([m]), /서울.*도쿄.*오사카/);
  const hint = mapGuidance("두 번째 지점의 이름만 수정", {...blank, marks: [m]}, {selected: ["0"]}, create, true)!;
  assert.match(hint.hint, /\/marks\/0\/pins.*도쿄/);
  assert.ok(!hint.set);
  const via = inserted("서울에서 베이징까지 인천을 거치는 항로에 도시 이름을 써 줘") as WorldMapMark;
  assert.deepEqual(
    via.pins?.map((p) => p.label),
    ["서울", "인천", "베이징"],
  );
  assert.equal(mapGuidance("도시 인구 그래프와 이동 경로", blank, {}, create), undefined);
});
test("ambiguous cities stay candidates, and river and polar searches use valid built-in keys", () => {
  const guess = mapGuidance("런던에서 파리까지 항로를 지도에 표시해 줘", blank, {}, create)!;
  assert.equal(guess.set?.pins, undefined);
  assert.match(guess.hint, /동일 지명/);
  const named = inserted("영국 런던에서 프랑스 파리까지 항로를 지도에 표시") as WorldMapMark;
  assert.equal(named.pins?.length, 2);
  const m = inserted("동아시아 지도에 황하와 창장, 랴오허를 표시") as WorldMapMark;
  assert.ok(["Yellow", "Huang", "Yangtze", "Liao", "Xiliao"].every((s) => m.rivers?.names?.includes(s)));
  assert.ok(!m.rivers?.names?.includes("Amur"));
  const reaches = inserted("동아시아 지도에 황하의 Yellow 구간과 랴오허의 Xiliao 구간만 표시") as WorldMapMark;
  assert.deepEqual(reaches.rivers?.names, ["Yellow", "Xiliao"]);
  const polar = inserted("북극 중심 방위 정거 도법으로 위경선을 15도 간격으로") as WorldMapMark;
  assert.equal(polar.centerLatitude, 90);
  assert.equal(polar.grid?.latitude, 15);
  assert.match(mapTerms([polar]), /경위망.*북극 중심/);
});
test("the short path across the antimeridian is framed on the Pacific and retrieved as a map", () => {
  const m = inserted("시애틀에서 도쿄를 거쳐 서울로 가는 항로를 그려 줘") as WorldMapMark;
  assert.ok(Math.abs(m.centralMeridian) > 150);
  const p = mapProjection(m);
  for (const {lon, lat} of m.pins!) {
    const [x, y] = p([lon, lat])!;
    assert.ok(x > 0 && x < frame.width && y > 0 && y < frame.height);
  }
  assert.ok(mapSearchQuery("Seoul → Tokyo").includes("세계지도"));
  assert.equal(mapSearchQuery("용수철과 A를 연결"), "용수철과 A를 연결");
});

test("blank geographic grids use angle intervals independently from site coordinates and ordinary map guides", () => {
  const prompt = "지점 두 곳을 경위도 좌표망에 위선 15도 경선 45도 간격으로 표시";
  const m = inserted(prompt) as WorldMapMark;
  assert.equal(m.type, "worldMap");
  assert.deepEqual(m.coordinateGrid, {latitude: 15, longitude: 45});
  assert.equal(m.grid, undefined);
  assert.equal(m.graticules, undefined);
  assert(relatedPresets(prompt).includes("coordinateGrid"));
  assert.match(mapSearchQuery(prompt), /위치점도/);
  assert.match(mapGuidance(prompt, blank, {}, create)!.hint, /coordinateGrid/);
  const withSite = inserted("경위도 좌표망에 위도 35도 경도 127도 지점") as WorldMapMark;
  assert.deepEqual(withSite.coordinateGrid, {latitude: 30, longitude: 60});
  assert(!(inserted("세계지도에 위경선과 적도 추가") as WorldMapMark).coordinateGrid);
});
test("domestic routes use ordered Korean cities and the native road surface, international flights retain geodesics", () => {
  const task = "인천에서 강릉까지 원주를 거쳐 가는 고속 국도 노선만 이중선으로 그려 줘";
  const m = inserted(task) as KoreaMapMark;
  assert.equal(m.type, "koreaMap");
  const r = m.routes![0];
  assert.equal(r.mode, "curve");
  assert.equal(r.track, "double");
  assert.equal(r.via?.length, 1);
  assert(Math.abs(r.via![0].lon - 127.95) < 0.1);
  assert(m.pins![0].lon < 127 && m.pins![1].lon > 128.5);
  assert(m.pins!.every((p) => p.symbol === "none" && !p.label));
  assert.match(mapSearchQuery(task), /한국지리/);
  assert.match(mapTerms([m]), /경유점/);
  const guide = mapGuidance(
    "첫 번째 노선에서 경유점 하나만 바꿔 줘. 범례에도 반영해 줘",
    {...blank, marks: [m]},
    {selected: ["0"]},
    create,
    true,
  )!;
  assert.match(guide.hint, /via/);
  assert.match(guide.hint, /같은 핀/);
  assert.match(guide.hint, /symbolLegend/);
  assert.match(guide.hint, /\[0,0,1,1,"double"\]/);
  assert(!guide.set);
  const n = inserted("서울에서 대전을 거쳐 부산까지 철길 노선과 도시명을 그려 줘") as KoreaMapMark;
  assert.equal(n.type, "koreaMap");
  assert.deepEqual(
    n.pins!.map((p) => p.label),
    ["서울", "대전", "부산"],
  );
  assert(n.routes?.every((r) => r.track === "rail"));
  assert.equal(n.regions?.length ?? 0, 0);
  assert.equal(inserted("세계지도에서 서울에서 부산까지 가는 항로").type, "worldMap");
  assert.equal(inserted("서울에서 나리타를 거쳐 로스앤젤레스로 가는 항로").type, "worldMap");
  assert(!mapGuidance("격자판에서 두 점의 최단 경로를 그려 줘", blank, {}, create));
});

test("an explicit sequence of longitudes and latitudes yields a verified editable zone, no support pins", () => {
  const task =
    "세계사 아프리카 지배 영역 지도처럼 빗금으로 표시해 줘. 경도, 위도 순 (15,22), (23,22), (23,14), (15,14), (15,22) 직선으로 연결";
  const z = explicitZone(task)!;
  assert.deepEqual(z.vertices, [
    {lon: 15, lat: 22},
    {lon: 23, lat: 22},
    {lon: 23, lat: 14},
    {lon: 15, lat: 14},
  ]);
  const m = inserted(task) as WorldMapMark;
  assert.equal(m.type, "worldMap");
  assert.equal(m.borders, false);
  assert.equal(m.zones?.[0].mode, "straight");
  assert.equal(m.zones?.[0].pattern?.kind, "hatch");
  assert.deepEqual(m.zones, [z]);
  assert(!m.pins?.length);
  const project = mapProjection(m);
  for (const p of z.vertices) {
    const [x, y] = project([p.lon, p.lat])!;
    assert(x > 0 && x < m.width && y > 0 && y < m.height, "the outer anchors fit on the page");
  }
  assert.doesNotThrow(() => worldMap(m));
  const follow = mapGuidance(
    "선택한 두 꼭짓점의 경도만 바꿔줘",
    {...blank, marks: [m]},
    {selected: ["0"]},
    create,
    true,
  )!;
  assert.match(follow.hint, /\/marks\/0\/zones/);
  assert.match(follow.hint, /vertices\/j\/lon/);
  const coast = inserted(
    "한국 지도에 자유 영역을 그려 바다까지 채워줘. 위도, 경도 순으로 (37.5,126.8) (37.6,127.1) (37.2,127)",
  ) as KoreaMapMark;
  assert.equal(coast.type, "koreaMap");
  assert.deepEqual(coast.zones?.[0].vertices[0], {lon: 126.8, lat: 37.5});
  assert.equal(coast.zones?.[0].clip, "none");
  assert.doesNotThrow(() => koreaMap(coast));
});
test("ambiguous coordinates and unrelated math shading do not produce speculative map examples", () => {
  for (const s of [
    "(1,2)(2,3)(3,2)",
    "경도,위도 (1,2)(3,4)(5,6)",
    "경도,위도 (1,2)(3,4)(5,-100)",
    "경도 위도 (1,2)(2,3)(1,2)",
    "위도 경도 (92,10)(43,1)(45,30)",
    "경도 위도 (1,2)(2,3)(3,2)(오류)",
    "경도 위도 (1,2)(2,3)(3,2) 그리고 (2,4)",
  ])
    assert.equal(explicitZone("영역 지도 " + s), undefined, s);
  assert(!mapGuidance("두 삼각형이 겹치는 공통 영역도 빗금 처리", blank, {}, create));
  const country = mapGuidance("세계 지도에 프랑스를 회색으로", blank, {}, create)!;
  assert.doesNotMatch(country.hint, /zones/);
  const history = mapGuidance("베트남 해안을 따라 옛 지배 영역 지도에 음영을 표시", blank, {}, create)!;
  assert.match(history.hint, /clip/);
  assert(!history.set?.countries);
  assert(!history.set?.zones);
  const edited = mapGuidance(
    "프랑스에 음영 추가",
    {
      ...blank,
      marks: [
        {
          ...create("worldMap"),
          zones: [
            {
              vertices: [
                {lon: 0, lat: 1},
                {lon: 1, lat: 0},
                {lon: 1, lat: 1},
              ],
            },
          ],
        } as WorldMapMark,
      ],
    },
    {selected: ["0"]},
    create,
    true,
  )!;
  assert.match(edited.hint, /250/);
});
test("zone retrieval separates coast hatching from feathered influence areas", () => {
  const basic = {
    subject: "세계사",
    number: 11,
    exam: "JUN",
    year: 2027,
    mode: "지도",
    sub: "공간",
    formats: ["geographic"],
    editable: true,
    evidence: "",
  };
  const base = inserted("세계 지도에 자유 영역을 경도 위도 순 (1,2)(2,3)(3,2)로 그려 줘") as WorldMapMark;
  const square = base.zones![0];
  const hatch = mapTerms([{...base, zones: [{...square, pattern: {kind: "hatch", spacing: 4}}]}]);
  const soft = mapTerms([{...base, zones: [{...square, feather: 8}]}]);
  const search = referenceIndex([
    {...basic, id: "country-0", terms: "한국과 세계"},
    {...basic, id: "area-1", terms: soft},
    {...basic, id: "area-2", terms: hatch},
  ]);
  assert.equal(search(mapSearchQuery("해안선을 따라 빗금 영역 지도"))[0].item.id, "area-2");
  assert.equal(search(mapSearchQuery("세력 범위 번짐"))[0].item.id, "area-1");
});

test("dense maps retain every index in the original while a late selected point gets an exact patch path", () => {
  const vertices = Array.from({length: 490}, (_, i) => ({
    lon: 70 + Math.sin((i / 245) * Math.PI),
    lat: 20 + Math.cos((i / 245) * Math.PI),
  }));
  const m = {
    ...create("worldMap"),
    zones: Array.from({length: 10}, (_, i) => ({
      fill: "#aabbcc",
      vertices: vertices.map((p) => ({...p, lon: p.lon + i})),
    })),
  } as WorldMapMark;
  const doc: FigureSpec = {...blank, marks: [m]},
    scope = {selected: ["0"]};
  const slim = describe(doc, scope);
  assert(slim.length < JSON.stringify(doc).length / 20);
  const view = JSON.parse(slim).marks[0];
  assert.equal(view.zones.length, 10);
  assert.match(view.zones[9].vertices, /490 local vertices/);
  const path = "/marks/0/zones/9/vertices/461";
  const task = "선택한 꼭짓점 경도를 78.56으로 바꿔줘";
  const geography = mapGuidance(task, doc, scope, create, true);
  const help = operationGuide({
    doc,
    scope,
    task,
    focus: JSON.stringify({layers: [{path: "/marks/0", parts: [{path}]}]}),
    geography,
    create,
    presets: [],
  });
  assert(help.includes(path + "/lon"));
  assert(!help.includes("/zones/0/vertices/461"));
  const base = m.zones![9].vertices[461];
  const out = applyResult(
    doc,
    parseResult(
      JSON.stringify({summary: "선택한 점을 옮겼습니다.", patch: [{op: "replace", path: path + "/lon", value: 78.56}]}),
    ),
    scope,
    new Map(),
    create,
  ).doc;
  const changed = out.marks![0] as WorldMapMark;
  assert.equal(changed.zones![9].vertices.length, 490);
  assert.deepEqual(changed.zones![9].vertices[461], {...base, lon: 78.56});
  assert.deepEqual(changed.zones![8], m.zones![8]);
  assert.notEqual(m.zones![9].vertices[461].lon, 78.56);
});
test("AI selects real neighbours and edits the shared stroke without inventing country labels", () => {
  const m = inserted("유럽 지도에서 프랑스와 독일 사이만 굵은 점선으로 표시해줘") as WorldMapMark;
  assert.deepEqual(m.borderOverrides?.[0]?.ids, ["250", "276"]);
  assert.equal(m.borderOverrides?.[0]?.cap, "round");
  assert((m.borderOverrides?.[0]?.strokeWidth ?? 0) > 1);
  assert(!m.borderOverridesOnly);
  assert(m.borders && m.fillOnly && !m.countries?.length);
  assert.doesNotThrow(() => worldMap(m));
  const g = mapGuidance(
    "독일과 프랑스 국경선을 빨간 이점쇄선으로 바꿔줘",
    {...blank, marks: [m]},
    {selected: ["0"]},
    create,
    true,
  )!;
  assert.match(g.hint, /\/marks\/0\/borderOverrides/);
  assert.match(g.hint, /\["250\/276",0\]/);
  assert(!g.set);
  const no = mapGuidance("미국과 일본 국경선만 남겨줘", blank, {}, create)!;
  assert.match(no.hint, /육상 국경선이 없다/);
  assert(!no.set?.borderOverrides);
  assert(!mapGuidance("두 점 사이에 선분을 그려", blank, {}, create));
});
test("AI composes coast, province and border styles using the print schema", () => {
  const m = inserted(
    "세계 주·도 지도에 국경선은 굵은 실선 해안선은 굵기 0.85 파란 점선 주·도 경계는 얇은 일점쇄선",
  ) as WorldMapMark;
  assert.equal(m.divisions?.country, "world");
  assert.deepEqual(m.borderStyle?.dash, []);
  assert.equal(m.divisions?.dash?.length, 4);
  assert.equal(m.divisions?.borderOverrides, undefined);
  assert.equal(m.coastStyle?.strokeWidth, 0.85);
  assert.equal(m.coastStyle?.stroke, "#245590");
  assert.equal(m.coastStyle?.cap, "round");
  const n = inserted("미국 캐나다 국경선만 남겨줘") as WorldMapMark;
  assert(n.borderOverridesOnly && n.borders);
  assert.deepEqual(n.borderOverrides?.[0].ids, ["124", "840"]);
  assert.doesNotThrow(() => worldMap(n));
});
test("sparse country exclusions distinguish land, labels and borders and preserve hidden codes for restoration", () => {
  const g = mapGuidance("유럽 지도에서 독일과 벨기에만 숨겨 줘", blank, {}, create)!;
  assert.deepEqual(g.set?.exclude, ["056", "276"]);
  assert.equal(g.set?.countries, undefined);
  assert.match(g.hint, /worldMap\.exclude/);
  for (const task of [
    "프랑스와 독일 사이 국경선만 숨겨 줘",
    "유럽 지도에서 독일 지명만 숨겨 줘",
    "유럽 지도에서 독일은 숨기지 마",
  ]) {
    assert.equal(mapGuidance(task, blank, {}, create)?.set?.exclude, undefined, task);
  }
  const m = {...create("worldMap")!, exclude: ["056", "276"]} as WorldMapMark;
  const edit = mapGuidance("독일만 복원해 줘", {...blank, marks: [m]}, {}, create, true);
  assert.match(edit!.hint, /276=독일/);
  assert.match(edit!.hint, /056=벨기에/);
});
test("division AI picks a real shared arc, keeps only intentional exceptions, and points edits to existing rows", () => {
  const created = inserted(
    "미국 주별 지도에서 캘리포니아와 네바다 사이 경계선만 굵은 빨간 일점쇄선으로 바꿔 줘",
  ) as WorldMapMark;
  const d = created.divisions!;
  assert.equal(d.country, "840");
  assert.equal(created.borderOverrides, undefined);
  assert.deepEqual(d.borderOverrides?.[0]?.ids, ["US-CA", "US-NV"]);
  assert.equal(d.borderOverrides?.[0]?.stroke, "#b8262d");
  assert.equal(d.borderOverrides?.[0]?.dash?.length, 4);
  assert.equal(d.borderOverridesOnly, undefined);
  assert.ok(!d.regions?.length);
  assert.doesNotThrow(() => worldMap(created));
  const g = mapGuidance(
    "네바다와 캘리포니아 사이의 경계만 숨겨 줘",
    {...blank, marks: [created]},
    {selected: ["0"]},
    create,
    true,
  )!;
  assert.match(g.hint, /\/marks\/0\/divisions\/borderOverrides/);
  assert.ok(g.hint.includes('["US-CA/US-NV",0]') && g.hint.includes('"hidden":true'));
  const outline = inserted("미국 주 지도에서 캘리포니아주 외곽 경계만 남겨줘") as WorldMapMark;
  assert.equal(outline.divisions?.borderOverrides?.length, 3);
  assert.equal(outline.divisions?.borderOverridesOnly, true);
  const none = mapGuidance("애리조나주와 콜로라도주 사이 경계선을 굵게", blank, {}, create)!;
  assert.match(none.hint, /공유하는 주·도 경계가 없다/);
  assert.deepEqual(none.set?.divisions, {country: "840"});
  const noMap = mapGuidance("두 점 사이에 굵은 선을 그려", blank, {}, create);
  assert.equal(noMap, undefined);
});
test("division boundary requests work from codes, Korean abbreviated names or a theme", () => {
  for (const [task, a, b] of [
    ["세계 주·도 지도에서 서울 경기 사이의 경계선을 파선으로", "KR-11", "KR-41"],
    ["US-CA와 US-NV 사이 선만 굵게", "US-CA", "US-NV"],
    ["벨기에 언어권에서 독일어권과 프랑스어권 사이의 경계를 점선으로", "BE-DE", "BE-FR"],
    ["일본 8개 지방 지도에서 간토와 중부 사이 권역 경계선을 두껍게", "JP-R3", "JP-R4"],
  ]) {
    const m = inserted(task) as WorldMapMark;
    assert.deepEqual(m.divisions?.borderOverrides?.[0]?.ids, [a, b], task);
    assert.doesNotThrow(() => worldMap(m));
  }
});
