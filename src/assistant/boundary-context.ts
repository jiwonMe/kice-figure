import {countryPairs, divisionPairs, type MapBoundaryStyle, type WorldMapMark} from "../maps/world-map.js";
import {dashPreset, selectedEdges, type DashKind} from "../maps/boundaries/edit.js";
import {worldInk, type LineLayer} from "../maps/boundaries/lines.js";
import {edgeIds, pairId} from "../maps/boundaries/network.js";
import type {MapDivisions} from "../maps/world-types.js";
import {frameCountries} from "../maps/map-edit.js";

const internal = /(?:주·?도|프로빈스|주별|주간|주와주|행정구역|권역)(?:별|의|사이)?(?:내부)?경계선?/;
const between =
  /(?:두나라|두국가|사이)(?:의|에|만|를|를따라)?(?:경계|선|굵|얇|두껍|가늘|점선|실선|파선|이중선|일점쇄선)/;
export function boundaryRequest(q: string, nations: number) {
  return (
    /국경(?!일|없는의사회)|해안선|borderstyle|borderoverrides|coaststyle|도곽(?:테두리|선|두께|굵기)|frameStyle/i.test(
      q,
    ) ||
    internal.test(q) ||
    (nations >= 2 && between.test(q))
  );
}
const hide = /(?:숨겨|숨기|숨김|빼줘|제거|없이|없애|지워|생략|표시하지|안보이)/;
const dashNames: [RegExp, DashKind][] = [
  [/이점쇄선|2점쇄선/, "dashTwoDots"],
  [/일점쇄선|1점쇄선/, "dashDot"],
  [/이중선|겹선/, "double"],
  [/긴파선|긴점선/, "long"],
  [/파선/, "dash"],
  [/점선/, "dot"],
  [/실선/, "solid"],
];
function readStyle(m: WorldMapMark, layer: LineLayer, q: string): MapBoundaryStyle {
  const base = worldInk(m, layer);
  const rule: MapBoundaryStyle = {};
  const weight = /(?:굵기|두께|선폭)(?:를|는|가|은|:|=)?(\d{1,2}(?:\.\d+)?)/.exec(q);
  if (weight && +weight[1] <= 32) rule.strokeWidth = +weight[1];
  else if (/굵|두껍|두꺼|두텁|강조/.test(q)) rule.strokeWidth = +(base.strokeWidth * 1.9).toFixed(3);
  else if (/가늘|얇|가는선/.test(q)) rule.strokeWidth = +(base.strokeWidth * 0.55).toFixed(3);
  const alpha = /불투명도(?:를|는|:|=)?(\d{1,3})%/.exec(q);
  if (alpha && +alpha[1] <= 100) rule.opacity = +alpha[1] / 100;
  const color = /#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-f])/.exec(q);
  if (color) rule.stroke = color[0];
  else if (/검은|검정/.test(q)) rule.stroke = "#161616";
  else if (/빨간|빨강|적색|붉은/.test(q)) rule.stroke = "#b8262d";
  else if (/파란|파랑|청색|푸른/.test(q)) rule.stroke = "#245590";
  else if (/회색/.test(q)) rule.stroke = "#888888";
  const kind = dashNames.find(([re]) => re.test(q))?.[1];
  if (kind) Object.assign(rule, dashPreset(kind, {...base, ...rule}));
  if (/둥근|둥글/.test(q)) rule.cap = "round";
  return rule;
}

/** A short, validated example for the exact neighbours in the request.
 * Reuse the editor's topology, presets and projected camera. Never offer
 * a synthetic link between countries separated by water. */
export function boundaryContext(
  m: WorldMapMark,
  q: string,
  ids: string[],
  path?: string,
  units: string[] = [],
  ambiguous = false,
) {
  const parts = [...q.matchAll(new RegExp("국경선?|해안선|도곽(?:테두리|선|두께|굵기)|" + internal.source, "g"))];
  const clause = (re: RegExp) => {
    const i = parts.findIndex((t) => re.test(t[0]));
    return i < 0 ? undefined : q.slice(i === 0 ? 0 : parts[i].index, parts[i + 1]?.index);
  };
  const frame = clause(/도곽/);
  const coast = clause(/해안선/);
  const local =
    !!m.divisions &&
    !/국경/.test(q) &&
    (/(?:경계|주·도선|외곽선)/.test(q) || ((units.length > 0 || ambiguous) && between.test(q)));
  const inside = clause(internal) ?? (local ? q : undefined);
  const border = clause(/국경/) ?? (!coast && !inside && between.test(q) ? q : undefined);
  const notes = [
    "지도 경계선은 worldMap 안에서 편집한다. 국경은 borders:true,fillOnly:true와 borderStyle, 해안선은 coastStyle, 도곽 테두리는 frameStyle, 주·도는 divisions에 선 속성을 직접 둔다. 공통 속성은 stroke,strokeWidth,dash(실선 []),dashOffset,cap(butt|round|square),join(miter|round|bevel),opacity(0~1),casing:{stroke,width,solid:true}.",
  ];
  const set: Partial<WorldMapMark> = {};
  const parents = [...new Set(ids)];
  if (frame) {
    set.frame = !hide.test(frame);
    if (set.frame) set.frameStyle = readStyle(m, "frame", frame);
  }
  if (coast) set.coastStyle = hide.test(coast) ? {strokeWidth: 0} : readStyle(m, "coast", coast);
  let detail: Partial<MapDivisions> | undefined;
  if (inside && m.divisions) {
    const broad = /(?:모든|기본|전체)(?:행정구역|권역|주·?도|주)?경계/.test(inside);
    const outline = /외곽|둘레|주변(?:의)?경계/.test(inside) || (units.length === 1 && !/사이/.test(inside));
    const individual = !broad && (ambiguous || units.length >= 2 || outline || /사이/.test(inside));
    if (individual) {
      const edges =
        ambiguous || !units.length
          ? []
          : selectedEdges(divisionPairs(m, units), units, outline ? "outline" : "between");
      if (ambiguous)
        notes.push(
          "동명 지역이 있어 경계 대상을 특정할 수 없다. 국가와 지역 코드를 확인하기 전에는 선을 바꾸지 않는다.",
        );
      else if (!edges.length)
        notes.push(
          "해당 구역 사이에 공유하는 주·도 경계가 없다. 국경, 바다, 점 접촉은 별개다. 가상의 선을 잇거나 전체 선을 바꾸지 않는다.",
        );
      else if (edges.length > 48)
        notes.push(
          "대상 경계가 48개를 넘는다. 모든 선에 공통된 변경인지 먼저 구분한다. 근거 없는 행을 추가하지 않는다.",
        );
      else {
        const only =
          /(?:경계선?|외곽선?|사이)만(?:남|표시|그려|보이)|다른(?:주·?도|지역)?경계선?(?:은|을)?(?:숨|제거|생략)/.test(
            inside,
          );
        const disabled = hide.test(inside) && !only;
        const style = disabled ? {hidden: true} : readStyle(m, "divisions", inside);
        const borderOverrides = edges.map((key) => ({ids: edgeIds(key), ...style}));
        const wake = m.divisions.boundaries === "none" && !disabled;
        detail = {
          borderOverrides,
          ...(only || wake ? {borderOverridesOnly: true} : {}),
          ...(wake && {boundaries: "all"}),
        };
        notes.push(
          "이웃한 구역끼리의 경계는 divisions.borderOverrides에 넣는다. 실제 대상 " +
            JSON.stringify(borderOverrides) +
            ". 국가별 borderOverrides, 지역 채색, 라벨은 별도 요청 없으면 유지한다.",
        );
        if (path) {
          const positions = edges.map((key) => [
            key,
            m.divisions?.borderOverrides?.findIndex((r) => pairId(...r.ids) === key) ?? -1,
          ]);
          notes.push(
            path +
              "/divisions/borderOverrides [경계,기존 순번] " +
              JSON.stringify(positions) +
              ". 있는 행은 요청한 속성만 수정하고 -1인 쌍만 추가한다. 배열이 없으면 먼저 배열을 add한다. 숨겼던 선을 보일 때는 hidden을 제거한다.",
          );
        }
      }
    } else {
      detail = {...readStyle(m, "divisions", inside), ...(hide.test(inside) && {boundaries: "none"})};
      if (!hide.test(inside) && m.divisions.boundaries === "none") detail.boundaries = "all";
    }
    if (detail) set.divisions = {...m.divisions, ...detail};
  }
  if (border) {
    const style = readStyle(m, "borders", border);
    const individual = parents.length >= 2 && !/전체국경|모든국경|각각의국경|외곽/.test(border);
    const only = /(?:국경선?|사이|경계선?)만(?:남|표시|그려|보이)|다른국경선?(?:은|을)?(?:숨|제거|생략)/.test(q);
    const disabled = hide.test(border) && !only;
    if (individual) {
      const edges = selectedEdges(countryPairs(m), parents, "between");
      if (!edges.length) {
        notes.push(
          "지금 지도에선 요청한 두 국가 사이에 편집할 육상 국경선이 없다. 가상의 직선이나 borderOverrides 행을 만들지 않는다.",
        );
      } else if (edges.length <= 30) {
        if (!Object.keys(style).length && !disabled && !only) style.strokeWidth = 1.3;
        const rows = edges.map((id) => ({ids: edgeIds(id), ...style, ...(disabled && {hidden: true})}));
        Object.assign(set, {
          borders: true,
          fillOnly: true,
          borderOverrides: rows,
          ...(only && {borderOverridesOnly: true}),
        });
        notes.push(
          "접한 두 나라 사이에는 borderOverrides의 한 행을 사용한다. ids는 순서 무관 3자리 문자열 두 개. 해당 선만 숨기려면 hidden:true. 다른 국경도 전부 숨기라고 한 경우에만 borderOverridesOnly:true. 나라 채색과 글자는 별도 요청이 없으면 유지한다.",
        );
        if (path) {
          const positions = edges.map((key) => [
            key,
            m.borderOverrides?.findIndex((r) => pairId(...r.ids) === key) ?? -1,
          ]);
          notes.push(
            path +
              "/borderOverrides [국경,기존 순번] " +
              JSON.stringify(positions) +
              ". 배열의 순번이 있으면 해당 행의 요청한 속성만 수정하고 -1인 것만 추가한다. 다른 항목과 스타일은 보존한다.",
          );
        }
      }
    } else if (!disabled) {
      Object.assign(set, {borders: true, fillOnly: true, ...(Object.keys(style).length && {borderStyle: style})});
      if (parents.length) set.borderScope = {ids: parents, mode: /외곽/.test(q) ? "outline" : "each"};
    } else if (!parents.length) set.borders = false;
    else {
      const edges = selectedEdges(countryPairs(m), parents, "each");
      if (edges.length) set.borderOverrides = edges.map((id) => ({ids: edgeIds(id), hidden: true}));
    }
  }
  if (path && Object.keys(set).length) {
    const {divisions: _divisions, ...rest} = set;
    const local = detail ? {divisions: detail} : {};
    if (Object.keys(rest).length || !detail?.borderOverrides)
      notes.push(
        "요청한 선 속성의 예 " + JSON.stringify({...rest, ...local}) + ". 필요한 필드만 기존 지도에 병합한다.",
      );
    else if (detail?.borderOverridesOnly)
      notes.push(
        "다른 내부 경계 생략은 divisions.borderOverridesOnly=true. divisions.boundaries가 none이면 all로 바꾼다.",
      );
  }
  return {
    set,
    notes,
    fit: () => {
      const lens = frameCountries({...m, divisions: undefined}, parents);
      return {
        scale: +lens.scale.toFixed(6),
        equator: +lens.equator.toFixed(5),
        centralMeridian: +lens.centralMeridian.toFixed(5),
        equatorLabel: false,
      };
    },
  };
}
