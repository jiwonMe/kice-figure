import { t } from '../../src/i18n/index'
import { SharedGrip } from '../properties/linked/SharedGrip'
import { snapCaption } from './snapping/SnapOverlay'
import {BitmapGrip} from '../illustration/BitmapGrip'
import {NewsGrip} from '../diagrams/news/NewsGrip'
import {DialogueGrip} from '../diagrams/DialogueGrip'
import {SpinnerGrip} from '../diagrams/spinner/SpinnerGrip'
import {PresenterGrip} from '../diagrams/presenter/PresenterGrip'
import {PaperGrip} from '../diagrams/PaperGrip'
import {RouteGrip} from '../diagrams/route-strip/RouteGrip'
import {TerrainGrip} from '../earth/profile/TerrainGrip'
import {SeismicGrip} from '../earth/seismic/SeismicGrip'
import {IsolineGrip} from '../earth/isoline/IsolineGrip'
import {pickContour} from '../earth/isoline/pick'
import {SectionGrip} from '../math/sections/SectionGrip'
import {GridGrip} from '../maps/grid/GridGrip'
import {KitGrip} from '../probability/KitGrip'
import {CardGrip} from '../diagrams/CardGrip'
import {MapGrip} from '../maps/MapGrip'
import {resolveParts,type PartPick} from './selection'
import {northPath} from '../../src/graphics/diagram-vector'
import {FractionGrip} from '../print/FractionGrip'
import {VerticalGrip} from '../print/VerticalGrip'
import {TrajectoryGrip} from '../physics/mechanics/TrajectoryGrip'
import {NumberLineGrip} from '../charts/NumberLineGrip'
import {RadarGrip} from '../charts/RadarGrip'
import {InsetGrip} from '../charts/InsetGrip'
import {BubbleGrip} from '../charts/BubbleGrip'
import { comboPointAt } from '../charts/combo-point-at'
import {ColumnGrip} from '../charts/ColumnGrip'
import {StrokeGrip} from '../drawing/StrokeGrip'
import {StripGrip} from '../diagrams/StripGrip'
import {LivingGrip} from '../biology/LivingGrip'
import {FlowGrip,LinkTrace} from '../diagrams/FlowGrip'
import {CrystalGrip} from '../chemistry/CrystalGrip'
import {LatticeGrip} from '../chemistry/LatticeGrip'
import {TetraGrip} from '../earth/TetraGrip'
import {RadialGrip} from '../charts/RadialGrip'
import {VennGrip} from '../diagrams/VennGrip'
import {CloudGrip} from '../chemistry/CloudGrip'
import {SpinGrip} from '../chemistry/SpinGrip'
import {ParticleGrip} from '../chemistry/ParticleGrip'
import {SurfaceGrip} from '../earth/SurfaceGrip'
import {SedimentGrip} from '../earth/SedimentGrip'
import {PeriodGrip} from '../earth/PeriodGrip'
import {NaturalGrip} from '../earth/NaturalGrip'
import {GlassGrip} from '../apparatus/GlassGrip'
import {StepGrip} from '../charts/StepGrip'
import {WindGrip} from '../earth/WindGrip'
import {PrimitiveGrip} from '../drawing/PrimitiveGrip'
import {InclineGrip} from '../physics/mechanics/InclineGrip'
import {ChromosomeGrip} from '../biology/ChromosomeGrip'
import {NerveGrip} from '../biology/NerveGrip'
import {PendulumGrip} from '../physics/mechanics/PendulumGrip'
import {RailGrip} from '../physics/electricity/RailGrip'
import {FluxGrip} from '../physics/electricity/FluxGrip'
import {RigGrip} from '../apparatus/RigGrip'
import {ManometerGrip} from '../apparatus/ManometerGrip'
import {ApparatusGrip} from '../apparatus/ApparatusGrip'
import {StateGrip} from '../charts/StateGrip'
import {ProfileGrip} from '../drawing/ProfileGrip'
import {WaveGrip} from '../physics/waves/WaveGrip'
import {FringeGrip} from '../physics/waves/FringeGrip'
import {BenchGrip} from '../physics/waves/BenchGrip'
import {RayGrip} from '../physics/waves/RayGrip'
import {MotionGrip} from '../physics/mechanics/MotionGrip'
import {ChemistryGrip} from '../chemistry/ChemistryGrip'
import {SpectrumGrip} from '../chemistry/SpectrumGrip'
import {EnergyGrip} from '../chemistry/EnergyGrip'
import {FieldGrip} from '../physics/electricity/FieldGrip'
import {useState,type KeyboardEvent} from 'react'
import { GripHint } from './GripHint'
import { Badge, badgeWidth, TrackGrip, NodeGrip, RotationGrip, formatSize } from './GripPrimitives'
import type { DragReadout } from './gizmo-alignment'
import type { Handle } from './gizmo'
import type { GizmoShape } from './gizmo-shapes'
import type { Update } from '../model'
import './gizmo.css'

// The illustration scales with the board, while hit targets, arrows and type
// keep their on-screen size. None of these nodes enter the authored SVG.
function Chevron({x=0,y=0,angle=0}:{x?:number;y?:number;angle?:number}) {
  return <path transform={`translate(${x} ${y}) rotate(${angle})`} d="M-2.5,-4L1.5,0L-2.5,4"
    fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7}/>
}
function Shape({shape,z}:{shape:GizmoShape;z:number}) {
  switch(shape.kind){
    case 'sharedGrip': return <SharedGrip s={shape} z={z}/>
    case 'plotInsetGrip':return <InsetGrip shape={shape} z={z}/>
    case 'bitmapGrip':return <BitmapGrip shape={shape} z={z}/>
    case 'newsGrip':return <NewsGrip shape={shape} z={z}/>
    case 'dialogueGrip':return <DialogueGrip shape={shape} z={z}/>
    case 'spinnerGrip':return <SpinnerGrip shape={shape} z={z}/>
    case 'presenterGrip':return <PresenterGrip shape={shape} z={z}/>
    case 'paperGrip':return <PaperGrip shape={shape} z={z}/>
    case 'isoArea':case 'isoTrace':case 'isoSite':case 'isoLabel':case 'isoKey':case 'isoDial':return <IsolineGrip shape={shape} z={z}/>
    case 'sectionGrip':return <SectionGrip shape={shape} z={z}/>
    case 'routeGrip':return <RouteGrip shape={shape} z={z}/>
    case 'profileGrip':return <TerrainGrip shape={shape} z={z}/>
    case 'seismicGrip':return <SeismicGrip shape={shape} z={z}/>
    case 'gridGrip':return <GridGrip shape={shape} z={z}/>
    case 'kitGrip':return <KitGrip shape={shape} z={z}/>
    case 'cardGrip':return <CardGrip shape={shape} z={z}/>
    case 'mapGrip':return <MapGrip shape={shape} z={z}/>
    case 'bubbleTip':
      return <>
        <line x2={shape.dx*z} y2={shape.dy*z} className="part-guide"/>
        <circle className="handle-target" r={12}/>
        <path d="M-5,-5L5,-5L0,2Z" className="control-surface" transform={'rotate('+shape.angle+') translate(0,1)'}/>
        <circle className="part-detail part-line" r={8.5}/>
      </>
    case 'bubbleBase':return <g transform={shape.vertical?'rotate(90)':undefined}>
      <line x1={-shape.span*z/2} x2={shape.span*z/2} className="part-guide"/>
      <circle className="handle-target" r={9}/>
      <NodeGrip r={3.7}/>
      <path className="part-detail part-line" d="M-7,-2L-10,0L-7,2M7,-2L10,0L7,2"/>
    </g>
    case 'boxRound':{
      const r=shape.radius*z
      return <g>
        <circle className="handle-target" r={10}/>
        <path className="part-line" d={`M${-r},0Q${-r},${-r} 0,${-r}`}/>
        <path className="part-detail part-guide" d={`M${-r},${-r}L0,0`}/>
        <NodeGrip r={4.1}/><circle r={1.3} className="glyph"/>
      </g>
    }
    case 'ratioGrip':return <FractionGrip {...{shape,z}}/>
    case 'typeSpacing':return <VerticalGrip {...{shape,z}}/>
    case 'timeArc':
    case 'timeEnd':
    case 'timeHeight':
    case 'timeBend':
    case 'timeSample':
    case 'timeContact':
    case 'timeRadius':
    case 'timeVector':return <TrajectoryGrip {...{shape,z}}/>
    case 'rulerSpine':
    case 'rulerTip':
    case 'rulerMark':
    case 'markSize':
    case 'rangeBand':
    case 'rangeEnd':
    case 'rangeSize':
    case 'rangeLink':return <NumberLineGrip {...{shape,z}}/>
    case 'radarGrip':return <RadarGrip {...{shape,z}}/>
    case 'bubbleCenter':
    case 'bubbleRadius':return <BubbleGrip {...{shape,z}}/>
    case 'comboAnchor':
    case 'comboCategories':
    case 'comboHeading':
    case 'comboNode':
    case 'comboLimit':
    case 'columnBody':
    case 'columnGroup':
    case 'columnWidth':
    case 'columnBreak':
    case 'calloutEnd':case 'categoryNotch':case 'keySwatch':case 'keyWidth':case 'columnLegend':return <ColumnGrip {...{shape,z}}/>
    case 'valueEdge':{
      const r=shape.span*z/2,base=shape.baseline*z
      return <g transform={shape.vertical?'rotate(90)':undefined}>
        <line y1={-r} y2={r} className="part-hit"/>
        <line y1={-r} y2={r} className="part-line"/>
        <path className="part-guide part-detail" d={`M0,${-r}H${base}V${r}H0M${base},0H0`}/>
        {shape.share===undefined?<TrackGrip/>:<g>
          <circle r={10} className="handle-target"/>
          <rect x={-4} y={-8} width={8} height={16} rx={3} className="control-surface"/>
          <path d="M-1,-4V4 M1,-4V4" className="glyph-line"/>
        </g>}
        <path className="part-detail part-line" d="M-10,-3L-13,0L-10,3M10,-3L13,0L10,3"/>
      </g>
    }
    case 'strokeControl':return <StrokeGrip {...{shape,z}}/>
    case 'dimensionSlide':{
      const side=shape.span>0?-1:1
      return <g transform={'rotate('+shape.angle+')'}>
        <line x2={shape.span*z} className="part-guide part-detail"/>
        <g transform={'translate('+side*13+' 0)'}>
          <circle className="handle-target" r={12}/>
          <rect x={-10} y={-6} width={20} height={12} rx={6} className="control-surface"/>
          <path className="glyph-line" d="M-6,0H6M-3,-3L-6,0L-3,3M3,-3L6,0L3,3"/>
        </g>
      </g>
    }
    case 'tableEdge': {
      const d=(shape.runs??[[0,shape.span]]).map(([a,b])=>'M0 '+a*z+'V'+b*z).join('')
      return <g transform={shape.column?undefined:'rotate(-90)'}>
        {d&&<path d={d} className="part-hit" style={{strokeWidth:8}}/>}
        {d&&<path d={d} className="part-line traced-path"/>}
        <g transform={'translate(0 '+(-14-(shape.lift??0)*z)+')'}>
          <TrackGrip/>
          <path className="part-detail part-line" d="M-9,-3L-12,0L-9,3M9,-3L12,0L9,3"/>
        </g>
      </g>
    }
    case 'frameCorner':
      return <g transform={'scale('+(shape.left?-1:1)+' '+(shape.top?-1:1)+')'}>
        <circle r={12} className="handle-target"/>
        <path className="part-guide part-detail" d={`M${-shape.w*z},0H0V${-shape.h*z}`}/>
        <path className="part-line" d="M-12,0H0V-12"/>
        <NodeGrip r={3.75}/>
      </g>
    case 'legendSort':{
      const r=shape.size*z*.5
      return <g transform={'rotate('+(shape.horizontal?90:0)+') translate('+(-r-15)+' 0)'}>
        <rect className="handle-target" x={-10} y={-11} width={20} height={22} rx={3}/>
        {[-4,0,4].map(y=><g key={y} fill="currentColor"><circle cx={-2} cy={y} r={1.2}/><circle cx={2} cy={y} r={1.2}/></g>)}
        <path className="part-detail part-line" d="M-3,-10L0,-13L3,-10M-3,10L0,13L3,10"/>
      </g>
    }
    case 'loopBody':
      return <>
        <g transform={`scale(${z}) translate(${-shape.x} ${-shape.y})`}>
          <path vectorEffect="non-scaling-stroke" className="part-hit" d={shape.d}/>
          <path vectorEffect="non-scaling-stroke" className="part-line traced-path" strokeDasharray={shape.ghost?'4 3':undefined} d={shape.d}/>
        </g>
        {shape.peer&&<line x2={shape.peer.x*z} y2={shape.peer.y*z} className="part-guide part-detail"/>}
        <circle className="handle-target" r={10}/>
        <path className="part-line" d="M-6,0H6M0,-6V6"/>
        <NodeGrip r={2.4}/>
      </>
    case 'loopExtent':
      return <g transform={'rotate('+shape.angle+')'}>
        <line y1={-shape.length*z/2} y2={shape.length*z/2} className="part-detail part-line"/>
        <line x1={-shape.value*z} className="part-detail part-guide"/>
        <TrackGrip/>
      </g>
    case 'loopPin':
      return <g transform={'rotate('+shape.angle+')'}>
        <circle className="handle-target" r={9}/>
        <NodeGrip r={5}/>
        <circle className="glyph" r={2}/>
        <path className="part-detail part-line" d="M-8,-3L-11,0L-8,3M8,-3L11,0L8,3"/>
      </g>
    case 'stripBand':
    case 'stripEdge':
    case 'stripSpan':
    case 'stripEnd':
    case 'stripReading':case 'stripPointer':
    case 'stripSite':
    case 'stripRungs':return <StripGrip {...{shape,z}}/>
    case 'cladeNode':
    case 'siteSlot':
    case 'filamentEdge':
    case 'columnGrip':
    case 'rowInterval':
    case 'cladeLabel':return <LivingGrip {...{shape,z}}/>
    case 'flowSpacing':
    case 'flowJunction':
    case 'flowNode':
    case 'flowPort':
    case 'flowLine':
    case 'flowDock':
    case 'flowWave':
    case 'flowBend':
    case 'flowEdge':return <FlowGrip {...{shape,z}}/>
    case 'cellVector':
    case 'cellSite':
    case 'cellRadius':
    case 'cellMolecule':
    case 'cellMeasure':
    case 'cutPlane':
    case 'cutVertex':return <CrystalGrip {...{shape,z}}/>
    case 'latticeSite':
    case 'latticeBond':
    case 'latticeLayer':
    case 'latticeWidth':
    case 'latticeScale':return <LatticeGrip {...{shape,z}}/>
    case 'tetraTile':
    case 'tetraOxygen':
    case 'tetraRepeat':
    case 'tetraPitch':return <TetraGrip {...{shape,z}}/>
    case 'ringSlice':
    case 'ringSeam':
    case 'ringBand':
    case 'ringThickness':
    case 'ringGuide':
    case 'ringGuideTip':return <RadialGrip {...{shape,z}}/>
    case 'vennFrame':
    case 'vennSet':
    case 'vennRadius':
    case 'vennTitle':
    case 'vennArea':return <VennGrip {...{shape,z}}/>
    case 'cloudLayer':
    case 'cloudRadius':
    case 'cloudSpread':
    case 'cloudAxis':return <CloudGrip {...{shape,z}}/>
    case 'spinBox':
    case 'spinArrow':
    case 'spinAdd':
    case 'spinGap':
    case 'spinEdge':return <SpinGrip {...{shape,z}}/>
    case 'sampleFrame':
    case 'sampleEdge':
    case 'sampleBody':
    case 'sampleRadius':
    case 'sampleRotate':case 'bondSize':
    case 'sampleSolo':
    case 'sampleOrbit':return <ParticleGrip {...{shape,z}}/>
    case 'surfaceGrip':return <SurfaceGrip {...{shape,z}}/>
    case 'bedEdge':case 'blockFace':case 'bedControl':return <SedimentGrip {...{shape,z}}/>
    case 'periodCell':
    case 'periodBreak':
    case 'periodSize':
    case 'timeTick':return <PeriodGrip {...{shape,z}}/>
    case 'naturalKnot':
    case 'naturalItem':
    case 'naturalAxis':
    case 'treeCrown':
    case 'naturalSpread':
    case 'naturalCount':
    case 'grainDetail':return <NaturalGrip {...{shape,z}}/>
    case 'cupStem':case 'cupTip':case 'cupReading':
    case 'glassGraduations':
    case 'glassClamp':
    case 'glassBody':
    case 'glassRim':
    case 'glassDepth':
    case 'glassLevel':
    case 'glassWidth':
    case 'glassBase':
    case 'glassBed':
    case 'glassTap':
    case 'glassLift':
    case 'glassRuler':return <GlassGrip {...{shape,z}}/>
    case 'stepPlateau':
    case 'stepSeam':
    case 'stepRamp':return <StepGrip {...{shape,z}}/>
    case 'windArrow':
    case 'windPitch':
    case 'windSpeed':
    case 'windSite':
    case 'windScale':return <WindGrip {...{shape,z}}/>
    case 'resizeSide':
    case 'lineEnd':
    case 'fillet':
    case 'fontScale':
    case 'colorGrip':
    case 'lightSource':
    case 'dashPhase':
    case 'symbolRadius':return <PrimitiveGrip {...{shape,z}}/>
    case 'slopeContact':
    case 'slopeBody':
    case 'slopeWheel':
    case 'slopeNode':
    case 'slopeCut':
    case 'slopeGrade':
    case 'slopeSize':
    case 'slopeStrip':return <InclineGrip {...{shape,z}}/>
    case 'centromere':
    case 'armTip':
    case 'armBend':
    case 'geneBand':
    case 'cellCorner':
    case 'spindlePole':return <ChromosomeGrip {...{shape,z}}/>
    case 'fiberGuide':
    case 'fiberLine':
    case 'fiberFeature':
    case 'fiberTip':
    case 'fiberScale':return <NerveGrip {...{shape,z}}/>
    case 'pivot':
    case 'bob':
    case 'tether':return <PendulumGrip {...{shape,z}}/>
    case 'railSlide':
    case 'railGap':
    case 'railResistor':return <RailGrip {...{shape,z}}/>
    case 'fluxPole':
    case 'fluxEdge':
    case 'fluxAnchor':return <FluxGrip {...{shape,z}}/>
    case 'surfaceCharge':
    case 'hanger':
    case 'clamp':
    case 'coilPitch':
    case 'standHook':
    case 'pulleyRim':
    case 'springEnd':
    case 'platform':
    case 'scalePanel':
    case 'magnetSplit':
    case 'endCap':return <RigGrip {...{shape,z}}/>
    case 'liquidLevel':
    case 'tubeMouth':
    case 'tubeSpan':
    case 'tubeBore':
    case 'tubeBend':return <ManometerGrip {...{shape,z}}/>
    case 'deviceBody':
    case 'deviceDepth':
    case 'deviceEdge':
    case 'cablePlug':return <ApparatusGrip {...{shape,z}}/>
    case 'stateNode':
    case 'pathArrow':
    case 'axisCross':
    case 'plotSide':
    case 'axisFoot':
    case 'axisOrigin':
    case 'plotCut':
    case 'axisBreak':return <StateGrip {...{shape,z}}/>
    case 'intrusionEdge':
    case 'intrusionPin':
    case 'faultLine':
    case 'faultPin':
    case 'faultShift':
    case 'bedLine':
    case 'bedEnd':
    case 'inkGrip':
    case 'gradientStop':
    case 'contourPath':
    case 'signalProbe':
    case 'curveCenter':
    case 'curveAdd':
    case 'curveKnot':
    case 'curveTangent':
    case 'curveTrace':
    case 'waveHeight':
    case 'wavePeriod':
    case 'waterParticle':
    case 'sounding':return <ProfileGrip {...{shape,z}}/>
    case 'waveSource':
    case 'waveFront':
    case 'wavePoint':
    case 'waveEdge':
    case 'waveField':return <WaveGrip {...{shape,z}}/>
    case 'fringeStrip':
    case 'fringeAnchor':
    case 'fringePitch':
    case 'slitSpacing':
    case 'sample':return <FringeGrip {...{shape,z}}/>
    case 'benchPart':
    case 'heightTip':
    case 'focalPoint':return <BenchGrip {...{shape,z}}/>
    case 'opticalPoint':
    case 'rayHead':
    case 'opticalPath':
    case 'angleArc':
    case 'normalEnd':
    case 'emitter':return <RayGrip {...{shape,z}}/>
    case 'soundMouth':
    case 'soundArc':
    case 'soundSpread':
    case 'track':
    case 'sliderBody':
    case 'contact':
    case 'lift':
    case 'motionArrow':
    case 'motionInterval':
    case 'trackTick':
    case 'spring':
    case 'wall':
    case 'length':
    case 'turn':return <MotionGrip {...{shape,z}}/>
    case 'bond':
    case 'chemicalSite':
    case 'lonePair':
    case 'addBranch':
    case 'gap':
    case 'shell':
    case 'electron':
    case 'nucleus':
    case 'sharedPair':return <ChemistryGrip {...{shape,z}}/>
    case 'spectrumBand':
    case 'spectralLine':
    case 'wavelength':return <SpectrumGrip {...{shape,z}}/>
    case 'level':
    case 'radialLevel':
    case 'band':
    case 'bandEdge':
    case 'transition':
    case 'transitionEnd':
    case 'photon':
    case 'energyBreak':return <EnergyGrip {...{shape,z}}/>
    case 'axis':
    case 'wire':
    case 'wireEnd':
    case 'current':
    case 'particle':
    case 'region':
    case 'fieldCell':
    case 'momentNeedle':
    case 'parallelArrow':
    case 'fieldSign':
    case 'rippleHeight':
    case 'ripplePitch':
    case 'vectorTrail':
    case 'vector':return <FieldGrip {...{shape,z}}/>
    case 'orbit':{
      const a=shape.rx*z,b=shape.ry*z
      return <g transform={`rotate(${-shape.rotation})`}>
        <ellipse rx={a} ry={b} className="part-hit orbit-hit"/>
        <ellipse rx={a} ry={b} className="part-line orbit-stroke"/>
        <g className="part-detail">
          <path className="part-guide" d={`M${-a},0H${a}M0,${-b}V${b}`}/>
          <path d="M-6,0H6M0,-6V6" className="part-line"/>
        </g>
      </g>
    }
    case 'semiaxis':{
      const r=shape.length*z
      return <g transform={`rotate(${shape.angle})`}>
        <line x1={-r} x2={0} className="part-guide"/>
        <TrackGrip/>
      </g>
    }
    case 'rotate':return <RotationGrip angle={shape.angle}/>
    case 'body':{
      const r=Math.max(8,shape.radius*z+4)
      return <g transform={`rotate(${shape.tangent??0})`}>
        <circle r={r+3} className="handle-target"/>
        <circle r={r} className="part-outline"/>
        <g className="part-detail" stroke="currentColor">
          <path d={`M${-r-12},0H${-r-3}M${r+3},0H${r+12}`} className="part-line"/>
          <Chevron x={-r-12} angle={180}/><Chevron x={r+12}/>
          {shape.tangent===undefined&&<><Chevron y={-r-7} angle={-90}/><Chevron y={r+7} angle={90}/></>}
        </g>
      </g>
    }
    case 'direction':
      return <g transform={`rotate(${shape.angle})`}>
        <path d="M-18,0H2" className="part-hit"/>
        <path d="M-16,-6L2,0L-16,6L-12,0Z" className="orbit-head"/>
        <g className="part-detail" stroke="currentColor"><Chevron x={-23} angle={180}/><Chevron x={10}/></g>
      </g>
    case 'sector':
      return <g transform={`rotate(${shape.angle})`}>
        <circle r={12} className="handle-target"/>
        <path d="M13,-4L0,0L13,4Z" className="orbit-head"/>
        <line x2={shape.span*z} className="part-detail part-guide"/>
        <g className="part-detail" stroke="currentColor"><Chevron y={-10} angle={-90}/><Chevron y={10} angle={90}/></g>
      </g>
    case 'member':{
      const r=shape.radius*z+3
      return <>
        {shape.shape==='square'
          ? <rect x={-r} y={-r} width={r*2} height={r*2} className="part-outline"/>
          : <circle r={r} className="part-outline" strokeDasharray={shape.shape==='unknown'?'3 2':undefined}/>}
        <g className="part-detail" stroke="currentColor">
          <Chevron x={-r-6} angle={180}/><Chevron x={r+6}/>
        </g>
      </>
    }
    case 'generation':
      return <>
        <line x1={-3} x2={shape.span*z} className="part-guide part-detail"/>
        <g transform="translate(-18 0)" className="generation-tab">
          <rect x={-11} y={-9} width={22} height={18} rx={3} className="control-surface"/>
          <text y={4} textAnchor="middle">{shape.row}</text>
          <g className="part-detail" stroke="currentColor"><Chevron y={-14} angle={-90}/><Chevron y={14} angle={90}/></g>
        </g>
      </>
    case 'branch':{
      const r=shape.span*z/2
      return <>
        <path d={`M${-r},6V0H${r}V6`} className="part-line"/>
        <path d={`M${-r},0H${r}`} className="part-hit"/>
        <TrackGrip angle={90} className="branch-ridges"/>
      </>
    }
    case 'noteStroke':{
      const half=shape.length*z/2
      if(shape.north){
        const d=northPath({x:-half,y:0},{x:half,y:0})
        return <g transform={'rotate('+shape.angle+')'}>
          <path d={d} className="part-hit"/>
          <path d={d} className="part-line"/>
          <circle cx={-half} r={half*2} className="part-guide part-detail"/>
        </g>
      }
      return <g transform={'rotate('+shape.angle+')'}>
        <line x1={-half} x2={half} className="part-hit"/>
        <line x1={-half} x2={half} className="part-line"/>
        {shape.arrow&&<path d="M-8,-3L0,0L-8,3" className="part-line" transform={'translate('+half+')'}/>}
        {shape.double&&<path d="M8,-3L0,0L8,3" className="part-line" transform={'translate('+(-half)+')'}/>}
      </g>
    }
    case 'noteEnd':return <g transform={'rotate('+shape.angle+')'}>
      <circle r={11} className="handle-target"/>
      {shape.arrow?<path className="orbit-head" d="M-9,-5L2,0L-9,5L-6,0Z"/>:<NodeGrip/>}
    </g>
    case 'legend':
    case 'annotation':{
      const w=shape.width*z+9,h=shape.height*z+7,r=shape.circle
      const a=shape.anchor
      const tether=a&&Math.hypot(a.x,a.y)*z>14?<g className="part-detail">
        <path d={'M0,0L'+[a.x*z,a.y*z]} className="part-guide"/>
        <circle className="control-surface" r={2.6} cx={a.x*z} cy={a.y*z}/>
      </g>:null
      if(r)return <>{tether}<circle r={Math.max(10,r*z+3)} className="part-outline"/></>
      return <g transform={'rotate('+(shape.angle??0)+')'}>
        {tether}
        <rect x={-w/2} y={-h/2} width={w} height={h} strokeDasharray={shape.kind==='annotation'?undefined:'4 3'} className="part-outline"/>
        <g className="part-detail"><path d={`M${-w/2},${h/2+3}H${w/2}`} className="part-line"/></g>
      </g>
    }
    case 'beakerLip':return <>
      <circle r={11} className="handle-target"/>
      <path d="M-6,9Q-6,0 1,0H5" className="part-line"/>
      <path className="control-surface" d="M-3,-4L4,0L-3,4Z"/>
    </>
    case 'beakerRadius':return <>
      <circle r={11} className="handle-target"/>
      <path d={'M'+(-shape.value*z)+',0A'+[shape.value*z,shape.value*z,0,0,0,0,shape.value*z]} className="part-line"/>
      <path d={'M'+(-shape.value*z)+',0H0V'+shape.value*z} className="part-guide"/>
      <NodeGrip r={3.75}/>
    </>
    case 'vessel':{
      const w=shape.width*z+6,h=shape.height*z+6,x=-w/2,y=-h/2
      if(shape.profile){
        const {d,x,y}=shape.profile
        return <path d={d} transform={'scale('+z+') translate('+(-x)+' '+(-y)+')'} className="part-outline" vectorEffect="non-scaling-stroke"/>
      }
      if(shape.round)return <circle r={w/2} className="part-outline"/>
      const d=shape.open==='top'?`M${x},${y}v${h}h${w}v${-h}`:
        shape.open==='left'?`M${x},${y}h${w}v${h}h${-w}`:
        shape.open==='right'?`M${-x},${y}h${-w}v${h}h${w}`:
        `M${x},${y}h${w}v${h}h${-w}Z`
      return <path d={d} className="part-outline"/>
    }
    case 'corner':
      return <>
        <circle r={14} className="handle-target"/>
        <path d="M-8,0H0V-8" className="part-line"/><NodeGrip r={3.5}/>
      </>
    case 'radius':{
      const a=shape.radius*z, r=a+3, theta=Math.min(.48,15/r)
      const dx=r*Math.cos(theta)-a, dy=r*Math.sin(theta)
      return <g transform={`rotate(${shape.angle})`}>
        <line x1={-a} x2={0} className="part-detail part-guide"/>
        <path d={`M${dx},${-dy}A${r},${r},0,0,1,${dx},${dy}`} className="part-line"/>
        <circle r={14} className="handle-target"/>
        <NodeGrip x={3}/>
      </g>
    }
    case 'divider':{
      const w=shape.length*z,h=Math.max(2,shape.thickness*z)
      const lo=shape.low*z,hi=shape.high*z
      return <g transform={shape.horizontal?'':'rotate(-90)'}>
        <g className="part-detail travel">
          <rect x={-w/2} y={lo} width={w} height={hi-lo}/>
          <path d={`M${-w/2},${lo}h${w}M${-w/2},${hi}h${w}`} className="part-guide"/>
        </g>
        <rect x={-w/2} y={-Math.max(8,h/2)} width={w} height={Math.max(16,h)} className="handle-target"/>
        <path d={`M${-w/2},0H${w/2}`} className="part-line" strokeDasharray={shape.phase?'5 3':undefined}/>
        <path d={`M${-w/2},${-h/2-2}v${h+4}M${w/2},${-h/2-2}v${h+4}`} className="part-line"/>
        {shape.liquid?<g transform={'translate('+(-w*.28)+' 0)'}>
          <circle r={11} className="handle-target"/>
          <path d="M0,-8C-1,-6 -5,-2 -5,1A5,5 0 0,0 5,1C5,-2 1,-6 0,-8Z" className="control-surface"/>
          <path d="M-2,2Q-2,3 0,3" strokeWidth={1.35} className="glyph-line" fill="none"/>
          <path d="M-3,-11L0,-14L3,-11M-3,10L0,13L3,10" className="part-line part-detail"/>
        </g>:<TrackGrip x={-w*.29} angle={90} className="piston-grip"/>}
      </g>
    }
    case 'valve':{
      const r=Math.max(10,shape.size*z*1.15)
      return <g transform={`rotate(${shape.angle})`}>
        <circle r={r+3} className="handle-target"/>
        <circle r={r} className="part-outline" strokeDasharray={shape.open?"4 3":undefined}/>
        <g className="part-detail" stroke="currentColor">
          <path d={`M${-r-2},0a${r+2},${r+2},0,0,1,${r+2},${-r-2}`} className="part-line"/>
          <Chevron y={-r-2}/><Chevron x={-r-6} angle={180}/><Chevron x={r+6}/>
        </g>
      </g>
    }
    case 'transfer':
      return <g transform={`rotate(${shape.angle})`}>
        <line x1={-shape.length*z/2} x2={shape.length*z/2} className="part-hit"/>
        <line x1={-shape.length*z/2} x2={shape.length*z/2} className="part-line"/>
        <g className="part-detail"><TrackGrip angle={90}/></g>
      </g>
  }
}

function hint(shape:GizmoShape, label:string, focus?:string) {
  switch(shape.kind) {
    case 'sharedGrip':return shape.title
    case 'plotInsetGrip':return shape.tip
    case 'bitmapGrip':return shape.tip
    case 'newsGrip':
    case 'dialogueGrip':return shape.tip
    case 'spinnerGrip':
    case 'presenterGrip':
    case 'paperGrip':return shape.tip
    case 'isoArea':case 'isoTrace':case 'isoSite':case 'isoLabel':case 'isoKey':case 'isoDial':return shape.tip
    case 'routeGrip':
    case 'profileGrip':
    case 'seismicGrip':
    case 'gridGrip':return shape.tip
    case 'sectionGrip':return shape.tip
    case 'kitGrip':
    case 'cardGrip':return shape.tip
    case 'mapGrip':return shape.tip
    case 'bubbleTip':return shape.active?t('말풍선 꼬리 끝 · 다른 변으로 끌어 방향 바꾸기'):t('상자 밖으로 끌어서 꼬리 표시')
    case 'bubbleBase':return t('변을 따라 꼬리 시작 위치 조절')
    case 'boxRound':return t('모서리 반지름 · 대각선으로 드래그')
    case 'ratioGrip':return label+(shape.mode==='space'?t(' · Shift 위아래 같게'):shape.mode==='padding'?t(' · Shift 기본 여백'):t(' · 상하로 끌기'))
    case 'typeSpacing':return t('{0} · 끌어서 조절 · Shift 기본 간격', label)
    case 'timeArc':return t('{0} · Alt 전체 이동', label)
    case 'timeEnd':return t('{0} · Ctrl/⌘ 연결 분리 · Shift 방향 고정', label)
    case 'timeBend':return t('{0} · 드래그로 곡률 변경 · Shift 15°씩', label)
    case 'timeHeight':return label+(shape.axis==='xy'?t(' · 끌어 자유 곡선으로 변경'):shape.axis==='x'?t(' · Ctrl/⌘ 방향 고정 해제'):t(' · Ctrl/⌘ 좌우로 휘기'))
    case 'timeSample':return t('{0} · 경로를 따라 이동 · Shift 10%씩', label)
    case 'timeVector':return t('{0} · 반대쪽으로 끌어 방향 반전 · Ctrl/⌘ 각도 변경', label)
    case 'timeContact':return t('{0} · 경로 위의 점을 중심으로 회전 · Shift 15°씩', label)
    case 'timeRadius':return label+' · '+formatSize(shape.value)
    case 'rulerSpine':return label
    case 'rulerTip':return t('{0} · Shift 중심 고정', label)
    case 'rulerMark':return t('{0} · {1} · Ctrl/⌘ 자유 이동', label, formatSize(shape.value))
    case 'markSize':
    case 'rangeEnd':
    case 'rangeSize':return label+' · '+formatSize(shape.value)
    case 'rangeLink':return t('{0} · 확대 전 구간을 옮깁니다', label)
    case 'rangeBand':return t('{0} · Shift 방향 고정', label)
    case 'radarGrip':return label+' · '+shape.tip
    case 'bubbleCenter':return t('{0} · 좌표 이동 · Shift 눈금 맞춤 · Ctrl/⌘ 정밀 조절', label)
    case 'bubbleRadius':return shape.fixed?t('다이아몬드를 끌어 모든 점 크기 조절'):shape.scale?t('기준 반지름 · 모든 원과 범례를 함께 확대·축소'):t('{0} · 둘레를 끌어 이 원의 크기 값 조절', label)
    case 'comboAnchor':return t('{0} · 좌우로 끌기 · Shift 관측값에 맞춤 · Ctrl/⌘ 이름표 함께 이동', label)
    case 'comboCategories':return t('{0} · 0선 또는 아래쪽으로 끌기 · Shift 가까운 쪽에 맞춤 · Ctrl/⌘ 간격만 조절', label)
    case 'comboHeading':return t('{0} · 위아래로 끌어 묶음 제목을 함께 이동 · Shift 기본 간격', label)
    case 'comboNode':return t('{0} · {1} · 세로로 끌기 · Shift 눈금 맞춤 · Ctrl/⌘ 정밀 조절', label, formatSize(shape.value))
    case 'comboLimit':return t('{0} · {1} · 세로로 끌어 범위 조절', label, formatSize(shape.value))
    case 'columnBody':return shape.share!==undefined?t('{0} · 인접 구간과 비율 조절 · Shift로 여러 막대 선택', label):t('{0} · 끌어서 높이 변경 · Shift로 여러 막대 선택', label)
    case 'columnWidth':return t('끌어서 막대 너비 변경 · Shift 자동 배치')
    case 'columnGroup':return t('{0} · 끌어서 범주 이동 · Shift로 원래 위치', label)
    case 'columnBreak':return t('물결선을 끌어서 생략 위치 조절')
    case 'keySwatch':return t('{0} · 다른 항목으로 끌어 순서 바꾸기', label)
    case 'calloutEnd':return shape.row ? t('지시선 연결 줄 · Shift 자동') : t('지시선 시작 간격 · Shift 중심')
    case 'categoryNotch':return t('범주 사이 구분선 길이 · Shift 기본 길이')
    case 'keyWidth':return t('범례 너비 변경 · Shift 자동 너비')
    case 'columnLegend':return t('범례 이동')
    case 'valueEdge':return shape.share!==undefined?t('{0} · 양옆 합계 유지 · Shift 눈금 맞춤 · Ctrl 미세 조절', label):t('{0} · 끌어서 값 변경', label)
    case 'strokeControl':return label+({bend:shape.settles?t(' · 당겨서 높이 변경 · Shift 자동 높이'):t(' · 가운데를 당겨 휘기 · Shift 직선'),radius:t(' · 위아래로 끌어 폭 변경'),coils:t(' · 좌우로 끌어 횟수 변경'),lead:t(' · 안쪽으로 끌어 양쪽 여백 늘리기'),head:t(' · 화살촉 끝에서 멀어지면 커집니다')}[shape.mode])
    case 'dimensionSlide':return t('{0} · 끌어서 치수선 간격 조절', label)
    case 'tableEdge':return label+' · '+formatSize(shape.value)
    case 'frameCorner':return t('그래프 영역 크기 조절')
    case 'curveTrace':return shape.motion==='phase'?t('{0} · 위상과 기준 높이 이동 · Shift로 ¼주기씩', label):
      shape.motion==='vertical'?t('{0} · Shift로 수직 이동', label):shape.motion==='move'?t('{0} · Shift로 축 고정', label):label
    case 'signalProbe':return t('{0} · 파형을 따라 이동 · Shift로 ¼주기씩', label)
    case 'legendSort':return t('끌어서 범례 순서 변경')
    case 'loopBody':return t('{0} · Shift로 수직 또는 수평 이동', label)
    case 'loopExtent':return t('{0}{1} · Shift로 비율 유지', label, (shape.copies>1?t(' · 모든 위치에 적용'):''))
    case 'loopPin':return t('{0} · 연결된 선을 따라 이동', label)
    case 'stripBand':return t('{0} · 위아래로 끌어 행 이동', label)
    case 'stripEdge':return t('{0} · 경계 이동 · Shift로 정수 맞춤', label)
    case 'stripSpan':return t('{0} · 띠에서 거리 조절', label)
    case 'stripEnd':return t('{0} · 경계나 지점에 연결 · Shift로 해제', label)
    case 'stripReading':return t('{0} · 클릭하여 {1} · 끌어서 열 이동', label, (shape.enabled?t('숨기기'):t('표시')))
    case 'stripPointer':return t('{0} · 끌어서 판독 위치 조절', label)
    case 'stripSite':return t('{0} · 연결한 구간도 이동', label)
    case 'stripRungs':return t('{0} · 가로로 끌어 칸 수 변경', label)
    case 'siteSlot':return label+(shape.enabled?t(' · 눌러 비우기'):t(' · 눌러 채우기'))
    case 'cladeNode':return t('{0} · 클릭해 갈래 순서 반전 · {1}', label, (shape.horizontal?t('가로로 끌어 너비 조절'):t('세로로 끌어 높이 조절')))
    case 'cladeLabel':return t('{0}{1}로 끌어 말단 순서 변경', label, (shape.horizontal?t(' · 세로'):t(' · 가로')))
    case 'filamentEdge':return t('{0} · 대칭으로 조절 · Shift로 5%씩', label)
    case 'columnGrip':return t('{0} · 모든 행에 적용', label)
    case 'rowInterval':return label+(shape.count?t(' · 가로로 끌어 줄 수 변경'):t(' · 세로로 끌어 간격 변경'))
    case 'flowSpacing':return t('{0} · 양방향 화살표를 대칭으로 조절', label)
    case 'flowJunction':return t('{0} · 본선을 따라 분기점 이동 · Shift로 ¼씩', label)
    case 'flowNode':return shape.angle!==undefined?t('{0} · 원을 따라 이동 · Shift로 15°씩', label):t('{0} · Shift로 축 고정 · 선택하면 연결점 표시', label)
    case 'flowLine':return shape.pair?t('{0} · 두 선 함께 이동 · Shift로 5씩 · 삼각형으로 간격 조절', label):shape.radius?t('{0} · 순환 경로 반지름', label):t('{0} · 선택해 연결 변경 · 끌어 휘기', label)
    case 'flowPort':return t('{0} · 클릭해 추가 · 끌어 연결 · Shift로 꺾기', label)
    case 'flowDock':return t('{0} · 다른 도형이나 변으로 끌어 연결', label)
    case 'flowWave':return t('{0} · 위아래로 조절 · Shift로 5%씩', label)
    case 'flowBend':return t('{0} · 선을 따라 꺾이는 위치 조절', label)
    case 'flowEdge':return t('{0} · Shift로 비율 고정', label)
    case 'cellVector':return t('{0} · Shift로 방향 고정', label)
    case 'cellSite':return t('{0} · 끌어서 배치 · Shift로 절반 눈금에 맞춤', label)
    case 'cellRadius':return t('{0} · 같은 그룹에 적용', label)
    case 'cellMolecule':return t('{0} · Shift로 15°씩 회전', label)
    case 'cellMeasure':return t('{0} · 양 끝을 따라 평행 이동', label)
    case 'cutPlane':return t('{0} · 끌어서 평행 이동', label)
    case 'cutVertex':return t('{0} · Shift로 절반 눈금에 맞춤', label)
    case 'latticeSite':return t('{0} · 이동하면 결합이 따라옵니다', label)
    case 'latticeBond':return t('{0} · 끌어 두 입자 함께 이동', label)
    case 'latticeLayer':return t('{0} · 반복되는 층을 함께 조절', label)
    case 'latticeWidth':return t('{0} · 결합선 굵기', label)
    case 'latticeScale':return t('{0} · 비율 유지', label)
    case 'tetraTile':return t('{0} · 공유 산소 {1}개', label, shape.shared)
    case 'tetraOxygen':return label+(shape.peers.length===2?t(' · 이웃한 두 사면체에 적용'):t(' · 끌어서 배치'))
    case 'tetraRepeat':return t('{0} · 화살표 방향으로 끌기', label)
    case 'tetraPitch':return t('{0} · 사슬 간격을 함께 조절', label)
    case 'ringSlice':return label+' · '+formatSize(shape.share*100)+'%'
    case 'ringSeam':return t('{0} · Shift로 15°씩 이동', label)
    case 'ringBand':return t('{0} · 원을 따라 크기 조절', label)
    case 'ringThickness':return t('{0} · 안쪽 화살표 굵기', label)
    case 'ringGuide':return t('{0} · 중심부터 거리 조절', label)
    case 'ringGuideTip':return t('{0} · 원호 길이 조절', label)
    case 'vennSet':return t('{0} · 테두리를 끌어 이동', label)
    case 'vennRadius':return t('{0} · Shift로 비율 유지', label)
    case 'vennTitle':return t('{0} · 타원을 따라 이동', label)
    case 'vennArea':return t('{0} · 영역 안의 표기 이동', label)
    case 'cloudLayer':return t('{0} · {1}개', label, shape.count)
    case 'cloudRadius':return t('{0} · Shift로 비율 유지', label)
    case 'cloudSpread':return t('{0} · 밀도가 퍼지는 정도', label)
    case 'cloudAxis':return t('{0} · Shift로 15°씩 회전', label)
    case 'spinBox':return label+' · '+(shape.value||t('빈 칸'))
    case 'spinArrow':return t('{0} · 클릭으로 뒤집기, 끌어 이동', label)
    case 'spinAdd':return label
    case 'spinGap':return t('{0} · 두 묶음 사이 조절', label)
    case 'spinEdge':return t('{0} · 모든 칸에 적용', label)
    case 'sampleFrame':return t('{0} · 테두리로 구역 이동', label)
    case 'sampleEdge':return label
    case 'sampleBody':return label+(shape.peers?t(' · 묶음 이동'):t(' · 입자 이동'))
    case 'sampleRadius':return label+(shape.shared?t(' · 같은 종류에 적용'):t(' · 개별 크기'))
    case 'sampleRotate':return t('묶음 회전 · Shift로 15°씩 회전')
    case 'bondSize':return t('점선 결합 · 드래그로 점 크기 조절')
    case 'sampleSolo':return t('{0} · 이 입자만 이동', label)
    case 'sampleOrbit':return t('{0} · 방향과 길이 조절', label)
    case 'surfaceGrip':return label+' · '+shape.hint
    case 'bedControl':return label+' · '+shape.hint
    case 'bedEdge':return label+(shape.last?t(' · 블록 아래쪽 크기'):t(' · 드래그로 위아래 두께 조절 · Alt로 아래층 밀기'))
    case 'blockFace':return t('{0} · 클릭해 구조 조절 · 우클릭으로 분할', label)
    case 'periodCell':return t('{0} · 선택 후 경계를 드래그', label)
    case 'periodBreak':return label+(shape.shared?t(' · Shift로 분리'):t(' · 주변 경계에 맞춤'))
    case 'periodSize':return t('{0} 조절', label)
    case 'timeTick':return t('{0} · 축을 따라 이동', label)
    case 'naturalKnot':return t('{0} · Shift로 한 축에 고정', label)
    case 'naturalItem':return t('{0} · 드래그로 이동 · Shift로 한 묶음에서 분리 이동', label)
    case 'naturalAxis':return t('{0} · Shift로 비율 고정', label)
    case 'treeCrown':return t('잎이 시작하는 높이 조절')
    case 'naturalSpread':return t('{0} · Shift로 수평 또는 수직 정렬', label)
    case 'naturalCount':return t('배열 끝을 끌어 개수 조절')
    case 'grainDetail':return t('표면의 굴곡 조절')
    case 'cupStem':return t('{0} · 좌우로 위치, 위아래로 뚜껑 위 길이 조절', label)
    case 'cupTip':return t('{0} · 위아래로 잠기는 깊이 조절', label)
    case 'cupReading':return t('온도계 액주 · 드래그로 표시 높이 조절')
    case 'glassGraduations':return t('위아래로 끌어 눈금 수 조절')
    case 'glassClamp':return t('클램프 높이와 지지대 위치 조절')
    case 'glassBody':return t('{0} · 드래그로 용기 이동', label)
    case 'glassRim':return t('{0} · 바닥을 고정하고 위아래로 조절', label)
    case 'glassDepth':return t('{0} · 입구와 수면의 원근 조절', label)
    case 'glassLevel':return t('{0} · Shift로 다른 용기에 맞추지 않고 이동', label)
    case 'glassWidth':return t('{0} · 중심 기준으로 조절', label)
    case 'glassBase':return t('{0} · 높이 조절', label)
    case 'glassBed':return t('퇴적 알갱이 크기 조절')
    case 'glassTap':return shape.closed===undefined?t('밸브 위치와 관의 높이 조절'):t('클릭으로 꼭지 열기 · 닫기, 드래그로 이동')
    case 'glassLift':return t('첨가물의 투입 높이 조절')
    case 'glassRuler':return t('치수선 위치 조절')
    case 'stepPlateau':return t('{0} · 높이 조절 · Shift로 자유 이동', label)
    case 'stepSeam':return t('{0} · 경계 이동 · Shift로 눈금 맞춤 해제', label)
    case 'stepRamp':return t('{0} · 기울기 조절', label)
    case 'windArrow':return label+' · '+formatSize(shape.angle)+'° · '+formatSize(shape.value)+(shape.barb?t(' · 풍향 회전'):t(' · 회전과 세기'))
    case 'windPitch':return label+' · '+formatSize(shape.value)
    case 'windSpeed':return t('{0} · 긴 깃 {1}개 · 짧은 깃 {2}개', label, Math.floor(shape.count/shape.divisions), shape.count%shape.divisions)
    case 'windSite':return t('{0} · 격자 기준 위치 보정', label)
    case 'windScale':return label+(shape.tip?t(' · 모든 화살표의 배율'):t(' · 위치'))
    case 'resizeSide':return label+(shape.page?t(' · Shift 비율 고정'):t(' · Shift 비율 고정 · Alt 중심 기준'))
    case 'lineEnd':return t('{0} · Shift 45° 단위', label)
    case 'fillet':return t('{0} · 안쪽으로 드래그', label)
    case 'fontScale':return t('{0} · Shift 정수 단위', label)
    case 'colorGrip':return label+(shape.mode==='point'||shape.mode==='radius'?t(' · Shift로 10%씩 조절'):t(' · Shift로 15°씩 회전'))
    case 'lightSource':return t('{0} · 밝은 부분을 드래그하세요', label)
    case 'dashPhase':return t('{0} · 선을 따라 패턴 이동', label)
    case 'symbolRadius':return t('{0} · 중심에서 크기 변경', label)
    case 'slopeContact':return t('{0} · 모서리나 가운데로 끌어 기준점 변경', label)
    case 'slopeBody':return label+(shape.mode==='rail'?t(' · 경로를 따라 이동 · Shift로 분리'):shape.mode==='rope'?t(' · 실 길이 조절 · Shift로 분리'):t(' · 끌어서 이동'))
    case 'slopeWheel':return t('{0} · 중심을 끌어 축 옮기기', label)
    case 'slopeNode':return t('{0} · 경로를 따라 위치 변경', label)
    case 'slopeCut':return t('{0} · 끌어서 실 길이 조절', label)
    case 'slopeGrade':return t('{0} · 끌어서 경사 조절 · Shift 15° 단위', label)
    case 'slopeSize':return label+(['width','height'].includes(shape.mode)&&/너비|높이|width|height/i.test(label)?t(' · Shift 비율 유지'):t(' · 끌어서 조절'))
    case 'slopeStrip':return t('{0} · 경로 위에서 구간 이동', label)
    case 'centromere':return t('{0} · 이동하거나 클릭해서 편집', label)
    case 'armTip':return t('{0} · Shift로 15°씩 조절', label)
    case 'armBend':return t('{0} · 양쪽으로 끌어서 휘기', label)
    case 'geneBand':return t('{0} · 염색체를 따라 이동', label)
    case 'cellCorner':return t('세포막 곡률 · Shift로 타원 복원')
    case 'spindlePole':return t('{0} · 방추사 연결점 이동', label)
    case 'fiberGuide':return t('{0} · 아래 눈금과 연결된 표기도 이동', label)
    case 'fiberLine':return t('{0} · 위아래로 끌기', label)
    case 'fiberFeature':return t('{0} · 지점 또는 구간 가운데에 맞춤 · Shift로 해제', label)
    case 'fiberTip':return t('{0} · 섬유 범위 조절', label)
    case 'fiberScale':return t('전체 눈금 간격 조절')
    case 'pivot':return t('회전축과 진자 전체 이동')
    case 'bob':return t('{0} · Shift로 15°씩 회전', label)
    case 'tether':return t('실을 따라 끌어서 모든 위치의 길이 조절')
    case 'railSlide':return label+(shape.sweep?t(' · Shift로 15°씩 회전'):t(' · Shift로 10%씩 이동'))
    case 'railGap':return t('{0} · 접점과 치수 함께 변경', label)
    case 'railResistor':return shape.radial?t('끌어서 저항의 연결선 길이 변경'):t('끌어서 저항 위치 변경')
    case 'fluxPole':return t('양쪽을 함께 끌어 간격 조절')
    case 'fluxEdge':return t('{0} · 양쪽 대칭 조절', label)
    case 'fluxAnchor':return t('선을 따라 연결점 이동')
    case 'surfaceCharge':return t('클릭으로 부호 반전 · 끌어서 표면과의 거리 조절')
    case 'hanger':return label+(shape.peer?t(' · 양쪽 길이 연동'):t(' · 위아래로 끌기'))
    case 'coilPitch':return t('코일 간격을 끌어 감은 수 조절')
    case 'standHook':return t('가로대를 따라 걸이 이동')
    case 'clamp':return t('스탠드 높이 조절')
    case 'pulleyRim':return t('끌어서 반지름 변경 · 클릭해서 실 길이 연동 {0}', (shape.linked?t('해제'):t('설정')))
    case 'springEnd':return t('용수철저울의 아래 고리를 끌어 늘리기')
    case 'platform':return t('저울판 너비 조절')
    case 'scalePanel':return shape.movable?t('표시창 기둥 위치와 높이'):t('표시창 너비 조절')
    case 'magnetSplit':return t('클릭해서 N극과 S극 교환 · 끌어서 경계 이동')
    case 'endCap':return t('원기둥 단면의 깊이')
    case 'liquidLevel':return label+(shape.peer?t(' · 두 액면 연동'):t(' · 상하로 이동'))
    case 'tubeMouth':return t('{0} · 높이 {1}', label, formatSize(shape.height))
    case 'tubeSpan':return t('{0} · 관 사이 거리 {1}', label, formatSize(Math.abs(shape.other)))
    case 'deviceBody':return label+(shape.support?t(' · {0} 위에 연결됨', shape.support):t(' · 끌어서 이동'))
    case 'deviceDepth':return t('뒷모서리를 끌어 원근 조절 · Shift로 15°씩 회전')
    case 'cablePlug':return t('{0} · 장치 단자로 끌어서 연결', label)
    case 'stateNode':return label+'  ('+formatSize(shape.x)+', '+formatSize(shape.y)+')'+(shape.linked.length?t(' · 연결된 축 함께 이동'):'')
    case 'pathArrow':return t('클릭해서 방향 전환 · 끌어서 화살촉 이동')
    case 'axisCross':return t('{0} · {1} · Shift 눈금 맞춤 · Ctrl/⌘ 자유 이동', label, formatSize(shape.value))
    case 'plotSide':return label+' · '+formatSize(shape.offset)
    case 'axisFoot':return label+'  '+formatSize(shape.value)
    case 'axisOrigin':return t('원점을 끌어 그래프 이동')
    case 'intrusionEdge':return t('{0} · 당겨 한쪽만 조절 · Shift로 중심 유지', label)
    case 'intrusionPin':return label+(shape.edge?t(' · 다른 경계로 끌기 · Shift 높이 고정'):t(' · 휘기 · Shift 수평'))
    case 'faultLine':return t('단층 · 좌우로 이동 · 선택하면 낙차와 양 끝을 바꿀 수 있습니다')
    case 'faultPin':return t('{0} · 경계나 측면으로 끌기 · Shift 수직', label)
    case 'faultShift':return t('오른쪽 지층을 위아래로 이동 · Shift로 5씩')
    case 'bedLine':return t('{0} · 위아래로 이동 · 선택해 굴곡과 경사 편집', label)
    case 'bedEnd':return t('{0} · 세로로 끌어 경사 조절', label)
    case 'inkGrip':return label+(shape.mode==='angle'?t(' · Shift로 15°씩 회전'):shape.mode==='origin'?t(' · 끌어 무늬 이동 · Shift로 한 방향만'):t(' · 끌어 간격 조절 · Shift로 정수 맞춤'))
    case 'gradientStop':return shape.radial?t('방사형 그라데이션의 시작점'):t('그라데이션 회전 · Shift로 15°씩 조절')
    case 'contourPath':return label+(shape.group?t(' · {0} 함께 이동', shape.group):t(' · 끌어서 이동'))
    case 'curveCenter':return label
    case 'curveAdd':return t('점 추가 · 끌어서 새 점 이동')
    case 'curveKnot':return shape.data?label+'   ('+formatSize(shape.data.x)+', '+formatSize(shape.data.y)+')'+(shape.data.linkX&&shape.data.linkY?t(' · X와 Y 연결'):shape.data.linkX?t(' · X값 연결'):shape.data.linkY?t(' · Y값 연결'):''):label+(focus?.startsWith('knots:')?t(' · 더블클릭으로 모서리와 곡선 전환'):t(' · 끌어서 점 이동'))
    case 'curveTangent':return t('{0} · Shift 15° 회전 · Alt 한쪽만 변경', label)
    case 'waveHeight':return shape.amplitude!==undefined?t('진폭 {0}', formatSize(shape.amplitude)):t('진폭 {0} · 파고 {1}', formatSize(shape.height), formatSize(shape.height*2))
    case 'wavePeriod':return shape.period!==undefined?t('주기 {0}{1}', formatSize(shape.period), (shape.fraction&&shape.fraction<1?t(' · 1/{0}주기 표시', Math.round(1/shape.fraction)):'')):t('파장 {0}', formatSize(shape.length))
    case 'waterParticle':return t('{0} · Shift로 ¼ 주기씩 이동', label)
    case 'sounding':return t('{0} · 수심 {1}', label, formatSize(shape.depth))
    case 'soundMouth':return t('눌러서 방향 변경 · 끌어서 나팔 길이 조절')
    case 'soundArc':return (shape.gap?t('첫 파면 거리 '):t('음파 간격 '))+formatSize(shape.pitch)
    case 'soundSpread':return t('음파 호의 각도 {0}°', formatSize(shape.spread*2))
    case 'waveFront':return label+(shape.move?t(' · 파원 이동'):t(' · λ {0} · 끌어서 파장 조절', formatSize(shape.spacing)))
    case 'wavePoint':return label+(shape.mode==='free'?t(' · Shift로 파면에 연결'):shape.mode==='joint'?t(' · 교점으로 이동 · Shift로 분리'):t(' · 파면 위 이동 · Shift로 분리'))
    case 'waveSource':return t('{0} · 끌어서 파원 이동', label)
    case 'waveEdge':return t('{0} · 끌어서 매질 두께 조절', label)
    case 'fringeAnchor':return t('기준 밝은 띠를 끌어서 무늬 이동')
    case 'fringePitch':return t('무늬 간격 {0}', formatSize(shape.period))
    case 'sample':return t('{0} · {1}차 · Shift로 반 주기씩 이동', label, formatSize(shape.order))
    case 'slitSpacing':return label+' · '+formatSize(shape.value)
    case 'benchPart':return t('{0} · 광축 위 위치 {1}', label, formatSize(shape.at))
    case 'heightTip':return t('끝을 끌어 높이 조절 · 클릭해서 방향 반전')
    case 'focalPoint':return t('초점거리 {0} · 양쪽 초점 함께 이동', formatSize(shape.distance))
    case 'noteEnd':return t('{0} · Shift로 15°씩 회전', label)
    case 'opticalPoint':return label+(shape.surface?t(' · {0} 위에서 이동', shape.surface):t(' · 끌어서 이동'))
    case 'rayHead':return t('클릭해서 광선 반전 · 끌어서 화살촉 이동')
    case 'angleArc':return t('{0}° · 끌어서 호 크기 조절', formatSize(Math.abs(shape.sweep)))
    case 'normalEnd':return label+' · '+formatSize(shape.length)
    case 'emitter':return t('광원 길이 {0}', formatSize(shape.length))
    case 'track':return t('수평면 전체 이동')
    case 'sliderBody':return label+(shape.linked?t(' · 붙은 물체 함께 이동'):t(' · 수평 이동'))
    case 'motionArrow':return t('클릭해서 반전 · 끝을 끌어 길이 조절')
    case 'motionInterval':return t('{0} · 양 끝을 끌어 구간 조절', label)
    case 'spring':return t('용수철 {0}회 · 끌어서 폭 조절', shape.coils)
    case 'turn':return t('곡선 반지름 {0}', formatSize(shape.radius))
    case 'bond':return t('{0} 결합 · 클릭해서 차수 변경', ['',t('단일'),t('이중'),t('삼중')][shape.order])
    case 'chemicalSite':return label+' · '+({stretch:t('원자 간격'),move:t('분자 이동'),branch:t('가지 이동')})[shape.action]
    case 'lonePair':return label+(shape.present?t(' 빼기'):t(' 넣기'))
    case 'addBranch':return t('{0} · 끌어서 배치', label)
    case 'shell':return t('전자 {0}개 · 반지름 {1}', shape.electrons, Number(shape.radius.toFixed(1)))
    case 'electron':return t('{0} · 끌어서 회전', (shape.present?t('전자 빼기'):t('전자 채우기')))
    case 'sharedPair':return t('공유 전자쌍 {0}개 · 끌어서 간격 조정', shape.count)
    case 'gap':return label+' · '+Number(shape.width.toFixed(1))
    case 'wavelength':return t('기준 파장 {0}', shape.value)
    case 'spectralLine':return 'λ '+shape.value+(shape.locked?t(' · 기준선 연결'):'')
    case 'level':return label+'  '+Number(shape.value.toFixed(1))
    case 'radialLevel':return label+'  '+Number(shape.radius.toFixed(1))
    case 'transition':return t('{0}{1}{2} · 끌어서 {3} 조절', shape.from, (shape.double?' ↔ ':' → '), shape.to, (shape.radial?t('각도'):t('위치')))
    case 'transitionEnd':return t('{0} · 다른 준위에 놓기{1}', shape.level, (shape.tip?t(' · 클릭해서 반전'):''))
    case 'photon':return t('{0} · 클릭해서 방향 전환', (shape.incoming?t('입사'):t('방출')))
    case 'particle':return label+'  ('+Number(shape.x.toFixed(3))+', '+Number(shape.y.toFixed(3))+')'
    case 'rippleHeight':return t('마루를 끌어 진폭 변경')
    case 'ripplePitch':return t('한 파장 너비를 끌어 물결 수 변경')
    case 'vectorTrail':return t('{0} · 벡터 방향으로 이동', label)
    case 'vector':return t('길이 {0} · {1}°', Number(shape.value.toFixed(3)), Number((-shape.angle).toFixed(1)))
    case 'axis':return label+'  '+Number(shape.value.toFixed(2))
    case 'parallelArrow':return t('당겨서 {0}개 화살표 회전 · 클릭해서 반전', shape.count)
    case 'momentNeedle':return t('끌어서 방향 조절 · 클릭해서 {0}', (shape.angle===null?t('표시'):t('숨기기')))
    case 'fieldCell':return label+(shape.visible?t(' · 클릭해서 숨기기'):t(' · 클릭해서 표시'))
    case 'fieldSign':return t('클릭해서 자기장 방향 전환')
    case 'current':return t('클릭해서 전류 반전 · 끌어서 이동')
    case 'orbit':return label+'  '+Math.round(shape.rx)+' × '+Math.round(shape.ry)
    case 'semiaxis':return label+'  '+Number(shape.length.toFixed(1))
    case 'body':return label+(shape.angle===undefined?'':'  '+Number(shape.angle.toFixed(1))+'°')
    case 'direction':return t('클릭해서 방향 반전 · {0}°', Number(shape.value.toFixed(1)))
    case 'rotate':
    case 'sector':return label+'  '+Number(shape.value.toFixed(1))+'°'
    case 'beakerLip':
    case 'beakerRadius':return label+' '+formatSize(shape.value)
    case 'divider':return shape.liquid?t('채운 높이 {0}%', formatSize((1-shape.fraction)*100)):label+'  '+Number((shape.fraction*100).toFixed(1))+'%'+(shape.locked?t(' · 고정 장치'):'')
    case 'valve':return t('{0} · 끌어서 위치 조절', (shape.open?t('닫기'):t('열기')))
    case 'vessel':return label+'  '+Math.round(shape.width)+' × '+Math.round(shape.height)
    case 'radius':return label+'  '+Number(shape.radius.toFixed(1))
    default:return label
  }
}
function valueOf(s:GizmoShape,h:Handle) {
  const xy='X '+formatSize(h.x)+'   Y '+formatSize(h.y)
  const degree=(a:number)=>formatSize(a)+'°'
  switch(s.kind){
    case 'sharedGrip':return s.value
    case 'bitmapGrip':return s.value
    case 'newsGrip':
    case 'dialogueGrip':return s.value
    case 'spinnerGrip':
    case 'presenterGrip':
    case 'paperGrip':return s.value
    case 'isoArea':case 'isoTrace':case 'isoSite':case 'isoLabel':case 'isoKey':case 'isoDial':return s.value
    case 'routeGrip':
    case 'profileGrip':
    case 'seismicGrip':
    case 'gridGrip':return s.value
    case 'sectionGrip':return s.value
    case 'kitGrip':
    case 'cardGrip':return s.value
    case 'mapGrip':return s.value
    case 'plotInsetGrip':return s.value
    case 'bubbleTip':return '↔ '+formatSize(-s.dx)+'  ↕ '+formatSize(-s.dy)
    case 'bubbleBase':return formatSize(s.at*100)+'%'
    case 'boxRound':return 'R '+formatSize(s.radius)
    case 'strokeControl':return formatSize(s.value)+(s.mode==='coils'?t('회'):'')
    case 'columnGroup':
    case 'columnBreak':return formatSize(s.value*100)+'%'
    case 'keySwatch':return t('{0}번째', s.position)
    case 'calloutEnd':return s.row ? t('{0}행', s.row) : formatSize(s.length)
    case 'categoryNotch':return formatSize(s.length)
    case 'keyWidth':return formatSize(s.width)
    case 'columnLegend':return xy
    case 'timeArc':
    case 'timeEnd':return xy
    case 'timeBend':return formatSize(s.value)+'°'+(s.radius?' · R '+formatSize(s.radius):'')
    case 'timeHeight':return t('높이 {0} · 가로 {1}', formatSize(s.rise), formatSize(s.sway))
    case 'timeVector':return formatSize(Math.abs(s.length))+' · '+degree(s.angle)
    case 'timeSample':return (s.peak?t('최고점 · '):'')+formatSize(s.time*100)+'%'
    case 'timeContact':return formatSize(s.angle)+'°'
    case 'timeRadius':return 'R '+formatSize(s.value)
    case 'rulerSpine':
    case 'rangeLink':return xy
    case 'rangeBand':return t('거리 {0}', formatSize(s.offset))
    case 'rulerMark':
    case 'rulerTip':
    case 'markSize':
    case 'rangeEnd':
    case 'rangeSize':
    case 'ratioGrip':
    case 'typeSpacing':return formatSize(s.value)
    case 'radarGrip':return formatSize(s.value)+(s.part==='rotate'?'°':s.part==='edge'?'%':'')
    case 'bubbleCenter':return '('+formatSize(s.x)+', '+formatSize(s.y)+')'+(s.fixed?'':' · '+formatSize(s.value))
    case 'bubbleRadius':return (s.fixed?t('점 반지름 '):s.scale?t('기준 반지름 '):t('크기 값 '))+formatSize(s.value)
    case 'comboAnchor':return Number.isInteger(s.at)?s.title:t('{0}번째', formatSize(s.at+1))
    case 'comboNode':
    case 'comboLimit':
    case 'columnWidth':
    case 'dimensionSlide':
    case 'tableEdge':return formatSize(s.value)
    case 'columnBody':return s.share===undefined?formatSize(s.value):formatSize(s.share)+'% · '+formatSize(s.value)
    case 'valueEdge':return s.share===undefined?formatSize(s.value):formatSize(s.share)+'%  ↔  '+formatSize(s.other??0)+'%'
    case 'frameCorner':return formatSize(s.w)+' × '+formatSize(s.h)
    case 'legendSort':return t('{0}번', s.rank)
    case 'stripBand':return formatSize(s.from)+' – '+formatSize(s.to)
    case 'stripEdge':
    case 'stripReading':case 'stripPointer':
    case 'stripSite':return t('위치 {0}', formatSize(s.value))
    case 'stripSpan':return t('간격 {0}', formatSize(s.gap))
    case 'stripEnd':return (s.bound?t('연결 '):t('위치 '))+formatSize(s.value)
    case 'stripRungs':return t('{0}칸', s.count)
    case 'cladeLabel':return t('{0} · {1}번째', s.name, s.index)
    case 'cladeNode':return t('{0}{1} · 말단 {2}개', (s.horizontal?t('너비 '):t('높이 ')), formatSize(s.value), s.count)
    case 'siteSlot':return s.enabled?t('있음'):t('없음')
    case 'filamentEdge':return formatSize(s.length)+' · '+formatSize(s.ratio*100)+'%'
    case 'columnGrip':return formatSize(s.value)
    case 'rowInterval':return s.count?t('{0}줄', s.count):formatSize(s.value)
    case 'flowSpacing':return t('간격 {0}', formatSize(s.separation))
    case 'flowJunction':return formatSize(s.value*100)+'%'
    case 'flowNode':return s.angle===undefined?xy:degree(s.angle)
    case 'flowLine':return s.pair?t('이동 {0} · 간격 {1}', formatSize(s.offset??0), formatSize(s.pair)):s.radius?'R '+formatSize(s.radius):t('길이 {0}', formatSize(s.length))
    case 'flowPort':return t('놓을 도형을 선택하세요')
    case 'flowDock':return s.name
    case 'flowWave':return Math.round(s.depth*1000)/10+'%'
    case 'flowBend':return formatSize(s.value)
    case 'flowEdge':return formatSize(s.value)
    case 'cellVector':return s.axis+'  '+formatSize(s.length)+'   '+degree(-s.angle)
    case 'cellSite':
    case 'cutVertex':return s.at.map(formatSize).join(' , ')
    case 'cellRadius':return 'R '+formatSize(s.r)
    case 'cellMeasure':return formatSize(s.value)
    case 'cellMolecule':return degree(-s.angle)+'   '+formatSize(s.length)
    case 'latticeSite':return 'X '+formatSize(s.x)+'  Y '+formatSize(s.y)
    case 'latticeBond':return formatSize(s.length)
    case 'latticeLayer':return t('{0}층   {1}', s.count, formatSize(s.length))
    case 'latticeWidth':return formatSize(s.width)
    case 'latticeScale':return formatSize(s.value*100)+'%'
    case 'tetraTile':return xy
    case 'tetraOxygen':return 'ΔX '+formatSize(s.dx)+'  ΔY '+formatSize(s.dy)
    case 'tetraRepeat':return s.value+(s.rows?t('단'):t('줄'))
    case 'tetraPitch':return formatSize(s.value)
    case 'ringSlice':return formatSize(s.share*100)+'%'
    case 'ringSeam':return s.role==='divider'?formatSize(s.value*100)+'%':degree(s.value)
    case 'ringBand':return 'R '+formatSize(s.value)
    case 'ringThickness':return formatSize(s.width)
    case 'ringGuide':return 'R '+formatSize(s.radius)
    case 'ringGuideTip':return degree(s.value)
    case 'vennSet':return 'X '+formatSize(s.x)+'  Y '+formatSize(s.y)
    case 'vennRadius':return 'R '+formatSize(s.value)
    case 'vennTitle':return degree(s.value)
    case 'vennArea':return 'X '+formatSize(s.x)+'  Y '+formatSize(s.y)
    case 'cloudLayer':return xy
    case 'cloudRadius':return 'R '+formatSize(s.value)
    case 'cloudSpread':return formatSize(s.value*100)+'%'
    case 'cloudAxis':return formatSize(s.length)+'   '+degree(s.angle)
    case 'spinBox':return s.value||t('빈 칸')
    case 'spinArrow':return s.up?'↑':'↓'
    case 'spinAdd':return s.up?t('↑ 추가'):t('↓ 추가')
    case 'spinGap':return formatSize(s.gap)
    case 'spinEdge':return formatSize(s.value)
    case 'sampleFrame':return formatSize(s.w)+' × '+formatSize(s.h)
    case 'sampleEdge':return formatSize(s.value)
    case 'sampleBody':return 'X '+formatSize(s.x)+'  Y '+formatSize(s.y)
    case 'sampleRadius':return 'R '+formatSize(s.r)
    case 'sampleRotate':return degree(s.angle)
    case 'bondSize':return formatSize(s.dot)
    case 'sampleSolo':return xy
    case 'sampleOrbit':return degree(s.angle)+'   '+formatSize(s.r)
    case 'surfaceGrip':return (s.part==='site'?t('조각 '):'')+formatSize(s.value)+(s.unit??'')
    case 'bedControl':return formatSize(s.value)+(s.aux!==undefined?' × '+formatSize(s.aux):s.part==='curve'?'%':'')
    case 'bedEdge':return t('두께 {0}', formatSize(s.thickness))
    case 'blockFace':return s.name
    case 'periodCell':return formatSize(s.from)+' – '+formatSize(s.to)
    case 'periodBreak':return (s.shared?t('공유 경계 '):t('경계 '))+formatSize(s.value)
    case 'periodSize':case 'timeTick':return formatSize(s.value)
    case 'naturalKnot':return (s.index+1)+' / '+s.length+' · '+formatSize(h.x)+', '+formatSize(h.y)
    case 'naturalItem':return s.copies>1?t('{0}개 · {1}, {2}', s.copies, formatSize(h.x), formatSize(h.y)):formatSize(h.x)+', '+formatSize(h.y)
    case 'naturalAxis':return formatSize(s.size)
    case 'treeCrown':case 'grainDetail':return formatSize(s.value*100)+'%'
    case 'naturalCount':return t('{0}개', s.count)
    case 'naturalSpread':return t('간격 {0}', formatSize(Math.hypot(s.dx,s.dy)))
    case 'cupStem':return Math.round(s.lift*100)+'%'
    case 'cupTip':return Math.round(s.depth*100)+'% · '+(s.immersed?t('액체 안'):t('액체 밖'))
    case 'cupReading':return Math.round(s.value*100)+'%'
    case 'glassGraduations':return t('{0}칸', s.count)
    case 'glassClamp':return formatSize(s.width)
    case 'glassBody':return formatSize(s.w)+' × '+formatSize(s.h)
    case 'glassRim':return formatSize(s.dy)
    case 'glassDepth':return formatSize(s.depth)
    case 'glassLevel':return (s.bed?t('퇴적층 '):t('수면 '))+formatSize(s.value*100)+'%'
    case 'glassWidth':return formatSize(s.r*(s.wall?1:2))
    case 'glassBase':return formatSize(s.h)
    case 'glassBed':return formatSize(s.size)
    case 'glassTap':return s.closed===undefined?formatSize(s.value*100)+'%':s.closed?t('닫힘'):t('열림')
    case 'glassLift':return formatSize(s.lift)
    case 'glassRuler':return formatSize(s.height)
    case 'stepPlateau':return t('{0} – {1}   높이 {2}', formatSize(s.from), formatSize(s.to), formatSize(s.value))
    case 'stepSeam':return t('경계 {0}', formatSize(s.value))
    case 'stepRamp':return t('시작 높이 {0}', formatSize(s.value))
    case 'windArrow':return degree(s.angle)+'   '+formatSize(s.value)
    case 'windPitch':
    case 'windSpeed':return formatSize(s.value)
    case 'windSite':return 'X '+formatSize(s.dx)+'   Y '+formatSize(s.dy)
    case 'windScale':return s.tip?'× '+formatSize(s.scale):xy
    case 'resizeSide':return formatSize(s.w)+' × '+formatSize(s.h)
    case 'lineEnd':return formatSize(s.length)+' · '+formatSize(s.angle)+'°'
    case 'fillet':return 'R '+formatSize(s.radius)
    case 'fontScale':return formatSize(s.size)
    case 'colorGrip':return (s.mode==='point'||s.mode==='radius')?formatSize(s.value*100)+'%':formatSize(-s.value)+'°'
    case 'lightSource':return Math.round(s.px*100)+'% · '+Math.round(s.py*100)+'%'
    case 'dashPhase':return formatSize(s.phase)
    case 'symbolRadius':return formatSize(2*s.rx)+' × '+formatSize(2*s.ry)
    case 'slopeContact':return s.value<0?t('왼쪽'):s.value>0?t('오른쪽'):t('가운데')
    case 'slopeBody':return s.mode==='air'?xy:s.mode==='rail'?t('위치 {0}', formatSize(s.value)):t('실 {0}', formatSize(s.value))
    case 'slopeCut':return formatSize(s.value*100)+'%'
    case 'slopeGrade':return formatSize(s.angle)+'° · '+formatSize(s.length)
    case 'slopeWheel':return 'R '+formatSize(s.r)
    case 'slopeSize':return formatSize(s.value)
    case 'slopeNode':return xy
    case 'slopeStrip':return t('폭 {0}', formatSize(s.value))
    case 'cellCorner':return formatSize(s.value*100)+'%'
    case 'spindlePole':
    case 'centromere':return 'X '+formatSize(h.x)+'  Y '+formatSize(h.y)
    case 'armTip':return t('길이 {0}', formatSize(s.length))
    case 'armBend':return t('굽힘 {0}', formatSize(s.value))
    case 'geneBand':return formatSize(s.at*100)+'%'
    case 'fiberLine':return 'Y '+formatSize(h.y)
    case 'fiberGuide':
    case 'fiberTip':
    case 'fiberFeature':return t('거리 {0}', formatSize(s.value))
    case 'fiberScale':return t('단위 길이 {0}', formatSize(s.unit))
    case 'tether':return t('실 길이 {0}', formatSize(s.length))
    case 'bob':return degree(s.angle)
    case 'railSlide':return s.sweep?degree(s.at*s.sweep):formatSize(s.at*100)+'%'
    case 'railGap':return t('간격 {0}', formatSize(s.gap))
    case 'railResistor':return s.radial?formatSize(s.offset):formatSize(s.at*100)+'%'
    case 'loopExtent':return formatSize(s.value)
    case 'loopPin':return s.edge+' '+formatSize(s.value*100)+'%'
    case 'fluxPole':return '↔ '+formatSize(s.distance)
    case 'fluxEdge':return formatSize(s.value)
    case 'fluxAnchor':return formatSize((s.at+1)*50)+'%'
    case 'surfaceCharge':return (s.positive?'＋':'−')+'  '+formatSize(s.spacing)
    case 'hanger':return formatSize(s.value)+(s.peer?'  ↕  '+formatSize(s.peer.length):'')
    case 'clamp':return '↕ '+formatSize(s.down)
    case 'coilPitch':return t('{0}회', s.turns)
    case 'standHook':return '↔ '+formatSize(s.reach)
    case 'pulleyRim':return 'R '+formatSize(s.radius)
    case 'springEnd':return '+ '+formatSize(s.travel)
    case 'scalePanel':return s.movable?xy:formatSize(s.width)
    case 'platform':return formatSize(s.width)
    case 'magnetSplit':return s.first+'  '+formatSize(s.value*100)+'%'
    case 'endCap':return '↕ '+formatSize(s.arc)
    case 'liquidLevel':return s.fraction?formatSize(s.value*100)+'%':formatSize(s.value)
    case 'tubeMouth':return formatSize(s.height)
    case 'tubeSpan':return formatSize(Math.abs(s.other))
    case 'tubeBore':return formatSize(s.width)
    case 'tubeBend':return formatSize(s.depth)
    case 'deviceEdge':return formatSize(s.value)
    case 'deviceDepth':return formatSize(s.dx)+' × '+formatSize(-s.dy)
    case 'cablePlug':return s.name??t('연결 해제')
    case 'stateNode':return 'X '+formatSize(s.x)+'   Y '+formatSize(s.y)
    case 'axisCross':return formatSize(s.value)
    case 'plotSide':return formatSize(s.offset)
    case 'axisFoot':return formatSize(s.value)
    case 'pathArrow':return formatSize(s.at*100)+'%'
    case 'plotCut':return formatSize(s.value)+(s.mode==='waves'?t('개'):s.mode==='span'?'%':'')
    case 'axisBreak':return formatSize(s.at)
    case 'signalProbe':return 'X '+formatSize(s.x)+'   Y '+formatSize(s.y)
    case 'intrusionEdge':return t('너비 {0}', formatSize(s.width))
    case 'intrusionPin':return xy
    case 'faultLine':return formatSize(s.angle)+'°'
    case 'faultPin':return 'X '+formatSize(s.value)
    case 'faultShift':return t('낙차 {0}', formatSize(s.value))
    case 'bedLine':return 'Y '+formatSize(s.y)
    case 'bedEnd':return 'Y '+formatSize(s.value)
    case 'inkGrip':return s.mode==='origin'?'':formatSize(s.value)+(s.mode==='angle'?'°':' px')
    case 'gradientStop':return s.radial?formatSize(s.value*100)+'%':formatSize(s.value)+'°'
    case 'curveKnot':return s.data?'X '+formatSize(s.data.x)+'   Y '+formatSize(s.data.y):xy
    case 'curveTangent':return degree(s.angle)+'   '+formatSize(Math.hypot(s.dx,s.dy))
    case 'waveHeight':return s.amplitude!==undefined?t('진폭 {0}', formatSize(s.amplitude)):t('진폭 {0} · 파고 {1}', formatSize(s.height), formatSize(s.height*2))
    case 'wavePeriod':return s.period!==undefined?t('주기 {0}', formatSize(s.period)):'λ '+formatSize(s.length)
    case 'waterParticle':return formatSize(s.phase)+' λ'
    case 'sounding':return t('X {0}   깊이 {1}', formatSize(s.at), formatSize(s.depth))
    case 'soundMouth':return t('길이 {0}', formatSize(s.depth))
    case 'soundArc':return (s.gap?t('거리 '):t('간격 '))+formatSize(s.pitch)
    case 'soundSpread':return degree(s.spread*2)
    case 'waveFront':return s.move?xy:'λ '+formatSize(s.spacing)
    case 'waveEdge':return t('경계 {0}', formatSize(s.value))
    case 'waveField':return formatSize(s.width)+' × '+formatSize(s.height)
    case 'fringeAnchor':return t('이동 {0}', formatSize(s.value))
    case 'fringePitch':return 'Δx '+formatSize(s.period)
    case 'slitSpacing':return (s.edge?t('폭 '):'d ')+formatSize(s.value)
    case 'sample':return t('{0}차', formatSize(s.order))
    case 'benchPart':return 'X '+formatSize(s.at)
    case 'heightTip':return 'h '+formatSize(s.height)
    case 'focalPoint':return 'f '+formatSize(s.distance)
    case 'noteEnd':return formatSize(s.length)+'   '+degree(-s.angle)
    case 'opticalPoint':return s.at===undefined?xy:s.circular?degree(s.at):formatSize(s.at*100)+'%'
    case 'rayHead':return formatSize(s.at*100)+'%'
    case 'angleArc':return degree(Math.abs(s.sweep))+'   R '+formatSize(s.radius)
    case 'normalEnd':
    case 'emitter':return formatSize(s.length)

    case 'trackTick':
    case 'length':return formatSize(s.value)
    case 'sliderBody':return 'X '+formatSize(s.at)
    case 'lift':return '↑ '+formatSize(s.amount)
    case 'motionArrow':return (s.vertical?s.length>0?'↑ ':'↓ ':s.length>0?'→ ':'← ')+formatSize(Math.abs(s.length))
    case 'wall':return formatSize(s.width)+' × '+formatSize(s.height)
    case 'spring':
    case 'turn':return 'R '+formatSize(s.radius)
    case 'rotate':
    case 'sector':
    case 'direction':return degree(s.value)
    case 'electron':return degree(s.angle)
    case 'parallelArrow':return degree(s.angle)
    case 'momentNeedle':return s.angle===null?t('미표시'):degree(s.angle)
    case 'rippleHeight':return t('진폭 {0}', formatSize(s.height))
    case 'ripplePitch':return t('{0}회  λ {1}', s.cycles, formatSize(s.length))
    case 'vectorTrail':return formatSize(s.value)
    case 'vector':return formatSize(s.value)+'   '+degree(-s.angle)
    case 'particle':return formatSize(s.x)+' , '+formatSize(s.y)
    case 'beakerLip':
    case 'beakerRadius':return formatSize(s.value)
    case 'divider':return formatSize((s.liquid?1-s.fraction:s.fraction)*100)+'%'
    case 'body':return s.angle!==undefined?degree(s.angle):xy
    case 'shell':
    case 'radius':
    case 'radialLevel':return 'R '+formatSize(s.radius)
    case 'semiaxis':return 'R '+formatSize(s.length)
    case 'spectralLine':
    case 'wavelength':return 'λ '+s.value
    case 'level':return 'Y '+formatSize(s.value)
    case 'axis':return formatSize(s.value)
    case 'gap':return formatSize(s.width)
    case 'sharedPair':return formatSize(s.height)
    case 'bond':return formatSize(s.length)
    case 'transitionEnd':return s.level
    case 'transition':return s.radial?degree(-s.angle):'X '+formatSize(h.x)
    case 'generation':
    case 'branch':
    case 'spectrumBand':return 'Y '+formatSize(h.y)
    case 'member':return 'X '+formatSize(h.x)
    default:return xy
  }
}

type Props = {
  parts:PartPick[]; readout?:DragReadout; width:number; handles:Handle[]; z:number; active?:number; focusPart?:string; circuit:boolean
  update:Update; select:(focus?:string)=>void; toggle:(h:Handle)=>void
}
export function GizmoHandles({handles,z,active,focusPart,circuit,update,select,toggle,readout,width,parts}:Props) {
  const [hover,hoverAt]=useState<{index:number;x:number;y:number;label:string}>()
  function keydown(e:KeyboardEvent,handle:Handle,i:number){
    const step=e.shiftKey?10:1
    if((e.key==='Delete'||e.key==='Backspace')&&!handle.focus){
      e.preventDefault()
      return
    }
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault()
      if(e.shiftKey&&handle.focus)toggle(handle)
      else if(handle.click)update(typeof handle.click==='function'?handle.click():handle.click)
      else select(handle.focus)
    }else if(e.key.startsWith('Arrow')){
      if(parts.length>1)return
      e.preventDefault()
      const x=e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0
      const y=e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0
      update((handle.nudge??handle.drag)(x,y),'gizmo-key-'+i)
    }
  }
  const tip=active!==undefined?handles[active]:hover?handles[hover.index]:undefined
  const showHint=active===undefined&&hover&&tip?.label===hover.label&&tip.visual
  const live=tip?.visual&&readout&&active!==undefined ? readout.snap?snapCaption(readout.snap):readout.link?.text??valueOf(tip.visual,tip) : undefined
  const multi=parts.length>1
  const selectedParts=new Set(parts.map(q=>q.focus))
  const manyContours=multi&&parts.every(p=>p.focus.startsWith('iso:'))
  const manyZones=multi&&parts.every(p=>p.focus.startsWith('zone:'))
  const chosen=multi?new Set(resolveParts(handles,parts)):undefined
  const noteMode=!multi&&!!focusPart&&/^:*annotation:\d+$/.test(focusPart)&&handles.some(h=>h.focus===focusPart&&
    ((h.visual?.kind==='annotation'&&h.visual.note)||h.visual?.kind==='noteStroke'))
  // Empty slots have their own hit area. Paint them below the spacing,
  // repeat and resize controls without changing handle identities mid-drag.
  const order = handles.map((_,i)=>i)
  if(handles.some(h=>h.visual?.kind==='kitGrip'||h.visual?.kind==='gridGrip')){
    const cell=(i:number)=>{const v=handles[i].visual;return (v?.kind==='kitGrip'||v?.kind==='gridGrip')&&v.part==='cell'?0:1}
    order.sort((a,b)=>cell(a)-cell(b))
  } else if (focusPart && handles.some(h=>h.visual?.kind==='mapGrip'&&h.showFor)) {
    // Keep the selected area's fill below the border people drag to
    // insert a vertex. Nodes and dials still win over all map hit paths.
    // Sorting indices keeps snapping and drag previews stable.
    const rank = handles.map((h) => {
      if (h.visual?.kind !== 'mapGrip') return 0
      if (h.visual.part === 'zone') return -1
      if (!h.showFor) return 0
      return h.keepSelection ? 2 : 1
    })
    order.sort((a,b)=>rank[a]-rank[b])
  }
  return <>{order.map(i=>{
    const handle=handles[i]
    if(!multi&&handle.visual?.kind==='radarGrip'&&handle.visual.part==='point'){
      if(focusPart==='axis')return null
      if(focusPart?.startsWith('series:')&&!handle.focus?.startsWith('value:'+focusPart.slice(7)+':'))return null
    }
    if(noteMode&&handle.focus!==focusPart&&!/^:*annotation:\d+$/.test(handle.focus??''))return null
    if(manyContours&&handle.focus?.startsWith('isoNode:'))return null
    if(multi&&handle.visual?.kind==='mapGrip'&&['pinCore','pinSize'].includes(handle.visual.part))return null
    if(manyZones&&handle.visual?.kind==='mapGrip'&&['zoneNode','zoneInk'].includes(handle.visual.part))return null
    if(handle.showFor&&!chosen?.has(handle)){
      if(multi){
        if(!handle.showFor.some(k=>selectedParts.has(k))||handle.showFor.length===1&&selectedParts.has(handle.focus??''))return null
      }else if(!handle.showFor.includes(focusPart??''))return null
    }
    const {x,y,cursor,visual,label,focus}=handle
    const transform={transform:'translate('+x*z+' '+y*z+')'}
    if(!visual)return <g key={i} data-handle={i} {...transform} className={'diagram-grip legacy'+(circuit?' circuit-node':'')} style={{cursor}}>
      <title>{label}</title>
      <circle r={10} className="handle-target"/>
      {cursor==='ew-resize'||cursor==='ns-resize'?<TrackGrip angle={cursor==='ns-resize'?90:0}/>:cursor==='nwse-resize'?
        <><path className="part-line" d="M-7,0H0V-7"/><NodeGrip r={3.5}/></>:<NodeGrip r={3.6}/>}
    </g>
    const selected=focus&&(focus===focusPart||selectedParts.has(focus))
    return <g key={i} {...transform} data-handle={i} data-gizmo={visual.kind} data-note={visual.kind==='annotation'&&visual.note?'true':undefined}
       className={'diagram-grip'+(chosen?.has(handle)?' multi-chosen':'')+(selected?' is-selected':'')+(active===i?' is-active':'')}
       onPointerEnter={e=>{
         if(e.buttons||e.pointerType==='touch')return
         const b=e.currentTarget.ownerSVGElement!.getBoundingClientRect()
         const x=e.clientX-b.left,y=e.clientY-b.top
         const index=visual.kind==='isoTrace'?pickContour(handles,i,z,x,y):comboPointAt(handles,i,focusPart,z,x,y)
         hoverAt({index,x:e.clientX,y:e.clientY,label:handles[index].label})
       }}
       onPointerMove={visual.kind==='comboNode'||visual.kind==='isoTrace'?e=>{
         if(e.buttons||e.pointerType==='touch')return
         const b=e.currentTarget.ownerSVGElement!.getBoundingClientRect()
         const x=e.clientX-b.left,y=e.clientY-b.top,index=visual.kind==='isoTrace'?pickContour(handles,i,z,x,y):comboPointAt(handles,i,focusPart,z,x,y)
         if(index!==hover?.index)hoverAt({index,x:e.clientX,y:e.clientY,label:handles[index].label})
       }:undefined}
       onPointerLeave={()=>hoverAt(undefined)}
       onFocus={e=>{if(e.currentTarget.matches(':focus-visible')){
         const r=e.currentTarget.getBoundingClientRect()
         hoverAt({index:i,x:r.left+r.width/2,y:r.top+r.height/2,label})
         if(focus&&!multi&&focus!==focusPart)select(focus)
       }}}
       onBlur={()=>hoverAt(undefined)}
       tabIndex={0} aria-pressed={focus?!!selected:undefined} aria-label={label} aria-description={hint(visual,label,focus)} role="button"
       onKeyDown={e=>keydown(e,handle,i)} style={{cursor}}>
      <Shape shape={visual} z={z}/>
    </g>
  })}
  {tip&&readout?.link&&<LinkTrace link={readout.link} x={tip.x} y={tip.y} z={z}/>}
  <Badge kind="readout" x={live&&readout ? readout.x+(readout.x+badgeWidth(live)+14<width ? 1 : -1)*(14+badgeWidth(live)/2) : 0}
    y={readout ? readout.y+25 : 0} limit={width} text={live || ''}/>
  {showHint&&<GripHint key={hover.index} x={hover.x} y={hover.y} name={tip.label}
    details={hint(showHint,tip.label,tip.focus)} value={valueOf(showHint,tip)}/>}
  </>
}
