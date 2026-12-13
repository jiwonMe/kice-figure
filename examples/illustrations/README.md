# 평가원식 삽화 예제

[해안 침식 지형](coast.figure.json)은 이미지 생성 도구로 직접 만든 예시다. 기출 원본이나 기출 재현 집계에는 포함하지 않았다. 원래 PNG는 `marks[0].url`에 들어 있어 따로 파일을 받을 필요가 없다. 해안 지형의 명칭, 지시선, 바위 아래 점선과 치수는 `notes`에서 각각 편집할 수 있다. ㉠은 길이를 표시할 자리로, 실측값이 아니다.

## 그림 생성 기록

OpenAI 내장 이미지 생성 도구로 제작한 선화에 편집 가능한 주석 네 개를 별도로 배치했다. 생성에 사용한 문구는 다음과 같다.

> Create a single original monochrome spot illustration for a printed Korean CSAT (KICE style) high-school geography exam. Wide landscape 3:2 paper. The topic is coastal erosion. A low rocky headland crowned with a little grass enters from the LEFT and stops near the middle. Draw one natural sea arch cut right through the headland at sea level, the light sky and the distant sea clearly visible through its opening. A small gap of open water, then a single detached tall steep-sided narrow rock pillar (sea stack) rises from the sea on the RIGHT. Make the separation and the arch unmistakable. Oblique shore view just above sea level, a few small broken ripple strokes and a simple fine horizontal sea horizon, perfectly white blank sky. Keep a clear wide margin of unprinted white paper on every side. Use precise, restrained, slightly organic black pen line art, outer contours slightly stronger than interior strokes. A few hand-drawn, short, geologically plausible bedding/joint marks on rock faces, sparse pale flat gray shading only where necessary for depth. White water with a few thin dark lines around the two bases. Sparse and very clear at small printed size. No dramatic scenery, no photographic detail, no heavy shading, no decorative linework, no halftone, no border or vignette, no color, no paper texture. Do not include any writing whatsoever, no words, no numbers, no labels, no arrows, no leaders, no diagram guides or annotation. No people, buildings, birds, boats or sun. This is the artwork layer only, for adding editable labels later.

## 역학 수레

[추가 하나일 때와 두 개일 때](cart.figure.json)는 OpenRouter에서 `google/gemini-nano-banana-3` 모델을 사용했다. 가로세로비 3:2, 해상도 1K로 한 번 생성하고, 결과를 참고 이미지로 지정해 한 번 수정했다. 두 그림의 원본 크기는 각각 1,248 × 832 픽셀이다. 글자, 지시선과 힘 화살표는 모두 편집기 요소다.

공통 문구는 [그림 생성 지침](../../src/illustration/art-prompt.ts)의 실험 장치 모드에서 만들었다. 과학적 방향 화살표는 별도 주석으로 추가했다.

- 생성 요청은 “수평면에 놓인 실험용 역학 수레 한 대의 옆모습. 길쭉하고 낮은 직사각형 몸통, 앞뒤에 하나씩 보이는 크기가 같은 원형 바퀴 두 개, 몸통 위에는 직육면체 추 한 개, 오른쪽 측면 중앙에는 실을 걸 수 있는 작은 고리 한 개. 바퀴 두 개가 가는 수평 바닥선에 동시에 닿는다. 직육면체 추는 몸통보다 진한 회색이다. 수레의 좌우에 주석을 넣을 흰 여백을 둔다. 실이나 사람은 그리지 않는다.”였다.
- 수정 요청은 “역학 수레 자체와 고리와 바닥은 그대로 두고 몸통 위의 회색 직육면체 추를 같은 크기의 추 두 개를 수평으로 나란히 놓은 모습으로 바꾼다.”였다.
