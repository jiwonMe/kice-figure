import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {stationLimit, type SeismicMapMark as MapMark} from "./types.js";
import {study, canRestore} from "./geometry.js";
import {moveStudy, setStudy, mirrorSection} from "./edit.js";
import {
  addStation,
  baseDistance,
  clearDistance,
  replaceStation,
  stationOf,
  siteKey,
  rimKey,
  cardKey,
  toggleCard,
  pairAt,
  type SelectionEdit,
  type Plate,
} from "./parts.js";

export type SeismicAction = {
  icon: "station" | "card" | "radius" | "pair" | "angular" | "repair" | "study" | "clear" | "move" | "flip";
  title: string;
  run: () => SelectionEdit;
};
export function setMeasurement(m: MapMark, i: number) {
  const s = {...m.stations[i]};
  if (s.measure) delete s.measure;
  else {
    s.distance ??= baseDistance(m);
    s.bearing ??= 90;
    s.measure = {label: {text: "{거리} km", knockout: true}};
  }
  return replaceStation(m, i, s);
}
export function seismicActions(m: Plate, keys: string[], p?: Point) {
  const actions: SeismicAction[] = [];
  const key = keys.at(-1);
  if (m.type === "seismicSection") {
    actions.push({
      icon: "flip",
      title: "관측소를 반대쪽에 놓기",
      run: () => ({
        next: mirrorSection(m),
        key,
      }),
    });
    actions.push({
      icon: "angular",
      title: m.angleLabel ? "각도 표시 숨기기" : "각도 표시",
      run: () => ({
        next: {...m, angleLabel: m.angleLabel ? undefined : {text: "{각도}°", leader: true}},
        key: "quakeDip",
      }),
    });
    actions.push({
      icon: "radius",
      title: m.measure ? "거리 호 숨기기" : "거리 호 표시",
      run: () => ({
        next: {...m, measure: m.measure ? undefined : {label: {text: "{거리} km", knockout: true}}},
        key: "quakeSource",
      }),
    });
    return actions;
  }
  const indices = keys.map((k) => stationOf(m, k)),
    i = indices[0] ?? -1,
    s = m.stations[i];
  const ids = [...new Set(indices.map((n) => m.stations[n]?.id))];
  const linked = study(m);
  if ((ids.length === 2 || ids.length === 3) && indices.every((n) => n >= 0)) {
    actions.push({
      icon: "study",
      title: ids.length === 2 ? "두 관측소로 공통현 작도" : "세 관측소로 진앙 찾기",
      run: () => ({next: setStudy(m, ids), key: "quakePoint"}),
    });
  }
  if (s && keys.length === 1) {
    actions.push({
      icon: "radius",
      title: s.distance ? "거리 원 제거" : "거리 원 추가",
      run: () =>
        s.distance
          ? {next: clearDistance(m, i), key: siteKey(i)}
          : {next: replaceStation(m, i, {...s, distance: baseDistance(m)}), key: rimKey(i)},
    });
    actions.push({
      icon: "angular",
      title: s.measure ? "거리 호 숨기기" : "거리 호 표시",
      run: () => ({next: setMeasurement(m, i), key: rimKey(i)}),
    });
    actions.push({
      icon: "card",
      title: s.card ? "관측 정보 상자 제거" : "관측 정보 상자 추가",
      run: () => ({next: toggleCard(m, i), key: s.card ? siteKey(i) : cardKey(i)}),
    });
    actions.push({icon: "pair", title: "여기에 대칭 후보 배치", run: () => ({next: pairAt(m, i), key: "quakePair:0"})});
  }
  if (m.construction) {
    const c = m.construction;
    if (canRestore(m))
      actions.push({
        icon: "repair",
        title: "거리를 다시 맞춰 작도",
        run: () => ({next: setStudy(m, c.stations, true), key: "quakePoint"}),
      });
    else if (linked?.point && (key === "quakePoint" || !key)) {
      if (c.stations.length === 2)
        actions.push({
          icon: "flip",
          title: "반대 교점 선택",
          run: () => ({next: {...m, construction: {...c, side: c.side === -1 ? 1 : -1}}, key: "quakePoint"}),
        });
      if (!key && p)
        actions.push({
          icon: "move",
          title: c.stations.length === 2 ? "여기로 교점 이동" : "여기로 진앙 이동",
          run: () => ({next: moveStudy(m, p), key: "quakePoint"}),
        });
      actions.push({
        icon: "clear",
        title: "작도선만 제거",
        run: () => {
          const next = {...m};
          delete next.construction;
          return {next};
        },
      });
    }
  }
  if (m.stations.length < stationLimit) {
    const at = !keys.length ? p : undefined;
    actions.push({icon: "station", title: at ? "여기에 관측소 추가" : "관측소 추가", run: () => addStation(m, at)!});
  }
  return actions;
}
