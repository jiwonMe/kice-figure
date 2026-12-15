import {isHyperwar} from "./territories.js";
import {zoneRequest} from "./zone-context.js";
import {domesticLine, roadRequest} from "./road-context.js";
import {coordinateGrid} from "../maps/coordinate-grid.js";
import {guideRequest, namedGraticules} from "./graticules.js";
import {atCity, cityMentions, type City} from "../maps/world-cities.js";
import {waterMentions, waterTitle} from "../maps/water-choices.js";
import {fitWorld, framePins, formatSequence, changeProjection} from "../maps/map-edit.js";
import {mapItems, arrangeLabels} from "../maps/map-labels.js";
import {projectionNames} from "../maps/world-projection.js";
import type {WorldMapMark, WorldProjection} from "../maps/world-types.js";
import type {PresetFactory} from "./patch.js";

export const coordinateRequest =
  /좌표망|(?:위경|경위)도(?:좌표도|격자)|해안선없이.*(?:경위도|위경도|위선|경선)|(?:경위도|위경도).*해안선없이/;
export function worldTerms(m: WorldMapMark) {
  const words = new Set(["세계지도 세계지리", projectionNames[m.projection ?? "miller"]]);
  if (m.borderOverrides?.length) words.add("국경선 지정 국경 강조");
  if (m.coastStyle) words.add("해안선");
  if (m.divisions?.country === "world") words.add("세계 주도 주·도 프로빈스 행정구역");
  if (m.routes?.length) {
    words.add("경로 이동 항로");
    for (const r of m.routes) {
      words.add(r.mode === "straight" ? "직선 연결" : r.mode === "curve" ? "곡선 경로" : "대권");
      if (r.arrow) words.add("화살표 이동 방향 출발지 도착지");
    }
  }
  if (m.enlargements?.length) words.add("확대도 확대 지도 삽도 전도 위치도 연결선");
  if (m.scaleBar || m.enlargements?.some((q) => q.scaleBar)) words.add("축척 거리 km 확대 비율");
  if (m.pins?.length) words.add("위치점도");
  if (m.pins?.some((p) => p.area)) words.add("범위 영역");
  if (m.pins?.some((p) => p.area?.edge === "soft")) words.add("음영 부드러운");
  if (coordinateGrid(m)) words.add("경위도 좌표망 위경도 격자 위선 경선 적도 본초자오선 위치점도");
  if (m.grid) words.add("위경선 경위망 위도 경도");
  if (m.graticules?.length) {
    words.add("위경선 도곽 눈금 위도 경도");
    for (const g of m.graticules) {
      if (g.axis === "lat" && g.degrees === 0) words.add("적도");
      if (g.axis === "lat" && Math.abs(g.degrees) === 23.5) words.add(g.degrees > 0 ? "북회귀선" : "남회귀선");
      if (g.axis === "lon" && g.degrees === 0) words.add("본초자오선");
    }
  }
  if (m.centerLatitude === 90) words.add("북극 중심");
  if (m.centerLatitude === -90) words.add("남극 중심");
  if (m.rivers) words.add("하천 수계");
  if (m.lakes) words.add("호수");
  for (const n of [...(m.rivers?.names ?? []), ...(m.lakes?.names ?? [])]) words.add(waterTitle(n));
  for (const pin of m.pins ?? []) {
    const city = atCity(pin);
    if (city) words.add(city.name);
  }
  return [...words].join(" ");
}
const trip =
  /(?:항로|항공로|여행|경유|이동경로|이동로|지나|거쳐|거치는|대권(?!역)|최단항로|노선|경로|이어[주줘]|연결|→|->)/;
export function worldIntent(text: string) {
  const compact = text.replace(/\s/g, "");
  const journey = trip.test(compact) || roadRequest.test(compact);
  const water = waterMentions(text);
  const hits = cityMentions(text);
  const ambiguous = hits.some((c) => c.cities.length !== 1);
  const cities = hits.flatMap((c) => (c.cities.length === 1 ? [c.cities[0]] : []));
  const travel = journey && hits.length >= 2;
  const country = cities.some((c) => c.country !== "대한민국");
  const route = travel && !ambiguous;
  return {
    hits,
    cities,
    water,
    route,
    travel,
    korean: route && !country,
    international: country || (travel && ambiguous) || !!water.rivers.length || !!water.lakes.length,
  };
}

/** Add retrieval terms only to the local search, never to the user message. */
export function mapSearchQuery(text: string) {
  const q = text.replace(/\s/g, "");
  if (isHyperwar(text)) return text + " 세계사 역사 지도 유라시아 지배 영역 해안선 음영 세력 범위";
  if (zoneRequest(q.toLowerCase())) return text + " 지도 자유 영역 음영";
  if (coordinateRequest.test(q)) return text + " 경위도 좌표망 위선 경선 위치점도";
  if (
    !/세계지도|세계지리|세계전도|해외/.test(q) &&
    (domesticLine.test(q) ||
      (roadRequest.test(q) && /한국|우리나라|남한/.test(q)) ||
      ((trip.test(q) || roadRequest.test(q)) && worldIntent(text).korean))
  )
    return text + " 한국지리 이동 교통로 노선도 경유점";
  if (/국경선?|프로빈스|세계주·?도/.test(q) && !/한반도|한국지도/.test(q)) return text + " 세계지도 세계지리";
  if (!trip.test(q) || /(시군|행정구역|한국지도|시도별|koreamap)/i.test(q)) return text;
  const hits = cityMentions(text);
  if (hits.length < 2) return text;
  return text + " 세계지도 위치점도 이동 경로 항로";
}
function projectionOf(query: string): WorldProjection | undefined {
  if (/방위정거|방위등거리/.test(query)) return "azimuthal";
  if (/정사도법|지구본/.test(query)) return "orthographic";
  if (/메르카토르/.test(query)) return "mercator";
  if (/내추럴어스도법|naturalearth(?:1|projection)/.test(query)) return "naturalEarth";
  if (/이퀄어스|equalearth/.test(query)) return "equalEarth";
  if (/정거원통/.test(query)) return "equirectangular";
  if (/정각원뿔/.test(query)) return "conic";
}
export function orderedCities(cities: City[], hits: ReturnType<typeof cityMentions>, text: string) {
  if (cities.length < 3 || cities.length !== hits.length) return cities;
  const destination = hits.findIndex((h) => /^\s*까지/.test(text.slice(h.end)));
  if (destination <= 0 || destination === hits.length - 1 || !/경유|거치|거친|거쳐/.test(text)) return cities;
  return [...cities.filter((_, i) => i !== destination), cities[destination]];
}
export function worldContext(
  text: string,
  intent: ReturnType<typeof worldIntent>,
  view: string | undefined,
  create: PresetFactory,
  current?: {m: WorldMapMark; path: string},
) {
  const {water, hits, route} = intent;
  const query = text.toLowerCase().replace(/\s/g, "");
  const notes: string[] = [];
  const set: Partial<WorldMapMark> = {};
  const plane = coordinateRequest.test(query) || !!(current && coordinateGrid(current.m));
  if (plane) {
    notes.push(
      '해안선 없는 경위도 좌표망은 worldMap.coordinateGrid:{"latitude":30,"longitude":60}을 쓴다. latitude는 위선 간격(5~90°), longitude는 경선 간격(5~180°). 숫자를 숨길 때만 labels:false. 선과 숫자는 자동으로 그리므로 lines, grid, graticules를 추가하지 않는다. 위치는 pins:[{"lon":120,"lat":35,"label":""}]처럼 쓰고 서경·남위는 음수다. 일반 지도로 전환할 때는 coordinateGrid.hidden:true로 설정한다.',
    );
    if (!current) {
      const lat = query.match(/(?:위선(?:간격)?|위도간격)(\d{1,3})(?:°|도)|위도(\d{1,3})(?:°|도)간격/);
      const lon = query.match(/(?:경선(?:간격)?|경도간격)(\d{1,3})(?:°|도)|경도(\d{1,3})(?:°|도)간격/);
      const both = !lat && !lon ? query.match(/(\d{1,3})(?:도|°)간격/)?.[1] : undefined;
      const interval = (match: RegExpMatchArray | null, fallback: number, max: number) =>
        Math.min(max, Math.max(5, Number(match?.[1] ?? match?.[2] ?? both ?? fallback)));
      set.coordinateGrid = {
        latitude: interval(lat, 30, 90),
        longitude: interval(lon, 60, 180),
        ...(/숫자없이|눈금글자없이/.test(query) && {labels: false}),
      };
    }
  }
  if (!plane && (/확대도|확대지도|확대삽도|부분확대|삽입지도|삽도/.test(query) || current?.m.enlargements?.length))
    notes.push(
      '확대도는 worldMap.enlargements:[{"lon":127,"lat":37,"zoom":4,"x":10,"y":10,"width":110,"height":80}]을 쓴다. 위치 x,y는 전도 왼쪽 위 기준이고 범위 테두리와 연결선은 자동으로 그린다. 전도와 확대도는 같은 pins, routes를 사용한다. 기호는 기본으로 확대도에만 표시하며 labels:"both"로 양쪽에 쓸 수 있다. 작은 섬은 해당 창의 sourceDot:2.5로 전도에 중심점만 표시하고 cornerRadius,margin,linkWidth로 둥근 창과 흰 여백과 연결선 굵기를 지정한다. 별도 지도를 복제하지 않는다.',
    );
  if (
    !plane &&
    (/축척|거리표시|거리눈금|거리자/i.test(query) ||
      current?.m.scaleBar ||
      current?.m.enlargements?.some((q) => q.scaleBar))
  )
    notes.push(
      '세계 지도와 확대도 거리 표시는 해당 worldMap 또는 해당 enlargements 원소의 scaleBar로 지정한다. 예시 {"x":12,"y":92,"km":50,"fontSize":12}. x,y는 각 창 안의 왼쪽 눈금 위치이고 km가 없으면 자동 거리다. 두 끝점은 그 지도 안에 둔다. 확대도에서만 영역을 강조하면 overviewPins:false를 그 창에 둔다.',
    );
  const named = guideRequest.test(query);
  if (!plane && (named || (/위경선|경위선|위경망|경위망/.test(query) && current?.m.graticules?.length))) {
    notes.push(
      '일부 기준선과 눈금은 worldMap.graticules 배열을 쓴다. 일부 구간만 표시할 때 range:[시작,끝]은 위선에서 서→동 경도(±180), 경선에서 두 위도(±90)다. 기호가 곡선을 따라가면 labelAngle:"auto", 고정 회전은 시계 방향 각도 수치다. {"axis":"lat","degrees":-30,"mode":"ticks","edge":"end","twin":true,"outside":true}는 남위 30° 양 끝 눈금, 오른쪽 바깥에 자동 기호. 경선은 axis:"lon", 서경은 음수. mode:"line"은 선, "both"는 선과 눈금이다. label을 생략하면 좌표를 표시하며 빈 문자열은 숨긴다. 등간격 위경망은 grid를 쓴다.',
    );
    if (current)
      notes.push(
        current.path +
          "/graticules " +
          (current.m.graticules
            ? JSON.stringify(current.m.graticules.slice(0, 24).map((g, i) => [i, g.axis, g.degrees, g.label]))
            : "없음"),
      );
    else {
      const guides = namedGraticules(query);
      if (guides.length) set.graticules = guides;
    }
  }
  const pinsWanted = route || /경유|항로|경로|도시|연결|지점|기호|표시|좌표|찍어/.test(query);
  const cities = orderedCities(intent.cities, hits, text);
  const unique =
    cities.length <= 14 &&
    cities.length === hits.length &&
    new Set(cities.map((c) => c.lon + "/" + c.lat)).size === cities.length;
  if (hits.length) {
    notes.push(
      "도시 후보 [도시,국가,경도,위도] " +
        JSON.stringify(
          hits.slice(0, 14).map((h) => h.cities.slice(0, 3).map((c) => [c.name, c.country, c.lon, c.lat])),
        ),
    );
    if (!unique)
      notes.push("동일 지명의 도시는 국가가 분명한 경우만 사용한다. 경로를 닫을 때 같은 지점을 중복 추가하지 않는다.");
  }
  if (route || /경로|항로|화살표|직선/.test(query))
    notes.push(
      '지점 연결은 routes[].from, to 핀 인덱스. 기본은 대권 경로다. 종이 위 직선은 mode="straight", 곡선은 mode="curve"와 bend(가운데 휨), 점선은 dash:[5,3], 도착 화살표는 arrow="end"를 쓴다.',
    );
  if (current) {
    const pins = current.m.pins ?? [];
    const rows = pins.slice(0, 25).map((p, i) => [i, p.label, atCity(p)?.name ?? null, p.lon, p.lat]);
    notes.push(
      current.path +
        "/pins [인덱스,기호,지명,경도,위도] " +
        JSON.stringify(rows) +
        ". 기존 지점은 인덱스를 보존하고 변경한 필드만 수정한다. " +
        current.path +
        "/routes 길이 " +
        (current.m.routes?.length ?? 0) +
        ".",
    );
  }
  if (/음영|타원|흐리|영역|부드러운/.test(query)) {
    notes.push(
      '위치 중심의 음영은 pins[].area={rx:28,ry:14,angle:-15,edge:"soft"}와 fill:"#777777",dy:0,haloWidth:3. 국가는 countries[].fill을 쓴다.',
    );
  }
  if (/별표|삼각형|사각형|원기호|기호모양|지명만|글자만/.test(query))
    notes.push(
      "핀 모양 symbol=dot|ring|square|triangle|diamond|star|none, 글자는 label,fontSize,labelFill,haloWidth,dx,dy.",
    );
  const w = water.rivers.length ? {names: water.rivers} : null;
  const l = water.lakes.length ? {names: water.lakes} : null;
  if (w || l) {
    if (w) set.rivers = w;
    if (l) set.lakes = l;
    notes.push("일치하는 수계의 원자료 구간명 " + JSON.stringify(set) + ". 등급과 이름을 섞지 않는다.");
  }
  const template = create("worldMap") as WorldMapMark | undefined;
  if (current || template?.type !== "worldMap") return {notes, set};
  const proj = projectionOf(query);
  let m = plane ? {...template, coordinateGrid: set.coordinateGrid} : view ? fitWorld(template, view) : template;
  if (proj) m = changeProjection(m, proj);
  if (cities.length && unique && pinsWanted) {
    const sequence = /\(가\)|가나다/.test(query)
      ? "korean"
      : /㉠/.test(text)
        ? "jamo"
        : /①/.test(query)
          ? "circle"
          : "latin";
    const named = /지명|도시명|이름/.test(query) && !/지명없이|도시명없이|이름없이/.test(query);
    const size = template.fontSize ?? 16;
    const pins = cities.map(({name, lat, lon}, i) => ({
      lon,
      lat,
      label: named ? name : formatSequence(sequence, i),
      radius: +(0.21 * size).toFixed(2),
      haloWidth: +(0.19 * size).toFixed(2),
      dy: +(-1.1 * size).toFixed(2),
    }));
    const routes: WorldMapMark["routes"] = route
      ? pins.slice(1).map((_, from) => ({
          from,
          to: from + 1,
          ...(/직선/.test(query) && {mode: "straight" as const}),
          ...(/점선/.test(query) && {dash: [5, 3]}),
          ...(/화살표|화살촉/.test(query) &&
            !/화살(?:표|촉)(?:없이|제거|빼)/.test(query) && {
              arrow: /양쪽|양방향/.test(query) ? ("both" as const) : ("end" as const),
            }),
        }))
      : undefined;
    let map: WorldMapMark = {...m, pins, routes};
    if (!plane && !view && !proj && !/세계전도|세계전체/.test(query)) map = framePins(map);
    const arranged = arrangeLabels(map, mapItems(map, [])) as WorldMapMark;
    set.pins = arranged.pins;
    if (routes) set.routes = routes;
    m = map;
  }
  if (
    !plane &&
    (!named || /간격|격자/.test(query)) &&
    /위경선|경위망|경위선|위선|경선/.test(query) &&
    !/위경선없이|위경선제거/.test(query)
  ) {
    const match = query.match(/(\d{1,3})(?:도|°)간격/);
    const interval = match ? Math.max(1, Math.min(180, Number(match[1]))) : 30;
    set.grid = {
      latitude: interval,
      longitude: interval,
      ...(/각도표시|위경도표시|숫자|도수표시/.test(query) && {labels: true}),
    };
  }
  if (!plane && m !== template) {
    if (m.projection && m.projection !== template.projection) set.projection = m.projection;
    if (m.centerLatitude != null) set.centerLatitude = m.centerLatitude;
    if (m.clipAngle != null) set.clipAngle = m.clipAngle;
    if (!set.grid && m.grid) set.grid = m.grid;
    if (m.equatorLabel === false) set.equatorLabel = false;
    set.scale = +m.scale.toFixed(5);
    set.equator = +m.equator.toFixed(4);
    set.centralMeridian = +m.centralMeridian.toFixed(5);
  }
  return {notes, set};
}
