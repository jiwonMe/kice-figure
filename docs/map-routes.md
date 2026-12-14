# 도로와 철도, 항로

한국지도와 세계지도는 같은 노선 형식을 쓴다. [지도 그리기](maps.md)에서 시작하거나 아래 도판의 **백지**를 열면 원본을 옆에 두고 연습할 수 있다.

| 한국지리 기출 | 도판에서 확인할 점 | 연습 |
|---|---|---|
| [2024학년도 9월 2번](https://kice-figure.vercel.app/?figure=2024-SEP-hangukji-Q02-F01) | 전국 행정 경계, 단선과 이중선, 제주·울릉도·독도 삽입도 | [백지](https://kice-figure.vercel.app/?recreate=2024-SEP-hangukji-Q02-F01) |
| [2025학년도 수능 8번](https://kice-figure.vercel.app/?figure=2025-CSAT-hangukji-Q08-F01) | 영동 고속 국도와 A를 가리키는 세 갈래 지시선 | [백지](https://kice-figure.vercel.app/?recreate=2025-CSAT-hangukji-Q08-F01) |
| [2026학년도 6월 14번](https://kice-figure.vercel.app/?figure=2026-JUN-hangukji-Q14-F01) | 고속 철도가 갈라지는 지점과 다시 만나는 지점 | [백지](https://kice-figure.vercel.app/?recreate=2026-JUN-hangukji-Q14-F01) |
| [2027학년도 수능 8번](https://kice-figure.vercel.app/?figure=2027-CSAT-hangukji-Q08-F01) | 충청권과 전북의 두 노선, 선과 범례의 두께 | [백지](https://kice-figure.vercel.app/?recreate=2027-CSAT-hangukji-Q08-F01) |
| [2027학년도 6월 4번](https://kice-figure.vercel.app/?figure=2027-JUN-hangukji-Q04-F01) | 수도권에서 겹치는 두 노선의 인쇄 순서 | [백지](https://kice-figure.vercel.app/?recreate=2027-JUN-hangukji-Q04-F01) |

2025년 1월 SGIS 행정 경계에 원본을 맞추고 선의 중심과 꺾이는 곳을 판독했다. 당시 행정구역, 간략화된 해안선과 도서 배치는 차이가 있다. 축척 막대는 현재 지도의 투영 축척에 맞춘다. 노선은 기출을 읽기 위한 모식도다. 실제 도로와 철도 시설의 정확한 위치를 제공하지 않는다.

## 도판 AI에서 시작하기

“인천에서 강릉까지 원주를 거치는 고속 국도 노선만 이중선으로 그려 줘.”처럼 적는다. 지명이 확실하면 도시 중심을 순서대로 연결한다. **도시명**이나 **A, B, C 기호**를 요청하면 경유하는 도시도 이름이 붙은 지점으로 만든다. 실제 모양이 필요하면 원본을 첨부하고 굴곡을 대조한다.

## 파일 구조

- 지도 안의 `pins`는 경도와 위도, 글자를 가진다. 노선의 `from`과 `to`는 0부터 시작하는 핀 순번이다. 노선을 여러 개로 나눠도 같은 핀을 가리키면 함께 움직인다. 자동으로 만든 빈 끝점만 `routeAnchor: true`로 표시한다.
- `via`는 시작과 끝을 제외한 경유점이다. 최대 500개이며 각각 경도 `lon`과 위도 `lat`를 쓴다. `mode`가 `curve`인 선은 경유점을 매끄럽게 통과하고 `corner: true`인 곳에서 꺾인다. 경유점이 없는 두 점의 곡선은 `bend`로 휨을 정한다.
- `straight`는 도판 위에서 지점을 직선으로 잇는다. `greatCircle`은 구간마다 대권을 따른다. 세계지도 경계나 지구본 뒤편에서는 선이 끊긴다. 별도 확대된 섬과 본토는 같은 축척으로 이을 수 없어 직선으로 연결한다.
- `strokeWidth`는 외곽 굵기다. `track: "double"`은 흰 안쪽 선의 비율을 `innerRatio`로 정한다. `track: "rail"`은 침목 사이의 거리를 `tieSpacing`으로 정한다. 단선은 `track`을 생략한다.
- 별도 범례를 만들면 그 시점의 굵기, 선 종류, 점선, 화살표 방향을 복사한다. 그 뒤에는 범례와 노선을 각각 편집할 수 있다.
