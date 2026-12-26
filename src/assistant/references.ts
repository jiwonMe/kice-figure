import {namedTerrain} from "../earth/isoline/terrain.js";

/** Local, field-weighted full-text retrieval. The exam library stays on this
 * device; only the chosen results are placed in the generation request. */
export type ReferenceRecord = {
  id: string;
  subject: string;
  year: number;
  exam: string;
  number: number;
  mode: string;
  sub: string;
  editable: boolean;
  evidence: string;
  format?: string;
  formats?: string[];
  terms?: string;
};

const aliases = [
  [
    "trajectory",
    "포물선",
    "포물운동",
    "최고점",
    "수평발사",
    "포물체",
    "궤적",
    "수평투사",
    "물체던지기",
    "발사각",
    "projectile",
  ],
  ["inclineTrack", "빗면", "비탈면", "경사면", "도르래", "줄로연결된물체", "마찰구간", "pulley"],
  [
    "sedimentSurface",
    "퇴적 지표",
    "원형 용기",
    "점토",
    "건열 시료",
    "연흔 사진",
    "건열 사진",
    "갈라진 지표",
    "퇴적물 관찰",
  ],
  ["routeStrip","이동 경로 비교","경유지","구간 거리","나들목","휴게소","고속 도로","출발지","도착지"],
  ["terrainProfile","지형 단면","대기 연직 단면","푄 현상","산을 넘는 바람","산을 넘는 공기","단열 변화","기온","높이 h","고도선","풍상측","풍하측"],
  ["seismicMap","진앙 위치","진원 거리","지진 관측소","두 원","공통현","진앙 후보","세 관측소","P파 최초 도달 시간","PS시"],
  ["seismicSection","진원 단면","관측 정보","지표면","진원 깊이","진원 거리","도달 시간","지진파 입사각","PS시"],
  ["gridMap","격자 지도","격자 중첩","지리 정보 시스템","공간 정보 중첩","토지 이용","생물 보호종","입지 후보지","침엽수 비율","평균 경사도"],
  ["isolineMap","등치선","등고선","등온선","등압선","지형도","중력 이상","일기도","수온 분포","기압 배치","함몰지","관측 지점"],
  ["sedimentBlock", "퇴적 구조", "퇴적층", "점이 층리", "사층리", "연흔", "건열", "점이층리", "물결 자국", "퇴적물"],
  ["strata", "지층", "주상도", "단층", "암맥", "암상", "층서", "부정합", "관입", "습곡", "지질단면", "fault"],
  [
    "signalPlot",
    "누적강수량",
    "누적강우량",
    "그래프확대도",
    "점확대",
    "함수그래프",
    "편차와비율",
    "강수집중률",
    "교차위치",
    "시간그래프",
    "꺾은선",
    "속력시간",
    "속도시간",
    "농도그래프",
    "진동그래프",
    "시계열",
    "linegraph",
  ],
  ["radarChart", "방사형그래프", "레이더차트", "거미줄그래프", "마름모그래프", "삼각형그래프", "지표별비교"],
  [
    "bubbleChart",
    "거품그래프",
    "버블차트",
    "원의크기",
    "원의면적",
    "원의넓이",
    "수치와원",
    "비례원",
    "원크기",
    "원그래프산점도",
  ],
  [
    "comboChart",
    "월평균기온",
    "월별기온비교",
    "강수량차이",
    "기온차이",
    "시계열",
    "연도별추이",
    "연도간격",
    "묶음누적막대",
    "기후그래프",
    "기온과강수량",
    "기온의연교차",
    "연강수량",
    "두축생략",
    "월강수량",
    "성비",
    "이중축",
    "복합그래프",
    "연령별인구",
    "연령층별인구비율",
    "누적막대와점",
  ],
  ["columnChart", "막대그래프", "가로막대", "묶은막대", "누적막대", "세로막대", "구성비막대", "띠그래프", "barchart"],
  ["circuit", "회로", "전기회로", "회로도", "전구", "저항", "축전기", "전압계", "전류계", "병렬연결", "직렬연결"],
  ["pendulum", "진자", "단진동", "실에매달린", "그네"],
  ["lipidMembrane", "인지질이중층", "지질이중층", "세포막", "소낭", "lipidbilayer"],
  ["haworth", "하워스투영식", "고리형단당류", "포도당", "과당", "갈락토스", "리보오스", "haworthprojection"],
  ["molecule", "분자구조", "구조식", "화학결합", "탄화수소", "전자쌍", "공유결합", "molecular"],
  ["electronShell", "전자껍질", "원자모형", "전자가배치", "보어모형"],
  ["orbitalBoxes", "전자배치", "오비탈", "스핀"],
  [
    "flowDiagram",
    "순서도",
    "흐름도",
    "알고리즘",
    "분기도",
    "판별과정",
    "비판의방향",
    "상호비판",
    "판단방향",
    "사상가의입장",
    "출발조건",
    "예아니요",
    "flowchart",
  ],
  ["pedigree", "가계도", "가족관계"],
  ["particleScene", "물분자", "수소결합", "분자배열", "입자모형", "용액속", "이온모형", "기체분자"],
  ["vesselSystem", "기체용기", "피스톤", "콕", "실린더", "기체압력"],
  ["glassware", "열량계", "단열컵", "온도계", "비커", "수조", "눈금실린더", "플라스크", "시험관"],
  ["wavefronts", "파면", "보강간섭", "두파원", "평면파", "구면파"],
  ["opticalBench", "볼록렌즈", "오목렌즈", "광축", "렌즈의상"],
  ["rayDiagram", "굴절", "전반사", "입사각", "광선", "스넬"],
  ["fieldLines", "자기력선", "전기력선", "자기장", "전기장"],
  ["orbitSystem", "공전", "케플러", "행성궤도", "타원궤도", "위성의운동"],
  ["pointCloud", "산점도", "산포도", "점분포", "전자구름", "scatter"],
  ["periodChart", "지질시대", "연대표", "시기별"],
  [
    "table",
    "정규분포표",
    "확률분포표",
    "표를그려",
    "표를만들",
    "표그려",
    "표만들",
    "행열",
    "도표",
    "비교표",
    "자료표",
    "교차표",
    "대각선머리글",
    "사선셀",
    "답란표",
    "답란이있는표",
    "빈칸이있는표",
  ],
  [
    "geographic",
    "지도",
    "행정구역",
    "세계지도",
    "한반도",
    "시군구",
    "단계구분도",
    "위치점도",
    "등치지역도",
    "지리기출",
    "위경선",
    "경위선",
    "경위망",
    "세계전도",
    "메르카토르",
    "방위정거",
    "정사도법",
    "하천지도",
    "대권항로",
    "지구본",
    "국가별음영",
    "세력범위",
    "자유영역지도",
    "지배영역",
    "해안음영",
  ],
  ["numberLine", "수직선", "구간표시"],
  ["setDiagram", "벤다이어그램", "집합관계"],
  ["drawingGuide", "치수선", "길이호", "지시선", "용수철", "화살표", "각도표시", "물결선"],
  ["windField", "바람장", "바람관측", "해류", "풍향", "풍속", "바람기호"],
  ["naturalSymbols", "식생", "수목", "지형기호", "지형도"],
  ["radialDiagram", "원형구간", "원형그래프", "동심원", "지구내부", "내핵", "외핵"],
  ["tetrahedralNet", "사면체", "규산염", "단사슬", "복사슬"],
  ["latticeNetwork", "결합망", "이온결정", "결정격자"],
  ["crystalCell", "단위세포", "면심입방", "체심입방", "결정구조"],
  ["cladogram", "계통수", "분계도"],
  ["sarcomere", "근절", "근육원섬유", "근육원섬유마디", "액틴", "마이오신"],
  ["locusTrack", "유전자위치", "대립유전자", "유전자좌"],
  ["intervalStrip", "구간띠", "구간괄호"],
  ["chromosomeSet", "염색체", "핵형"],
  ["nerveDiagram", "신경섬유", "뉴런", "흥분전도", "신경세포"],
  ["railCircuit", "도체막대", "금속막대", "도체레일"],
  ["newsClip", "신문", "신문기사", "기사", "스크랩", "제호", "제목", "날짜", "절취선", "보도자료"],
  ["examDialogue", "대화문", "갑을병", "토론", "문답", "화자", "지문", "발언", "설명문", "제시문", "문단"],
  ["examSpinner","회전판","돌림판","룰렛","지시문","처분가능소득","화살표가가리키는칸"],
  ["examPresenter", "교사", "선생님", "칠판", "발표자", "인물삽화", "학생", "뒷모습", "강의", "교실", "사상가", "선비", "연설자", "앵커", "기자", "아나운서", "교복", "한복", "야구선수"],
  ["examPaper", "자료지", "종이클립", "제본", "수첩", "게시판", "보기상자"],
  [
    "mathDiagram",
    "함수그래프",
    "함수의그래프",
    "도함수",
    "이차함수",
    "정적분",
    "삼각형",
    "극한과연속",
    "좌표평면",
    "수학작도",
    "평면벡터",
    "기하작도",
    "수선의발",
    "공간도형",
    "이차곡선",
    "타원의",
    "쌍곡선",
    "kicedraw",
    "classgeo",
  ],
  ["sectionSolid", "입체도형", "단면", "부피", "미적분", "정사각형단면", "정삼각형단면", "반원단면"],
  ["probabilityKit", "카드", "타일", "공주머니", "좌석", "의자", "동전", "주사위", "구슬", "확률과통계", "원순열"],
  ["examCard", "설명카드", "번호설명", "지시선", "답란", "빈칸"],
  ["symbolLegend", "범례", "기호설명"],
  ["inductionLoop", "도선고리", "금속고리", "전자기유도", "원형고리"],
  ["manometer", "압력계", "u자관", "마노미터", "수은주"],
  ["apparatusScene", "실험장치", "실험대", "측정장치", "수레", "전자저울", "측정기", "실험기구"],
  ["statePath", "상태변화그래프", "부피압력", "압력부피", "열기관", "pv그래프"],
  ["oceanWave", "해파", "해수면", "수심", "천해파", "심해파"],
  ["fringePattern", "간섭무늬", "이중슬릿", "밝은무늬", "어두운무늬"],
  ["motionTrack", "충돌", "운동량", "직선운동", "등가속도", "등속운동"],
  ["spectrum", "스펙트럼", "흡수선", "방출선", "적색편이"],
  ["energyLevels", "에너지준위", "전자전이", "에너지전이"],
  ["fieldDiagram", "자기모멘트", "점전하", "대전체", "전하배치"],
  ["fraction", "분수", "분자분모"],
  ["contourDrawing", "모식도", "일러스트", "스케치", "윤곽선"],
];
const canon = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(물리(?:학)?|화학|생명(?:과학)?|지구(?:과학)?)\s*(ii|i)\b/g, (_, s, n) => s + (n === "ii" ? "2" : "1"))
    .replace(/[\s·,.:;/_\-–→()[\]]+/g, "");
const common =
  /그려주세요|만들어주세요|그려줘|만들어줘|그리기|그림으로|도판을|기출처럼|표시해줘|만들고|보여줘|수정해줘|추가해줘|그려|바꿔줘|참고해서|넣어줘|도판|그림|기출/g;
function tokens(text: string) {
  const out = new Set<string>();
  for (const word of canon(text)
    .replace(common, " ")
    .match(/[가-힣]+|[a-z]+/gu) ?? []) {
    if (word.length < 2) continue;
    if (/^[a-z]/.test(word)) {
      out.add(word);
      continue;
    }
    for (let n = 2; n <= 3; n++) for (let i = 0; i <= word.length - n; i++) out.add(word.slice(i, i + n));
  }
  return out;
}
export function requestedTypes(prompt: string) {
  const s = canon(prompt);
  return aliases.filter((row) => row.some((name) => s.includes(canon(name)))).map(([type]) => type);
}
function details(raw: string) {
  const q = raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(
      /(물리(?:학)?|화학|생명(?:과학)?|지구(?:과학)?|물|화|생|지)\s*(ii|i|[12])(?![a-z0-9])/g,
      (_, s, n) => s + (({i: 1, ii: 2} as Record<string, number>)[n] ?? n),
    );
  const year = Number(/20(?:1|2|3)\d/.exec(q)?.[0]);
  const number = Number(/(?:q|문항)?(\d{1,2})\s*(?:번|문항)|q(\d{2})/i.exec(q)?.slice(1).find(Boolean));
  const sample = /예시\s*문항|예비\s*문항|예비\s*평가|sample|2028.*(?:수학|수능)/.test(q);
  const exam = sample
    ? "SAMPLE"
    : /6\s*(?:월|평|모)|jun/.test(q)
      ? "JUN"
      : /9\s*(?:월|평|모)|sep/.test(q)
        ? "SEP"
        : /수능|csat/.test(q)
          ? "CSAT"
          : undefined;
  const s = q.match(/(물리(?:학)?|화학|생명(?:과학)?|지구(?:과학)?|물|화|생|지)([12])(?=[^0-9]|$)/);
  const math = sample
    ? "수학예시문항"
    : /확률과통계|확통|mathprob/.test(canon(q))
      ? "확률과통계"
      : /미적분|미적(?:\s|\d|$)|mathcalc/.test(q)
        ? "미적분"
        : /기하(?!급수)|mathgeo/.test(q)
          ? "기하"
          : /수학|수능공통|mathcommon/.test(canon(q)) && (!number || number <= 22)
            ? "수학공통"
            : undefined;
  const subject =
    ["한국지리", "세계지리", "동아시아사", "세계사", "정치와법", "사회문화", "윤리와사상", "생활과윤리", "경제"].find(
      (t) => canon(q).includes(t),
    ) ??
    math ??
    (s
      ? ({물: "물리학", 화: "화학", 생: "생명과학", 지: "지구과학"} as Record<string, string>)[s[1][0]] + s[2]
      : undefined);
  return {year, number, exam, subject};
}

const mathTerms = new Map(
  Object.entries({
    Projection: "수선의 발 정사영",
    Intersect: "교점",
    MidPoint: "중점",
    Circle: "원 반지름",
    Arc: "원호",
    Tangent: "접점",
    Function: "함수 그래프",
    FuncTangent: "접선",
    FillRegion: "음영 영역",
    Vector: "벡터",
    Hyperbola: "쌍곡선",
    Ellipse: "타원",
    QuadraticFD: "포물선",
    ParametricCurve: "매개변수 곡선",
    Scene3D: "공간도형",
    Centroid: "무게중심",
  }),
);
/** Extract short author-supplied terms at build time. Never index the complete
 * scene graph, encoded images, equations or long data columns. */
export function figureTerms(marks: unknown[]) {
  const out = new Set<string>();
  function visit(x: unknown, depth: number) {
    if (!x || typeof x !== "object" || depth > 7 || out.size >= 25) return;
    if (Array.isArray(x)) {
      for (const child of x.slice(0, 28)) visit(child, depth + 1);
      return;
    }
    if ("type" in x && x.type === "isolineMap" && "grid" in x && x.grid && typeof x.grid === "object" && "geo" in x.grid)
      out.add("실제 지형도 등고선 표고");
    if ("type" in x && x.type === "mathDiagram" && "dsl" in x && typeof x.dsl === "string") {
      for (const [, kind] of x.dsl.matchAll(/^\s*\w+\s*:\s*(\w+)\s*\(/gm)) {
        const term = mathTerms.get(kind);
        if (term) out.add(term);
      }
    }
    for (const [key, v] of Object.entries(x)) {
      if (
        typeof v === "string" &&
        ["type", "name", "title", "text", "label", "kind"].includes(key) &&
        v.length <= 42 &&
        /[가-힣a-zA-Z]{2}/u.test(v)
      )
        out.add(v.trim());
      else if (!["encode", "data", "knots", "path", "points", "url"].includes(key)) visit(v, depth + 1);
    }
  }
  visit(marks, 0);
  return [...out].join(" ").slice(0, 220);
}
// Match the reusable part of a plate, even when its question was
// indexed under the more general heading of "location map".
const mapFeatures: [RegExp, RegExp, number][] = [
  [/세력범위|지배(?:영역|지역)|식민지|역사지도|자유영역|영역지도|해안(?:선)?.{0,10}(?:음영|빗금|영역|분포)|분포영역/, /자유 영역/, 66],
  [/세력범위|세력권|번짐|흐린경계/, /세력 범위 번짐/, 34],
  [/(지도|해안|영역|지배|세력).*(빗금|사선무늬|해칭)|(빗금|사선무늬|해칭).*(지도|해안|영역|지배|세력)/, /빗금 사선 무늬/, 17],
  [/항로|이동경로|대권|경유/, /항로/, 72],
  [/위경선|위경망|경위망|위도|경도/, /위경선|경위망/, 24],
  [/북극|남극|방위정거/, /방위 정거/, 35],
  [/하천|강유역|황허|창장|랴오허|수계/, /하천/, 40],
  [/단계구분도|통계지도/, /단계구분도/, 48],
];
export type Hit<T> = {item: T; score: number; reason: string};
export function referenceIndex<T extends ReferenceRecord>(rows: T[]) {
  const postings = new Map<string, Array<[number, number]>>();
  const docs = rows.map((r, i) => {
    const weights = new Map<string, number>();
    const index = (v: string, n: number) => {
      for (const t of tokens(v)) weights.set(t, Math.max(n, weights.get(t) ?? 0));
    };
    index(r.evidence ?? "", 2.8);
    index(r.sub, 3.8);
    index(r.terms ?? "", 2.65);
    index(r.mode, 0.95);
    index(r.subject, 0.4);
    const length = weights.size;
    for (const [t, w] of weights) {
      let list = postings.get(t);
      if (!list) postings.set(t, (list = []));
      list.push([i, w]);
    }
    return {
      item: r,
      length,
      subject: canon(r.subject),
      formats: new Set(r.formats ?? (r.format ? [r.format] : [])),
      key: canon(r.id),
    };
  });
  const average = docs.reduce((sum, q) => sum + q.length, 0) / (docs.length || 1) || 1;
  return function search(text: string, count = 6, context: string[] = []): Hit<T>[] {
    const s = canon(text),
      want = details(text),
      types = requestedTypes(s);
    const terrain = new Set<string>(namedTerrain(s).map(q=>q.file));
    const scores = new Float64Array(rows.length);
    for (const t of tokens(text.slice(0, 1500))) {
      const list = postings.get(t);
      if (!list) continue;
      const idf = Math.log(1 + (docs.length - list.length + 0.5) / (list.length + 0.5));
      for (const [i, w] of list) {
        const norm = 1.3 * (0.5 + (0.5 * docs[i].length) / average);
        scores[i] += ((t.length > 2 ? 1.2 : 1) * idf * 2.3 * w) / (norm + w);
      }
    }
    const out: Hit<T>[] = [];
    docs.forEach(({item: r, subject, formats, key}, i) => {
      const match = s.includes(key);
      const kind = types.find((k) => formats.has(k));
      const similar = context.some((k) => formats.has(k));
      const exact =
        !!(want.year && want.number && want.exam && want.subject) &&
        r.year === want.year &&
        r.number === want.number &&
        r.exam === want.exam &&
        subject === want.subject;
      let score = scores[i] + (kind ? 44 : 0) + (similar ? 9 : 0);
      if (formats.has("geographic") && r.terms) {
        for (const [intent, evidence, weight] of mapFeatures)
          if (intent.test(s) && evidence.test(r.terms)) score += weight;
      }
      if (terrain.has(r.id)) score += 86;
      if (want.year) score += want.year === r.year ? 23 : -9;
      if (want.exam) score += want.exam === r.exam ? 17 : -9;
      if (want.number) score += want.number === r.number ? 24 : -15;
      if (want.subject) score += want.subject === subject ? 36 : -22;
      if (exact) score += 240;
      if (match) score += 900;
      if (score < 5) return;
      if (r.editable) score = score * 1.1 + 6;
      out.push({
        item: r,
        score,
        reason: match || exact ? "지정한 기출" : kind ? "같은 유형" : similar ? "현재 도판과 유사" : "설명과 일치",
      });
    });
    return out.sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id)).slice(0, count);
  };
}

/** Local changes already have precise targets. Generic edit verbs and labels
 * are a poor retrieval signal and can otherwise select unrelated exams. */
export function directEdit(task: string) {
  const text = task.trim();
  if (
    !text ||
    /(?:기출|참고|처럼|유사|수능|학년도|모의평가|참조|예시|도판을\s*(?:만들|그려)|20\d\d|csat|(?:^|\b)q\d\d)/i.test(
      text,
    )
  )
    return false;
  if (/(?:추가|새로|그려|만들|삽입|복제|붙여|그리기|그려줘|만들어|\b(?:create|insert|add|draw)\b)/i.test(text))
    return false;
  return /(?:바꿔|바꾸|옮겨|옮기|늘려|줄여|맞춰|맞추|변경|수정|고쳐|조절|정렬|이동|떼어|부드럽게|키워|작게|크게|넓혀|좁혀|지워|삭제|빼줘|표기해|라벨만|선택한|위치만|글씨만|더\s*굵|\b(?:edit|move|rename|change|delete|resize|remove|recolor|replace|adjust|align|nudge)\b)/i.test(
    text,
  );
}

export type Lookup = {matches: {id: string; score: number; attachment: number}[]; queries: string[]};
export type Example<T> = T & {via?: string; duplicateImage?: boolean};

/** Keep directions and images independent. An explicit source wins over
 * visual matches, then we reserve room for each distinct kind of evidence. */
export function chooseReferences<T extends ReferenceRecord>(
  rows: T[],
  search: ReturnType<typeof referenceIndex<T>>,
  task: string,
  context: string[],
  amount: number,
  pins: string[],
  exclude: string[],
  lookup: Lookup = {matches: [], queries: []},
) {
  const chosen: Example<T>[] = [];
  const used = new Set<string>();
  const limit = Math.max(Math.min(3, pins.length), Math.max(0, Math.min(3, amount)));
  function add(item: T | undefined, via: string, duplicateImage = false) {
    if (!item || chosen.length >= limit || used.has(item.id)) return;
    used.add(item.id);
    chosen.push({...item, via, duplicateImage});
  }
  for (const id of pins)
    add(
      rows.find((v) => v.id === id),
      "고정",
    );
  if (chosen.length >= limit) return chosen;
  for (const id of exclude) used.add(id);
  function good(query: string, kinds: string[] = []) {
    if (!query && !kinds.length) return [];
    const hits = search(query, 24, kinds).filter((h) => !used.has(h.item.id));
    const exact = hits.some((h) => h.reason === "지정한 기출");
    const typed = hits.some((h) => h.reason === "같은 유형");
    const named = details(query);
    const threshold = Math.max(6, (hits[0]?.score ?? 0) * 0.29);
    return hits.filter((h) => {
      if (exact) return h.reason === "지정한 기출";
      if (typed && h.reason !== "같은 유형" && !named.subject && !named.number) return false;
      return h.score >= threshold;
    });
  }
  const direct = directEdit(task) || !task ? [] : good(task, context);
  for (const h of direct) if (h.reason === "지정한 기출") add(h.item, h.reason);
  const visual = lookup.matches.slice().sort((a, b) => b.score - a.score);
  const includeImage = (match: Lookup["matches"][number]) =>
    add(
      rows.find((r) => r.id === match.id),
      "사진 " + match.attachment + "과 유사",
      match.score >= 0.985,
    );
  for (const m of visual) if (m.score >= 0.95) includeImage(m);
  const groups = lookup.queries.map((q) => good(q)).filter((q) => q.length);
  // A prompt naming a different type deserves a place even with several photos.
  if (task && direct[0] && direct[0].reason !== "현재 도판과 유사") add(direct[0].item, direct[0].reason);
  for (const group of groups) add(group[0].item, "이미지 검색");
  for (const match of visual) includeImage(match);
  const all = groups.concat([direct]);
  for (let i = 0; i < 24 && chosen.length < limit; i++) {
    for (const group of all) {
      const h = group[i];
      if (h) add(h.item, group === direct ? h.reason : "이미지 검색");
    }
  }
  return chosen;
}
