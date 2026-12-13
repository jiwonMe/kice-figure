type Entry = readonly [string, unknown, string];
const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s/g, "");

// Prefer an exact title or alias. In a Korean query, 표 should give the table
// before words containing that syllable, such as 화살표 or 표시.
export function assetMatches<Kind extends string>(
  query: string,
  group: string,
  sections: [string, Kind[]][],
  items: Record<Kind, Entry>,
) {
  const q = normalize(query);
  const tokens = query.trim().split(/\s+/).map(normalize);
  const result: {title: string; kinds: Kind[]; score: number}[] = [];
  for (const [title, kinds] of sections) {
    if (group && group !== title) continue;
    const candidates = kinds
      .map((k) => {
        if (!q) return {k, score: 1};
        const [label, , words] = items[k];
        const name = normalize(label),
          id = normalize(k);
        if (id === q || name === q) return {k, score: 10};
        const keys = words.split(/\s+/).map(normalize);
        if (keys.includes(q)) return {k, score: 9};
        if (name.startsWith(q)) return {k, score: 8};
        if (name.includes(q)) return {k, score: 7};
        if (keys.some((s) => s.startsWith(q))) return {k, score: 6};
        const fields = [name, id, normalize(title), normalize(words)];
        const relevant = fields.some((s) => s.includes(q)) || tokens.every((t) => fields.some((s) => s.includes(t)));
        return {k, score: relevant ? 1 : 0};
      })
      .filter((item) => item.score)
      .sort((a, b) => b.score - a.score);
    if (candidates.length) result.push({title, kinds: candidates.map((item) => item.k), score: candidates[0].score});
  }
  return result.sort((a, b) => b.score - a.score);
}
