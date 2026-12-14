# 지형 단면과 바람

**I → 산을 넘는 바람**을 선택하면 산 한 개와 양쪽 기온, 정상 높이로 시작한다. 골짜기와 여러 고도가 필요하면 **고도선과 공기 이동**을 선택한다. **빈 지형 단면**은 지면 양 끝의 두 점만 둔다.

## 기출에서 시작하기

| 문항 | 편집할 수 있는 내용 |
| --- | --- |
| 2023 수능 지구과학Ⅱ 15번 [그림 1](https://kice-figure.vercel.app/?figure=2023-CSAT-earth2-Q15-F01) · [그림 2](https://kice-figure.vercel.app/?figure=2023-CSAT-earth2-Q15-F02) | 산 양쪽의 기온·이슬점, H와 두 응결 고도 |
| [2025 수능 지구과학Ⅱ 19번](https://kice-figure.vercel.app/?figure=2025-CSAT-earth2-Q19-F01) | 오른쪽에서 왼쪽으로 두 산을 넘는 화살표 9개와 h, 2h, 3h |
| [2025 6월 지구과학Ⅱ 18번](https://kice-figure.vercel.app/?figure=2025-JUN-earth2-Q18-F01) | 양쪽 기온 지시선과 정상에서 내린 수선, 직각 표시 |
| [2026 6월 지구과학Ⅱ 19번](https://kice-figure.vercel.app/?figure=2026-JUN-earth2-Q19-F01) | 정상과 평탄면의 높이 차이, 두 개의 양방향 치수선 |
| [2027 수능 지구과학Ⅱ 6번](https://kice-figure.vercel.app/?figure=2027-CSAT-earth2-Q06-F01) | 등압선을 가리는 산의 윤곽, A·B 지점과 범례를 각 레이어로 편집 |
| [2027 수능 지구과학Ⅱ 20번](https://kice-figure.vercel.app/?figure=2027-CSAT-earth2-Q20-F01) | A~E 지점과 고도 0 m, B의 높이를 표시한 수선 |

수치가 적히지 않은 높이는 원본의 비율을 따라 정했다. 2023학년도 그림의 H는 단위 1, 두 응결 고도는 각각 약 0.35와 0.52이다. 2027학년도 20번은 B의 1,000 m를 기준으로 C와 D를 각각 약 418, 1,498로 배치했다. 이 값은 그림을 구성할 때 쓰는 좌표다. 문제의 조건이나 계산 결과로 사용하지 않는다. 기온과 이슬점도 입력한 문자 그대로 인쇄된다.

## 파일 구조

- `terrainProfile`의 `x, y, width, height`는 도판에서 차지하는 직사각형이다. 가로 위치 `at`은 왼쪽 0부터 오른쪽 1까지 증가한다. 지점의 `elevation`은 기준 고도 `datum`부터 최상단 `ceiling` 사이의 수다. 음수인 기준 고도도 지원한다.
- `points`의 각 지점은 고유한 `id`가 있다. 지점명과 관측값은 `label`, `note`에 따로 저장된다. `measure.kind`는 수선이면 `drop`, 양방향 치수선이면 `dimension`이다. `{고도}`는 절대 고도, `{높이}`는 기준 고도를 뺀 값으로 인쇄된다.
- `levels`의 `site`에 지점 ID를 넣으면 해당 지점까지 고도선을 긋는다. 고도를 고정하려면 `site` 대신 `elevation`을 쓴다. `reach`는 첫 교점, 마지막 교점, 전체 폭을 각각 `first`, `last`, `edge`로 지정한다.
- `incoming`과 `outgoing`은 왼쪽과 오른쪽의 베지어 손잡이다. `run`과 `rise`는 이웃까지 가로와 세로 거리에서 손잡이가 차지하는 비율이다. 수평인 봉우리는 `rise: 0`으로 둔다.
- `wind.direction`으로 풍향을 정한다. `divide`는 고도선을 지날 때 화살표를 나눈다. 지점의 `arrows`를 생략하면 자동으로 배치하고 빈 배열을 넣으면 다음 비탈의 화살표를 숨긴다. 직접 배치할 때는 풍향에 관계없이 왼쪽부터 비탈 길이의 비율로 `start`, `end`를 정한다. 다른 비탈에서 끝나면 그 비탈 왼쪽 지점을 `endSite`에 기록한다. `gap`은 지표에 수직인 간격이다.

[편집 가능한 기출 전체 보기](../examples/catalog/science/earth2.md) · [단면의 계산과 인쇄](../src/earth/profile)
