import { PortraitAssets, portraitGroup, portraitMatches } from '../diagrams/presenter/PortraitAssets'
export { draggedPortrait } from '../diagrams/presenter/PortraitAssets'
import { SearchField } from '@/components/ui/search-field'
import { SearchSelect } from '@/components/ui/search-select'
import { assetMatches } from '../../src/workspace/asset-search'
import type { AssetMemory } from '../panel-memory'
import { useLab } from '../physics/suspension/LabProvider'
import { ElementShelf, ElementPreview } from './SavedElements'
import { useElements, elementGroup, type PlaceSaved } from './saved-elements'
import { devicePieces, glassPieces, pieceTitle, isPiece, isGlass, type Piece } from '../../src/apparatus/piece-compose'
import {assetFor, course, definition, experimentIds, experimentFor, topic, type LabAsset} from '../../src/integrated/catalog'
import {partIds, partKey, parts, type PartAsset} from '../../src/integrated/parts'
import './asset-picker.css'
import { sections, hasPreview, previewPath } from './asset-groups'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Beaker,
  CarFront, Car,
  Sparkles,
  Atom,
  ChartColumnIncreasing,
  Layers3,
  ChartNoAxesCombined,
  NotebookPen,
  Bubbles,
  Newspaper,
  MessagesSquare,
  Pilcrow,
  Disc3,
  Radar,
  ScanEye,
  ChartColumn,
  ChevronRight,
  ChartLine,
  ChartScatter,
  Circle,
  CircuitBoard,
  GitFork,
  BetweenHorizontalStart,
  Barcode,
  Volume2,
  MoveHorizontal,
  Spline,
  Telescope,
  Radio,
  Waves,
  Route,
  AudioLines,
  Scale,
  Cable,
  PenTool,
  FlaskConical,
  MoveRight,
  ListTree,
  MessageSquareText,
  ChartSpline,
  TrainTrack,
  Timer,
  BrainCircuit,
  Dna,
  BetweenHorizontalEnd,
  Columns3,
  AlignHorizontalSpaceBetween,
  RefreshCw,
  Workflow,
  Box,
  Triangle,
  ChartPie,
  ScatterChart,
  ArrowUpDown,
  ChartGantt,
  Trees,
  Wind,
  Ruler,
  Mountain,
  CircleDashed,
  Magnet,
  Orbit,
  Cylinder,
  Divide,
  Globe2,
  Grid2x2,
  ImagePlus,
  ImageUp,
  MapPinned,
  Images,
  Search,
  Shapes,
  Slash,
  Square,
  Table2,
  Type,
  Blend,
  Waypoints,
  DraftingCompass, Grid3X3, CircleDot, Dices, Coins, Armchair, ShoppingBag, LayoutGrid,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { Input } from '../components/ui/input'
import type { Insert } from '../objects'
import { sectionNames,sectionPresetIds,sectionPresets,type SectionPreset } from '../../src/math/sections/presets'
import { kitPresets,kitPresetIds,type KitPreset } from '../../src/probability/presets'
import { mathAssets, type MathAsset } from '../../src/math/library'
import { mathPresets, mathPresetIds, type MathPreset } from '../../src/math/presets'

type Kind = Parameters<Insert>[0]
const pieces = Object.fromEntries(
  [...devicePieces, ...glassPieces].map((k) => [
    k,
    [pieceTitle(k), isGlass(k) ? Beaker : Box, isGlass(k) ? '화학 실험 용액 실험기구' : '물리 실험기구'],
  ]),
) as Record<Piece, [string, LucideIcon, string]>
export const items: Record<Kind, [string, LucideIcon, string]> = {
  ...pieces,
  ...Object.fromEntries(experimentIds.map(id => {
    const {title, terms} = definition(id)
    return [assetFor(id), [title, Beaker, ['실험실 시뮬레이션 통합과학', '통합과학' + course(id), topic(id), terms].join(' ')]]
  })) as Record<LabAsset, [string, LucideIcon, string]>,
  ...Object.fromEntries(partIds.map(id => [
    partKey(id), [parts[id].name, Box, '통합과학 실험 기구 실험도구 부품 ' + id],
  ])) as Record<PartAsset, [string, LucideIcon, string]>,
  ...Object.fromEntries(mathAssets.map(({key,code,title,summary,category}) => [
    key,[title,DraftingCompass,['수학 작도 예제',code,code.replace('-',''),category==='exam'?'기출 재현':'',summary].join(' ')]
  ])) as Record<MathAsset,[string,LucideIcon,string]>,
  ...Object.fromEntries(sectionPresetIds.map(k => {
    const title=sectionNames[sectionPresets[k]]+' 단면'
    return [k,[title,Box,'수학 미적분 부피 입체도형 절단면 함수 그래프 '+title+' sectionSolid '+k]]
  })) as Record<SectionPreset,[string,LucideIcon,string]>,
  ...Object.fromEntries(kitPresetIds.map(k => {
    const [title,topics] = kitPresets[k]
    const icon = ({probabilityKit:Grid3X3, tileGrid:LayoutGrid, numberCards:Layers3, ballBag:ShoppingBag,
      cardBag:ShoppingBag, ballBox:Box, looseBalls:CircleDot, coinRow:Coins, dice:Dices, roundSeats:Circle, foldingChairs:Armchair})[k]
    return [k,[title,icon,'수학 확률과 통계 경우의 수 '+topics+' '+k+' probabilityKit']]
  })) as Record<KitPreset,[string,LucideIcon,string]>,
  ...Object.fromEntries(mathPresetIds.map(k => {
    const q = mathPresets[k]
    return [k,[q.title,DraftingCompass,'수학 기하 작도 '+q.keywords+' '+k+' mathDiagram kicedraw']]
  })) as Record<MathPreset,[string,LucideIcon,string]>,
  numberDial: ['숫자 회전판', Radar, '수학 확률 통계 원판 돌림판 룰렛 등분 바늘 칸 수 무작위 번호 음영'],
  measurementChart: ['측정값 표와 그래프', ChartLine, '원자료 연동 산점도 계단 꺾은선 실험 과학 통계 자료점 빈칸 측정 자료 온도 관측'],
  motionComparison: ['두 물체의 운동 비교', ChartLine, '물리학 속력 시간 그래프 속도 등가속도 비교'],
  marketComparison: ['수요·공급 이동 비교', ChartNoAxesCombined, '경제 시장 균형 가격 수량 수요 곡선 공급 변화 증가 감소'],
  swingComparison: ['두 진자의 최대각 비교', Timer, '물리학 단진자 추 진동 원호 실 길이 진폭 각도 크기 비교'],
  lensComparison: ['렌즈 장치와 광선 비교', ScanEye, '물리학 볼록 렌즈 오목 초점 물체 거리 실상 허상 광선 경로 작도'],
  coordinateGrid: ['경위도 좌표망', Grid2x2, '좌표 위도 경도 위경도 격자 위선 경선 지점 지도 coordinateGrid'],
  worldMap: ['세계지도', Globe2, '지도 국가 지리 항로 대권 경유지 도로 철도 노선 worldMap'],
  finnoKoreanMap: ['환핀대전 세력도', Globe2, '대체 역사 가상 지도 유라시아 제국 세계사 밈 패러디 자유 영역 세력권 국경 핀란드 한국 finnoKoreanMap'],
  mapLegend: ['지도 범례', ListTree, '기호 색상 채움 음영 무늬 범례 설명 상자 mapLegend'],
  fieldTripSheet: ['답사 계획서', Table2, '지역별 자료표 지도와 표 탐방 학습지 일정표 한국지리 충청 현장 답사 활동 계획 방문 지역 답란'],
  capitalComparison: ['수도권 비교 산점도', ChartScatter, '통근 통학 인구 유입 유출 한국지리 지도와 그래프 비교 서울 확대도 수도권 산포도'],
  capitalDistrict: ['수도권과 서울 확대도', MapPinned, '한국지도 시군 시군구 인천 경기 구별 음영 한강 행정구역 확대 삽도 한국지리'],
  commuterPlot: ['통근·통학 산점도', ChartScatter, '인구 출퇴근 유입 유출 자료 표 생략 구간 수치 물결선 점 찍기 산포도 버블'],
  windMap: ['풍향 관측 지도', Wind, '바람장미 풍배도 풍향도 16방위 8방위 관측 지점별 빈도 백분율 한국지리 기후 windRose windMap'],
  koreaMap: ['한국지도', MapPinned, '한반도 군사분계선 북한 행정구역 시도 시군구 지리 노선도 도로 고속국도 철도 경유점 분기점 koreaMap'],
  bars: ['막대그래프', ChartColumn, '차트 barSeries'],
  lineChart: ['꺾은선그래프', ChartLine, '차트 선 그래프 plotSeries'],
  scatter: ['산점도', ChartScatter, '차트 점 그래프 scatter'],
  table: ['자료표', Table2, '표 table'],
  normalTable: ['표준정규분포표', Table2, '표준 정규분포표 수학 통계 z 확률 계산 누적확률 normalTable'],
  distributionTable: ['이산확률분포표', Table2, '확률분포표 수학 통계 이산 확률변수 기댓값 분산 distributionTable'],
  pairGrid: ['거리 비교표', Table2, '삼각표 계단형 삼각형 거리표 도시 간 거리 행렬 직선거리 최단 거리 빈도표 편수 항공 운항 대진표 항목 쌍 비교 지리 matrix table'],
  choiceGrid: ['선택지 조합표', Table2, '선지 보기 오지선다 5지선다 ① ② ③ ④ ⑤ 조합 번호 밑줄 (가) (나) 답지 객관식 수능 table'],
  crossTable: ['교차표', Table2, '대각선 사선 머리글 분할 비교표 교차분석 table'],
  text: ['텍스트', Type, '글자 text'],
  bitmapPlate: ['삽화·주석', ImageUp, '평가원 그림 비트맵 생성 보조선 지시선 라벨 이미지 AI image annotation bitmapPlate'],
  image: ['이미지', ImagePlus, '사진 image png jpg webp'],
  rect: ['사각형', Square, '도형 rect'],
  circle: ['원', Circle, '도형 circle'],
  rule: ['선', Slash, '직선 rule'],
  fraction: ['분수', Divide, '수식 fraction'],
  setDiagram: ['벤 다이어그램', Blend, '집합 교집합 포함 분류 영역 비교 setDiagram venn'],
  molecule: ['분자 구조', Waypoints, '화학 결합 구조식 루이스 전자점식 비공유 전자쌍 molecule'],
  energyLevels: [
    '에너지 준위와 전이',
    BetweenHorizontalStart,
    '양자수 수소 원자 궤도 에너지띠 방출 광자 엔탈피 energyLevels',
  ],
  spectrum: ['스펙트럼과 파장', Barcode, '흡수선 방출선 스펙트럼선 분광 편이 청색 적색 기준 파장 spectrum'],
  soundExperiment: ['음원과 측정기', Volume2, '음파 스피커 도플러 효과 진동수 관측자 이동 음원 수레 motionTrack'],
  motionTrack: [
    '운동과 충돌',
    MoveHorizontal,
    '물리 직선 수평면 물체 속력 속도 힘 마찰 구간 용수철 벽 수레 motionTrack',
  ],
  rayDiagram: ['빛의 굴절과 반사', Spline, '광학 광선 매질 입사각 굴절각 반사각 전반사 법선 rayDiagram'],
  opticalBench: [
    '렌즈와 광학대',
    Telescope,
    '볼록렌즈 오목렌즈 빛 슬릿 레이저 물체 실상 허상 초점 광축 레일 스크린 opticalBench',
  ],
  fringePattern: ['간섭무늬', Blend, '빛 슬릿 스크린 이중슬릿 밝은 무늬 어두운 무늬 파장 간격 fringePattern'],
  wavefronts: ['파면과 간섭', Radio, '파원 파장 마루 골 물결파 평면파 원형파 파동 굴절 wavefronts'],
  oceanWave: ['해파와 수심', Waves, '지구과학 해수면 물 입자 타원 해저면 심해파 천해파 해안 oceanWave'],
  statePath: ['상태 변화 그래프', Route, '압력 부피 절대 온도 열역학 단열 등온 순환 상태점 과정선 statePath'],
  chargedBodies: ['도체구와 대전 막대', Atom, '전하 전기장 실 정전기 유도 받침 접촉 대전체 apparatusScene'],
  magneticMoments: ['자성체와 자기 모멘트', Magnet, '자기장 균일한 장 방향 자화 자성체 배열 회전 fieldDiagram'],
  scaleExperiment: [
    '저울과 자석',
    Scale,
    '스탠드 전자저울 용수철저울 힘 측정 자성체 접시 물체 코일 솔레노이드 apparatusScene',
  ],
  pulleyExperiment: ['도르래와 용수철', Cable, '도르래 천장 저울 실 길이 장력 추 연결 물체 역학 apparatusScene'],
  apparatusScene: [
    '실험대와 측정 장치',
    AudioLines,
    '마이크 음파 스피커 실험 장치 수레 감지기 탁자 노트북 전선 연결 apparatusScene',
  ],
  contourDrawing: ['과학 삽화와 윤곽선', PenTool, '벡터 펜 곡선 베지어 그림자 곡면 물결 단면 contourDrawing'],
  manometer: [
    'U자관과 압력계',
    FlaskConical,
    '수은주 액면 차 압력계 수두 플라스크 반투막 삼투압 기체 증기 압력 화학 manometer',
  ],
  fieldLines: ['자기력선과 전기력선', Spline, '자석 자성체 전하 자기장 전기장 극 대칭 곡선 화살표 fieldLines'],
  inductionLoop: [
    '이동·회전하는 금속 고리',
    MoveRight,
    '자기장 금속 고리 유도 전류 플럭스 부채꼴 속도 전자기 inductionLoop',
  ],
  examCard: ['설명 카드', MessageSquareText, '번호 지시선 답란 빈칸 설명 상자 지도 자료 주석 텍스트 examCard'],
  symbolLegend: ['기호와 범례', ListTree, '점 십자 화살표 방향 표시 그래프 설명 symbolLegend'],
  reactionPath: ['반응 경로와 엔탈피', ChartNoAxesCombined, '화학 흡열 발열 촉매 반응의 진행 반응물 생성물 그래프 활성화 에너지 reactionPath signalPlot'],
  waterDensity: ['물과 얼음의 밀도', ChartNoAxesCombined, '화학 온도 물 밀도 곡선 부피 그래프 생략선 생략 기호 물결선 끊어진 축 waterDensity signalPlot'],
  vaporPressure: ['증기 압력 곡선', ChartNoAxesCombined, '화학 온도 끓는점 끓는 점 압력 비교 그래프 교점 읽기 vaporPressure signalPlot'],
  elevationProfile: ['고도·수심 단면도', ChartNoAxesCombined, '해저 지형 종단 횡단 지리 실측 거리 해발 지표 해구 고도 수심 측선 산맥 육지 기복 elevationProfile signalPlot'],
  phaseBoundary: ['상평형도', ChartNoAxesCombined, '화학 상태 변화 물 삼중점 고체 액체 기체 온도 압력 융해선 증기 압력 곡선 승화선 그래프 phaseBoundary signalPlot'],
  rainPlot: ['월별 누적 강수량과 기온', ChartNoAxesCombined, '누적 강수량 누적 강우량 월평균 기온 1월 12월 기후 그래프 산점도 지점 확대도 rainPlot signalPlot'],
  deviationPlot: ['편차와 비율 산점도', ChartScatter, '강수 집중률 강수량 최한월 평균 기온 편차 기후 지점 퍼센트 가로축 교차 위치 생략 기호 deviation scatter'],
  quadrantPlot: ['사분면 산점도', ChartScatter, '음수 양수 차이 기온차 강수량 편차 중앙 원점 점 좌표평면 사분면 기후 그래프 quadrant scatter'],
  stepPlot: ['계단형 그래프', ChartLine, '단계 계단형 상태 변화 구간 불연속 높이 힘 전류 steps'],
  signalPlot: [
    '파형과 구간별 그래프',
    ChartSpline,
    '그래프 주기 진폭 함수 꺾은선 시간 직선 파동 진동 곡선 신호 signalPlot',
  ],
  railCircuit: ['도체 막대와 레일', TrainTrack, '전자기 유도 회전 금속 막대 도선 저항 railCircuit'],
  pendulum: ['진자와 원호 운동', Timer, '진자 추 실 금속구 원운동 높이 거리 진동 pendulum'],
  suspensionLab: ['노면 응답 실험실', CarFront, '실험실 자동차실험 차량 서스펜션 스프링 현가장치 용수철 감쇠 진동 속도 노면응답 과속방지턱 시뮬레이션 재생 시간응답 주파수 비교 casper suspensionLab lab'],
  examCar: ['자동차 옆모습', Car, '자동차 차량 승용차 바퀴 측면 평가원 선화 삽화 윤곽선 car'],
  nerveDiagram: [
    '신경 섬유와 거리 눈금',
    BrainCircuit,
    '생명과학 뉴런 신경 세포체 막전위 축삭 흥분 이동 거리 눈금 nerveDiagram',
  ],
  chromosomeSet: ['염색체와 핵형', Dna, '유전자 띠 동원체 세포 분열 생명과학 chromosomeSet'],
  readingStrip: ['판독 위치와 검사띠', Barcode, '줄무늬 판독선 행렬 검사판 위치 기호 읽기 intervalStrip'],
  eventTimeline: ['사건 연표', MoveRight, '시간축 사건 순서 기간 구간 지구과학 지질 시대 timeline intervalStrip'],
  intervalStrip: [
    '구간 띠와 괄호',
    BetweenHorizontalEnd,
    '평행 가닥 유전자 기간 선분 범위 구간 표시 시간 intervalStrip',
  ],
  locusTrack: ['유전자 위치', Columns3, '프로모터 유전자 조절 부위 locusTrack'],
  sarcomere: ['근육 원섬유', AlignHorizontalSpaceBetween, '근육 필라멘트 원섬유 마디 sarcomere'],
  cladogram: ['계통수', GitFork, '분지 분류 생명과학 cladogram'],
  divisionTree: ['세포 분열도', GitFork, '자손 분열 가지 분기 세포 flowDiagram'],
  decisionFlow: ['판단 순서도', GitFork, '윤리 사상가 입장 분기 질문 판단 예 아니요 마름모 문서 결론 decisionFlow flowDiagram'],
  critiqueFlow: ['상호 비판 관계도', GitFork, '갑 을 병 두 방향 왕복 화살표 쌍 윤리 사상가 대립 주장 논쟁 critiqueFlow flowDiagram'],
  critiqueKey: ['비판 관계 범례', ListTree, '상호 비판 내용 방향 문자 범위 A B A∼F 설명 critiqueKey symbolLegend'],
  decisionKey: ['판단 범례', ListTree, '윤리 순서도 범례 설명 조건 예 아니요 결론 사상가의 입장 decisionKey symbolLegend'],
  flowCycle: ['순환 경로', RefreshCw, '원형 반응 순환 과정 고리 cycle flowDiagram'],
  flowDiagram: ['순서도와 분기', Workflow, '화살표 연결망 분류 판별 예 아니요 마름모 순환 전환 flowDiagram'],
  crystalCell: [
    '결정 단위 세포',
    Box,
    '결정 격자 단면 투영 입방 구조 체심 면심 염화 나트륨 금속 분자 crystalCell',
  ],
  latticeNetwork: [
    '입자 결합망',
    Waypoints,
    '탄소 다이아몬드 흑연 구슬 막대 사면체 단위 층상 공유 결정 latticeNetwork',
  ],
  tetrahedralNet: ['규산염 사면체', Triangle, '공유 산소 규소 단사슬 복사슬 판상 고리 실리카 구조 tetrahedralNet'],
  radialDiagram: [
    '원형 구간과 층',
    ChartPie,
    '도넛 원그래프 원형 차트 비율 통계 세포 주기 항성 중심핵 복사 대류층 radialDiagram',
  ],
  pointCloud: ['점 분포와 전자 구름', ScatterChart, '오비탈 전자 밀도 좌표축 분포 점 성단 은하 pointCloud'],
  orbitalBoxes: ['오비탈과 스핀', ArrowUpDown, '화학 배치 전자 화살표 파울리 훈트 orbitalBoxes'],
  waterMolecule: ['물 분자', Atom, '화학 산소 수소 H₂O H2O 입자 모형 waterMolecule particleScene'],
  waterNetwork: ['물 분자 배열 비교', Atom, '화학 물 분자 배열 얼음 결정 액체 수소 결합 점선 원형 관찰창 waterNetwork particleScene'],
  particleScene: ['입자 모형과 경로', Atom, '원자 전자 빛 입자 전하 충돌 분포 구역 반응 particleScene'],
  periodChart: [
    '기간표와 지질 시대',
    ChartGantt,
    '시간축 연대표 구간 지층 지질 계통 퇴적 결층 기간 비교 chronostratigraphy periodChart',
  ],
  naturalSymbols: [
    '식생과 지형 기호',
    Trees,
    '산맥 나무 숲 침엽수 관목 숲의 천이 자갈 퇴적물 광물 결정 산봉우리 scenery naturalSymbols',
  ],
  calorimeter: ['열량계', Beaker, '화학 단열컵 온도계 수용액 젓개 열량 측정 실험 반응열 중화열 calorimeter glassware'],
  glassware: [
    '유리 용기와 퇴적층',
    Beaker,
    '비커 원통 접시 시험관 플라스크 퇴적층 공극 높이 차 수면 유체 실험 첨가물 glassware',
  ],
  windField: ['바람과 해류 관측', Wind, '풍향 풍속 일기도 운량 바람깃 화살표 해류장 벡터장 windField'],
  drawingGuide: ['화살표·치수와 각도', Ruler, '작도 보조선 화살촉 길이 표기 치수 각도 수식 벡터 drawingGuide'],
  columnChart: [
    '비교·누적 막대그래프',
    ChartColumnIncreasing,
    '묶은 막대 비교 막대그래프 누적 가로 세로 범례 높이 축 생략 데이터 비교 값 columnChart',
  ],
  numberLine: [
    '수직선과 구간',
    Ruler,
    '숫자선 눈금자 구간 표시 범위 열린 점 닫힌 점 로그 파장 진동수 전자기파 numberLine',
  ],
  trajectory: [
    '포물선과 운동 경로',
    Spline,
    '운동 궤적 등가속도 시각 공 물체 속도 화살표 최고점 낙하 궤도 좌표 trajectory',
  ],
  strata: ['지층 단면과 주상도', Layers3, '지질 경계 퇴적암 부정합 화강암 암편 지구과학 암석 층서 strata'],
  comboChart: ['복합 그래프', ChartNoAxesCombined, '이중축 혼합 차트 선 막대 점 두 축 복합 그래프 comboChart'],
  shareChart: ['구성비 막대', ChartColumn, '가로 세로 누적 막대 100% 비중 백분율 합계 비율 변화 산업 구성비 띠그래프 shareChart columnChart'],
  annualChart: ['연도별 추이', ChartLine, '시계열 연도 간격 시간 변화 선그래프 가구 수 인구 지수 꺾은선 annualChart'],
  groupedChart: ['묶음 누적 막대', ChartColumn, '지역별 남녀 성별 묶음 구분선 누적막대 비교 그래프 groupedChart'],
  rainPanels: ['시기별 강수량', ChartColumn, '시기별 강수량 비교 그래프 두 막대 나란히 1월 7월 비교 rainPanels'],
  siteClimates: ['지점별 기후 비교', ChartNoAxesCombined, '네 지점 기후 비교 그래프 지역별 기후표 강수량 기온 네 칸 siteClimates'],
  monthlyChart: ['월별 기온 비교', ChartLine, '기후 월평균 기온 선에 이름표 지시선 꺾은선 월별 기온 비교 monthlyChart'],
  climateDelta: ['기온·강수량 차이', ChartNoAxesCombined, '기후 지점별 차이 기온과 강수량 차이 이중축 양수 음수 0 기준선 막대에 점 정렬 climateDelta'],
  climateChart: ['기후 그래프', ChartNoAxesCombined, '기온 강수량 월별 기후 그래프 이중축 기온과 강수량 climateChart'],
  compositionChart: ['누적 막대와 점', ChartNoAxesCombined, '구성비 연령층별 인구 비율 구성 비중 누적 막대와 점 아파트 비율 백분율 compositionChart'],
  demographicChart: ['인구와 성비', ChartNoAxesCombined, '연령별 연령대 인구와 성비 인구 구조 고령화 demographicChart'],
  examSpinner: ['문구 회전판', Disc3, '돌림판 룰렛 원판 화살표 문장 조건 지시 소득 소비 지출 경제 사회 확률 가중치 비율 examSpinner'],
  examPresenter: ['인물 삽화', UserRound, '발표자 선생님 학생 교사 인물 사람 교실 강의 설명 수업 뒷모습 발표 칠판 examPresenter'],
  examPaper: ['자료지', NotebookPen, '보기 자료지 노트 수첩 철사 링 제본 종이 클립 말린 모서리 게시판 칠판 전자칠판 롤스크린 화이트보드 프로젝터 examPaper'],
  bubbleChart: ['거품 그래프', Bubbles, '버블 차트 비례 원 크기 면적 좌표 산점도 강수량 GDP 비교 bubble bubbleChart'],
  readingPassage: ['설명문', Pilcrow, '지문 문단 글상자 제시문 첫 줄 들여쓰기 읽기 자료 밑줄 답란 발췌문 readingPassage'],
  newsClip: ['신문 스크랩', Newspaper, '신문 기사 뉴스 기사문 보도 자료 신문지 제호 날짜 제목 답란 빈칸 절취선 newsClip'],
  examDialogue: ['대화문', MessagesSquare, '대화 글상자 토론 발언 갑 을 병 교사 학생 말풍선 보기 지문 수험 자료 지도 감싸기 examDialogue'],
  radarChart: ['방사형 그래프', Radar, '레이더 그래프 삼각형 그래프 마름모 다각형 거미줄 기온 강수량 구성 지표 비교 radar radarChart'],
  flatProfile: ['빈 지형 단면', Spline, '직접 그리기 해발 고도 지형 단면도 경사면 산지 지구과학 한국지리 flatProfile'],
  directRoute: ['빈 이동 경로', Route, '경유지 추가 출발지 목적지 도착 화살표 직행 구간 거리 routeStrip'],
  routeStrip: ['경유지와 구간 거리', Route, '경로 띠 노선도 배차 운행 교통 지리 이동 거리 시간 출발 도착 경유 waypoint routeStrip'],
  sectionLegend: ['측선 범례', Route, '지도 지형 단면도 시점 또는 종점 시작점 끝점 선분 거리 구간 범례 화살표 없음 sectionLegend routeStrip'],
  routeHub: ['공통 도착지 경로', Route, '교통 도로 여러 출발지 하나 목적지 도착지 공통 여러 경로 비교 합류 분기 거리 경유지 나들목 한국지리 routeStrip'],
  compareRoutes: ['이동 경로 비교', Route, '구간별 거리 도로 교통 나들목 휴게소 고속 국도 경유지 여러 경로 비교 한국지리 routeStrip'],
  terrainProfile: ['산을 넘는 바람', Mountain, '지형 단면도 산악 지구과학 대기 연직 단면 높이 기온 공기 이동 단열 변화 푄 현상 풍상 풍하 지점 terrainProfile'],
  profileLevels: ['고도선과 공기 이동', Wind, '높이 h 산 골짜기 대기 바람 기온 지형 단면도 공기 덩어리 푄 현상 profileLevels'],
  seismicStations: ['관측소 배치', MapPinned, '지진 지구과학 관측소 위치 설명 상자 지도 빈 관측도 P파 S파 seismicStations'],
  seismicMap: ['세 관측소와 진앙', Radar, '지진 진원 거리 원 진원 깊이 진앙 위치 추정 공통현 세 원 관측 지구과학 seismicMap'],
  seismicPair: ['두 거리 원과 공통현', CircleDashed, '지진 두 관측소 진원 거리 원의 교점 수선의 발 지구과학 seismicPair'],
  seismicCandidates: ['진앙 후보 두 곳', Waypoints, '지진 진원 위치 후보 대칭 관측소 축척 방위 지구과학 seismicCandidates'],
  seismicSection: ['진원 단면', Triangle, '지진 지구과학 진원 깊이 각도 입사각 지표면 단면도 관측소 지진파 P파 S파 seismicSection'],
  gridMap: ['격자 지도 비교', Grid3X3, '지리 정보 시스템 GIS 한국지리 지도 중첩 토지 이용 등고선 경사도 입지 분석 후보지 분포도 기준점 gridMap'],
  emptyGridMap: ['빈 격자 지도', Grid2x2, '빈 지도 칸 구역 사선 음영 분포도 관측점 토지 이용 한국지리 GIS emptyGridMap gridMap'],
  isolineMap: ['등치선 지도', Waves, '등온선 등고선 표면 수온 지점 중력 이상 관측값 관측점 지구과학 지리 isolineMap'],
  terrainMap: ['등고선과 함몰지', Mountain, '지형도 지도 지구과학 한국지리 등고선 고도 산봉우리 능선 골짜기 축척 방위 지점 등치선 terrainMap isolineMap'],
  pressureMap: ['저기압 등압선', Wind, '지도 일기도 기압 분포 저기압 hPa 지점 등치선 pressureMap isolineMap'],
  studyAreas: ['비교 구역과 지시선', CircleDashed, '강조 점선 타원 구역 지시선 표시 범위 한국지리 지도 투명 비교 지역 등고선 studyAreas'],
  emptyField: ['빈 등치선 지도', Spline, '지형도 지구과학 등온선 등압선 등고선 지점 직접 그리기 격자 관측값 emptyField isolineMap'],
  sedimentBlock: ['퇴적 구조 블록', Layers3, '지구과학 지층 평면 단면 입체 기둥 점이 층리 사층리 건열 연흔 이암 자갈 모래 sedimentBlock'],
  dishPair: ['건열 시료 위·옆 비교', ScanEye, '한 시료를 위와 옆에서 관찰 건열 샬레 실험 점토 퇴적 dishPair sedimentSurface'],
  crackSample: ['건열 지표', ScanEye, '건조 균열 명암 흑백 사진 모식도 퇴적 구조 crackSample sedimentSurface'],
  rippleSample: ['연흔 지표', ScanEye, '물결 방향 명암 흑백 사진 모식도 퇴적 구조 rippleSample sedimentSurface'],
  sedimentSurface: ['퇴적 지표 관찰', ScanEye, '연흔 건열 원형 용기 수조 점토 물결 지표 관찰 사진 명암 지질 건조 퇴적물 sedimentSurface'],
  inclineTrack: [
    '빗면과 도르래',
    Mountain,
    '빗면 경사면 궤도 곡선 수평면 운동 마찰 구간 물체 작용 힘 낙하 실 장력 속도 도르래 inclineTrack',
  ],
  fieldDiagram: [
    '전기장과 자기장',
    Magnet,
    '물리 힘 비교 격자 전하 점전하 관측점 전류 도선 전자기장 벡터 fieldDiagram',
  ],
  orbitSystem: ['천체와 공전 궤도', Orbit, '천문 지구과학 물리학 케플러 타원 행성 공통 질량 중심 orbitSystem'],
  beakers: ['비커와 용액', Beaker, '수용액 물 부피 농도 비교 액면 화학 vesselSystem'],
  vesselSystem: ['용기와 피스톤', Cylinder, '화학 기체 실린더 고정 용기 상태 부피 꼭지 압력 물리 vesselSystem'],
  pedigree: ['가계도', GitFork, '생명과학 유전 세대 형질 가족 pedigree'],
  circuit: ['회로도', CircuitBoard, '도선 그리기 전기 물리 저항 전지 축전기 다이오드 circuit wire'],
  electronShell: ['전자 껍질', Atom, '원자핵 이온 전자 배치 공유 결합 화학 electronShell'],
}
export const assetMime = 'application/x-figure-object'
export const pieceMime = 'application/x-figure-part-'
export function draggedPiece(data: DataTransfer) {
  const type = data.types.find((s) => s.startsWith(pieceMime))
  if (type) return [...devicePieces, ...glassPieces].find((k) => k.toLowerCase() === type.slice(pieceMime.length))
}
export function assetKind(raw: string): Kind | undefined {
  return Object.hasOwn(items, raw) ? (raw as Kind) : undefined
}
const resumeGroup = '실험 이어서 하기'
function useAssetMatches(query: string, group: string) {
  const { pending } = useLab()
  const resumed = new Map<Kind, string>(pending)
  let results = assetMatches(query, group, sections, items)
  if (pending.size && !group && !query.trim()) {
    // Show each asset once, keeping keyboard and pointer ordering identical.
    results = results
      .map((row) => ({ ...row, kinds: row.kinds.filter((k) => !resumed.has(k)) }))
      .filter((row) => row.kinds.length)
    results.unshift({ title: resumeGroup, kinds: Array.from(pending.keys()), score: 10 })
  }
  const portraits = portraitMatches(query, group)
  // A subject-specific word such as 선비 can occur inside 광선 비교.
  // Keep exact tool names ahead of people and weak substring hits behind.
  const peopleFirst = portraits.length > 0 && (!results.length || results[0].score < 8)
  return { results, portraits, peopleFirst, resumed }
}
function Preview({ kind }: { kind: Kind }) {
  const [, Icon] = items[kind]
  return (
    <div className="asset-preview" aria-hidden="true">
      {hasPreview(kind) ? <img draggable={false} loading="lazy" alt="" src={previewPath(kind)} /> : <Icon />}
    </div>
  )
}
function Groups({ value, change }: { value: string; change: (s: string) => void }) {
  return (
    <div className="asset-groups" role="group" aria-label="에셋 분류">
      {['', elementGroup, portraitGroup, ...sections.map((s) => s[0])].map((group) => (
        <button key={group} aria-pressed={group === value} onClick={() => change(group)}>
          {group || '전체'}
        </button>
      ))}
    </div>
  )
}
export function Assets({
  insert,
  place,
  create,
  memory,
}: {
  insert: Insert
  place: PlaceSaved
  create?: () => void
  memory: AssetMemory
}) {
  const [query, set] = useState(memory.query ?? '')
  const [group, filter] = useState(memory.group ?? '')
  const [closed, fold] = useState<Set<string>>(memory.closed ?? new Set())
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (query !== memory.query || group !== memory.group) memory.top = 0
    Object.assign(memory, { query, group, closed })
    if (list.current) list.current.scrollTop = memory.top ?? 0
  }, [query, group, closed, memory])
  const { results, portraits, peopleFirst, resumed } = useAssetMatches(query, group)
  const mine = useElements(query, group)
  const shelf = <PortraitAssets key={query + group} poses={portraits} insert={insert} assetMime={assetMime} />
  return (
    <>
      <div className="asset-search search">
        <Search />
        <SearchField
          name="에셋 검색"
          placeholder="에셋 검색"
          value={query}
          onValueChange={(text) => {
            set(text)
            filter('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              if (mine.results.length) place(mine.results[0])
              else if (peopleFirst) insert('examPresenter', undefined, false, portraits[0])
              else if (results.length) insert(results[0].kinds[0], undefined, e.altKey)
            }
            if (e.key === 'Escape') set('')
          }}
        />
      </div>
      <div className="asset-category">
        <label>
          분류
          <SearchSelect
            aria-label="에셋 분류"
            value={group}
            onValueChange={(next) => {
              filter(next)
              set('')
            }}
          >
            <option value="">전체</option>
            <option value={elementGroup}>{elementGroup}</option>
            <option value={portraitGroup}>{portraitGroup}</option>
            {sections.map(([title]) => (
              <option key={title}>{title}</option>
            ))}
          </SearchSelect>
        </label>
        <p>
          {group.startsWith('통합과학') ? '클릭하면 실험실이 열립니다. 드래그하면 기본 조건으로 넣습니다.'
            : results.some((r) => r.kinds.some(isPiece)) && (group || query)
            ? '선택한 장치나 용기에 추가합니다. Alt를 누르면 새 레이어가 됩니다.'
            : '클릭해서 추가하거나 캔버스로 드래그하세요.'}
        </p>
      </div>
      <div
        key={group + query}
        ref={list}
        className="asset-list scroll"
        onScroll={(e) => {
          memory.top = e.currentTarget.scrollTop
        }}
      >
        {(mine.results.length > 0 || (group === elementGroup && !query)) && (
          <ElementShelf
            entries={mine.results}
            place={place}
            create={create}
            error={mine.error}
            empty={!mine.list.length}
          />
        )}
        {peopleFirst && shelf}
        {results.map(({ title, kinds }) => {
          const expanded = !!query || !closed.has(title)
          return (
            <section key={title} data-lab-drafts={title === resumeGroup || undefined}>
              <button
                className="asset-title"
                aria-expanded={expanded}
                onClick={() => {
                  const next = new Set(closed)
                  if (expanded) next.add(title)
                  else next.delete(title)
                  fold(next)
                }}
              >
                <ChevronRight />
                {title}
                <small>{kinds.length}</small>
              </button>
              {expanded && (
                <div>
                  {kinds.map((k) => {
                    const [name] = items[k]
                    const detail = resumed.get(k)
                    return (
                      <button
                        key={k}
                        data-asset={k}
                        data-resume={detail ? true : undefined}
                        data-ui-hint="" aria-description={detail ? name+' 이어서 하기 · '+detail+' · 이 파일 탭에 임시 보관 중'
                          : experimentFor(k) ? name+' 실험실 열기' : k.startsWith('math.') ? name+' · '+k.slice(5) : name}
                        draggable={k !== 'image'}
                        onClick={(e) => insert(k, undefined, e.altKey)}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'copy'
                          e.dataTransfer.setData(assetMime, k)
                          if (isPiece(k)) e.dataTransfer.setData(pieceMime + k.toLowerCase(), k)
                        }}
                      >
                        <Preview kind={k} />
                        <span>{name}</span>
                        {title === resumeGroup && <small aria-hidden="true">{detail}</small>}
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}
        {!peopleFirst && shelf}
        {!portraits.length && !results.length && !mine.results.length && (query || group !== elementGroup) && (
          <p>일치하는 에셋이 없습니다.</p>
        )}
      </div>
    </>
  )
}
export function QuickInsert({
  math,
  assistant,
  draw,
  more,
  reference,
  above,
}: {
  above: boolean
  math: () => void
  assistant: () => void
  draw: () => void
  more: () => void
  reference: () => void
}) {
  return (
    <div className="quick-insert" data-above={above || undefined}>
      <button className="ai-quick" onClick={assistant}>
        <Sparkles />
        AI로 그리기
      </button>
      <button onClick={draw}>
        <PenTool />
        펜으로 그리기<kbd>P</kbd>
      </button>
      <button onClick={math}>
        <DraftingCompass />
        수학 작도
      </button>
      <button onClick={more}>
        <Shapes />
        에셋 삽입<kbd>I</kbd>
      </button>
      <button onClick={reference}>
        <Images />
        기출 보며 그리기
      </button>
    </div>
  )
}

export function InsertDialog({ insert, place, close }: { insert: Insert; place: PlaceSaved; close: () => void }) {
  const [query, setQuery] = useState('')
  const [group, filter] = useState('')
  const { results, portraits, peopleFirst, resumed } = useAssetMatches(query, group)
  const [active, pick] = useState(0)
  const mine = useElements(query, group)
  const tools = results.flatMap((s) => s.kinds)
  const people = portraits.map(pose => ({ pose }))
  const choices = [...mine.results, ...(peopleFirst ? [...people, ...tools] : [...tools, ...people])]
  const current = choices[active]
  const shelf = <PortraitAssets poses={portraits} insert={insert} active={typeof current === 'object' && 'pose' in current ? current.pose : undefined} />
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    list.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' })
  }, [active, query, group])
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="insert-dialog">
        <DialogTitle>
          <Shapes />
          오브젝트 추가
        </DialogTitle>
        <DialogDescription className="sr-only">현재 아트보드에 추가할 오브젝트를 선택하세요.</DialogDescription>
        <div className="search">
          <Search />
          <Input
            autoFocus
            placeholder="오브젝트 검색"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              pick(0)
              filter('')
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !choices.length) return
              if (e.key === 'Enter') {
                const item = choices[active]
                if (typeof item === 'string') insert(item, undefined, e.altKey)
                else if (item && 'pose' in item) insert('examPresenter', undefined, false, item.pose)
                else if (item) place(item)
              }
              if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
                e.preventDefault()
                pick((active + (e.key === 'ArrowUp' ? -1 : 1) + choices.length) % choices.length)
              }
            }}
          />
        </div>
        <Groups
          value={group}
          change={(s) => {
            filter(s)
            pick(0)
            setQuery('')
          }}
        />
        <div key={group} ref={list} className="insert-list scroll">
          {!!mine.results.length && (
            <section>
              <h3>{elementGroup}</h3>
              <div>
                {mine.results.map((entry, i) => (
                  <button
                    key={entry.id}
                    data-ui-hint="" aria-description={entry.title}
                    aria-current={i === active}
                    data-asset={'saved-' + entry.id}
                    onClick={() => place(entry)}
                  >
                    <span className="asset-preview">
                      <ElementPreview blob={entry.preview} />
                    </span>
                    <span>{entry.title}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {peopleFirst && shelf}
          {results.map(({ title, kinds }) => (
            <section key={title} data-lab-drafts={title === resumeGroup || undefined}>
              <h3>{title}</h3>
              <div>
                {kinds.map((kind) => {
                  const [label] = items[kind]
                  const detail = resumed.get(kind)
                  return (
                    <button
                      key={kind}
                      data-resume={detail ? true : undefined}
                      data-ui-hint="" aria-description={detail ? label+' 이어서 하기 · '+detail+' · 이 파일 탭에 임시 보관 중'
                        : kind.startsWith('math.') ? label+' · '+kind.slice(5) : label}
                      data-asset={kind}
                      aria-current={choices[active] === kind}
                      onClick={(e) => insert(kind, undefined, e.altKey)}
                    >
                      <Preview kind={kind} />
                      <span>{label}</span>
                      {title === resumeGroup && <small aria-hidden="true">{detail}</small>}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
          {!peopleFirst && shelf}
          {!choices.length && (
            <p>
              {group === elementGroup
                ? '레이어를 선택한 뒤 우클릭해 내 요소에 저장하세요.'
                : '일치하는 오브젝트가 없습니다.'}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
