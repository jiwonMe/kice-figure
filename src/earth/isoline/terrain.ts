/** Shared by the observation dialog and retrieval. A location refers to an
 * indexed source file, never to geometry emitted by a language model. */
export const terrainSources = [
  {key: "terrain.abu", label: "제주 · 아부오름", match: /아부오름/, file: "2027-SEP-hangukji-Q12-F01", index: 0},
  {key: "terrain.sangumburi", label: "제주 · 산굼부리", match: /산굼부리/, file: "2023-JUN-hangukji-Q16-F01", index: 1},
  {key: "terrain.seongin", label: "울릉 · 성인봉", match: /성인봉/, file: "2027-SEP-hangukji-Q12-F01", index: 1},
  {
    key: "terrain.nari",
    label: "울릉 · 알봉과 나리분지",
    match: /나리분지|알봉/,
    file: "2026-JUN-hangukji-Q09-F01",
    index: 0,
  },
  {
    key: "terrain.haean",
    label: "양구 · 해안분지",
    match: /해안분지|펀치볼/,
    file: "2023-JUN-hangukji-Q10-F01",
    index: 0,
  },
  {key: "terrain.mindung", label: "정선 · 민둥산", match: /민둥산/, file: "2023-JUN-hangukji-Q16-F01", index: 0},
  {key: "terrain.maebong", label: "태백 · 매봉산", match: /매봉산/, file: "2023-JUN-hangukji-Q10-F01", index: 1},
] as const;
export function namedTerrain(task: string) {
  const query = task.normalize("NFKC").replace(/\s+/g, "");
  return terrainSources.filter((s) => s.match.test(query));
}
