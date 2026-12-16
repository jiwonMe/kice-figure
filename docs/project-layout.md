# 프로젝트 길잡이

코드는 역할을 먼저 고르고 그 안에서 같은 주제의 폴더를 찾는다. 예를 들어 지도의 좌표 계산은 [src/maps](../src/maps), 손으로 조작하는 화면은 [editor/maps](../editor/maps), 검증은 [test/maps](../test/maps)에 모여 있다. 문서를 저장할 때는 `.figure.json`만 남는다.

## 작업별 시작점

| 바꾸려는 내용 | 먼저 열 파일 | 연결되는 곳 |
| --- | --- | --- |
| 웹 에디터와 작업 탭 | [main.tsx](../editor/main.tsx) | [문서 상태와 자동 저장](../editor/workspace) |
| Windows·macOS 앱 | [데스크톱 메인 프로세스](../desktop/main.ts) | [파일 열기·저장](../desktop/files.ts) · [실행과 서명](desktop.md) |
| 로컬 MCP | [도구 등록](../desktop/mcp/server.ts) | [렌더러](../desktop/mcp/renderer.ts) · [공유 폴더](../desktop/shared.ts) · [연결 화면](../editor/desktop/Desktop.tsx) |
| 수학 수식 조판 | [Upmath 등록](../src/math/engine.ts) · [설치할 글자 윤곽](../src/math/print/upmath.json) | [기출 수식 수집](../scripts/math/cache-upmath.ts) · [오프라인 검사](../test/math/print-formulas.test.ts) |
| 인쇄 글꼴·라벨 | [글꼴 선택과 장평](../src/print/typography.ts) · [원문 연결](../src/print/text-source.ts) | [도판 글꼴](../editor/print/PageTypography.tsx) · [라벨 편집](../editor/print/InlineText.tsx) |
| 새 요소의 기본값과 검색 | [objects.ts](../editor/objects.ts) | [백지·기출·에셋 삽입](../editor/assets), [과학 유형 이름](../src/science-formats.ts) |
| 기출 검색과 미리보기 | [검색어와 분류](../src/workspace/figure-search.ts) · [보관함](../editor/assets/useCollections.ts) | [자료실](../editor/assets/Library.tsx) · [원본 대조](../editor/assets/LibraryPreview.tsx) |
| 검색 순서와 자료지 | [에셋 검색](../src/workspace/asset-search.ts) · [선택한 요소 감싸기](../src/workspace/paper-group.ts) | [자료지 그리기](../src/diagrams/exam-paper.ts) · [자료지 속성](../editor/diagrams/ExamPaperControls.tsx) |
| 대화문과 그림 자리 | [문단과 여백 계산](../src/diagrams/exam-dialogue-layout.ts) · [선택한 그림 감싸기](../src/workspace/dialogue-group.ts) | [화자와 답란](../editor/diagrams/ExamDialogueControls.tsx) · [손잡이](../editor/diagrams/exam-dialogue-handles.ts) · [편집 방법](maps.md#그림을-끼워-넣은-대화문) |
| 선택, 드래그, 단축키 | [Stage.tsx](../editor/canvas/Stage.tsx) | [선택 상태](../editor/canvas/useSelection.ts), [조작점](../editor/canvas/gizmo.ts), [과학 조작점 연결](../editor/science-handles.ts) |
| 교점과 윤곽에 점 맞추기 | [직선과 호, 경로 교차](../src/graphics/snap) · [작도점의 이동 범위](../src/math/snapping) · [펜과 보조선](../src/drawing/snap-surfaces.ts) | [캔버스 레이어와 자석 버튼](../editor/canvas/snapping) · [수학 작도판](../editor/math/useMathSnapping.ts) |
| 맞춘 점에 작도 관계 연결 | [점과 경로 판정](../src/math/snapping/link.ts) · [작도 엔진 검증](../src/math/snapping/verify-links.ts) · [기출 교점 검사](../test/math/reference-snaps.test.ts) | [점 옆 연결 메뉴](../editor/math/PointLinks.tsx) · [도판 AI에 보낼 후보](../editor/ai/mathAttachments.ts) · [명령 검증](../src/assistant/math-attachments.ts) |
| 수학 작도와 연동점 | [작도식 처리](../src/math) · [이동할 입력과 해 찾기](../src/math/motion) | [작도판](../editor/math/MathPaper.tsx) · [손잡이](../editor/math/PointTrace.tsx) · [다른 점 고정](../editor/math/holds) · [사용법](math.md) |
| 단면과 확률 교구 | [단면과 투영](../src/math/sections) · [교구](../src/probability) | [단면 편집](../editor/math/sections) · [카드·공·타일](../editor/probability) |
| 우측 속성과 데이터 입력 | [Inspector.tsx](../editor/Inspector.tsx) | [공통 입력](../editor/properties), [시트](../editor/charts/Spreadsheet.tsx) |
| 실험실 조건과 비교 | [공통 제어 패널](../editor/lab) · [노면 응답](../editor/physics/suspension) · [통합과학](../editor/integrated) | [조작법](inspector.md) · [노면 검사](../scripts/editor-cases/suspension.mjs) · [통합과학 검사](../scripts/editor-cases/integrated.mjs) |
| 도판 구조와 출력 | [types.ts](../src/types.ts), [compile.ts](../src/compile.ts) | [공개 API](../src/index.ts), [문서 검증](../src/validate.ts), [CLI](../cli/figure.ts) |
| 새 문법과 허용 필드 | [스키마 생성기](../scripts/build-schema.ts) | [주제별 정의](../scripts/schema), [생성된 JSON 스키마](../schema/figure-v1.schema.json) |
| 삽화 생성과 보조선 | [모델 목록](../src/illustration/model-catalog.ts) · [이미지 요청](../src/illustration/image-api.ts) | [모달](../editor/illustration/IllustrationStudio.tsx), [주석 문법](../scripts/schema/illustration/bitmap-schema.ts), [예제](../examples/illustrations), [사용법](illustrations.md) |
| AI 검색·편집·검증 | [생성 루프](../src/assistant/engine.ts) | [브라우저 연결과 UI](../editor/ai), [로컬 ChatGPT 연결](../scripts/chatgpt), [사용법](assistant.md) |
| 제품 지표와 통계 제외 | [전송 정책](../src/workspace/product-events.ts) | [브라우저 집계](../editor/workspace/analytics.ts), [지표 읽기](analytics.md) |
| 지형 단면과 바람 | [지점·고도선·공기의 이동](../src/earth/profile) · [AI 선택 경로](../src/assistant/profile.ts) | [단면 도구와 속성](../editor/earth/profile) · [기출과 지점표](terrain-profile.md) |
| 지진 관측과 진원 단면 | [거리와 공통현](../src/earth/seismic) | [지진 도구와 속성](../editor/earth/seismic) · [관측표](seismic.md) |
| 등치선·지형도 | [선·지점·빗금·축척](../src/earth/isoline) · [곡선 길이와 수치 배치](../src/graphics/curve-ruler.ts) | [캔버스 조작과 속성](../editor/earth/isoline) · [그리기 예시](isolines.md) |
| 경유지·구간 거리 | [거리 계산과 지점표](../src/diagrams/route-strip) · [회귀 검사](../test/diagrams/route-strip.test.ts) | [경로 조작과 속성](../editor/diagrams/route-strip) · [기출과 사용법](route-strip.md) |
| 도로·철도·항로 | [투영과 경유점](../src/maps/routes) · [지도·범례의 공통 선 모양](../src/graphics/route-stroke.ts) | [펜과 손잡이](../editor/maps/routes) · [기출 예시](map-routes.md) · [좌표와 분기 검사](../test/maps/roads.test.ts) · [편집 동작 검사](../scripts/editor-cases/map-routes.mjs) |
| 격자 지도와 분포점 | [격자·도로 좌표와 인쇄](../src/maps/grid) · [편집 방법](grid-maps.md) | [칸 선택과 지도별 조작](../editor/maps/grid) · [백지에서 검증](../scripts/editor-cases/grid-map.mjs) |
| 한국지리 표고 | [원자료·추출·재생성](../scripts/maps/terrain/README.md) · [관측표 좌표 변환](../src/earth/isoline/survey.ts) | [지역 선택](../editor/earth/isoline/ReliefLibrary.tsx) · [축척과 위치 검사](../test/earth/isoline-survey.test.ts) |
| 퇴적층과 지표 | [블록 단면](../src/earth/sediment-block-geometry.ts) · [시료 투영](../src/earth/sediment-surface-geometry.ts) · [명암 등고선](../src/earth/sediment-relief.ts) | [지구과학 편집](../editor/earth) · [사용법](earth.md) · [검사](../test/earth) |
| 기출 검색과 목차 | [과목별 기출](../examples/README.md) · [지도 모음](../examples/catalog/social/maps.md) | [원본 목록 읽기](../scripts/references/inventory.ts) · [목차 생성기](../scripts/references/catalog.ts) · [기출 열기](../editor/assets/library-data.ts) |
| 원본 대조와 커버리지 | [기출 검사](../scripts/check-references.ts) | [수학](../scripts/math-references.ts), [과학탐구](../scripts/science-references.ts), [사회탐구](../scripts/social-references.ts), [회로](../scripts/circuit-references.ts) |

## 주제별로 찾기

| 주제 | 구조·기하·렌더링 | 편집기 | 테스트 |
| --- | --- | --- | --- |
| 비트맵 삽화·주석 | [illustration](../src/illustration) | [illustration](../editor/illustration) | [illustration](../test/illustration) |
| 한국·세계 지도 | [maps](../src/maps) | [maps](../editor/maps) | [maps](../test/maps) |
| 비교 그래프 | [배치와 복제](../src/workspace/chart-panels.ts), [통합 표](../src/charts/comparison-sheet.ts) | [비교 속성](../editor/charts/ComparisonControls.tsx) | [편집 검사](../test/charts/comparison.test.ts) |
| 원본에서 그래프 따기 | [축 추정·선 추적·좌표 환산](../src/charts/digitize) | [조작과 미리보기](../editor/charts/digitize) | [기출 원본 검사](../test/charts/digitize.test.ts) |
| 그래프·표·수직선 | [charts](../src/charts) | [charts](../editor/charts) | [charts](../test/charts) |
| 순서도·집합·범례·연표 | [diagrams](../src/diagrams) | [diagrams](../editor/diagrams) | [diagrams](../test/diagrams) |
| 역학·진자·운동 궤적 | [mechanics](../src/physics/mechanics) | [mechanics](../editor/physics/mechanics) | [mechanics](../test/physics/mechanics) |
| 전기장·자기장·유도 | [electricity](../src/physics/electricity) | [electricity](../editor/physics/electricity) | [electricity](../test/physics/electricity) |
| 빛·소리·파동 | [waves](../src/physics/waves) | [waves](../editor/physics/waves) | [waves](../test/physics/waves) |
| 전기 회로 | [circuits](../src/circuits) | [circuits](../editor/circuits) | [circuits](../test/circuits) |
| 실험 장치와 유리 기구 | [apparatus](../src/apparatus) | [apparatus](../editor/apparatus) | [apparatus](../test/apparatus) |
| 화학·분자·입자·전자 | [chemistry](../src/chemistry) | [chemistry](../editor/chemistry) | [chemistry](../test/chemistry) |
| 생명과학 | [biology](../src/biology) | [biology](../editor/biology) | [biology](../test/biology) |
| 지구과학·지형 기호 | [earth](../src/earth) | [earth](../editor/earth) | [earth](../test/earth) |
| 자유 그리기·치수·무늬 | [drawing](../src/drawing) | [drawing](../editor/drawing) | [drawing](../test/drawing) |
| 글자·분수·인쇄와 SVG | [print](../src/print) | [print](../editor/print) | [print](../test/print) |
| 도판과 레이어 편집 | [workspace](../src/workspace) | [canvas](../editor/canvas) · [workspace](../editor/workspace) | [workspace](../test/workspace) |

## 새 요소를 추가할 때

1. 이미 표현 가능한 요소가 있는지 확인한다. 범용 좌표와 도형 출력은 [graphics](../src/graphics), 라벨 원문 연결은 [text-source.ts](../src/print/text-source.ts)를 재사용한다.
2. 주제 폴더에서 같은 이름을 쓴 파일을 따라간다. 예를 들어 [지층 구조](../src/earth/strata-types.ts), [기하](../src/earth/strata-geometry.ts), [편집 연산](../src/earth/strata-edit.ts), [출력](../src/earth/strata.ts)이 한 묶음이다. [스키마](../scripts/schema/earth/strata-schema.ts)를 고친 뒤 `npm run schema:build`로 생성한다.
3. [지층 속성](../editor/earth/StrataControls.tsx), [조작점](../editor/earth/strata-handles.ts), [백지 도구](../editor/earth/useStrata.tsx)처럼 화면은 편집 연산을 호출한다. 선택 정보와 미리보기 상태는 도판에 넣지 않는다.
4. `npm test`로 코어와 문법을 검사한다. `npm run editor:build` 후 `node scripts/check-science-editor.mjs picker`처럼 [브라우저 시나리오](../scripts/editor-cases)를 골라 실행한다. 전체 시나리오는 `npm run check:science-editor`로 실행한다.
5. [원본](../reference)과 [편집 가능한 기출](../examples/reference)은 기출 ID로 연결한다. 새 JSON을 추가하면 `npm run catalog:build`로 과목별 목차를 만든다. 파일을 이동하지 않고도 과목, 학년도, 시험별로 탐색할 수 있다. `npm run check:references -- --social --regression`처럼 영역을 지정하고 `test-results/reference`의 비교 렌더링을 확인한다. 기존 기준은 [회로](../examples/reference/circuit-baselines.json), [과탐](../examples/reference/science-baselines.json), [사탐](../examples/reference/social-baselines.json)에서 찾는다.

빌드 결과는 `dist/`, 비교 이미지와 임시 작업은 `test-results/` 안에 둔다. 소스 저장소에는 재현에 필요한 코드와 원자료, 확인된 예제만 둔다.
