import {scienceFormats} from "../science-formats.js";

/** This is the same registry used to construct native, directly manipulable
 * assets. Extra keys map to editor templates whose resulting type can differ. */
export const presets = {
  ...scienceFormats,
  mathAxes: "좌표평면, 빈 작도는 set.dsl.axes=false와 rows로 시작",
  mathTriangle: "삼각형, 수선의 발과 직각",
  mathCentroid: "중선과 무게중심",
  mathCircle: "원과 접선",
  mathSemicircle: "반원과 원주각",
  mathFunction: "함수와 축 위의 점선 투영",
  mathLimits: "구간별 함수와 열린 끝점, 닫힌 끝점",
  mathArea: "두 곡선 사이의 넓이와 음영",
  mathTangent: "함수의 접점과 접선",
  mathVector: "벡터와 평행사변형",
  mathEllipse: "타원과 두 초점",
  mathCuboid: "직육면체, AB·AD·AE의 길이와 투영 방향",
  mathHexPrism: "정육각기둥, 모서리의 중점과 삼각형 단면",
  mathFrustum: "정사각뿔대, 윗변과 아랫변의 비 및 높이",
  mathCylinder: "원기둥과 지름. 반지름 radius, 높이 height, 지름 방향 turn(°), 밑면 세로 비율 tilt",
  mathSphere: "구와 대원. 구의 반지름 radius, 지름 방향 turn(°), 적도 세로 비율 tilt와 구형 명암",
  mathLoci: "좌표공간의 구 위 점 P, Q. 각 점을 끌면 직각 조건을 만족하는 자취를 따라 이동",
  mathSpherePair: "원점에서 외접하는 두 구와 세 좌표축. 위아래 구의 반지름 small과 large",
  mathTetrahedron: "정사면체와 구. 구의 반지름 radius, 밑면 회전각 turn(°), 대원 세로 비율 tilt",
  mathSpace: "공간도형과 구의 단면",
  sectionSolid: "함수 입체의 정사각형 단면. expression은 x를 쓰는 식, start와 end는 x 구간, slice는 0~1",
  sectionTriangle: "함수 입체의 정삼각형 단면, 예시 expression은 sqrt(x+x*ln(x))",
  sectionSemicircle: "함수 입체의 반원 단면",
  probabilityKit: "행·열 이름이 붙은 카드 배열. items는 {text,shade?,back?}[], columns는 열 수",
  numberCards: "숫자·문자 카드 나열, 분수는 text에 1/2 형식",
  tileGrid: "정사각형 타일 배치와 색칠",
  ballBag: "숫자 공이 든 주머니",
  cardBag: "카드가 든 주머니",
  ballBox: "공이 든 입체 상자",
  looseBalls: "흰 공과 검은 공",
  coinRow: "동전 앞면·뒷면",
  dice: "주사위, faces는 위·왼쪽·오른쪽 눈 1~6",
  roundSeats: "원탁과 좌석의 원순열",
  foldingChairs: "접이식 의자 배치",
  circuit: "전기 회로와 도선·소자",
  table: "표, 병합 셀",
  normalTable: "표준정규분포표, 첫째 열 z와 구간 확률",
  distributionTable: "이산확률변수의 확률분포표",
  dishPair: "같은 건열 시료를 위와 옆에서 본 두 원형 용기",
  terrainMap: "등고선 지형도, 함몰지와 축척",
  pressureMap: "저기압 일기도와 등압선",
  studyAreas: "지도 위에 얹는 투명한 비교 구역, 점선 타원과 지시선 이름표",
  gridMap: "같은 격자에 고도·토지 이용·입지 후보지를 나란히 비교",
  windMap: "풍향별 관측 지도를 위한 koreaMap. windStyle 공통 눈금과 pins[].windRose.values 8개 또는 16개",
  emptyGridMap: "한 장의 빈 격자 지도. rows·columns와 cellWidth, panels",
  emptyField: "등치선이 없는 지도 틀. lines를 넣어 사용",
  crackSample: "건열 관찰용 흑백 지표 모식도",
  rippleSample: "연흔 관찰용 흑백 지표 모식도",
  shareChart: "행마다 원자료를 100% 누적으로 표시하는 구성비 막대와 비율 축",
  annualChart: "연도 간격을 반영한 시계열 꺾은선",
  groupedChart: "반복 범주별 제목이 있는 묶음 누적 막대",
  rainPanels: "시기별 강수량 비교, 나란히 놓은 두 막대그래프",
  readingPassage: "설명문·제시문, 들여쓰기와 밑줄, 답란. turns는 {text} 문단 배열, firstIndent는 첫 줄 여백",
  siteClimates: "네 지점의 기후 비교, 두 달 기온과 강수량 2×2 그래프",
  monthlyChart: "여러 지역의 월평균 기온 세 선, 연결점과 이름표",
  climateDelta: "기온과 강수량의 차이, 막대에 맞춘 점과 두 축의 공통 0선",
  climateChart: "월별 기온과 강수량",
  compositionChart: "연령층별 구성비, 누적 막대와 점",
  demographicChart: "연령별 인구와 성비",
  crossTable: "교차표, 대각선 머리글",
  fraction: "분수",
  coordinateGrid: "경위도 좌표망. 해안선 없는 위경도 격자와 지점. worldMap.coordinateGrid를 사용",
  worldMap: "세계 지도",
  koreaMap: "한국 지도",
  lineChart: "자료 기반 꺾은선 그래프",
  scatter: "좌표 산점도",
  bars: "값 기반 막대",
  divisionTree: "분류도",
  critiqueFlow: "상호 비판 관계도. 갑·을·병과 A∼F 화살표 쌍",
  critiqueKey: "비판 방향과 비판 내용의 문자 범례",
  decisionFlow: "사상가의 입장, 판단 마름모와 예·아니요 분기, 물결 결론 상자",
  decisionKey: "판단 순서도용 범례",
  flowCycle: "순환 과정",
  rainPlot: "월별 누적 강수량과 기온. 계열마다 1~12월 knots 12개, x는 누적 mm, y는 ℃. 확대도는 insets로 연결",
  deviationPlot: "편차와 비율 산점도, 세로축 최솟값에서 가로축 교차와 물결 생략",
  quadrantPlot: "사분면 산점도, 원점 양쪽의 차이와 음수",
  stepPlot: "계단 그래프",
  beakers: "여러 비커",
  readingStrip: "판독 띠",
  eventTimeline: "사건 연표",
  mapLegend: "지도 범례와 색·무늬 견본",
  soundExperiment: "소리 실험",
  scaleExperiment: "저울 실험",
  chargedBodies: "대전된 물체",
  magneticMoments: "자기 모멘트",
  pulleyExperiment: "도르래 실험",
} as const;
export const nativePreference = `기존에 등록된 전용 요소를 최우선으로 사용한다. 기본 도형으로 그리는 것은 최후의 수단이다.
Preserve native editable elements. Use connected components and built-in labels, guides and dimensions. Never imitate a graph, circuit, geologic section or apparatus by tracing it with primitives.`;
export const nativePolicy =
  nativePreference +
  `
The following keys are PRESET IDS, not arbitrary mark types or fields. Insert the exact id in value.preset. The editor supplies valid nested data. Optional at={"x":330,"y":176} positions it; optional set overrides only known top-level properties. Prefer leaf patches after insertion.
` +
  Object.entries(presets)
    .map(([kind, meaning]) => kind + " · " + meaning)
    .join("\n");

/** Extra keys whose underlying mark differs from the tool name or whose
 * short Korean title alone does not describe the result. */
const templateTerms: [keyof typeof presets, RegExp][] = [
  ["sectionSemicircle", /반원.*(?:단면|입체|부피)|(?:단면|입체).*반원/],
  ["sectionTriangle", /(?:정삼각형|삼각형).*(?:단면|입체|부피)|(?:단면|입체).*정삼각형/],
  ["sectionSolid", /단면.*정사각형|정사각형.*(?:단면|입체|부피)|함수입체|적분.*(?:입체도형|부피)|(?:수직인|연속)단면/],
  [
    "mathLimits",
    /편측극한|좌극한|우극한|연속함수|함수.*연속|불연속|열린(?:점|끝점)|닫힌(?:점|끝점)|구간별함수|조각함수/,
  ],
  ["mathArea", /정적분|곡선.*(?:사이|넓이|색칠|음영)|함수.*(?:둘러싸|영역|넓이)/],
  ["mathEllipse", /이차곡선|타원(?:의|과|위|을)|타원$|쌍곡선|두초점/],
  ["mathVector", /벡터|평행사변형법/],
  ["mathCuboid", /직육면체|정육면체|cuboid/],
  ["mathHexPrism", /육각기둥|육각형을밑면|hexagonalprism/],
  ["mathFrustum", /사각뿔대|사각형을밑면으로하는뿔대|squarefrustum/],
  ["mathCylinder", /원기둥|원주면|cylinder/],
  ["mathSphere", /구의대원|구와대원|구면|원점.*중심.*구|구의반지름|반지름.{1,10}인구(?:에|의|를|위|$)|greatcircle/],
  ["mathLoci", /구위의점.*(?:직각|자취|접선|수직)|구와접선|좌표공간.*자취/],
  ["mathSpherePair", /외접하는두구|두구(?:가|의|를)?.*(?:외접|접점|접하)|서로접하는두구/],
  ["mathTetrahedron", /정사면체|정삼각뿔|tetrahedron/],
  ["mathSpace", /공간도형|공간좌표|구의단면|구와평면|정사영의넓이/],
  ["mathSemicircle", /반원|원주각|지름을/],
  ["mathCircle", /원과접선|원에그은|원에접|원의(?:중심|접선|현|반지름)|접점과원|원위의|중심각|내접원|외접원/],
  ["mathTangent", /도함수|미분계수|곡선.*접선|함수.*접선|접선의기울기/],
  ["mathCentroid", /무게중심|삼각형의중선|중선과|중점/],
  ["mathTriangle", /삼각형|수선의발|삼각비|수심과|각의이등분선/],
  [
    "mathFunction",
    /이차함수|일차함수|삼차함수|지수함수|로그함수|삼각함수|함수그래프|함수의그래프|포물선(?!운동|경로|궤적|발사|투사)|함수위의점|[fgy](?:\(x\))?=[\d+\-(a-z]/,
  ],
  ["mathAxes", /좌표평면|수학작도|기하작도|kicedraw|classgeo|수학도판|원점o|수학그래프|좌표연결|직사각형(?:abcd|의꼭짓점)|(?:점[abcd]|선분|직선|함수|좌표).*슬라이더|슬라이더.*(?:선분|함수|좌표|직선)/],
  ["normalTable", /정규분포표|정규분포확률|z값/],
  ["distributionTable", /이산확률변수|확률분포표/],
  ["probabilityKit", /카드배열|카드배치|행과열|행열카드|빈카드|자리카드/],
  ["tileGrid", /타일|바둑판|체스판|칸색칠/],
  ["cardBag", /(?:카드|쪽지|번호표).*주머니|주머니.*(?:카드|쪽지|번호표)/],
  ["ballBag", /주머니|공뽑기|복원추출/],
  ["ballBox", /(?:구슬|공).*상자|상자.*(?:공|구슬)/],
  ["numberCards", /카드|순열|뒷면으로/],
  ["looseBalls", /흰공|검은공|번호공|구슬/],
  ["coinRow", /동전|오백원|500원/],
  ["dice", /주사위/],
  ["roundSeats", /원탁|원순열/],
  ["foldingChairs", /의자/],
  ["studyAreas", /비교\s*구역|점선.{0,7}(?:타원|구역)|구역.*지시선/],
  ["emptyField", /(?:관측값|관측표|격자|행렬|측정값).*(?:등[온고치압]선|지형도)|(?:등[온고치압]선|지형도).*(?:관측값|관측표|격자|행렬|측정값)/],
  ["terrainMap", /등고선|지형도|봉우리|능선|함몰지/],
  ["pressureMap", /등압선|저기압|기압배치/],
  ["windMap", /풍향도|풍배도|바람장미|풍향별관측|풍향관측지도|windrose/],
  ["emptyGridMap", /빈격자지도/],
  ["gridMap", /격자지도|격자중첩|격자형지도|지리정보시스템|공간정보중첩|입지후보지|침엽수비율|평균경사도/],
  ["isolineMap", /등치선|등온선|등압선|등고선|중력이상|등수온선|일기도|등시간선/],
  ["rainPlot", /누적(?:월별|월)?강수|누적강우|강수량?(?:을|의|을월별로|의월별)?누적|월별강수.*평균기온.*확대/],
  ["deviationPlot", /강수집중률|강수집중도|편차와비율|(?:산점도|기온편차).*교차위치|기온편차.*강수/],
  [
    "quadrantPlot",
    /사분면|원점중심|중앙원점|음수.*산점도|산점도.*음수|(?:기온|강수량).*산점도|산점도.*(?:기온|강수량)/,
  ],
  ["climateDelta", /^(?=.*(?:두축|이중축|막대|기준선|\d+월))(?=.*(?:기온|강수량|강우량))(?=.*(?:차이|편차))/],
  ["quadrantPlot", /기후값차이|기온차이|강수량차이/],
  ["dishPair", /건열.*(?:용기|위와옆|시료|샬레|옆면)|퇴적.*원형용기/],
  ["crackSample", /건열(?:사진|지표|표면|관찰)/],
  ["rippleSample", /연흔(?:사진|지표|표면|관찰)/],
  ["shareChart", /100%누적|구성비막대|띠그래프|막대.*구성비|가로누적|비율막대|백분율막대/],
  ["annualChart", /시계열|연도별(?:추이|변화|선|꺾은선)|연도간격|연도차이|연도에비례|가구수변화/],
  ["groupedChart", /묶음누적|범주묶기|묶은막대|남녀.*(?:막대|지역별)|지역별.*남녀|막대.*묶음/],
  ["climateDelta", /(?:기온|강수량|강우량).*(?:차이|편차)|막대에점|이중축.*(?:음수|편차|기준선)/],
  ["siteClimates", /(?:네지점|네지역|4지점|4개지역|지점별|2[×x]2).*(?:기후|기온.*강수|강수.*기온)/],
  ["rainPanels", /(?:시기별|두시기|1월.*7월)강수량(?:비교|그래프|막대)|강수량.*(?:두그래프|나란히|두시기)/],
  [
    "monthlyChart",
    /^(?!.*(?:강수|강우)).*(?:월(?:평균|별)기온|(?:기온|기후).*비교.*(?:선|꺾은선)|(?:세지역|여러지역).*기온)/,
  ],
  ["climateChart", /기후그래프|기후도표|기온.*강수|강수.*기온|기온.*강우|강우.*기온|월별강수량/],
  ["compositionChart", /연령층별인구비율|연령별인구구성비|누적막대.*점|인구비율.*아파트|막대와점/],
  ["demographicChart", /인구.*성비|성비.*인구|연령별인구|연령대별인구/],
  ["radarChart", /방사형(?:그래프|차트|도표)|레이더(?:그래프|차트)|거미줄(?:그래프|차트)|radarchart/],
  [
    "bubbleChart",
    /거품(?:그래프|차트|도표)|버블(?:그래프|차트)|원의?(?:면적|넓이|크기)(?:으?로|가)|비례원(?:그래프|차트)|bubblechart/,
  ],
  ["comboChart", /복합그래프|혼합차트|이중축|두개의축|이중세로축|막대.*(?:선그래프|꺾은선|점그래프)|꺾은선.*막대/],
  ["lineChart", /꺾은선(?:차트|그래프)|데이터그래프|자료기반그래프/],
  ["scatter", /산점도|산포도|산포그래프/],
  [
    "crossTable",
    /교차표|분할표|이원표|(?:사선|대각선)(?:으로나눈|이있는|을넣은)?(?:셀|머리글|표|헤더)|표.*(?:사선|대각선)|대각선.*자료표/,
  ],
  ["table", /(?:^|자료|데이터|행|열)표(?:[를에로는가만도]?그려|으로|형식|정리|삽입)|^(?:표|테이블)$|셀병합|행과열/],
  ["fraction", /분자와분모|분수식/],
  ["setDiagram", /교집합|여집합|합집합|전체집합|벤다이어그램|벤도표|집합관계/],
  ["divisionTree", /분류도|분류트리|이분법/],
  ["critiqueFlow", /비판관계|상호비판|비판의방향|사상가.*비판|쌍화살표|양방향화살표/],
  ["critiqueKey", /비판.*범례|범례.*비판/],
  ["decisionFlow", /사상가|판단순서|예아니요|판단과정|조건분기|물결(?:상자|결론)/],
  ["decisionKey", /(?:순서도|판단|사상가).*범례|범례.*(?:순서도|판단|사상가)/],
  ["flowCycle", /순환과정|순환도|순환모형/],
  ["stepPlot", /계단(?:형)?그래프|계단함수/],
  ["beakers", /(?:여러|두|세|네|[2-6]개(?:의)?)비커|비커(?:두|세|네|[2-6])개/],
  ["readingStrip", /판독띠|판독선/],
  ["readingPassage", /설명문|제시문|들여쓰기|읽기자료|여러문단|문단글/],
  ["examDialogue", /대화문|문답식|화자|갑과을|발언자|토론문|토론자료|말차례|그림옆.*문장/],
  ["examPaper", /자료지|제본|스프링노트|클립종이|종이클립|스케치북|수첩|접힌종이|게시판|칠판|보기상자|원고지/],
  ["examCard", /설명카드|자료상자|빈칸상자|주석상자|설명상자|번호카드/],
  ["mapLegend", /지도범례|지도에범례|색상범례|무늬범례|범례상자/],
  ["eventTimeline", /사건연표|타임라인/],
  ["soundExperiment", /소리실험|음파실험/],
  ["scaleExperiment", /저울실험/],
  ["chargedBodies", /대전된물체|대전체/],
  ["magneticMoments", /자기모멘트/],
  ["pulleyExperiment", /도르래실험/],
  ["coordinateGrid", /경위도좌표망|좌표망|위경도격자|경위도격자/],
  ["worldMap", /세계지도|세계전도|한반도/],
  ["koreaMap", /한국지도|우리나라지도|한반도지도|남한지도|행정구역|시군구|시군지도|(?:수도|충청|영남|호남|강원)권지도/],
];
export function relatedPresets(task: string) {
  const query = task
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s·,.-]/g, "");
  const exact = Object.keys(presets).filter((key) => new RegExp("\\b" + key + "\\b", "i").test(task));
  const onMap = /지도|지리|비교구역|지역|지형도|등[치온고압]선/.test(query);
  const conic = /이차곡선|초점|쌍곡선|벡터|방정식/.test(query);
  return [
    ...new Set([
      ...exact,
      ...templateTerms
        .filter(
          ([key, re]) =>
            re.test(query) &&
            !(key === "mathEllipse" && onMap && !conic) &&
            !(key === "studyAreas" && conic && !onMap) &&
            !(
              key === "bubbleChart" &&
              /지도|도형표현도|비례기호도/.test(query) &&
              !/거품|버블|산점도|비례원(?:그래프|차트)/.test(query)
            ),
        )
        .map(([key]) => key),
    ]),
  ];
}
