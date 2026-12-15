import {boundaryRequest, boundaryContext} from "./boundary-context.js";
import {explicitZone, zoneGuide, zoneRequest, zoneTerms} from "./zone-context.js";
import {domesticLine, roadRequest, koreanJourney, routeGuide, routeTerms} from "./road-context.js";
import {guideRequest} from "./graticules.js";
import {
  divisionCountries,
  divisionParent,
  divisionKey,
  newDivisions,
  schemeName,
  worldDivisions,
  divisionGroup,
} from "../maps/division-index.js";
import type {WorldMapMark} from "../maps/world-types.js";
import {riverById} from "../maps/korea-river-index.js";
import {riverIntent, riverHints} from "./korea-rivers.js";
import type {FigureMark, FigureSpec} from "../types.js";
import {child, markPath} from "../workspace/figure-path.js";
import {containsLayer, hiddenLayer} from "../workspace/layer-selection.js";
import {
  countries,
  divisionPlaces,
  koreaPlaces,
  mapPlaces,
  placeName,
  provinceNames,
  type MapObject,
  type Place,
} from "../maps/map-places.js";
import {koreaGroups, areaName} from "../maps/korea-edit.js";
import {worldTerms, worldContext, worldIntent, orderedCities, coordinateRequest} from "./world-context.js";
import {framePins, fitWorld, focusDivisions, greatLakes, worldViews, rowsOf, formatSequence} from "../maps/map-edit.js";
import type {KoreaMapMark} from "../maps/korea-map.js";
import type {EditScope, PresetFactory} from "./patch.js";

const compact = (text: string) => text.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
const areas = Object.keys(worldViews).sort((a, b) => b.length - a.length);
type Level = KoreaMapMark["level"];
type Match = {at: number; end: number; p: Place};
function mentioned(places: Place[], query: string) {
  const all: Match[] = [];
  for (const p of places) {
    const names = [p.name, ...(p.alias ?? []), ...(/^[A-Z]/.test(p.id) ? [p.id] : [])];
    if (p.group && /^\d+$/.test(p.id) && p.name.length >= 3) {
      names.push(p.name.slice(0, -1));
      if (p.name.includes("시") && p.name.endsWith("구")) names.push(p.name.split("시").at(-1)!);
    }
    for (const term of new Set(names.map(compact))) {
      if (term.length < 2 || /^[a-z]{2}$/.test(term)) continue;
      const at = query.indexOf(term);
      if (at < 0) continue;
      // In a world atlas, unqualified directions, 나라 and 해안 are
      // usually map instructions. An explicit territory or code still wins.
      if (/^[A-Z]/.test(p.id)) {
        if (term === "해안" && query[at + term.length] === "선") continue;
        if (places.length > 200 && /^(?:남쪽|북쪽|동쪽|서쪽|나라|해안)$/.test(term)) continue;
      }
      if (term === "대전" && /^대전(된|체|하|시키)/.test(query.slice(at))) continue;
      if (term === "한국" && /^한국(지리|지도)/.test(query.slice(at))) continue;
      if (term === "한국" && query.includes("대한민국")) continue;
      all.push({at, end: at + term.length, p});
    }
  }
  // Keep the longest spelling first. "경기 광주시" should resolve to the
  // Gyeonggi city alone. A bare "고성군" must keep both candidates.
  all.sort((a, b) => b.end - b.at - (a.end - a.at) || a.at - b.at);
  const results: Match[] = [];
  for (const m of all) {
    if (!results.some((p) => p.p.id === m.p.id || ((p.at !== m.at || p.end !== m.end) && p.at < m.end && p.end > m.at)))
      results.push(m);
  }
  return results.sort((a, b) => a.at - b.at);
}
/** Only a direct object of "hide" is removed from a background. A
 * request to hide a name or a shared border must leave the land intact. */
function backgroundOmissions(query: string, hits: Match[]) {
  const ids = new Set<string>();
  for (const [i, match] of hits.entries()) {
    const suffix = query.slice(match.end);
    if (
      !/^(?:국가|나라|전체)?(?:만|은|는|을|를|도|까지)?(?:지도|배경)?(?:에서는|에서|에선)?(?:만|은|는|을|를)?(?:숨기|숨겨|감춰|감추|빼고|빼줘|제외|생략)/.test(
        suffix,
      )
    )
      continue;
    if (/(?:숨기|감추|생략|제외)지(?:말|않|마)/.test(suffix)) continue;
    for (let j = i; j >= 0; j--) {
      if (j < i && !/^(?:와|과|하고|랑|,|·|및|그리고)$/.test(query.slice(hits[j].end, hits[j + 1].at))) break;
      if (hits.filter((q) => q.at === hits[j].at).length === 1) ids.add(hits[j].p.id);
    }
  }
  return [...ids].sort();
}
function maps(marks: FigureMark[], scope: EditScope = {}, parent = ""): Array<{m: MapObject; path: string}> {
  return marks.flatMap((m, i) => {
    const id = child(parent, i);
    if (m.locked || hiddenLayer(id, scope.hidden ?? new Set())) return [];
    if (m.type === "group") return maps(m.marks ?? [], scope, id);
    if (
      (m.type !== "koreaMap" && m.type !== "worldMap") ||
      (scope.selected?.length && !scope.selected.some((s) => containsLayer(s, id)))
    )
      return [];
    return [{m, path: "/" + markPath(id).join("/")}];
  });
}
const units = {province: "시도", city: "시군", district: "시군구"};
export function mapTerms(marks: FigureMark[]) {
  const terms = new Set<string>();
  for (const {m} of maps(marks)) {
    const places = new Map(mapPlaces(m).map((p) => [p.id, p]));
    if (m.pinScale)
      terms.add(m.pinScale.mode === "area" ? "비례원 지도 원의 넓이" : "도형표현도 구간별 원의 크기 명암 계급 원 기호");
    if (m.zones?.length) terms.add(zoneTerms(m));
    if (m.routes?.length) terms.add(routeTerms(m));
    if (m.pins?.some((p) => p.readout)) terms.add("지점 수치 상자 관측값 규모");
    if (m.windStyle)
      terms.add("지점별 풍향도 풍배도 바람장미 풍향별 관측 횟수 백분율 빈도 기후 " + (m.windStyle.legend?.label ?? ""));
    if (m.pieStyle) terms.add("지점별 원그래프 도넛그래프 구성비 " + m.pieStyle.series.map((q) => q.text).join(" "));
    if (m.pins?.some((p) => p.placeLabel)) terms.add("지명 도시명 지점 설명 카드");
    if (m.pins?.some((p) => p.card?.coordinates)) terms.add("위도 경도 도분초 좌표 카드");
    if (m.type === "koreaMap") {
      terms.add("한국지도 한국지리 행정구역");
      if (m.peninsula) terms.add("한반도 북한 북부");
      if (m.peninsula?.border && m.peninsula.border !== "none") terms.add("군사분계선");
      if (m.boundaries === false) terms.add("백지도 해안선");
      if (m.pins?.length) terms.add("위치점도 관측지점");
      if (m.routes?.length) terms.add("이동 경로");
      terms.add(units[m.level]);
      terms.add(areaName(m));
      for (const code of m.provinces ?? (m.province ? [m.province] : [])) terms.add(provinceNames[code]);
      if (m.districtView) terms.add("시군구 확대도 삽도 " + provinceNames[m.districtView.province]);
      for (const water of [m.rivers, m.districtView?.rivers]) {
        if (!water) continue;
        terms.add("하천 수계");
        for (const id of water.ids) {
          const r = riverById.get(id);
          if (r) terms.add(r.name);
        }
      }
      if (m.scaleBar) terms.add("축척");
      if (m.insets?.length) terms.add("삽도");
    } else {
      if (m.divisions) {
        if (m.divisions.borderOverrides?.length) terms.add("주·도 사이 경계선 외곽선");
        terms.add(m.divisions.scheme ? schemeName(divisionKey(m.divisions)) : "주별 도별 행정구역");
        if (m.divisions.country === "world") {
          terms.add("세계 프로빈스 주·도");
          for (const id of m.divisions.countries?.slice(0, 6) ?? [])
            terms.add(countries.find((p) => p.id === id)?.name ?? "");
        } else terms.add(countries.find((p) => p.id === m.divisions?.country)?.name ?? "");
      }
      terms.add(worldTerms(m));
    }
    if (m.classes) terms.add("단계구분도 범례");
    for (const r of rowsOf(m)) {
      const p = places.get(r.id);
      if (p) terms.add(placeName(p));
    }
  }
  return [...terms].join(" ").slice(0, 270);
}
const divisionRequest =
  /프로빈스|프로빈시|주와도|언어권|언어지역|주별|주경계|구성국별|4대권역|8개지방|9개소권역|도도부현|성별지도|주단위|행정구역|주정부|주·도|주지도|각주에|연방주|주를(색칠|칠해|채색|음영|강조|표시)|주와.+주|states?map|provinces?map/;
function divisionIntent(query: string, foreign: Match[], existing?: MapObject) {
  if (existing?.type === "koreaMap") return;
  if (existing?.divisions) return divisionKey(existing.divisions);
  // ISO subdivision codes can be unambiguous even without a country name.
  const coded = new Set<string>();
  for (const [name] of query.matchAll(/[a-z]{2,3}-[a-z0-9]{1,6}/g)) {
    const owner = divisionParent(name.toUpperCase());
    if (owner) coded.add(owner);
  }
  if (coded.size) {
    if (/전세계|세계전체|세계모든|모든나라|모든국가|전지구/.test(query)) return "world";
    return coded.size === 1 && !/세계|world/.test(query) ? [...coded][0] : divisionGroup([...coded]);
  }
  const has = (id: string) => foreign.some(({p}) => p.id === id);
  if (has("056") && /언어권|언어지역|이중언어|언어구분|언어별|언어사용/.test(query)) return "056:language";
  if (
    has("826") &&
    /구성국|스코틀랜드|잉글랜드|웨일스|웨일즈|북아일랜드/.test(query) &&
    !/주별|주경계|카운티/.test(query)
  )
    return "826:nations";
  if (
    has("392") &&
    /8개?지방|지방별|여덟(개)?지방|긴키지방|간토지방|간사이지방/.test(query) &&
    !/도도부현|현별/.test(query)
  )
    return "392:regions";
  if (has("840") && !/연방주|주별|주경계|주지도/.test(query)) {
    if (/소권역|9(개|대)?(지역|권역)|인구조사9/.test(query)) return "840:divisions";
    if (/4(개|대)?(지역|권역)|중서부|인구조사권역/.test(query)) return "840:regions";
  }
  if (divisionRequest.test(query)) {
    const ids = [
      ...new Set(
        foreign
          .filter((m) => !/^어권/.test(query.slice(m.end)))
          .map((m) => m.p.id)
          .filter((id) => divisionCountries.includes(id)),
      ),
    ];
    if (/전세계|세계전체|세계모든|모든나라|모든국가|전지구/.test(query)) return "world";
    if (ids.length > 1) return divisionGroup(ids);
    if (!ids.length && /세계|프로빈스|world|아시아|유럽|아메리카|아프리카|오세아니아/.test(query)) return "world";
    if (ids.length === 1 && ids[0] === "410" && !/세계|프로빈스|world/.test(query)) return;
    if (ids.length === 1 && !/언어권|언어지역|구성국별|권역|지방|국가별/.test(query)) return ids[0];
  }
  if (/국가별|국경선|대권(?!역)|항로|경유|도시명|도시별|항공로|출발|->|→/.test(query)) return;
  if (localBoundary(query) && foreign.length < 2) {
    const owner = foreign[0]?.p.id;
    if (owner && !divisionCountries.includes(owner)) return;
    const sites = mentioned(divisionPlaces(owner ?? "world"), query);
    const parents = new Set(sites.map((r) => divisionParent(r.p.id)));
    if (sites.length >= 2 && parents.size === 1 && (!parents.has("410") || /세계|프로빈스/.test(query)))
      return [...parents][0];
  }
  const selected = foreign.find(({p}) => p.id !== "410" && divisionCountries.includes(p.id));
  if (!selected) return;
  const country = selected.p.id;
  const hits = mentioned(divisionPlaces(country), query);
  const explicit = divisionRequest.test(query);
  if (
    !explicit &&
    (!hits.some(({at, end}) => /[주현성]$/.test(query.slice(at, end))) || !/지도|음영|채색|칠해|표시/.test(query))
  )
    return;
  return country;
}
const localBoundary = (query: string) =>
  /(?:경계(?!면|조건|값|층)|사이(?:에|의|만)?(?:선|점선|파선|굵|가는선|이중선|실선))/.test(query);
type Result = {type: MapObject["type"]; hint: string; set?: Record<string, unknown>};
export function mapGuidance(
  task: string,
  doc: FigureSpec,
  scope: EditScope,
  create: PresetFactory,
  edit = false,
): Result | undefined {
  const query = compact(task);
  const current = maps(doc.marks ?? [], scope);
  if (!current.length && scope.selected?.length) return;
  const water = riverIntent(query);
  const rose = /풍향도|풍배도|바람장미|풍향별관측|풍향관측지도|windrose/.test(query);
  const pie = /원그래프|도넛차트|도넛그래프|구성비|항만별|품목별비중|piechart/.test(query);
  const zones = zoneRequest(query);
  const foreign = mentioned(countries, query);
  const selected = current[0]?.m;
  const existing = edit || scope.selected?.length ? selected : undefined;
  const maybeInside = localBoundary(query);
  const division = divisionIntent(query, foreign, existing);
  const inkRequest = boundaryRequest(query, foreign.length) || !!(division && maybeInside);
  const geographic =
    inkRequest ||
    zones ||
    rose ||
    domesticLine.test(query) ||
    (pie && /항만별|지점별|항구별|도시별/.test(query)) ||
    coordinateRequest.test(query) ||
    guideRequest.test(query) ||
    water.domestic ||
    divisionRequest.test(query) ||
    /(지도|세계전도|확대도|확대삽도|위치점도|도형표현도|비례기호도|단계구분도|국가별|행정구역|시군구|권역별|등치지역도|한반도|위경도|좌표카드|경위도|위경망|경위망|위경선|경위선|지구본|도법|koreamap|worldmap)/.test(
      query,
    );
  if (
    !current.length &&
    !geographic &&
    !roadRequest.test(query) &&
    !/(항로|경유|도시|거쳐|거치는|대권(?!역)|항공로|연결|→|경로|노선|->)/.test(query)
  )
    return;
  const intent = worldIntent(task);
  if (!current.length && !geographic && !intent.travel) return;
  const view =
    areas.find((s) => query.includes(compact(s))) ??
    (/북극/.test(query)
      ? "북극 중심"
      : /남극/.test(query)
        ? "남극 중심"
        : /지구본/.test(query)
          ? "지구본 · 동아시아"
          : undefined);
  const groups = koreaGroups.filter((g) => g.ids.length > 1 && query.includes(g.name));
  const broad = mentioned(koreaPlaces("province"), water.places);
  const local = mentioned(koreaPlaces("city"), water.places);
  const ward = mentioned(koreaPlaces("district"), water.places);
  const peninsula =
    /한반도|군사분계선|북한(?:의)?(?:기후|강수|지점|백지도)/.test(query) &&
    !/세계지도|국가별|세계전도|동아시아지도|worldmap/.test(query) &&
    !division;
  const worldwide =
    (inkRequest && foreign.length >= 2) ||
    coordinateRequest.test(query) ||
    !!division ||
    !!view ||
    (intent.international && !water.domestic && !/시군|행정구역|한국지도|시도별/.test(query)) ||
    /세계지도|세계지리|세계전도|worldmap|국가별|북한(?!강)/.test(query);
  const domestic =
    intent.korean ||
    domesticLine.test(query) ||
    water.domestic ||
    !!groups.length ||
    /한국지도|한국지리|우리나라|남한|시군|행정구역|koreamap/.test(query) ||
    broad.length + local.length + ward.length > 0;
  const type =
    existing?.type ??
    (peninsula
      ? "koreaMap"
      : worldwide
        ? "worldMap"
        : domestic
          ? "koreaMap"
          : foreign.length
            ? "worldMap"
            : (selected?.type ?? "worldMap"));
  const level: Level =
    existing?.type === "koreaMap"
      ? existing.level
      : /시군구|자치구|구별지도|구별로|일반구/.test(query) || ward.some((a) => a.p.name.endsWith("구"))
        ? "district"
        : /시군|시·군|시별|군별|도시별/.test(query) || local.some((a) => a.p.id.length === 5)
          ? "city"
          : "province";
  const journey =
    type === "koreaMap" && intent.korean
      ? koreanJourney(query, orderedCities(intent.cities, intent.hits, task))
      : undefined;
  const scopeIds =
    peninsula || (journey && !groups.length)
      ? []
      : groups.length
        ? [
            ...new Set([
              ...groups.flatMap((g) => g.ids),
              ...broad.map((a) => a.p.id),
              ...local.map((a) => a.p.id.slice(0, 2)),
            ]),
          ].sort()
        : broad.length === 1 &&
            (level !== "province" || water.domestic) &&
            local.every((x) => x.p.id.slice(0, 2) === broad[0].p.id)
          ? [broad[0].p.id]
          : [];
  const active = division
    ? divisionPlaces(division)
    : existing
      ? mapPlaces(existing)
      : type === "worldMap"
        ? countries
        : koreaPlaces(level).filter((p) => !scopeIds.length || scopeIds.includes(p.id.slice(0, 2)));
  const hits = mentioned(active, type === "koreaMap" ? water.places : query);
  const unique = hits.filter((a) => !hits.some((b) => a !== b && a.at === b.at));
  const notes = [
    division
      ? schemeName(division) +
        " 지도는 worldMap.divisions=" +
        JSON.stringify({...newDivisions(division), regions: []}) +
        ". 해당 지역은 divisions.regions에만 쓴다. countries는 국가 전용이다. divisions.boundaries는 all(전체),contrast(음영·무늬가 다른 경계),none(내부 경계 생략). divisions.isolate=true이면 주변 국가를 숨긴다. 현대 경계 기준. 지명과 일치하는 지역만 표시한다."
      : type === "koreaMap"
        ? "한국 행정구역은 koreaMap을 사용한다. level=" +
          level +
          " (" +
          units[level] +
          '). regions[].id는 해당 단위의 문자열 코드. province와 provinces는 동시에 쓰지 않는다. view 생략 시 자동 맞춤. view는 EPSG:5179의 east,north와 가로 거리 km다. 내부 경계를 숨기는 백지도는 boundaries:false. 한반도는 전국 범위에서 peninsula:{border:"none"}와 boundaries:false를 함께 쓴다. 군사분계선은 border:"dashed", 주변국 윤곽은 peninsula.neighbors:"all", 접경 지역만은 "adjacent". 북부는 지점 표시 가능, 행정구역 코드 없음. 관측 지점은 pins:[{lon:126.978,lat:37.5665,label:"A"}]처럼 실제 경도·위도(도)를 사용한다. 기호 없는 점도 label은 빈 문자열로 둔다. routes[].from,to는 0부터 세는 지점 순번이다. 지명을 픽셀로 그리지 않는다.'
        : "세계지도는 worldMap. countries[].id는 3자리 문자열. pins[]에는 lon,lat,label(빈 문자열 허용)이 필요하다. routes[].from,to는 0부터 세는 핀 인덱스. 경로는 좌표로 계산한다. 현대 경계이므로 과거 영토를 임의로 채우지 않는다. 채색 국가도 동일한 점선으로 표시하려면 fillOnly:true를 쓴다. 일부 국경만 그리려면 borders:true, borderScope:{ids:[세 자리 문자열],mode:each(선택국에 닿은 경계) 또는 outline(선택국 외곽) , between(선택국 사이만), hideWithin(선택국 사이 숨김)}.",
  ];
  if (division && worldDivisions(division))
    notes.push(
      '세계 주·도는 divisions.country="world". 일부 국가만 세분할 때 divisions.countries에 3자리 국가 코드 배열을 둔다. 전체는 countries를 생략한다. divisions.regions에는 US-CA, KR-11 같은 상위국 포함 코드를 사용한다. 표시를 숨겨도 기존 regions 행을 보존한다. 국경은 borders와 borderStyle, 주·도 경계는 divisions.stroke, strokeWidth, dash로 분리한다.',
    );
  if (type === "worldMap" && /국가만|나라만|만표시|주변국|배경국가|다른나라|국가제외/.test(query))
    notes.push(
      '배경 국가만 제한하려면 worldMap.include에 국가 번호 문자열을 넣는다. 예를 들어 ["840","124","484"]는 미국·캐나다·멕시코만 표시하며 countries의 수치는 보존된다.',
    );
  if (type === "worldMap" && /산업지역|해안선|오대호|분포영역|공업지역/.test(query))
    notes.push(
      "분포 음영은 핀의 area.underlay=true로 해안선 아래에 둔다. 핀의 leaderGap=2로 지시선을 글자 직전에 자른다. 호수에서 국경을 숨길 때만 지도에 hideLakeBorders:true를 쓴다.",
    );
  if (division && /떨어진|갈래|월경지|언어권|미시간|두반도/.test(query))
    notes.push(
      '떨어진 같은 구역을 하나로 가리키려면 한 행에 label, dx, dy, leader:true, leaderStyle:"fork"를 넣고 글자를 구역 바깥으로 옮긴다. 끝점은 자동 계산된다.',
    );
  if (hits.length !== unique.length) notes.push("동명 지역은 상위 지명이 확인될 때만 지정한다.");
  const omitted = type === "worldMap" && !division ? backgroundOmissions(query, foreign) : [];
  if (
    type === "worldMap" &&
    (omitted.length ||
      /숨긴국가|다시보이|복원/.test(query) ||
      (existing?.type === "worldMap" && existing.exclude?.length))
  ) {
    const hidden = existing?.type === "worldMap" ? (existing.exclude ?? []) : [];
    notes.push(
      "국가 자체를 숨길 때 worldMap.exclude에 3자리 코드만 추가한다. countries·divisions의 행과 기호, 기존 숨김은 보관한다. 복원은 해당 코드만 제외하고 빈 exclude는 제거한다. 국경이나 글자만 숨길 때는 이 설정을 쓰지 않는다.",
    );
    if (omitted.length) notes.push("이번에 숨길 국가 " + JSON.stringify(omitted));
    if (hidden.length)
      notes.push(
        "기존 숨김 " +
          countries
            .filter((p) => hidden.includes(p.id))
            .slice(0, 40)
            .map((p) => p.id + "=" + p.name)
            .join(", "),
      );
  }
  const field = division ? "divisions/regions" : type === "koreaMap" ? "regions" : "countries";
  const options = new Map(hits.map((q) => [q.p.id, q.p]));
  const byCode = new Map(active.map((p) => [p.id, p]));
  for (const r of existing ? rowsOf(existing) : []) {
    const p = byCode.get(r.id);
    if (p) options.set(p.id, p);
  }
  if (!hits.length || active.length <= 28)
    for (const p of active.slice(0, active.length <= 32 ? 32 : 0)) options.set(p.id, p);
  const zoneOnly =
    (zones || (!!existing?.zones?.length && /영역|꼭짓점|꼭지점|선택한점/.test(query))) &&
    !/국가별|지역별|행정구역|시군구|countries|regions/.test(query);
  if (!zoneOnly && options.size)
    notes.push(
      "이 범위의 유효 코드 " +
        [...options.values()]
          .slice(0, 36)
          .map((p) => JSON.stringify(p.id) + "=" + placeName(p))
          .join(", "),
    );
  if (existing?.type === "worldMap" && division && !existing.divisions) {
    const {scale, equator, centralMeridian} = focusDivisions(existing, division);
    notes.push(
      "현재 지도 " +
        current[0].path +
        " 아래에 divisions 객체 전체를 add한다. 국가별 표시는 보존한다. 선택한 지역에 맞추는 투영 값 " +
        JSON.stringify({scale, equator, centralMeridian}),
    );
  } else if (existing && !zoneOnly) {
    const path = current[0].path + "/" + field;
    const mentionedCodes = new Set(hits.map((q) => q.p.id));
    const ids = rowsOf(existing).map((r, i) => [i, r.id] as const);
    if (ids.length > 42) ids.sort((a, b) => Number(mentionedCodes.has(b[1])) - Number(mentionedCodes.has(a[1])));
    notes.push(
      "현재 지도 " +
        path +
        " 배열의 [인덱스,코드] " +
        JSON.stringify(ids.slice(0, 42)) +
        ". 이미 있는 코드는 그 행에서 수정하고, 새 코드는 한 번만 추가한다. 배열이 없으면 배열 자체를 add한다.",
    );
  }
  const zone = zones && !existing && !edit ? explicitZone(task) : undefined;
  notes.push(...zoneGuide(query, existing, current[0]?.path, !!zone));
  if (!zoneOnly)
    notes.push(
      "행별 음영과 기호는 " +
        field +
        " 배열에서 fill, label, dx, dy, leader로 제어한다. value는 classes를 정의할 때만 쓴다. breaks는 오름차순이고 colors는 경계 수보다 하나 많다.",
    );
  if (!zoneOnly && /빗금|사선|점무늬|평행선|무늬|패턴|해칭|hatch/.test(query))
    notes.push(
      field +
        ' 각 행에 pattern:{"kind":"hatch","spacing":6,"angle":45,"size":1}을 넣으면 실제 영역 내부만 빗금 처리된다. 점 무늬는 kind="dots", size는 점 반지름이다. 무늬마다 선·점을 낱개로 추가하지 않는다.',
    );
  if (
    selected?.pinScale ||
    /비례원|도형표현도|비례기호|구간별원|인구규모|원(?:의)?(?:크기|면적|넓이)|크기가다른원|원기호/.test(query)
  )
    notes.push(
      '원 기호는 지도 자체의 pinScale과 pins를 쓴다. 각 핀의 lon,lat,label은 필수다. 수치가 있으면 value(0 이상), 구간만 알려지면 band(1부터 순서대로) 중 하나만 넣는다. 수치를 지어내지 않는다. 넓이 비례는 pinScale:{"mode":"area","referenceValue":400,"referenceRadius":12,"legend":{"title":"인구","unit":"(만 명)"}}. 구간별 크기와 명암은 pinScale:{"mode":"bands","bands":[{"min":0,"radius":3,"fill":"#fff"},{"min":200,"radius":7,"fill":"#999"}],"legend":{}}. min은 오름차순, 시작값 포함. band는 bands 모드에서만 허용한다. 범례는 자동이다.',
    );
  notes.push(...routeGuide(query, existing, current[0]?.path));
  if (journey)
    notes.push(
      "도시 중심의 좌표를 연결한 개략 노선이다. 실제 역 위치나 선로 위치로 해석하지 않는다. " + JSON.stringify(journey),
    );
  if (selected?.windStyle || rose)
    notes.push(
      '풍향별 빈도에는 koreaMap 또는 worldMap을 쓴다. 지도에 "windStyle":{"radius":36,"step":10,"rings":2,"legend":{"x":18,"y":16}}를 한 번 지정한다. pins의 해당 지점에 {"lon":128.08,"lat":35.31,"symbol":"none","label":"","windRose":{"values":[6,4,5,9,20,15,4,7]}}처럼 넣는다. values는 북쪽부터 시계 방향으로 8개 또는 16개의 백분율이다. 무풍을 임의 배분하거나 합계를 100으로 정규화하지 않는다. 없는 관측값을 지어내지 않는다. 다른 기호·지점·경계는 유지한다.',
    );
  if (selected?.pieStyle || pie)
    notes.push(
      '지점에 연결된 구성비는 지도에 pieStyle을 한 번 넣고 pins의 각 행에 pie를 추가한다. 예시 {"pieStyle":{"radius":54,"hole":0.38,"series":[{"text":"A","fill":"white"},{"text":"B","fill":"#aaaaaa"}],"legend":{"x":33,"y":35}}}. 지점에는 lon,lat,label과 "pie":{"dx":75,"dy":0,"center":{"text":"총량"},"slices":[{"value":40},{"value":60}]}. 각 지점의 항목 수와 순서는 series와 같다. 실제 값은 제공된 자료만 쓴다. 관측값 0도 유지하고, 자료가 없는 지점은 pie를 생략한다. 비율과 연결선은 자동으로 그린다. dx,dy는 지점에서 그래프 중심까지 종이 위 거리다.',
    );
  if (/수치상자|지진규모|진앙지|관측값|지점.{0,9}(?:숫자|수치)/.test(query))
    notes.push(
      '각 지점의 수치는 pins[]의 value에 실제로 제공된 0 이상의 수치만 넣고 readout:{}으로 기호 아래에 인쇄한다. 기호 위는 readout:{"above":true}. 단위, 음수, 답란 등 별도 인쇄 문구는 readout:{"text":"−4 ℃"}로 쓴다. 모든 원이 같은 크기면 pinScale을 만들지 않는다.',
    );
  if (/좌표카드|위도|경도|도분초|위경도|경위도|동경[0-9]|북위[0-9]/.test(query))
    notes.push(
      '지점 좌표를 인쇄할 때는 해당 pins 행의 lon, lat에 십진 도를 넣고 label은 제목만 쓴다. 예를 들어 dx:50,dy:60,leader:true,card:{"width":102,"align":"center","connector":"elbow","coordinates":{"axis":"lat","format":"dms"}}. axis는 lat, lon, both, format은 dms, dm, decimal. 좌표가 없는 축을 추측해 기입하지 않는다.',
    );
  if (/번호|단서|설명상자|설명카드|설명문|답란|빈칸|행적|연표|사건을/.test(query))
    notes.push(
      '지도 설명은 지점 또는 지역 행에 label,dx,dy,leader:true,card:{"width":136,"corner":6,"badge":"1"}을 붙인다. dx,dy는 종이 위 카드 중심까지의 거리다. card.connector는 line, dashed, elbow(직각), wedge(말풍선) 중 선택한다. label 안 [[(가)]]는 사각 답란, __단서__는 밑줄이다. 여러 줄도 된다.',
    );
  if (/행적|제목|설명카드|연표|지시선.*여백/.test(query))
    notes.push(
      "카드에 첫 줄 제목과 본문이 있으면 label에서 줄바꿈으로 구분하고 card.titleSize를 지정한다. titleAlign은 left, center, right 중 하나, titleGap은 제목 아래 여백, titleRule은 가로 구분선, leaderHalo는 지시선 양쪽 흰 여백이다. 원도대로 줄바꿈을 고정할 때는 card.wrap=false, fitLines=true를 함께 지정한다.",
    );
  if (/지명|도시명|장소명|설명상자|설명카드|설명문|사건을/.test(query))
    notes.push(
      '지명과 긴 설명이 모두 필요하면 같은 pins 행의 label에 설명, card에 상자 설정, placeLabel:{"text":"도쿄","dx":0,"dy":-17,"fontSize":14,"labelFont":"gothic"}에 지명을 넣는다. 두 위치의 기준은 모두 지점이다. 지명만 필요하면 label 하나로 충분하다.',
    );
  if (/범례|견본/.test(query))
    notes.push(
      '독립 범례는 mapLegend 프리셋의 entries에 {"id":"K1","symbol":"swatch","text":"설명","fill":"#ddd","size":24,"height":14}처럼 쓴다. 지도와 같은 pattern도 복사할 수 있다.',
    );
  const world =
    type === "worldMap" && !division
      ? worldContext(
          task,
          intent,
          view,
          create,
          existing?.type === "worldMap" ? {m: existing, path: current[0].path} : undefined,
        )
      : undefined;
  if (world) notes.push(...world.notes);
  const sheet =
    inkRequest && type === "worldMap" && !world?.set.coordinateGrid
      ? ((existing ?? create("worldMap")) as WorldMapMark | undefined)
      : undefined;
  const boundary =
    sheet?.type === "worldMap" && !sheet.coordinateGrid
      ? boundaryContext(
          division && !sheet.divisions ? {...sheet, divisions: newDivisions(division)} : sheet,
          query,
          foreign.map((hit) => hit.p.id),
          existing ? current[0]?.path : undefined,
          division ? unique.map(({p}) => p.id) : [],
          !!division && unique.length !== hits.length,
        )
      : undefined;
  if (boundary) notes.push(...boundary.notes);
  const rivers =
    type === "koreaMap"
      ? riverHints(
          query,
          water,
          existing?.type === "koreaMap"
            ? existing
            : {type: "koreaMap", x: 0, y: 0, width: 1, height: 1, level, ...(scopeIds.length && {provinces: scopeIds})},
          existing ? current[0]?.path : undefined,
        )
      : undefined;
  if (
    type === "koreaMap" &&
    (/확대도|확대지도|확대창|확대삽도/.test(query) || (existing?.type === "koreaMap" && existing.districtView))
  )
    notes.push(
      '시도별 시군구 확대도는 koreaMap.districtView 한 개로 만든다. x,y는 지도 좌상단 기준, width,height는 지도 안쪽 크기. province는 본지도에 포함된 시도 2자리, regions는 그 시도의 시군구 5자리 id만 허용한다. 예: 서울 {province:"11",x:150,y:5,width:92,height:76,sourceFrame:true,bend:-0.14,regions:[{id:"11710",fill:"#b2b2b2"}]}. 요청한 지역만 표시한다. 한강이 확대도에만 필요하면 districtView.rivers.ids=["1000010"].',
    );
  if (rivers) notes.push(...rivers.notes);
  const hint = notes.join("\n");
  if (existing || edit) return {type, hint};
  const set: Record<string, unknown> = {};
  if (type === "koreaMap") {
    set.level = level;
    if (journey) Object.assign(set, journey);
    if (peninsula) {
      set.peninsula = {
        border: /분계선.{0,6}(숨|없이|제외)/.test(query)
          ? "none"
          : /군사분계선/.test(query)
            ? /실선/.test(query)
              ? "solid"
              : "dashed"
            : "none",
        ...(/주변국|주변해안|접경/.test(query) && {
          neighbors: /(?:주변국|주변해안).{0,6}(숨|없이|제외)/.test(query)
            ? "none"
            : /접경/.test(query)
              ? "adjacent"
              : "all",
        }),
      };
    }
    if (peninsula || /백지도|행정(?:구역)?경계(?:선)?(?:를)?(?:숨|없이|빼고)/.test(query)) set.boundaries = false;
    if (rivers?.ids.length)
      set.rivers = {ids: rivers.ids, ...(!scopeIds.length && {fill: "#252525", strokeWidth: 0.5})};
    if (scopeIds.length === 1) set.province = scopeIds[0];
    else if (scopeIds.length > 1) set.provinces = scopeIds;
  } else if (division) {
    const template = create("worldMap") as WorldMapMark | undefined;
    if (template?.type === "worldMap") {
      const lens = division === "world" && view ? fitWorld(template, view) : focusDivisions(template, division);
      Object.assign(set, {
        scale: +lens.scale.toFixed(6),
        equator: +lens.equator.toFixed(5),
        centralMeridian: +lens.centralMeridian.toFixed(5),
        ...(worldDivisions(division) && {borders: true, borderStyle: {dash: []}, fillOnly: true}),
        ...(lens.projection && {projection: lens.projection}),
        equatorLabel: false,
      });
    }
    if (["840", "124"].includes(division.slice(0, 3)) && /오대호|미시간(주)?(의)?(두|상부|하부|반도)/.test(query))
      set.lakes = {names: [...greatLakes]};
    set.divisions = {
      ...newDivisions(division),
      ...(/주변국가없이|주변국가숨|본토만|영토만|국가만/.test(query) && {isolate: true}),
      ...(/같은색|다른색만|다른색경계/.test(query) && {boundaries: "contrast"}),
    };
  } else if (world) Object.assign(set, world.set);
  if (
    type === "worldMap" &&
    !division &&
    !world?.set.coordinateGrid &&
    unique.length &&
    unique.length === hits.length &&
    /(만표시|만남|만보이|나라만|국가만)/.test(query) &&
    !/기호만|지점만|선만|이름만|지명만|색만/.test(query)
  ) {
    set.include = unique.map(({p}) => p.id);
  }
  if (omitted.length && !world?.set.coordinateGrid) set.exclude = omitted;
  const sequence = /\(가\)|가나다/.test(query) ? "korean" : /㉠/.test(task) ? "jamo" : "latin";
  if (
    zoneOnly &&
    type === "worldMap" &&
    !division &&
    /역사|세계사|제국|식민지|세력|지배/.test(query) &&
    !/현대국경|국경(?:선)?(?:도|포함|표시)|국경선을그/.test(query)
  )
    set.borders = false;
  if (zone) {
    set.zones = [zone];
    // Frame only the requested vertices. No hidden support pins are saved.
    if (
      type === "worldMap" &&
      !view &&
      !set.projection &&
      !set.coordinateGrid &&
      !division &&
      !world?.set.pins?.length &&
      !/세계전도|전세계|지구본|도법/.test(query)
    ) {
      const template = create("worldMap") as WorldMapMark | undefined;
      if (template?.type === "worldMap") {
        const view = framePins({...template, pins: zone.vertices.map((p) => ({...p, label: ""})), routes: undefined});
        Object.assign(set, {
          scale: +view.scale.toFixed(6),
          equator: +view.equator.toFixed(5),
          centralMeridian: +view.centralMeridian.toFixed(5),
        });
      }
    }
  }
  if (boundary) {
    const {divisions, ...styles} = boundary.set;
    Object.assign(set, styles);
    if (divisions) set.divisions = {...(set.divisions as object), ...divisions};
    if (
      !view &&
      !set.projection &&
      !set.pins &&
      !division &&
      !zone &&
      boundary.set.borderOverrides?.length &&
      !/세계전도|전세계|지도전체|지구본|도법/.test(query)
    )
      Object.assign(set, boundary.fit());
  }
  const styleOnly = boundary && !/음영|채색|색칠|나라에|지역에|기호|라벨|지명|국가명|이름도/.test(query);
  if (
    !styleOnly &&
    !omitted.length &&
    !zoneOnly &&
    unique.length &&
    unique.length <= 24 &&
    (!journey || /음영|채색|색칠|칠해|회색|강조/.test(query))
  )
    (division ? (set.divisions as Record<string, unknown>) : set)[division ? "regions" : field] = unique.map(
      ({p}, i) => ({
        id: p.id,
        ...(/음영|채색|색칠|칠해|회색|강조/.test(query) ? {fill: "#b3b3b3"} : {}),
        ...(!journey && /기호|라벨|표시|지명|국가명|\(가\)|a[,·]?b/.test(query)
          ? {label: /지명|국가명/.test(query) ? p.name : formatSequence(sequence, i)}
          : {}),
      }),
    );
  return {type, hint, ...(Object.keys(set).length ? {set} : {})};
}
