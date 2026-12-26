import { t } from '../../src/i18n/index'
import {sectionPresetIds} from '../../src/math/sections/presets'
import {kitPresetIds} from '../../src/probability/presets'
import {mathAssets} from '../../src/math/library'
import {mathPresetIds} from '../../src/math/presets'
import {devicePieces,glassPieces} from '../../src/apparatus/piece-compose'
import {assetFor, course, experimentIds} from '../../src/integrated/catalog'
import {partIds, partKey} from '../../src/integrated/parts'
import type { Insert } from '../objects'
type Kind=Parameters<Insert>[0]
export const sections: [string, Kind[]][] = [
  [t('기본 요소'), ['examDialogue', 'readingPassage', 'newsClip', 'bitmapPlate', 'examPresenter', 'examPaper', 'planSheet', 'examSpinner', 'rect', 'circle', 'rule', 'text', 'examCard', 'drawingGuide', 'fraction', 'image']],
  [t('수학 작도'), mathPresetIds],
  [t('수학 예제'), mathAssets.map(e => e.key)],
  [t('미적분 입체도형'), sectionPresetIds],
  [t('확률과 통계'), [...kitPresetIds,'normalTable','distributionTable','numberDial']],
  [t('장치 부품'), devicePieces],
  [t('유리 용기'), glassPieces],
  [t('실험 부품'), partIds.map(partKey)],
  [t('통합과학 1'), experimentIds.filter(id => course(id) === 1).map(assetFor)],
  [t('통합과학 2'), experimentIds.filter(id => course(id) === 2).map(assetFor)],
  [t('그래프와 표'), ['measurementChart', 'radarChart', 'bubbleChart', 'commuterPlot', 'comboChart', 'annualChart', 'shareChart', 'groupedChart', 'climateChart', 'rainPlot', 'monthlyChart', 'climateDelta', 'rainPanels', 'siteClimates', 'demographicChart', 'compositionChart', 'numberLine', 'columnChart', 'bars', 'lineChart', 'scatter', 'quadrantPlot', 'deviationPlot', 'stepPlot', 'signalPlot', 'table', 'pairGrid', 'choiceGrid', 'crossTable', 'radialDiagram', 'symbolLegend', 'marketComparison']],
  [t('도식과 과정'), ['directRoute', 'routeStrip', 'compareRoutes', 'routeHub', 'flowDiagram', 'decisionFlow', 'decisionKey', 'critiqueFlow', 'critiqueKey', 'flowCycle', 'setDiagram', 'intervalStrip', 'eventTimeline', 'contourDrawing']],
  [t('물리학'), ['suspensionLab', 'examCar', 'trajectory', 'motionTrack', 'pendulum', 'apparatusScene', 'pulleyExperiment', 'scaleExperiment', 'soundExperiment', 'rayDiagram', 'opticalBench', 'fringePattern', 'wavefronts', 'statePath', 'circuit', 'railCircuit', 'chargedBodies', 'magneticMoments', 'fieldLines', 'inductionLoop', 'inclineTrack', 'fieldDiagram', 'motionComparison', 'lensComparison', 'swingComparison']],
  [t('화학'), ['phaseBoundary', 'vaporPressure', 'waterDensity', 'waterMolecule', 'waterNetwork', 'reactionPath', 'haworth', 'molecule', 'electronShell', 'orbitalBoxes', 'pointCloud', 'energyLevels', 'spectrum', 'vesselSystem', 'beakers', 'calorimeter', 'glassware', 'manometer', 'crystalCell', 'latticeNetwork', 'particleScene']],
  [t('생명과학'), ['lipidMembrane', 'pedigree', 'nerveDiagram', 'chromosomeSet', 'divisionTree', 'readingStrip', 'locusTrack', 'sarcomere', 'cladogram']],
  [t('지구과학'), ['isolineMap', 'flatProfile', 'terrainProfile', 'profileLevels', 'seismicStations', 'seismicMap', 'seismicPair', 'seismicCandidates', 'seismicSection', 'pressureMap', 'sedimentSurface', 'dishPair', 'crackSample', 'rippleSample', 'sedimentBlock', 'strata', 'windField', 'oceanWave', 'orbitSystem', 'periodChart', 'tetrahedralNet', 'naturalSymbols']],
  [t('지도'), ['worldMap', 'koreaMap', 'finnoKoreanMap', 'capitalDistrict', 'elevationProfile', 'sectionLegend', 'fieldTripSheet', 'capitalComparison', 'windMap', 'gridMap', 'emptyGridMap', 'terrainMap', 'emptyField', 'studyAreas', 'coordinateGrid', 'mapLegend']],
]

export const hasPreview = (kind:Kind) => kind !== 'mathBlank' && kind !== 'bitmapPlate' && kind !== 'image' && kind !== 'text' && kind !== 'circuit' && kind !== 'fraction'
export const previewPath = (kind:Kind) => '/objects/' + kind + '.svg'
