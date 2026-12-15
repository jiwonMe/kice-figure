export const scopes = ["전체", "작업", "에셋", "기출", "레이어", "탭"] as const;
export type SearchScope = (typeof scopes)[number];
export type QuickItem = {
  id: string;
  title: string;
  section: Exclude<SearchScope, "전체">;
  aliases?: string;
  group?: string;
};
const compact = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s·_-]+/gu, "");
export const hangulInitials = (s: string) => s.replace(/[가-힣]/gu, (ch) => ch.normalize("NFD")[0]);

/** Build once when opening the palette. Titles outrank individual aliases,
 * which outrank partial words, category matches and initials. */
export function quickIndex<T extends QuickItem>(items: T[]) {
  const rows = items.map((item) => {
    const title = compact(item.title);
    const words = (item.aliases ?? "").split(/\s+/u).map(compact);
    const terms = [title, words.join(""), compact(item.group ?? "")].join(" ");
    return {item, title, words, terms, consonants: hangulInitials(terms)};
  });
  return (query: string, scope: SearchScope = "전체", history: readonly string[] = []) => {
    const q = compact(query),
      tokens = query.trim().split(/\s+/u).map(compact);
    const recent = new Map(history.map((id, i) => [id, history.length - i]));
    const matches: {item: T; score: number; prior: number}[] = [];
    for (const row of rows) {
      const {item, title, words, terms, consonants} = row;
      if (scope !== "전체" && item.section !== scope) continue;
      let score = 1;
      if (q) {
        if (q === title) score = 12;
        else if (words.includes(q)) score = 10;
        else if (title.startsWith(q)) score = 9;
        else if (title.includes(q)) score = 8;
        else if (words.some((w) => w.startsWith(q))) score = 6;
        else if (terms.includes(q)) score = 5;
        else if (consonants.startsWith(q)) score = 4;
        else if (!tokens.every((t) => terms.includes(t) || consonants.includes(t))) continue;
      }
      matches.push({item, score, prior: recent.get(item.id) ?? 0});
    }
    return matches.sort((a, b) => b.score - a.score || b.prior - a.prior).map((r) => r.item);
  };
}

// Persist only identifiers for built-in actions. Filenames, layer titles,
// document contents, search terms and exam choices never enter this list.
export function actionHistory(raw: string | null, used?: string) {
  let values: unknown = [];
  try {
    values = JSON.parse(raw ?? "[]");
  } catch {
    /* ignore unreadable history */
  }
  const names: unknown[] = [used, ...(Array.isArray(values) ? values : [])];
  return [
    ...new Set(
      names.filter(
        (key): key is string => typeof key === "string" && /^(asset|tool|action):[A-Za-z][A-Za-z0-9-]{0,80}$/.test(key),
      ),
    ),
  ].slice(0, 6);
}
