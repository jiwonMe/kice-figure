/** A question may have several panels, and a panel may have more than one
 * catalogue entry. Index once per panel without losing its secondary uses. */
export type LibraryRecord = {
  id: string;
  subject: string;
  year: number;
  exam: string;
  number: number;
  mode: string;
  sub: string;
  placement: string;
  editable: boolean;
  evidence: string;
  terms?: string;
};
const aliases: Record<string, string[]> = {
  한국지리: ["한지"],
  세계지리: ["세지"],
  동아시아사: ["동사"],
  세계사: ["세사"],
  "사회·문화": ["사문", "사회문화"],
  정치와법: ["정법"],
  생활과윤리: ["생윤"],
  윤리와사상: ["윤사"],
  "확률과 통계": ["확통", "수학"],
  "수학 공통": ["공통수학"],
  기하: ["수학"],
  미적분: ["미적", "수학"],
  "수학 예시문항": ["예비문항", "예시", "수능"],
};
for (const [short, name] of Object.entries({물: "물리학", 화: "화학", 생: "생명과학", 지: "지구과학"})) {
  for (const [i, numeral] of ["Ⅰ", "Ⅱ"].entries())
    aliases[name + numeral] = [short + (i + 1), name + (i + 1), name.slice(0, 2) + (i + 1), short + numeral, name];
}
const examAliases: Record<string, string> = {
  CSAT: "수능 대학수학능력시험",
  JUN: "6월 모의평가 6모 6평",
  SEP: "9월 모의평가 9모 9평",
  SAMPLE: "예시문항 예비문항",
  TEACHA: "중등임용 전공A 중등교사임용시험 임용고사",
  TEACHB: "중등임용 전공B 중등교사임용시험 임용고사",
};
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[·ㆍ\s]/g, "");
const initials = (s: string) => s.replace(/[가-힣]/g, (c) => c.normalize("NFD")[0]);

function keywords(query: string) {
  const text = query
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(^|\s)(20\d{2}|2\d)(?:학년도|년도|년)?(?=\s|수능|(?:중등)?임용|[69](?:월|모|평)|$)/g, "$1$2 ")
    .replace(/([가-힣])([0-9]{1,2}번)(?=\s|$)/g, "$1 $2");
  return text
    .split(/[\s,]+/)
    .map(normalize)
    .filter(Boolean);
}
type Match = {id: string; year: number; number: number; subject: string; exam: string; text: string; initial: string};
function predicate(token: string): (item: Match) => boolean {
  const question = /^(?:q(\d{1,2})|(\d{1,2})번)$/.exec(token);
  if (question) return (r) => r.number === Number(question[1] || question[2]);
  if (/^(?:20)?2\d$/.test(token)) return (r) => r.year === 2000 + (Number(token) % 100);
  if (/^(6|9)(월|모|평|월모의평가)$/.test(token)) return (r) => r.exam === (token[0] === "6" ? "JUN" : "SEP");
  // Roman numerals I and II share a prefix. An exact subject must distinguish them.
  const exact = Object.keys(aliases).find(
    (s) => normalize(s) === token || (/[12i]$/.test(token) && aliases[s].some((a) => normalize(a) === token)),
  );
  if (exact) return (r) => r.subject === exact;
  if (/^[ᄀ-ᄒ]+$/.test(token)) return (r) => r.initial.includes(token);
  return (r) => r.text.includes(token);
}
export function libraryIndex<T extends LibraryRecord>(rows: T[], formats: (row: T) => string[]) {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const list = grouped.get(row.id);
    if (list) list.push(row);
    else grouped.set(row.id, [row]);
  }
  const entries = Array.from(grouped.values(), (versions) => {
    const row = versions.find((r) => r.placement !== "부도구") ?? versions[0];
    const kinds = formats(row);
    const text = [
      row.id,
      row.subject,
      row.exam,
      row.year.toString(),
      row.number + "번",
      examAliases[row.exam],
      ...(aliases[row.subject] ?? []),
      ...kinds,
      ...versions.flatMap((r) => [r.mode, r.sub, r.evidence, r.terms]),
    ]
      .map((s) => normalize(s ?? ""))
      .join(" ");
    return {...row, text, initial: initials(text), versions, row, kinds};
  }).sort((a, b) => Number(b.editable) - Number(a.editable) || b.year - a.year || a.id.localeCompare(b.id));
  return (
    filters: {
      query?: string;
      mode?: string;
      sub?: string;
      year?: string;
      exam?: string;
      subject?: string;
      kind?: string;
      only?: readonly string[];
    } = {},
  ) => {
    const {query = "", mode, sub, subject, year, exam, kind, only} = filters;
    const matches = keywords(query).map(predicate);
    const order = only && new Map(only.map((id, i) => [id, i]));
    const result: T[] = [];
    for (const entry of entries) {
      if (
        (order && !order.has(entry.id)) ||
        (subject && subject !== entry.subject) ||
        (year && +year !== entry.year) ||
        (exam && exam !== entry.exam) ||
        (kind &&
          (kind === "JSON" ? !entry.editable : kind === "이미지" ? entry.editable : !entry.kinds.includes(kind))) ||
        !matches.every((test) => test(entry))
      )
        continue;
      const row =
        mode || sub ? entry.versions.find((r) => (!mode || r.mode === mode) && (!sub || r.sub === sub)) : entry.row;
      if (row) result.push(row);
    }
    return order ? result.sort((a, b) => order.get(a.id)! - order.get(b.id)!) : result;
  };
}
