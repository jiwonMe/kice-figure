import { locale, t as tr } from '../../src/i18n/index'
import { keyOf, type SourceField } from '../properties/property-store'
import type { LayerBox } from '../../src/workspace/layer-geometry'

/** Names here are the labels shown by the actual inspector, in authoring order.
 * Only properties mounted by that object's panel are offered. */
const priority: Record<string, string> = {
  sectionSolid: '단면 위치 %|시작 x|끝 x|단면 모양|입체 농도 %|높이 배율|밑면 기울기|깊이 각도',
  probabilityKit: '선택 크기|회전|선택 글자|반지름|전체 개수|한 줄에|가로 간격|공 크기|주사위 크기',
  mathDiagram: '너비|높이|X|Y',
  worldMap: '중심 경도|배율 (px/°)|세로 배율|위선 간격 (°)|경선 간격 (°)|글자 크기',
  koreaMap: '선 굵기|선 두께|글자 크기|너비',
  table: '처음 z|z 간격|소수 자릿수|행 높이|가로 여백|글자 크기|셀 안쪽|셀 높이|선 굵기',
  rect: '너비|높이|모서리 반경|불투명도',
  symbol: '지름|크기|선 굵기|불투명도',
  rule: '선 굵기|두께|불투명도',
  text: '글자 크기|회전|줄 높이',
  verticalText: '글자 크기|글자 간격|단어 사이 여백',
  examCard: '카드 너비|글자 크기|줄 간격',
  examSpinner: '반지름|원판 각도|화살표 방향|칸 비율',
  examPresenter: '인물 높이|명암 %|선 색상',
  examPaper: '종이 너비|종이 높이|겹친 장수|둥글기',
  newsClip: '지면 너비|제목 크기|글자 크기|줄 간격|답란 너비',
  examDialogue: '글자 크기|줄 간격|발언 간격|답란 너비',
  fraction: '분모 크기|선 굵기|분자 간격',
  bitmapPlate: '그림 불투명도|기본 글자 크기|기본 선 굵기',
  drawingGuide: '화살촉 길이|글자 크기|선 굵기',
  columnChart: '막대 너비|막대 간격|묶음 간격|막대 사이|최댓값',
  comboChart: '막대 너비|막대 사이|눈금 간격|기본 크기',
  radarChart: '반지름|회전 (°)|가로 비율',
  radialDiagram: '바깥 반지름|회전|전체 중심각',
  bubbleChart: '반지름|기준 반지름|가로 값|세로 값|최댓값',
  numberLine: '시작|끝|축과 거리',
  signalPlot: '계열 선 굵기|한 단위 길이|글자 크기',
  flowDiagram: '너비|높이|모서리 반지름|선 굵기',
  symbolLegend: '견본 높이|설명 크기|좌우 여백',
  setDiagram: '글자 크기|테두리|빗금 간격',
  inclineTrack: '높이|회전각 (°)|경로 선 굵기',
  trajectory: '각도 °|반지름|기본 굵기',
  pendulum: '실 길이|추 반지름|선 굵기',
  motionTrack: '바닥에서 높이|너비|바닥 두께',
  suspensionLab: '감쇠비|스프링 강성 (kN/m)|차체 질량 (kg)|차속 (km/h)|실험 시각 (s)',
  railCircuit: '길이|중심각|단차 위치',
  fringePattern: '무늬 간격|무늬 너비|주기 수',
  opticalBench: '슬릿 간격|틈의 폭|스크린과 간격',
  wavefronts: '파면 간격|위치 각도 °|파면 위 거리',
  rayDiagram: '회전 °|크기|선 굵기',
  vesselSystem: '꼭지 위치|관 굵기|액면 선 굵기',
  glassware: '지름|높이|수위 비율|관 지름',
  fieldDiagram: '반지름|세로 반지름|기울기 (°)',
  fieldLines: '축 회전|축 방향 길이|수직 방향 길이',
  lipidMembrane: '막 두께|막 너비|한 층의 분자 수',
  haworth: '고리 반지름|글자 크기|선 굵기',
  molecule: '원자 간격|전자 반지름|선 굵기',
  electronShell: '첫 껍질 반지름|껍질 간격|전자 반지름',
  orbitalBoxes: '칸 너비|칸 높이|묶음 간격',
  pointCloud: '점 개수|퍼짐|난수 시드',
  particleScene: '기본 반지름|궤도 반지름|전자 반지름',
  crystalCell: '반지름|바깥 원자 반지름|선 굵기',
  latticeNetwork: '배율|회전|층 수',
  chromosomeSet: '회전|위팔 길이|아래팔 길이',
  cladogram: '가로 길이|분기 높이|뿌리 길이',
  locusTrack: '가로 길이|행 높이|행 간격',
  sarcomere: '마디 길이|마디 높이|가는 필라멘트 줄 수',
  nerveDiagram: '단위 길이|섬유 굵기|기호 크기 배율',
  pedigree: '행 간격|분기 위치|분할 수',
  sedimentBlock: '앞면 너비|뒤쪽 모서리 높이|테두리 굵기',
  routeStrip: '출발지에서 %|이 지점 반지름|경로 세로 이동|경로 너비|경로 간격|화살표 두께|화살촉 길이|화살촉 폭|양 끝 반지름|경유지 반지름|기본 글자 크기|윤곽 굵기',
  terrainProfile: '가로 위치 %|고도|단면 높이|오른쪽 폭 %|오른쪽 높이 %|왼쪽 폭 %|왼쪽 높이 %|지표 간격|화살촉 길이|점 반지름|능선 굵기|기본 글자 크기',
  seismicMap: '진원 거리 (km)|후보 거리 (km)|진원 깊이 (km)|진앙 X|진앙 Y|교점 X|교점 Y|방향 (°)|관측소 X|관측소 Y|막대 거리 (km)|1 km당 길이|점 반지름|기본 선 굵기|기본 글자 크기',
  seismicSection: '진원 거리 (km)|각도 (°)|진원 깊이 (km)|진앙 X|관측소 X|각도 호 크기|호 높이|진원 크기|관측소 크기|1 km당 길이|기본 선 굵기|기본 글자 크기',
  gridMap: '칸 값|선택 칸 채우기|열 위치|행 위치|점 반지름|숫자 위치 %|등고선 굵기|도로 너비|축척 간격|칸 너비|칸 높이|지도 간격|행 수|열 수|글자 크기',
  isolineMap: '표시 위치 %|수치 크기|선 굵기|선 위 위치 %|점 반지름|방위각 (°)|방위표 높이|막대 길이|수치 간격|기본 선 굵기|기본 수치 크기',
  sedimentSurface: '가로 크기|세로 크기|퇴적물 높이',
  tetrahedralNet: '사면체 크기|회전|산소 반지름',
  windField: '기준 세기|깃대 길이|운량 원 반지름',
  periodChart: '행 두께|시간축 길이|제목 칸 크기',
  oceanWave: '진폭|마루 위치|마루 쏠림',
  orbitSystem: '위치각 (°)|반지름|자전축 기울기 (°)',
  naturalSymbols: '폭|높이|회전각|반복 개수',
}
const shortSource: Record<string, string> = {
  '차속 (km/h)': '차속',
  '높이 (mm)': '높이',
  '스프링 강성 (kN/m)': '강성',
  '차체 질량 (kg)': '질량',
  '실험 시각 (s)': '시각',
  '전체 개수': '개수',
  '한 줄에': '열',
  '행 수': '행',
  '가로 간격': '열 간격',
  '세로 간격': '행 간격',
  '선택 크기': '크기',
  '선택 글자': '글자',
  '가로 이동': 'ΔX',
  '세로 이동': 'ΔY',
  너비: 'W',
  높이: 'H',
  '막대 너비': '막대 폭',
  '배율 (px/°)': '배율',
  '가로 크기': 'W',
  '세로 크기': 'H',
  '글자 크기': '글자',
  '기본 크기': '글자',
  '그림 불투명도': '불투명도',
  '모서리 반경': '모서리',
  '모서리 반지름': '모서리',
  '회전 (°)': '회전',
  '회전각 (°)': '회전',
  '세로 배율': 'Y 배율',
  '겹친 장수': '장수',
  '기본 선 굵기': '선 굵기',
}
// Both sides are translated so that they match the inspector's labels.
const short = new Map(Object.entries(shortSource).map(([name, chip]) => [tr(name), tr(chip)]))
export function shortTitle(name: string) {
  const t =
    short.get(name) ??
    name
      .replace(/^(?:기본|변수|Default|Variable) (.)/, (_, first: string) => first.toUpperCase())
      .replace(/\s*\(°\)|\s*°$/, '')
      .replace(/ (?:교점|intersection) ([XY])$/i, ' $1')
  // Latin letters are about half as wide as Hangul.
  const max = locale() === 'ko' ? 6 : 10
  return t.length > max ? t.slice(0, max - 1) + '…' : t
}
export function primaryFields(all: SourceField[], type: string, inside: boolean, pins: string[]) {
  const order = (priority[type] ?? '').split('|').map((name) => tr(name))
  const used = new Set<string>()
  const rank = (q: SourceField) => {
    const i = pins.indexOf(keyOf(q))
    if (i >= 0) return i - 100
    if (type === 'mathDiagram' && q.group === tr('작도 선택') && q.kind === 'number') return -40
    if (type === 'mathDiagram' && q.name.startsWith(tr('변수 {0}', ''))) return -20
    if (q.kind !== 'number') return 100
    const n = order.indexOf(q.name)
    if (n >= 0) return n
    if (/^(위치 |기준 |원점 |Position |Reference |Origin )?[XY]$/.test(q.name)) return 60
    if ([tr('가로 이동'), tr('세로 이동')].includes(q.name)) return 60
    if (/굵기|간격|길이|지름|각도|너비|크기|높이|개수|회전|두께|폭|thickness|spacing|gap|length|diameter|angle|width|size|height|count|rotat/i.test(q.name))
      return 20
    return 30
  }
  const list = all.filter((q) => q.kind === 'number' || pins.includes(keyOf(q)))
  const first = inside && type !== 'probabilityKit' ? list[0]?.group : ''
  const by = (q: SourceField) => rank(q) + (first && q.group === first ? -48 : 0)
  return list
    .sort((a, b) => by(a) - by(b))
    .filter((f) => {
      const key = f.name
      if (used.has(key)) return false
      used.add(key)
      return true
    })
}

export function placeTools(
  frame: LayerBox,
  zoom: number,
  pan: { x: number; y: number },
  view: { w: number; h: number },
  page: { width: number; height: number },
  length: number,
) {
  const left = pan.x + (view.w - page.width * zoom) / 2 + frame.x * zoom
  const top = pan.y - 14 + (view.h - page.height * zoom) / 2 + frame.y * zoom
  const right = left + frame.w * zoom,
    bottom = top + frame.h * zoom
  const margin = 24,
    bar = 38
  if (right < 0 || bottom < 0 || left > view.w || top > view.h || view.w < 100 || view.h < 100) return
  // Keep the controls outside the selection. Prefer an empty strip above
  // the sheet when there is no room between the frame and the board title.
  const y1 = top - bar - margin,
    y2 = bottom + 45
  const pageTop = top - frame.y * zoom
  const y =
    y1 >= 28
      ? y1 < pageTop + 7 && pageTop - y1 < bar + 31 && pageTop > 115
        ? pageTop - 81
        : y1
      : y2 + bar <= view.h - 100
        ? y2
        : undefined
  const center = Math.max(0, left) / 2 + Math.min(right, view.w) / 2
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
  return {
    x: clamp(center - length / 2, 22, view.w - length - 12),
    y: y ?? Math.max(24, Math.min(view.h - 140, top + 16)),
    compact: y == null,
    below: y === y2,
    selection: { x: left - margin / 2, y: top - margin / 2, w: right - left + margin, h: bottom - top + margin },
  }
}
