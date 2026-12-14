import type {TerrainProfileMark as Profile, ProfileSite} from "./types.js";
export type ProfilePreset = "terrainProfile" | "profileLevels" | "flatProfile";
export function makeProfile(cx: number, cy: number, k = 1, kind: ProfilePreset = "terrainProfile"): Profile {
  const u = (n: number) => +(n * k).toFixed(5);
  const site = (id: string, at: number, elevation: number, extra: Partial<ProfileSite> = {}): ProfileSite => ({
    id,
    at,
    elevation,
    ...extra,
  });
  const base: Profile = {
    type: "terrainProfile",
    name: "지형 단면",
    x: cx - u(196),
    y: cy - u(88),
    width: u(392),
    height: u(176),
    datum: 0,
    ceiling: 2000,
    fontSize: u(21),
    strokeWidth: u(1.25),
    points: [site("A", 0, 0), site("B", 1, 0)],
  };
  if (kind === "flatProfile") return {...base, name: "빈 지형 단면", fill: "#e3e3e3"};
  if (kind === "profileLevels")
    return {
      ...base,
      name: "고도선과 공기 이동",
      x: cx - u(172),
      width: u(366),
      ceiling: 3.5,
      axis: {title: {text: "높\n이", dx: u(-45), dy: u(17)}, zero: {text: "0"}},
      levels: [1, 2, 3].map((elevation, i) => ({elevation, reach: "last", label: {text: (i ? i + 1 : "") + "*h*"}})),
      wind: {direction: "left", divide: true},
      fill: "none",
      strokeWidth: u(2.2),
      points: [
        site("C", 0.08, 0, {label: {text: "C", dx: u(-6)}, outgoing: {run: 0.4, rise: 0.22}}),
        site("D", 0.36, 3),
        site("B", 0.56, 1, {label: {text: "B"}}),
        site("E", 0.72, 2.25),
        site("A", 0.94, 0, {label: {text: "A", dx: u(6)}, incoming: {run: 0.4, rise: 0.21}}),
      ],
    };
  return {
    ...base,
    name: "산을 넘는 바람",
    shade: true,
    wind: {direction: "right"},
    points: [
      site("A", 0.08, 0, {label: {text: "A", dy: u(16)}, note: {text: "28℃", leader: true, dx: u(-25), dy: u(-30)}}),
      site("B", 0.5, 1600, {label: {text: "B"}, measure: {kind: "dimension", label: {text: "{고도} m"}}}),
      site("C", 0.92, 0, {label: {text: "C", dy: u(16)}, note: {text: "32℃", leader: true, dx: u(25), dy: u(-30)}}),
    ],
  };
}
