import type {KoreaMapMark} from "../maps/korea-map.js";
import {
  groupIds,
  koreanRivers,
  regionalRivers,
  riverById,
  riverCourses,
  waterwayNames,
  type RiverInfo,
} from "../maps/korea-river-index.js";
import {provinceNames} from "../maps/map-places.js";

const names = [...new Set(koreanRivers.map((r) => r.name))]
  .filter((n) => n.length >= 2)
  .sort((a, b) => b.length - a.length);
const group = /(?:[45사오]대강|국가하천|지방하천|한국의?하천|한반도하천)/;
export function riverIntent(query: string) {
  const requested: string[] = [];
  let places = query;
  for (const name of names) {
    // Do not turn an administrative name such as 인천 or a mountain such
    // as 금강산 into a river. Match 북한강 before the substring 한강.
    if (name.length < 3 && !name.endsWith("강")) continue;
    const i = places.indexOf(name);
    if (
      i < 0 ||
      !/^(?:$|에|을|를|은|는|과|와|도|만|의|로|이|가|으로|주변|일대|유역|수계|하류|중류|상류|표시|그려|넣|추가|지도|강둑|경계|[^\p{L}])/u.test(
        places.slice(i + name.length),
      )
    )
      continue;
    requested.push(name);
    places = places.replaceAll(name, " ");
  }
  requested.sort((a, b) => query.indexOf(a) - query.indexOf(b));
  return {requested, places, domestic: !!requested.length || group.test(query)};
}

export function riverHints(
  query: string,
  intent: ReturnType<typeof riverIntent>,
  map: KoreaMapMark,
  location?: string,
) {
  const notes: string[] = [];
  let ids: string[] = [];
  if (!intent.domestic && !map.rivers && !/(하천|강줄기|강둑|물길)/.test(query)) return {notes, ids};
  const local = regionalRivers(map);
  if (/국가하천(?:전부|모두|전체)|(?:전부|모든|전체)국가하천/.test(query)) ids = groupIds(map, "national");
  else if (/[45사오]대강/.test(query))
    ids = groupIds(map, "major").filter((id) => id !== "4000010" || !/[4사]대강/.test(query));
  const describe = (r: RiverInfo) =>
    r.name + "=" + JSON.stringify(r.id) + "(" + waterwayNames(r, provinceNames)[0] + ")";
  for (const name of intent.requested.slice(0, 16)) {
    const matches = local.filter((r) => r.name === name);
    const courses = riverCourses(matches);
    if (courses.size === 1) ids.push(...matches.map((r) => r.id));
    else if (courses.size > 1)
      notes.push(name + " 동명 하천. 지역이 맞을 때만 사용 " + matches.slice(0, 6).map(describe).join(", "));
    else notes.push(name + "은 이 행정구역 밖이다. 코드를 추측하지 않는다.");
  }
  ids = [...new Set(ids)];
  const path = (location ?? "koreaMap") + "/rivers";
  notes.push(
    path +
      '는 {"ids":["7자리 코드"],"strokeWidth":0.7,"fill":"#ffffff"} 형식이다. 한 물길의 여러 구간은 함께 넣는다. worldMap의 names나 경로로 대신하지 않는다. 하천을 모두 지우면 rivers 자체를 제거한다.',
  );
  if (map.rivers)
    notes.push(
      "현재 하천 " +
        map.rivers.ids
          .slice(0, 12)
          .map((id) => riverById.get(id)?.name + "=" + id)
          .join(", ") +
        ". 추가할 때 기존 코드는 유지하고 중복을 제외한다.",
    );
  const suggested = ids.length ? ids.map((id) => riverById.get(id)!) : local.slice(0, 5);
  if (suggested.length)
    notes.push(
      (ids.length ? "요청한 구간 " : "범위 안 예시 ") +
        suggested
          .slice(0, 16)
          .map((r) => r.name + "=" + JSON.stringify(r.id))
          .join(", "),
    );
  return {notes, ids};
}
