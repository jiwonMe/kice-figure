import {t as tr} from "../i18n/index.js";
import {spinnerLayout} from "../diagrams/spinner/geometry.js";
import {presenterLayout} from "../diagrams/presenter/geometry.js";
import {routeLayout} from "../diagrams/route-strip/layout.js";
import {sitePoint} from "../earth/profile/geometry.js";
import {study,candidates,rim,section} from "../earth/seismic/geometry.js";
import {gridLayout} from "../maps/grid/layout.js";
import {fieldLayout} from "../earth/isoline/layout.js";
import {kitLayout} from "../probability/layout.js";
import {noteGrips} from "../illustration/bitmap-edit.js";
import {newsLayout} from "../diagrams/news/layout.js";
import {dialogueLayout} from "../diagrams/exam-dialogue-layout.js";
import {cardLayout} from "../diagrams/card-layout.js";
import {sideView,surfaceLayout} from "../earth/sediment-surface-geometry.js";
import {blockGeometry} from "../earth/sediment-block-geometry.js";
import {strataLayout} from "../earth/strata-geometry.js";
import {pendulumLayout} from "../physics/mechanics/pendulum-geometry.js";
import {trajectoryLayout} from "../physics/mechanics/trajectory-geometry.js";
import {numberLineLayout} from "../charts/number-line-geometry.js";
import type {FigureMark} from "../types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {radarLayout} from "../charts/radar-geometry.js";
import {bubbleLayout} from "../charts/bubble-geometry.js";
import {comboLayout} from "../charts/combo-geometry.js";
import {columnLayout} from "../charts/column-geometry.js";
import {inclineLayout} from "../physics/mechanics/incline-geometry.js";
import {flowLayout} from "../diagrams/flow-geometry.js";
import {apparatusLayout} from "../apparatus/apparatus-geometry.js";
import {motionLayout} from "../physics/mechanics/motion-geometry.js";
import {signalLayout} from "../charts/signal-geometry.js";
import {guideStroke} from "../drawing/guide-geometry.js";
import {between} from "../graphics/diagram-vector.js";

/** Actual construction points, in layer coordinates, without stroke bounds or label padding. */
export type DrawingAnchor = Point & {name: string; key?: string};
export function drawingAnchors(m: FigureMark): DrawingAnchor[] {
  const list: DrawingAnchor[] = [];
  const point = (p: Point, name: string, key?: string) => {
    if (Number.isFinite(p.x) && Number.isFinite(p.y)) list.push({x: p.x, y: p.y, name, key});
  };
  function line(a: Point, b: Point) {
    point(a, tr("시작점"));
    point(b, tr("끝점"));
    point(between(a, b), tr("중점"));
  }
  function box(p: Point, w: number, h: number, corners = false) {
    point(p, tr("중심"));
    for (const sign of [-1, 1]) {
      point({x: p.x + w * sign, y: p.y}, tr("가로 끝점"));
      point({x: p.x, y: p.y + h * sign}, tr("세로 끝점"));
      if (corners) for (const side of [-1, 1]) point({x: p.x + w * sign, y: p.y + h * side}, tr("꼭짓점"));
    }
  }
  switch (m.type) {
    case "numberLine": {
      const {points, spans, end} = numberLineLayout(m);
      line({x: 0, y: 0}, end);
      for (const t of points) point(t.center, t.label?.text ?? String(t.point.at));
      for (const s of spans) line(s.a, s.b);
      break;
    }
    case "pendulum": {
      const {origin, positions, vertical, arc} = pendulumLayout(m);
      point(origin, tr("진자 회전축"));
      for (const q of positions) {
        point(q.bob, tr("{0} 추 중심", q.spec.id));
        point(q.half, tr("{0} 실 중점", q.spec.id));
      }
      if (vertical) point(vertical.tip, tr("수직선 끝"));
      if (arc) point(arc.mid, tr("원호 중점"));
      break;
    }
    case "routeStrip": {
      const g = routeLayout(m);
      if (g.hub) point(g.hub.center, g.hub.label.text || tr("공통 지점"), "hub");
      for (const {row, stops} of g.rows)
        for (const {spec, center} of stops) point(center, spec.caption?.text || spec.label?.text || row.id + " " + spec.id, "stop:" + JSON.stringify([row.id, spec.id]));
      break;
    }
    case "terrainProfile": {
      m.points.forEach((q,i)=>point(sitePoint(m,i),tr("{0} 지점", q.id),"site:"+q.id));
      break;
    }
    case "seismicMap": {
      const g=study(m);
      for(const s of m.stations){
        point(s,tr("{0} 관측소", s.id),"station:"+s.id);
        if(s.distance)point(rim(s,m.kmScale),tr("{0} 거리 원", s.id),"distance:"+s.id);
      }
      if(g?.point){
        point(g.point,g.stations.length===2?tr("교점"):tr("진앙"),"epicentre");
        if(g.stations.length===2)point(g.pair.foot,tr("수선의 발"),"foot");
      }
      candidates(m)?.ends.forEach((p,i)=>point(p,tr("후보 {0}", (i+1)),"candidate:"+i));
      break;
    }
    case "seismicSection": {
      const g=section(m);
      point(g.station,tr("관측소"),"station");
      point(g.source,tr("진원"),"source");
      point(g.foot,tr("진앙"),"epicentre");
      break;
    }
    case "gridMap": {
      const g=gridLayout(m);
      for (const {x,panel} of g.panels) {
        box({x:x+g.X.size/2,y:g.height/2},g.X.size/2,g.height/2,true);
        for(const q of [...(m.targets??[]),...(panel.dots??[])]){
          const a=g.at(q);
          point({x:x+a.x,y:a.y},m.targets?.includes(q)?tr("공통 기준점"):tr("분포점"));
        }
      }
      break;
    }
    case "isolineMap": {
      const {sites,study}=fieldLayout(m);
      for(const r of study.rings)point(r,tr("{0} 구역 중심", r.area.id),"area:"+r.area.id);
      box({x:m.width/2,y:m.height/2},m.width/2,m.height/2,true);
      for(const site of sites)point(site,tr("{0} 관측점", site.s.id),"site:"+site.s.id);
      break;
    }
    case "sedimentSurface": {
      const g=surfaceLayout(m),side=sideView(m,g);
      box({x:g.w/2,y:g.h/2},g.w*.5,g.h*.5,!g.dish);
      if(g.dish)point(g.center,tr("퇴적물 중심"),"dish:center");
      if(side)point({x:side.x+side.g.cx,y:side.y+side.g.surface},tr("옆면 시료 중심"),"dish:side");
      break;
    }
    case "sedimentBlock": {
      const {layers,span,top,width,side}=blockGeometry(m);
      point({x:0,y:0},tr("앞면 왼쪽 위"),"top:left");
      point({x:width,y:0},tr("앞면 오른쪽 위"),"top:right");
      if(span){
        point(top(0,span),tr("윗면 왼쪽 뒤"),"cap:left");
        point(top(width,span),tr("윗면 오른쪽 뒤"),"cap:right");
      }
      for(const {center,bed,y2,edge} of layers){
        point(center,tr("{0}층 중심", bed.id),"bed:"+bed.id);
        point({x:0,y:y2},tr("왼쪽 경계"),"left:"+bed.id);
        point(edge,tr("오른쪽 경계"),"right:"+bed.id);
        if(span)point(side(span,y2),tr("뒷면 경계"),"back:"+bed.id);
      }
      break;
    }
    case "strata": {
      const {contacts, sections, pieces, fault, bodies} = strataLayout(m);
      if (fault) {
        point(fault.start, tr("단층 위쪽"), "fault:start");
        point(fault.end, tr("단층 아래쪽"), "fault:end");
        point(fault.center, tr("단층 중심"), "fault:mid");
      }
      for (const [i, h] of contacts.entries()) {
        const displayed = (x: number) => (fault ? fault.edgePoint(i, x) : {x, y: h.at(x)});
        for (const [j, q] of h.controls.entries()) {
          const at = displayed(q.x);
          if (at) point(at, i ? tr("지층 경계") : tr("지표면"), "contact:" + i + ":" + j);
        }
        const mid = displayed(m.width / 2);
        if (mid) point(mid, tr("경계 중점"), "contact:" + i + ":middle");
      }
      for (const {bed, center} of sections) point(center, tr("지층 중심"), "bed:" + bed.id);
      for (const {spec, at, displayed} of bodies) {
        for (const [i, s] of spec.sections.entries()) {
          const p = at(s.at);
          point(displayed(p.center, p.y), tr("암맥 중심"), "intrusion:" + spec.id + ":" + i);
          point(displayed(p.center - p.width / 2, p.y), tr("암맥 왼쪽"));
          point(displayed(p.center + p.width / 2, p.y), tr("암맥 오른쪽"));
        }
      }
      for (const {f} of pieces) point(f, tr("암편 중심"), "fragment:" + f.id);
      break;
    }
    case "trajectory": {
      const {curves, points} = trajectoryLayout(m);
      for (const c of curves) {
        point(c.a, tr("운동 시작점"));
        point(c.b, tr("운동 끝점"));
        if (c.peak > 0 && c.peak < 1) point(c.at(c.peak), tr("경로 최고점"));
      }
      for (const q of points) {
        point(q.anchor, tr("물체 중심"));
        if (q.contact) point(q.foot, tr("물체 접점"));
        if (q.arrow) point(q.arrow.tip, tr("속도 화살표 끝"));
      }
      break;
    }
    case "inclineTrack": {
      const {pins, bodies} = inclineLayout(m);
      for (const p of pins) point(p.point, p.name, p.id);
      for (const b of bodies) {
        if (!b.ball) for (const p of b.corners) point(p, tr("{0} 모서리", b.id));
        if (b.arrow) point(b.arrow.tip, tr("{0} 화살촉", b.id));
      }
      break;
    }
    case "contourDrawing":
      for (const [i, s] of m.shapes.entries())
        for (const [j, k] of s.knots.entries()) {
          const key =
            !s.closed && (j === 0 || j === s.knots.length - 1) ? "path:" + i + ":" + (j ? "last" : "first") : undefined;
          point(k, key ? (j ? tr("경로 끝점") : tr("경로 시작점")) : tr("경로 점"), key);
        }
      break;
    case "newsClip": {
      const q = newsLayout(m);
      box({x:q.width/2,y:q.height/2},q.width/2,q.height/2,true);
      break;
    }
    case "examDialogue": {
      const q=dialogueLayout(m);
      box({x:q.width/2,y:q.height/2},q.width/2,q.height/2,true);
      if(q.slot)box({x:q.slot.x+q.slot.width/2,y:q.slot.y+q.slot.height/2},q.slot.width/2,q.slot.height/2,true);
      break;
    }
    case "examSpinner": {
      const q = spinnerLayout(m);
      point({x:0,y:0}, tr("회전 중심"));
      for (const s of q.sectors) point(s.edge, tr("칸 경계"));
      if (m.showPointer !== false) point(q.tip, tr("화살촉"));
      break;
    }
    case "examPresenter": {
      const q = presenterLayout(m);
      box(q.center, q.width / 2, q.height / 2, true);
      if (q.tip) point(q.tip, tr("손끝"));
      break;
    }
    case "examPaper":
      box({x:m.width/2,y:m.height/2},m.width/2,m.height/2,true);
      break;
    case "probabilityKit": {
      const l=kitLayout(m);
      if(m.container && m.container!=="none") box({x:0,y:0},l.width/2,l.height/2,true);
      for(const c of l.cells) point(c, tr("{0}번째 중심", (c.i+1)));
      if(m.label) point(l.label, tr("이름"));
      break;
    }
    case "examCard": {
      const q = cardLayout(m, m.text, m.fontSize);
      box({x: 0, y: 0}, q.width / 2, q.height / 2, true);
      if (m.pointer) point(m.pointer, tr("지시선 끝"));
      if (q.badge) point(q.badge, tr("번호"));
      break;
    }
    case "bitmapPlate":
      box({x: m.width / 2, y: m.height / 2}, m.width / 2, m.height / 2, true);
      for (const n of m.notes) if (!n.hidden) for (const q of noteGrips(m, n)) point(q.pt, q.name);
      break;
    case "drawingGuide":
      for (const g of m.guides ?? []) {
        line(g.from, g.to);
        if (g.bend && g.kind !== "dimension" && g.kind !== "lengthArc")
          point(guideStroke(g, g.from, g.to, m.fontSize ?? 18).mid, tr("곡선 중점"));
      }
      for (const g of m.angles ?? []) {
        point(g.vertex, tr("각의 꼭짓점"));
        point(g.from, tr("시작점"));
        point(g.to, tr("끝점"));
      }
      break;
    case "apparatusScene":
      for (const {pins} of apparatusLayout(m).units) {
        point(pins.center, tr("장치 중심"));
        point(pins.target, tr("연결점"));
        point(pins.seat, tr("받침"));
      }
      break;
    case "flowDiagram":
      for (const f of flowLayout(m).frames) box(f, f.w, f.h);
      break;
    case "motionTrack": {
      const l = motionLayout(m);
      for (const {box: q} of l.positions) box(q, q.width / 2, q.height / 2);
      for (const t of l.ticks) point(t.start, tr("눈금"));
      break;
    }
    case "radarChart": {
      const {spokes,traces} = radarLayout(m);
      point({x:0,y:0},tr("그래프 중심"));
      for(const q of spokes) point(q.tip,tr("축 끝"));
      for(const {samples} of traces) for(const q of samples) if(q) point(q, tr("꼭짓점"));
      break;
    }
    case "bubbleChart": {
      const l = bubbleLayout(m);
      for (const x of [0,l.w])for(const y of [0,-l.h])point({x,y},tr("그래프 모서리"));
      for (const q of l.points){
        point(q, tr("원 중심"));
        for (const sign of [-1,1]) {
          point({x:q.x+sign*q.r,y:q.y},tr("원 둘레"));
          point({x:q.x,y:q.y+sign*q.r},tr("원 둘레"));
        }
      }
      break;
    }
    case "comboChart": {
      const {traces, width, height} = comboLayout(m);
      for (const x of [0, width]) for (const y of [0, -height]) point({x, y}, tr("그래프 모서리"));
      for (const t of traces) for (const p of t.samples) if (p) point(p, t.s.kind === "bar" ? tr("막대 끝") : tr("관측점"));
      break;
    }
    case "columnChart": {
      const {bars, p, level, base} = columnLayout(m);
      point(p(0, level(base)), tr("원점"));
      for (const b of bars) {
        point(b.at, tr("막대 끝"));
        point(b.foot, tr("막대 밑점"));
      }
      break;
    }
    case "signalPlot": {
      const {traces, origin} = signalLayout(m);
      point(origin, tr("원점"));
      for (const t of traces) for (const p of t.points) point(p.point, tr("좌표점"));
      break;
    }
    case "rule":
    case "rect":
    case "symbol": {
      const channels = m.encode?.update ?? m.encode?.enter;
      const value = (k: string) => (channels as Record<string, {value?: number}> | undefined)?.[k]?.value ?? NaN;
      const x = value("x"),
        y = value("y");
      if (m.type === "rule") line({x, y}, {x: value("x2"), y: value("y2")});
      if (m.type === "rect") {
        const w = value("width") / 2,
          h = value("height") / 2;
        box({x: x + w, y: y + h}, w, h, true);
      }
      if (m.type === "symbol") {
        const r = Math.sqrt(value("size")) / 2;
        box({x, y}, r, r);
      }
      break;
    }
  }
  return list;
}
