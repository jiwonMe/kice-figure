import { t } from '../src/i18n/index'
import { figureParameters } from '../src/workspace/figure-parameters'
import { usePreview, type Previews } from './canvas/useGestureEdit'
import { chartPanels } from '../src/charts/comparison-sheet'
import { ComparisonControls, RepeatChart } from './charts/ComparisonControls'
import { RouteControls } from './diagrams/route-strip/RouteControls'
import type { RouteStripMark } from '../src/diagrams/route-strip/types'
import { ProfileControls } from './earth/profile/ProfileControls'
import type {TerrainProfileMark} from '../src/earth/profile/types'
import { SeismicControls } from './earth/seismic/SeismicControls'
import { SectionControls as SeismicSectionControls } from './earth/seismic/SectionControls'
import type {SeismicMapMark, SeismicSectionMark} from '../src/earth/seismic/types'
import { GridControls } from './maps/grid/GridControls'
import type { GridMapMark } from '../src/maps/grid/types'
import { IsolineControls } from './earth/isoline/IsolineControls'
import type { IsolineMapMark } from '../src/earth/isoline/types'
import { SedimentSurfaceControls } from './earth/SedimentSurfaceControls'
import type { SedimentSurfaceMark } from '../src/earth/sediment-surface-types'
import { SedimentBlockControls } from './earth/SedimentBlockControls'
import type { SedimentBlockMark } from '../src/earth/sediment-block-types'
import { RadarControls } from './charts/RadarControls'
import type { RadarChartMark } from '../src/charts/radar-types'
import { NewsClipControls } from './diagrams/news/NewsClipControls'
import type { NewsClipMark } from '../src/diagrams/news/types'
import { ExamDialogueControls } from './diagrams/ExamDialogueControls'
import type { ExamDialogueMark } from '../src/diagrams/exam-dialogue-types'
import { BubbleControls } from './charts/BubbleControls'
import type { BubbleChartMark } from '../src/charts/bubble-types'
import { MathControls } from './math/MathControls'
import type { MathDiagramMark } from '../src/math/types'
import { BitmapControls, OpenIllustration } from './illustration/BitmapControls'
import { asPlate } from './illustration/IllustrationProvider'
import type { BitmapPlateMark } from '../src/types'
import { ImprintControl } from './print/ImprintControl'
import { SpinnerControls } from './diagrams/spinner/SpinnerControls'
import type { ExamSpinnerMark } from '../src/diagrams/spinner/types'
import { PresenterControls } from './diagrams/presenter/PresenterControls'
import type { ExamPresenterMark } from '../src/diagrams/presenter/types'
import { ExamPaperControls } from './diagrams/ExamPaperControls'
import type { ExamPaperMark } from '../src/diagrams/exam-paper-types'
import { ComboControls } from './charts/ComboControls'
import type { ComboChartMark } from '../src/charts/combo-types'
import { shapeNames, edgeNames } from './maps/pin-names'
import { projectionNames, radial, cameraLat } from '../src/maps/world-projection'
import { changeProjection } from '../src/maps/map-edit'
import type { WorldProjection } from '../src/maps/world-types'
import { StrataControls } from './earth/StrataControls'
import type { StrataMark } from '../src/earth/strata-types'
import { inspectorPages, type PanelMemory } from './panel-memory'
import { TrajectoryControls } from './physics/mechanics/TrajectoryControls'
import type { TrajectoryMark } from '../src/physics/mechanics/trajectory-types'
import { ArtboardOptions, type FitPage } from './canvas/Artboard'
import { PageTypography } from './print/PageTypography'
import { printPage } from '../src/workspace/artboard'
import { NumberLineControls } from './charts/NumberLineControls'
import type { NumberLineMark } from '../src/charts/number-line-types'
import { FractionControls } from './print/FractionControls'
import type { FractionMark } from '../src/types'
import { VerticalControls } from './print/VerticalControls'
import type { VerticalTextMark } from '../src/types'
import { ColumnControls } from './charts/ColumnControls'
import type { ColumnChartMark } from '../src/charts/column-types'
import { InclineControls } from './physics/mechanics/InclineControls'
import type { InclineTrackMark } from '../src/physics/mechanics/incline-types'
import {fixedPrimitive,PrimitiveControls} from './drawing/PrimitiveControls'
import { GuideControls } from './drawing/GuideControls'
import type { DrawingGuideMark } from '../src/drawing/guide-types'
import { WindControls } from './earth/WindControls'
import type { WindFieldMark } from '../src/earth/wind-types'
import { GlassControls } from './apparatus/GlassControls'
import type { GlasswareMark } from '../src/apparatus/glass-types'
import { NaturalControls } from './earth/NaturalControls'
import type { NaturalSymbolsMark } from '../src/earth/natural-types'
import { PeriodControls } from './earth/PeriodControls'
import type { PeriodChartMark } from '../src/earth/period-types'
import { ParticleControls } from './chemistry/ParticleControls'
import type { ParticleSceneMark } from '../src/chemistry/particle-types'
import { SpinControls } from './chemistry/SpinControls'
import type { OrbitalBoxesMark } from '../src/chemistry/spin-types'
import { CloudControls } from './chemistry/CloudControls'
import type { PointCloudMark } from '../src/chemistry/cloud-types'
import { VennControls } from './diagrams/VennControls'
import type { SetDiagramMark } from '../src/types'
import { RadialControls } from './charts/RadialControls'
import type { RadialDiagramMark } from '../src/charts/radial-types'
import { TetraControls } from './earth/TetraControls'
import type { TetrahedralNetMark } from '../src/earth/tetra-types'
import { LatticeControls } from './chemistry/LatticeControls'
import type { LatticeNetworkMark } from '../src/chemistry/lattice-types'
import { CrystalControls } from './chemistry/CrystalControls'
import type { CrystalCellMark } from '../src/chemistry/crystal-types'
import { FlowControls } from './diagrams/FlowControls'
import type { FlowDiagramMark } from '../src/diagrams/flow-types'
import { CladeControls } from './biology/CladeControls'
import type { CladogramMark } from '../src/biology/living-types'
import { SarcomereControls } from './biology/SarcomereControls'
import type { SarcomereMark } from '../src/biology/living-types'
import { LocusControls } from './biology/LocusControls'
import type { LocusTrackMark } from '../src/biology/living-types'
import { StripControls } from './diagrams/StripControls'
import type { IntervalStripMark } from '../src/diagrams/strip-types'
import { ChromosomeControls } from './biology/ChromosomeControls'
import type { ChromosomeSetMark } from '../src/biology/chromosome-types'
import { NerveControls } from './biology/NerveControls'
import type { NerveDiagramMark } from '../src/biology/nerve-types'
import { PendulumControls } from './physics/mechanics/PendulumControls'
import type { PendulumMark } from '../src/physics/mechanics/pendulum-types'
import { RailControls } from './physics/electricity/RailControls'
import type { RailCircuitMark } from '../src/physics/electricity/rail-types'
import { SignalControls } from './charts/SignalControls'
import type { SignalPlotMark } from '../src/charts/signal-types'
import { KeyControls } from './diagrams/KeyControls'
import {ChoiceControls} from './charts/choices/ChoiceControls'
import {TableOutlet} from './charts/table/TableScope'
import {NormalTableControls} from './probability/NormalTableControls'
import type {TableMark} from '../src/charts/table-types'
import {SectionControls} from './math/sections/SectionControls'
import type {Solid} from '../src/math/sections/types'
import {KitControls} from './probability/KitControls'
import type {Kit} from '../src/probability/types'
import { CardControls } from './diagrams/CardControls'
import type { ExamCardMark } from '../src/diagrams/card-types'
import type { SymbolLegendMark } from '../src/diagrams/key-types'
import { InductionControls } from './physics/electricity/InductionControls'
import type { InductionLoopMark } from '../src/physics/electricity/induction-types'
import { FluxControls } from './physics/electricity/FluxControls'
import type { FieldLinesMark } from '../src/physics/electricity/flux-types'
import { ManometerControls } from './apparatus/ManometerControls'
import type { ManometerMark } from '../src/apparatus/manometer-types'
import { ContourControls } from './drawing/ContourControls'
import type { ContourDrawingMark } from '../src/drawing/contour-types'
import { ApparatusControls } from './apparatus/ApparatusControls'
import type { ApparatusSceneMark } from '../src/apparatus/apparatus-types'
import { StateControls } from './charts/StateControls'
import type { StatePathMark } from '../src/charts/state-types'
import { OceanControls } from './earth/OceanControls'
import type { OceanWaveMark } from '../src/earth/ocean-types'
import { WaveControls } from './physics/waves/WaveControls'
import type { WavefrontMark } from '../src/physics/waves/wave-types'
import { FringeControls } from './physics/waves/FringeControls'
import type { FringePatternMark } from '../src/physics/waves/fringe-types'
import { BenchControls } from './physics/waves/BenchControls'
import type { OpticalBenchMark } from '../src/physics/waves/bench-types'
import {annotationIndex,type ScienceMark} from './properties/annotation-handles'
import {AnnotationControls} from './properties/AnnotationControls'
import {scienceKind} from './science-catalog'
import { LabControls } from './physics/suspension/LabControls'
import type { SuspensionLabMark } from '../src/physics/suspension/types'
import { RayControls } from './physics/waves/RayControls'
import type { RayDiagramMark } from '../src/physics/waves/ray-types'
import { MotionControls } from './physics/mechanics/MotionControls'
import type { MotionTrackMark } from '../src/physics/mechanics/motion-types'
import { MembraneControls } from './chemistry/MembraneControls'
import type { LipidMembraneMark } from '../src/biology/lipid-membrane'
import { HaworthControls } from './chemistry/HaworthControls'
import type { HaworthMark } from '../src/chemistry/haworth'
import { MoleculeControls } from './chemistry/MoleculeControls'
import { ShellControls } from './chemistry/ShellControls'
import type { MoleculeMark, ElectronShellMark } from '../src/chemistry/chemistry-types'
import { SpectrumControls } from './chemistry/SpectrumControls'
import type { SpectrumMark } from '../src/chemistry/spectrum-types'
import { EnergyControls } from './chemistry/EnergyControls'
import type { EnergyLevelsMark } from '../src/chemistry/energy-types'
import { SelectionSize } from './canvas/LayerResize'
import type { SelectionTools } from './canvas/useSelection'
import { isLinked } from '../src/authoring/custom/object'
import { LinkedProperties } from './properties/linked/LinkedProperties'
import { LayerBlend } from './properties/LayerBlend'
import { Section, Numeric, InspectorText, PropertyPanel } from './properties/PropertyControls'
import { FieldControls } from './physics/electricity/FieldControls'
import type { FieldDiagramMark } from '../src/physics/electricity/field-types'
import { OrbitControls } from './earth/OrbitControls'
import type { OrbitSystemMark } from '../src/earth/orbit-types'
import { VesselControls } from './apparatus/VesselControls'
import type { VesselSystemMark } from '../src/apparatus/vessel-types'
import { PedigreeControls } from './biology/PedigreeControls'
import type { FigureMark } from '../src/types'
import type { PedigreeMark } from '../src/biology/pedigree'
import { useLayoutEffect, useMemo, useState } from 'react'
import { Slider } from 'dialkit'
import { SelectControl, Toggle } from './properties/DialFields'
import {PaintField} from './properties/PaintField'
import { Cable, Trash2 } from 'lucide-react'
import { InspectorHeader, offersDataTab } from './properties/InspectorHeader'
import {
  at,
  lookup,
  markPath,
  node,
  orientBars,
  parent,
  type Document,
  type Path,
  type RecordNode,
  type Update,
} from './model'
import { Button } from './components/ui/button'
import { regionKey, worldRows } from '../src/maps/division-index'
import { coordinateGrid, configureGrid, switchGrid } from '../src/maps/coordinate-grid'
import { PagePins } from './maps/PagePins'
import { PageZones } from './maps/zones/PageZones'
import { PageRoutes } from './maps/routes/PageRoutes'
import { MapLaunch, MapRegions } from './maps/MapRegions'
import type { KoreaMapMark } from '../src/maps/korea-map'
import { groundPoint } from '../src/maps/map-edit'
import { mapGlyphs } from '../src/maps/world-types'
import { setPointSymbol } from '../src/maps/pin-selection'
import { mapProjection, type WorldMapMark } from '../src/maps/world-map'
import { circuitSheets, inlineRange, removeCircuitWire, wireParts } from '../src/circuits/circuit-sheet'
import { componentSpan } from '../src/circuits/circuit-geometry'
import type { WireRange } from '../src/circuits/circuit-edit'
import type { CircuitComponent, CircuitInline, CircuitMark } from '../src/circuits/circuit-types'
import { Spreadsheet } from './charts/Spreadsheet'
import { recordSheet, tableSheet, removeMapPin } from '../src/workspace/sheet'

const devices: Record<CircuitComponent['kind'], string> = {
  resistor: t('저항'), variableResistor: t('가변 저항'), capacitor: t('축전기'), inductor: t('코일'),
  battery: t('전지'), acSource: t('교류 전원'), switch: t('스위치'), selector: t('선택 스위치'),
  ammeter: t('전류계'), voltmeter: t('전압계'), galvanometer: t('검류계'), powerSupply: t('전원 장치'),
  box: t('소자 상자'), pnJunction: t('다이오드'), transistor: t('트랜지스터'), phototube: t('광전관'),
  oscilloscope: t('오실로스코프'), ledModule: t('LED 모듈'), indicatorLed: t('발광 다이오드'),
  concealed: t('가려진 부분'), piezoIgniter: t('압전 소자'), loopAntenna: t('루프 안테나'),
  transformer: t('변압기'), cylinderResistor: t('원통형 저항'), electrochemicalCell: t('전기화학 전지'),
  electrolysisKit: t('전기 분해 장치'), indicatorLamp: t('전구'), benchSupply: t('실험용 전원'),
  fieldCapacitor: t('평행판 축전기'), tuningCapacitor: t('가변 축전기'), patchCord: t('연결선'),
  antenna: t('안테나'), ground: t('접지'), speaker: t('스피커'),
}
const ko: Record<string, string> = {
  amplitude: t('진폭'), length: t('길이'), turns: t('굴곡 수'), plateLength: t('극판 길이'),
  thickness: t('두께'), mode: t('방식'), plain: t('기본'), ac: t('교류'), dc: t('직류'),
  shortLength: t('짧은 판 길이'), lineWidth: t('기호 선 두께'), longWidth: t('긴 판 두께'),
  dielectric: t('유전체'), dimension: t('치수선'), coverage: t('삽입 비율'), route: t('경로'),
  viaX: t('경유 X'), viaY: t('경유 Y'), placement: t('소자 위치'), segment: t('구간'), at: t('비율'),
  annotations: t('주석'), wires: t('도선'), dx: t('가로 이동'), dy: t('세로 이동'), ports: t('단자'),
  bladeLength: t('스위치 길이'), rest: t('접점 위치'), positive: t('양극'), from: t('시작'), to: t('끝'),
  state: t('상태'), open: t('열림'), closed: t('닫힘'), flip: t('방향 반전'), sections: t('영역 수'),
  centralMeridian: t('중심 경도'),
  equator: t('적도 Y'),
  stretchY: t('세로 배율'),
  waterFill: t('바다'),
  landFill: t('육지'),
  borders: t('국경선'),
  equatorLabel: t('적도 표기'),
  lon: t('경도'),
  lat: t('위도'),
  leader: t('지시선'),
  rx: t('가로 반경'),
  ry: t('세로 반경'),
  x: 'X',
  y: 'Y',
  x2: t('끝 X'),
  y2: t('끝 Y'),
  width: t('너비'),
  height: t('높이'),
  radius: t('반경'),
  size: t('크기'),
  fontSize: t('글자 크기'),
  font: t('글꼴'),
  fontWeight: t('굵기'),
  text: t('내용'),
  label: t('라벨'),
  labels: t('레이블'),
  fill: t('채우기'),
  stroke: t('선 색상'),
  strokeWidth: t('선 두께'),
  strokeDash: t('점선'),
  opacity: t('불투명도'),
  angle: t('각도'),
  lineHeight: t('줄 높이'),
  align: t('정렬'),
  baseline: t('기준선'),
  orient: t('방향'),
  step: t('간격'),
  gap: t('간격'),
  padding: t('여백'),
  offset: t('오프셋'),
  top: t('위'),
  left: t('왼쪽'),
  right: t('오른쪽'),
  bottom: t('아래'),
  columns: t('열'),
  rows: t('행'),
  rowHeight: t('행 높이'),
  digitSpacing: t('숫자 자간'),
  title: t('제목'),
  arrow: t('화살표'),
  origin: t('원점'),
  points: t('점'),
  line: t('선'),
  legend: t('범례'),
  frame: t('테두리'),
  scale: t('척도'),
  field: t('필드'),
  value: t('값'),
  values: t('값'),
  parts: t('구성 요소'),
  plot: t('그래프 영역'),
  encode: t('표현'),
  update: t('속성'),
  name: t('이름'),
  nodes: t('노드'),
  edges: t('연결'),
  sets: t('집합'),
  regions: t('영역'),
  series: t('계열'),
  cells: t('셀'),
  rowSpan: t('병합 행'),
  colSpan: t('병합 열'),
  snap: t('픽셀 맞춤'),
  fit: t('자동 맞춤'),
  doubleRules: t('이중선'),
  caption: t('설명'),
  horizontal: t('가로'),
  vertical: t('세로'),
  center: t('가운데'),
  middle: t('중앙'),
  alphabetic: t('알파벳'),
  domain: t('정의역'),
  range: t('범위'),
  category: t('범주'),
  amount: t('값'),
  scales: t('척도'),
  spacing: t('간격'),
  chain: t('원자 배열'),
  shells: t('전자 껍질'),
  background: t('배경색'),
  innerRadius: t('안쪽 반경'),
  outerRadius: t('바깥 반경'),
  endAngle: t('종료 각도'),
  startAngle: t('시작 각도'),
  cornerRadius: t('모서리 반경'),
  paddingInner: t('내부 여백'),
  paddingOuter: t('외부 여백'),
}
const title = (key: string) => (Object.hasOwn(ko, key) ? ko[key] : key)
const options: Record<string, string[]> = {
  state: ['open', 'closed'],
  mode: ['plain', 'ac', 'dc'],
  positive: ['from', 'to'],
  align: ['left', 'center', 'right'],
  baseline: ['top', 'middle', 'bottom', 'alphabetic', 'line-top', 'line-bottom'],
  orient: ['left', 'right', 'top', 'bottom'],
  fontStyle: ['normal', 'italic'],
  shape: ['circle', 'square', 'cross', 'diamond', 'triangle-up', 'triangle-down'],
}
function range(key: string, v: number): [number, number, number] {
  if (key === 'turns' || key === 'cells') return [1, Math.max(v, 16), 1]
  if (['thickness', 'amplitude', 'plateLength', 'shortLength'].includes(key))
    return [Math.min(0.1, v), Math.max(80, Math.ceil(v)), 0.1]
  if (key === 'lineWidth' || key === 'longWidth') return [Math.min(0.1, v), Math.max(8, Math.ceil(v)), 0.1]
  if (/opacity/i.test(key) || ['paddingInner', 'paddingOuter'].includes(key)) return [0, Math.max(v, 1), 0.01]
  if (/angle/i.test(key)) return [-360, 360, 0.1]
  if (['x','y','x2','y2','xc','yc'].includes(key))return [-100000,100000,.1]
  if (['width','height'].includes(key))return [0.1,100000,.1]
  const min = /width|height|size|radius|spacing|step/i.test(key) ? 0 : -Math.max(100, Math.ceil(Math.abs(v)))
  const max = /strokeWidth/i.test(key) ? 5 : /size|gap|spacing/i.test(key) ? 64 : 300
  return [Math.min(min, v), Math.max(max, Math.ceil(v * 1.5)), Number.isInteger(v) && v >= 10 ? 0.1 : 0.01]
}
function Field({
  doc,
  path,
  update,
  field = String(path.at(-1)),
  name = title(field),
  fallback,
  bounds,
}: {
  doc: Document
  path: Path
  update: Update
  field?: string
  name?: string
  fallback?: unknown
  bounds?: [number, number, number]
}) {
  const value: unknown = at(doc, path) ?? fallback
  const change = (v: unknown) => update([[path, v]], JSON.stringify(path))
  if (typeof value === 'number') {
    return <Numeric name={name} value={value} bounds={bounds ?? range(field, value)}
      change={(v,key) => update([[path,v]],key??JSON.stringify(path))}/>
  }
  if (typeof value === 'boolean') return <Toggle label={name} checked={value} onChange={change} />
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) return null
    if (/(fill|stroke|color|background)$/i.test(field))
      return <PaintField name={name} value={value} change={(v,key) => update([[path,v]],key??JSON.stringify(path))}/>
    const opts =
      field === 'orient' && ['vertical', 'horizontal'].includes(value)
        ? ['vertical', 'horizontal']
        : options[field]
    if (Array.isArray(opts) && opts.includes(value))
      return (
        <SelectControl
          label={name}
          value={value}
          options={opts.map((v) => ({ value: v, label: title(v) }))}
          onChange={change}
        />
      )
    return <InspectorText name={name} value={value} change={change} />
  }
  if (!value || typeof value !== 'object') return null
  const keys = Object.keys(value)
  if (keys.length === 1 && keys[0] === 'value')
    return <Field {...{ doc, path: [...path, 'value'], update, name, field }} />
  return (
    <Section open={keys.length <= 4 && path.length < 6} name={name}>
      {keys.map((k) => (
        <Field
          key={k}
          {...{ doc, update }}
          path={[...path, k]}
          name={Array.isArray(value) ? `${name} ${+k + 1}` : title(k)}
        />
      ))}
    </Section>
  )
}
function DataFields({ doc, path, update }: { doc: Document; path: Path; update: Update }) {
  const data = at(doc, path)
  const sheet = recordSheet(doc, [...path, 'values'])
  if (!sheet)
    return (
      <Section name={t('{0} · 변환 설정', data.name)} open={false}>
        <Field {...{ doc, path, update }} name={t('세부 설정')} />
      </Section>
    )
  return (
    <Spreadsheet
      sheet={sheet}
      update={update}
      title={data.name === 'observations' ? t('그래프 데이터') : data.name}
    />
  )
}
function bodyField(part: CircuitInline) {
  if (part.kind === 'battery' || part.kind === 'capacitor') return 'gap'
  if (['acSource', 'ammeter', 'voltmeter', 'galvanometer'].includes(part.kind)) return 'radius'
  return 'length'
}

function InlineProperties({
  mark, part, path, update,
}: {
  mark: CircuitMark
  part: CircuitInline
  path: Path
  update: Update
}) {
  const { segment, min, max, maxSpan } = inlineRange(mark, part)
  const body = bodyField(part)
  const factor = part.kind === 'battery' ? 2 * (part.cells ?? 1) - 1 : body === 'radius' ? 2 : 1
  const limit = maxSpan / factor
  const maxCells = part.kind === 'battery' ? Math.min(256, Math.floor((maxSpan / (part.gap ?? 9) + 1) / 2 + 1e-9)) : 0
  const label = typeof part.label === 'object' ? part.label : { text: part.label ?? '' }
  const setLabel = (key: string, value: number | string) =>
    update([[[...path, 'label'], { ...label, [key]: value }]], JSON.stringify([...path, 'label', key]))
  const at = [...path, 'placement', 'at']
  const set = (key: string, value: number) =>
    update([[[...path, key], value]], JSON.stringify([...path, key]))
  return (
    <>
      <InspectorText name={t('라벨')} value={label.text} change={(text) => setLabel('text', text)} />
      {part.kind === 'pnJunction' &&
        Array.from({ length: part.sections ?? part.regions?.length ?? 2 }, (_, i) => (
          <InspectorText
            key={i}
            name={t('영역 {0}', i + 1)}
            value={part.regions?.[i] ?? ''}
            change={(text) => {
              const regions = part.regions?.slice() ?? Array<string>(part.sections ?? 2).fill('')
              regions[i] = text
              update([[[...path, 'regions'], regions]], JSON.stringify([...path, 'regions', i]))
            }}
          />
        ))}
      <p className="text-xs text-muted-foreground">{t('도선 {0} · 구간 {1}', part.wire, segment)}</p>
      {/* DialKit derives display precision from the bounds. Round them outwards
          for display and preserve the exact geometric limits on change. */}
      {max - min > 1e-8 ? (
        <Slider
          label={t('소자 위치 (%)')}
          value={(part.placement?.at ?? 0.5) * 100}
          min={Math.floor(min * 1000) / 10}
          max={Math.ceil(max * 1000) / 10}
          step={0.1}
          onChange={(v) => update([[at, Math.max(min, Math.min(max, v / 100))]], JSON.stringify(at))}
        />
      ) : (
        <p className="text-xs text-muted-foreground">{t('이 구간에 소자를 이동할 여유가 없습니다.')}</p>
      )}
      {limit > 0.1 && (
        <Slider
          label={title(body)}
          value={componentSpan(part) / factor}
          min={0.1}
          max={Math.ceil(limit * 10) / 10}
          step={0.1}
          onChange={(value) => set(body, Math.min(limit, value))}
        />
      )}
      {part.kind === 'battery' && maxCells > 1 && (
        <Slider
          label={t('전지 수')}
          value={part.cells ?? 1}
          min={1}
          max={maxCells}
          step={1}
          onChange={(value) => set('cells', value)}
        />
      )}
      {label.text && (
        <Section name={t('라벨 배치')} open={false}>
          <Numeric name={t('가로 이동')} value={label.dx ?? 0} bounds={[-100, 100, 0.1]} change={(v) => setLabel('dx', v)} />
          <Numeric name={t('세로 이동')} value={label.dy ?? -25} bounds={[-100, 100, 0.1]} change={(v) => setLabel('dy', v)} />
          <Numeric name={t('글자 크기')} value={label.fontSize ?? 26} bounds={[1, 80, 0.1]} change={(v) => setLabel('fontSize', v)} />
        </Section>
      )}
    </>
  )
}

function WireList({ mark, base, update }: { mark: CircuitMark; base: Path; update: Update }) {
  return (
    <>
      {mark.wires?.map((wire, i) => {
        const parts = wireParts(mark, wire.id)
        const path = [...base, 'wires', i]
        return (
          <Section key={wire.id} name={`${wire.id} · ${wire.from} → ${wire.to}`} open={false}>
            {(['from', 'to'] as const).map((key) => (
              <SelectControl
                key={key}
                label={title(key)}
                value={wire[key]}
                options={mark.nodes
                  .filter((n) => n.id !== wire[key === 'from' ? 'to' : 'from'])
                  .map((n) => ({ value: n.id, label: n.id }))}
                onChange={(v) => update([[[...path, key], v]])}
              />
            ))}
            <Numeric
              name={t('도선 두께')} value={wire.strokeWidth ?? mark.strokeWidth ?? 1.5}
              bounds={[0.1, 8, 0.1]}
              change={(v) => update([[[...path, 'strokeWidth'], v]], JSON.stringify(path))}
            />
            {!!parts.length && (
              <p className="text-xs text-muted-foreground">
                {t('도선 전체를 지우려면 {0} 소자를 먼저 옮기거나 삭제하세요. 구간만 지우려면 캔버스에서 해당 부분을 선택하세요.', parts.map((part) => part.id).join(', '))}
              </p>
            )}
            <Button
              variant="secondary"
              size="xs"
              disabled={!!parts.length}
              aria-label={t('{0} 도선 삭제', wire.id)}
              onClick={() => update(removeCircuitWire(mark, base, wire.id))}
            >
              <Trash2 />{t(' 도선 삭제')}
            </Button>
          </Section>
        )
      })}
    </>
  )
}

type PartActions = {
  fitDialogue?: () => void
  fitPage: FitPage
  focusPart?: string
  focusWire?: WireRange
  drawWire?: () => void
  selectPart: (part:string, next?:FigureMark) => void
}

// Keep encoded layers in the same order as directly drawn ones. A dynamic
// encoding still opens the original field/value editor inside its own row.
function encodingGroups(keys: string[]) {
  const groups: Record<string, string[]> = {
    [t('위치와 크기')]: [], [t('텍스트')]: [], [t('채우기와 선')]: [], [t('세부 표현')]: [],
  }
  for (const key of keys) {
    const group =
      /^(x|x2|y|y2|xc|yc|width|height|size|dx|dy|angle|radius|theta|innerRadius|outerRadius|startAngle|endAngle|cornerRadius.*)$/.test(
        key,
      )
        ? t('위치와 크기')
        : /^(font.*|align|baseline|text|lineHeight|limit|ellipsis|letterSpacing)$/.test(key)
          ? t('텍스트')
          : /^(fill.*|stroke.*|opacity|shape|blend)$/.test(key)
            ? t('채우기와 선')
            : t('세부 표현')
    groups[group].push(key)
  }
  return Object.entries(groups).filter(([, fields]) => fields.length)
}
function Controls({
  fitDialogue,
  fitPage,
  doc,
  id,
  update,
  dataTab,
  focusPart,
  drawWire,
  selectPart,
}: PartActions & {
  doc: Document
  id: string
  update: Update
  dataTab: boolean
}) {
  const m = node(doc, id),
    base = markPath(id),
    scope = id ? parent(id) : ''
  const source = lookup(doc, id, 'data', m.from?.data)
  const field = (p: Path, fallback?: unknown, name?: string, key?: string) => (
    <Field
      key={p.join('/')}
      doc={doc}
      update={update}
      path={[...base, ...p]}
      fallback={fallback}
      name={name}
      field={key}
    />
  )
  const fields = (o: RecordNode, exclude: string[] = [], prefix: Path = []) =>
    Object.keys(o)
      .filter((k) => !exclude.includes(k))
      .map((k) => field([...prefix, k]))
  if (m.type==='fraction'&&!m.from&&typeof m.numerator==='string'&&typeof m.denominator==='string')
    return <FractionControls mark={m as FractionMark} {...{base,update,dataTab,focusPart,selectPart}}/>
  if (m.type==='verticalText')return <VerticalControls mark={m as VerticalTextMark} {...{base,update,dataTab,focusPart,selectPart}}/>
  if (m.type === 'mathDiagram')
    return <MathControls mark={m as MathDiagramMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'bitmapPlate')
    return <BitmapControls mark={m as BitmapPlateMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'lipidMembrane')
    return <MembraneControls mark={m as LipidMembraneMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'haworth')
    return <HaworthControls mark={m as HaworthMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'molecule')
    return <MoleculeControls mark={m as MoleculeMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'electronShell')
    return <ShellControls mark={m as ElectronShellMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'energyLevels')
    return <EnergyControls mark={m as EnergyLevelsMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'spectrum')
    return <SpectrumControls mark={m as SpectrumMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'motionTrack')
    return <MotionControls mark={m as MotionTrackMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'suspensionLab')
    return <LabControls mark={m as SuspensionLabMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'rayDiagram')
    return <RayControls mark={m as RayDiagramMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'opticalBench')
    return <BenchControls mark={m as OpticalBenchMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'fringePattern')
    return <FringeControls mark={m as FringePatternMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'wavefronts')
    return <WaveControls mark={m as WavefrontMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'oceanWave')
    return <OceanControls mark={m as OceanWaveMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'statePath')
    return <StateControls mark={m as StatePathMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'apparatusScene')
    return <ApparatusControls mark={m as ApparatusSceneMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'contourDrawing')
    return <ContourControls mark={m as ContourDrawingMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'manometer')
    return <ManometerControls mark={m as ManometerMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'fieldLines')
    return <FluxControls mark={m as FieldLinesMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'inductionLoop')
    return <InductionControls mark={m as InductionLoopMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'sectionSolid')
    return <SectionControls mark={m as Solid} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'probabilityKit')
    return <KitControls mark={m as Kit} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'examCard')
    return <CardControls mark={m as ExamCardMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'symbolLegend')
    return <KeyControls mark={m as SymbolLegendMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'signalPlot')
    return <SignalControls mark={m as SignalPlotMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'railCircuit')
    return <RailControls mark={m as RailCircuitMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'pendulum')
    return <PendulumControls mark={m as PendulumMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'nerveDiagram')
    return <NerveControls mark={m as NerveDiagramMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'chromosomeSet')
    return <ChromosomeControls mark={m as ChromosomeSetMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'intervalStrip')
    return <StripControls mark={m as IntervalStripMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'locusTrack')
    return <LocusControls mark={m as LocusTrackMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'sarcomere')
    return <SarcomereControls mark={m as SarcomereMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'cladogram')
    return <CladeControls mark={m as CladogramMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'flowDiagram')
    return <FlowControls mark={m as FlowDiagramMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'crystalCell')
    return <CrystalControls mark={m as CrystalCellMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'latticeNetwork')
    return <LatticeControls mark={m as LatticeNetworkMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'tetrahedralNet')
    return <TetraControls mark={m as TetrahedralNetMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'radialDiagram')
    return <RadialControls mark={m as RadialDiagramMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'setDiagram')
    return <VennControls mark={m as SetDiagramMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'pointCloud')
    return <CloudControls mark={m as PointCloudMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'orbitalBoxes')
    return <SpinControls mark={m as OrbitalBoxesMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'particleScene')
    return <ParticleControls mark={m as ParticleSceneMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'periodChart')
    return <PeriodControls mark={m as PeriodChartMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'naturalSymbols')
    return <NaturalControls mark={m as NaturalSymbolsMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'glassware')
    return <GlassControls mark={m as GlasswareMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'windField')
    return <WindControls mark={m as WindFieldMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'drawingGuide')
    return <GuideControls mark={m as DrawingGuideMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (chartPanels(m)) return <ComparisonControls mark={m} {...{doc,id,base,update,dataTab}} />
  if (m.type === 'columnChart' || m.type === 'comboChart') {
    const mark=m as ColumnChartMark | ComboChartMark
    const props={base,update,dataTab,focusPart,selectPart}
    return <>
      {!dataTab && (!focusPart || focusPart==='chart') && <RepeatChart {...{doc,id,mark,selectPart}}/>}
      {mark.type==='columnChart'? <ColumnControls mark={mark} page={scope ? undefined : doc.page} {...props} /> : <ComboControls mark={mark} {...props} />}
    </>
  }
  if (m.type === 'numberLine')
    return <NumberLineControls mark={m as NumberLineMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'trajectory')
    return <TrajectoryControls mark={m as TrajectoryMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'strata')
    return <StrataControls mark={m as StrataMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'examSpinner')
    return <SpinnerControls mark={m as ExamSpinnerMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'examPresenter')
    return <PresenterControls mark={m as ExamPresenterMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'examPaper')
    return <ExamPaperControls mark={m as ExamPaperMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'bubbleChart')
    return <BubbleControls mark={m as BubbleChartMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'newsClip')
    return <NewsClipControls mark={m as NewsClipMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'examDialogue')
    return <ExamDialogueControls mark={m as ExamDialogueMark} {...{base,update,dataTab,focusPart,selectPart,fitDialogue}} />
  if (m.type === 'radarChart')
    return <RadarControls mark={m as RadarChartMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'routeStrip')
    return <RouteControls mark={m as RouteStripMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'terrainProfile')
    return <ProfileControls mark={m as TerrainProfileMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'seismicMap')
    return <SeismicControls mark={m as SeismicMapMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'seismicSection')
    return <SeismicSectionControls mark={m as SeismicSectionMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'gridMap')
    return <GridControls mark={m as GridMapMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'isolineMap')
    return <IsolineControls mark={m as IsolineMapMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'sedimentBlock')
    return <SedimentBlockControls mark={m as SedimentBlockMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'sedimentSurface')
    return <SedimentSurfaceControls mark={m as SedimentSurfaceMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'inclineTrack')
    return <InclineControls mark={m as InclineTrackMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'fieldDiagram')
    return <FieldControls mark={m as FieldDiagramMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'orbitSystem')
    return <OrbitControls mark={m as OrbitSystemMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'vesselSystem')
    return <VesselControls mark={m as VesselSystemMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'pedigree')
    return <PedigreeControls mark={m as PedigreeMark} {...{base,update,dataTab,focusPart,selectPart}} />
  if (m.type === 'circuit') {
    const circuit = m as CircuitMark
    const intro = (
      <div className="flex flex-col gap-2 px-4 pb-4">
        {drawWire && (
          <Button size="sm" variant="secondary" onClick={drawWire}>
            <Cable />{t(' 도선 그리기')}
          </Button>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          {!circuit.nodes.length && t('캔버스에서 시작점과 끝점을 클릭하세요. ')}
          {t('선택 도구로 도선을 클릭하면 지울 구간을 조절할 수 있습니다. 도선을 우클릭하면 소자를 추가할 수 있습니다.')}
        </p>
      </div>
    )
    if (dataTab)
      return (
        <>
          {intro}
          {Object.entries(circuitSheets(circuit, base)).map(([name, sheet]) =>
            sheet.rows.length ? <Spreadsheet key={name} sheet={sheet} update={update} title={name} /> : null,
          )}
        </>
      )
    const ids = circuit.nodes.map((n) => n.id)
    const partSection = (part: CircuitComponent, i: number) => {
      const path = ['components', i]
      const select = (key: string, label: string, choices: string[], value: string, nullable = false) => (
        <SelectControl
          key={key}
          label={label}
          value={value}
          options={choices.map((v) => ({ value: v, label: nullable && v === 'none' ? t('중립') : v }))}
          onChange={(v) => update([[[...base, ...path, key], nullable && v === 'none' ? null : v]])}
        />
      )
      const inline = 'wire' in part
      const skip = ['id', 'kind', 'from', 'to', 'selected', 'state', 'positive', 'ports', 'terminal', 'tap']
      if (inline) {
        skip.push('wire', 'placement', 'label', bodyField(part), 'cells')
        if (part.kind === 'pnJunction') skip.push('regions', 'sections')
      }
      return (
        <Section name={part.id + ' · ' + devices[part.kind]} key={part.id} open={part.id === focusPart}>
          {inline && <InlineProperties mark={circuit} part={part} path={[...base, ...path]} update={update} />}
          {'from' in part && select('from', t('시작'), ids, part.from)}
          {'to' in part && select('to', t('끝'), ids, part.to)}
          {part.kind === 'selector' &&
            select('selected', t('접점'), ['none', 'a', 'b', ...(part.ports.c ? ['c'] : [])], part.selected ?? 'none', true)}
          {part.kind === 'switch' && field([...path, 'state'], 'open')}
          {part.kind === 'battery' && field([...path, 'positive'], 'from')}
          {fields(part, skip, path)}
          {inline && (
            <Button
              size="xs"
              variant="secondary"
              aria-label={t('{0} 소자 삭제', part.id)}
              onClick={() => update([[[...base, 'components'], circuit.components.filter((c) => c.id !== part.id)]])}
            >
              <Trash2 />{t(' 소자 삭제 · 도선 복원')}
            </Button>
          )}
        </Section>
      )
    }
    const selected = circuit.components.findIndex((part) => part.id === focusPart)
    return (
      <>
        {intro}
        {selected >= 0 && partSection(circuit.components[selected], selected)}
        <Section name={t('회로도')}>
          {field(['x'], 0)}
          {field(['y'], 0)}
          {field(['strokeWidth'], 1.5, t('도선 두께'))}
        </Section>
        {!!circuit.wires?.length && (
          <Section name={t('도선 · {0}', circuit.wires.length)} open={false}>
            <WireList mark={circuit} base={base} update={update} />
          </Section>
        )}
        {circuit.components.map((part, i) => i !== selected && partSection(part, i))}
        {circuit.annotations?.length ? field(['annotations']) : null}
      </>
    )
  }
  const table = m.type === 'table' ? tableSheet(doc, base) : undefined
  if (dataTab) {
    const paths: Path[] = []
    for (let s = id; ; s = parent(s)) {
      node(doc, s).data?.forEach((_: unknown, i: number) => paths.push([...markPath(s), 'data', i]))
      if (!s) break
    }
    if (source)
      paths.sort((a, b) => Number(String(b) === String(source)) - Number(String(a) === String(source)))
    const world = m.type === 'worldMap'
    const pins = world || m.type === 'koreaMap'
      ? recordSheet(doc, [...base, 'pins'], 'pins', m.type === 'koreaMap'
          ? groundPoint(m as KoreaMapMark, { x: m.width / 2, y: m.height / 2 })
          : undefined)
      : undefined
    const regions =
      world || m.type === 'koreaMap'
        ? recordSheet(doc, [...base, ...(world ? regionKey(m as WorldMapMark) : ['regions'])], 'regions')
        : undefined
    return (
      <>
        {table && <Spreadsheet sheet={table} update={update} title={t('표 내용')} />}
        {pins && <Spreadsheet sheet={pins} update={update} title={t('지점과 영역')} />}
        {regions && (
          <>
            <Spreadsheet sheet={regions} update={update} title={world ? (m as WorldMapMark).divisions?.scheme ? t('권역별 데이터') : (m as WorldMapMark).divisions ? t('주·도별 데이터') : t('국가별 데이터') : t('지역별 데이터')} />
            <Section name={t('지역 추가 및 범례')} open={!regions.rows.length && !pins?.rows.length}>
              <MapRegions map={m as KoreaMapMark | WorldMapMark} base={base} update={update} />
            </Section>
          </>
        )}
        {paths.map((p) => (
          <DataFields key={String(p)} doc={doc} path={p} update={update} />
        ))}
        {!table && !regions && !paths.length && (
          <p className="empty">{t('데이터가 있는 그래프, 표 또는 지도를 선택하세요.')}</p>
        )}
      </>
    )
  }
  if (m.type === 'koreaMap')
    return (
      <>
        <PagePins m={m as KoreaMapMark} {...{base,update,focusPart}}/>
        <PageZones m={m as KoreaMapMark} {...{base,update,selectPart,focusPart}}/>
        <PageRoutes m={m as KoreaMapMark} {...{base,update,selectPart,focusPart}}/>
        <Section name={t('행정구역과 음영')}>
          <MapRegions map={m as KoreaMapMark} base={base} update={update} />
        </Section>
        <>
          <Section name={t('지도 스타일')}>
            {field(['landFill'], '#ffffff')}
            {field(['stroke'], '#222222')}
            {field(['strokeWidth'], 0.7)}
            {field(['fontSize'], 18)}
          </Section>
          <Section name={t('도곽')} open={false}>
            {['x', 'y', 'width', 'height'].map((k) => field([k]))}
          </Section>
        </>
      </>
    )
  if (m.type === 'worldMap') {
    const map = m as WorldMapMark
    const grid = coordinateGrid(map)
    const pins = map.pins ?? []
    const slider = (path: Path, label: string, bounds: [number, number, number], fallback?: number) => (
      <Field
        key={path.join('/')}
        doc={doc}
        path={[...base, ...path]}
        update={update}
        name={label}
        bounds={bounds}
        fallback={fallback}
      />
    )
    const add = (area: boolean) => {
      const pos = mapProjection(map).invert!([map.width / 2, map.height / 2])!
      const pin = {
        label: String.fromCharCode(65 + (pins.length % 26)),
        lon: pos[0],
        lat: Math.max(-90, Math.min(90, pos[1])),
        dx: 22,
        dy: -22,
        leader: true,
        ...(area ? { area: { rx: 16, ry: 8, angle: 0 } } : { radius: 5 }),
      }
      update([
        [
          [...base, 'pins'],
          [...pins, pin],
        ],
      ])
    }
    return (
      <>
        <PagePins m={map} {...{base,update,focusPart}}/>
        <PageZones m={map} {...{base,update,selectPart,focusPart}}/>
        <PageRoutes m={map} {...{base,update,selectPart,focusPart}}/>
        <Section name={grid ? t('경위도 좌표망') : t('지도 투영')}>
          <MapLaunch map={map} base={base} update={update} />
          <SelectControl label={t('배경')} value={grid ? 'grid' : 'world'}
            options={[{ value: 'world', label: t('세계 지도') }, { value: 'grid', label: t('경위도 좌표망') }]}
            onChange={(v) => update([[base, switchGrid(map, v === 'grid')]])} />
          {grid ? <>
            <Numeric name={t('위선 간격 (°)')} value={grid.latitude ?? 30} bounds={[5, 90, 5]}
              change={(latitude, key) => update([[base, configureGrid(map, { latitude })]], key)} />
            <Numeric name={t('경선 간격 (°)')} value={grid.longitude ?? 60} bounds={[5, 180, 5]}
              change={(longitude, key) => update([[base, configureGrid(map, { longitude })]], key)} />
            {field(['fontSize'], 24)}
          </> : <>
            <SelectControl
              label={t('도법')}
              value={map.projection ?? 'miller'}
              options={Object.entries(projectionNames).map(([value, label]) => ({ value, label: t(label) }))}
              onChange={(v) => update([[base, changeProjection(map, v as WorldProjection)]])}
            />
            {slider(['centralMeridian'], t('중심 경도'), [-180, 180, 0.01])}
            {map.projection === 'conic' && slider(['parallel'], t('표준 위선'), [1, 85, 0.1], 45)}
            {slider(['scale'], t('배율 (px/°)'), [0.1, Math.max(6, map.scale * 2), 0.001])}
            {radial(map) && slider(['centerLatitude'], t('중심 위도'), [-90, 90, 0.1], cameraLat(map))}
            {slider(['equator'], radial(map) ? t('중심 Y') : t('적도 Y'), [-map.height, map.height * 2, 0.1])}
            {slider(['stretchY'], t('세로 배율'), [0.5, 2, 0.001], 1)}
          </>}
        </Section>
        {!grid && <>
          <Section name={t('바탕 지도')}>
            {field(['waterFill'], '#e6e6e6')}
            {field(['landFill'], '#ffffff')}
            {field(['stroke'], '#111111')}
            {field(['strokeWidth'], 0.65)}
            {field(['borders'], false)}
            {map.projection !== 'conic' && !radial(map) && field(['equatorLabel'], false)}
            {field(['fontSize'], 24)}
          </Section>
        <Section name={map.divisions?.scheme ? t('권역별 색상') : map.divisions ? t('주·도별 색상') : t('국가별 색상')} open={!!worldRows(map).length}>
          <MapRegions map={map} base={base} update={update} launch={false} />
        </Section>
        </>}
        {pins.length > 1 && (
          <Section name={t('이동 경로')} open={!!map.routes?.length}>
            {map.routes?.map((route, i) => (
              <Section key={i} name={t('연결 {0}', i + 1)}>
                {(['from', 'to'] as const).map((side) => (
                  <SelectControl
                    key={side}
                    label={side === 'from' ? t('출발') : t('도착')}
                    value={String(route[side])}
                    options={pins
                      .map((p, j) => ({ label: `${j + 1}. ${p.label || t('지점')}`, value: String(j) }))
                      .filter((o) => +o.value !== route[side === 'from' ? 'to' : 'from'])}
                    onChange={(v) => update([[[...base, 'routes', i, side], Number(v)]])}
                  />
                ))}
                {field(['routes', i, 'strokeWidth'], 1.5)}
                {field(['routes', i, 'stroke'], map.stroke ?? '#111111')}
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => update([[[...base, 'routes'], map.routes!.filter((_, j) => j !== i)]])}
                >
                  {t('연결 삭제')}
                </Button>
              </Section>
            ))}
            <Button
              variant="secondary"
              size="xs"
              onClick={() =>
                update([
                  [
                    [...base, 'routes'],
                    [...(map.routes ?? []), { from: 0, to: 1 }],
                  ],
                ])
              }
            >
              {t('+ 연결')}
            </Button>
          </Section>
        )}
        <Section name={t('지점과 영역')}>
          <div className="flex gap-2">
            <Button size="xs" variant="secondary" onClick={() => add(false)}>
              {t('+ 지점')}
            </Button>
            <Button size="xs" variant="secondary" onClick={() => add(true)}>
              {t('+ 영역')}
            </Button>
          </div>
          {pins.map((pin, i) => {
            const loc = ['pins', i]
            return (
              <Section key={i} name={pin.label || t('지점 {0}', (i + 1))} open={i === 0}>
                {field([...loc, 'label'])}
                {slider([...loc, 'lon'], t('경도'), [-180, 180, 0.001])}
                {slider([...loc, 'lat'], t('위도'), [-90, 90, 0.001])}
                {slider([...loc, 'dx'], t('라벨 X'), [-100, 100, 0.1], 0)}
                {slider([...loc, 'dy'], t('라벨 Y'), [-100, 100, 0.1], -18)}
                {field([...loc, 'leader'], false)}
                {slider([...loc, 'fontSize'], t('기호 크기'), [1, 160, 0.2], map.fontSize ?? 24)}
                {slider([...loc, 'haloWidth'], t('흰 테두리'), [0, 24, 0.1], 0)}
                {slider([...loc, 'labelAngle'], t('글자 회전'), [-180, 180, 1], 0)}
                {pin.area ? (
                  <>
                    <SelectControl
                      label={t('영역 표현')}
                      value={pin.area.edge ?? 'dashed'}
                      options={Object.entries(edgeNames).map(([value, label]) => ({ value, label }))}
                      onChange={(v) => update([[[...base, ...loc, 'area', 'edge'], v]])}
                    />
                    {field([...loc, 'fill'], pin.area.edge === 'soft' ? '#777777' : 'transparent')}
                    {field([...loc, 'area', 'rx'])}
                    {field([...loc, 'area', 'ry'])}
                    {field([...loc, 'area', 'angle'], 0)}
                  </>
                ) : (
                  <>
                    <SelectControl
                      label={t('지점 모양')}
                      value={pin.symbol ?? 'dot'}
                      options={Object.entries(shapeNames).map(([value, label]) => ({ value, label }))}
                      onChange={(v) => {
                        const symbol = mapGlyphs.find(s => s === v)
                        if (symbol) update([[[...base, ...loc], { ...pin, ...setPointSymbol(map, pin, symbol) }]])
                      }}
                    />
                    {field([...loc, 'radius'], 5)}
                    {pin.symbol === 'capital' && slider([...loc, 'coreRatio'], t('안쪽 점 비율'), [0, 1, 0.01], 0.56)}
                    {field([...loc, 'fill'], map.stroke ?? '#111111')}
                  </>
                )}
                {field([...loc, 'strokeWidth'], pin.area ? 1.8 : pin.symbol === 'capital' ? (pin.radius ?? 5)*0.145 : pin.symbol === 'ring' ? 1.2 : 0)}
                <Button size="xs" variant="secondary" onClick={() => update(removeMapPin(map, base, i))}>
                  {t('삭제')}
                </Button>
              </Section>
            )
          })}
        </Section>
        <Section name={t('도곽')} open={false}>
          {['x', 'y', 'width', 'height'].map((k) => field([k]))}
        </Section>
      </>
    )
  }
  if (m.type === 'table' && m.rows)
    return (
      <>
        <TableOutlet>{table && <Spreadsheet sheet={table} update={update} title={t('표 내용')} />}</TableOutlet>
        <NormalTableControls mark={m as TableMark} base={base} update={update} />
        {!m.tear && !m.pairs && <ChoiceControls key={JSON.stringify(base)} mark={m as TableMark} base={base} update={update} />}
        <Section name={t('표 설정')}>{fields(m, ['type', 'rows', 'columns', 'name','choices','tear','pairs','imprint'])}</Section>
        {m.columns && field(['columns'])}
        <Section name={t('셀 세부 설정')} open={false}>
          {m.rows.map((r: RecordNode, i: number) => (
            <Section key={i} name={t('{0}행', i + 1)} open={i === 0}>
              {r.cells.map((_: unknown, j: number) => field(['rows', i, 'cells', j], undefined, t('{0}열', j + 1)))}
              {fields(r, ['cells'], ['rows', i])}
            </Section>
          ))}
        </Section>
      </>
    )
  if (!id)
    return (
      <>
        <Section name={t('크기')}>
          {m.page ? fields(m.page, [], ['page']) : [field(['width']), field(['height'])]}
          {field(['background'], '#fefefe')}
          {printPage(doc) && <ArtboardOptions doc={doc} update={update} fit={fitPage} />}
        </Section>
        {(doc.page || doc.typography) && <PageTypography typography={doc.typography} update={update} />}
        {m.plot && <Section name={t('그래프 영역')}>{fields(m.plot, [], ['plot'])}</Section>}
        {m.scales && field(['scales'], undefined, t('척도'))}
      </>
    )
  if (m.type === 'barSeries') {
    const select = (key: string, name: string, options: string[], labels: string[]) => (
      <SelectControl
        label={name}
        value={m[key] ?? options[0]}
        options={options.map((value, i) => ({ value, label: labels[i] }))}
        onChange={(v) => update(key === 'orient' ? orientBars(doc, id, v) : [[[...base, key], v]])}
      />
    )
    return (
      <>
        <Section name={t('레이아웃')}>
          {select('orient', t('방향'), ['vertical', 'horizontal'], [t('세로'), t('가로')])}
          {select('layout', t('배치'), ['stack', 'group'], [t('누적'), t('그룹')])}
          {m.layout === 'group' && m.series.length > 1 && field(['groupGap'], 0, t('막대 간격'))}
        </Section>
        <Section name={t('스타일')}>
          {m.series.map((s: RecordNode, i: number) =>
            field(['series', i, 'fill'], '#ffffff', m.series.length > 1 ? s.field : t('채우기')),
          )}
          {field(['stroke'], '#000000')}
          {field(['strokeWidth'], 1)}
        </Section>
        {source && <DataFields doc={doc} path={source} update={update} />}
        {m.legend && field(['legend'])}
        {m.labels && field(['labels'])}
        <Section name={t('계열 설정')} open={false}>
          {field(['series'])}
          {field(['category'])}
          {field(['valueScale'], undefined, t('값 척도'))}
        </Section>
      </>
    )
  }
  if (fixedPrimitive(m)) return <PrimitiveControls mark={m} base={base} update={update} selectPart={selectPart} />
  const phase = m.encode?.update ? 'update' : m.encode?.enter ? 'enter' : ''
  const enc = m.encode?.[phase]
  const native = ['text', 'rule', 'rect', 'symbol', 'line', 'arc', 'area'].includes(m.type)
  const defaults: RecordNode = native
    ? {
        ...(m.type === 'text' ? { fontSize: 11, align: 'left' } : {}),
        ...(!['rule', 'line'].includes(m.type) ? { fill: '#000000' } : {}),
        ...(m.type !== 'text' ? { stroke: '#000000', strokeWidth: 1 } : {}),
        opacity: 1,
      }
    : {}
  const shared = [
    'plotAxis',
    'plotGuide',
    'plotSeries',
    'plotFrame',
    'interval',
    'timeline',
    'plateauSeries',
  ].includes(m.type)
    ? node(doc, scope).plot
    : undefined
  return (
    <>
      {source && <DataFields doc={doc} path={source} update={update} />}
      {m.type === 'group' &&
        m.data?.map((d: RecordNode, i: number) =>
          Array.isArray(d.values) ? (
            <DataFields key={i} doc={doc} path={[...base, 'data', i]} update={update} />
          ) : null,
        )}
      {enc &&
        encodingGroups(Object.keys({ ...enc, ...defaults })).map(([name, keys]) => (
          <Section name={name} key={name}>
            {keys.map((k) =>
              k in enc
                ? field(['encode', phase, k])
                : field(['encode', phase, k, 'value'], defaults[k], title(k), k),
            )}
          </Section>
        ))}
      {m.plot && <Section name={t('그래프 영역')}>{fields(m.plot, [], ['plot'])}</Section>}
      {Object.keys(m).some((k) => !['marks', 'type', 'encode', 'from', 'data', 'plot', 'name'].includes(k)) && (
        <Section name={t('세부 설정')}>
          {fields(m, ['marks', 'type', 'encode', 'from', 'data', 'plot', 'name'])}
        </Section>
      )}
      {shared && (
        <Section name={t('공유 그래프 영역')}>
          {Object.keys(shared).map((k) => (
            <Field key={k} doc={doc} path={[...markPath(scope), 'plot', k]} update={update} />
          ))}
        </Section>
      )}
    </>
  )
}
export function Inspector({
  arrange,
  fitDialogue,
  toggleFrame,
  sizing,
  memory,
  fitPage,
  doc: source,
  previews,
  id,
  update,
  action,
  focusPart,
  focusWire,
  drawWire,
  selectPart,
}: PartActions & {
  arrange?: () => void
  toggleFrame?: () => void
  sizing?: SelectionTools['sizing']
  memory: PanelMemory
  doc: Document
  previews: Previews
  id: string
  update: Update
  action: (cmd: string) => void
}) {
  const doc = usePreview(previews, source, id)?.doc ?? source
  const parameters = useMemo(() => figureParameters(doc), [doc])
  const selectedPart = focusPart
  const hasData = offersDataTab(doc, id)
  const [dataRequested, set] = useState(
    () => !!memory.data?.active && memory.data.id === id && memory.data.focus === focusPart,
  )
  const dataTab = hasData && dataRequested && !sizing?.single
  useLayoutEffect(() => {
    const changed = memory.data?.id !== id || memory.data.focus !== focusPart
    if (!hasData || (focusPart && changed)) set(false)
    memory.data = { id, focus: focusPart, active: dataTab }
  }, [hasData, id, focusPart, dataTab, memory])
  useLayoutEffect(() => {
    if (sizing?.single) set(false)
  }, [sizing?.single])
  const m = node(doc, id)
  if (
    !focusPart &&
    m.type === 'drawingGuide' &&
    m.annotations?.length === 1 &&
    !m.guides?.length &&
    !m.angles?.length &&
    !m.formula
  )
    focusPart = 'annotation:0'
  const selectionKey = JSON.stringify([id, m.type, focusPart])
  const pages = useMemo(
    () => memory.inspector?.key === selectionKey ? memory.inspector : inspectorPages(selectionKey),
    [memory, selectionKey],
  )
  useLayoutEffect(() => {
    memory.inspector = pages
  }, [memory, pages])
  const science = scienceKind(m.type) && !dataTab ? (m as ScienceMark) : undefined
  const showNote = science && annotationIndex(science, focusPart) >= 0
  return (
    <PropertyPanel
      key={JSON.stringify([selectionKey, dataTab, sizing?.single])}
      page={sizing?.single ? undefined : dataTab ? pages.data : pages.properties}
      pendingText={pages.pendingText}
    >
      <InspectorHeader
        {...{ doc, id, dataTab, hasData, focusWire, action, arrange, toggleFrame }}
        focusPart={selectedPart}
        resize={!!sizing?.single}
        clear={() => selectPart('')}
        switchTab={(data) => {
          if (sizing?.single) toggleFrame?.()
          set(data)
        }}
      />
      <div className="scroll">
        {!dataTab && !sizing?.single && parameters.length > 0 && (
          <Section name={t('도판 변수')} summary={t('{0}개', parameters.length)}>
            {doc.description && <p className="science-help">{doc.description}</p>}
            {parameters.map(({ key, path, label, value, options, bounds }) =>
              options ? (
                <SelectControl key={key} label={label} value={String(value)} options={options}
                  onChange={(next) => update([[path, next]])} />
              ) : (
                <Field key={key} doc={doc} path={path} field={key} name={label} update={update} bounds={bounds} />
              ),
            )}
          </Section>
        )}
        {m.imprint && !dataTab && <ImprintControl id={id} imprint={m.imprint} update={update} />}
        {isLinked(m) && !dataTab && <LinkedProperties key={id} mark={m} id={id} update={update} />}
        {sizing && !dataTab && <SelectionSize plan={sizing} update={update} />}
        {id && !dataTab && !sizing?.single && <LayerBlend doc={doc} ids={[id]} update={update} />}
        {m.type === 'image' && asPlate(m) && (
          <Section name={t('그림 위에 그리기')}>
            <OpenIllustration mark={m} base={markPath(id)} />
          </Section>
        )}
        {!showNote && (!sizing || dataTab || chartPanels(m)) && (
          <Controls {...{ doc, id, update, fitPage, dataTab, focusPart, drawWire, selectPart, fitDialogue }} />
        )}
        {science && !sizing?.single && (
          <AnnotationControls
            mark={science}
            base={markPath(id)}
            center={{
              x: (doc.page?.width ?? (typeof doc.width === 'number' ? doc.width : 660)) / 2,
              y: (doc.page?.height ?? (typeof doc.height === 'number' ? doc.height : 353)) / 2,
            }}
            {...{ update, dataTab, focusPart, selectPart }}
          />
        )}
      </div>
    </PropertyPanel>
  )
}
