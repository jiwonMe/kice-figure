import { t } from "../i18n/index.js";
import {feature, mesh} from "topojson-client";
import type {GeometryCollection, Topology} from "topojson-specification";
import {divisionData} from "./division-store.js";
import type {WorldMapMark} from "./world-types.js";
import {divisionKey, divisionKeys, divisionRows} from "./division-index.js";
import {decodeLine} from "./atlas-code.js";

export function divisionsLoaded(m: WorldMapMark) {
  return !!m.divisions && divisionKeys(divisionKey(m.divisions)).every(divisionData);
}

function unpack(country: string) {
  const data = divisionData(country);
  if (!data) throw Error(t('주·도 경계를 불러오는 중입니다.'));
  const [arcs, parts, cuts = []] = data;
  const rows = divisionRows(country);
  const units: GeometryCollection = {
    type: "GeometryCollection",
    geometries: parts.map((polygons, i) => ({type: "MultiPolygon", arcs: polygons, id: rows[i][0]})),
  };
  const topology: Topology<{units: GeometryCollection}> = {
    type: "Topology",
    objects: {units},
    arcs: arcs.map((code) => decodeLine(code)),
  };
  const features = feature(topology, units).features;
  const shores = new Map(
    cuts.map(([i, lakes, arcs]) => [i, {lakes, land: feature(topology, {type: "MultiPolygon", arcs, id: rows[i][0]})}]),
  );
  const borders = mesh(topology, units, (a, b) => a !== b);
  return {topology, features, units, borders, shores};
}
const atlas = new Map<string, ReturnType<typeof unpack>>();
export function divisionSource(country: string) {
  let value = atlas.get(country);
  if (!value) {
    value = unpack(country);
    atlas.set(country, value);
  }
  return value;
}
