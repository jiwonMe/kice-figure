/** Print lengths are in document units. Grips and hit slop stay in screen pixels. */
export type FieldShape =
  | {kind: 'particle'; radius:number; angle?:number; x:number; y:number; positive:boolean; negative:boolean}
  | {kind:'ripplePitch';length:number;angle:number;cycles:number}
  | {kind:'rippleHeight';height:number;angle:number}
  | {kind:'vectorTrail';length:number;angle:number;value:number}
  | {kind: 'vector'; length:number; angle:number; value:number; head:number}
  | {kind: 'region'; sector?:{x:number;y:number;d:string};corners:{x:number;y:number}[]}
  | {kind:'parallelArrow';angle:number;count:number;length:number}
  | {kind:'fieldCell';size:number;visible:boolean;dot:boolean}
  | {kind:'momentNeedle';radius:number;angle:number|null}
  | {kind: 'fieldSign'; direction:'into'|'out'|'unknown'}
  | {kind: 'axis'; angle:number; length:number; value:number}
  | {kind: 'wire'; angle:number; length:number}
  | {kind: 'wireEnd'; angle:number}
  | {kind: 'current'; angle:number; length:number}

export type EnergyShape =
  | {kind:'level';length:number;extra:number;hidden:boolean;value:number}
  | {kind:'radialLevel';start:number;sweep:number;angle:number;radius:number}
  | {kind:'band';width:number;height:number}
  | {kind:'bandEdge';angle:number;length:number}
  | {kind:'transition';angle:number;length:number;from:string;to:string;double:boolean;radial:boolean}
  | {kind:'transitionEnd';tip:boolean;angle:number;level:string}
  | {kind:'photon';angle:number;length:number;incoming:boolean}
  | {kind:'energyBreak';length:number}

export type SpectrumShape =
 | {kind:'spectrumBand';width:number;height:number;dark:boolean}
 | {kind:'spectralLine';height:number;width:number;value:number;locked:boolean;distance:number}
 | {kind:'wavelength';height:number;value:number}

export type ChemistryShape =
  | {kind:'bond';angle:number;length:number;order:number;lewis:boolean;trim:number;spacing:number;pairGap:number}
  | {kind:'chemicalSite';size:number;width:number;action:'stretch'|'move'|'branch'}
  | {kind:'lonePair';angle:number;present:boolean;gap:number}
  | {kind:'addBranch';span:number;up:boolean}
  | {kind:'gap';width:number}
  | {kind:'shell';radius:number;electrons:number;angle:number}
  | {kind:'electron';radius:number;angle:number;present:boolean}
  | {kind:'nucleus';radius:number}
  | {kind:'sharedPair';height:number;gap:number;count:number;radius:number}

export type MotionShape =
 | {kind:'soundMouth';sign:number;aperture:number;depth:number}
 | {kind:'soundArc';sign:number;pitch:number;gap:boolean;d:string;x:number;y:number;primary:boolean}
 | {kind:'soundSpread';angle:number;spread:number;radius:number}
 | {kind:'track';length:number}
 | {kind:'sliderBody';paths:string[];width:number;height:number;at:number;group:string;linked:boolean}
 | {kind:'lift';amount:number}
 | {kind:'contact';side:string}
 | {kind:'motionArrow';vertical:boolean;length:number;inward:boolean}
 | {kind:'motionInterval';width:number;height:number}
 | {kind:'trackTick';length:number;value:number;skew:number}
 | {kind:'spring';length:number;angle:number;radius:number;coils:number;d?:string;x?:number;y?:number}
 | {kind:'wall';width:number;height:number;left:boolean}
 | {kind:'length';vertical:boolean;value:number}
 | {kind:'turn';radius:number}

export type RayShape =
  | {kind:'opticalPoint';surface?:string;angle?:number;at?:number;circular?:boolean;dot?:number}
  | {kind:'rayHead';angle:number;at:number;size:number;inset:number}
  | {kind:'opticalPath';d:string;x:number;y:number;style:'boundary'|'ray'|'normal'|'medium'|'guide'}
  | {kind:'angleArc';d:string;x:number;y:number;radius:number;sweep:number;angle:number}
  | {kind:'normalEnd';angle:number;length:number}
  | {kind:'emitter';angle:number;width:number;length:number}

export type BenchShape =
  | {kind:'benchPart';d?:string;width:number;height:number;at:number;offset:number;rail?:number}
  | {kind:'heightTip';height:number}
  | {kind:'focalPoint';distance:number;right:boolean}

export type FringeShape =
  | {kind:'fringeStrip';width:number;height:number;vertical:boolean}
  | {kind:'fringeAnchor';span:number;vertical:boolean;value:number}
  | {kind:'fringePitch';period:number;vertical:boolean;sign:number}
  | {kind:'sample';radius:number;vertical:boolean;order:number}
  | {kind:'slitSpacing';angle:number;value:number;edge:boolean;sign:number;gap:number}

export type WaveShape =
  | {kind:'waveSource';angle?:number;span?:number;thickness?:number}
  | {kind:'waveFront';d:string;x:number;y:number;angle:number;spacing:number;move:boolean;crest:boolean;principal:boolean}
  | {kind:'wavePoint';dot:number;mode:'free'|'on'|'joint';paths:string[];x:number;y:number}
  | {kind:'waveEdge';length:number;angle:number;value:number}
  | {kind:'waveField';width:number;height:number}
export type ProfileShape =
 | {kind:'bedLine';d:string;x:number;y:number;clip?:string;gap:number}
 | {kind:'intrusionEdge';sign:-1|1;width:number}
 | {kind:'intrusionPin';edge:boolean;width:number}
 | {kind:'faultLine';angle:number;length:number}
 | {kind:'faultPin';top:boolean;value:number}
 | {kind:'faultShift';dx:number;value:number}
 | {kind:'bedEnd';right:boolean;value:number}
 | {kind:'inkGrip';mode:'angle'|'spacing'|'pitch'|'origin';angle:number;extent:number;value:number;count?:number}
 | {kind:'gradientStop';outline?:{d:string;x:number;y:number};rx:number;ry:number;dx:number;dy:number;start:string;end:string;value:number;radial:boolean}
 | {kind:'contourPath';d:string;clip?:string;outer?:string;x:number;y:number;filled:boolean;group?:string}
 | {kind:'curveAdd';index:number}
 | {kind:'curveCenter'}
 | {kind:'curveKnot';dense?:boolean;data?:{x:number;y:number;linkX?:string;linkY?:string};smooth?:boolean;index:number}
 | {kind:'curveTangent';dx:number;dy:number;angle:number}
 | {kind:'signalProbe';x:number;y:number;span:number;radius:number;angle:number}
 | {kind:'curveTrace';motion?:'phase'|'vertical'|'move';dense?:boolean;d:string;x:number;y:number}
 | {kind:'waveHeight';height:number;sign:number;amplitude?:number}
 | {kind:'wavePeriod';length:number;sign:number;period?:number;fraction?:number}
 | {kind:'waterParticle';angle:number;phase:number;rx:number;ry:number;dx:number;dy:number}
 | {kind:'sounding';length?:number;depth:number;at:number;tree?:{width:number;height:number}}

export type StateShape =
  | {kind:'stateNode';x:number;y:number;radius:number;linked:{x:number;y:number}[]}
  | {kind:'axisOrigin'}
  | {kind:'axisCross';horizontal:boolean;side:number;value:number;length:number;offset:number;stops:number[]}
  | {kind:'axisFoot';horizontal:boolean;value:number;span:number;stops?:number[]}
  | {kind:'plotSide';horizontal:boolean;sign:number;length:number;offset:number}
  | {kind:'plotCut';horizontal:boolean;mode:'position'|'height'|'waves'|'span';length:number;value:number}
  | {kind:'axisBreak';horizontal:boolean;at:number;slashes?:boolean}
  | {kind:'pathArrow';angle:number;at:number}

export type ApparatusShape =
  | {kind:'deviceBody';x:number;y:number;d:string;support?:string;width:number;height:number}
  | {kind:'deviceDepth';dx:number;dy:number}
  | {kind:'deviceEdge';angle:number;value:number}
  | {kind:'cablePlug';angle:number;linked:boolean;name?:string}

export type RigShape =
 | {kind:'surfaceCharge';positive:boolean;spacing:number;normal:number;sites:{x:number;y:number}[]}
 | {kind:'hanger';dx:number;dy:number;value:number;peer?:{x:number;y:number;length:number}}
 | {kind:'coilPitch';pitch:number;turns:number;left:number;right:number}
 | {kind:'standHook';left:number;right:number;reach:number}
 | {kind:'clamp';up:number;down:number}
 | {kind:'pulleyRim';radius:number;linked:boolean}
 | {kind:'springEnd';width:number;travel:number}
 | {kind:'platform';width:number}
 | {kind:'scalePanel';width:number;height:number;movable:boolean}
 | {kind:'magnetSplit';vertical:boolean;span:number;value:number;first:string}
 | {kind:'endCap';horizontal:boolean;width:number;arc:number}

export type ManometerShape =
 | {kind:'liquidLevel';width:number;value:number;up:number;down:number;peer?:{x:number;y:number};fraction?:boolean}
 | {kind:'tubeMouth';width:number;rim:boolean;height:number}
 | {kind:'tubeSpan';width:number;other:number}
 | {kind:'tubeBore';width:number}
 | {kind:'tubeBend';width:number;depth:number}

export type FluxShape =
 | {kind:'fluxPole';x:number;y:number;d:string;angle:number;distance:number;point:boolean}
 | {kind:'fluxEdge';angle:number;value:number;length:number}
 | {kind:'fluxAnchor';angle:number;at:number}

export type StripShape =
 | {kind:'stripBand';d:string;x:number;y:number;axis:boolean;from:number;to:number}
 | {kind:'stripEdge';value:number;h:number;end:boolean;guide?:string;x:number;y:number}
 | {kind:'stripSpan';d:string;x:number;y:number;gap:number;sign:number}
 | {kind:'stripEnd';value:number;dy:number;bound:boolean;sign:number}
 | {kind:'stripReading';d:string;x:number;y:number;enabled:boolean;value:number}
 | {kind:'stripPointer';distance:number;length:number;value:number}
 | {kind:'stripSite';radius:number;tick:number;tail:number;value:number}
 | {kind:'stripRungs';count:number;pitch:number;height:number}
export type LivingShape =
 | {kind:'cladeNode';horizontal:boolean;root:boolean;children:[number,number][];count:number;value:number}
 | {kind:'siteSlot';w:number;h:number;enabled:boolean}
 | {kind:'filamentEdge';length:number;ratio:number;rows:number;pitch:number;thick:boolean;sign:number;mirror:number}
 | {kind:'columnGrip';height:number;value:number;pair?:number}
 | {kind:'rowInterval';value:number;extent:number;count?:number}
 | {kind:'cladeLabel';horizontal:boolean;w:number;h:number;name:string;index:number}
export type FlowShape =
 | {kind:'flowSpacing';angle:number;separation:number;half:number}
 | {kind:'flowJunction';value:number;angle:number}
 | {kind:'flowNode';angle?:number;center?:{x:number;y:number};d:string;x:number;y:number;width:number;height:number;parent?:string;container:boolean;label:string}
 | {kind:'flowPort';angle:number;radius?:number}
 | {kind:'flowLine';pair?:number;offset?:number;radius?:number;d:string;x:number;y:number;length:number}
 | {kind:'flowDock';angle:number;start:boolean;name:string}
 | {kind:'flowWave';depth:number}
 | {kind:'flowBend';angle:number;value:number;corner:boolean;axis?:'x'|'y'}
 | {kind:'flowEdge';angle:number;value:number;span:number}
export type CrystalShape =
  | {kind:'cellVector';axis:string;angle:number;length:number;wire:string;x:number;y:number}
  | {kind:'cellSite';r:number;dx:number;dy:number;at:number[];molecule?:string}
  | {kind:'cellRadius';r:number;angle:number}
  | {kind:'cellMolecule';angle:number;length:number}
  | {kind:'cellMeasure';angle:number;length:number;value:number}
  | {kind:'cutPlane';path:string;x:number;y:number}
  | {kind:'cutVertex';at:number[]}
export type LatticeShape =
  | {kind:'latticeSite';r:number;x:number;y:number;neighbours:{x:number;y:number}[]}
  | {kind:'latticeBond';angle:number;length:number}
  | {kind:'latticeLayer';dx:number;dy:number;count:number;length:number;stagger?:boolean}
  | {kind:'latticeWidth';angle:number;length:number;width:number}
  | {kind:'latticeScale';value:number;angle:number;length:number}
export type TetraShape =
  | {kind:'tetraTile';path:string;x:number;y:number;radius:number;shared:number}
  | {kind:'tetraOxygen';r:number;peers:{x:number;y:number}[];dx:number;dy:number}
  | {kind:'tetraRepeat';angle:number;rows:boolean;value:number;span:number}
  | {kind:'tetraPitch';angle:number;value:number;length:number}
export type RadialShape =
  | {kind:'ringSlice';x:number;y:number;d:string;share:number}
  | {kind:'ringSeam';angle:number;length:number;value:number;offset:number;role:'divider'|'start'|'end'}
  | {kind:'ringBand';angle:number;value:number;d:string;x:number;y:number;inner:boolean}
  | {kind:'ringThickness';angle:number;width:number}
  | {kind:'ringGuide';x:number;y:number;d:string;radius:number}
  | {kind:'ringGuideTip';angle:number;value:number;start:boolean}
export type VennShape =
 | {kind:'vennFrame';width:number;height:number;corner:number}
 | {kind:'vennSet';rx:number;ry:number;x:number;y:number}
 | {kind:'vennRadius';angle:number;value:number;clear:number}
 | {kind:'vennTitle';x:number;y:number;rx:number;ry:number;value:number;w:number;h:number}
 | {kind:'vennArea';x:number;y:number;clips:string[];bounds:string}
export type CloudShape =
 | {kind:'cloudLayer';angle:number;rx:number;ry:number;count:number;pair:boolean}
 | {kind:'cloudRadius';angle:number;length:number;value:number}
 | {kind:'cloudSpread';x:number;y:number;rx:number;ry:number;angle:number;value:number}
 | {kind:'cloudAxis';angle:number;length:number;back:number}
export type SpinShape =
 | {kind:'spinBox';w:number;h:number;value:string}
 | {kind:'spinArrow';h:number;up:boolean;pitch:number}
 | {kind:'spinAdd';up:boolean}
 | {kind:'spinGap';gap:number;h:number}
 | {kind:'spinEdge';width:boolean;value:number;span:number}
export type ParticleShape =
 | {kind:'sampleFrame';d:string;x:number;y:number;w:number;h:number}
 | {kind:'sampleEdge';angle:number;value:number;skew:boolean}
 | {kind:'sampleBody';x:number;y:number;r:number;d:string;peers:string}
 | {kind:'sampleRadius';angle:number;r:number;shared:boolean}
 | {kind:'sampleSolo';angle:number}
 | {kind:'sampleRotate';angle:number;r:number}
 | {kind:'bondSize';r:number;angle:number;dot:number}
 | {kind:'sampleOrbit';angle:number;r:number;satellite:boolean}
export type SurfaceShape =
 | {kind:'surfaceGrip';part:'site'|'angle'|'light'|'pitch'|'depth'|'opening'|'rim'|'gap'|'phase';x:number;y:number;d?:string;angle:number;value:number;unit?:string;hint:string}
export type SedimentShape =
 | {kind:'bedEdge';width:number;depth:number;rise:number;thickness:number;last:boolean}
 | {kind:'blockFace';x:number;y:number;d:string;name:string;width:number;height:number}
 | {kind:'bedControl';part:'slope'|'curve'|'grain'|'pitch'|'height'|'phase'|'crack'|'projection'|'width'|'start'|'row';x:number;y:number;d?:string;value:number;aux?:number;hint:string}
export type PeriodShape =
 | {kind:'periodCell';width:number;height:number;from:number;to:number}
 | {kind:'periodBreak';vertical:boolean;value:number;from:number;to:number;shared:boolean;rowSize:number}
 | {kind:'periodSize';vertical:boolean;value:number;length:number;invert?:boolean}
 | {kind:'timeTick';vertical:boolean;value:number;length:number;depth:number}

export type NaturalShape =
 | {kind:'naturalKnot';index:number;length:number}
 | {kind:'naturalItem';x:number;y:number;d:string;copies:number}
 | {kind:'naturalAxis';angle:number;size:number;other:number;vertical:boolean}
 | {kind:'treeCrown';angle:number;width:number;value:number}
 | {kind:'naturalSpread';dx:number;dy:number;count:number}
 | {kind:'naturalCount';angle:number;offset:number;count:number}
 | {kind:'grainDetail';angle:number;value:number}

export type GlassShape =
 | {kind:'cupStem';height:number;stir:boolean;lift:number}
 | {kind:'cupTip';depth:number;stir:boolean;immersed:boolean}
 | {kind:'cupReading';high:number;low:number;value:number}
 | {kind:'glassGraduations';count:number;h:number;side:number}
 | {kind:'glassClamp';width:number}
 | {kind:'glassBody';x:number;y:number;d:string;w:number;h:number}
 | {kind:'glassRim';width:number;neck:boolean;dy:number}
 | {kind:'glassDepth';r:number;depth:number}
 | {kind:'glassLevel';r:number;depth:number;low:number;high:number;value:number;bed:boolean;peer?:number}
 | {kind:'glassWidth';r:number;h:number;wall:boolean;side:number}
 | {kind:'glassBase';r:number;depth:number;h:number}
 | {kind:'glassBed';size:number}
 | {kind:'glassTap';closed?:boolean;low:number;high:number;left:number;right:number;size:number;value:number}
 | {kind:'glassLift';w:number;lift:number}
 | {kind:'glassRuler';height:number;offset:number}
export type StepShape =
 | {kind:'stepPlateau';width:number;rise:number;value:number;from:number;to:number;axis:number}
 | {kind:'stepSeam';low:number;high:number;axis:number;value:number;at:'start'|'middle'|'end'}
 | {kind:'stepRamp';value:number;dx:number;dy:number}
export type WindShape =
 | {kind:'windArrow';angle:number;value:number;length:number;barb:boolean;anchor:number;radius:number;head:number}
 | {kind:'windPitch';vertical:boolean;length:number;span:number;count:number;value:number}
 | {kind:'windSpeed';angle:number;count:number;value:number;divisions:number}
 | {kind:'windSite';radius:number;dx:number;dy:number}
 | {kind:'windScale';length:number;scale:number;tip:boolean}
export type PrimitiveShape =
 | {kind:'colorGrip';mode:'point'|'start'|'end'|'radius';value:number;dx:number;dy:number;rx?:number;ry?:number;color:string}
 | {kind:'resizeSide';sx:number;sy:number;w:number;h:number;page?:boolean}
 | {kind:'lineEnd';dx:number;dy:number;angle:number;length:number}
 | {kind:'fillet';radius:number;offset:number}
 | {kind:'fontScale';size:number}
 | {kind:'lightSource';px:number;py:number;width:number;height:number}
 | {kind:'dashPhase';angle:number;phase:number}
 | {kind:'symbolRadius';rx:number;ry:number;value:number;circle:boolean}

export type InclineShape =
 | {kind:'slopeContact';angle:number;value:number;w:number}
 | {kind:'slopeBody';d:string;x:number;y:number;angle:number;mode:'air'|'rail'|'rope';value:number;w:number;h:number}
 | {kind:'slopeWheel';angle:number;r:number;contact:number;dx:number;dy:number}
 | {kind:'slopeNode';angle:number;r:number}
 | {kind:'slopeCut';angle:number;value:number}
 | {kind:'slopeGrade';angle:number;length:number}
 | {kind:'slopeSize';angle:number;value:number;mode:'width'|'height'|'radius'|'depth'|'force'}
 | {kind:'slopeStrip';d:string;x:number;y:number;angle:number;value:number}
export type ChromosomeShape =
 | {kind:'centromere';d:string;x:number;y:number;radius:number;half:number;angle:number}
 | {kind:'armTip';d:string;x:number;y:number;length:number;radius:number;angle:number}
 | {kind:'armBend';angle:number;value:number;length:number;radius:number}
 | {kind:'geneBand';angle:number;span:number;at:number}
 | {kind:'cellCorner';value:number}
 | {kind:'spindlePole';size:number}
export type NerveShape =
 | {kind:'fiberGuide';value:number;height:number;tick?:number}
 | {kind:'fiberLine';width:number;radius:number;ruler:boolean}
 | {kind:'fiberFeature';value:number;width:number;height:number;corner:number;feature:'stimulus'|'box'|'break'|'relay';links?:number[]}
 | {kind:'fiberTip';size:number;value:number}
 | {kind:'fiberScale';length:number;unit:number}
export type PendulumShape =
 | {kind:'pivot'}
 | {kind:'tether';angle:number;length:number}
 | {kind:'bob';angle:number;radius:number;length:number;ghost:boolean}
export type RailShape={x:number;y:number;d:string;angle:number}&(
  | {kind:'railSlide';at:number;track:string;contacts:number[];sweep?:number}
  | {kind:'railGap';gap:number}
  | {kind:'railResistor';length:number;at:number;radial:boolean;offset:number}
)
export type RulerShape={vertical:boolean}&(
  | {kind:'rulerSpine';length:number}
  | {kind:'rulerTip';value:number;first:boolean}
  | {kind:'rulerMark';shape:import('../../src/charts/number-line-types').NumberPointKind;size:number;value:number;dir:number}
  | {kind:'markSize';sign:number;value:number}
  | {kind:'rangeBand';width:number;height:number;offset:number}
  | {kind:'rangeSize';span:number;value:number}
  | {kind:'rangeLink';width:number}
  | {kind:'rangeEnd';height:number;first:boolean;zoomed:boolean;value:number}
)
export type ColumnShape =
  | {kind:'comboAnchor';dx:number;dy:number;at:number;title:string}
  | {kind:'comboHeading';width:number}
  | {kind:'comboCategories';width:number;x:number;bottom:number;zero:number}
  | {kind:'comboNode';axis:number;value:number;radius:number;dense:boolean}
  | {kind:'comboLimit';left:boolean;max:boolean;value:number;span:number}
  | {kind:'columnBody';share?:number;width:number;height:number;horizontal:boolean;value:number}
  | {kind:'columnWidth'|'columnGroup';horizontal:boolean;span:number;value:number}
  | {kind:'columnBreak';horizontal:boolean;value:number;d:string;x:number;y:number}
  | {kind:'columnLegend';width:number;height:number}
  | {kind:'keySwatch';width:number;height:number;position:number}
  | {kind:'calloutEnd';vertical:boolean;length:number;row?:number}
  | {kind:'categoryNotch';horizontal:boolean;length:number}
  | {kind:'keyWidth';width:number;height:number}
export type TypeGrip={kind:'typeSpacing';mode:'size'|'word'|'leading'|'unit';value:number;stem:number;span?:number}
export type RatioGrip={kind:'ratioGrip';mode:'ink'|'space'|'padding';value:number;span:number;sign:number;offset:number}
export type TrajectoryShape=
  | {kind:'timeArc';x:number;y:number;d:string}
  | {kind:'timeEnd';angle:number;first:boolean;radius:number}
  | {kind:'timeBend';angle:number;value:number;bend:number;radius:number;arm:number}
  | {kind:'timeHeight';rise:number;sway:number;radius:number;axis:'x'|'y'|'xy'}
  | {kind:'timeSample';time:number;angle:number;radius:number;peak:boolean;heading:boolean}
  | {kind:'timeRadius';value:number;angle:number}
  | {kind:'timeContact';angle:number;radius:number}
  | {kind:'timeVector';angle:number;length:number;auto:boolean}
export type GizmoShape =
  | import('../properties/linked/SharedGrip').SharedShape
  | import('../earth/isoline/IsolineGrip').FieldGripShape
  | import('../charts/signal-inset-handles').PlotInsetGrip
  | import('../charts/radar-handles').RadarShape
  | import('../charts/bubble-handles').BubbleShape
  | import('../illustration/bitmap-handles').BitmapGripShape
  | import('../diagrams/news/handles').NewsGripShape
  | import('../diagrams/exam-dialogue-handles').DialogueGripShape
  | import('../diagrams/spinner/handles').SpinnerGripShape
  | import('../diagrams/presenter/handles').PresenterGripShape
  | import('../diagrams/exam-paper-handles').PaperGripShape
  | import('../math/sections/section-handles').SectionGripShape
  | import('../diagrams/route-strip/handles').RouteShape
  | import('../earth/profile/handles').ProfileShape
  | import('../earth/seismic/handles').SeismicGripShape
  | import('../maps/grid/handles').GridGripShape
  | import('../probability/kit-handles').KitGripShape
  | import('../diagrams/card-handles').CardGripShape
  | import('../maps/map-handles').MapGripShape
  | TrajectoryShape
  | RatioGrip
  | TypeGrip
  | RulerShape
  | ColumnShape
  | {kind:'bubbleTip';dx:number;dy:number;angle:number;active:boolean}
  | {kind:'bubbleBase';vertical:boolean;span:number;at:number}
  | {kind:'boxRound';radius:number;max:number}
  | {kind:'valueEdge';share?:number;other?:number;vertical:boolean;span:number;value:number;baseline:number}
  | {kind:'strokeControl';mode:'bend'|'radius'|'lead'|'coils'|'head';angle:number;value:number;span:number;lift?:number;settles?:boolean}
  | {kind:'dimensionSlide';angle:number;span:number;value:number}
  | {kind:'tableEdge';column:boolean;span:number;value:number;runs?:[number,number][];lift?:number}
  | {kind:'frameCorner';left:boolean;top:boolean;w:number;h:number}
  | {kind:'legendSort';size:number;horizontal:boolean;rank:number}
  | {kind:'loopBody';x:number;y:number;d:string;ghost:boolean;peer?:{x:number;y:number}}
  | {kind:'loopExtent';angle:number;value:number;length:number;copies:number}
  | {kind:'loopPin';angle:number;edge:string;value:number}
  | StripShape
  | LivingShape
  | FlowShape
  | CrystalShape
  | LatticeShape
  | TetraShape
  | RadialShape
  | VennShape
  | CloudShape
  | SpinShape
  | ParticleShape
  | SurfaceShape
  | SedimentShape
  | PeriodShape
  | NaturalShape
  | GlassShape
  | StepShape
  | WindShape
  | PrimitiveShape
  | InclineShape
  | ChromosomeShape
  | NerveShape
  | PendulumShape
  | RailShape
  | FluxShape
  | RigShape
  | ManometerShape
  | ApparatusShape
  | StateShape
  | ProfileShape
  | WaveShape
  | FringeShape
  | BenchShape
  | RayShape
  | MotionShape
  | ChemistryShape
  | SpectrumShape
  | EnergyShape
  | FieldShape
  | {kind: 'orbit'; rx:number; ry:number; rotation:number}
  | {kind: 'semiaxis'; length:number; angle:number; axis:'x'|'y'}
  | {kind: 'rotate'; angle:number; value:number}
  | {kind: 'body'; radius:number; tangent?:number; angle?:number}
  | {kind: 'direction'; angle:number; value:number}
  | {kind: 'sector'; angle:number; value:number; span:number}
  | {kind: 'member'; radius: number; shape: 'circle' | 'square' | 'unknown'}
  | {kind: 'generation'; span: number; row: number}
  | {kind: 'branch'; span: number}
  | {kind: 'legend' | 'annotation'; width: number; height: number;note?:boolean;angle?:number;circle?:number;anchor?:{x:number;y:number}}
  | {kind:'noteStroke';north?:boolean;length:number;angle:number;arrow:boolean;double:boolean}
  | {kind:'noteEnd';length:number;angle:number;arrow:boolean}
  | {kind: 'beakerLip';value:number}
  | {kind: 'beakerRadius';value:number}
  | {kind: 'vessel';profile?:{d:string;x:number;y:number}; width: number; height: number; round: boolean; open?: 'top' | 'right' | 'left'}
  | {kind: 'corner'}
  | {kind: 'radius'; radius: number; angle: number}
  | {kind: 'divider'; horizontal: boolean; length: number; thickness: number; low: number; high: number; fraction: number; locked: boolean; phase: boolean;liquid?:boolean}
  | {kind: 'valve'; angle: number; size: number; open: boolean}
  | {kind: 'transfer'; angle: number; length: number}
