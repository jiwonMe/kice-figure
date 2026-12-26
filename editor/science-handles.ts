import { t as tr } from '../src/i18n/index'
import {routeStripPart,removeRouteStripPart} from '../src/diagrams/route-strip/edit'
import type {RouteStripMark} from '../src/diagrams/route-strip/types'
import {routeStripHandles} from './diagrams/route-strip/handles'
import {profileHandles} from './earth/profile/handles'
import {profilePart,removeProfilePart} from '../src/earth/profile/parts'
import type {TerrainProfileMark} from '../src/earth/profile/types'
import {seismicHandles} from './earth/seismic/handles'
import {seismicPath,removeSeismicPart,type Plate as SeismicPlate} from '../src/earth/seismic/parts'
import {gridHandles} from './maps/grid/handles'
import {mapHandles} from './maps/map-handles'
import {editPoints,pointSelection} from '../src/maps/pin-selection'
import {zoneHandles} from './maps/zones/page-handles'
import {routeHandles} from './maps/routes/page-handles'
import {zonePartOf,removeZonePart} from '../src/maps/zones/parts'
import {routePartOf,removeRoutePart} from '../src/maps/routes/parts'
import type {MapObject} from '../src/maps/map-places'
import type {GridMapMark} from '../src/maps/grid/types'
import {gridPart,removeGridPart} from '../src/maps/grid/edit'
import {isolineHandles} from './earth/isoline/handles'
import type {IsolineMapMark} from '../src/earth/isoline/types'
import {isolinePart,removeIsolinePart} from '../src/earth/isoline/edit'
import {sedimentSurfaceHandles} from './earth/sediment-surface-handles'
import type { SedimentSurfaceMark } from '../src/earth/sediment-surface-types'
import {sedimentSurfacePart,removeSedimentSurfacePart} from '../src/earth/sediment-surface-edit'
import {sedimentBlockHandles} from './earth/sediment-block-handles'
import type { SedimentBlockMark } from '../src/earth/sediment-block-types'
import {sedimentBlockPart,removeSedimentBlockPart} from '../src/earth/sediment-block-edit'
import {radarHandles} from './charts/radar-handles'
import type { RadarChartMark } from '../src/charts/radar-types'
import {radarPart,removeRadarPart} from '../src/charts/radar-edit'
import {newsClipHandles} from './diagrams/news/handles'
import type {NewsClipMark} from '../src/diagrams/news/types'
import {examDialogueHandles} from './diagrams/exam-dialogue-handles'
import type { ExamDialogueMark } from '../src/diagrams/exam-dialogue-types'
import {examDialoguePart,removeExamDialoguePart} from '../src/diagrams/exam-dialogue-edit'
import {bubbleHandles} from './charts/bubble-handles'
import type { BubbleChartMark } from '../src/charts/bubble-types'
import {bubblePart,removeBubblePart} from '../src/charts/bubble-edit'
import {bitmapHandles} from './illustration/bitmap-handles'
import {noteIndex,removePlatePart} from '../src/illustration/bitmap-edit'
import type {BitmapPlateMark} from '../src/illustration/bitmap-types'
import {spinnerHandles} from './diagrams/spinner/handles'
import type {ExamSpinnerMark} from '../src/diagrams/spinner/types'
import {presenterHandles} from './diagrams/presenter/handles'
import type {ExamPresenterMark} from '../src/diagrams/presenter/types'
import {examPaperHandles} from './diagrams/exam-paper-handles'
import type { ExamPaperMark } from '../src/diagrams/exam-paper-types'
import {examPaperPart,removeExamPaperPart} from '../src/diagrams/exam-paper-edit'
import {comboHandles} from './charts/combo-handles'
import type { ComboChartMark } from '../src/charts/combo-types'
import {comboPart,removeComboPart} from '../src/charts/combo-edit'
import {strataHandles} from './earth/strata-handles'
import type { StrataMark } from '../src/earth/strata-types'
import {strataPart,removeStrataPart} from '../src/earth/strata-edit'
import {trajectoryHandles} from './physics/mechanics/trajectory-handles'
import type { TrajectoryMark } from '../src/physics/mechanics/trajectory-types'
import {trajectoryPart,removeTrajectoryPart} from '../src/physics/mechanics/trajectory-edit'
import {numberLineHandles} from './charts/number-line-handles'
import type { NumberLineMark } from '../src/charts/number-line-types'
import {numberLinePart,removeNumberLinePart} from '../src/charts/number-line-edit'
import {columnHandles} from './charts/column-handles'
import type { ColumnChartMark } from '../src/charts/column-types'
import {columnPart,removeColumnPart} from '../src/charts/column-edit'
import {inclineHandles} from './physics/mechanics/incline-handles'
import type { InclineTrackMark } from '../src/physics/mechanics/incline-types'
import {inclinePart,removeInclinePart} from '../src/physics/mechanics/incline-edit'
import {guideHandles} from './drawing/guide-handles'
import type { DrawingGuideMark } from '../src/drawing/guide-types'
import {guidePart,removeGuidePart} from '../src/drawing/guide-edit'
import {windHandles} from './earth/wind-handles'
import type { WindFieldMark } from '../src/earth/wind-types'
import {windPart,removeWindPart} from '../src/earth/wind-edit'
import {glassHandles} from './apparatus/glass-handles'
import type { GlasswareMark } from '../src/apparatus/glass-types'
import {glassPart,removeGlassPart} from '../src/apparatus/glass-edit'
import {naturalHandles} from './earth/natural-handles'
import type { NaturalSymbolsMark } from '../src/earth/natural-types'
import {naturalPart,removeNaturalPart} from '../src/earth/natural-edit'
import {periodHandles} from './earth/period-handles'
import type { PeriodChartMark } from '../src/earth/period-types'
import {periodPart,removePeriodPart} from '../src/earth/period-edit'
import {particleHandles} from './chemistry/particle-handles'
import type { ParticleSceneMark } from '../src/chemistry/particle-types'
import {particlePart,removeParticlePart} from '../src/chemistry/particle-edit'
import {spinHandles} from './chemistry/spin-handles'
import type { OrbitalBoxesMark } from '../src/chemistry/spin-types'
import {spinPart,removeSpinPart} from '../src/chemistry/spin-edit'
import {cloudHandles} from './chemistry/cloud-handles'
import type { PointCloudMark } from '../src/chemistry/cloud-types'
import {cloudPart,removeCloudPart} from '../src/chemistry/cloud-edit'
import {vennHandles} from './diagrams/venn-handles'
import type { SetDiagramMark } from '../src/types'
import {vennPart,removeVennPart} from '../src/diagrams/venn-edit'
import {radialHandles} from './charts/radial-handles'
import type { RadialDiagramMark } from '../src/charts/radial-types'
import {radialPart,removeRadialPart} from '../src/charts/radial-edit'
import {tetraHandles} from './earth/tetra-handles'
import type { TetrahedralNetMark } from '../src/earth/tetra-types'
import {tetraPart,removeTetraPart} from '../src/earth/tetra-edit'
import {latticeHandles} from './chemistry/lattice-handles'
import type { LatticeNetworkMark } from '../src/chemistry/lattice-types'
import {latticePart,removeLatticePart} from '../src/chemistry/lattice-edit'
import {crystalHandles} from './chemistry/crystal-handles'
import type { CrystalCellMark } from '../src/chemistry/crystal-types'
import {crystalPart,removeCrystalPart} from '../src/chemistry/crystal-edit'
import {flowHandles} from './diagrams/flow-handles'
import type { FlowDiagramMark } from '../src/diagrams/flow-types'
import {flowPart,removeFlowPart} from '../src/diagrams/flow-edit'
import {livingHandles} from './biology/living-handles'
import {livingPart,removeLivingPart,type LivingMark} from '../src/biology/living-edit'
import {stripHandles} from './diagrams/strip-handles'
import type { IntervalStripMark } from '../src/diagrams/strip-types'
import {stripPart,removeStripPart} from '../src/diagrams/strip-edit'
import {chromosomeHandles} from './biology/chromosome-handles'
import type { ChromosomeSetMark } from '../src/biology/chromosome-types'
import {chromosomePart,removeChromosomePart} from '../src/biology/chromosome-edit'
import {nerveHandles} from './biology/nerve-handles'
import type { NerveDiagramMark } from '../src/biology/nerve-types'
import {nervePart,removeNervePart} from '../src/biology/nerve-edit'
import {pendulumHandles} from './physics/mechanics/pendulum-handles'
import type { PendulumMark } from '../src/physics/mechanics/pendulum-types'
import {pendulumPart,removePendulumPart} from '../src/physics/mechanics/pendulum-edit'
import {railHandles} from './physics/electricity/rail-handles'
import type { RailCircuitMark } from '../src/physics/electricity/rail-types'
import {railPart,removeRailPart} from '../src/physics/electricity/rail-edit'
import {signalHandles} from './charts/signal-handles'
import type { SignalPlotMark } from '../src/charts/signal-types'
import {signalPart,removeSignalPart} from '../src/charts/signal-edit'
import {keyHandles} from './diagrams/key-handles'
import {sectionHandles} from './math/sections/section-handles'
import type {Solid} from '../src/math/sections/types'
import {kitHandles} from './probability/kit-handles'
import {itemIndex,deleteItem} from '../src/probability/edit'
import type {Kit} from '../src/probability/types'
import { cardHandles } from './diagrams/card-handles'
import type { ExamCardMark } from '../src/diagrams/card-types'
import type { SymbolLegendMark } from '../src/diagrams/key-types'
import {keyPart,removeKeyPart} from '../src/diagrams/key-edit'
import {inductionHandles} from './physics/electricity/induction-handles'
import type { InductionLoopMark } from '../src/physics/electricity/induction-types'
import {inductionPart,removeInductionPart} from '../src/physics/electricity/induction-edit'
import {fluxHandles} from './physics/electricity/flux-handles'
import type { FieldLinesMark } from '../src/physics/electricity/flux-types'
import {fluxPart,removeFluxPart} from '../src/physics/electricity/flux-edit'
import {manometerHandles} from './apparatus/manometer-handles'
import type { ManometerMark } from '../src/apparatus/manometer-types'
import {manometerPart,removeManometerPart} from '../src/apparatus/manometer-edit'
import {contourHandles} from './drawing/contour-handles'
import type { ContourDrawingMark } from '../src/drawing/contour-types'
import {contourPart,removeContourPart} from '../src/drawing/contour-edit'
import {apparatusHandles} from './apparatus/apparatus-handles'
import type { ApparatusSceneMark } from '../src/apparatus/apparatus-types'
import {apparatusPart,removeApparatusPart} from '../src/apparatus/apparatus-edit'
import {stateHandles} from './charts/state-handles'
import type { StatePathMark } from '../src/charts/state-types'
import {statePart,removeStatePart} from '../src/charts/state-edit'
import {oceanHandles} from './earth/ocean-handles'
import type { OceanWaveMark } from '../src/earth/ocean-types'
import {oceanPart,removeOceanPart} from '../src/earth/ocean-edit'
import {waveHandles} from './physics/waves/wave-handles'
import type { WavefrontMark } from '../src/physics/waves/wave-types'
import {wavePart,removeWavePart} from '../src/physics/waves/wave-edit'
import {fringeHandles} from './physics/waves/fringe-handles'
import type { FringePatternMark } from '../src/physics/waves/fringe-types'
import {fringePart,removeFringePart} from '../src/physics/waves/fringe-edit'
import {benchHandles} from './physics/waves/bench-handles'
import type { OpticalBenchMark } from '../src/physics/waves/bench-types'
import {benchPart,removeBenchPart} from '../src/physics/waves/bench-edit'
import {annotationIndex,annotationHandles,type ScienceMark} from './properties/annotation-handles'
import {scienceKind} from './science-catalog'
import {rayHandles} from './physics/waves/ray-handles'
import type { RayDiagramMark } from '../src/physics/waves/ray-types'
import {rayPart,removeRayPart} from '../src/physics/waves/ray-edit'
import {motionHandles} from './physics/mechanics/motion-handles'
import type { MotionTrackMark } from '../src/physics/mechanics/motion-types'
import {motionPart,removeMotionPart} from '../src/physics/mechanics/motion-edit'
import {moleculeHandles} from './chemistry/molecule-handles'
import {shellHandles} from './chemistry/shell-handles'
import type {MoleculeMark,ElectronShellMark} from '../src/chemistry/chemistry-types'
import {moleculePart,removeMoleculePart} from '../src/chemistry/molecule-edit'
import {shellPart,removeShellPart} from '../src/chemistry/shell-edit'
import {spectrumHandles} from './chemistry/spectrum-handles'
import type { SpectrumMark } from '../src/chemistry/spectrum-types'
import {spectrumPart,removeSpectrumPart} from '../src/chemistry/spectrum-edit'
import {energyHandles} from './chemistry/energy-handles'
import type { EnergyLevelsMark } from '../src/chemistry/energy-types'
import {energyPart,removeEnergyPart} from '../src/chemistry/energy-edit'
import {orbitPart,removeOrbitPart} from '../src/earth/orbit-edit'
import {orbitHandles} from './earth/orbit-handles'
import {fieldPart,removeFieldPart} from '../src/physics/electricity/field-edit'
import {fieldHandles} from './physics/electricity/field-handles'
import type { FieldDiagramMark, OrbitSystemMark, FigureMark, PedigreeMark, VesselSystemMark } from '../src/types'
import { pedigreeLayout } from '../src/biology/pedigree'
import { printLabelWidth } from '../src/print/typography'
import { offsetGrip } from './properties/label-handles'
import { across, beakerProfile, chambers, axisLength, dividerBounds, dividerPoint, dividerThickness, vesselHeight, vesselPorts, vesselTransfer } from '../src/apparatus/vessel-geometry'
import { removeVesselPart, vesselPart } from '../src/apparatus/vessel-edit'
import { removeMember } from '../src/science-edit'
import { round, type Path, type RecordNode } from './model'
import type { Handle } from './canvas/gizmo'

export function hasSciencePart(mark: RecordNode, id: string) {
  if(mark.type==='worldMap'||mark.type==='koreaMap')return !!pointSelection(mark as MapObject,[id])||!!routePartOf(mark as MapObject,id)||!!zonePartOf(mark as MapObject,id)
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
    case 'examSpinner': return /^slice:\d+$/.test(id) && !!mark.slices[Number(id.slice(6))]
    case 'probabilityKit': return !!mark.items[itemIndex(id)]
    case 'examCard': return id==='body'||(id==='badge'||id==='pointer')&&!!mark[id]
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
    case 'comboChart': return !!comboPart(mark as ComboChartMark,id)
    case 'bitmapPlate': return noteIndex(mark as BitmapPlateMark,id)>=0
    case 'examPaper': return !!examPaperPart(mark as ExamPaperMark,id)
    case 'bubbleChart': return !!bubblePart(mark as BubbleChartMark,id)
    case 'examDialogue': return !!examDialoguePart(mark as ExamDialogueMark,id)
    case 'radarChart': return !!radarPart(mark as RadarChartMark,id)
    case 'sedimentBlock': return !!sedimentBlockPart(mark as SedimentBlockMark,id)
    case 'routeStrip': return !!routeStripPart(mark as RouteStripMark,id)
    case 'terrainProfile': return !!profilePart(mark as TerrainProfileMark,id)
    case 'seismicMap': case 'seismicSection': return !!seismicPath(mark as SeismicPlate,id)
    case 'gridMap': return !!gridPart(mark as GridMapMark,id)
    case 'isolineMap': return !!isolinePart(mark as IsolineMapMark,id)
    case 'sedimentSurface': return !!sedimentSurfacePart(mark as SedimentSurfaceMark,id)
    case 'inclineTrack': return !!inclinePart(mark as InclineTrackMark,id)
    case 'fieldDiagram': return !!fieldPart(mark as FieldDiagramMark,id)
    case 'orbitSystem': return !!orbitPart(mark as OrbitSystemMark,id)
    case 'pedigree': return (mark as PedigreeMark).members.some(m => m.id === id)
    case 'vesselSystem': return !!vesselPart(mark as VesselSystemMark, id)
    default: return false
  }
}
export function removeSciencePart(mark: RecordNode, id: string): FigureMark | undefined {
  if(mark.type==='worldMap'||mark.type==='koreaMap'){
    const m=mark as MapObject
    const indices=pointSelection(m,[id])
    if(indices)return editPoints(m,indices,'remove')?.next
    return removeRoutePart(m,id)??removeZonePart(m,id)
  }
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
    case 'examSpinner': {
      const m=mark as ExamSpinnerMark
      if(!hasSciencePart(mark,id)||m.slices.length<=2)return
      return {...m,slices:m.slices.filter((_,i)=>i!==Number(id.slice(6)))}
    }
    case 'probabilityKit': return deleteItem(mark as Kit,itemIndex(id))
    case 'examCard': {
      if(id==='badge'||id==='pointer'){
        const next={...mark}
        delete next[id]
        return next as ExamCardMark
      }
      return undefined
    }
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
    case 'comboChart': return removeComboPart(mark as ComboChartMark,id)
    case 'bitmapPlate': return removePlatePart(mark as BitmapPlateMark,id)
    case 'examPaper': return removeExamPaperPart(mark as ExamPaperMark,id)
    case 'bubbleChart': return removeBubblePart(mark as BubbleChartMark,id)
    case 'examDialogue': return removeExamDialoguePart(mark as ExamDialogueMark,id)
    case 'radarChart': return removeRadarPart(mark as RadarChartMark,id)
    case 'sedimentBlock': return removeSedimentBlockPart(mark as SedimentBlockMark,id)
    case 'routeStrip': return removeRouteStripPart(mark as RouteStripMark,id)
    case 'terrainProfile': return removeProfilePart(mark as TerrainProfileMark,id)
    case 'seismicMap': case 'seismicSection': return removeSeismicPart(mark as SeismicPlate,id)
    case 'gridMap': return removeGridPart(mark as GridMapMark,id)
    case 'isolineMap': return removeIsolinePart(mark as IsolineMapMark,id)
    case 'sedimentSurface': return removeSedimentSurfacePart(mark as SedimentSurfaceMark,id)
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
      x:start,y,cursor:'ns-resize',label:tr('{0}세대 높이', (row+1)),
      visual:{kind:'generation',span:end-start,row:row+1},
      drag:(_,dy)=>[[[...base,'generations',row],round(clamp(y+dy,lo,hi))]]
    })
  })
  pedigreeLayout(m).forEach(({x,y,xs,branchY,nextY},i)=>{
    if(xs.length<2)return
    const a=Math.min(x,...xs), b=Math.max(x,...xs)
    handles.push({x:(a+b)/2,y:branchY,cursor:'ns-resize',label:tr('자녀 분기 위치'),
      visual:{kind:'branch',span:b-a},
      drag:(_,dy)=>[[[...base,'families',i,'branch'],round(clamp((branchY+dy-y)/(nextY-y),.05,.95))]]
    })
  })
  m.members.forEach((member,i)=>{
    const shape=m.symbols.find(s=>s.id===member.symbol)?.shape??'unknown'
    handles.push({
      x:member.x,y:m.generations[member.generation],label:tr('구성원 {0}', (member.label||member.id)),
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
    handles.push({x:x-size/2+width/2,y:y-size/2+height/2,cursor:'move',label:tr('범례 이동'),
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
      grips.push({x:v.x+w+lip,y:v.y,focus,label:tr('{0} 입구 벌어짐', v.id),showFor:[focus],cursor:'ew-resize',
        visual:{kind:'beakerLip',value:lip},drag:dx=>set('lip',Math.min(w*.25,h*.25,lip+dx))})
      grips.push({x:v.x+radius,y:v.y+h-radius,focus,label:tr('{0} 바닥 둥글기', v.id),showFor:[focus],cursor:'nesw-resize',
        visual:{kind:'beakerRadius',value:radius},drag:(dx,dy)=>set('radius',Math.min(w/2,h/2,radius+(dx-dy)/2))})
    }
    bodies.push({x,y,cursor:'move',label:tr('용기 {0} 이동', v.id),focus,drag:translate(path,v),
      visual:{kind:'vessel',width:w,height:h,round:roundVessel,open:v.open,profile:beaker?{x,y,d:profile.outline()}:undefined}})
    chambers(v).forEach(({chamber:c,x,y,width,height},j)=>{
      if(!c.text)return
      const p=[...path,'chambers',j]
      grips.push(offsetGrip({...c,leading:c.lineHeight??m.lineHeight},{x:x+width/2,y:y+height/2},m.fontSize??28,p,focus,
        tr('{0} 용기 표기 {1}', v.id, (j+1))))
    })
    if(roundVessel){
      const u=Math.SQRT1_2
      grips.push({x:x+u*w/2,y:y+u*w/2,focus,cursor:'nwse-resize',label:tr('용기 {0} 반지름', v.id),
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
      grips.push({x:v.x+w,y:v.y+h,focus,cursor:'nwse-resize',label:tr('용기 {0} 크기', v.id),visual:{kind:'corner'},
        drag:(dx,dy)=>[
          [[...path,'width'],round(Math.max(min,across(v)?minAxis:2,w+dx))],
          [[...path,'height'],round(Math.max(min,across(v)?2:minAxis,h+dy))]
        ]})
      ds.forEach((d,j)=>{
        const horizontal=!across(v),len=axisLength(v),bounds=dividerBounds(v,j)
        const p=[...path,'dividers',j], focus='d:'+j+':'+v.id
        grips.push({...dividerPoint(v,d),focus,cursor:horizontal?'ns-resize':'ew-resize',
          label:v.id+' · '+({piston:tr('피스톤'),surface:tr('경계면'),wall:tr('칸막이')}[d.kind])+' '+(j+1),
          visual:{kind:'divider',horizontal,liquid:beaker&&d.kind==='surface',length:horizontal?dividerPoint(v,d,1).x-dividerPoint(v,d,0).x:h,thickness:dividerThickness(v,d),low:(bounds.min-d.at)*len,
            high:(bounds.max-d.at)*len,fraction:d.at,locked:!!d.lock,phase:d.kind==='surface'},
          drag:(dx,dy)=>{
            const delta=(horizontal?dy:dx)/len, pad=Math.min(.002,(bounds.max-bounds.min)*.2)
            return [[[...p,'at'],clamp(Math.round((d.at+delta)*1e6)/1e6,bounds.min+pad,bounds.max-pad)]]
          }})
        if(d.label){
          const anchor=dividerPoint(v,d,d.label.along), {dx,dy,text,fontSize=(m.fontSize??28)*.8}=d.label
          const width=Math.max(fontSize,printLabelWidth(text,fontSize))
          grips.push({x:anchor.x+dx+(dx<0?-1:1)*width/2,y:anchor.y+dy,focus,cursor:'move',label:tr('피스톤 설명 이동'),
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
      grips.push({...mid,focus,label:tr('상태 변화 화살표'),cursor:vertical?'ew-resize':'ns-resize',
        visual:{kind:'transfer',angle,length:Math.max(1,length)},
        drag:(u,v)=>[
          [[...path,'fromAt'],clamp(round((link.fromAt??.5)+(vertical?u/a.width:v/vesselHeight(a))),0,1)],
          [[...path,'toAt'],clamp(round((link.toAt??.5)+(vertical?u/b.width:v/vesselHeight(b))),0,1)]
        ]})
      for(const first of [true,false]){
        const k=first?'fromAt':'toAt',v=first?a:b
        grips.push({...(first?start:end),focus,showFor:[focus],label:first?tr('상태 변화 시작점'):tr('상태 변화 끝점'),
          cursor:vertical?'ew-resize':'ns-resize',visual:{kind:'noteEnd',angle,arrow:!first,length},
          drag:(x,y)=>[[[...path,k],clamp(round((link[k]??.5)+(vertical?x/v.width:y/vesselHeight(v))),0,1)]]})
      }
    }else{
      grips.push({...center,focus,label:tr('꼭지 {0}–{1}', link.from, link.to),cursor:vertical?'ns-resize':'ew-resize',
        visual:{kind:'valve',angle:loop?0:angle,size:link.width??8,open:!!link.open},
        click:[[[...path,'open'],!link.open]],
        drag:(u,v)=>[[[...path,'at'],clamp(round((link.at??.5)+(u*dx+v*dy)/Math.max(1,len*len)),.1,.9)]]})
    }
    link.notes?.forEach((q,k)=>grips.push({
      ...offsetGrip(q,center,link.fontSize??(m.fontSize??28)*.8,[...path,'notes',k],focus,tr('연결 표기 {0}', (k+1))),showFor:undefined
    }))
  })
  m.callouts?.forEach((note,i)=>{
    const fs=note.fontSize??(m.fontSize??28)*.8,lines=note.text.split('\n')
    grips.push({x:note.x,y:note.y,focus:'callout:'+i,label:tr('{0} 지시선', note.text),cursor:'move',
      visual:{kind:'annotation',width:Math.max(fs,...lines.map(line=>printLabelWidth(line,fs))),height:fs*lines.length*1.24},
      drag:translate([...base,'callouts',i],note)})
  })
  return [...bodies,...grips]
}

export function scienceHandles(mark:RecordNode, base:Path, z=1, focused?:string[]):Handle[]{
  if(mark.type==='worldMap'||mark.type==='koreaMap'){
    const m=mark as MapObject
    if(focused?.some(k=>k.startsWith('pin:'))) return mapHandles(m,base,-m.x,-m.y,z).handles
    return [...routeHandles(m,base,z),...zoneHandles(m,base,z,0,0)]
  }
  const parts=mark.type==='routeStrip'?routeStripHandles(mark as RouteStripMark,base,z):
    mark.type==='terrainProfile'?profileHandles(mark as TerrainProfileMark,base,z):
    mark.type==='seismicMap'||mark.type==='seismicSection'?seismicHandles(mark as SeismicPlate,base,z):
    mark.type==='particleScene'?particleHandles(mark as ParticleSceneMark,base,z):
    mark.type==='examSpinner'?spinnerHandles(mark as ExamSpinnerMark,base,z,focused):
    mark.type==='gridMap'?gridHandles(mark as GridMapMark,base,z,focused):
    mark.type==='isolineMap'?isolineHandles(mark as IsolineMapMark,base,z,focused):objectHandles(mark,base)
  if(!scienceKind(mark.type)||!mark.annotations?.length)return parts
  const {items,ends}=annotationHandles(mark as ScienceMark,base)
  return [...items,...parts,...ends]
}
function objectHandles(mark:RecordNode, base:Path):Handle[]{
  switch(mark.type) {
    case 'lipidMembrane': {
      const a = (mark.angle ?? 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a)
      const circular = mark.form === 'vesicle'
      const half = mark.width / 2, edge = mark.height / 2 + (circular ? half : 0)
      const minHeight = mark.headRadius ? mark.headRadius * 4 + .1 : 1
      return [
        {x:0,y:0,label:tr('막 이동'),cursor:'move',drag:translate(base,mark as {x:number;y:number})},
        {x:half*cos,y:half*sin,label:circular ? tr('중심선 지름') : tr('막 너비'),cursor:'ew-resize',
          drag:(u,v)=>[[[...base,'width'],Math.max(circular ? mark.height+1 : 1,mark.width+2*(u*cos+v*sin))]]},
        {x:edge*sin,y:-edge*cos,label:tr('막 두께'),cursor:'ns-resize',
          drag:(u,v)=>[[[...base,'height'],Math.min(circular ? mark.width-.1 : 1e4,
            Math.max(minHeight,mark.height+2*(u*sin-v*cos)))]]}
      ]
    }
    case 'haworth': return [
      {x:0,y:0,label:tr('고리 이동'),cursor:'move',drag:translate(base,mark as {x:number;y:number})},
      {x:mark.radius,y:0,label:tr('고리 반지름'),cursor:'ew-resize',
        drag:u=>[[[...base,'radius'],Math.max(10,Math.round((mark.radius+u)*10)/10)]]}
    ]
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
    case 'sectionSolid': return sectionHandles(mark as Solid,base)
    case 'probabilityKit': return kitHandles(mark as Kit,base)
    case 'examCard': return cardHandles(mark as ExamCardMark,base)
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
    case 'periodChart': return periodHandles(mark as PeriodChartMark,base)
    case 'naturalSymbols': return naturalHandles(mark as NaturalSymbolsMark,base)
    case 'glassware': return glassHandles(mark as GlasswareMark,base)
    case 'windField': return windHandles(mark as WindFieldMark,base)
    case 'drawingGuide': return guideHandles(mark as DrawingGuideMark,base)
    case 'columnChart': return columnHandles(mark as ColumnChartMark,base)
    case 'numberLine': return numberLineHandles(mark as NumberLineMark,base)
    case 'trajectory': return trajectoryHandles(mark as TrajectoryMark,base)
    case 'strata': return strataHandles(mark as StrataMark,base)
    case 'comboChart': return comboHandles(mark as ComboChartMark,base)
    case 'bitmapPlate': return bitmapHandles(mark as BitmapPlateMark,base)
    case 'examPresenter': return presenterHandles(mark as ExamPresenterMark,base)
    case 'examPaper': return examPaperHandles(mark as ExamPaperMark,base)
    case 'bubbleChart': return bubbleHandles(mark as BubbleChartMark,base)
    case 'newsClip': return newsClipHandles(mark as NewsClipMark,base)
    case 'examDialogue': return examDialogueHandles(mark as ExamDialogueMark,base)
    case 'radarChart': return radarHandles(mark as RadarChartMark,base)
    case 'sedimentBlock': return sedimentBlockHandles(mark as SedimentBlockMark,base)
    case 'sedimentSurface': return sedimentSurfaceHandles(mark as SedimentSurfaceMark,base)
    case 'inclineTrack': return inclineHandles(mark as InclineTrackMark,base)
    case 'fieldDiagram': return fieldHandles(mark as FieldDiagramMark,base)
    case 'orbitSystem': return orbitHandles(mark as OrbitSystemMark,base)
    case 'pedigree': return pedigreeHandles(mark as PedigreeMark,base)
    case 'vesselSystem': return vesselHandles(mark as VesselSystemMark,base)
    default: return []
  }
}
