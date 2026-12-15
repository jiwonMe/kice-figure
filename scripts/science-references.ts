import {referenceInventory, type SourceEntry as Entry} from "./references/inventory.js";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import type {scienceDefinitions} from "./schema/science-schema.js";

type ScienceMark = keyof typeof scienceDefinitions | "setDiagram" | "sarcomere" | "cladogram" | "electronShell" | "molecule" | "table" | "plotSeries";

/** The same original may be cross-listed. Count its representative row exactly once. */
export function scienceInventory(root:string) {
  const {rows,examples,original}=referenceInventory(root);
  const seen=new Set<string>();
  return rows.filter(r=>r.scope==="과탐"&&r.placement==="대표").map(r=>{
    if(seen.has(r.id))throw Error("Duplicate science reference: "+r.id);
    seen.add(r.id);
    return {...r,reference:original(r),editable:examples.has(r.id+".figure.json")};
  });
}

// Select entire families from the source inventory. Deleting a fixture cannot
// remove it from the regression run.
function requiredType({code,sub,subject,id}:Entry,legacy:ReadonlySet<string>):ScienceMark | undefined {
  if(code==="map"&&sub==="대기 연직 단면"&&[
    "2023-CSAT-earth2-Q15-F01",
    "2023-CSAT-earth2-Q15-F02",
    "2025-CSAT-earth2-Q19-F01",
    "2025-JUN-earth2-Q18-F01",
    "2026-JUN-earth2-Q19-F01",
    "2027-CSAT-earth2-Q06-F01",
    "2027-CSAT-earth2-Q20-F01"
  ].includes(id))return "terrainProfile";
  if(["2024-SEP-earth2-Q11-F01","2023-CSAT-earth2-Q04-F01","2023-JUN-earth2-Q10-F01","2025-JUN-earth2-Q13-F01"].includes(id))return "seismicMap";
  if(["2024-JUN-earth2-Q18-F01","2024-JUN-earth2-Q18-F02"].includes(id))return "seismicSection";
  if(id==="2027-JUN-earth2-Q20-F01")return "signalPlot";
  if(code==="map"&&sub==="등치선·공간 편차"&&[
    "2023-CSAT-earth2-Q13-F01",
    "2024-CSAT-earth2-Q17-F01",
    "2024-SEP-earth1-Q09-F01",
    "2024-SEP-earth1-Q09-F02",
    "2024-SEP-earth2-Q06-F01",
    "2025-JUN-earth2-Q16-F01",
    "2026-JUN-earth2-Q09-F01",
    "2026-SEP-earth1-Q09-F01",
    "2027-JUN-earth1-Q06-F01"
  ].includes(id))return "isolineMap";
  if(code==="apparatus"&&sub==="측정기·받침·시료")return "apparatusScene";
  if(code==="mechanics"&&["2024-CSAT-physics1-Q09-F01","2024-CSAT-physics1-Q09-F02","2025-CSAT-physics1-Q05-F01",
    "2027-JUN-physics1-Q10-F01","2027-JUN-physics1-Q07-F02","2027-JUN-physics1-Q10-F02"].includes(id))return "apparatusScene";
  if(code==="field"&&["2024-CSAT-physics1-Q03-F02","2024-CSAT-physics1-Q03-F03",
    "2025-SEP-physics1-Q07-F01","2027-CSAT-physics1-Q10-F01"].includes(id))return "apparatusScene";
  if(code==="field"&&(sub==="외부 자기장·자성체 반응"||sub==="자기 모멘트 배열"))
    return id==="2025-SEP-physics1-Q06-F02"?"apparatusScene":"fieldDiagram";
  if(code==="field"&&sub==="자석·자기력선"){
    if(id==="2026-JUN-physics1-Q17-F01")return "fieldDiagram";
    if(["2023-CSAT-physics1-Q07-F01","2023-CSAT-physics1-Q07-F02","2023-SEP-physics1-Q02-F01",
      "2023-SEP-physics1-Q02-F02"].includes(id))return "apparatusScene";
  }
  if(code==="field"&&(id==="2026-CSAT-physics2-Q13-F01"||sub==="자석·자기력선"))return "fieldLines";
  if(code==="chart"&&sub==="구간별 직선·운동 그래프"&&!legacy.has(id))return "signalPlot";
  if(code==="chart"&&[
    "2023-JUN-chem2-Q02-F01","2023-SEP-chem2-Q07-F02","2024-CSAT-chem2-Q05-F01",
    "2024-SEP-chem2-Q08-F01","2024-SEP-chem2-Q13-F02","2026-CSAT-chem2-Q04-F01","2027-SEP-chem2-Q03-F01",
    "2023-JUN-chem2-Q14-F01",
    "2023-JUN-chem2-Q15-F01",
    "2023-JUN-chem2-Q19-F02",
    "2023-SEP-chem2-Q12-F01",
    "2024-CSAT-chem2-Q12-F01",
    "2026-CSAT-chem2-Q17-F02",
    "2026-SEP-chem2-Q05-F01",
    "2027-SEP-chem2-Q17-F01",
  ].includes(id))return "signalPlot";
  if(code==="chart"&&["반응 경로·에너지 장벽","상평형·상 경계"].includes(sub)&&!legacy.has(id))return "signalPlot";
  if(code==="chart"&&sub==="파형·주기 곡선"&&!legacy.has(id))return "signalPlot";
  if(code==="field"&&sub==="장 영역·고리 이동")
    return ["2023-SEP-physics2-Q16-F01","2025-SEP-physics2-Q18-F01","2027-JUN-physics2-Q12-F01"].includes(id)?"railCircuit":"inductionLoop";
  if(code==="field"&&sub==="전기장 영역과 입자 경로")return "fieldDiagram";
  if(code==="field"&&sub==="대전체·도체구 접촉과 분리")
    return id.startsWith("2026-JUN-physics2-Q07-")?"pendulum":"apparatusScene";
  if(code==="mechanics"&&sub==="원운동·진자"&&["2023-JUN-physics2-Q08-F01","2025-CSAT-physics2-Q05-F01",
    "2025-JUN-physics2-Q08-F01","2025-SEP-physics2-Q05-F01","2026-CSAT-physics2-Q08-F01",
    "2026-SEP-physics2-Q09-F01","2027-JUN-physics2-Q08-F01"].includes(id))return "pendulum";
  if(code==="bioform"&&sub==="신경 섬유·거리 눈금")return "nerveDiagram";
  if(code==="heredity"&&["분열기·방추사","염색체상 대립유전자","핵형·염색체 배열"].includes(sub))
    return id==="2025-JUN-biology1-Q05-F01"?"contourDrawing":"chromosomeSet";
  if((code==="heredity"&&sub==="유전자 구간 위치도"&&!legacy.has(id))||sub==="평행 가닥·구간 괄호")return "intervalStrip";
  if(code==="flow"&&sub==="사건 순서·기간 띠"&&(subject==="생명과학Ⅱ"||subject==="지구과학Ⅰ"&&id!=="2023-JUN-earth1-Q10-F01"))return "intervalStrip";
  if(id==="2023-SEP-biology1-Q19-F01")return "sarcomere";
  if(code==="flow"&&sub==="분열·계통 분기수"&&legacy.has(id))return "cladogram";
  if(code==="flow"&&(["물질 전환·반응식 연결","분열·계통 분기수","순환 반응 경로"].includes(sub)||
    sub==="예·아니요 판단 분기"))return "flowDiagram";
  if(code==="flow"&&sub==="요소 간 상호작용망")return "flowDiagram";
  if(code==="crystal"&&["단위 세포·점유","분자 묶음·격자 배열","지정 평면·단면 투영","격자 선분·점 배열"].includes(sub))return "crystalCell";
  if(code==="crystal"&&(sub==="공유 결정 연결망"||["2024-CSAT-earth2-Q11-F03","2027-SEP-earth2-Q04-F01"].includes(id)))return "latticeNetwork";
  if(code==="crystal")return "tetrahedralNet";
  if((code==="flow"&&sub==="세포 주기 구간환")||(code==="chart"&&sub==="구성비 원·도넛 그래프"&&!legacy.has(id))||(code==="astronomy"&&sub==="항성 내부 층상 단면"))return "radialDiagram";
  if(code==="flow"&&sub==="포함·교집합 분류")return "setDiagram";
  if(code==="micro"&&sub==="전자 분포 표시")return "pointCloud";
  if(code==="micro"&&sub==="오비탈 칸·스핀 화살표")return "orbitalBoxes";
  if(code==="micro"&&["반응 전후 입자 묶음","입자 반지름·중심 거리","입자 입사·방출 경로","입자 종·개수·영역"].includes(sub))return "particleScene";
  if(code==="flow"&&["2024-CSAT-biology1-Q08-F01","2024-SEP-chem2-Q09-F01","2025-CSAT-biology2-Q08-F01","2025-SEP-biology1-Q03-F01","2026-SEP-biology1-Q06-F01","2027-CSAT-chem2-Q11-F01","2027-SEP-biology1-Q05-F01"].includes(id))return "flowDiagram";
  if(code==="flow"&&["2023-SEP-chem1-Q09-F01","2023-SEP-chem1-Q12-F01","2024-CSAT-chem2-Q11-F01","2024-JUN-chem2-Q11-F01","2025-SEP-chem2-Q09-F01","2026-SEP-chem2-Q17-F01","2027-JUN-chem1-Q12-F01","2027-JUN-chem2-Q08-F01","2027-SEP-chem2-Q13-F01"].includes(id))return "vesselSystem";
  if(code==="flow"&&["2024-CSAT-earth2-Q13-F01","2024-JUN-earth2-Q12-F01","2024-SEP-earth2-Q16-F02","2025-CSAT-earth2-Q11-F01","2026-JUN-earth2-Q08-F01"].includes(id))return "periodChart";
  if(code==="flow"&&id==="2025-JUN-physics1-Q11-F01")return "table";
  if(code==="apparatus"&&["2023-SEP-biology1-Q14-F02","2024-JUN-biology1-Q13-F02","2024-JUN-biology1-Q13-F03","2024-JUN-biology1-Q13-F04","2024-JUN-biology1-Q13-F05","2024-JUN-biology1-Q13-F06","2024-JUN-biology1-Q13-F07"].includes(id))return "intervalStrip";
  if(code==="apparatus"&&id==="2023-SEP-chem2-Q18-F01")return "vesselSystem";
  if(code==="flow"&&["2024-JUN-biology2-Q11-F01","2026-JUN-biology2-Q11-F01"].includes(id))return "intervalStrip";
  if(code==="flow"&&["2023-SEP-biology2-Q06-F01","2023-SEP-biology2-Q06-F02","2024-JUN-biology2-Q16-F01","2024-JUN-biology2-Q16-F02","2024-SEP-biology2-Q12-F01","2026-JUN-biology2-Q09-F01","2027-CSAT-biology2-Q15-F01","2023-SEP-biology2-Q15-F01"].includes(id))return "flowDiagram";
  if(code==="flow"&&["2026-CSAT-biology1-Q06-F01","2024-SEP-biology2-Q17-F01"].includes(id))return "particleScene";
  if(code==="flow"&&id==="2025-CSAT-biology2-Q05-F01")return "contourDrawing";
  if(code==="flow"&&id==="2025-SEP-biology2-Q12-F01")return "radialDiagram";
  if(code==="flow"&&["2024-JUN-biology1-Q09-F01","2025-CSAT-biology1-Q16-F01","2024-SEP-biology2-Q11-F01","2026-SEP-biology2-Q04-F01","2027-SEP-earth1-Q01-F01"].includes(id))return "naturalSymbols";
  if(id==="2024-JUN-earth2-Q11-F01")return "naturalSymbols";
  if(code==="apparatus"&&["2025-SEP-chem1-Q13-F01","2026-CSAT-chem2-Q01-F02","2027-JUN-earth2-Q04-F01","2023-SEP-earth1-Q04-F01","2023-JUN-earth1-Q04-F01","2023-JUN-earth1-Q04-F02","2024-CSAT-earth1-Q04-F01","2024-SEP-chem1-Q09-F01","2027-CSAT-chem1-Q17-F01","2023-CSAT-earth1-Q04-F01","2024-JUN-earth1-Q04-F01","2024-JUN-earth1-Q04-F02"].includes(id))return "glassware";
  if(code==="flow"&&id==="2025-SEP-chem1-Q06-F01")return "glassware";
  if(code==="chart"&&sub==="계단형 상태 변화"&&!legacy.has(id))return id==="2024-JUN-earth2-Q10-F01"?"windField":"signalPlot";
  if(code==="mechanics"&&id==="2024-CSAT-physics2-Q19-F01")return "drawingGuide";
  if(code==="mechanics"&&["2024-CSAT-physics2-Q09-F01","2026-CSAT-physics2-Q06-F01","2024-JUN-physics2-Q16-F01"].includes(id))return "drawingGuide";
  if(code==="mechanics"&&["2024-CSAT-physics1-Q10-F01","2024-CSAT-physics1-Q10-F02"].includes(id))return "inclineTrack";
  if(code==="mechanics"&&["2023-JUN-physics1-Q14-F01","2023-JUN-physics1-Q14-F02","2023-SEP-physics1-Q14-F01","2023-SEP-physics1-Q14-F02","2024-SEP-physics1-Q08-F01","2025-JUN-physics1-Q20-F01","2025-SEP-physics1-Q19-F01","2025-SEP-physics1-Q19-F02"].includes(id))return "inclineTrack";
  if(code==="mechanics"&&["2025-JUN-physics2-Q17-F01","2025-JUN-physics2-Q17-F02","2026-CSAT-physics1-Q18-F01","2026-CSAT-physics1-Q18-F02","2026-SEP-physics1-Q08-F01","2026-SEP-physics1-Q08-F02","2026-SEP-physics1-Q19-F01","2026-SEP-physics1-Q19-F02"].includes(id))return "inclineTrack";
  if(code==="mechanics"&&["2023-CSAT-physics1-Q14-F01","2023-CSAT-physics1-Q14-F02","2023-SEP-physics1-Q16-F01","2024-CSAT-physics2-Q12-F01","2024-CSAT-physics2-Q12-F02","2024-SEP-physics1-Q20-F01","2026-JUN-physics2-Q06-F01","2027-SEP-physics2-Q14-F01"].includes(id))return "inclineTrack";
  if(code==="mechanics"&&["2023-CSAT-physics1-Q20-F01","2024-CSAT-physics1-Q20-F01","2024-CSAT-physics1-Q20-F02","2024-SEP-physics2-Q12-F01","2025-JUN-physics2-Q16-F01","2025-JUN-physics2-Q16-F02","2025-JUN-physics2-Q16-F03","2025-SEP-physics1-Q20-F01","2026-SEP-physics1-Q17-F01"].includes(id))return "inclineTrack";
  if(code==="chart"&&sub==="풍향·풍속 관측 시계열"&&!legacy.has(id))return id==="2023-JUN-earth1-Q08-F02"?"windField":"signalPlot";
  if(code==="chart"&&sub==="범주 비교 막대"&&!legacy.has(id))return "columnChart";
  if(code==="chart"&&["2024-SEP-chem1-Q13-F01","2026-CSAT-chem1-Q11-F01","2024-CSAT-chem1-Q15-F01","2026-CSAT-chem2-Q06-F02"].includes(id))return "signalPlot";
  if(code==="chart"&&["2023-CSAT-physics1-Q01-F02","2023-JUN-physics1-Q03-F01","2024-SEP-physics1-Q01-F01","2025-JUN-physics1-Q01-F01","2027-CSAT-chem1-Q06-F01"].includes(id))return "numberLine";
  if(code==="chart"&&["2026-CSAT-physics2-Q05-F02","2026-CSAT-physics2-Q05-F04"].includes(id))return "fringePattern";
  if(code==="apparatus"&&["2026-JUN-chem1-Q01-F01","2027-JUN-chem1-Q01-F01"].includes(id))return "contourDrawing";
  if(code==="mechanics"&&["2023-SEP-physics2-Q05-F01","2024-JUN-physics2-Q18-F01","2024-JUN-physics2-Q20-F01","2024-SEP-physics2-Q03-F01","2025-JUN-physics2-Q03-F01","2026-CSAT-physics2-Q20-F01","2027-CSAT-physics2-Q13-F01"].includes(id))return "trajectory";
  if(code==="mechanics"&&["2023-JUN-physics2-Q17-F01","2024-JUN-physics2-Q12-F01","2025-CSAT-physics2-Q18-F01","2025-JUN-physics2-Q11-F01","2026-JUN-physics2-Q19-F01","2026-SEP-physics2-Q18-F02"].includes(id))return "trajectory";
  if(code==="mechanics"&&["2024-SEP-physics2-Q17-F01","2025-SEP-physics2-Q20-F01","2026-CSAT-physics2-Q17-F01","2026-JUN-physics2-Q16-F01","2027-CSAT-physics2-Q11-F01","2027-CSAT-physics2-Q20-F01","2027-JUN-physics2-Q16-F01","2027-SEP-physics2-Q20-F01"].includes(id))return "trajectory";
  if(code==="mechanics"&&["2023-CSAT-physics2-Q12-F01","2023-JUN-physics2-Q14-F01","2023-JUN-physics2-Q18-F01","2023-SEP-physics2-Q20-F01","2025-JUN-physics1-Q02-F01","2026-SEP-physics2-Q14-F01","2026-SEP-physics2-Q18-F01","2027-SEP-physics2-Q16-F01"].includes(id))return "trajectory";
  if(code==="mechanics"&&["2023-CSAT-physics2-Q19-F01","2024-SEP-physics2-Q20-F01","2025-CSAT-physics2-Q14-F01","2025-SEP-physics2-Q16-F01","2026-JUN-physics2-Q18-F01","2027-JUN-physics2-Q18-F01"].includes(id))return "trajectory";
  if(code==="mechanics"&&["2023-SEP-physics2-Q12-F01","2023-SEP-physics2-Q18-F01","2024-JUN-physics2-Q11-F01","2027-CSAT-physics2-Q15-F01","2027-JUN-physics2-Q20-F01"].includes(id))return "trajectory";
  if(code==="geo"&&["2023-CSAT-earth1-Q19-F01","2023-CSAT-earth1-Q19-F02","2026-SEP-earth1-Q04-F01"].includes(id))return "strata";
  if(code==="geo"&&["2024-SEP-earth1-Q17-F01","2025-CSAT-earth1-Q16-F01","2027-SEP-earth1-Q20-F01"].includes(id))return "strata";
  if(code==="geo"&&["2026-CSAT-earth1-Q20-F01","2027-JUN-earth1-Q20-F01"].includes(id))return "strata";
  if(code==="geo"&&["2023-SEP-earth1-Q19-F01","2027-CSAT-earth1-Q17-F01"].includes(id))return "strata";
  if(code==="geo"&&["2024-CSAT-earth1-Q02-F01","2024-CSAT-earth1-Q02-F02","2024-CSAT-earth1-Q02-F03","2025-CSAT-earth1-Q01-F01","2027-CSAT-earth1-Q01-F01","2027-CSAT-earth1-Q01-F02","2027-CSAT-earth1-Q01-F03"].includes(id))return "sedimentBlock";
  if(code==="geo"&&["2023-SEP-earth1-Q04-F02","2023-SEP-earth1-Q04-F03","2025-SEP-earth1-Q01-F01","2025-SEP-earth1-Q01-F02"].includes(id))return "sedimentSurface";
  if((code==="chart"&&sub==="상태 경로·순환선")||id==="2025-JUN-physics1-Q10-F01")
    return id==="2025-JUN-physics1-Q10-F02"?"table":
      ["2024-CSAT-earth1-Q14-F01","2026-CSAT-physics1-Q16-F01"].includes(id)?"plotSeries":"statePath";
  if(code==="wave"&&sub==="굴절에 따른 겉보기 위치")return "rayDiagram";
  if(["2024-SEP-physics2-Q05-F01","2026-JUN-physics1-Q12-F01","2025-SEP-physics1-Q10-F01"].includes(id))return "apparatusScene";
  if(code==="wave"&&sub==="해파·수심과 입자 궤도")return "oceanWave";
  if(code==="wave"&&sub==="이동 음원·관측기")return "motionTrack";
  if(code==="wave"&&(["매질 경계의 파면·간격","종파의 밀한 곳·소한 곳"].includes(sub)||
    sub==="파면·간섭 중첩"))return "wavefronts";
  if(code==="wave"&&sub==="슬릿·스크린 간섭무늬"){
    if(["2023-SEP-physics2-Q04-F02","2023-SEP-physics2-Q04-F03","2026-SEP-physics2-Q04-F02",
      "2026-SEP-physics2-Q04-F03","2027-SEP-physics2-Q02-F02","2027-SEP-physics2-Q02-F03"].includes(id))return "fringePattern";
    return "opticalBench";
  }
  if(code==="wave"&&sub==="렌즈·광학대")return "opticalBench";
  if(code==="wave"&&sub==="층상 매질의 굴절·전반사")return "rayDiagram";
  if(code==="mechanics"){
    if(sub==="힘 벡터 비교"||sub==="직선 충돌 전후")
      return subject==="물리학Ⅱ"?"fieldDiagram":"motionTrack";
    if(sub==="직선·구간 경로와 운동 표지"&&!["2026-CSAT-physics1-Q03-F01","2026-SEP-physics1-Q07-F01"].includes(id))return "motionTrack";
    if(["2023-SEP-physics1-Q08-F01","2027-SEP-physics1-Q08-F01"].includes(id))return "motionTrack";
  }
  if ((code==="chart"&&["에너지 준위·전이","에너지띠·띠 간격"].includes(sub))||
      (code==="micro"&&sub==="전자 궤도·전이 화살표"))return "energyLevels";
  if (code==="chart"&&sub==="스펙트럼선 위치"&&subject==="지구과학Ⅰ")return "spectrum";
  if ((code==="micro"&&sub==="전자 껍질·원자와 이온")||(code==="molecule"&&sub==="공유 결합 입자 모형"))return "electronShell";
  if (code==="molecule"&&["구조식·원자 연결","루이스 전자점식","구조식 반응 전후 배치"].includes(sub))return "molecule";
  if (code==="field"&&["영역별 자기장 부호·세기","점전하·관측점 벡터","지자기 방향·복각","직선·원형 전류 도선"].includes(sub))return "fieldDiagram";
  if (code==="apparatus"&&["압력계·플라스크","반투막·양쪽 액면"].includes(sub))return "manometer";
  if (code==="apparatus"&&sub==="비커별 용액과 조건")return "vesselSystem";
  if (code==="thermal") return "vesselSystem";
  if (code==="pedigree") return "pedigree";
  if (code==="astronomy"&&["원·타원 공전 궤도","관측자 시선·공통 질량 중심"].includes(sub)) return "orbitSystem";
}

export function scienceReferences(root:string) {
  // The main manifest already checks earlier chart implementations (plotAxis, plotFrame, etc.).
  const cases:{id:string}[]=JSON.parse(readFileSync(join(root,"examples","reference","cases.json"),"utf8"));
  const legacy=new Set(cases.map(c=>c.id));
  return scienceInventory(root).flatMap(row=>{
    const type=requiredType(row,legacy);
    return type ? [{id:row.id,reference:row.reference,regions:{},type}] : [];
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const root=fileURLToPath(new URL("../",import.meta.resolve("kice-figure/schema/figure-v1.schema.json")));
  const all=scienceInventory(root);
  const ratio=(rows:typeof all)=>{
    const n=rows.filter(r=>r.editable).length;
    return n+" / "+rows.length+" ("+(n*100/rows.length).toFixed(1)+"%)";
  };
  console.log("과탐 대표 도판 중 편집용 JSON  "+ratio(all));
  for (const column of ["subject","mode"] as const) {
    const values=[...new Set(all.map(r=>r[column]))].sort((a,b)=>a.localeCompare(b,"ko"));
    console.log("");
    for (const name of values) console.log(name+"  "+ratio(all.filter(r=>r[column]===name)));
  }
}
