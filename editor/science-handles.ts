import {strataHandles} from './strata-handles'
import type { StrataMark } from '../src/strata-types'
import {strataPart,removeStrataPart} from '../src/strata-edit'
import {trajectoryHandles} from './trajectory-handles'
import type { TrajectoryMark } from '../src/trajectory-types'
import {trajectoryPart,removeTrajectoryPart} from '../src/trajectory-edit'
import {numberLineHandles} from './number-line-handles'
import type { NumberLineMark } from '../src/number-line-types'
import {numberLinePart,removeNumberLinePart} from '../src/number-line-edit'
import {columnHandles} from './column-handles'
import type { ColumnChartMark } from '../src/column-types'
import {columnPart,removeColumnPart} from '../src/column-edit'
import {inclineHandles} from './incline-handles'
import type { InclineTrackMark } from '../src/incline-types'
import {inclinePart,removeInclinePart} from '../src/incline-edit'
import {guideHandles} from './guide-handles'
import type { DrawingGuideMark } from '../src/guide-types'
import {guidePart,removeGuidePart} from '../src/guide-edit'
import {windHandles} from './wind-handles'
import type { WindFieldMark } from '../src/wind-types'
import {windPart,removeWindPart} from '../src/wind-edit'
import {glassHandles} from './glass-handles'
import type { GlasswareMark } from '../src/glass-types'
import {glassPart,removeGlassPart} from '../src/glass-edit'
import {naturalHandles} from './natural-handles'
import type { NaturalSymbolsMark } from '../src/natural-types'
import {naturalPart,removeNaturalPart} from '../src/natural-edit'
import {periodHandles} from './period-handles'
import type { PeriodChartMark } from '../src/period-types'
import {periodPart,removePeriodPart} from '../src/period-edit'
import {particleHandles} from './particle-handles'
import type { ParticleSceneMark } from '../src/particle-types'
import {particlePart,removeParticlePart} from '../src/particle-edit'
import {spinHandles} from './spin-handles'
import type { OrbitalBoxesMark } from '../src/spin-types'
import {spinPart,removeSpinPart} from '../src/spin-edit'
import {cloudHandles} from './cloud-handles'
import type { PointCloudMark } from '../src/cloud-types'
import {cloudPart,removeCloudPart} from '../src/cloud-edit'
import {vennHandles} from './venn-handles'
import type { SetDiagramMark } from '../src/types'
import {vennPart,removeVennPart} from '../src/venn-edit'
import {radialHandles} from './radial-handles'
import type { RadialDiagramMark } from '../src/radial-types'
import {radialPart,removeRadialPart} from '../src/radial-edit'
import {tetraHandles} from './tetra-handles'
import type { TetrahedralNetMark } from '../src/tetra-types'
import {tetraPart,removeTetraPart} from '../src/tetra-edit'
import {latticeHandles} from './lattice-handles'
import type { LatticeNetworkMark } from '../src/lattice-types'
import {latticePart,removeLatticePart} from '../src/lattice-edit'
import {crystalHandles} from './crystal-handles'
import type { CrystalCellMark } from '../src/crystal-types'
import {crystalPart,removeCrystalPart} from '../src/crystal-edit'
import {flowHandles} from './flow-handles'
import type { FlowDiagramMark } from '../src/flow-types'
import {flowPart,removeFlowPart} from '../src/flow-edit'
import {livingHandles} from './living-handles'
import {livingPart,removeLivingPart,type LivingMark} from '../src/living-edit'
import {stripHandles} from './strip-handles'
import type { IntervalStripMark } from '../src/strip-types'
import {stripPart,removeStripPart} from '../src/strip-edit'
import {chromosomeHandles} from './chromosome-handles'
import type { ChromosomeSetMark } from '../src/chromosome-types'
import {chromosomePart,removeChromosomePart} from '../src/chromosome-edit'
import {nerveHandles} from './nerve-handles'
import type { NerveDiagramMark } from '../src/nerve-types'
import {nervePart,removeNervePart} from '../src/nerve-edit'
import {pendulumHandles} from './pendulum-handles'
import type { PendulumMark } from '../src/pendulum-types'
import {pendulumPart,removePendulumPart} from '../src/pendulum-edit'
import {railHandles} from './rail-handles'
import type { RailCircuitMark } from '../src/rail-types'
import {railPart,removeRailPart} from '../src/rail-edit'
import {signalHandles} from './signal-handles'
import type { SignalPlotMark } from '../src/signal-types'
import {signalPart,removeSignalPart} from '../src/signal-edit'
import {keyHandles} from './key-handles'
import type { SymbolLegendMark } from '../src/key-types'
import {keyPart,removeKeyPart} from '../src/key-edit'
import {inductionHandles} from './induction-handles'
import type { InductionLoopMark } from '../src/induction-types'
import {inductionPart,removeInductionPart} from '../src/induction-edit'
import {fluxHandles} from './flux-handles'
import type { FieldLinesMark } from '../src/flux-types'
import {fluxPart,removeFluxPart} from '../src/flux-edit'
import {manometerHandles} from './manometer-handles'
import type { ManometerMark } from '../src/manometer-types'
import {manometerPart,removeManometerPart} from '../src/manometer-edit'
import {contourHandles} from './contour-handles'
import type { ContourDrawingMark } from '../src/contour-types'
import {contourPart,removeContourPart} from '../src/contour-edit'
import {apparatusHandles} from './apparatus-handles'
import type { ApparatusSceneMark } from '../src/apparatus-types'
import {apparatusPart,removeApparatusPart} from '../src/apparatus-edit'
import {stateHandles} from './state-handles'
import type { StatePathMark } from '../src/state-types'
import {statePart,removeStatePart} from '../src/state-edit'
import {oceanHandles} from './ocean-handles'
import type { OceanWaveMark } from '../src/ocean-types'
import {oceanPart,removeOceanPart} from '../src/ocean-edit'
import {waveHandles} from './wave-handles'
import type { WavefrontMark } from '../src/wave-types'
import {wavePart,removeWavePart} from '../src/wave-edit'
import {fringeHandles} from './fringe-handles'
import type { FringePatternMark } from '../src/fringe-types'
import {fringePart,removeFringePart} from '../src/fringe-edit'
import {benchHandles} from './bench-handles'
import type { OpticalBenchMark } from '../src/bench-types'
import {benchPart,removeBenchPart} from '../src/bench-edit'
import {annotationIndex,annotationHandles,type ScienceMark} from './annotation-handles'
import {scienceKind} from './science-catalog'
import {rayHandles} from './ray-handles'
import type { RayDiagramMark } from '../src/ray-types'
import {rayPart,removeRayPart} from '../src/ray-edit'
import {motionHandles} from './motion-handles'
import type { MotionTrackMark } from '../src/motion-types'
import {motionPart,removeMotionPart} from '../src/motion-edit'
import {moleculeHandles} from './molecule-handles'
import {shellHandles} from './shell-handles'
import type {MoleculeMark,ElectronShellMark} from '../src/chemistry-types'
import {moleculePart,removeMoleculePart} from '../src/molecule-edit'
import {shellPart,removeShellPart} from '../src/shell-edit'
import {spectrumHandles} from './spectrum-handles'
import type { SpectrumMark } from '../src/spectrum-types'
import {spectrumPart,removeSpectrumPart} from '../src/spectrum-edit'
import {energyHandles} from './energy-handles'
import type { EnergyLevelsMark } from '../src/energy-types'
import {energyPart,removeEnergyPart} from '../src/energy-edit'
import {orbitPart,removeOrbitPart} from '../src/orbit-edit'
import {orbitHandles} from './orbit-handles'
import {fieldPart,removeFieldPart} from '../src/field-edit'
import {fieldHandles} from './field-handles'
import type { FieldDiagramMark, OrbitSystemMark, FigureMark, PedigreeMark, VesselSystemMark } from '../src/types'
import { pedigreeLayout } from '../src/pedigree'
import { printLabelWidth } from '../src/typography'
import { offsetGrip } from './label-handles'
import { across, beakerProfile, chambers, axisLength, dividerBounds, dividerPoint, dividerThickness, vesselHeight, vesselPorts, vesselTransfer } from '../src/vessel-geometry'
import { removeVesselPart, vesselPart } from '../src/vessel-edit'
import { removeMember } from '../src/science-edit'
import { round, type Path, type RecordNode } from './model'
import type { Handle } from './gizmo'

export function hasSciencePart(mark: RecordNode, id: string) {
  if(scienceKind(mark.type)&&annotationIndex(mark as ScienceMark,id)>=0)return true
  switch (mark.type) {
    case 'molecule': return !!moleculePart(mark as MoleculeMark,id)
    case 'electronShell': return !!shellPart(mark as ElectronShellMark,id)
    case 'energyLevels': return !!energyPart(mark as EnergyLevelsMark,id)
    case 'spectrum': return !!spectrumPart(mark as SpectrumMark,id)
    case 'motionTrack': return !!motionPart(mark as MotionTrackMark,id)
    case 'rayDiagram': return !!rayPart(mark as RayDiagramMark,id)
    case 'opticalBench': return !!benchPart(mark as OpticalBenchMark,id)
    case 'fringePattern': return !!fringePart(mark as FringePatternMark,id)
    case 'wavefronts': return !!wavePart(mark as WavefrontMark,id)
    case 'oceanWave': return !!oceanPart(mark as OceanWaveMark,id)
    case 'statePath': return !!statePart(mark as StatePathMark,id)
    case 'apparatusScene': return !!apparatusPart(mark as ApparatusSceneMark,id)
    case 'contourDrawing': return !!contourPart(mark as ContourDrawingMark,id)
    case 'manometer': return !!manometerPart(mark as ManometerMark,id)
    case 'fieldLines': return !!fluxPart(mark as FieldLinesMark,id)
    case 'inductionLoop': return !!inductionPart(mark as InductionLoopMark,id)
    case 'symbolLegend': return !!keyPart(mark as SymbolLegendMark,id)
    case 'signalPlot': return !!signalPart(mark as SignalPlotMark,id)
    case 'railCircuit': return !!railPart(mark as RailCircuitMark,id)
    case 'pendulum': return !!pendulumPart(mark as PendulumMark,id)
    case 'nerveDiagram': return !!nervePart(mark as NerveDiagramMark,id)
    case 'chromosomeSet': return !!chromosomePart(mark as ChromosomeSetMark,id)
    case 'intervalStrip': return !!stripPart(mark as IntervalStripMark,id)
    case 'sarcomere':
    case 'locusTrack':
    case 'cladogram': return !!livingPart(mark as LivingMark,id)
    case 'flowDiagram': return !!flowPart(mark as FlowDiagramMark,id)
    case 'crystalCell': return !!crystalPart(mark as CrystalCellMark,id)
    case 'latticeNetwork': return !!latticePart(mark as LatticeNetworkMark,id)
    case 'tetrahedralNet': return !!tetraPart(mark as TetrahedralNetMark,id)
    case 'radialDiagram': return !!radialPart(mark as RadialDiagramMark,id)
    case 'setDiagram': return !!vennPart(mark as SetDiagramMark,id)
    case 'pointCloud': return !!cloudPart(mark as PointCloudMark,id)
    case 'orbitalBoxes': return !!spinPart(mark as OrbitalBoxesMark,id)
    case 'particleScene': return !!particlePart(mark as ParticleSceneMark,id)
    case 'periodChart': return !!periodPart(mark as PeriodChartMark,id)
    case 'naturalSymbols': return !!naturalPart(mark as NaturalSymbolsMark,id)
    case 'glassware': return !!glassPart(mark as GlasswareMark,id)
    case 'windField': return !!windPart(mark as WindFieldMark,id)
    case 'drawingGuide': return !!guidePart(mark as DrawingGuideMark,id)
    case 'columnChart': return !!columnPart(mark as ColumnChartMark,id)
    case 'numberLine': return !!numberLinePart(mark as NumberLineMark,id)
    case 'trajectory': return !!trajectoryPart(mark as TrajectoryMark,id)
    case 'strata': return !!strataPart(mark as StrataMark,id)
    case 'inclineTrack': return !!inclinePart(mark as InclineTrackMark,id)
    case 'fieldDiagram': return !!fieldPart(mark as FieldDiagramMark,id)
    case 'orbitSystem': return !!orbitPart(mark as OrbitSystemMark,id)
    case 'pedigree': return (mark as PedigreeMark).members.some(m => m.id === id)
    case 'vesselSystem': return !!vesselPart(mark as VesselSystemMark, id)
    default: return false
  }
}
export function removeSciencePart(mark: RecordNode, id: string): FigureMark | undefined {
  if(scienceKind(mark.type)){
    const m=mark as ScienceMark
    const i=annotationIndex(m,id)
    if(i>=0)return {...m,annotations:m.annotations!.filter((_,j)=>j!==i)}
  }
  switch (mark.type) {
    case 'molecule': return removeMoleculePart(mark as MoleculeMark,id)
    case 'electronShell': return removeShellPart(mark as ElectronShellMark,id)
    case 'energyLevels': return removeEnergyPart(mark as EnergyLevelsMark,id)
    case 'spectrum': return removeSpectrumPart(mark as SpectrumMark,id)
    case 'motionTrack': return removeMotionPart(mark as MotionTrackMark,id)
    case 'rayDiagram': return removeRayPart(mark as RayDiagramMark,id)
    case 'opticalBench': return removeBenchPart(mark as OpticalBenchMark,id)
    case 'fringePattern': return removeFringePart(mark as FringePatternMark,id)
    case 'wavefronts': return removeWavePart(mark as WavefrontMark,id)
    case 'oceanWave': return removeOceanPart(mark as OceanWaveMark,id)
    case 'statePath': return removeStatePart(mark as StatePathMark,id)
    case 'apparatusScene': return removeApparatusPart(mark as ApparatusSceneMark,id)
    case 'contourDrawing': return removeContourPart(mark as ContourDrawingMark,id)
    case 'manometer': return removeManometerPart(mark as ManometerMark,id)
    case 'fieldLines': return removeFluxPart(mark as FieldLinesMark,id)
    case 'inductionLoop': return removeInductionPart(mark as InductionLoopMark,id)
    case 'symbolLegend': return removeKeyPart(mark as SymbolLegendMark,id)
    case 'signalPlot': return removeSignalPart(mark as SignalPlotMark,id)
    case 'railCircuit': return removeRailPart(mark as RailCircuitMark,id)
    case 'pendulum': return removePendulumPart(mark as PendulumMark,id)
    case 'nerveDiagram': return removeNervePart(mark as NerveDiagramMark,id)
    case 'chromosomeSet': return removeChromosomePart(mark as ChromosomeSetMark,id)
    case 'intervalStrip': return removeStripPart(mark as IntervalStripMark,id)
    case 'sarcomere':
    case 'locusTrack':
    case 'cladogram': return removeLivingPart(mark as LivingMark,id)
    case 'flowDiagram': return removeFlowPart(mark as FlowDiagramMark,id)
    case 'crystalCell': return removeCrystalPart(mark as CrystalCellMark,id)
    case 'latticeNetwork': return removeLatticePart(mark as LatticeNetworkMark,id)
    case 'tetrahedralNet': return removeTetraPart(mark as TetrahedralNetMark,id)
    case 'radialDiagram': return removeRadialPart(mark as RadialDiagramMark,id)
    case 'setDiagram': return removeVennPart(mark as SetDiagramMark,id)
    case 'pointCloud': return removeCloudPart(mark as PointCloudMark,id)
    case 'orbitalBoxes': return removeSpinPart(mark as OrbitalBoxesMark,id)
    case 'particleScene': return removeParticlePart(mark as ParticleSceneMark,id)
    case 'periodChart': return removePeriodPart(mark as PeriodChartMark,id)
    case 'naturalSymbols': return removeNaturalPart(mark as NaturalSymbolsMark,id)
    case 'glassware': return removeGlassPart(mark as GlasswareMark,id)
    case 'windField': return removeWindPart(mark as WindFieldMark,id)
    case 'drawingGuide': return removeGuidePart(mark as DrawingGuideMark,id)
    case 'columnChart': return removeColumnPart(mark as ColumnChartMark,id)
    case 'numberLine': return removeNumberLinePart(mark as NumberLineMark,id)
    case 'trajectory': return removeTrajectoryPart(mark as TrajectoryMark,id)
    case 'strata': return removeStrataPart(mark as StrataMark,id)
    case 'inclineTrack': return removeInclinePart(mark as InclineTrackMark,id)
    case 'fieldDiagram': return removeFieldPart(mark as FieldDiagramMark,id)
    case 'orbitSystem': return removeOrbitPart(mark as OrbitSystemMark,id)
    case 'pedigree': return removeMember(mark as PedigreeMark, id)
    case 'vesselSystem': return removeVesselPart(mark as VesselSystemMark, id)
  }
}

const clamp = (v:number, lo:number, hi:number) => Math.max(lo,Math.min(hi,v))
const translate = (path: Path, {x,y}: {x:number;y:number}): Handle['drag'] =>
  (dx,dy) => [[[...path,'x'],round(x+dx)],[[...path,'y'],round(y+dy)]]

function pedigreeHandles(m: PedigreeMark, base: Path): Handle[] {
  const handles:Handle[]=[]
  const start = Math.min(...m.members.map(p=>p.x))-m.size*.65
  const end = Math.max(...m.members.map(p=>p.x))+m.size*.65
  m.generations.forEach((y,row)=>{
    const lo=Math.min(y,(m.generations[row-1]??-Infinity)+m.size*1.35)
    const hi=Math.max(y,(m.generations[row+1]??Infinity)-m.size*1.35)
    handles.push({
      x:start,y,cursor:'ns-resize',label:(row+1)+'세대 높이',
      visual:{kind:'generation',span:end-start,row:row+1},
      drag:(_,dy)=>[[[...base,'generations',row],round(clamp(y+dy,lo,hi))]]
    })
  })
  pedigreeLayout(m).forEach(({x,y,xs,branchY,nextY},i)=>{
    if(xs.length<2)return
    const a=Math.min(x,...xs), b=Math.max(x,...xs)
    handles.push({x:(a+b)/2,y:branchY,cursor:'ns-resize',label:'자녀 분기 위치',
      visual:{kind:'branch',span:b-a},
      drag:(_,dy)=>[[[...base,'families',i,'branch'],round(clamp((branchY+dy-y)/(nextY-y),.05,.95))]]
    })
  })
  m.members.forEach((member,i)=>{
    const shape=m.symbols.find(s=>s.id===member.symbol)?.shape??'unknown'
    handles.push({
      x:member.x,y:m.generations[member.generation],label:'구성원 '+(member.label||member.id),
      cursor:'ew-resize',focus:member.id,
      visual:{kind:'member',shape,radius:shape==='unknown'?(m.fontSize??m.size*.7)*.48:m.size/2},
      drag:dx=>[[[...base,'members',i,'x'],round(member.x+dx)]]
    })
  })
  if(m.legend) {
    const {x,y,size=m.size*.67,gap=size*.28,rowHeight=size*1.4,fontSize=size*.8}=m.legend
    const rows=m.symbols.filter(s=>s.title)
    const width=size+gap+Math.max(0,...rows.map(s=>printLabelWidth(s.title,fontSize)))
    const height=size+Math.max(0,rows.length-1)*rowHeight
    handles.push({x:x-size/2+width/2,y:y-size/2+height/2,cursor:'move',label:'범례 이동',
      visual:{kind:'legend',width,height},drag:translate([...base,'legend'],m.legend)})
  }
  return handles
}

function vesselHandles(m:VesselSystemMark,base:Path):Handle[]{
  const bodies:Handle[]=[], grips:Handle[]=[]
  for(const [i,v] of m.vessels.entries()){
    const path=[...base,'vessels',i]
    const h=vesselHeight(v), w=v.width, x=v.x+w/2,y=v.y+h/2,roundVessel=v.shape!=='box'
    const focus="v:"+v.id,beaker=v.open==='top'&&!v.wall,profile=beakerProfile(v)
    if(beaker){
      const {lip,radius}=profile
      const set=(field:'lip'|'radius',n:number)=>[[[...path,field],Math.max(.1,round(n))]] satisfies ReturnType<Handle['drag']>
      grips.push({x:v.x+w+lip,y:v.y,focus,label:v.id+' 입구 벌어짐',showFor:[focus],cursor:'ew-resize',
        visual:{kind:'beakerLip',value:lip},drag:dx=>set('lip',Math.min(w*.25,h*.25,lip+dx))})
      grips.push({x:v.x+radius,y:v.y+h-radius,focus,label:v.id+' 바닥 둥글기',showFor:[focus],cursor:'nesw-resize',
        visual:{kind:'beakerRadius',value:radius},drag:(dx,dy)=>set('radius',Math.min(w/2,h/2,radius+(dx-dy)/2))})
    }
    bodies.push({x,y,cursor:'move',label:'용기 '+v.id+' 이동',focus,drag:translate(path,v),
      visual:{kind:'vessel',width:w,height:h,round:roundVessel,open:v.open,profile:beaker?{x,y,d:profile.outline()}:undefined}})
    chambers(v).forEach(({chamber:c,x,y,width,height},j)=>{
      if(!c.text)return
      const p=[...path,'chambers',j]
      grips.push(offsetGrip({...c,leading:c.lineHeight??m.lineHeight},{x:x+width/2,y:y+height/2},m.fontSize??28,p,focus,
        v.id+' 용기 표기 '+(j+1)))
    })
    if(roundVessel){
      const u=Math.SQRT1_2
      grips.push({x:x+u*w/2,y:y+u*w/2,focus,cursor:'nwse-resize',label:'용기 '+v.id+' 반지름',
        visual:{kind:'radius',radius:w/2,angle:45},
        drag:(dx,dy)=>{
          const diameter=round(Math.max(2,(v.wall??0)*2+1,w+2*(dx+dy)*u))
          return [[[...path,'width'],diameter],[[...path,'x'],round(x-diameter/2)],[[...path,'y'],round(y-diameter/2)]]
        }})
    }else{
      const ds=v.dividers??[]
      // Keep even very narrow liquid layers and stacks of pistons valid when shrinking.
      let minAxis=2
      const positions=[0,...ds.map(d=>d.at),1]
      const half=[0,...ds.map(d=>dividerThickness(v,d)/2),0]
      for(let k=1;k<positions.length;k++)minAxis=Math.max(minAxis,(half[k-1]+half[k]+.01)/(positions[k]-positions[k-1]))
      const min=(v.wall??0)*2+2
      grips.push({x:v.x+w,y:v.y+h,focus,cursor:'nwse-resize',label:'용기 '+v.id+' 크기',visual:{kind:'corner'},
        drag:(dx,dy)=>[
          [[...path,'width'],round(Math.max(min,across(v)?minAxis:2,w+dx))],
          [[...path,'height'],round(Math.max(min,across(v)?2:minAxis,h+dy))]
        ]})
      ds.forEach((d,j)=>{
        const horizontal=!across(v),len=axisLength(v),bounds=dividerBounds(v,j)
        const p=[...path,'dividers',j], focus='d:'+j+':'+v.id
        grips.push({...dividerPoint(v,d),focus,cursor:horizontal?'ns-resize':'ew-resize',
          label:v.id+' · '+({piston:'피스톤',surface:'경계면',wall:'칸막이'}[d.kind])+' '+(j+1),
          visual:{kind:'divider',horizontal,liquid:beaker&&d.kind==='surface',length:horizontal?dividerPoint(v,d,1).x-dividerPoint(v,d,0).x:h,thickness:dividerThickness(v,d),low:(bounds.min-d.at)*len,
            high:(bounds.max-d.at)*len,fraction:d.at,locked:!!d.lock,phase:d.kind==='surface'},
          drag:(dx,dy)=>{
            const delta=(horizontal?dy:dx)/len, pad=Math.min(.002,(bounds.max-bounds.min)*.2)
            return [[[...p,'at'],clamp(Math.round((d.at+delta)*1e6)/1e6,bounds.min+pad,bounds.max-pad)]]
          }})
        if(d.label){
          const anchor=dividerPoint(v,d,d.label.along), {dx,dy,text,fontSize=(m.fontSize??28)*.8}=d.label
          const width=Math.max(fontSize,printLabelWidth(text,fontSize))
          grips.push({x:anchor.x+dx+(dx<0?-1:1)*width/2,y:anchor.y+dy,focus,cursor:'move',label:'피스톤 설명 이동',
            visual:{kind:'annotation',width,height:fontSize},
            drag:(u,t)=>[[[...p,'label','dx'],round(dx+u)],[[...p,'label','dy'],round(dy+t)]]})
        }
      })
    }
  }
  vesselPorts(m).forEach((ports,i)=>{
    const {link,from,to,center,vertical}=ports
    const path=[...base,'links',i], focus='link:'+i, dx=to.x-from.x,dy=to.y-from.y, len=Math.hypot(dx,dy)
    const angle=Math.atan2(dy,dx)*180/Math.PI, loop=link.kind==='bypass'
    if(link.kind==='arrow'){
      const [a,b]=[link.from,link.to].map(id=>m.vessels.find(v=>v.id===id)!)
      const {start,end,mid,length}=vesselTransfer(ports,m.fontSize??28)
      grips.push({...mid,focus,label:'상태 변화 화살표',cursor:vertical?'ew-resize':'ns-resize',
        visual:{kind:'transfer',angle,length:Math.max(1,length)},
        drag:(u,v)=>[
          [[...path,'fromAt'],clamp(round((link.fromAt??.5)+(vertical?u/a.width:v/vesselHeight(a))),0,1)],
          [[...path,'toAt'],clamp(round((link.toAt??.5)+(vertical?u/b.width:v/vesselHeight(b))),0,1)]
        ]})
      for(const first of [true,false]){
        const k=first?'fromAt':'toAt',v=first?a:b
        grips.push({...(first?start:end),focus,showFor:[focus],label:first?'상태 변화 시작점':'상태 변화 끝점',
          cursor:vertical?'ew-resize':'ns-resize',visual:{kind:'noteEnd',angle,arrow:!first,length},
          drag:(x,y)=>[[[...path,k],clamp(round((link[k]??.5)+(vertical?x/v.width:y/vesselHeight(v))),0,1)]]})
      }
    }else{
      grips.push({...center,focus,label:'꼭지 '+link.from+'–'+link.to,cursor:vertical?'ns-resize':'ew-resize',
        visual:{kind:'valve',angle:loop?0:angle,size:link.width??8,open:!!link.open},
        click:[[[...path,'open'],!link.open]],
        drag:(u,v)=>[[[...path,'at'],clamp(round((link.at??.5)+(u*dx+v*dy)/Math.max(1,len*len)),.1,.9)]]})
    }
    link.notes?.forEach((q,k)=>grips.push({
      ...offsetGrip(q,center,link.fontSize??(m.fontSize??28)*.8,[...path,'notes',k],focus,'연결 표기 '+(k+1)),showFor:undefined
    }))
  })
  m.callouts?.forEach((note,i)=>{
    const fs=note.fontSize??(m.fontSize??28)*.8,lines=note.text.split('\n')
    grips.push({x:note.x,y:note.y,focus:'callout:'+i,label:note.text+' 지시선',cursor:'move',
      visual:{kind:'annotation',width:Math.max(fs,...lines.map(line=>printLabelWidth(line,fs))),height:fs*lines.length*1.24},
      drag:translate([...base,'callouts',i],note)})
  })
  return [...bodies,...grips]
}

export function scienceHandles(mark:RecordNode, base:Path):Handle[]{
  const parts=objectHandles(mark,base)
  if(!scienceKind(mark.type)||!mark.annotations?.length)return parts
  const {items,ends}=annotationHandles(mark as ScienceMark,base)
  return [...items,...parts,...ends]
}
function objectHandles(mark:RecordNode, base:Path):Handle[]{
  switch(mark.type) {
    case 'molecule': return moleculeHandles(mark as MoleculeMark,base)
    case 'electronShell': return shellHandles(mark as ElectronShellMark,base)
    case 'energyLevels': return energyHandles(mark as EnergyLevelsMark,base)
    case 'spectrum': return spectrumHandles(mark as SpectrumMark,base)
    case 'motionTrack': return motionHandles(mark as MotionTrackMark,base)
    case 'rayDiagram': return rayHandles(mark as RayDiagramMark,base)
    case 'opticalBench': return benchHandles(mark as OpticalBenchMark,base)
    case 'fringePattern': return fringeHandles(mark as FringePatternMark,base)
    case 'wavefronts': return waveHandles(mark as WavefrontMark,base)
    case 'oceanWave': return oceanHandles(mark as OceanWaveMark,base)
    case 'statePath': return stateHandles(mark as StatePathMark,base)
    case 'apparatusScene': return apparatusHandles(mark as ApparatusSceneMark,base)
    case 'contourDrawing': return contourHandles(mark as ContourDrawingMark,base)
    case 'manometer': return manometerHandles(mark as ManometerMark,base)
    case 'fieldLines': return fluxHandles(mark as FieldLinesMark,base)
    case 'inductionLoop': return inductionHandles(mark as InductionLoopMark,base)
    case 'symbolLegend': return keyHandles(mark as SymbolLegendMark,base)
    case 'signalPlot': return signalHandles(mark as SignalPlotMark,base)
    case 'railCircuit': return railHandles(mark as RailCircuitMark,base)
    case 'pendulum': return pendulumHandles(mark as PendulumMark,base)
    case 'nerveDiagram': return nerveHandles(mark as NerveDiagramMark,base)
    case 'chromosomeSet': return chromosomeHandles(mark as ChromosomeSetMark,base)
    case 'intervalStrip': return stripHandles(mark as IntervalStripMark,base)
    case 'sarcomere':
    case 'locusTrack':
    case 'cladogram': return livingHandles(mark as LivingMark,base)
    case 'flowDiagram': return flowHandles(mark as FlowDiagramMark,base)
    case 'crystalCell': return crystalHandles(mark as CrystalCellMark,base)
    case 'latticeNetwork': return latticeHandles(mark as LatticeNetworkMark,base)
    case 'tetrahedralNet': return tetraHandles(mark as TetrahedralNetMark,base)
    case 'radialDiagram': return radialHandles(mark as RadialDiagramMark,base)
    case 'setDiagram': return vennHandles(mark as SetDiagramMark,base)
    case 'pointCloud': return cloudHandles(mark as PointCloudMark,base)
    case 'orbitalBoxes': return spinHandles(mark as OrbitalBoxesMark,base)
    case 'particleScene': return particleHandles(mark as ParticleSceneMark,base)
    case 'periodChart': return periodHandles(mark as PeriodChartMark,base)
    case 'naturalSymbols': return naturalHandles(mark as NaturalSymbolsMark,base)
    case 'glassware': return glassHandles(mark as GlasswareMark,base)
    case 'windField': return windHandles(mark as WindFieldMark,base)
    case 'drawingGuide': return guideHandles(mark as DrawingGuideMark,base)
    case 'columnChart': return columnHandles(mark as ColumnChartMark,base)
    case 'numberLine': return numberLineHandles(mark as NumberLineMark,base)
    case 'trajectory': return trajectoryHandles(mark as TrajectoryMark,base)
    case 'strata': return strataHandles(mark as StrataMark,base)
    case 'inclineTrack': return inclineHandles(mark as InclineTrackMark,base)
    case 'fieldDiagram': return fieldHandles(mark as FieldDiagramMark,base)
    case 'orbitSystem': return orbitHandles(mark as OrbitSystemMark,base)
    case 'pedigree': return pedigreeHandles(mark as PedigreeMark,base)
    case 'vesselSystem': return vesselHandles(mark as VesselSystemMark,base)
    default: return []
  }
}
