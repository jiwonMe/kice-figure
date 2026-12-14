# 수학 도판 예제

각 도판은 같은 내용의 `.figure.json`과 `.kicedraw`로 제공한다. 전자는 다른 도판 요소와 함께 쓸 수 있고, 후자는 KICEDraw에서 열거나 ClassGeo DSL로 직접 편집할 수 있다. 도판 전체를 캡처한 이미지나 풀이용 좌표를 넣지 않았다.

- [작도 시작](start)에는 좌표평면, 높이와 각, 무게중심, 원과 반원, 함수의 투영과 불연속점, 정적분, 접선, 벡터, 타원, 구와 평면이 있다. 인쇄 폭은 60mm다.
- [주제별 작도](catalogue)는 [KICEDraw 주제별 예제](https://github.com/jiwonMe/kicedraw-skills/tree/b9f289156a3168ddbeeb92b528ed1d9475275011/skills/kicedraw/references/catalogue)에 이동 변수, 식, 라벨과 범위를 연결한 편집용 판본이다. [점별 조작법](../../docs/math.md#점을-끌어-예제-바꾸기)을 참고한다.
- [기출 유형 재현](reproductions)은 [KICEDraw의 원본 대응 예제](https://github.com/jiwonMe/kicedraw-skills/tree/b9f289156a3168ddbeeb92b528ed1d9475275011/skills/kicedraw/references/reproductions)를 가져왔다. 각 파일의 폭은 재현용 설정이다. 3차원 형상을 평면에 투영해 작성한 도면과 카메라 각도를 바꿀 수 있는 [입체 예제](start/mathSpace.kicedraw)를 구별한다.

| 원본 | 인쇄 폭 | 검수할 지점 |
| --- | ---: | --- |
| [C04](reproductions/C04.figure.json) | 84mm | 구간 경계에서 열린 점과 닫힌 점 |
| [C14](reproductions/C14.figure.json) | 92mm | 두 직선이 공유하는 P와 두 교점. 제시되지 않은 함수식은 로그함수 쌍으로 구도를 복원했다. |
| [CA26](reproductions/CA26.figure.json) | 124mm | 높이가 밑변에 비례하는 단면과 숨은선 |
| [GE27](reproductions/GE27.figure.json) | 100mm | 육각기둥의 GIM 단면 위로 지나가는 모서리 |
| [GE29](reproductions/GE29.figure.json) | 100mm | 포물선과 쌍곡선의 교점과 준선. 초점거리를 1로 두었다. |
| [GE30](reproductions/GE30.figure.json) | 117mm | 평면의 윤곽과 구의 단면을 구별하는 음영과 점선 |

## 다시 만들기

```sh
npm run math:examples
node dist/scripts/math/examples.js --check
node dist/cli/figure.js render examples/math/start/mathTriangle.figure.json /tmp/triangle.svg
```

인쇄용으로 검수할 때는 `@printWidthMm`를 유지하고 같은 버전의 원본으로 SVG와 300dpi PNG를 차례로 만든다. SVG가 바뀌면 PNG도 다시 만든다.

```sh
cli="$HOME/.agents/skills/kicedraw/bin/kicedraw.mjs"
node "$cli" check examples/math/start/mathTriangle.kicedraw
node "$cli" svg examples/math/start/mathTriangle.kicedraw /tmp/triangle-print.svg
node "$cli" png /tmp/triangle-print.svg /tmp/triangle-print.png
```

시작 도판은 [프리셋](../../src/math/presets.ts)을 수정하고 재생성한다. [가져오기 스크립트](../../scripts/math/import-library.mjs)는 지정한 커밋의 원본과 체크섬을 확인한 뒤 `catalogue/코드.kicedraw`가 있는 경우에만 해당 원문을 우선한다. 주제별 원문을 고쳤으면 `node scripts/math/import-library.mjs ../kicedraw-skills`와 `npm run math:examples`를 차례로 실행한다. 생성된 `.figure.json`이나 `src/math/kicedraw.json`을 직접 수정하지 않는다.
