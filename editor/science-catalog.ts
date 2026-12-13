export const scienceFormats = {
  columnChart: '비교·누적 막대그래프',
  numberLine: '수직선과 구간',
  trajectory: '포물선과 운동 경로',
  strata: '지층 단면과 주상도',
  inclineTrack: '빗면과 도르래',
  drawingGuide: '화살표·치수와 각도',
  windField: '바람과 해류 관측',
  glassware: '유리 용기와 퇴적층',
  naturalSymbols: '식생과 지형 기호',
  periodChart: '기간표와 지질 시대',
  particleScene: '입자 모형과 경로',
  orbitalBoxes: '오비탈과 스핀',
  pointCloud: '점 분포와 전자 구름',
  setDiagram: '벤 다이어그램',
  radialDiagram: '원형 구간과 층',
  tetrahedralNet: '규산염 사면체',
  latticeNetwork: '입자 결합망',
  crystalCell: '결정 단위 세포',
  flowDiagram: '순서도와 분기',
  cladogram: '계통수',
  sarcomere: '근육 원섬유',
  locusTrack: '유전자 위치',
  intervalStrip: '구간 띠와 괄호',
  chromosomeSet: '염색체와 핵형',
  nerveDiagram: '신경 섬유와 거리 눈금',
  pendulum: '진자와 원호 운동',
  railCircuit: '도체 막대와 레일',
  signalPlot: '파형과 구간별 그래프',
  symbolLegend: '기호와 범례',
  inductionLoop: '이동·회전하는 금속 고리',
  fieldLines: '자기력선과 전기력선',
  manometer: 'U자관과 압력계',
  contourDrawing: '과학 삽화와 윤곽선',
  apparatusScene: '실험대와 측정 장치',
  statePath: '상태 변화 그래프',
  oceanWave: '해파와 수심',
  wavefronts: '파면과 간섭',
  fringePattern: '간섭무늬',
  opticalBench: '렌즈와 광학대',
  rayDiagram: '빛의 굴절과 반사',
  motionTrack: '운동과 충돌',
  molecule: '분자 구조',
  electronShell: '전자 껍질',
  spectrum: '스펙트럼과 파장',
  energyLevels: '에너지 준위와 전이',
  fieldDiagram: '전기장과 자기장',
  orbitSystem: '천체와 공전 궤도',
  pedigree: '가계도',
  vesselSystem: '용기와 피스톤',
} as const
export type ScienceKind = keyof typeof scienceFormats
export function scienceKind(type: unknown): type is ScienceKind {
  return typeof type === 'string' && Object.hasOwn(scienceFormats, type)
}

export type FigureFormat = ScienceKind | 'circuit' | 'geographic'
type Layer = { type: string; locked?: boolean; marks?: Layer[]; series?: unknown }
function category(type: string): FigureFormat | undefined {
  if (type === 'worldMap' || type === 'koreaMap') return 'geographic'
  if (type === 'circuit' || scienceKind(type)) return type
}

// A ground line, background or key can be painted before the actual diagram.
// Keep all formats searchable without making their paint order the primary label.
export function figureFormats(marks: Layer[]) {
  const all = new Set<FigureFormat>()
  let hasSeries = false
  function collect(list: Layer[]) {
    for (const m of list) {
      const f = category(m.type)
      if (f) all.add(f)
      if (m.type === 'signalPlot' && Array.isArray(m.series) && m.series.length) hasSeries = true
      if (m.type === 'group') collect(m.marks ?? [])
    }
  }
  collect(marks)
  const accessory = (f: FigureFormat) =>
    f === 'drawingGuide' || f === 'symbolLegend'
      ? 2
      : f === 'contourDrawing' || (f === 'signalPlot' && !hasSeries)
        ? 1
        : 0
  return [...all].sort((a, b) => accessory(a) - accessory(b))
}

export function initialLayer(marks: Layer[], requested?: FigureFormat) {
  function find(list: Layer[], prefix: string): string {
    for (const [i, m] of list.entries()) {
      if (m.locked) continue
      const key = prefix + i
      if (category(m.type) === requested) return key
      if (m.type === 'group') {
        const nested = find(m.marks ?? [], key + '.')
        if (nested) return nested
      }
    }
    return ''
  }
  if (requested) return find(marks, '')
  return marks[0] && !marks[0].locked && category(marks[0].type) ? '0' : ''
}
