export type Settings = Record<string, number>;
export interface Control {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  initial: number;
  options?: string[];
}
export interface Activity {
  title: string;
  standard: string;
  question: string;
  tryIt: string;
  assumptions: string;
  terms: string;
  controls: Control[];
  axis: {label: string; unit: string; from: number; to: number; initial: number; intervals: number; discrete: boolean};
  comparison: Settings;
}
const knob = (key: string, label: string, unit: string, min: number, max: number, step: number, initial: number): Control =>
  ({key, label, unit, min, max, step, initial});
const choice = (key: string, label: string, options: string[], initial = 0): Control =>
  ({...knob(key, label, "", 0, options.length - 1, 1, initial), options});
const axis = (label: string, unit: string, to: number, initial: number, intervals = 400, from = 0, discrete = false) =>
  ({label, unit, from, to, initial, intervals, discrete});
const time = (to: number, initial: number, unit = "s", intervals = 400) => axis("시간", unit, to, initial, intervals);
const elements = ["수소", "헬륨", "나트륨", "수소와 헬륨"];
export const topics = {
  "1-01": "과학의 기초", "1-02": "물질과 규칙성", "1-03": "시스템과 상호작용",
  "2-01": "변화와 다양성", "2-02": "환경과 에너지", "2-03": "과학과 미래 사회",
};

// Ranges and unit declarations also drive the editor, CSV headings and the
// per-experiment document schema. A comparison changes one input at a time.
export const catalog = {
  density: {
    title: "물체의 밀도 측정", standard: "1-01-03", terms: "측정 표준 눈금실린더 전자저울 질량 부피 구리",
    question: "같은 금속의 크기를 바꾸면 질량과 물에 잠긴 부피는 어떻게 달라질까?",
    tryIt: "정육면체를 완전히 잠기게 한 뒤 한 변의 길이를 바꿔 보세요. 눈금 간격을 줄여 밀도를 다시 읽어 보세요.",
    assumptions: "기포와 흡수가 없는 정육면체입니다. 저울은 0.01 g 단위, 부피는 선택한 눈금으로 반올림합니다. 밀도는 완전히 잠겼을 때 계산합니다.",
    controls: [choice("metal", "금속", ["구리", "알루미늄", "철"]), knob("edge", "한 변의 길이", "cm", 1, 3, 0.1, 2),
      knob("water", "처음 물의 부피", "mL", 20, 65, 5, 40), choice("scale", "최소 눈금", ["0.1 mL", "0.5 mL", "1 mL", "2 mL"], 2),
      choice("balance", "전자저울 모양", ["접시형", "원형 접시"])],
    axis: axis("잠긴 높이의 비율", "%", 100, 70, 100), comparison: {edge: 2.5},
  },
  sampling: {
    title: "신호의 디지털 변환", standard: "1-01-04", terms: "스마트 센서 소리 오실로스코프 표본화 측정",
    question: "신호를 얼마나 자주 측정해야 원래 파형을 구별할 수 있을까?",
    tryIt: "신호의 진동수를 그대로 두고 초당 측정 횟수를 낮춰 보세요. 연속 신호와 측정 직후 유지되는 값의 차이를 확인하세요.",
    assumptions: "일정한 진폭의 사인파를 같은 시간 간격으로 읽고, 다음 측정까지 직전 값을 유지합니다. 실제 마이크 녹음은 사용하지 않습니다.",
    controls: [knob("frequency", "신호 진동수", "Hz", 1, 8, 0.5, 3), knob("rate", "초당 측정 횟수", "회", 2, 60, 1, 16),
      knob("amplitude", "진폭", "V", 0.5, 4, 0.5, 2), knob("bits", "양자화 비트 수", "bit", 2, 10, 1, 5)],
    axis: time(1, 0.42, "s", 600), comparison: {rate: 5},
  },
  spectrum: {
    title: "빛의 선 스펙트럼", standard: "1-02-01", terms: "분광기 방출 흡수 수소 헬륨 나트륨 파장 원소 별",
    question: "별빛에 나타난 어두운 선과 같은 위치에 밝은 선을 만드는 원소는 무엇일까?",
    tryIt: "비교 원소를 바꾸며 두 띠에서 선의 위치가 겹치는지 확인하세요. 분광기의 선 폭을 좁히면 가까운 두 선을 구별할 수 있습니다.",
    assumptions: "가시광선 영역의 대표 파장만 사용합니다. 별빛의 흡수 깊이와 방출 세기는 선을 비교하기 위한 예시이며 실제 천체 관측값과 다릅니다.",
    controls: [choice("source", "별 대기의 원소", elements, 3), choice("element", "비교 원소", elements.slice(0, 3)),
      knob("sigma", "분광기 선 폭", "nm", 0.1, 4, 0.1, 1.2)],
    axis: axis("파장", "nm", 740, 486.1, 3600, 380), comparison: {element: 1},
  },
  conductivity: {
    title: "물질의 전기 전도성", standard: "1-02-04", terms: "이온 결합 공유 결합 전해질 설탕 소금 회로",
    question: "소금과 설탕은 고체일 때와 물에 녹았을 때 전류가 어떻게 달라질까?",
    tryIt: "전압을 일정하게 두고 시료를 바꿔 보세요. 소금물에서는 전극 사이의 거리만 바꾸어 전류를 비교하세요.",
    assumptions: "시료별 전도도는 비교용 가정값입니다. 전극 반응과 전구의 저항 변화는 제외하고 직렬 저항 50 Ω을 적용했습니다.",
    controls: [choice("material", "시료", ["소금물", "설탕물", "증류수", "고체 소금", "고체 설탕"]),
      knob("gap", "전극 사이 거리", "cm", 1, 5, 0.5, 2.5), knob("area", "전극 면적", "cm²", 1, 10, 1, 5)],
    axis: axis("전압", "V", 6, 4.5, 120), comparison: {material: 1},
  },
  quake: {
    title: "지진파와 진원 거리", standard: "1-03-02", terms: "지권 지구시스템 P파 S파 PS시 지진 기록",
    question: "진원이 멀수록 P파와 S파가 도착하는 시각의 차이는 어떻게 될까?",
    tryIt: "관측소를 옮기고 P파와 S파의 첫 도착 표시를 비교하세요. 진원의 깊이만 바꿔도 두 도착 시각이 달라집니다.",
    assumptions: "균질한 지각을 직선으로 통과하는 두 파를 가정합니다. 기록의 진폭과 파형은 도착 시각을 읽기 위한 모식 자료입니다.",
    controls: [knob("distance", "진앙 거리", "km", 20, 150, 5, 90), knob("depth", "진원 깊이", "km", 5, 50, 5, 20),
      knob("pSpeed", "P파 속력", "km/s", 5, 8, 0.1, 6), knob("sSpeed", "S파 속력", "km/s", 3, 4.5, 0.1, 3.5)],
    axis: time(60, 20, "s", 1200), comparison: {distance: 55},
  },
  fall: {
    title: "자유 낙하와 수평 투사", standard: "1-03-03", terms: "중력 구슬 수평으로 던진 물체 운동 포물선 모눈",
    question: "같은 높이에서 동시에 출발한 두 구슬 중 어느 쪽이 먼저 바닥에 닿을까?",
    tryIt: "수평 속력만 바꾸며 같은 시각에 찍힌 구슬 A와 B의 높이를 비교하세요. 지면에 닿는 순간으로 이동해 낙하 시간을 확인하세요.",
    assumptions: "공기 저항과 구슬 크기를 무시합니다. 두 구슬의 처음 수직 속도는 0이며 지면에 도착하면 움직임을 멈춰 표시합니다.",
    controls: [knob("height", "출발 높이", "m", 1, 18, 0.5, 10), knob("speed", "B의 수평 속력", "m/s", 0, 15, 0.5, 8),
      knob("gravity", "중력 가속도", "m/s²", 4, 16, 0.2, 9.8), knob("interval", "촬영 간격", "s", 0.1, 0.5, 0.05, 0.2)],
    axis: time(3, 0.9, "s", 600), comparison: {speed: 4},
  },
  impact: {
    title: "충돌 시간과 충격량", standard: "1-03-04", terms: "운동량 힘 센서 안전장치 완충재 수레",
    question: "운동량 변화가 같을 때 충돌 시간을 늘리면 최대 힘은 어떻게 달라질까?",
    tryIt: "수레의 질량과 속력을 유지하고 충돌 시간만 바꿔 보세요. 힘 그래프 아래의 넓이와 최댓값을 비교하세요.",
    assumptions: "30 ms에 접촉이 시작되며 힘의 크기는 반주기 사인 곡선으로 가정합니다. 충격량은 힘의 크기를 적분한 값입니다.",
    controls: [knob("mass", "수레 질량", "kg", 0.2, 4, 0.1, 1.2), knob("speed", "충돌 전 속력", "m/s", 0.5, 8, 0.5, 4),
      knob("contact", "충돌 시간", "ms", 10, 120, 5, 60), knob("rebound", "반발 계수", "", 0, 0.8, 0.05, 0)],
    axis: time(180, 60, "ms", 720), comparison: {contact: 30},
  },
  osmosis: {
    title: "반투막과 삼투", standard: "1-03-05", terms: "세포막 물질 이동 설탕물 농도 액면 높이 차",
    question: "막 양쪽의 농도가 다를 때 물은 어느 쪽으로 더 많이 이동할까?",
    tryIt: "왼쪽과 오른쪽의 농도를 바꾸어 높이 차의 부호를 확인하세요. 막이 물을 통과시키지 않을 때와 비교하세요.",
    assumptions: "물이 통과하고 용질은 통과하지 않는 두 칸에 처음 60 mL씩 들어 있습니다. 평형으로 접근하는 속도와 액면 차는 상대 모형입니다.",
    controls: [knob("left", "왼쪽 초기 농도", "상댓값", 0, 10, 0.5, 1), knob("right", "오른쪽 초기 농도", "상댓값", 0, 10, 0.5, 6),
      knob("permeability", "물 투과도", "%", 0, 100, 5, 65)],
    axis: time(30, 14, "분", 300), comparison: {permeability: 20},
  },
  enzyme: {
    title: "효소와 기질의 결합", standard: "1-03-05", terms: "생명 시스템 화학 반응 촉매 생성물 효소 작용 특이성",
    question: "기질의 모양이 효소의 결합 부위와 맞지 않으면 어떤 차이가 생길까?",
    tryIt: "기질을 바꾸어 결합 단계를 비교한 다음, 모양이 맞을 때 효소 양에 따른 생성물 변화를 보세요.",
    assumptions: "모양이 맞는 기질이 생성물 한 쌍으로 바뀌는 개념 모형입니다. 양과 시간은 임의 단위이며 실제 물질의 반응 조건을 뜻하지 않습니다.",
    controls: [choice("match", "기질 모양", ["맞는 기질", "맞지 않는 기질"]), knob("catalyst", "효소의 양", "상댓값", 0, 5, 0.5, 2),
      knob("substrate", "처음 기질의 양", "상댓값", 20, 100, 5, 80)],
    axis: time(40, 12, "상댓값"), comparison: {catalyst: 0.5},
  },
  selection: {
    title: "보호색과 자연선택", standard: "2-01-02", terms: "후추나방 변이 환경 생존 진화",
    question: "나무껍질의 밝기가 달라지면 여러 세대 뒤 어떤 나방이 더 많아질까?",
    tryIt: "처음 두 형질의 비율을 같게 하고 나무껍질 색만 바꾸세요. 환경에 유리한 형질이 세대에 따라 어떻게 변하는지 비교하세요.",
    assumptions: "두 형질은 그대로 유전되고 환경에 따라 상대 생존율만 달라진다고 가정합니다. 두 나방은 색을 비교하는 표본이며, 세대별 비율은 막대그래프에 나타납니다.",
    controls: [choice("bark", "나무껍질 색", ["밝은색", "어두운색"], 1), knob("initial", "처음 어두운 나방", "%", 0, 100, 5, 35),
      knob("pressure", "생존율 차이", "%p", 0, 50, 5, 20)],
    axis: axis("세대", "세대", 20, 6, 20, 0, true), comparison: {bark: 0},
  },
  redox: {
    title: "금속과 이온의 산화 환원", standard: "2-01-03", terms: "전자 이동 아연 구리 은 금속판 석출",
    question: "금속판과 수용액의 종류에 따라 어떤 금속이 석출될까?",
    tryIt: "반응 전후에 금속판과 수용액을 확대해서 비교하세요. 구리 이온과 은 이온이 받는 전자 수에 주목하세요.",
    assumptions: "금속의 반응성은 아연, 구리, 은 순으로 가정합니다. 한 단계는 금속 원자 하나가 전자 두 개를 내놓는 사건입니다. 구경꾼 이온은 생략했습니다.",
    controls: [choice("plate", "금속판", ["아연", "구리"]), choice("ion", "수용액의 이온", ["구리 이온", "은 이온", "아연 이온"]),
      knob("ions", "처음 양이온 수", "개", 2, 12, 2, 8)],
    axis: axis("관찰 단계", "단계", 12, 4, 12, 0, true), comparison: {ion: 1},
  },
  neutral: {
    title: "산과 염기의 중화 반응", standard: "2-01-04", terms: "중화점 중화열 온도 지시약 BTB 염산 수산화 나트륨 이온",
    question: "두 용액의 전체 부피가 일정할 때 온도가 가장 높은 혼합 비율은 얼마일까?",
    tryIt: "혼합액 50 mL 중 염기 부피를 늘리며 온도와 지시약을 함께 보세요. 산의 농도를 바꾼 뒤 중화점이 어디로 이동하는지 비교하세요.",
    assumptions: "매 지점에서 같은 처음 온도의 두 용액을 새로 혼합합니다. 일가 강산·강염기, 1 mmol당 57 J, 물과 같은 밀도와 비열로 계산합니다. 지시약은 액성별 대표색입니다.",
    controls: [knob("acid", "염산 농도", "mol/L", 0.1, 1, 0.05, 0.5), knob("base", "NaOH 용액 농도", "mol/L", 0.1, 1, 0.05, 0.5),
      knob("initial", "처음 온도", "°C", 10, 35, 0.5, 20), knob("loss", "열 손실률", "%", 0, 60, 5, 0)],
    axis: axis("염기 부피", "mL", 50, 20, 500), comparison: {acid: 0.75},
  },
  heat: {
    title: "열의 흡수와 방출", standard: "2-01-05", terms: "발열 흡열 열량계 온도 변화 냉각",
    question: "같은 양의 열을 주고받을 때 물의 양에 따라 온도 변화는 어떻게 달라질까?",
    tryIt: "발열과 흡열을 바꾸어 온도 변화 방향을 비교하세요. 물의 질량을 바꾸고 가장 큰 온도 차를 찾아보세요.",
    assumptions: "반응에서 주고받는 총열량과 물의 비열을 가정합니다. 처음 주변과의 온도 차는 0이고 열의 이동은 시간에 따라 느려집니다.",
    controls: [choice("direction", "열의 이동", ["발열", "흡열"]), knob("energy", "총열량", "kJ", 1, 6, 0.25, 4),
      knob("water", "물의 질량", "g", 80, 300, 10, 150), knob("leak", "방열 정도", "%", 0, 100, 5, 30)],
    axis: time(300, 75), comparison: {water: 250},
  },
  population: {
    title: "먹이 관계와 개체군 변동", standard: "2-02-02", terms: "포식 피식 생태계 평형 토끼 여우 먹이사슬",
    question: "먹이가 늘어난 뒤 포식자의 개체 수는 언제 가장 많아질까?",
    tryIt: "토끼와 여우가 가장 많아지는 시점을 차례로 찾아보세요. 처음 여우의 수를 바꾸면 이후 두 곡선이 어떻게 달라질까요?",
    assumptions: "두 개체군의 만남과 증감만 반영하는 로트카·볼테라 모형입니다. 관측 통계나 실제 서식지의 예측값이 아닙니다.",
    controls: [knob("rabbits", "처음 토끼 수", "마리", 30, 100, 5, 60), knob("foxes", "처음 여우 수", "마리", 4, 25, 1, 8),
      knob("growth", "토끼 증가율", "%/월", 10, 35, 1, 24)],
    axis: time(72, 18, "개월", 720), comparison: {foxes: 16},
  },
  climate: {
    title: "온실 효과와 지구 열수지", standard: "2-02-03", terms: "복사 평형 기후 변화 지구온난화 태양 에너지",
    question: "대기가 흡수하는 지표 복사가 늘면 지구의 평형 온도는 어떻게 바뀔까?",
    tryIt: "반사율을 고정하고 대기의 적외선 흡수율을 늘려 보세요. 우주로 나가는 복사와 흡수하는 에너지가 같아질 때의 온도를 비교하세요.",
    assumptions: "지구 전체의 평균을 나타낸 단일 대기층 복사 모형입니다. 처음 지표 온도는 15 °C입니다. 구름 변화와 해양 순환 등은 생략했습니다.",
    controls: [knob("solar", "평균 입사 복사", "W/m²", 310, 370, 2, 340), knob("albedo", "지구 반사율", "%", 10, 60, 1, 30),
      knob("absorptivity", "적외선 흡수율", "%", 0, 100, 1, 82)],
    axis: time(60, 18, "년", 600), comparison: {absorptivity: 70},
  },
  induction: {
    title: "자석과 코일의 전자기 유도", standard: "2-02-05", terms: "유도 전류 자기장 발전기 검류계 자석 낙하 높이",
    question: "자석이 코일 안으로 들어갈 때와 빠져나올 때 전류의 방향은 어떻게 달라질까?",
    tryIt: "자석의 아래쪽 극을 바꿔 검류계 바늘을 보세요. 낙하 높이와 자석 수를 하나씩 바꾸며 전류가 가장 클 때를 비교하세요.",
    assumptions: "공기 저항과 자기 제동이 없는 자유 낙하입니다. 한 바퀴를 지나는 자기 선속을 종 모양으로 근사하고 회로 저항은 20 Ω으로 둡니다. 부호는 연결 방향에 따른 상대값입니다.",
    controls: [choice("pole", "아래쪽 극", ["N극", "S극"]), knob("stack", "자석 개수", "개", 1, 3, 1, 2),
      knob("release", "낙하 높이", "cm", 10, 45, 1, 25), knob("turns", "코일 감은 수", "회", 50, 400, 10, 150)],
    axis: time(0.4, 0.185, "s", 800), comparison: {stack: 1},
  },
  power: {
    title: "에너지 전환과 발전 효율", standard: "2-02-06", terms: "태양광 풍력 발전소 전기 에너지 효율 신재생",
    question: "공급받는 에너지가 같으면 어떤 발전 장치가 더 많은 전기 에너지를 만들까?",
    tryIt: "두 장치가 받는 에너지를 같게 두고 전환 효율만 바꿔 보세요. 공급한 에너지와 전기 에너지의 차이도 확인하세요.",
    assumptions: "태양광과 바람이 각각 일정한 세기로 공급된다고 가정합니다. 전환 효율은 비교를 위해 정한 예시로 설비의 실제 정격값이 아닙니다.",
    controls: [knob("sun", "빛에너지 공급률", "kW", 1, 10, 0.5, 5), knob("wind", "바람 에너지 공급률", "kW", 1, 10, 0.5, 5),
      knob("panel", "태양광 발전 효율", "%", 10, 30, 1, 20), knob("turbine", "풍력 발전 효율", "%", 15, 50, 1, 35)],
    axis: time(8, 4, "h"), comparison: {wind: 2},
  },
  light: {
    title: "조도 센서와 자동 조명", standard: "2-03-03", terms: "센서 생활 데이터 사물 인터넷 스마트 기기 디지털 정보",
    question: "가로등이 켜지는 기준과 측정 간격은 하루 전력 사용량에 어떤 영향을 줄까?",
    tryIt: "점등 기준을 바꾸고 가로등이 켜지는 시각을 찾아보세요. 측정 간격이 길어지면 실제 조도와 센서 판단이 얼마나 달라질까요?",
    assumptions: "가상의 하루 조도 자료를 일정 간격으로 읽고 직전 측정값이 기준보다 낮을 때 점등합니다. 밤 0시부터 누적한 전기 에너지를 표시합니다.",
    controls: [knob("threshold", "점등 기준", "lx", 20, 400, 10, 150), knob("interval", "측정 간격", "분", 5, 60, 5, 15),
      knob("cloud", "구름에 의한 감쇠", "%", 0, 90, 5, 20), knob("power", "조명 소비 전력", "W", 10, 100, 5, 40)],
    axis: axis("시각", "시", 24, 18.5, 1440), comparison: {threshold: 300},
  },
} satisfies Record<string, Activity>;

export type ExperimentId = keyof typeof catalog;
export const experimentIds = Object.keys(catalog) as ExperimentId[];
export const definition = (id: ExperimentId): Activity => catalog[id];
export const course = (id: ExperimentId) => Number(catalog[id].standard[0]);
export const topic = (id: ExperimentId) => topics[catalog[id].standard.slice(0, 4) as keyof typeof topics];
export type LabAsset = `integrated-${ExperimentId}`;
export const assetFor = (id: ExperimentId): LabAsset => `integrated-${id}`;
export function experimentFor(key: string) {
  return experimentIds.find(id => assetFor(id) === key);
}

export const outputs = {
  all: "장치 · 그래프 · 표",
  scene: "실험 장치",
  graphs: "그래프",
  table: "측정표",
  results: "그래프 · 표",
};

export interface LabState {
  experiment: ExperimentId;
  settings: Settings;
  /** Current abscissa in the experiment's own physical units. */
  position: number;
  baseline?: Settings;
  readings?: number[];
  output: keyof typeof outputs;
}
export function initialSettings(id: ExperimentId) {
  return Object.fromEntries(definition(id).controls.map(c => [c.key, c.initial]));
}
export function initialLab(experiment: ExperimentId): LabState {
  return {experiment, settings: initialSettings(experiment), position: definition(experiment).axis.initial, output: "all"};
}
