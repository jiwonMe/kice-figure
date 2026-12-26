import { t } from '../src/i18n/index'
import {pairGrid} from '../src/charts/table/pair-edit'
import {choiceGrid} from '../src/charts/choices/edit'
import { linkedObject } from '../src/authoring/custom/object'
import { experimentFor, initialLab, type LabAsset } from '../src/integrated/catalog'
import { laboratoryObject, roadObject } from '../src/integrated/linked'
import { partFor, makePart, type PartAsset } from '../src/integrated/parts'
import { linkedPresets, isLinkedPreset, type LinkedPreset } from '../src/authoring/custom/examples'
import {probabilityTable} from '../src/probability/distribution'
import {isSectionPreset,makeSection,type SectionPreset} from '../src/math/sections/presets'
import {isKitPreset,makeKit,type KitPreset} from '../src/probability/presets'
import {isMathAsset,placeMathAsset,type MathAsset} from '../src/math/library'
import {isMathPreset,mathMark,mathPresets,type MathPreset} from '../src/math/presets'
import {switchGrid} from '../src/maps/coordinate-grid'
import {fieldTripSheet} from '../src/maps/sheets/preset'
import {finnoKoreanMap} from '../src/maps/finno-korean'
import {capitalDistrict,capitalComparison,commuterPlot} from '../src/maps/capital-comparison'
import {windMap} from '../src/maps/wind/preset'
import {makeRouteStrip} from '../src/diagrams/route-strip/presets'
import {makeProfile} from '../src/earth/profile/presets'
import {makeSeismicMap,makeSeismicSection} from '../src/earth/seismic/presets'
import {makeGridMap} from '../src/maps/grid/presets'
import {makeIsoline} from '../src/earth/isoline/presets'
import {makeSedimentSurface} from '../src/earth/sediment-surface-edit'
import {makeSedimentBlock} from '../src/earth/sediment-block-edit'
import {makeShareColumn} from '../src/charts/column-share'
import {makeRadar} from '../src/charts/radar-edit'
import {makeNewsClip} from '../src/diagrams/news/preset'
import {makeExamDialogue,makeReadingPassage} from '../src/diagrams/exam-dialogue-edit'
import {makeBubble} from '../src/charts/bubble-edit'
import {makeSpinner} from '../src/diagrams/spinner/geometry'
import {makePresenter} from '../src/diagrams/presenter/geometry'
import type {PresenterPose} from '../src/diagrams/presenter/types'
import {makeExamPaper} from '../src/diagrams/exam-paper-edit'
import {makePlanSheet} from '../src/diagrams/plan-sheet'
import {rainPanels,siteClimates} from '../src/charts/comparison-presets'
import {makeMonthly,makeClimateDelta,makeAnnual,makeGrouped,makeClimate,makeDemographic,makeComposition} from '../src/charts/combo-presets'
import {makeCombo} from '../src/charts/combo-edit'
import {makeExamCard} from '../src/diagrams/card-layout'
import {makeMapLegend} from '../src/maps/map-key'
import {makeStrata} from '../src/earth/strata-edit'
import {makeTrajectory} from '../src/physics/mechanics/trajectory-edit'
import {makeNumberLine} from '../src/charts/number-line-edit'
import {makeColumn} from '../src/charts/column-edit'
import {isPiece,makePiece,type Piece} from '../src/apparatus/piece-compose'
import {critiqueFlow,critiqueKey} from '../src/diagrams/critique'
import {decisionFlow,decisionKey} from '../src/diagrams/decision'
import {makeFlow,makeFlowCycle,makeDivision} from '../src/diagrams/flow-edit'
import {makeLattice} from '../src/chemistry/lattice-presets'
import {makeTetra} from '../src/earth/tetra-edit'
import {makeRadial} from '../src/charts/radial-edit'
import {makeCloud} from '../src/chemistry/cloud-edit'
import {makeSpin} from '../src/chemistry/spin-edit'
import {makeParticle} from '../src/chemistry/particle-edit'
import {makePeriod} from '../src/earth/period-edit'
import {makeNatural} from '../src/earth/natural-edit'
import {makeWaterMolecule,makeWaterNetwork} from '../src/chemistry/water'
import {makeGlass,makeCalorimeter} from '../src/apparatus/glass-edit'
import {makeWind} from '../src/earth/wind-edit'
import {makeGuide} from '../src/drawing/guide-edit'
import {makeIncline} from '../src/physics/mechanics/incline-edit'
import {makeCrystal} from '../src/chemistry/crystal-edit'
import {makeReadingStrip,makeIntervalStrip} from '../src/diagrams/strip-edit'
import {makeChromosomeSet} from '../src/biology/chromosome-edit'
import {makeLocus,makeSarcomere,makeClade} from '../src/biology/living-edit'
import {makeNerveDiagram} from '../src/biology/nerve-edit'
import {makePendulum} from '../src/physics/mechanics/pendulum-edit'
import {initialRoad} from '../src/integrated/road'
import {makeCar} from '../src/physics/suspension/vehicle'
import {makeRailCircuit} from '../src/physics/electricity/rail-edit'
import {makeDeviationPlot} from '../src/charts/signal-crossing'
import {makeElevationProfile} from '../src/charts/elevation/profile'
import {makePhaseBoundary,makeReactionPath,makeVaporPressure,makeWaterDensity} from '../src/charts/chemistry'
import {makeRainPlot} from '../src/charts/rainfall'
import {makeQuadrantPlot} from '../src/charts/plot-table'
import {makeStepPlot} from '../src/charts/signal-steps'
import {makeSignalPlot} from '../src/charts/signal-edit'
import {makeInductionLoop} from '../src/physics/electricity/induction-edit'
import {makeFieldLines} from '../src/physics/electricity/flux-presets'
import type { ScienceKind } from './science-catalog'
import type { FigureMark, FigureGroupMark } from '../src/types'
import { primitive, round, type PrimitiveTool } from './model'

export type ObjectKind =
  | LabAsset
  | PartAsset
  | MathPreset
  | MathAsset
  | SectionPreset
  | KitPreset
  | Piece
  | Exclude<ScienceKind, 'bitmapPlate'>
  | PrimitiveTool
  | LinkedPreset
  | 'worldMap'
  | 'finnoKoreanMap'
  | 'coordinateGrid'
  | 'koreaMap'
  | 'table'
  | 'crossTable'
  | 'pairGrid'
  | 'choiceGrid'
  | 'normalTable'
  | 'distributionTable'
  | 'terrainMap'
  | 'pressureMap'
  | 'studyAreas'
  | 'fieldTripSheet' | 'capitalComparison' | 'capitalDistrict' | 'commuterPlot'
  | 'windMap'
  | 'sectionLegend'
  | 'directRoute'
  | 'compareRoutes'
  | 'routeHub'
  | 'profileLevels'
  | 'flatProfile'
  | 'seismicPair'
  | 'seismicCandidates'
  | 'seismicStations'
  | 'emptyGridMap'
  | 'emptyField'
  | 'crackSample'
  | 'rippleSample'
  | 'dishPair'
  | 'shareChart'
  | 'rainPanels'
  | 'readingPassage'
  | 'planSheet'
  | 'siteClimates'
  | 'monthlyChart'
  | 'climateDelta'
  | 'annualChart'
  | 'groupedChart'
  | 'climateChart'
  | 'demographicChart'
  | 'compositionChart'
  | 'bars'
  | 'lineChart'
  | 'scatter'
  | 'divisionTree'
  | 'mapLegend'
  | 'decisionFlow'
  | 'decisionKey'
  | 'critiqueFlow'
  | 'critiqueKey'
  | 'flowCycle'
  | 'quadrantPlot'
  | 'deviationPlot'
  | 'rainPlot'
  | 'elevationProfile'
  | 'phaseBoundary'
  | 'vaporPressure'
  | 'waterMolecule'
  | 'waterNetwork'
  | 'waterDensity'
  | 'calorimeter'
  | 'reactionPath'
  | 'stepPlot'
  | 'beakers'
  | 'readingStrip'
  | 'eventTimeline'
  | 'soundExperiment'
  | 'examCar'
  | 'scaleExperiment'
  | 'chargedBodies'
  | 'magneticMoments'
  | 'pulleyExperiment'
  | 'fraction'
  | 'circuit'
export type Insert = (kind: ObjectKind | 'image' | 'bitmapPlate', at?:{x:number;y:number},separate?:boolean,pose?:PresenterPose) => void

// Keep dataset and scale names local to each chart so copies remain independent.
function chart(
  kind: 'bars' | 'lineChart' | 'scatter',
  x: number,
  y: number,
  width: number,
  height: number,
): FigureGroupMark {
  const bars = kind === 'bars'
  const fontSize = round(Math.min(width / 18, height / 12))
  const horizontal = { scale: 'horizontal', field: 'category' }
  const labels = () => ({ encode: { fontSize: { value: fontSize } }, gap: round(fontSize * 0.4) })
  const values = [40, 70, 55, 90].map((amount, i) => ({
    category: bars ? ['가', '나', '다', '라'][i] : i + 1,
    amount,
  }))
  return {
    type: 'group',
    encode: {
      update: {
        x: { value: x },
        y: { value: y },
        width: { value: width },
        height: { value: height },
        fill: { value: 'transparent' },
      },
    },
    plot: { left: 2.3 * fontSize, top: fontSize, right: width - fontSize, bottom: height - 1.8 * fontSize },
    data: [{ name: 'observations', values }],
    scales: [
      bars
        ? {
            name: 'horizontal',
            type: 'band',
            domain: { data: 'observations', field: 'category' },
            range: 'plotX',
            padding: 0.4,
          }
        : { name: 'horizontal', type: 'linear', domain: [0, 5], range: 'plotX' },
      { name: 'vertical', type: 'linear', domain: [0, 100], range: 'plotY' },
    ],
    marks: [
      { type: 'plotAxis', orient: 'bottom' },
      { type: 'plotAxis', orient: 'left' },
      {
        type: 'plotGuide',
        scale: 'vertical',
        orient: 'left',
        step: 20,
        parts: { labels: labels(), ticks: { size: fontSize * 0.35 } },
      },
      {
        type: 'plotGuide',
        scale: 'horizontal',
        orient: 'bottom',
        values: bars ? 'domain' : [1, 2, 3, 4],
        parts: { labels: labels() },
      },
      bars
        ? {
            type: 'barSeries',
            from: { data: 'observations' },
            category: horizontal,
            valueScale: 'vertical',
            layout: 'group',
            series: [{ field: 'amount', fill: '#858585' }],
            stroke: '#333333',
            strokeWidth: 0.7,
          }
        : {
            type: 'plotSeries',
            from: { data: 'observations' },
            x: horizontal,
            y: { scale: 'vertical', field: 'amount' },
            points: { encode: { size: { value: fontSize ** 2 * 0.38 }, fill: { value: '#222222' } } },
            ...(kind === 'lineChart' && {
              line: { encode: { strokeWidth: { value: 1.4 }, stroke: { value: '#222222' } } },
            }),
          },
    ],
  }
}

// Use the centre of the artboard, with a small stagger for repeated insertions.
export function createObject(
  kind: ObjectKind,
  page: { width: number; height: number },
  count: number,
  at?: { x: number; y: number },
  pose?: PresenterPose,
): FigureMark {
  const unit = Math.min(page.width / 660, page.height / 353)
  const size = (n: number) => round(n * unit)
  const shift = size(14 * (count % 5))
  const cx = round(at?.x ?? page.width / 2 + shift),
    cy = round(at?.y ?? page.height / 2 + shift)
  const frame = (w: number, h: number) => ({
    x: round(cx - size(w) / 2),
    y: round(cy - size(h) / 2),
    width: size(w),
    height: size(h),
  })
  if(isSectionPreset(kind))return makeSection(kind,cx,cy,unit)
  if(isKitPreset(kind))return makeKit(kind,cx,cy,unit)
  if(isMathAsset(kind))return placeMathAsset(kind,cx,cy,unit)
  if(isMathPreset(kind))return mathMark(mathPresets[kind].dsl,cx,cy,unit)
  if(isPiece(kind))return makePiece(kind,cx,cy,unit)
  const experiment = experimentFor(kind)
  if (experiment) return laboratoryObject(initialLab(experiment), at, page)
  const component = partFor(kind)
  if (component) return makePart(component, cx, cy, unit)
  if (isLinkedPreset(kind)) return linkedObject(linkedPresets[kind], { x: cx, y: cy }, page).mark
  switch (kind) {
    case 'energyLevels':
      return {type:kind,x:cx-size(128),y:cy-size(133),width:size(254),height:size(268),fontSize:size(20),
        title:{text:'에너지'},levels:[
          {id:'E4',n:4,y:size(38),energy:{text:'*E*_4'}},{id:'E3',n:3,y:size(81),energy:{text:'*E*_3'}},
          {id:'E2',n:2,y:size(139),energy:{text:'*E*_2'}},{id:'E1',n:1,y:size(240),energy:{text:'*E*_1'}}],
        transitions:[
         {id:'a',from:'E4',to:'E1',x:size(40),label:{text:'a'}},
         {id:'b',from:'E1',to:'E2',x:size(103),label:{text:'b'}},
         {id:'c',from:'E3',to:'E2',x:size(173),label:{text:'c',dx:-size(13)},photon:{label:{text:'*f*_c'}}}
        ]}
    case 'spectrum':
      return {type:kind,x:cx-size(167),y:cy-size(72),width:size(347),min:400,max:700,step:1,
        fontSize:size(18),lineWidth:size(3),references:[{id:'R',at:530,arrow:true,label:{text:'기준 파장  *λ*_0'}}],
        rows:[
         {id:'A',y:0,height:size(38),label:{text:'A'},lines:[{id:'a',at:603,separation:{reference:'R',label:{text:'Δ*λ*_1'}}}]},
         {id:'B',y:size(62),height:size(38),label:{text:'B'},lines:[{id:'b',at:'R'}]},
         {id:'C',y:size(124),height:size(38),label:{text:'C'},lines:[{id:'c',at:458,separation:{reference:'R',label:{text:'Δ*λ*_2'}}}]}
        ],ticks:[{at:400},{at:500},{at:600},{at:700}],title:{text:'파장(nm)'}}
    case 'soundExperiment':
      return {type:'motionTrack',x:cx-size(219),y:cy+size(52),size:size(40),length:size(438),fontSize:size(22),
        bodies:[{id:'S',shape:'speaker',at:size(72),width:size(43),height:size(87),sound:{facing:'right',mount:'wheels',
          aperture:size(34),waves:{count:3,pitch:size(13)}},title:{text:'음원'},arrow:{length:size(48),offset:size(32),label:{text:'*v*'}}},
          {id:'P',shape:'soundMeter',at:size(368),width:size(42),height:size(87),sound:{facing:'left',mount:'stand',aperture:size(34)},
            title:{text:'음파 측정기'}}],
        guides:[{kind:'dimension',from:{body:'S',edge:'bottom'},to:{body:'P',edge:'bottom'},baseline:size(26),label:'*d*',dy:0}]}
    case 'motionTrack':
      return {type:kind,x:cx-size(224),y:cy+size(38),length:size(448),size:size(46),fontSize:size(20),
        bodies:[
          {id:'A',at:size(61),title:{text:'A'},label:{text:'*m*'},arrow:{length:size(58),label:{text:'2*v*'}}},
          {id:'B',at:size(210),title:{text:'B'},label:{text:'2*m*'}},
          {id:'C',at:size(340),shape:'ball',title:{text:'C'},label:{text:'*m*'},fill:'#e5e5e5',arrow:{length:-size(40),label:{text:'*v*'}}}
        ],surface:{text:'수평면'},walls:[{side:'right',width:size(30),height:size(92),label:{text:'벽'}}],
        intervals:[{from:size(122),to:size(177),thickness:size(10),label:{text:'마찰 구간'}}]}
    case 'rayDiagram':
      return {type:kind,x:cx,y:cy,fontSize:size(21),strokeWidth:size(1.2),
       nodes:[{id:'L',x:-size(184),y:0},{id:'R',x:size(184),y:0},
        {id:'P',x:-size(128),y:-size(104),label:{text:'P',dx:-size(14),dy:-size(4)}},
        {id:'O',on:'AB',at:.5,normal:{forward:size(110),backward:size(110)}},
        {id:'Q',x:size(56),y:size(108)},{id:'S',x:size(128),y:-size(104)}],
       boundaries:[{id:'AB',kind:'line',from:'L',to:'R'}],
       media:[{id:'B',polygon:['L','R',{x:size(184),y:size(120)},{x:-size(184),y:size(120)}],
        fill:'#e4e4e4',label:{text:'B',dx:-size(160),dy:-size(34)}}],
       rays:[{id:'P',via:['P','O','Q']},{id:'S',via:['O','S']}],
       angles:[{at:'O',from:'P',to:{normal:1},radius:size(32),label:'*θ*_1'},
         {at:'O',from:'Q',to:{normal:-1},radius:size(39),label:'*θ*_2'}],
       annotations:[{x:-size(160),y:-size(26),text:'A',fontSize:size(21)}]}
    case 'opticalBench':
      return {type:kind,x:cx-size(232),y:cy,length:size(464),fontSize:size(20),
       axis:{label:{text:'광축',dx:-size(23)}},
       parts:[
        {id:'L',kind:'lens',at:size(223),width:size(21),height:size(170),centerLine:'both',label:{text:'볼록 렌즈',dy:-size(104)}},
        {id:'P',kind:'object',at:size(63),height:size(53),label:{text:'물체',dy:-size(70)}}
       ],
       construction:{lens:'L',object:'P',focalLength:size(70),imageLabel:{text:'상'}}}
    case 'fringePattern':
      return {type:kind,x:cx-size(178),y:cy-size(39),width:size(356),height:size(78),period:size(88),fontSize:size(22),
        samples:[{id:'O',at:0,label:{text:'O'},halo:size(3)},{id:'P',at:1,label:{text:'P'},halo:size(3)}],
        measure:{start:0,baseline:size(70),label:{text:'Δ*x*',dy:size(19)}}}
    case 'wavefronts':
      return {type:kind,x:cx-size(190),y:cy-size(105),width:size(380),height:size(210),fontSize:size(20),strokeWidth:size(1.2),
        sources:[{id:'S1',kind:'circular',x:size(109),y:size(105),count:6,wavelength:size(81),dot:size(3.4),label:{text:'S_1',dx:-size(16),dy:0,haloWidth:size(3)}},
          {id:'S2',kind:'circular',x:size(271),y:size(105),count:6,wavelength:size(81),dot:size(3.4),first:'trough',label:{text:'S_2',dx:size(16),dy:0,haloWidth:size(3)}}],
        points:[{id:'P',at:{source:'S1',front:2,meet:{source:'S2',front:2}},dot:size(3.5),label:{text:'P',dx:-size(14),dy:size(3),haloWidth:size(3)}}],
        legend:{x:size(220),y:size(229),length:size(24),fontSize:size(18)}}
    case 'oceanWave':
      return {type:kind,x:cx-size(240),y:cy-size(36),width:size(480),depth:size(155),wavelength:size(236),
        crest:size(80),amplitude:size(25),drift:size(9),fontSize:size(18),water:'#e4e4e4',land:'#b2b2b2',
        travel:{x:size(138),y:-size(49),length:size(136),label:{text:'파의 진행 방향'}},
        bottom:[{x:0,y:size(126),out:{x:size(240),y:0}},{x:size(480),y:size(34),in:{x:-size(128),y:0}}],
        particles:[{id:'P',phase:0,rx:size(33),label:{text:'P',dx:-size(14),dy:-size(14)},arrow:{angle:72,sweep:-72}},
          {id:'Q',phase:.5,rx:size(33),label:{text:'Q',dy:size(16)}}],
        stations:[{id:'A',at:size(382),label:{text:'A'},on:'surface',depth:{label:{text:'*h*',dx:-size(16)}}}]}
    case 'statePath':
      return {type:kind,x:cx-size(146),y:cy+size(124),xUnit:size(80),yUnit:size(58),fontSize:size(21),strokeWidth:size(2.2),
        xAxis:{length:size(321),title:{text:'부피'},breakAt:size(25)},yAxis:{length:size(261),title:{text:'압력'},breakAt:size(24)},
        origin:{text:'0'},points:[
          {id:'A',x:1,y:2,label:{text:'A',dx:-size(16),dy:0},xGuide:{label:{text:'*V*_0'}},yGuide:{label:{text:'2*P*_0'}}},
          {id:'B',x:'A',y:4,label:{text:'B',dx:-size(16),dy:0}},
          {id:'C',x:3,y:1.55,label:{text:'C',dx:size(16),dy:0}},
          {id:'D',x:'C',y:1,label:{text:'D',dx:size(16),dy:0},xGuide:{label:{text:'3*V*_0'}}}],
        paths:[{id:'AB',from:'A',to:'B'},{id:'BC',from:'B',to:'C',out:{x:size(42),y:size(76)},in:{x:-size(72),y:-size(26)}},
          {id:'CD',from:'C',to:'D'},{id:'DA',from:'D',to:'A',out:{x:-size(68),y:-size(10)},in:{x:size(39),y:size(27)}}]}
    case 'chargedBodies':
      return {type:'apparatusScene',x:cx,y:cy,fontSize:size(21),strokeWidth:size(1.06),units:[
        {kind:'floor',id:'floor',x:-size(13),y:size(94),width:size(166),height:size(10)},
        {kind:'metalSphere',id:'A',x:-size(36),y:0,width:size(51),height:size(135),support:'floor',
          label:{text:'A'},charge:{sign:'positive',count:5,size:size(12),spacing:size(11)}},
        {kind:'chargingRod',id:'P',x:-size(189),y:-size(25),width:size(96),height:size(14),angle:14,
          fill:'#ddd',charge:{sign:'negative',count:8,size:size(11)},label:{text:'P',dy:-size(38)}},
        {kind:'chargingRod',id:'Q',x:size(172),y:size(51),width:size(158),height:size(5),angle:117,fill:'white'},
        {kind:'metalSphere',id:'B',x:0,y:size(66),width:size(43),height:size(43),support:'Q',
          hang:{at:'hook',label:{text:'실',leader:true,dx:-size(36),dy:-size(24)}},label:{text:'B'}}
      ]}
    case 'magneticMoments':
      return {type:'fieldDiagram',x:cx,y:cy+size(70),unit:size(65),fontSize:size(22),points:[],regions:[
        {x:-1.52,y:0,width:3.04,height:3.04,fill:'#e6e6e6',direction:'moments',columns:3,rows:3,
          moments:[111,90,68,110,90,70,113,90,69],symbolSize:size(31),border:'none',label:'자성체 A',dy:-size(122)},
        {x:-.94,y:-.79,width:1.88,height:.61,fill:'#bbb',border:'solid',label:'S'}]}
    case 'scaleExperiment':
      return {type:'apparatusScene',x:cx,y:cy+size(135),fontSize:size(20),strokeWidth:size(1.1),units:[
        {id:'floor',kind:'floor',x:0,y:size(10),width:size(368),height:size(10),
          label:{text:'수평면',dx:size(115),dy:size(18)}},
        {id:'stand',kind:'stand',support:'floor',x:size(107),y:0,width:size(168),height:size(282),
          stand:{altitude:size(268),reach:size(120),foot:size(56)}},
        {id:'gauge',kind:'springScale',support:'stand',hang:{at:'hook'},x:0,y:size(19),width:size(20),height:size(58),
          gauge:{extension:size(11)},label:{text:'용수철저울',dx:-size(76),dy:0,leader:true}},
        {id:'A',kind:'magnet',support:'gauge',hang:{at:'hook'},x:0,y:size(15),width:size(74),height:size(38),
          magnet:{first:'N',fontSize:size(15)},cylinder:{arc:size(6)},label:{text:'A',dx:-size(55),dy:0}},
        {id:'scale',kind:'scale',support:'floor',x:-size(13),y:0,width:size(134),height:size(47),
          scale:{buttons:1,screen:.51,reading:{text:'1.00 N',fontSize:size(19)}}},
        {id:'B',kind:'magnet',support:'scale',x:0,y:0,width:size(96),height:size(34),
          magnet:{first:'S',fontSize:size(15)},cylinder:{arc:size(7)},label:{text:'B',dx:-size(65),dy:0}}]}
    case 'pulleyExperiment':
      return {type:'apparatusScene',x:cx,y:cy-size(136),fontSize:size(21),strokeWidth:size(1.1),units:[
        {id:'roof',kind:'ceiling',x:0,y:0,width:size(286),height:size(13),fill:'#ddd'},
        {id:'P',kind:'pulley',support:'roof',hang:{at:'hook'},coupled:true,x:0,y:0,width:size(86),height:size(86)},
        {id:'A',kind:'load',support:'P',hang:{at:'leftRope',label:{text:'실',dx:-size(19),dy:0}},x:0,y:size(122),
          width:size(60),height:size(44),label:{text:'A'}},
        {id:'B',kind:'load',support:'P',hang:{at:'rightRope'},x:0,y:size(57),width:size(60),height:size(44),
          label:{text:'B'}},
        {id:'C',kind:'load',support:'B',hang:{at:'hook',kind:'spring',radius:size(14),coils:6,label:{text:'S'}},
          x:0,y:size(93),width:size(60),height:size(44),label:{text:'C'}}]}
    case 'apparatusScene':
      return {type:kind,x:cx,y:cy+size(54),fontSize:size(20),strokeWidth:size(1.1),units:[
        {id:'table',kind:'bench',x:0,y:size(24),width:size(472),height:size(10),depth:{x:size(48),y:-size(110)},legs:size(46)},
        {id:'cart',kind:'cart',support:'table',x:-size(164),y:size(19),width:size(62),height:size(30),depth:{x:size(16),y:-size(12)}},
        {id:'source',kind:'speaker',support:'cart',x:-size(6),y:size(4),width:size(39),height:size(53),
          depth:{x:size(16),y:-size(13)},face:'side',grille:true,label:{text:'음파 발생기',dx:-size(20),dy:-size(72),leader:true},
          waves:{count:4,pitch:size(10),radius:size(18),gap:size(24),spread:34}},
        {id:'mic',kind:'microphone',support:'table',x:-size(7),y:size(7),width:size(67),height:size(60),angle:158,
          label:{text:'음파 측정기',dx:size(3),dy:-size(71),leader:true}},
        {id:'pc',kind:'laptop',support:'table',x:size(106),y:size(11),width:size(80),height:size(62),depth:{x:size(32),y:-size(24)},
          skew:size(9),display:'wave'}],
        cables:[{id:'lead',from:{unit:'mic',pin:'jack'},to:{unit:'pc',pin:'jack'},
          out:{x:size(57),y:size(33)},in:{x:-size(46),y:-size(25)}}]}
    case 'contourDrawing':
      return {type:kind,x:cx,y:cy,fontSize:size(19),strokeWidth:size(1.3),shapes:[
          {id:'water',title:'물',closed:true,fill:'#ddd',endFill:'#f8f8f8',knots:[
            {x:-size(165),y:-size(30),out:{x:size(123),y:-size(32)}},
            {x:size(165),y:-size(30),in:{x:-size(150),y:size(42)}},{x:size(165),y:size(116)},{x:-size(165),y:size(116)}]},
          {id:'rock',title:'암석',closed:true,fill:'#ccc',endFill:'#888',knots:[
            {x:-size(111),y:size(115),out:{x:size(11),y:-size(20)}},
            {x:-size(73),y:size(42),in:{x:-size(24),y:size(16)},out:{x:size(50),y:-size(28)}},
            {x:size(9),y:size(61),in:{x:-size(28),y:-size(18)},out:{x:size(16),y:size(9)}},
            {x:size(60),y:size(115),in:{x:-size(12),y:-size(10)}}]},
          {id:'crest',title:'물결',strokeWidth:size(1.4),knots:[
            {x:-size(133),y:-size(49),out:{x:size(72),y:-size(26)}},
            {x:size(88),y:-size(50),in:{x:-size(63),y:size(26)}}]}]}
    case 'manometer':
      return {type:kind,x:cx,y:cy+size(45),fontSize:size(22),strokeWidth:size(1.2),
        tubes:[{id:'U',x:0,y:0,span:size(129),bore:size(10),coupled:true,
          left:{height:size(170),level:size(55),link:{flask:'A',valve:'clamp'}},
          right:{height:size(170),level:size(112),link:{flask:'B',valve:'clamp'}},
          label:{text:'수은',leader:true,dy:size(31)}}],
        flasks:[-1,1].map((sign,i)=>({id:i?'B':'A',kind:'bulb',x:sign*size(165),y:0,width:size(126),neck:size(64),
          level:.38,gas:{text:(i?'B':'A')+'(*g*)'},liquid:{text:(i?'B':'A')+'(*l*)'}})),
        guides:[{kind:'dimension',from:{tube:'U',at:'left'},to:{tube:'U',at:'right'},axis:'y',
          baseline:0,dx:-size(14),dash:[size(5),size(3)],label:'*h*',extension:size(8)}]}
    case 'fieldLines':
      return makeFieldLines('opposite',cx,cy,1.45*unit)
    case 'inductionLoop':
      return makeInductionLoop(cx,cy,unit)
    case 'examCard':return makeExamCard(cx,cy,unit)
    case 'symbolLegend':
      return {type:kind,x:cx-137*unit,y:cy-16*unit,fontSize:18*unit,indent:29*unit,spacing:10*unit,
        entries:[{id:'K1',symbol:'dot',text:'종이면에서 나오는 방향'},{id:'K2',symbol:'cross',text:'종이면으로 들어가는 방향'}]}
    case 'deviationPlot':return makeDeviationPlot(cx,cy,unit)
    case 'waterDensity':return makeWaterDensity(cx,cy,unit)
    case 'vaporPressure':return makeVaporPressure(cx,cy,unit)
    case 'elevationProfile':return makeElevationProfile(cx,cy,unit)
    case 'phaseBoundary':return makePhaseBoundary(cx,cy,unit)
    case 'reactionPath':return makeReactionPath(cx,cy,unit)
    case 'rainPlot':return makeRainPlot(cx,cy,unit)
    case 'quadrantPlot':return makeQuadrantPlot(cx,cy,unit)
    case 'stepPlot':return makeStepPlot(cx,cy,unit)
    case 'signalPlot':
      return makeSignalPlot(cx,cy,unit)
    case 'railCircuit':
      return makeRailCircuit(cx,cy,unit)
    case 'suspensionLab':
      return roadObject(initialRoad(), at, page)
    case 'examCar':
      return makeCar(cx,cy,unit)
    case 'pendulum':
      return makePendulum(cx,cy,unit)
    case 'nerveDiagram':
      return makeNerveDiagram(cx,cy,unit)
    case 'chromosomeSet':
      return makeChromosomeSet(cx,cy,unit)
    case 'readingStrip':return makeReadingStrip(cx,cy,unit)
    case 'eventTimeline':
      return makeIntervalStrip(cx,cy,unit,true)
    case 'intervalStrip':
      return makeIntervalStrip(cx,cy,unit)
    case 'locusTrack':
      return makeLocus(cx,cy,unit)
    case 'sarcomere':
      return makeSarcomere(cx,cy,unit)
    case 'cladogram':
      return makeClade(cx,cy,unit)
    case 'divisionTree':return makeDivision(cx,cy,unit)
    case 'mapLegend':return makeMapLegend(cx,cy,unit)
    case 'decisionFlow':return decisionFlow(cx,cy,unit)
    case 'critiqueFlow':return critiqueFlow(cx,cy,unit)
    case 'critiqueKey':return critiqueKey(cx,cy,unit)
    case 'decisionKey':return decisionKey(cx,cy,unit)
    case 'flowCycle':return makeFlowCycle(cx,cy,unit)
    case 'flowDiagram':
      return makeFlow(cx,cy,unit)
    case 'crystalCell':
      return makeCrystal(cx,cy,unit)
    case 'latticeNetwork':
      return makeLattice(cx,cy,unit)
    case 'tetrahedralNet':
      return makeTetra(cx,cy,unit)
    case 'radialDiagram':
      return makeRadial(cx,cy,unit)
    case 'pointCloud':
      return makeCloud(cx,cy,unit)
    case 'orbitalBoxes':
      return makeSpin(cx,cy,unit)
    case 'waterNetwork': return makeWaterNetwork(cx,cy,unit)
    case 'waterMolecule': return makeWaterMolecule(cx,cy,unit)
    case 'particleScene':
      return makeParticle(cx,cy,unit)
    case 'periodChart':
      return makePeriod(cx,cy,unit)
    case 'naturalSymbols':
      return makeNatural(cx,cy,unit)
    case 'calorimeter': return makeCalorimeter(cx,cy,unit)
    case 'glassware':
      return makeGlass(cx,cy,unit)
    case 'windField':
      return makeWind(cx,cy,unit)
    case 'drawingGuide':
      return makeGuide(cx,cy,unit)
    case 'columnChart':
      return makeColumn(cx,cy,unit)
    case 'numberLine':
      return makeNumberLine(cx,cy,unit)
    case 'trajectory':
      return makeTrajectory(cx,cy,unit)
    case 'strata':
      return makeStrata(cx,cy,unit)
    case 'shareChart': return makeShareColumn(cx,cy,unit)
    case 'rainPanels': return rainPanels(cx,cy,unit)
    case 'siteClimates': return siteClimates(cx,cy,unit)
    case 'monthlyChart': return makeMonthly(cx,cy,unit)
    case 'climateDelta': return makeClimateDelta(cx,cy,unit)
    case 'annualChart': return makeAnnual(cx,cy,unit)
    case 'groupedChart': return makeGrouped(cx,cy,unit)
    case 'climateChart': return makeClimate(cx,cy,unit)
    case 'compositionChart': return makeComposition(cx,cy,unit)
    case 'demographicChart': return makeDemographic(cx,cy,unit)
    case 'comboChart':
      return makeCombo(cx,cy,unit)
    case 'examSpinner': return makeSpinner(cx,cy,unit)
    case 'examPresenter': return makePresenter(cx,cy,unit,pose)
    case 'examPaper':
      return makeExamPaper(cx,cy,unit)
    case 'bubbleChart':
      return makeBubble(cx,cy,unit)
    case 'readingPassage': return makeReadingPassage(cx,cy,unit)
    case 'planSheet': return makePlanSheet(cx,cy,unit)
    case 'newsClip':
      return makeNewsClip(cx,cy,unit)
    case 'examDialogue':
      return makeExamDialogue(cx,cy,unit)
    case 'radarChart':
      return makeRadar(cx,cy,unit)
    case 'routeStrip': case 'sectionLegend': case 'directRoute': case 'compareRoutes': case 'routeHub':
      return makeRouteStrip(cx, cy, unit, kind)
    case 'terrainProfile': case 'profileLevels': case 'flatProfile':
      return makeProfile(cx,cy,unit,kind)
    case 'seismicMap': case 'seismicPair': case 'seismicCandidates': case 'seismicStations':
      return makeSeismicMap(cx,cy,unit,kind)
    case 'seismicSection':
      return makeSeismicSection(cx,cy,unit)
    case 'gridMap': case 'emptyGridMap':
      return makeGridMap(cx,cy,unit,kind==='emptyGridMap')
    case 'studyAreas': case 'emptyField': case 'terrainMap': case 'pressureMap': case 'isolineMap':
      return makeIsoline(cx,cy,unit,kind)
    case 'sedimentBlock':
      return makeSedimentBlock(cx,cy,unit)
    case 'crackSample': return makeSedimentSurface(cx,cy,unit,'cracks')
    case 'rippleSample': return makeSedimentSurface(cx,cy,unit,'ripples')
    case 'dishPair': return makeSedimentSurface(cx,cy,unit,'pair')
    case 'sedimentSurface':
      return makeSedimentSurface(cx,cy,unit)
    case 'inclineTrack':
      return makeIncline(cx,cy,unit)
    case 'fieldDiagram':
      return {type:kind,x:cx,y:cy+size(38),unit:size(71),fontSize:size(18),radius:size(9),strokeWidth:size(1.2),snap:.25,
        xAxis:{min:-2.5,max:2.55,ticks:[{at:-2,label:'−2*d*'},{at:-1,label:'−*d*'},{at:0,label:'O',dx:-size(11)},{at:1,label:'*d*'},{at:2,label:'2*d*'}]},
        yAxis:{min:-1,max:2.2,ticks:[{at:1,label:'*d*',length:0},{at:2,label:'2*d*'}]},
        points:[{id:'A',kind:'positive',label:'A',x:-1,y:0,motion:'x'},
          {id:'B',kind:'negative',label:'B',x:1,y:0,motion:'x'},
          {id:'P',kind:'dot',x:0,y:1,label:'P',dx:-size(13),dy:-size(15)}],
        guides:[{from:'A',to:'P',dash:[4,3]},{from:'B',to:'P',dash:[4,3]}],
        vectors:[{from:'P',angle:32,length:1.1,label:'*E*',dy:-size(20)}]}
    case 'orbitSystem':
      return {type:kind,x:cx,y:cy,fontSize:size(19),strokeWidth:size(1.45),
        orbits:[{id:'o',rx:size(148),ry:size(106),arrows:[{angle:122,size:size(13)}]}],
        bodies:[
         {id:'S',kind:'sun',at:{orbit:'o',angle:'focus-'},radius:size(11),label:'태양',dy:size(26)},
         {id:'P',kind:'disk',at:{orbit:'o',angle:44},label:'P',dx:size(15),dy:size(-11)},
         {id:'Q',at:{orbit:'o',angle:340},label:'Q',dx:size(17),dy:size(8)}],
        sectors:[{orbit:'o',origin:'S',from:'Q',to:'P'}],
        guides:[{from:{orbit:'o',angle:0},to:{orbit:'o',angle:180},dash:[4,3]}]}
    case 'beakers':
      return {type:'vesselSystem',x:cx-size(206),y:cy-size(122),fontSize:size(22),strokeWidth:size(2.2),
        vessels:['A','B'].map((id,i)=>({id,shape:'box',x:size(i*236),y:0,width:size(176),height:size(206),
          open:'top',lip:size(8),radius:size(13),caption:i?'(나)':'(가)',captionGap:size(33),
          dividers:[{kind:'surface',at:i?.24:.52,thickness:size(.97)}],
          chambers:[{text:''},{text:i?'0.5 M\n200 mL':'1 M\n100 mL',fill:'#e5e5e5',lineHeight:size(29)}]}))}
    case 'vesselSystem':
      return {type:kind, x:cx-size(177), y:cy-size(104), strokeWidth:size(1.8), fontSize:size(20),
        vessels:[
          {id:'A',shape:'round',x:0,y:size(54),width:size(140),caption:'(가)',
           chambers:[{text:'A(*g*) 1 mol\n2 L'}]},
          {id:'B',shape:'box',x:size(223),y:0,width:size(134),height:size(194),open:'top',caption:'(나)',
           chambers:[{text:'1 atm'},{text:'B(*g*) 2 mol\n4 L'}],
           dividers:[{kind:'piston',at:.32,thickness:size(6)}]}
        ],
        links:[{kind:'valve',from:'A',to:'B',toAt:124/194,label:'꼭지',width:size(6),strokeWidth:size(1.8)}]
      }
    case 'pedigree':
      return {
        type: kind, x: cx - size(166), y: cy - size(80), size: size(32),
        generations:[0,size(115)],
        symbols:[
          {id:'m',shape:'square',pattern:'plain',title:'정상 남자'},
          {id:'f',shape:'circle',pattern:'plain',title:'정상 여자'},
          {id:'a',shape:'circle',pattern:'hatch',title:'(가) 발현 여자'},
          {id:'b',shape:'square',pattern:'gray',title:'(가) 발현 남자'},
        ],
        members:[
          {id:'p1',generation:0,x:size(22),symbol:'m',label:'1'},
          {id:'p2',generation:0,x:size(128),symbol:'a',label:'2'},
          {id:'p3',generation:1,x:0,symbol:'b',label:'3'},
          {id:'p4',generation:1,x:size(75),symbol:'f',label:'4'},
          {id:'p5',generation:1,x:size(150),label:'ⓐ'},
        ],
        families:[{parents:['p1','p2'],children:['p3','p4','p5']}],
        legend:{x:size(215),y:size(20),rowHeight:size(32)}
      }
    case 'finnoKoreanMap': return finnoKoreanMap(cx, cy, unit)
    case 'coordinateGrid':
    case 'worldMap': {
      const box = frame(440, 222)
      const map = {
        type: 'worldMap' as const,
        ...box,
        centralMeridian: 150,
        scale: box.width / 360,
        equator: box.height * 0.62,
        equatorLabel: true,
        fontSize: size(16),
        pins: [],
      }
      return kind === 'coordinateGrid'
        ? switchGrid({ ...map, name: '경위도 좌표망', centralMeridian: 0, equator: box.height / 2 }, true)
        : map
    }
    case 'fieldTripSheet':return fieldTripSheet(cx,cy,unit)
    case 'capitalComparison':return capitalComparison(cx,cy,unit)
    case 'capitalDistrict':return capitalDistrict(cx,cy,unit)
    case 'commuterPlot':return commuterPlot(cx,cy,unit)
    case 'windMap':
      return windMap(cx,cy,unit)
    case 'koreaMap':
      return { type: kind, ...frame(250, 238), level: 'province', fontSize: size(15), regions: [] }
    case 'normalTable':case 'distributionTable':return probabilityTable(kind,cx,cy,unit)
    case 'pairGrid':return pairGrid(cx,cy,unit)
    case 'choiceGrid':return choiceGrid(cx,cy,unit)
    case 'crossTable':
      return {
        type:'table', name:'교차표', x:cx-size(168), y:cy-size(69),
        columns:[{width:size(120)},{width:size(72)},{width:size(72)},{width:size(72)}],
        rowHeight:size(32), fontSize:size(16),
        rows:[
          {height:size(42),fill:'#dddddd',cells:[{diagonal:{top:'항목',bottom:'지역'}},'A','B','C']},
          {cells:['(가)',12,8,4]},{cells:['(나)',8,6,1]},{cells:['(다)',10,9,3]},
        ],
      }
    case 'table':
      return {
        type: kind,
        x: cx - size(150),
        y: cy - size(60),
        width: size(300),
        rowHeight: size(30),
        fontSize: size(14),
        rows: [
          { cells: ['구분', '(가)', '(나)', '(다)'] },
          { cells: ['A', 10, 20, 30] },
          { cells: ['B', 20, 30, 40] },
          { cells: ['C', 30, 40, 50] },
        ],
      }
    case 'bars':
    case 'lineChart':
    case 'scatter': {
      const box = frame(280, 194)
      return chart(kind, box.x, box.y, box.width, box.height)
    }
    case 'fraction':
      return {
        type: kind,
        x: cx,
        y: cy,
        align: 'center',
        numerator: '분자',
        denominator: '분모',
        fontSize: size(18),
      }
    case 'circuit':
      return { type: kind, x: 0, y: 0, strokeWidth: 1.5, nodes: [], wires: [], components: [] }
    case 'lipidMembrane':
      return {type:kind,x:cx,y:cy,width:size(248),height:size(60),count:16}
    case 'haworth':
      return {type:kind,x:cx,y:cy,radius:size(78),sugar:'glucose',anomer:'alpha',numbers:'ends'}
    case 'electronShell':
      return {
        type: kind,
        x: cx,
        y: cy,
        radius: size(32),
        pitch: size(28),
        shells: [2, 6],
        electronRadius: size(5),
      }
    case 'molecule':
      return {
        type: kind,
        x: cx,
        y: cy,
        spacing: size(44),
        fontSize: size(20),
        chain: ['H', 'O', 'H'],
      }
    case 'setDiagram':
      return {
        type: 'setDiagram',
        x:cx,y:cy,
        sets: ['A', 'B'].map((name, i) => ({
          name,
          x: (i ? 1 : -1) * size(38),
          y: 0,
          rx: size(66),
          ry: size(66),
        })),
        regions: [{ members: ['A', 'B'], angles: [45] }],
        titles: { fontSize: size(16) },
        hatchStep: size(6),
      }
    case 'text':
      return {
        type: 'text',
        encode: {
          update: {
            text: { value: '텍스트' },
            x: { value: cx },
            y: { value: cy },
            align: { value: 'center' },
            baseline: { value: 'middle' },
            fontSize: { value: size(20) },
            fill: { value: '#222222' },
          },
        },
      }
    case 'rect':
      return primitive(kind, cx - size(56), cy - size(36), size(112), size(72))
    case 'circle':
      return primitive(kind, cx, cy, size(40), 0)
    case 'rule':
      return primitive(kind, cx - size(62), cy, size(124), 0)
  }
  throw Error(t('등록되지 않은 실험 요소입니다.'))
}
