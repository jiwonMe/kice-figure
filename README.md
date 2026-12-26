# kice-figure

수능 수학·탐구 도판을 JSON으로 기술하고 SVG로 출력하는 TypeScript 라이브러리다. 명세에 원자료, 계산 방법, 척도, 축, 범례, 표식을 기록한다. 컴파일러가 표준 Vega 6 JSON을 만들고 Vega가 좌표 계산과 렌더링을 맡는다.

[중등임용 도판 86개](https://kice-figure.vercel.app/editor?library=중등임용) · 2027학년도 수학·사회·과학 7과목의 벡터 재구성본을 편집한다. [원본과 로컬에서 비교하기](scripts/teacher/README.md)

[과목별 도판 목차](examples/README.md)에서 기출 파일과 원본을 찾을 수 있다. [사회탐구 지도 모음](examples/catalog/social/maps.md)의 **편집**으로 도판을 열거나 **백지**로 원본을 보며 새로 그린다. 소스, 테스트와 새 요소를 추가하는 순서는 [프로젝트 길잡이](docs/project-layout.md)를 참고한다.

## 데스크톱 앱과 로컬 MCP 서버

[macOS·Windows 앱 및 MCP 서버 다운로드](https://www.kiceditor.com/#download) · [GitHub 릴리스](https://github.com/jiwonMe/figure-studio-releases/releases)

Windows x64용 Figure Studio는 [Microsoft Store](https://apps.microsoft.com/detail/9p74d0qjkvvm?hl=ko-KR&gl=KR)에서 설치할 수 있다. Windows ARM64와 macOS Intel·Apple Silicon도 지원한다. 앱에서 **연결 → 로컬 MCP 서버**를 열면 JSON과 Codex용 TOML 설정을 복사하고 연결을 테스트할 수 있다. 앱을 닫아도 MCP 클라이언트가 내장 서버를 실행한다.

MCP에서 `search_elements`로 앱의 전용 요소를 찾고 `get_element`로 구조를 확인한 뒤 `create_figure`로 조립한다. 앱 내장 서버는 편집할 수 있는 도판을 새 탭에서 열고 PNG 미리보기를 반환한다. `inspect_figure`와 `edit_figure`로 특정 레이어만 수정할 수 있다. **현재 탭 편집 허용**을 누르면 `get_canvas`와 `edit_canvas`로 현재 도판을 직접 편집하고 실행 취소할 수 있다.

**연결 → ChatGPT 연결**에서 기본 브라우저로 로그인한다. 앱이 연결 프로그램을 내장하고 있어 별도 설치나 터미널 실행이 필요 없다. 창을 옮기려면 문서 탭 옆의 빈 곳을 드래그한다.

`npm ci` 후 `npm run desktop:setup`, `npm run desktop:build`, `npm run desktop:start` 순으로 실행한다. 독립 서버는 `npm run mcp:build` 후 `node dist/mcp/server.mjs`로 시작한다. [앱 설치·빌드와 서명](docs/desktop.md) · [MCP 도구와 파일 공유](desktop/MCP.md)

## 웹 에디터 (Figure Studio)

체크아웃에서 `npm ci` 후 `npm run dev`로 실행한다. React + TypeScript, shadcn/ui, DialKit을 사용한다. `npm run editor:check`는 에디터 타입 검사, `npm run editor:build`는 원본 기출 이미지까지 포함한 정적 빌드(`dist/editor`), `npm run editor:preview`는 빌드 결과 확인용이다.

첫 화면(`/`)에서 도판을 끌어 옮기거나 하단 도구로 그려 볼 수 있다. 이 화면의 변경은 저장되지 않는다. 선택 도구로 도판을 누르면 해당 예제가 편집기에서 열린다. **편집기 열기**(`/editor`)로 이전 작업을 이어 가거나 **새 도판 만들기**(`/editor?new`), **기출 둘러보기**(`/editor?library`)로 시작한다.

과목별 커서가 도판의 조절점을 움직이는 애니메이션은 캔버스 오른쪽 위 버튼이나 모바일 메뉴에서 멈추고 다시 재생할 수 있다. 기기에서 동작 줄이기를 설정하면 정지된 상태로 시작한다. 도판을 직접 옮기거나 그리기 도구를 쓰는 동안에는 자동으로 멈춘다.

첫 화면의 **기능 소개**에서는 그래프, 입체도형, 실험 장치, 세계지도의 조절점을 마우스나 터치로 끌어 볼 수 있다. 조절점에 키보드 포커스를 두고 방향키나 Home, End로 조절할 수도 있다. **기출 라이브러리**에서 과목명이나 문항 번호를 검색하면 편집기로 이동해 해당 검색 결과를 보여 준다. 도판을 열면 주소에서 검색어가 사라진다.

기존 `/?editor`, `/?figure=…`, `/?recreate=…`, `/?math=…` 링크도 계속 사용할 수 있다. 도판을 연 뒤에는 주소가 `/editor`로 바뀌어 새로고침해도 같은 예제가 중복으로 열리지 않는다.

링크 공유용 [OG 이미지](editor/public/og-image.png)는 첫 화면의 제목과 도판 예제 캔버스로 구성된다. 디자인을 바꾼 뒤에는 `npm run editor:build` 후 `node scripts/render-og-image.mjs`로 1200×630 PNG를 갱신한다.

`npm run editor:perf -- --check`로 레이어 이동·크기 조절, 속성 입력, 이미지, 작도, 지도 편집 중의 화면 갱신 속도를 검사한다. [편집 성능과 화질 확인](docs/editor-performance.md)에 프레임별 검사와 이미지 원본 보존 테스트를 정리했다.

- 새 문서는 빈 아트보드에서 시작한다. 아트보드의 빠른 추가, 하단 **+ 추가**, 레이어 옆 **+** 또는 단축키 **I**로 지도, 그래프, 표, 도형, 텍스트, 이미지 등을 삽입한다. 추가한 오브젝트는 현재 아트보드에서 독립적으로 편집되고 실행 취소할 수 있다.
- **통합과학**에서 [통합과학 1·2 실험 18개](examples/illustrations/integrated/README.md)를 열고 장치를 끌거나 그래프에서 측정 지점을 고른다. **도판에 넣기**로 장치·그래프·측정표를 함께 넣은 뒤 실험 조건을 다시 바꿀 수 있다. 넣기 전에 닫은 실험은 같은 파일 탭에서 [**I → 실험 이어서 하기**](docs/inspector.md)로 다시 연다. **그룹 해제**로 개별 요소를 편집하거나 **I → 실험 부품**에서 [부품 25개](examples/illustrations/integrated/parts.svg)를 따로 꺼낸다.
- **노면 응답 실험실**에서 한 바퀴가 받치는 차체 질량, 스프링 강성, 감쇠비와 주행 조건을 바꾸며 차체의 응답을 비교한다. 차체와 바퀴, 용수철, 그래프 두 개와 결과표를 [한 그룹으로 넣을 수 있다](examples/illustrations/suspension/README.md).
- 선택한 레이어를 가까이 보려면 상단 배율 옆 **선택 영역 확대** 또는 **Shift + 2**를 누른다. **Z**를 누른 채 클릭하면 포인터를 중심으로 확대되고 **Alt**를 더하면 축소된다. **Z**를 누르고 드래그하면 그린 영역에 맞춰 확대된다. 터치 화면에서는 선택·이동 도구로 두 손가락을 벌리거나 모은다. **Shift + Z** 또는 배율 옆 화살표는 이전 보기로 돌아가고 **Shift + 1**은 도판 전체를 보여 준다.
- 상단 **빠른 검색** 또는 **/** 로 작업, 에셋, 기출, 레이어, 열린 탭을 찾는다. `ㅅㅍㅎ`처럼 초성을 입력하거나 `27 수능 한지 11번`처럼 줄여서 검색할 수 있다. **↑ ↓**로 이동하고 **Enter**로 실행한다. **Alt 1~6**으로 검색 범위를 바꾼다. 기출을 고르면 미리보기가 열린다. 이 브라우저에는 최근 실행한 기본 작업과 에셋 종류를 6개까지 기억한다.
- 레이어를 선택하고 우클릭 메뉴의 **비교·선택지 배치**를 누르거나 **/** 로 `5지선다`를 찾는다. 크기 조절이 가능한 한 레이어를 최대 12칸으로 복제하거나 같은 그룹의 여러 레이어를 나란히 배치한다. 미리보기에서 두 칸을 눌러 순서를 바꾸고, 번호와 여백을 조절한 뒤 **배치하기**를 누른다. 한 칸씩 따로 편집할 수 있고 **⌘/Ctrl + Z**로 배치 전체를 되돌린다.
- **기출 라이브러리**에서 분류, 세부 유형, 과목, 연도, 시험, 형식으로 찾는다. 여러 분류에 속한 도판은 ID로 중복을 제거한다. JSON 도판은 원래 표식과 데이터를 편집한다. JSON이 없는 도판은 PNG를 단일 이미지 표식으로 넣고 위에 새 표식을 추가한다.
- **I**에서 **열량계**, **물 분자**, **물 분자 배열 비교**를 찾는다. 열량계 위쪽 손잡이로 기구 위치, 끝점으로 잠기는 깊이, 옆 눈금으로 액주 높이를 조절한다. 입자 모형에서 원자 두 개를 Shift로 고르고 **⌘/Ctrl + Enter**를 누르면 점선으로 연결된다. **⌘/Ctrl + G**로 묶고 원형 손잡이를 끌어 회전하거나 십자 손잡이로 원자 하나를 옮긴다.
- 라이브러리에서 `27 수능 한지 11번`, `25 6모 물1`, `ㅎㄱㅈㄹ`처럼 연도·시험·과목 약칭과 초성을 섞어 검색한다. **편집 가능**을 켜면 요소별로 수정할 수 있는 도판만 남는다. 카드의 별을 누르면 **즐겨찾기**에 모인다. **최근 사용**에는 이 브라우저에서 라이브러리로 연 기출과 참조한 기출의 ID를 최대 48개까지 보관한다.
- 검색창에서 ↓로 첫 결과를 고르거나 Enter로 미리 본다. 카드에서는 방향키로 이동하고 Space로 크게 본다. **비교**를 눌러 경계선을 끌면 왼쪽에 원본, 오른쪽에 편집본이 보인다. ←·→로 다른 기출을 확인하고 Esc로 돌아온다. `/`를 누르면 검색창으로 이동한다.
- 기출을 우클릭하거나 **…**를 눌러 그 자리에서 원본 참조나 백지 작업으로 전환할 수 있다. 링크 복사에는 공개된 기출 번호와 열기 방식만 들어간다. 작업 중인 편집 내용은 JSON으로 내보내 공유한다.
- 도판을 선택하고 파란 테두리의 흰 모서리를 끌어 크기를 바꾼다. Alt는 중심을 고정한다. 크기 배지 **가로 × 세로**를 누르면 위치, 너비, 높이, 기준점 아홉 곳과 배율을 직접 정할 수 있다. **S**로 레이어 전체 크기 조절에 집중하고 Esc로 돌아온다.
- 원형 손잡이는 점과 회전, 짧은 막대는 길이, 분홍색은 간격을 다룬다. 마우스를 잠시 올려 현재 값과 보조키를 확인한다. 지도는 모서리를 끌면 범례·기호를 함께 확대하고 Shift를 누르면 도곽만 조절한다.
- 도판을 선택하면 **바로 조절**에서 자주 쓰는 속성이 나타난다. 좌우로 끌면 단계별로 바뀌고, 클릭하면 수치나 계산식을 입력할 수 있다. Alt를 누르면 더 작게, Shift를 누르면 더 크게 움직인다. 우측의 숫자 속성 이름을 우클릭하거나 바로 조절의 **…** 메뉴에서 핀을 눌러 도판 옆에 고정한다. 막대 왼쪽의 점 여섯 개를 끌어 자리를 바꾸거나 두 번 클릭해 선택 영역을 다시 따라가게 한다.
- **선(L)** 또는 **펜(P)** 으로 점을 찍거나 끝점을 옮길 때, 붉은 윤곽은 선과 가장자리, **×**는 교점을 가리킨다. **Ctrl/⌘**를 누르는 동안 맞춤이 풀린다. 자석 버튼으로 설정을 바꾼다. [두 원과 공통현](https://kice-figure.vercel.app/?math=mathCrossing)에서 P와 Q를 끌어 [교점 맞추기](docs/math.md#선윤곽교점에-점-맞추기)를 시험할 수 있다.
- **길이 호(Shift+D)** 로 변의 한쪽 끝에서 다른 쪽 끝까지 끈다. 점선 호가 도형 바깥쪽에 생기고 길이를 바로 입력할 수 있다. 그리면서 **Alt**를 누르면 반대쪽에 놓인다. 가운데 손잡이로 높이를 바꾸고 **Shift**를 누른 채 끌면 자동 높이로 돌아간다. 변이 짧으면 글자는 호 바깥에 놓인다.
- **수학 작도**에서 [점과 선을 작도하고 관계를 유지한 채 움직인다](docs/math.md). 중점은 우클릭해 어느 끝점을 움직일지 고른다. **I → 정사각형 단면**에서 밑면 함수로 입체도형을 만든다.
- **I → 확률과 통계**에서 행·열 카드, 타일, 공 주머니, 동전, 주사위, 원탁을 넣는다. **+**를 끌어 줄 수를 바꾸고 분홍색 손잡이로 간격을 조절한다. 빈칸도 더블클릭해 입력하고 Tab으로 이동한다. 두 항목을 Shift나 Ctrl/⌘로 선택해 자리를 교환하거나 여러 개를 이동하고 채색한다. [2028 예시 12번](examples/reference/2028-SAMPLE-math_sample-Q12-F01.figure.json) · [21번](examples/reference/2028-SAMPLE-math_sample-Q21-F01.figure.json) · [29번](examples/reference/2028-SAMPLE-math_sample-Q29-F01.figure.json)
- **I → 빈 등치선 지도**에서 [관측표를 붙여 넣거나 직접 선을 그린다](docs/isolines.md). [실제 지형](docs/isolines.md#실제-지형에서-시작하기)에서 아부오름, 성인봉, 해안분지 등 일곱 지역의 표고와 축척을 불러온다. 등고선과 등온선의 수치·지점·접선, 함몰지 빗금, 방위표, 축척을 캔버스에서 바꿀 수 있다.
- **I → 빈 이동 경로**로 [경유지와 구간 거리](docs/route-strip.md)를 넣는다. 여러 경로를 복제해 나란히 비교하고 지점표에 거리와 위치를 붙여넣는다.
- **I → 산을 넘는 바람**에서 [지형 단면과 고도선](docs/terrain-profile.md)을 만들고 지점마다 기온과 높이를 표시한다.
- **I → 관측소 배치**에서 [진앙과 진원 단면](docs/seismic.md)을 그린다. 두세 곳을 선택해 공통현을 그리고, 진앙을 끌어 거리 원을 함께 바꾼다.
- **I → 퇴적 구조 블록**으로 [지구과학 평면·입체 단면](docs/earth.md)을 그린다. 층을 우클릭해 둘로 나누고, 사층리의 기울기나 건열의 깊이를 직접 조절한다.
- **I → 구성비 막대**에서 이웃한 경계를 Shift로 선택해 함께 끌거나, [구성비 숫자](docs/charts.md#100-누적-막대와-짧은-구간의-이름)를 더블클릭해서 수정한다.
- **Shift+F**로 판단 마름모를 그린 뒤 우클릭해 [예·아니요 분기와 결론](docs/diagrams.md)을 잇는다. **I → 판단 범례**로 같은 기호를 넣을 수 있다.
- **I → 인물 삽화**에서 [기출 인물 원화와 교실 장면](docs/illustrations.md#기출-인물과-교실-장면)을 찾는다. 손끝을 끌어 가리키는 곳을 바꾸고, [회전판 수업](https://kice-figure.vercel.app/?figure=2023-SEP-kyungje-Q10-F01)의 문구와 표를 두 번 눌러 고친다.
- [삽화·주석](docs/illustrations.md)에서 평가원식 흑백 그림을 만들고 지시선·치수선·글자를 따로 편집한다. 예제로 바로 시작하거나 서버 모델 목록에서 Nano Banana, GPT Image를 골라 그림을 생성·수정한다.
- **데이터** 탭의 시트에서 원자료·표·지도 데이터를 편집한다. Enter/Tab으로 확정하고 이동하며, Esc로 취소한다. Shift+방향키 또는 드래그로 범위를 선택하고 Excel·Google Sheets와 복사/붙여넣기할 수 있다. 병합 셀과 서식은 보존하며 변환으로 생성한 결과는 원자료를 수정한다.
- 표와 지도를 함께 선택하고 우클릭해 **자료지로 감싸기**를 누르면 그룹 안에 배경이 생긴다. [자료지 편집](docs/maps.md#표와-지도를-한-장의-시험-자료로-묶기)에서 클립, 고리, 접힌 종이, 게시판, 보기 제목을 조절한다.
- **Q**로 자료표의 행·열 수를 고른다. 두 기준을 함께 적을 때는 **첫 칸 대각선 머리글**을 켜거나 에셋에서 **교차표**를 찾는다. 기존 셀을 우클릭해 **대각선 머리글**을 적용해도 된다. 넓은 칸에는 **꺾은 머리글**을 골라 원형 손잡이로 양쪽 꺾임을 맞춘다. Shift는 5%씩 이동하고 Alt는 자동 간격을 복원한다. 위아래 칸을 각각 더블클릭하고 Tab으로 이동한다. 데이터 시트에는 `교육 기관 \ 지역`처럼 입력한다. [예제](examples/reference/2024-CSAT-hangukji-Q17-F01.figure.json)
- 표 안에서 **F5**를 한 번 누르면 셀 블록, 두 번 누르면 방향키로 범위 확장, 세 번 누르면 표 전체가 선택된다. **M**으로 합치고 **S**로 나눈다. 캔버스와 속성 패널의 셀 선택은 함께 바뀐다. [표 편집과 한글식 단축키](docs/charts.md#표-편집과-한글식-단축키)
- **셀을 더블클릭**하고 일부 글자를 선택해 답란이나 밑줄을 넣는다. 여러 셀은 Shift 또는 Ctrl/⌘로 선택한 뒤 우클릭한다. 답란 옆 손잡이로 너비를 조절할 수 있다. [북한의 자연환경 탐구 자료지 만들기](docs/charts.md#자료표-안에-답란과-밑줄-넣기)
- 원본 도구 막대에서 **그래프 따기**를 눌러 곡선의 양 끝을 찍는다. **축 맞춤**과 경유점으로 보정해서 편집 가능한 그래프로 옮긴다. [기출에서 따라 하기](docs/charts.md#원본-이미지에서-곡선-따기)
- **I → 거품 그래프**에서 원 중심을 찍고 바깥으로 끌어 크기를 정한다. [그래프 편집 안내](docs/charts.md)에 표를 붙여넣는 순서와 기출 예제가 있다.
- **I**에서 **기후 그래프**, **인구와 성비**, **누적 막대와 점**, **복합 그래프**를 찾는다. 상단에서 계열을 고르고 **값 찍기**로 높이를 정한다. Shift로 눈금에 맞추고 Ctrl/⌘로 정밀 조절한다. Alt로 누르면 결측으로 바뀐다. 우클릭으로 마친다.
- **표 붙여넣기**는 첫 열을 월·지역 등 범주로 읽는다. 계열 이름이 첫 행에 있으면 열을 재배치해도 같은 이름의 축과 스타일을 따라간다. 눈금을 더블클릭하면 인쇄 문구만 수정되고 막대·점의 숫자를 더블클릭하면 관측값이 바뀐다. 누적 막대 경계를 끌면 맞닿은 두 항목의 합을 유지한다.
- **벤 다이어그램**에서 빗금이나 기호를 고르고 원하는 영역을 클릭한다. Shift로 반대 방향, Ctrl/⌘로 기호, Alt로 빗금 지우기, 우클릭으로 종료한다. **전체집합**을 누르면 두 원 바깥에도 기호를 넣을 수 있다. [교집합과 바깥 영역](examples/reference/2024-JUN-hangukji-Q17-F01.figure.json) · [네 집합](examples/reference/2025-CSAT-hangukji-Q20-F01.figure.json)
- 왼쪽 레이어나 도판의 요소를 선택한 뒤 오른쪽 [속성창과 데이터 탭](docs/inspector.md)에서 편집한다. **Ctrl/⌘ + Shift + F**로 속성이나 실험 조건을 찾는다. 통합과학 실험실에서는 **Ctrl/⌘ + F**로 실험 이름과 변수를 검색한다. 직접 연결된 막대·좌표 값, 표의 행·열, 집합의 중심·반경 등은 파란 핸들로 변경한다. 계산식과 변환 결과는 원자료 또는 JSON 편집기에서 수정한다.
- 선택(V), 이동(H), 사각형(R), 원(O), 선(L), 도선(W), 텍스트(T). 휠로 확대·축소, 방향키로 위치 이동, Ctrl/Cmd+Z로 실행 취소, Shift를 함께 누르면 다시 실행한다.
- **자동 저장**을 통해 도판과 숨긴 레이어 정보가 이 브라우저의 IndexedDB에 보관된다. 새로고침하면 탭 순서와 선택, 확대 위치, 그리드와 안내선, [미완성 실험의 조건과 측정값](docs/inspector.md)을 복원한다. 저장 시각과 **시작할 때 이전 탭 복원** 설정은 오른쪽 위 자동 저장 메뉴에서 확인한다. 한 번만 백지에서 시작하려면 [새 작업](https://kice-figure.vercel.app/?new)을 연다. 다른 창과 편집이 겹치면 사본으로 저장한다.
- **최근 문서**에서 저장된 도판을 다시 열고 이름, 저장 상태와 미리보기를 확인한다. 직접 올린 참조 이미지는 **원본도 저장**을 켜야 복원된다. 실행 취소 기록과 미적용 AI 변경안은 새로고침하면 사라진다. 사이트 데이터를 지우거나 다른 브라우저·기기로 이동할 때는 **내보내기 → Figure JSON**으로 먼저 보관한다. JSON은 숨긴 레이어도 보존하고 SVG는 보이는 드로잉만 포함한다. 선택 도구와 참조용 원본은 내보내지 않는다.

- 운영 사이트의 **Figure Studio 메뉴 → 사용 통계 설정**에서 이 브라우저의 사용 통계 전송을 끌 수 있다. 도판 내용·이미지·AI 요청문·인증 정보를 통계에 넣지 않는다. [집계 항목과 해석](docs/analytics.md)을 참고한다.

### 작업 탭과 도판 AI

- 상단 **+**로 백지 탭을 열고 JSON 여러 개를 끌어놓으면 파일마다 별도 탭이 생긴다. 탭은 드래그로 순서를 바꾸고 두 번 클릭해 이름을 고친다. 우클릭 메뉴에서 복제하거나 다른 탭을 닫는다. 편집 내역, 확대 위치, AI 요청은 탭마다 독립적이다.
- Ctrl+Alt+T로 새 탭을 만들고 Ctrl+Alt+O로 파일을 연다. Alt+1~9나 Ctrl+Alt+←/→로 전환한다. Ctrl+Alt+W로 닫고 Ctrl+Alt+Shift+T로 다시 연다. Ctrl+Alt+S는 열린 탭 구성을 따로 저장한다. Mac에서는 Ctrl과 Alt 대신 ⌘와 ⌥를 사용한다.
- **Ctrl/⌘ K**로 [도판 AI](docs/assistant.md)를 연다. 설명, 현재 선택, 첨부 사진을 바탕으로 기출을 찾아 편집 가능한 도판을 제안한다. 검색어와 참고 기출을 바꾸고 시안과 원본을 비교한 뒤 적용한다. ChatGPT 계정과 OpenAI 호환 API 연결 방법, 사진 전송 시점과 사용량은 [연결 및 사용 안내](docs/assistant.md)를 확인한다.

### 회로 기출 JSON

1. **오브젝트 추가 → 회로도**를 선택하면 빈 회로에서 도선 그리기가 시작된다. 기존 회로를 선택하고 **W**를 누르면 이어 그린다. 드래그로 한 구간을 그리거나, 꼭짓점마다 클릭해 여러 구간을 잇는다. Shift를 누르면 수평·수직으로 맞춘다. Enter로 연속 그리기를 끝내고 **완료**로 선택 도구로 돌아간다.
2. 기존 도선의 중간에서 시작하거나 끝내면 그 자리에 접속점이 생긴다. 선을 가로질러 그리기만 하면 접속되지 않는다.
3. 도선을 **우클릭**하면 그 자리에 들어가는 소자들이 기호와 함께 나온다. 마우스를 올리거나 방향키로 이동하면 실제 도판에 미리 표시된다. 클릭 또는 Enter로 삽입하고 Esc로 취소한다.
4. 도선에 삽입한 소자는 드래그로 같은 구간에서 움직이거나 속성 패널에서 위치·크기·라벨을 바꾼다. 소자를 선택하고 Delete를 누르면 도선이 이어진다. [2027학년도 수능 물리학Ⅰ 15번](examples/reference/2027-CSAT-physics1-Q15-F01.figure.json)에서 D₂를 지웠다가 같은 자리에 다이오드를 삽입해 볼 수 있다.
5. **선택 도구(V)**로 도선을 클릭하면 꺾임·접속점·소자 단자 사이의 구간이 파란색으로 표시된다. 양 끝의 원을 드래그해 범위를 좁힌 뒤 **구간 삭제** 또는 **Delete / Backspace**를 누른다. 도선을 그리는 중에도 우클릭 메뉴에서 **구간 선택**이나 **구간 삭제**를 쓸 수 있다. Esc로 선택을 취소하고, 삭제 후에는 ⌘Z 또는 Ctrl+Z로 복원한다.
6. 직선 도선을 잡고 **수직한 방향으로 드래그**하면 그 선이 평행 이동한다. 선택하지 않고 잡으면 그 라인에 이어진 도선과 소자가 한꺼번에 움직이고, 만나는 세로·가로 도선은 늘어나 접속이 유지된다. 양 끝의 원으로 범위를 좁힌 뒤 드래그하면 그 구간만 움직이고, 양 끝은 원래 자리에 그대로 이어진 채 짧은 꺾임으로 연결된다. 축전기·전지의 우회 구간처럼 `viaY`/`viaX`로 그린 선은 경유 좌표만 바뀌므로 양쪽 단자는 그대로 남는다. 다른 선에 가까이 가면 그 선의 좌표로 붙고, 같은 자리에 놓이면 접속점과 도선이 하나로 병합된다. 소자 본체가 겹치게 되는 경우에는 두 선을 합치지 않고 그대로 둔다. 이동은 ⌘Z로 되돌린다.

아래 `circuit` 표식은 세로 도선 하나에 저항과 다이오드를 배치한다. 두 소자 모두 `wire`로 도선 ID를 참조한다. 도선만 그린 상태에서는 `components`가 빈 배열이다.

```json
{
  "type": "circuit",
  "nodes": [{"id": "a", "x": 70, "y": 20}, {"id": "b", "x": 70, "y": 220}],
  "wires": [{"id": "w1", "from": "a", "to": "b"}],
  "components": [
    {"id": "R1", "kind": "resistor", "wire": "w1", "placement": {"at": 0.2}},
    {"id": "D1", "kind": "pnJunction", "wire": "w1", "placement": {"at": 0.67},
     "regions": ["", ""], "label": {"text": "D_1", "dx": 36, "dy": 0}}
  ]
}
```

같은 도선에 있는 소자는 위치 순서대로 그린다. 소자 본체가 구간을 벗어나거나 다른 본체와 겹치면 오류가 난다. `wire`를 쓰는 소자의 단자와 경로는 도선에서 가져온다. 기존처럼 소자에 직접 `from`, `to`, `route`를 쓰는 방식도 지원한다. 기존 소자의 연결선에 새 소자를 추가하면 두 소자가 하나의 도선을 참조하게 된다.

**기출 라이브러리 → 전체 형식 → 회로도**에서 회로 기출을 연다. [2027학년도 수능 물리학Ⅱ 10번 (가)](examples/reference/2027-CSAT-physics2-Q10-F01.figure.json)와 [(나)](examples/reference/2027-CSAT-physics2-Q10-F02.figure.json)를 비교하면 축전기 연결이 어떻게 달라지는지 볼 수 있다. 도판에서 접속점을 드래그하면 연결된 도선과 소자가 함께 움직인다. 오른쪽 속성에서 소자별 설정을 바꾸고 **데이터** 탭에서 소자, 단자, 접속점, 도선을 표로 편집한다.

- `circuit` 표식의 `nodes`에 회로 좌측 상단 기준 좌표를 넣는다. 접속점, 도선, 소자 ID는 회로 안에서 고유해야 한다. `wires`의 `from`과 `to`는 접속점 ID를 참조한다. 교차 지점에서 연결하려면 양쪽 도선을 같은 접속점에서 나눈다.
- `route`는 직선 도선을 꺾는 방법을 지정한다. 예를 들어 `{"viaY": 118}`은 양쪽 단자에서 y=118까지 수직으로 그린 뒤 수평으로 잇는다. `via`에 나열한 접속점은 경유 위치만 정한다. `placement.segment`는 소자를 놓을 선분 번호(0부터), `placement.at`은 해당 선분에서의 위치(0~1)다.
- `components`의 `kind`로 소자 종류를 고른다. 예를 들어 전지는 `positive`로 양극을 정하고 선택 스위치는 `ports`에 단자를 지정한 뒤 `selected`로 접점을 고른다. `null`이면 중립이다. 소자에 붙는 `label`과 `labels`는 소자 중심 기준 오프셋을, 별도 설명과 지시선은 `annotations`에 회로 기준 좌표를 쓴다.

`npm run check:references -- --circuits`로 `reference/10_회로`의 PNG와 인쇄용 SVG를 같은 크기로 대조한다. [비교 갤러리](test-results/reference/circuits.html)에는 원본, 렌더링, 차이 이미지가 잉크 영역 IoU가 낮은 순서로 나온다. IoU는 밝기 192 미만인 픽셀의 교집합 면적을 합집합 면적으로 나눈 값이다. 1px 허용 정밀도와 재현율은 별도로 계산한다. 글꼴에 따라 결과가 달라질 수 있다.

`npm run check:references -- --circuits --regression`은 [도판별 하한](examples/reference/circuit-baselines.json)을 추가로 검사한다. 초기 하한은 각 도판에서 측정한 IoU를 소수 둘째 자리까지 내림한 값에서 0.01을 뺀 값이다.

### 지도 기출 JSON

빈 아트보드에서 [지명 검색, 기호·축척과 삽도 편집, 표 가져오기, 지명 대조와 학생용 확인](docs/maps.md)을 연습할 수 있다.

기출 라이브러리의 **전체 형식 → 좌표 지도**는 경위도 또는 행정구역 코드가 있는 도판만 보여 준다. 지도 원본을 따라 그린 path, 이미지, 픽셀 좌표열은 지도 기출 JSON으로 사용하지 않는다. 원자료를 확인하지 못한 기출은 원본 이미지로 남겨 둔다.

### 세계지도

[미국 주별 지도 만들기](docs/maps.md#미국-주별-지도-만들기)에서는 백지에서 국가를 우클릭해 주·도 단위로 확대하고, 엑셀 값과 기호를 붙여 넣고, 떨어진 반도 두 곳을 지시선으로 연결한다. [기출로 시작](https://kice-figure.vercel.app/?figure=2027-JUN-segyeji-Q05-F02) · [원본 옆 백지](https://kice-figure.vercel.app/?recreate=2027-JUN-segyeji-Q05-F02)

**오브젝트 추가 → 세계지도** 또는 **기출 라이브러리 → 지도·공간 분포와 장 → 위치점도 → JSON**에서 시작한다. [점선 영역과 지시선](examples/reference/2023-JUN-segyeji-Q15-F01.figure.json), [원 기호](examples/reference/2026-CSAT-segyeji-Q11-F01.figure.json), [저위도 확대](examples/reference/2026-SEP-segyeji-Q14-F01.figure.json), [세계 전도](examples/reference/2027-JUN-segyeji-Q09-F01.figure.json)의 경위도는 원본에서 추정한 값이다.

- `worldMap`은 Natural Earth 1:1,000만 경계(world-atlas 2.0.2)를 D3로 투영한 뒤 일반 Vega 경로와 텍스트로 컴파일한다. 원격 지도 타일은 필요 없다. 현대 국가 경계의 개략도이므로 역사 영토에는 별도 경계 데이터가 필요하다.
- 도곽은 `x, y, width, height`로 정한다. [지도 편집](docs/maps.md)에서 밀러 원통(`miller`), 정거 원통(`equirectangular`), 정각 원뿔(`conic`, 표준 위선 `parallel`), 메르카토르(`mercator`), 이퀄 어스(`equalEarth`), 방위 정거(`azimuthal`), 정사(`orthographic`)를 선택한다.
- `centralMeridian`은 중심 경도, `scale`은 투영 좌표 1°당 px, `equator`는 투영 원점의 Y, `offsetX`는 도곽 중앙 기준 원점의 X 보정, `stretchY`는 세로 배율이다. 방위 정거와 정사 지도는 `centerLatitude`로 중심 위도, `clipAngle`로 중심점에서 표시할 각거리를 정한다.
- `grid`의 `latitude`, `longitude`는 위경선 간격(°), `labels`는 각도 표시 여부다. `rivers`와 `lakes`의 `rank`는 Natural Earth의 표시 등급 상한(0~10)이다. `frame: false`로 도곽선을 가린다. **도시** 탭은 한글과 영문 도시명으로 좌표를 찾는다.
- `rivers.names`, `lakes.names`에 [자료](src/maps/data)의 수계 이름을 지정하면 등급 대신 해당 구간을 표시한다. 편집기에서 **직접 선택**으로 찾을 수 있다. `detail`은 투영한 선을 단순화할 허용 오차(px), `islandMinArea`는 생략할 섬의 면적 기준(px²)이다.
- `pins[].symbol`은 `dot`, `ring`, `square`, `triangle`, `diamond`, `star`, `none` 중에서 고른다. 영역의 `area.edge`는 `dashed`, `solid`, `soft`, `none` 중 하나다. 기호별로 `fontSize`, `labelFill`, `haloWidth`, `leaderWidth`, `labelAngle`을 설정한다.
- `routes`의 `from`/`to`는 0부터 시작하는 `pins` 인덱스다. 경위도로 대권 경로를 계산하고 도곽과 중심 경도 반대편에서 자른다.
- `pins`의 중심 핸들은 경위도(lon, lat), 라벨 핸들은 인쇄 좌표 오프셋(dx, dy)을 바꾼다. 지시선(leader), 점선 타원(area: rx, ry, angle), 국가별 음영(countries: ISO 3166-1 숫자 3자리 id와 fill)을 설정할 수 있다.

### 한국 행정구역과 단계구분도

**한국 지도**에서 시도(17개), 시군(161개), 시군구(252개, 일반구 포함)를 고른다. 권역, 여러 시도 또는 직접 선택한 지역을 확대할 수 있다. 지도 편집에서 단위를 바꾸면 같은 지역에 해당하는 데이터를 이어받고, 자동으로 합칠 수 없는 값은 적용 전에 알린다. [강원 시군 비교](examples/reference/2023-SEP-hangukji-Q20-F01.figure.json)와 [아프리카 국가 식별](examples/reference/2024-CSAT-segyeji-Q16-F01.figure.json)은 기출 라이브러리에서, [시도별 단계구분도](examples/korea-choropleth.figure.json)는 JSON 열기에서 확인할 수 있다. 마지막 예시의 값은 가상 자료다.

- 한국은 `koreaMap.regions`의 2자리 시도 또는 5자리 시군구 코드, 세계는 `worldMap.countries`의 3자리 국가 코드로 지정한다. `label`은 임의의 식별 문자, `dx`·`dy`는 라벨 위치 보정(px)이다.
- **단계구분도 설정** 후 지역별 자료 값과 구간 경계를 입력한다. `classes.breaks`가 [10,20]이면 `classes.colors`는 10 미만, 10 이상 20 미만, 20 이상 순이다. 미지정 지역은 육지색, 명시한 `fill`은 수치보다 우선한다. `classes.legend`의 x, y는 지도 왼쪽 위 기준이며 범례 핸들로 움직인다.
- 2025-01-01 기준 통계청 SGIS / [admdongkor](https://github.com/vuski/admdongkor) 경계를 시군구별 공유 경로로 보존한다. 도판에 투영한 뒤 세계지도 0.08px, 한국지도 0.05px 허용 오차로 경로를 줄인다. 기출 시점과 경계·명칭, 섬의 위치와 표시는 다를 수 있다. 재배포 시 [출처 표기](THIRD_PARTY_NOTICES.md)를 유지한다.

## 실행

```sh
npm ci
npm run typecheck
npm run build
npm run validate -- examples/*.figure.json examples/reference/*.figure.json
npm run render -- examples/mixed-farms.figure.json examples/mixed-farms.svg
npm run compile -- examples/mixed-farms.figure.json /tmp/mixed-farms.vg.json
npm test
```

빌드는 ESM JavaScript와 타입 선언 파일을 `dist/`에 생성한다. 저장소의 CLI 명령과 테스트는 실행 전에 소스를 빌드한다.

출력 경로를 생략하고 `npm run --silent render -- <입력 파일>`을 실행하면 SVG가 표준 출력으로 나온다. 컴파일한 JSON은 Vega 6를 지원하는 도구에서 열 수 있다.

라벨을 글자로 편집하려면 기본 SVG를 사용한다. 다른 컴퓨터에서 열거나 인쇄할 파일은 `--portable`로 내보내면 한글·숫자·기호가 벡터 윤곽으로 저장된다. 받는 쪽은 글꼴을 설치할 필요가 없다. [세계지리 5번 배포용 SVG](examples/portable/2027-JUN-segyeji-Q05-F01.svg) · [편집용 JSON](examples/reference/2027-JUN-segyeji-Q05-F01.figure.json)

```sh
npm run render -- --portable examples/reference/2027-JUN-segyeji-Q05-F01.figure.json /tmp/세계지리-5번.svg
```

배포용 SVG를 생성하는 컴퓨터에서는 Fontconfig를 사용한다. 렌더러는 명세의 글꼴 목록에서 각 라벨의 문자를 지원하는 글꼴을 찾는다. `--fonts <글꼴 파일 또는 디렉터리>`를 여러 번 지정할 수 있다. 자동 배치되는 축과 범례까지 같은 폭으로 조판하려면 출력에 쓸 글꼴을 생성 환경에도 설치한다.

## 작성용 JSON 스키마

저장소의 [Figure v1 JSON Schema](schema/figure-v1.schema.json)는 Vega 6 문법과 이 라이브러리의 확장을 함께 담는다. 기출 예제처럼 JSON 첫 줄에 `"$schema": "../../schema/figure-v1.schema.json"`를 지정하면 편집기에서 속성 설명과 자동 완성을 사용할 수 있다. 상대 경로는 작성 파일의 위치를 기준으로 한다. 패키지에서는 `kice-figure/schema/figure-v1.schema.json`으로 제공한다.

`validate`는 작성용 스키마를 검사한 뒤 척도·표식 참조를 해석하고 현재 Vega 런타임에서 결과를 파싱한다. `compile`과 `render`도 같은 작성용 스키마로 입력을 확인한다. 스키마 정의를 고친 뒤 `npm run schema:build`를 실행하면 설치된 Vega 스키마를 포함한 오프라인 검증 파일이 갱신된다.

## 문법

`figureVersion: 1`이 붙은 문서는 Vega 6의 `data`, `signals`, `scales`, `axes`, `legends`, `marks`를 사용한다. 추가 표식 `interval`은 한 범주 안에서 두 값 사이에 놓이는 막대를 기술한다. 데이터 변환이나 레이아웃을 바꾸어 같은 표식을 다른 형태로 쓸 수 있다. [Vega 명세](https://vega.github.io/vega/docs/specification/) · [Vega 누적 변환](https://vega.github.io/vega/docs/transforms/stack/)

```json
{
  "type": "interval",
  "from": {"data": "farmIntervals"},
  "orient": "vertical",
  "band": [
    {"scale": "years", "field": "year"},
    {"scale": "slots", "field": "metric"}
  ],
  "extent": {"scale": "amount", "from": {"field": "lo"}, "to": {"field": "hi"}},
  "encode": {"update": {"fill": {"scale": "ink", "field": "component"}}}
}
```

| 항목 | 의미 |
|---|---|
| `orient` | 기본값은 세로 막대인 `vertical`이다. 가로 막대는 `horizontal`을 사용한다. |
| `band` | 바깥 범주부터 안쪽 범주 순서로 band 척도와 데이터 필드를 지정한다. 각 안쪽 척도의 범위는 상위 band의 폭 안에서 정의한다. 마지막 band의 폭이 막대 두께다. |
| `extent` | 값 척도와 구간의 양 끝을 지정한다. 각 끝에 `{"field":"lo"}` 같은 필드 또는 `{"value":0}` 같은 수치를 쓴다. `from`을 생략하면 0에서 시작한다. 로그 척도에는 시작값을 지정한다. |
| `encode` | Vega의 채움, 테두리, 불투명도 등을 사용한다. 위치와 크기는 `band`와 `extent`가 결정한다. |

누적은 `data[].transform`에서 시작값과 끝값을 만드는 연산이다. 나란한 위치는 `band`가 결정한다. 이 두 결정을 조합하면 한 연도 안에 단독 막대와 누적 막대를 함께 놓을 수 있다. 표준 Vega의 `line`, `symbol`, `rule`, `text`, `group` 등도 같은 문서에 넣을 수 있다. 중첩 그룹 안의 `interval`은 해당 그룹과 상위 그룹의 척도를 참조한다.

### 레이어 혼합 모드

편집기에서 레이어를 하나 이상 선택하고 **레이어 혼합 → 혼합 모드**를 연다.
기본값인 **Normal · 표준**은 원래 색을 유지한다. 흑백 삽화의 먹선을 살리면서 특정 영역에 색을 입히려면 삽화 위에 연한 색 면을 올려 **Multiply · 곱하기**를 선택한다.
안쪽 물체끼리 겹친 색을 한 번만 합성하려면 그룹을 만든 다음 그룹의 혼합 모드를 바꾼다.

작성용 JSON에서는 각 표식 또는 그룹에 아래와 같이 지정한다. 생략하면 기존 Vega 인코딩을 유지한다.

~~~json
{"type":"rect","blendMode":"multiply","encode":{"update":{
  "x":{"value":16},"y":{"value":20},"width":{"value":100},"height":{"value":36},"fill":{"value":"#aecfff"}
}}}
~~~

지원 값은 normal, multiply, screen, overlay, darken, lighten, color-dodge, color-burn, hard-light, soft-light, difference, exclusion, hue, saturation, color, luminosity다.
그룹 합성까지 보존하려면 내보내기 또는 라이브러리의 renderSVG를 사용한다. SVG를 다른 프로그램에서 열 때에는 CSS mix-blend-mode 지원 여부를 확인한다.

### 배치를 공유하는 법

아래 명세에서 막대, 격자, 수치 라벨은 같은 척도를 사용한다. 원자료의 `점수`를 바꾸면 막대 끝과 라벨이 함께 움직인다.

```json
{
  "figureVersion": 1,
  "page": {"width": 240, "height": 160},
  "plot": {"left": 36, "right": 220, "top": 20, "bottom": 132},
  "data": [{"name": "반별점수", "values": [{"반": "갑", "점수": 40}, {"반": "을", "점수": 75}]}],
  "scales": [
    {"name": "학급", "type": "band", "domain": {"data": "반별점수", "field": "반"}, "range": "plotX", "padding": 0.3},
    {"name": "점수", "type": "linear", "domain": [0, 100], "range": "plotY"}
  ],
  "marks": [
    {"type": "plotGuide", "part": "grid", "orient": "left", "scale": "점수", "step": 25, "interior": true},
    {"type": "interval", "name": "막대", "from": {"data": "반별점수"},
     "band": [{"scale": "학급", "field": "반"}], "extent": {"scale": "점수", "to": {"field": "점수"}}},
    {"type": "text", "anchor": {"mark": "막대", "at": "end", "gap": 4},
     "encode": {"update": {"text": {"field": "점수"}, "align": {"value": "center"}}}}
  ]
}
```

| 작성할 내용 | 컴파일러와 렌더러가 결정하는 내용 |
|---|---|
| `plot`과 척도 범위 `"plotX"`·`"plotY"` | 그룹 안에서 영역을 공유한다. `plotFrame`은 그 테두리를 그리고 `{"plot":"right","offset":8}`은 오른쪽 경계 바깥 8px을 가리킨다. 안쪽 band 척도에 `"range":{"band":"학급"}`을 쓰면 상위 범주의 폭을 따른다. |
| `plotAxis`의 변과 화살촉 | `{"type":"plotAxis","orient":"left","arrow":true}`면 왼쪽 축과 위쪽 화살촉을 한 번에 그린다. `extend`로 축을 눈금 범위 바깥까지 연장하면 화살촉도 함께 이동한다. [생명과학Ⅰ 두 패널](examples/reference/2025-SEP-biology1-Q05-F01.figure.json) |
| `intervalGuide`의 대상 막대와 눈금 | `{"type":"intervalGuide","target":"bars","strokeDash":[4.8,2.5],"tick":{"size":8}}`은 각 막대 끝에서 축까지 점선을 긋고 같은 높이에 실선 눈금을 붙인다. 가로 막대와 중첩 막대에도 적용한다. [화학Ⅰ 질량 비교](examples/reference/2026-SEP-chem1-Q18-F02.figure.json) |
| `plotGuide`의 `part`, `scale`, `step` 또는 `values` | 수치 간격은 `step`, 범주 전체는 `"values":"domain"`, 일부 눈금은 `values` 배열로 지정한다. 도메인을 사용하면 데이터의 추가·삭제·정렬을 따라간다. 간격을 지정한 눈금은 `excludeEndpoint`에 `min` 또는 `max`를 주어 한쪽 끝을, `interior: true`로 양쪽 끝을 생략한다. [세계지리 광물별 라벨](examples/reference/2026-CSAT-segyeji-Q09-F01.figure.json) |
| 텍스트·사각형의 `anchor` | 막대의 시작·중앙·끝과 범주 중심을 구한다. 먼저 그린 텍스트를 참조하면 실제 조판 경계에 단위·접두사를 붙이거나, `at:"bounds"`와 `padding`으로 라벨 배경을 맞춘다. [가로 막대와 % 단위](examples/reference/2027-JUN-jungchi-Q05-F01.figure.json) |
| `swatchLegend`의 `fillScale`과 범례 위치 | 색 척도에서 항목과 순서를 얻는다. `field`에 막대와 같은 필드명을 주면 하나의 무늬 조건을 막대와 범례 견본에 함께 쓸 수 있다. 별도 범례 자료가 있으면 `from`과 `field`로 연결한다. [사회·문화 점무늬 범례](examples/reference/2025-JUN-sahoe-Q10-F01.figure.json) |
| `footnotes`의 문장과 첫 기준선 | 각주 순서에서 별표 수를, 줄 수와 `lineHeight`에서 다음 기준선을 구한다. 여러 줄인 각주는 `entries`의 한 항목에 줄 배열로 적는다. `wordGap`을 지정하면 글꼴에서 측정한 어절 폭에 간격을 더한다. [한국지리 각주 두 개](examples/reference/2027-SEP-hangukji-Q07-F01.figure.json) |
| `verticalText`의 제목·단위, `fraction`의 분자·분모 | 제목은 한글 글자와 띄어쓰기에 맞춰 세로로 배치한다. 분수는 두 문자열 중 넓은 쪽을 기준으로 가로선 길이와 양쪽 중심을 정한다. [세로 제목](examples/reference/2023-JUN-earth2-Q09-F01.figure.json) · [분수](examples/reference/2025-SEP-earth1-Q16-F01.figure.json) |
| `hatch`·`stipple`의 대상 표식과 무늬 간격 | 사선과 점을 막대·범례 견본의 경계에서 자른다. `hatch.phase`는 상수나 대상의 데이터 필드를 받아 사선의 시작 위치를 맞춘다. 한국지리 면적도에서는 Vega의 `nest`와 `treemap`이 인구 비율로 타일 경계를 계산하고 순위 조건 하나가 사선 대상을 선택한다. [사선 면적도](examples/reference/2027-SEP-hangukji-Q07-F01.figure.json) · [점무늬 묶음 막대](examples/reference/2025-JUN-sahoe-Q10-F01.figure.json) |
| `axisBreak`의 구간, `arrowhead`의 끝점·방향 | 생략선의 파형과 화살촉의 경로를 생성한다. 방사축의 화살촉은 위쪽을 0°로 한 시계 방향 각도를 숫자·필드·신호로 받는다. [경제 방사축](examples/reference/2025-JUN-kyungje-Q09-F01.figure.json) · [화학Ⅰ 생략선](examples/reference/2025-JUN-chem1-Q10-F01.figure.json) |

축선은 Vega의 `config.axis.domainWidth`와 `domainColor`를 공유한다. 가로·세로 축이나 특정 변만 바꾸려면 `axisX`·`axisY` 또는 `axisLeft` 같은 변별 설정을 쓴다. 격자의 공통 굵기는 `"config":{"style":{"kice:grid":{"strokeWidth":0.8}}}`으로 정한다. `kice:frame`, `kice:ticks`, `kice:swatch`, `kice:legend-label`도 같은 방식으로 바꿀 수 있다. 여러 표식에서 함께 쓸 라벨 글꼴·크기는 Vega의 `config.style`에 이름을 붙이고 각 표식의 `style`에서 참조한다.

### 한 관측값에서 점, 안내선, 라벨 그리기

화학 산점도에서 용액 한 개의 농도를 수정하면 그 점에서 양쪽 축으로 내린 점선과 용액 이름도 함께 움직여야 한다. `plotSeries`에 자료와 두 좌표를 한 번 지정하고 필요한 요소를 고른다. [화학Ⅰ 몰 농도 산점도](examples/reference/2025-SEP-chem1-Q16-F01.figure.json)

```json
{
  "type": "plotSeries",
  "from": {"data": "points"},
  "x": {"scale": "horizontal", "field": "concentrationInA"},
  "y": {"scale": "vertical", "field": "ratioInK"},
  "projections": {"left": true, "bottom": true},
  "points": true,
  "labels": {"text": {"field": "name"}, "encode": {"dx": {"value": 6}}}
}
```

| 문법 | 데이터나 레이아웃을 바꾸면 |
|---|---|
| `plotSeries.line`, `points`, `labels`, `projections` | 같은 자료 행의 좌표가 연결선, 점, 라벨, 축까지의 투영선에 적용된다. `labels.at`에 `"first"` 또는 `"last"`를 주면 자료 순서의 첫 행 또는 마지막 행에만 이름을 붙인다. [수요선·공급선 끝 라벨](examples/reference/2024-JUN-kyungje-Q16-F01.figure.json) |
| `plotGuide.parts` | `"parts": {"grid": true, "ticks": {"size": 4}, "labels": {"gap": 6}}`처럼 한 축의 세 요소를 같은 눈금 목록에서 그린다. `"values": {"data": "points", "field": "molarity"}`는 중복·결측을 제외한 실측값을 사용한다. 일정 간격에는 `step`을 쓴다. [생명과학Ⅰ 축 눈금](examples/reference/2024-CSAT-biology1-Q09-F01.figure.json) · [화학Ⅰ 실측값 눈금](examples/reference/2027-SEP-chem1-Q12-F01.figure.json) |
| `pie.polar.anchors` | Vega `pie` 변환에 원의 중심과 반지름을 지정하면 조각 이등분선 위의 좌표가 생긴다. 예를 들어 `{"at": 0.5, "as": ["labelX", "labelY"]}`는 반지름의 절반 지점이다. 원의 크기나 비율이 바뀌어도 라벨과 지시선의 시작점이 조각을 따른다. [세대별 원그래프](examples/reference/2024-JUN-sahoe-Q11-F01.figure.json) |
| `fraction.align` | `"align": "center"`이면 측정한 분수 가로선의 중심을 지정 좌표에 맞춘다. 분모가 5에서 11로 바뀌어도 원 조각 안에서 중심을 유지한다. [구성비를 분수로 쓴 화학Ⅰ 원그래프](examples/reference/2024-JUN-chem1-Q18-F01.figure.json) |
| `verticalText.parentheses` | `"text": "상댓값", "parentheses": true`로 쓰면 글자 수와 줄 간격에 따라 세로 괄호가 열리고 닫힌다. [심장 박동 수 막대](examples/reference/2026-CSAT-biology1-Q03-F01.figure.json) |

시리즈와 복합 눈금 내부의 `encode`에는 `"strokeWidth": {"value": 1}`처럼 Vega 채널을 직접 쓴다. 여러 도형의 선을 한꺼번에 바꿀 때는 `config.style`에서 `kice:projection`, `kice:line`, `kice:point`, `kice:point-label` 등을 설정한다.

### 파동, 교점, 연표와 집합 도표

| 문법 | 명세에 지정할 값 | 렌더링 결과 |
|---|---|---|
| `wave` 변환 | 시작·종료 좌표, 주기, 진폭, 위상(주기 단위), 결과 필드 쌍 | 코사인 파동의 두 끝과 중간 표본을 생성한다. 사인 파동은 위상 −0.25를 사용한다. [시간에 따른 변위](examples/reference/2025-CSAT-physics1-Q11-F02.figure.json) |
| `crossings` 변환 | 순서대로 나열한 관측값의 x 필드와 두 y 필드 | 인접한 두 관측값 사이에서 두 선이 만나는 좌표를 보간한다. 꼭짓점에서 만나는 교점은 한 번만 출력한다. [수요·공급의 균형점](examples/reference/2027-CSAT-kyungje-Q09-F01.figure.json) |
| `pointLinks` | 앞에서 그린 점 레이어 이름, 화살표와 점 사이의 여백 | 연속하는 점을 화살표로 잇고, 척도와 데이터가 바뀌면 화면에서의 기울기와 화살촉을 다시 계산한다. [시장 상태의 이동 경로](examples/reference/2027-JUN-kyungje-Q06-F01.figure.json) |
| `plotGuide.parts.brackets` | band 척도, 괄호의 깊이와 축에서의 간격 | 각 범주의 실제 폭으로 묶음 괄호를 그린다. 항목을 추가하거나 도판의 폭을 바꾸면 라벨과 괄호가 함께 이동한다. [생명과학Ⅰ 묶음 막대](examples/reference/2025-SEP-biology1-Q12-F02.figure.json) |
| `plotGuide.parts.dividers` | 패널을 배치한 point 또는 band 척도 | 이웃한 두 범주의 중심 사이에 구분선을 긋는다. 패널을 하나로 줄이면 구분선도 사라진다. [화학Ⅰ 성분비 비교](examples/reference/2024-SEP-chem1-Q19-F01.figure.json) |
| `plotAxis.origin`, `plotAxis.title` | 원점 표기 여부, 축 제목과 기준점 보정값 | 0은 축이 시작하는 모서리에, 제목은 연장한 축의 끝에 붙는다. [빈도 비교](examples/reference/2023-CSAT-biology1-Q18-F02.figure.json) · [가격과 수량](examples/reference/2027-JUN-kyungje-Q12-F01.figure.json) |
| `timeline` | 시간순 사건 자료, 사건 이름 필드, 연표 영역 | 사건 아래에 설명을 붙이고 인접 사건 사이에 (가)·(나) 등을 배치한다. 같은 간격의 연표는 `inset`으로 양끝 여백을, 간격이 다른 연표는 `x` 척도를 지정할 수 있다. [동아시아사 연표](examples/reference/2025-CSAT-dongasa-Q18-F02.figure.json) |
| `setDiagram` | 각 집합의 타원과 빗금 방향, 영역별 소속 집합과 설명 | 소속 집합을 모두 만족하고 나머지 집합에는 속하지 않는 영역만 칠한다. 조각 이름·타원 둘레의 제목·범례를 같은 선언으로 배치한다. [고유·공통 입장](examples/reference/2025-SEP-saengwun-Q15-F01.figure.json) |
| `ordinalCube` | 세 축의 데이터 필드, 깊이 투영, 점 이름, 축별 기준 문장 | 낮음·높음을 0·1로 입력하면 점과 라벨을 투영하고 숨은 모서리를 점선으로 그린다. 원점의 ‘낮음’을 오른쪽으로 옮길 때는 `originLabel:"after"`, 두 줄 이상인 기준 문장의 마지막 줄을 제외하고 양끝을 맞출 때는 `legend.justify:true`를 쓴다. [세 축의 기준 문장](examples/reference/2025-SEP-saengwun-Q20-F01.figure.json) · [윤리와 사상 입장 비교](examples/reference/2025-JUN-yulli-Q16-F01.figure.json) |

예를 들어 아래 변환에서 `period`를 바꾸면 출력 자료의 x·y 좌표와 표본 수가 함께 바뀐다. `wave`는 빈 데이터셋의 첫 변환으로 사용한다. `phase`는 시작점에서의 위상, `offset`은 세로축의 중심값이다.

```json
{"name": "wave", "transform": [
  {"type": "wave", "start": 0, "end": 6, "period": 4, "amplitude": 1, "phase": -0.25, "as": ["time", "displacement"]}
]}
```

### 계열별 막대와 같은 자료를 쓰는 표

한 행에 여러 계열의 값이 있는 자료는 `barSeries`로 그릴 수 있다. 다음은 사회·문화 기출의 두 나라와 자녀 계층을 바깥·안쪽 범주로 사용한 예다. 부모 계층별 비율을 바꾸면 누적 구간과 숫자 라벨을 다시 계산한다. [계층별 비율과 범례가 있는 전체 명세](examples/reference/2027-SEP-sahoe-Q10-F01.figure.json)

```json
{
  "type": "barSeries",
  "from": {"data": "levels"},
  "category": [{"scale": "country", "field": "country"}, {"scale": "classes", "field": "category"}],
  "valueScale": "percentage",
  "series": [
    {"field": "부모 계층이 C인 경우", "fill": "white"},
    {"field": "부모 계층이 B인 경우", "pattern": {"type": "hatch", "spacing": 9}},
    {"field": "부모 계층이 A인 경우", "fill": "#b1b1b1"}
  ],
  "labels": {"fontSize": 21, "halo": 1.4},
  "legend": {"x": 456.5, "y": 252.5, "columns": 1, "reverse": true, "frame": true}
}
```

| 입력 | 배치 규칙 |
|---|---|
| `category`, `series`, `valueScale` | 범주는 band 척도 하나 또는 바깥에서 안쪽 순서의 배열이다. 안쪽 척도에 `"range":{"band":"country"}`를 주면 상위 범주의 폭을 따른다. 계열마다 서로 다른 수치 필드를 지정한다. 기본 `layout:"stack"`은 양수와 음수를 각각 0에서부터 쌓고 `layout:"group"`은 계열 순서대로 나란히 놓는다. `groupGap`은 그룹 안의 막대 간격이다. 가로 막대는 `orient:"horizontal"`로 지정한다. [묶음 막대](examples/reference/2025-SEP-sahoe-Q10-F01.figure.json) |
| `pattern`, `labels`, `legend` | 계열의 채움과 `hatch`·`stipple` 무늬를 막대와 범례 견본에 함께 적용한다. 수치 라벨은 기본적으로 구간 중앙에 오며 `at:"end"`, Vega 숫자 `format`, 흰 테두리 `halo`를 지정할 수 있다. 범례는 계열 이름과 실측 글자 폭으로 배치한다. `reverse`는 범례 순서만 뒤집고 `breakAfter`는 지정한 계열 필드 뒤에서 줄을 바꾼다. 인쇄본의 열 폭을 맞출 때는 실제 열 수만큼 `columnWidths`를 지정한다. [빗금·점무늬 구성비 막대](examples/reference/2023-CSAT-hangukji-Q10-F01.figure.json) |
| `table.columns`, `rows`, `from` | 열마다 폭을 주고 고정 행은 `cells`에 문자·숫자 또는 `{"text":"내용"}`으로 적는다. `from`으로 자료를 연결하면 각 열의 `field`에서 값을 읽어 고정 행 아래에 `rowHeight` 간격으로 배치한다. 그래프와 표가 같은 자료를 참조할 수 있다. [연도별 기호 표와 인구 그래프](examples/reference/2024-JUN-segyeji-Q11-F01.figure.json) |
| `table`의 병합·조판 | 고정 셀의 `rowSpan`·`colSpan`은 차지하는 행·열 수다. 병합으로 덮이는 자리는 다음 행에서 건너뛴다. 열 또는 셀에 `align`, `padding`, `fontSize`를 지정할 수 있다. 셀 텍스트에 `\n`을 넣어 인쇄 줄바꿈을 보존하고 `fit:true`를 주면 각 줄이 안쪽 폭을 넘을 때만 글자를 줄인다. `answerLine:true`는 셀 폭에 맞춘 답란 밑줄을 그린다. [전제와 결론을 담은 표](examples/reference/2025-CSAT-saengwun-Q07-F01.figure.json) |

누적 막대 기출 17건 중 15건은 열너비를 생략한다. 세계지리 두 문항은 마지막 ‘기타’ 견본 앞 간격이 다른 열보다 좁아 원본의 열너비를 지정했다. [2024학년도 6월 세계지리 10번](examples/reference/2024-JUN-segyeji-Q10-F01.figure.json) · [2027학년도 9월 세계지리 10번](examples/reference/2027-SEP-segyeji-Q10-F01.figure.json)

### 반복되는 열과 주석을 한 번만 지정하기

[경제 2025년 6월 8번](examples/reference/2025-JUN-kyungje-Q08-T01.figure.json)처럼 첫 열만 고정하면 뒤의 가격 열들은 표 너비를 나눠 쓴다. 각 행에 열을 하나씩 추가해도 단위의 오른쪽 끝은 표에 맞춰진다.

```json
{
  "type": "table", "x": 6.5, "y": 37.5, "width": 723, "snap": true,
  "columns": [{"width": 171}], "rowHeight": 42.667, "fontSize": 24,
  "caption": {"text": "(단위 : 달러, 개)", "fontSize": 22},
  "rows": [
    {"cells": ["가격", 10, 20, 30, 40, 50, 60, 70]},
    {"cells": ["수요량", 120, 100, 80, 60, 40, 20, 0]},
    {"cells": ["공급량", 0, 20, 40, 60, 80, 100, 120]}
  ]
}
```

- `table.width`가 있으면 고정 열 너비의 합을 뺀 나머지를 자동 열이 균등 분할한다. 정적 표는 첫 행의 `colSpan`까지 세어 생략한 뒷열을 채운다. `from` 표는 모든 열에 `field`를 적는다. 전체 너비가 없으면 기존처럼 각 열의 너비를 지정한다. `snap`은 자동 열·고정 행의 누적 위치를 반올림해 오차가 쌓이지 않게 한다.
- 글꼴·정렬·바탕색 등은 표 → 열 → 행 → 셀 순서로 덮어쓴다. `caption`은 표 상단 기준으로 `align`(기본 오른쪽)과 `gap`을 정한다. `doubleRules: [{"afterRow": 1, "offset": 2}]`는 첫 행 경계 아래에 한 줄을 더 긋는다. `afterColumn`은 열 경계 기준이다. [채점표](examples/reference/2023-CSAT-jungchi-Q15-T01.figure.json)
- 고정 셀의 `{"fraction":[2,3]}`은 [분수의 중심과 분수선 길이](examples/reference/2024-SEP-sahoe-Q20-T01.figure.json)를 계산한다. 여러 줄 셀의 `justify: true`는 명시된 줄바꿈을 유지하면서 마지막 줄을 제외한 어절 간격을 조절한다. [사회·문화 2026년 6월 14번](examples/reference/2026-JUN-sahoe-Q14-T01.figure.json)의 머리글은 SM중고딕10 Std(`SM JGothic10 Std`), 본문은 나눔손글씨 꽃내음(`Nanum GgocNaeEum`)이다. 같은 폭으로 재생성하려면 두 글꼴을 설치한다. [글꼴 없이 열 수 있는 SVG](examples/portable/2026-JUN-sahoe-Q14-T01.svg)
- `plotSeries`의 `"x": "timeMs"`는 같은 이름의 척도와 필드를 함께 지정한다. [막전위 곡선](examples/reference/2026-JUN-biology1-Q13-F02.figure.json)의 `projections.left: {"values":[-80,-70],"reduce":"max"}`는 지정한 전압마다 시간이 가장 큰 행까지 수평선을 긋는다. `bottom`·`top`이면 반대로 x값을 고르고 y값으로 비교한다. `min`도 지원하며, 생략하면 조건에 맞는 모든 행을 쓴다. 세로 제목의 `suffix.font`는 단위만 별도 글꼴로 조판한다.
- `sectorPattern`은 [원그래프의 조각별 무늬](examples/reference/2027-SEP-segyeji-Q13-F01.figure.json)를 그린다. 그룹 원점에 중심을 놓고 `from`에 pie 결과, `radius`에 반지름 또는 신호, `pattern`에 막대 계열과 같은 빗금·점무늬 정의를 준다. `where`로 조각을 고르며 `startAngle`·`endAngle`에는 기본 필드 대신 사용할 필드 이름을 지정할 수 있다.

### 구조·상태·관계를 그리는 표식

| 문법 | 명세에서 바꿀 값과 렌더링 결과 |
|---|---|
| `circuit` | `nodes`는 접속점 위치, `wires`는 배선, `components`는 소자와 연결을 지정한다. [대각선 저항 회로](examples/reference/2026-SEP-physics2-Q20-F01.figure.json) · [광전관](examples/reference/2024-CSAT-physics2-Q11-F01.figure.json) · [기체 포집 장치](examples/reference/2027-SEP-chem1-Q07-F01.figure.json) |
| `plateauSeries` | 각 행에 구간의 **끝**과 높이를 시간·위치 순서로 적는다. 첫 구간의 시작은 `start`(기본 0), 이후 구간의 시작은 직전 행의 끝이다. `guides`에서 높이·경계 안내선을 켜고 `samples`에 특정 x값을 적으면 해당 구간의 높이까지 투영선을 그린다. [위치 구간에 따른 전류](examples/reference/2024-CSAT-physics1-Q17-F04.figure.json) |
| `molecule` | `chain`은 가로로 놓인 원자열이다. 원자에 `above`·`below`로 곁가지를 붙이고, 이웃한 두 원자마다 `orders`에 결합 차수 1·2·3을 하나씩 적는다. 생략한 차수는 1이다. `structures`에 여러 구조를 넣으면 `spacing`을 공유하고 `panelGap`으로 구조 사이 간격을 정한다. [결합 차수와 곁가지를 갖는 구조식](examples/reference/2023-JUN-chem1-Q05-F01.figure.json) |
| `electronShell` | `shells:[2,8]`은 껍질별 전자 수다. 원본의 특정 자리만 채우려면 `{"slots":8,"occupied":[0,2,4]}`처럼 적는다. 0번은 위쪽이며 시계 방향으로 센다. 여러 원자·이온은 `atoms`에 나열해 껍질 구성을 공유하거나 원자별로 바꾼다. `charge`에 0이 아닌 정수를 주면 전하에 맞춰 괄호와 위첨자를 그린다. [양이온과 음이온의 전자 배치](examples/reference/2023-CSAT-chem1-Q03-F01.figure.json) |
| `sarcomere` | 두 Z선 사이 거리를 1로 놓고 한쪽 가는 필라멘트 길이 `thin`(0 초과, 0.5 이하)과 중앙 굵은 필라멘트 길이 `thick`(0~1)을 적는다. 겹침과 측정 경계를 이 비율로 계산한다. `measure`는 기본 `"regions"` 또는 가는 필라멘트 길이를 따로 표시하는 `"filament"`다. [근육 원섬유 마디와 측정선](examples/reference/2023-CSAT-biology1-Q13-F01.figure.json) |
| `locusTrack` | `sites`에 부위 이름을 순서대로 한 번 선언하고 `rows`에는 그 행에 있는 부위 이름과 유전자 표기만 적는다. `siteLayout`의 시작·간격·폭과 `promoter`의 시작·끝은 행 전체 폭에 대한 비율이다. 부위들은 겹치지 않게 프로모터 앞에, 유전자 표기는 프로모터 뒤에 놓인다. [세 행이 위치를 공유하는 유전자 구간도](examples/reference/2023-CSAT-biology2-Q14-F01.figure.json) |
| `cladogram` | `tree:[["A","B"],"C"]`에서 문자열은 분류군, 각 배열은 공통 조상에서 갈라지는 둘 이상의 자손을 나타낸다. 분기 순서가 불명확할 때는 같은 배열에 세 자손 이상을 둔다. 기본값은 위로 뻗는 대각선이다. 가로형은 `layout:"horizontal"`로 지정한다. 분기점에서 **같은 분기점에 추가**를 누르면 다분기가 만들어진다. [세 분류군의 계통수](examples/reference/2025-CSAT-biology2-Q14-F01.figure.json) |
| `nodeLink` | `nodes.data`의 기본 필드는 `id`·`x`·`y`, `edges.data`의 기본 필드는 `source`·`target`·`label`이다. 두 ID를 연결해 원의 경계에서 `gap`만큼 떨어진 화살표를 그린다. `laneOffset`은 진행 방향의 왼쪽으로 옮길 거리이며 음수도 쓸 수 있다. `criticismKey`에 범례와 예시 상자의 위치·크기를 주면 비판 기호 목록과 첫 화살표의 설명을 자료에서 만든다. [갑·을·병의 비판 방향망](examples/reference/2023-CSAT-saengwun-Q19-F01.figure.json) |
| `setDiagram.legend.membershipLabels` | `true`이면 영역의 `members`와 집합 이름에서 고유·공통 입장 문구를 만든다. 원본 표현이 다른 행에만 `description`을 지정해 덮어쓴다. [세 집합 벤 도표와 입장 범례](examples/reference/2023-JUN-saengwun-Q19-F01.figure.json) |

## 예제

| 명세 | 데이터에서 정하는 관계 | 출력 |
|---|---|---|
| [연도별 경지 면적과 농가 수](examples/mixed-farms.figure.json) | 연도별로 두 자리를 확보하고, 연도와 지표가 같은 값끼리 쌓는다. 두 지표의 단위는 각각 십만 ha와 십만 가구다. | [SVG](examples/mixed-farms.svg) |
| [광물별 세 나라의 생산 비중](examples/partial-share.figure.json) | 각 나라의 생산량을 해당 광물의 세계 생산량으로 나누어 쌓는다. 표시한 나라의 합계인 42%, 36%, 29%에서 막대가 끝난다. | [SVG](examples/partial-share.svg) |

두 예제는 가상 자료를 사용한다. 기출 원본의 형태와 편집 조건은 [도판 분석](analysis/막대그래프-도판-분석.html)에 정리했다.

## 기출 글꼴과 원본 크기 재현

인쇄용 프리셋 `kice-print`는 `kice-chart`와 같이 기본 숫자·라틴 문자·수식에 Latin Modern Math 계열을 사용한다. 숫자 자간은 −0.03em, 장평은 92%다. 일반 한글은 고딕, `(가)`·`㉠`·`Ⅰ` 같은 문항 기호는 명조로 조판한다. 개별 표식은 `kice:gothic`, `kice:serif`, `kice:math` 역할 또는 설치된 글꼴을 지정할 수 있다. SVG에는 줄마다 기준선이 있고, 수식의 위·아래첨자는 글자 크기와 위치를 가진 별도 텍스트로 저장된다. macOS 미리보기에서도 줄바꿈과 첨자 위치가 유지된다. [글꼴 구현](src/print/typography.ts) · [원 코드 표시](THIRD_PARTY_NOTICES.md)

아트보드 빈 곳을 클릭한 뒤 오른쪽 **도판 글꼴**에서 한글 고딕과 숫자를 고른다. 미리보기에는 현재 글꼴로 조판한 한글, 숫자, 문항 기호가 보인다. **직접 입력**으로 설치한 글꼴 이름을 입력하고 Enter로 적용하거나 Esc로 취소한다. 숫자만 있는 눈금이나 값은 **원폭 · 100%**와 **인쇄 · 92%** 중에서 고를 수 있다. 문장 속 숫자와 문항 기호는 기존 수식·명조 규칙을 따른다.

개별 텍스트와 세로쓰기에는 **고딕 · 원폭**(`kice:gothic-native`)이 있다. 도판의 한글 서체를 따르면서 글자 폭과 기준선을 그대로 쓰는 축 제목·범례용 설정이다. `_`, `^`, `*`를 입력한 대로 인쇄한다. 위아래 첨자나 기울임이 필요하면 **고딕**을 선택한다. [변위 축 제목](examples/reference/2025-CSAT-physics1-Q11-F02.figure.json) · [기온·강수량 범례](examples/reference/2026-SEP-hangukji-Q12-F01.figure.json)

한글 고딕만 바꿔 보려면 `"typography": {"preset":"kice-print", "gothicFont":"Toss Product Sans"}`처럼 지정한다. `"Pretendard"`로 바꾸면 같은 도판에서 두 글꼴을 비교할 수 있다. 별도 지정한 손글씨, 숫자·수식, 문항 기호는 유지하고 기본 고딕과 `kice:gothic` 역할의 측정과 출력에만 적용한다.

원본 숫자의 획이나 자폭이 기본값과 다르면 도판 전체에 `typography.numberFont`를 한 번 지정한다. 문자열은 해당 글꼴의 원래 자폭을 사용한다. 다음 예시는 명조 숫자에 인쇄 장평과 자간을 적용한다.

```json
{"typography": {"preset": "kice-print", "numberFont": {"font": "kice:serif", "metrics": "print"}}}
```

이 설정은 `renderSVG`와 CLI `render`에서 완성된 라벨을 기준으로 적용한다. `−0.5`, `1,000`, `70%`는 숫자 라벨이고 `2x`, `3위`, `Ⅰ`는 각각 수식·혼합 문자열·문항 기호의 규칙을 따른다. 표식이나 스타일에 지정한 글꼴이 우선한다. 라벨 폭과 그 뒤에 붙는 단위의 위치도 선택된 숫자 글꼴로 계산한다.

정치와 법 도판 두 건은 원본 PNG의 숫자 영역과 렌더링을 대조해 SM중명조 인쇄 조판을 선택했다. 2023학년도 6월 20번의 세로축 수치 눈금은 잉크 IoU가 0.683에서 0.842로, 2026학년도 수능 15번의 막대 라벨 `55`는 0.779에서 0.867로 올랐다. 이 값은 글꼴과 배치를 함께 적용한 결과이며 두 영역은 회귀 검사에 포함된다. [2023학년도 눈금](examples/reference/2023-JUN-jungchi-Q20-F01.figure.json) · [2026학년도 막대 라벨](examples/reference/2026-CSAT-jungchi-Q15-F01.figure.json)

2027학년도 6월 지구과학Ⅱ 5번의 매장량 라벨에는 `"numberFont": "kice:math"`를 사용했다. 검수 환경에서 Latin Modern Math의 기본 자폭으로 조판한 `79.8` 영역의 잉크 IoU는 0.872다. [매장량 막대 명세](examples/reference/2027-JUN-earth2-Q05-F02.figure.json)

컴파일한 Vega JSON에는 글꼴 후보 목록이 들어간다. 최종 조판은 `render`를 사용한다. 예를 들어 `X_{a}Y`는 X와 Y를 원래 기준선에 두고 작은 이탤릭 a만 내리며, `*m*`은 수식 이탤릭으로 표시한다. 아래첨자의 기본 크기는 본문 글자 크기의 72%, 내림량은 0.24em이다. 다음과 같이 도판별로 바꿀 수 있다.

```json
{"typography": {"preset": "kice-print", "subscript": {"size": 0.64, "dropEm": 0.20}}}
```

Node에서 선택 의존성 `canvas`가 설치되면 각 글꼴·글자 크기로 폭을 재고, 자간과 가로 장평을 반영해 Vega가 축과 범례를 배치한다. Canvas를 쓸 수 없는 환경에서는 글자 폭을 근사한다. 폭 제한(`limit`)으로 줄임표가 붙는 라벨은 Vega의 레이아웃에서 원래 문자열 폭만큼 공간을 차지할 수 있다. 글꼴 파일은 호스트에서 읽는다. 일반 한글과 `kice:gothic`의 기본 글꼴 순서는 `SM JGothic10 Std`(SM중고딕10 Std) → `AppleGothic` → `Pretendard` → 기타 대체 고딕이다. 문항 기호에 SM JMyungJo Std, 숫자와 수식에 Latin Modern Math를 사용했다. 원본과 획 모양이 다른 라벨에는 해당 표식의 글꼴을 별도로 지정했다.

기출의 원본 대조용 명세는 [examples/reference](examples/reference/)에 있다. `page`에 원본 PNG의 가로·세로를 적으면 컴파일러가 인쇄용 글꼴과 용지색을 적용하고 기본 여백을 0으로 맞춰 출력 크기를 고정한다. Vega의 기존 `width`·`height` 문법도 지원한다. 막대는 데이터와 척도로, 수식·라벨은 글자로, 축·안내선은 벡터로 그린다. [사례 목록](examples/reference/cases.json)에 원본 경로와 글자·그래픽의 비교 영역을 기록한다.

| 기출 | 대조할 부분 | 명세 · 출력 |
|---|---|---|
| 2023학년도 6월 정치와 법 20번 | 점수별 회원 수 막대 11개, 한글 세로 제목과 수치 눈금 | [JSON](examples/reference/2023-JUN-jungchi-Q20-F01.figure.json) · [SVG](examples/reference/2023-JUN-jungchi-Q20-F01.svg) |
| 2026학년도 수능 정치와 법 15번 | 정당별로 맞붙은 두 막대, 막대 끝의 수치, 점선 격자 | [JSON](examples/reference/2026-CSAT-jungchi-Q15-F01.figure.json) · [SVG](examples/reference/2026-CSAT-jungchi-Q15-F01.svg) |
| 2027학년도 6월 정치와 법 5번 | 두 조사별 가로 막대 세 개, 막대 오른쪽의 퍼센트 | [JSON](examples/reference/2027-JUN-jungchi-Q05-F01.figure.json) · [SVG](examples/reference/2027-JUN-jungchi-Q05-F01.svg) |
| 2026학년도 6월 세계지리 18번 | 두 시기의 세 국가, 세로쓰기 축 제목과 기간 표기 | [JSON](examples/reference/2026-JUN-segyeji-Q18-F01.figure.json) · [SVG](examples/reference/2026-JUN-segyeji-Q18-F01.svg) |
| 2025학년도 9월 화학Ⅰ 12번 | 가로 누적 막대, 구간 중앙 숫자와 (가)·(나) 범례 | [JSON](examples/reference/2025-SEP-chem1-Q12-F01.figure.json) · [SVG](examples/reference/2025-SEP-chem1-Q12-F01.svg) |
| 2025학년도 수능 사회·문화 10번 | 연도별 가로 구성비 띠, 구간 안의 수치 | [JSON](examples/reference/2025-CSAT-sahoe-Q10-F01.figure.json) · [SVG](examples/reference/2025-CSAT-sahoe-Q10-F01.svg) |
| 2026학년도 6월 세계지리 16번 | 세로 누적 막대, 이웃 막대의 구성비 경계를 잇는 점선 | [JSON](examples/reference/2026-JUN-segyeji-Q16-F01.figure.json) · [SVG](examples/reference/2026-JUN-segyeji-Q16-F01.svg) |
| 2025학년도 9월 지구과학Ⅰ 16번 | 별 내부 경계의 반지름·질량 눈금, 생략 표지와 분수 | [JSON](examples/reference/2025-SEP-earth1-Q16-F01.figure.json) · [SVG](examples/reference/2025-SEP-earth1-Q16-F01.svg) |
| 2023학년도 6월 지구과학Ⅱ 9번 | 월별 안개 발생 일수, 월 눈금 12개와 세로쓰기 제목 | [JSON](examples/reference/2023-JUN-earth2-Q09-F01.figure.json) · [SVG](examples/reference/2023-JUN-earth2-Q09-F01.svg) |
| 2025학년도 6월 화학Ⅰ 10번 | 원소별 쌍막대를 가로지르는 물결 생략선 | [JSON](examples/reference/2025-JUN-chem1-Q10-F01.figure.json) · [SVG](examples/reference/2025-JUN-chem1-Q10-F01.svg) |
| 2026학년도 9월 화학Ⅰ 9번 | 영점 위·아래로 뻗는 막대, 부호가 있는 눈금과 단위 | [JSON](examples/reference/2026-SEP-chem1-Q09-F01.figure.json) · [SVG](examples/reference/2026-SEP-chem1-Q09-F01.svg) |
| 2027학년도 6월 화학Ⅰ 7번 | 기호 눈금, 높이 안내선과 화학식 아래첨자 | [JSON](examples/reference/2027-JUN-chem1-Q07-F01.figure.json) · [SVG](examples/reference/2027-JUN-chem1-Q07-F01.svg) |
| 2023학년도 수능 경제 19번 | 거래량 막대와 환율 점선, 두 세로축과 기간 표시 | [JSON](examples/reference/2023-CSAT-kyungje-Q19-F01.figure.json) · [SVG](examples/reference/2023-CSAT-kyungje-Q19-F01.svg) |
| 2026학년도 6월 사회·문화 12번 | 좌우로 펼친 계층별 막대, 가운데 행의 사선 무늬 | [JSON](examples/reference/2026-JUN-sahoe-Q12-F01.figure.json) · [SVG](examples/reference/2026-JUN-sahoe-Q12-F01.svg) |
| 2025학년도 9월 한국지리 17번 | 권역별 1위 인구를 100으로 놓은 세 패널의 순위 막대 | [JSON](examples/reference/2025-SEP-hangukji-Q17-F01.figure.json) · [SVG](examples/reference/2025-SEP-hangukji-Q17-F01.svg) |
| 2026학년도 수능 세계지리 9번 | 세계 생산량 중 세 나라의 몫만 누적한 띠와 좁은 구간의 바깥 라벨 | [JSON](examples/reference/2026-CSAT-segyeji-Q09-F01.figure.json) · [SVG](examples/reference/2026-CSAT-segyeji-Q09-F01.svg) |
| 2027학년도 9월 한국지리 7번 | 도시별 인구 비율로 가로·세로 경계를 계산한 면적 분할과 빗금 | [JSON](examples/reference/2027-SEP-hangukji-Q07-F01.figure.json) · [SVG](examples/reference/2027-SEP-hangukji-Q07-F01.svg) |
| 2024학년도 6월 사회·문화 18번 | 빠름·느림과 높음·낮음을 비교하는 정성 척도 두 개, (가) 제목 상자 | [JSON](examples/reference/2024-JUN-sahoe-Q18-F01.figure.json) · [SVG](examples/reference/2024-JUN-sahoe-Q18-F01.svg) |
| 2025학년도 6월 사회·문화 10번 | 세 나라의 가로 묶음 막대와 점무늬 범례 | [JSON](examples/reference/2025-JUN-sahoe-Q10-F01.figure.json) · [SVG](examples/reference/2025-JUN-sahoe-Q10-F01.svg) |
| 2027학년도 수능 사회·문화 10번 | 국가별 계층 구성비 표와 이동 유형별 누적 막대 두 묶음 | [JSON](examples/reference/2027-CSAT-sahoe-Q10-F01.figure.json) · [SVG](examples/reference/2027-CSAT-sahoe-Q10-F01.svg) |
| 2023학년도 6월 지구과학Ⅰ 3번 | 영점 양쪽의 기온 변화와 온실 기체별 기여 구간의 사선·점무늬 | [JSON](examples/reference/2023-JUN-earth1-Q03-F01.figure.json) · [SVG](examples/reference/2023-JUN-earth1-Q03-F01.svg) |
| 2026학년도 수능 화학Ⅱ 16번 | 질량과 농도를 기호 눈금으로 표시한 막대와 수용액 이름 | [JSON](examples/reference/2026-CSAT-chem2-Q16-F01.figure.json) · [SVG](examples/reference/2026-CSAT-chem2-Q16-F01.svg) |
| 2026학년도 9월 화학Ⅰ 18번 | 공통 원소 세 개를 비교하는 두 패널과 미지 질량 눈금 | [JSON](examples/reference/2026-SEP-chem1-Q18-F02.figure.json) · [SVG](examples/reference/2026-SEP-chem1-Q18-F02.svg) |
| 2023학년도 6월 생명과학Ⅰ 15번 | Ⅰ·Ⅱ·Ⅲ의 막대 높이에서 해당 눈금까지 이어지는 점선 | [JSON](examples/reference/2023-JUN-biology1-Q15-F01.figure.json) · [SVG](examples/reference/2023-JUN-biology1-Q15-F01.svg) |
| 2024학년도 수능 생명과학Ⅰ 15번 | 세포마다 네 자리를 확보한 묶음 막대, 아래 묶음선과 사선 범례 | [JSON](examples/reference/2024-CSAT-biology1-Q15-F01.figure.json) · [SVG](examples/reference/2024-CSAT-biology1-Q15-F01.svg) |
| 2025학년도 9월 생명과학Ⅰ 5번 | 두 패널이 개체 범주를 공유하며 오른쪽 ㉡은 라벨만 표시 | [JSON](examples/reference/2025-SEP-biology1-Q05-F01.figure.json) · [SVG](examples/reference/2025-SEP-biology1-Q05-F01.svg) |
| 2027학년도 수능 경제 10번 | 소비자와 생산자의 가격 막대 두 패널, 점무늬와 빗금 | [JSON](examples/reference/2027-CSAT-kyungje-Q10-F01.figure.json) · [SVG](examples/reference/2027-CSAT-kyungje-Q10-F01.svg) |
| 2026학년도 9월 한국지리 12번 | 양·음의 월별 강수량 차이와 기온 차이를 비교하는 이중축 막대·선 | [JSON](examples/reference/2026-SEP-hangukji-Q12-F01.figure.json) · [SVG](examples/reference/2026-SEP-hangukji-Q12-F01.svg) |
| 2026학년도 9월 세계지리 10번 | 5세 단위 남녀 비율을 좌우로 그린 인구 피라미드 세 개 | [JSON](examples/reference/2026-SEP-segyeji-Q10-F01.figure.json) · [SVG](examples/reference/2026-SEP-segyeji-Q10-F01.svg) |
| 2025학년도 6월 경제 9번 | 안전성·유동성·수익성 세 축에서 두 금융 상품을 비교하는 방사형 도표 | [JSON](examples/reference/2025-JUN-kyungje-Q09-F01.figure.json) · [SVG](examples/reference/2025-JUN-kyungje-Q09-F01.svg) |
| 2027학년도 6월 지구과학Ⅱ 5번 | 광물별 매장량 비율, 20%와 80% 눈금 사이의 물결 생략선 | [JSON](examples/reference/2027-JUN-earth2-Q05-F02.figure.json) · [SVG](examples/reference/2027-JUN-earth2-Q05-F02.svg) |
| 2023학년도 수능 지구과학Ⅰ 10번 | 구성비 원그래프, 백분율과 작은 조각의 바깥 지시선 | [JSON](examples/reference/2023-CSAT-earth1-Q10-F01.figure.json) · [SVG](examples/reference/2023-CSAT-earth1-Q10-F01.svg) |
| 2025학년도 6월 지구과학Ⅱ 9번 | 시간별 온도를 나타내는 채운 원과 빈 원, 격자와 범례 | [JSON](examples/reference/2025-JUN-earth2-Q09-F03.figure.json) · [SVG](examples/reference/2025-JUN-earth2-Q09-F03.svg) |
| 2025학년도 9월 물리학Ⅰ 2번 | 속도–시간 꺾은선과 구간 끝의 눈금 안내선 | [JSON](examples/reference/2025-SEP-physics1-Q02-F01.figure.json) · [SVG](examples/reference/2025-SEP-physics1-Q02-F01.svg) |
| 2025학년도 6월 물리학Ⅱ 9번 | 위치 구간에 따른 힘의 변화와 계단형 경계 | [JSON](examples/reference/2025-JUN-physics2-Q09-F02.figure.json) · [SVG](examples/reference/2025-JUN-physics2-Q09-F02.svg) |
| 2025학년도 수능 물리학Ⅰ 11번 | 시간축 위·아래를 지나는 변위의 주기 곡선 | [JSON](examples/reference/2025-CSAT-physics1-Q11-F02.figure.json) · [SVG](examples/reference/2025-CSAT-physics1-Q11-F02.svg) |
| 2024학년도 9월 생명과학Ⅰ 3번 | DNA 상대량 변화와 두 기간의 양방향 화살표 | [JSON](examples/reference/2024-SEP-biology1-Q03-F01.figure.json) · [SVG](examples/reference/2024-SEP-biology1-Q03-F01.svg) |
| 2025학년도 6월 화학Ⅱ 10번 | 생략선 위에서 결합 에너지를 비교하는 막대와 미지수 눈금 | [JSON](examples/reference/2025-JUN-chem2-Q10-F01.figure.json) · [SVG](examples/reference/2025-JUN-chem2-Q10-F01.svg) |
| 2025학년도 수능 화학Ⅰ 8번 | 네 분자의 공유 전자쌍 수와 전기 음성도 차이를 나타낸 산점도 | [JSON](examples/reference/2025-CSAT-chem1-Q08-F01.figure.json) · [SVG](examples/reference/2025-CSAT-chem1-Q08-F01.svg) |

### 추가 기출 50건

아래 문항을 열면 편집 가능한 JSON을 볼 수 있다. 각 명세와 같은 이름의 SVG를 같은 폴더에 두었다.

| 과목 | 기출 문항 |
|---|---|
| 물리학Ⅰ (7건) | [2023 6월 8번](examples/reference/2023-JUN-physics1-Q08-F02.figure.json), [2023 6월 10번](examples/reference/2023-JUN-physics1-Q10-F06.figure.json), [2026 수능 16번](examples/reference/2026-CSAT-physics1-Q16-F01.figure.json), [2026 9월 16번](examples/reference/2026-SEP-physics1-Q16-F02.figure.json), [2027 수능 7번](examples/reference/2027-CSAT-physics1-Q07-F01.figure.json), [2027 6월 14번](examples/reference/2027-JUN-physics1-Q14-F02.figure.json), [2027 9월 14번](examples/reference/2027-SEP-physics1-Q14-F02.figure.json) |
| 물리학Ⅱ (5건) | [2023 6월 9번](examples/reference/2023-JUN-physics2-Q09-F02.figure.json), [2024 수능 5번](examples/reference/2024-CSAT-physics2-Q05-F05.figure.json), [2024 9월 18번](examples/reference/2024-SEP-physics2-Q18-F02.figure.json), [2025 수능 7번](examples/reference/2025-CSAT-physics2-Q07-F05.figure.json), [2026 6월 3번](examples/reference/2026-JUN-physics2-Q03-F02.figure.json) |
| 화학Ⅰ (7건) | [2023 수능 12번](examples/reference/2023-CSAT-chem1-Q12-F02.figure.json), [2024 수능 6번](examples/reference/2024-CSAT-chem1-Q06-F01.figure.json), [2024 6월 18번](examples/reference/2024-JUN-chem1-Q18-F01.figure.json), [2025 수능 5번](examples/reference/2025-CSAT-chem1-Q05-F01.figure.json), [2025 9월 16번](examples/reference/2025-SEP-chem1-Q16-F01.figure.json), [2026 9월 12번](examples/reference/2026-SEP-chem1-Q12-F01.figure.json), [2027 9월 12번](examples/reference/2027-SEP-chem1-Q12-F01.figure.json) |
| 화학Ⅱ (1건) | [2025 6월 6번](examples/reference/2025-JUN-chem2-Q06-F01.figure.json) |
| 지구과학Ⅰ (5건) | [2023 9월 10번](examples/reference/2023-SEP-earth1-Q10-F01.figure.json), [2024 9월 10번](examples/reference/2024-SEP-earth1-Q10-F01.figure.json), [2025 9월 9번](examples/reference/2025-SEP-earth1-Q09-F01.figure.json), [2026 수능 10번](examples/reference/2026-CSAT-earth1-Q10-F01.figure.json), [2026 9월 5번](examples/reference/2026-SEP-earth1-Q05-F01.figure.json) |
| 지구과학Ⅱ (1건) | [2024 6월 9번](examples/reference/2024-JUN-earth2-Q09-F01.figure.json) |
| 생명과학Ⅰ (4건) | [2023 9월 19번](examples/reference/2023-SEP-biology1-Q19-F02.figure.json), [2024 수능 9번](examples/reference/2024-CSAT-biology1-Q09-F01.figure.json), [2026 수능 3번](examples/reference/2026-CSAT-biology1-Q03-F01.figure.json), [2026 6월 9번](examples/reference/2026-JUN-biology1-Q09-F01.figure.json) |
| 생명과학Ⅱ (1건) | [2023 6월 8번](examples/reference/2023-JUN-biology2-Q08-F01.figure.json) |
| 경제 (6건) | [2023 수능 15번](examples/reference/2023-CSAT-kyungje-Q15-F01.figure.json), [2023 6월 17번](examples/reference/2023-JUN-kyungje-Q17-F01.figure.json), [2024 수능 14번](examples/reference/2024-CSAT-kyungje-Q14-F01.figure.json), [2024 6월 16번](examples/reference/2024-JUN-kyungje-Q16-F01.figure.json), [2024 9월 9번](examples/reference/2024-SEP-kyungje-Q09-F01.figure.json), [2026 6월 10번](examples/reference/2026-JUN-kyungje-Q10-F01.figure.json) |
| 세계지리 (3건) | [2023 9월 16번](examples/reference/2023-SEP-segyeji-Q16-F01.figure.json), [2026 6월 14번](examples/reference/2026-JUN-segyeji-Q14-F01.figure.json), [2026 9월 18번](examples/reference/2026-SEP-segyeji-Q18-F01.figure.json) |
| 한국지리 (3건) | [2023 9월 15번](examples/reference/2023-SEP-hangukji-Q15-F01.figure.json), [2024 수능 10번](examples/reference/2024-CSAT-hangukji-Q10-F01.figure.json), [2024 9월 14번](examples/reference/2024-SEP-hangukji-Q14-F01.figure.json) |
| 사회·문화 (6건) | [2023 수능 12번](examples/reference/2023-CSAT-sahoe-Q12-F01.figure.json), [2023 6월 12번](examples/reference/2023-JUN-sahoe-Q12-F01.figure.json), [2023 9월 18번](examples/reference/2023-SEP-sahoe-Q18-F01.figure.json), [2024 6월 11번](examples/reference/2024-JUN-sahoe-Q11-F01.figure.json), [2024 9월 15번](examples/reference/2024-SEP-sahoe-Q15-F01.figure.json), [2027 6월 10번](examples/reference/2027-JUN-sahoe-Q10-F01.figure.json) |
| 정치와 법 (1건) | [2027 6월 14번](examples/reference/2027-JUN-jungchi-Q14-F01.figure.json) |

### 추가 기출 100건

과학탐구 66문항과 사회탐구 34문항이다. 같은 문항에 그림이 여러 개이면 파일 이름의 마지막 `F` 번호가 재현한 원본을 가리킨다.

| 과목 | 기출 문항 |
|---|---|
| 물리학Ⅰ (9건) | [2023 수능 8번](examples/reference/2023-CSAT-physics1-Q08-F02.figure.json), [2023 6월 7번](examples/reference/2023-JUN-physics1-Q07-F02.figure.json), [2023 9월 10번](examples/reference/2023-SEP-physics1-Q10-F02.figure.json), [2023 9월 17번](examples/reference/2023-SEP-physics1-Q17-F02.figure.json), [2024 6월 3번](examples/reference/2024-JUN-physics1-Q03-F02.figure.json), [2024 9월 4번](examples/reference/2024-SEP-physics1-Q04-F02.figure.json), [2025 6월 3번](examples/reference/2025-JUN-physics1-Q03-F02.figure.json), [2026 6월 12번](examples/reference/2026-JUN-physics1-Q12-F02.figure.json), [2027 9월 5번](examples/reference/2027-SEP-physics1-Q05-F02.figure.json) |
| 물리학Ⅱ (4건) | [2025 6월 8번](examples/reference/2025-JUN-physics2-Q08-F02.figure.json), [2025 9월 5번](examples/reference/2025-SEP-physics2-Q05-F02.figure.json), [2027 수능 6번](examples/reference/2027-CSAT-physics2-Q06-F02.figure.json), [2027 6월 8번](examples/reference/2027-JUN-physics2-Q08-F02.figure.json) |
| 화학Ⅰ (18건) | [2024 수능 15번](examples/reference/2024-CSAT-chem1-Q15-F02.figure.json), [2024 9월 11번](examples/reference/2024-SEP-chem1-Q11-F01.figure.json), [2024 9월 19번](examples/reference/2024-SEP-chem1-Q19-F01.figure.json), [2025 수능 15번](examples/reference/2025-CSAT-chem1-Q15-F02.figure.json), [2025 수능 18번](examples/reference/2025-CSAT-chem1-Q18-F01.figure.json), [2025 6월 12번](examples/reference/2025-JUN-chem1-Q12-F01.figure.json), [2025 9월 10번](examples/reference/2025-SEP-chem1-Q10-F02.figure.json), [2025 9월 17번](examples/reference/2025-SEP-chem1-Q17-F01.figure.json), [2026 수능 9번](examples/reference/2026-CSAT-chem1-Q09-F01.figure.json), [2026 수능 13번](examples/reference/2026-CSAT-chem1-Q13-F02.figure.json), [2026 6월 6번](examples/reference/2026-JUN-chem1-Q06-F01.figure.json), [2026 6월 12번](examples/reference/2026-JUN-chem1-Q12-F01.figure.json), [2026 9월 6번](examples/reference/2026-SEP-chem1-Q06-F01.figure.json), [2026 9월 15번](examples/reference/2026-SEP-chem1-Q15-F01.figure.json), [2027 수능 13번](examples/reference/2027-CSAT-chem1-Q13-F02.figure.json), [2027 수능 16번](examples/reference/2027-CSAT-chem1-Q16-F01.figure.json), [2027 6월 13번](examples/reference/2027-JUN-chem1-Q13-F01.figure.json), [2027 9월 18번](examples/reference/2027-SEP-chem1-Q18-F01.figure.json) |
| 화학Ⅱ (2건) | [2024 수능 9번](examples/reference/2024-CSAT-chem2-Q09-F01.figure.json), [2024 9월 12번](examples/reference/2024-SEP-chem2-Q12-F01.figure.json) |
| 지구과학Ⅰ (12건) | [2023 6월 20번](examples/reference/2023-JUN-earth1-Q20-F02.figure.json), [2023 9월 6번](examples/reference/2023-SEP-earth1-Q06-F01.figure.json), [2024 수능 17번](examples/reference/2024-CSAT-earth1-Q17-F01.figure.json), [2024 6월 18번](examples/reference/2024-JUN-earth1-Q18-F02.figure.json), [2024 6월 20번](examples/reference/2024-JUN-earth1-Q20-F01.figure.json), [2024 9월 17번](examples/reference/2024-SEP-earth1-Q17-F02.figure.json), [2024 9월 19번](examples/reference/2024-SEP-earth1-Q19-F01.figure.json), [2025 수능 11번](examples/reference/2025-CSAT-earth1-Q11-F02.figure.json), [2026 수능 5번](examples/reference/2026-CSAT-earth1-Q05-F02.figure.json), [2027 수능 5번](examples/reference/2027-CSAT-earth1-Q05-F01.figure.json), [2027 수능 9번](examples/reference/2027-CSAT-earth1-Q09-F02.figure.json), [2027 9월 12번](examples/reference/2027-SEP-earth1-Q12-F01.figure.json) |
| 지구과학Ⅱ (4건) | [2024 수능 5번](examples/reference/2024-CSAT-earth2-Q05-F02.figure.json), [2026 6월 4번](examples/reference/2026-JUN-earth2-Q04-F01.figure.json), [2026 6월 7번](examples/reference/2026-JUN-earth2-Q07-F01.figure.json), [2027 6월 20번](examples/reference/2027-JUN-earth2-Q20-F02.figure.json) |
| 생명과학Ⅰ (17건) | [2023 수능 18번](examples/reference/2023-CSAT-biology1-Q18-F02.figure.json), [2023 9월 20번](examples/reference/2023-SEP-biology1-Q20-F01.figure.json), [2024 수능 5번](examples/reference/2024-CSAT-biology1-Q05-F02.figure.json), [2025 수능 2번](examples/reference/2025-CSAT-biology1-Q02-F02.figure.json), [2025 수능 4번](examples/reference/2025-CSAT-biology1-Q04-F01.figure.json), [2025 9월 4번](examples/reference/2025-SEP-biology1-Q04-F01.figure.json), [2025 9월 12번](examples/reference/2025-SEP-biology1-Q12-F02.figure.json), [2026 수능 7번](examples/reference/2026-CSAT-biology1-Q07-F01.figure.json), [2026 수능 20번](examples/reference/2026-CSAT-biology1-Q20-F01.figure.json), [2026 9월 2번](examples/reference/2026-SEP-biology1-Q02-F01.figure.json), [2026 9월 5번](examples/reference/2026-SEP-biology1-Q05-F01.figure.json), [2026 9월 9번](examples/reference/2026-SEP-biology1-Q09-F01.figure.json), [2027 수능 6번](examples/reference/2027-CSAT-biology1-Q06-F01.figure.json), [2027 수능 11번](examples/reference/2027-CSAT-biology1-Q11-F01.figure.json), [2027 9월 8번](examples/reference/2027-SEP-biology1-Q08-F01.figure.json), [2027 9월 11번](examples/reference/2027-SEP-biology1-Q11-F01.figure.json), [2027 9월 18번](examples/reference/2027-SEP-biology1-Q18-F02.figure.json) |
| 경제 (12건) | [2023 수능 7번](examples/reference/2023-CSAT-kyungje-Q07-F01.figure.json), [2023 9월 11번](examples/reference/2023-SEP-kyungje-Q11-F01.figure.json), [2025 수능 15번](examples/reference/2025-CSAT-kyungje-Q15-F01.figure.json), [2025 9월 8번](examples/reference/2025-SEP-kyungje-Q08-F01.figure.json), [2026 수능 7번](examples/reference/2026-CSAT-kyungje-Q07-F01.figure.json), [2026 수능 19번](examples/reference/2026-CSAT-kyungje-Q19-F01.figure.json), [2026 6월 9번](examples/reference/2026-JUN-kyungje-Q09-F01.figure.json), [2026 9월 10번](examples/reference/2026-SEP-kyungje-Q10-F01.figure.json), [2027 수능 9번](examples/reference/2027-CSAT-kyungje-Q09-F01.figure.json), [2027 6월 6번](examples/reference/2027-JUN-kyungje-Q06-F01.figure.json), [2027 6월 9번](examples/reference/2027-JUN-kyungje-Q09-F01.figure.json), [2027 6월 12번](examples/reference/2027-JUN-kyungje-Q12-F01.figure.json) |
| 동아시아사 (6건) | [2025 수능 18번](examples/reference/2025-CSAT-dongasa-Q18-F02.figure.json), [2025 6월 2번](examples/reference/2025-JUN-dongasa-Q02-F01.figure.json), [2025 9월 9번](examples/reference/2025-SEP-dongasa-Q09-F01.figure.json), [2026 수능 7번](examples/reference/2026-CSAT-dongasa-Q07-F01.figure.json), [2026 6월 20번](examples/reference/2026-JUN-dongasa-Q20-F02.figure.json), [2026 9월 6번](examples/reference/2026-SEP-dongasa-Q06-F02.figure.json) |
| 세계사 (2건) | [2023 수능 13번](examples/reference/2023-CSAT-segyesa-Q13-F01.figure.json), [2025 9월 18번](examples/reference/2025-SEP-segyesa-Q18-F01.figure.json) |
| 윤리와 사상 (4건) | [2023 수능 6번](examples/reference/2023-CSAT-yulli-Q06-F01.figure.json), [2023 6월 19번](examples/reference/2023-JUN-yulli-Q19-F01.figure.json), [2024 수능 20번](examples/reference/2024-CSAT-yulli-Q20-F01.figure.json), [2025 6월 16번](examples/reference/2025-JUN-yulli-Q16-F01.figure.json) |
| 생활과 윤리 (10건) | [2023 수능 10번](examples/reference/2023-CSAT-saengwun-Q10-F01.figure.json), [2023 수능 20번](examples/reference/2023-CSAT-saengwun-Q20-F01.figure.json), [2023 6월 20번](examples/reference/2023-JUN-saengwun-Q20-F01.figure.json), [2023 9월 18번](examples/reference/2023-SEP-saengwun-Q18-F01.figure.json), [2024 6월 15번](examples/reference/2024-JUN-saengwun-Q15-F01.figure.json), [2024 6월 20번](examples/reference/2024-JUN-saengwun-Q20-F01.figure.json), [2025 수능 9번](examples/reference/2025-CSAT-saengwun-Q09-F01.figure.json), [2025 6월 13번](examples/reference/2025-JUN-saengwun-Q13-F01.figure.json), [2025 9월 15번](examples/reference/2025-SEP-saengwun-Q15-F01.figure.json), [2027 수능 11번](examples/reference/2027-CSAT-saengwun-Q11-F01.figure.json) |

### 추가 기출 150건

과학탐구 80건과 사회탐구 70건이다. 문항 링크는 원자료와 표식 정의를 담은 JSON을 연다. 같은 폴더의 SVG에서 인쇄 배치를 확인할 수 있다.

| 과목 | 기출 문항 |
|---|---|
| 물리학Ⅰ (7건) | [2024 수능 17번](examples/reference/2024-CSAT-physics1-Q17-F04.figure.json), [2024 9월 13번](examples/reference/2024-SEP-physics1-Q13-F02.figure.json), [2025 수능 10번](examples/reference/2025-CSAT-physics1-Q10-F03.figure.json), [2025 9월 18번](examples/reference/2025-SEP-physics1-Q18-F02.figure.json), [2026 6월 18번](examples/reference/2026-JUN-physics1-Q18-F02.figure.json), [2027 수능 14번](examples/reference/2027-CSAT-physics1-Q14-F02.figure.json), [2027 수능 17번](examples/reference/2027-CSAT-physics1-Q17-F02.figure.json) |
| 물리학Ⅱ (6건) | [2023 6월 15번](examples/reference/2023-JUN-physics2-Q15-F02.figure.json), [2023 9월 16번](examples/reference/2023-SEP-physics2-Q16-F02.figure.json), [2024 수능 17번](examples/reference/2024-CSAT-physics2-Q17-F02.figure.json), [2024 6월 19번](examples/reference/2024-JUN-physics2-Q19-F02.figure.json), [2025 수능 17번](examples/reference/2025-CSAT-physics2-Q17-F02.figure.json), [2027 6월 11번](examples/reference/2027-JUN-physics2-Q11-F03.figure.json) |
| 화학Ⅰ (19건) | [2023 수능 3번](examples/reference/2023-CSAT-chem1-Q03-F01.figure.json), [2023 6월 3번](examples/reference/2023-JUN-chem1-Q03-F02.figure.json), [2023 6월 5번](examples/reference/2023-JUN-chem1-Q05-F01.figure.json), [2023 9월 3번](examples/reference/2023-SEP-chem1-Q03-F01.figure.json), [2024 수능 5번](examples/reference/2024-CSAT-chem1-Q05-F01.figure.json), [2024 수능 7번](examples/reference/2024-CSAT-chem1-Q07-F01.figure.json), [2024 6월 2번](examples/reference/2024-JUN-chem1-Q02-F01.figure.json), [2024 6월 11번](examples/reference/2024-JUN-chem1-Q11-F01.figure.json), [2024 9월 6번](examples/reference/2024-SEP-chem1-Q06-F01.figure.json), [2025 수능 2번](examples/reference/2025-CSAT-chem1-Q02-F01.figure.json), [2025 수능 6번](examples/reference/2025-CSAT-chem1-Q06-F01.figure.json), [2025 6월 7번](examples/reference/2025-JUN-chem1-Q07-F01.figure.json), [2025 9월 11번](examples/reference/2025-SEP-chem1-Q11-F01.figure.json), [2026 수능 3번](examples/reference/2026-CSAT-chem1-Q03-F01.figure.json), [2026 수능 6번](examples/reference/2026-CSAT-chem1-Q06-F01.figure.json), [2026 9월 2번](examples/reference/2026-SEP-chem1-Q02-F01.figure.json), [2026 9월 3번](examples/reference/2026-SEP-chem1-Q03-F01.figure.json), [2027 6월 2번](examples/reference/2027-JUN-chem1-Q02-F01.figure.json), [2027 6월 6번](examples/reference/2027-JUN-chem1-Q06-F01.figure.json) |
| 화학Ⅱ (8건) | [2023 수능 13번](examples/reference/2023-CSAT-chem2-Q13-F01.figure.json), [2023 6월 9번](examples/reference/2023-JUN-chem2-Q09-F01.figure.json), [2023 9월 11번](examples/reference/2023-SEP-chem2-Q11-F01.figure.json), [2024 수능 2번](examples/reference/2024-CSAT-chem2-Q02-F01.figure.json), [2024 6월 9번](examples/reference/2024-JUN-chem2-Q09-F01.figure.json), [2025 9월 5번](examples/reference/2025-SEP-chem2-Q05-F01.figure.json), [2026 수능 11번](examples/reference/2026-CSAT-chem2-Q11-F01.figure.json), [2027 수능 14번](examples/reference/2027-CSAT-chem2-Q14-F01.figure.json) |
| 생명과학Ⅰ (14건) | [2023 수능 13번](examples/reference/2023-CSAT-biology1-Q13-F01.figure.json), [2023 6월 10번](examples/reference/2023-JUN-biology1-Q10-F01.figure.json), [2024 수능 12번](examples/reference/2024-CSAT-biology1-Q12-F01.figure.json), [2024 6월 15번](examples/reference/2024-JUN-biology1-Q15-F01.figure.json), [2024 9월 10번](examples/reference/2024-SEP-biology1-Q10-F02.figure.json), [2025 수능 13번](examples/reference/2025-CSAT-biology1-Q13-F01.figure.json), [2025 6월 13번](examples/reference/2025-JUN-biology1-Q13-F01.figure.json), [2025 9월 11번](examples/reference/2025-SEP-biology1-Q11-F01.figure.json), [2026 수능 15번](examples/reference/2026-CSAT-biology1-Q15-F01.figure.json), [2026 6월 15번](examples/reference/2026-JUN-biology1-Q15-F01.figure.json), [2026 9월 14번](examples/reference/2026-SEP-biology1-Q14-F01.figure.json), [2027 수능 15번](examples/reference/2027-CSAT-biology1-Q15-F01.figure.json), [2027 6월 19번](examples/reference/2027-JUN-biology1-Q19-F01.figure.json), [2027 9월 9번](examples/reference/2027-SEP-biology1-Q09-F01.figure.json) |
| 생명과학Ⅱ (15건) | [2023 수능 14번](examples/reference/2023-CSAT-biology2-Q14-F01.figure.json), [2023 6월 16번](examples/reference/2023-JUN-biology2-Q16-F01.figure.json), [2024 수능 19번](examples/reference/2024-CSAT-biology2-Q19-F01.figure.json), [2024 9월 14번](examples/reference/2024-SEP-biology2-Q14-F01.figure.json), [2025 수능 14번](examples/reference/2025-CSAT-biology2-Q14-F01.figure.json), [2025 수능 15번](examples/reference/2025-CSAT-biology2-Q15-F01.figure.json), [2025 9월 9번](examples/reference/2025-SEP-biology2-Q09-F01.figure.json), [2025 9월 12번](examples/reference/2025-SEP-biology2-Q12-F02.figure.json), [2026 수능 13번](examples/reference/2026-CSAT-biology2-Q13-F01.figure.json), [2026 9월 12번](examples/reference/2026-SEP-biology2-Q12-F01.figure.json), [2026 9월 15번](examples/reference/2026-SEP-biology2-Q15-F01.figure.json), [2027 수능 17번](examples/reference/2027-CSAT-biology2-Q17-F01.figure.json), [2027 6월 15번](examples/reference/2027-JUN-biology2-Q15-F01.figure.json), [2027 9월 14번](examples/reference/2027-SEP-biology2-Q14-F01.figure.json), [2027 9월 16번](examples/reference/2027-SEP-biology2-Q16-F01.figure.json) |
| 지구과학Ⅰ (9건) | [2023 6월 12번](examples/reference/2023-JUN-earth1-Q12-F02.figure.json), [2023 9월 9번](examples/reference/2023-SEP-earth1-Q09-F02.figure.json), [2023 9월 16번](examples/reference/2023-SEP-earth1-Q16-F02.figure.json), [2024 9월 6번](examples/reference/2024-SEP-earth1-Q06-F01.figure.json), [2025 수능 3번](examples/reference/2025-CSAT-earth1-Q03-F01.figure.json), [2025 6월 6번](examples/reference/2025-JUN-earth1-Q06-F01.figure.json), [2025 9월 20번](examples/reference/2025-SEP-earth1-Q20-F01.figure.json), [2027 수능 6번](examples/reference/2027-CSAT-earth1-Q06-F02.figure.json), [2027 9월 18번](examples/reference/2027-SEP-earth1-Q18-F02.figure.json) |
| 지구과학Ⅱ (2건) | [2026 수능 8번](examples/reference/2026-CSAT-earth2-Q08-F01.figure.json), [2027 9월 17번](examples/reference/2027-SEP-earth2-Q17-F01.figure.json) |
| 한국지리 (9건) | [2023 수능 10번](examples/reference/2023-CSAT-hangukji-Q10-F01.figure.json), [2023 수능 13번](examples/reference/2023-CSAT-hangukji-Q13-F01.figure.json), [2023 6월 7번](examples/reference/2023-JUN-hangukji-Q07-F01.figure.json), [2023 6월 13번](examples/reference/2023-JUN-hangukji-Q13-F01.figure.json), [2023 9월 6번](examples/reference/2023-SEP-hangukji-Q06-F01.figure.json), [2023 9월 16번](examples/reference/2023-SEP-hangukji-Q16-F01.figure.json), [2024 6월 18번](examples/reference/2024-JUN-hangukji-Q18-F01.figure.json), [2025 9월 18번](examples/reference/2025-SEP-hangukji-Q18-F01.figure.json), [2025 9월 20번](examples/reference/2025-SEP-hangukji-Q20-F01.figure.json) |
| 세계지리 (18건) | [2023 수능 10번](examples/reference/2023-CSAT-segyeji-Q10-F01.figure.json), [2023 6월 5번](examples/reference/2023-JUN-segyeji-Q05-F01.figure.json), [2023 6월 10번](examples/reference/2023-JUN-segyeji-Q10-F01.figure.json), [2023 9월 12번](examples/reference/2023-SEP-segyeji-Q12-F01.figure.json), [2024 수능 14번](examples/reference/2024-CSAT-segyeji-Q14-F01.figure.json), [2024 6월 10번](examples/reference/2024-JUN-segyeji-Q10-F01.figure.json), [2024 6월 11번](examples/reference/2024-JUN-segyeji-Q11-F01.figure.json), [2024 9월 7번](examples/reference/2024-SEP-segyeji-Q07-F01.figure.json), [2025 수능 12번](examples/reference/2025-CSAT-segyeji-Q12-F01.figure.json), [2025 9월 17번](examples/reference/2025-SEP-segyeji-Q17-F01.figure.json), [2026 수능 5번](examples/reference/2026-CSAT-segyeji-Q05-F01.figure.json), [2026 9월 8번](examples/reference/2026-SEP-segyeji-Q08-F01.figure.json), [2026 9월 15번](examples/reference/2026-SEP-segyeji-Q15-F01.figure.json), [2027 수능 3번](examples/reference/2027-CSAT-segyeji-Q03-F01.figure.json), [2027 수능 12번](examples/reference/2027-CSAT-segyeji-Q12-F01.figure.json), [2027 6월 5번](examples/reference/2027-JUN-segyeji-Q05-F01.figure.json), [2027 6월 7번](examples/reference/2027-JUN-segyeji-Q07-F01.figure.json), [2027 9월 10번](examples/reference/2027-SEP-segyeji-Q10-F01.figure.json) |
| 사회·문화 (3건) | [2023 9월 10번](examples/reference/2023-SEP-sahoe-Q10-F01.figure.json), [2025 9월 10번](examples/reference/2025-SEP-sahoe-Q10-F01.figure.json), [2027 9월 10번](examples/reference/2027-SEP-sahoe-Q10-F01.figure.json) |
| 경제 (6건) | [2024 6월 14번](examples/reference/2024-JUN-kyungje-Q14-F01.figure.json), [2024 9월 19번](examples/reference/2024-SEP-kyungje-Q19-F01.figure.json), [2025 수능 7번](examples/reference/2025-CSAT-kyungje-Q07-F01.figure.json), [2025 수능 20번](examples/reference/2025-CSAT-kyungje-Q20-F01.figure.json), [2026 6월 17번](examples/reference/2026-JUN-kyungje-Q17-F01.figure.json), [2027 수능 4번](examples/reference/2027-CSAT-kyungje-Q04-F01.figure.json) |
| 생활과 윤리 (22건) | [2023 수능 19번](examples/reference/2023-CSAT-saengwun-Q19-F01.figure.json), [2023 6월 10번](examples/reference/2023-JUN-saengwun-Q10-F01.figure.json), [2023 6월 19번](examples/reference/2023-JUN-saengwun-Q19-F01.figure.json), [2023 9월 10번](examples/reference/2023-SEP-saengwun-Q10-F01.figure.json), [2024 수능 4번](examples/reference/2024-CSAT-saengwun-Q04-F01.figure.json), [2024 수능 15번](examples/reference/2024-CSAT-saengwun-Q15-F01.figure.json), [2024 6월 9번](examples/reference/2024-JUN-saengwun-Q09-F01.figure.json), [2024 9월 5번](examples/reference/2024-SEP-saengwun-Q05-F01.figure.json), [2024 9월 10번](examples/reference/2024-SEP-saengwun-Q10-F01.figure.json), [2024 9월 20번](examples/reference/2024-SEP-saengwun-Q20-F01.figure.json), [2025 수능 7번](examples/reference/2025-CSAT-saengwun-Q07-F01.figure.json), [2025 6월 2번](examples/reference/2025-JUN-saengwun-Q02-F01.figure.json), [2025 6월 9번](examples/reference/2025-JUN-saengwun-Q09-F01.figure.json), [2025 9월 7번](examples/reference/2025-SEP-saengwun-Q07-F01.figure.json), [2025 9월 20번](examples/reference/2025-SEP-saengwun-Q20-F01.figure.json), [2026 수능 7번](examples/reference/2026-CSAT-saengwun-Q07-F01.figure.json), [2026 6월 10번](examples/reference/2026-JUN-saengwun-Q10-F01.figure.json), [2026 6월 18번](examples/reference/2026-JUN-saengwun-Q18-F01.figure.json), [2026 9월 5번](examples/reference/2026-SEP-saengwun-Q05-F01.figure.json), [2026 9월 14번](examples/reference/2026-SEP-saengwun-Q14-F01.figure.json), [2026 9월 19번](examples/reference/2026-SEP-saengwun-Q19-F01.figure.json), [2027 9월 11번](examples/reference/2027-SEP-saengwun-Q11-F01.figure.json) |
| 윤리와 사상 (12건) | [2023 수능 19번](examples/reference/2023-CSAT-yulli-Q19-F01.figure.json), [2023 9월 5번](examples/reference/2023-SEP-yulli-Q05-F01.figure.json), [2024 6월 8번](examples/reference/2024-JUN-yulli-Q08-F01.figure.json), [2024 6월 9번](examples/reference/2024-JUN-yulli-Q09-F01.figure.json), [2024 9월 20번](examples/reference/2024-SEP-yulli-Q20-F01.figure.json), [2025 수능 2번](examples/reference/2025-CSAT-yulli-Q02-F01.figure.json), [2025 수능 6번](examples/reference/2025-CSAT-yulli-Q06-F01.figure.json), [2025 수능 20번](examples/reference/2025-CSAT-yulli-Q20-F01.figure.json), [2025 6월 7번](examples/reference/2025-JUN-yulli-Q07-F01.figure.json), [2025 9월 20번](examples/reference/2025-SEP-yulli-Q20-F01.figure.json), [2026 6월 11번](examples/reference/2026-JUN-yulli-Q11-F01.figure.json), [2026 6월 20번](examples/reference/2026-JUN-yulli-Q20-F01.figure.json) |

### 추가 기출 300건

과학탐구 109건, 사회탐구 191건이다. 수능 100건, 6월 모의평가 98건, 9월 모의평가 102건이며 같은 시험·과목·문항의 다른 도판은 중복 집계하지 않았다. 파일명 끝의 F와 T는 원본 자료의 그림·표 식별자다. 원본 지면의 일부만 잘린 경우 잘린 흔적이나 장식보다 내용과 배치를 우선했다. 빗금의 위상, 손글씨의 자간 등은 원본과 차이가 있다.

<details>
<summary>과목별 JSON 300건 보기</summary>

| 과목 | 기출 문항 |
|---|---|
| 물리학Ⅰ (14건) | [2023 수능 16번](examples/reference/2023-CSAT-physics1-Q16-F02.figure.json), [2023 9월 13번](examples/reference/2023-SEP-physics1-Q13-F02.figure.json), [2024 수능 14번](examples/reference/2024-CSAT-physics1-Q14-F03.figure.json), [2024 6월 13번](examples/reference/2024-JUN-physics1-Q13-F02.figure.json), [2024 6월 17번](examples/reference/2024-JUN-physics1-Q17-F01.figure.json), [2024 6월 19번](examples/reference/2024-JUN-physics1-Q19-F02.figure.json), [2024 9월 16번](examples/reference/2024-SEP-physics1-Q16-F02.figure.json), [2025 6월 13번](examples/reference/2025-JUN-physics1-Q13-F01.figure.json), [2025 9월 14번](examples/reference/2025-SEP-physics1-Q14-F01.figure.json), [2026 6월 15번](examples/reference/2026-JUN-physics1-Q15-F01.figure.json), [2026 6월 17번](examples/reference/2026-JUN-physics1-Q17-F02.figure.json), [2026 9월 13번](examples/reference/2026-SEP-physics1-Q13-F01.figure.json), [2027 6월 15번](examples/reference/2027-JUN-physics1-Q15-F02.figure.json), [2027 6월 18번](examples/reference/2027-JUN-physics1-Q18-F02.figure.json) |
| 물리학Ⅱ (13건) | [2023 수능 4번](examples/reference/2023-CSAT-physics2-Q04-F02.figure.json), [2023 수능 10번](examples/reference/2023-CSAT-physics2-Q10-F02.figure.json), [2023 수능 17번](examples/reference/2023-CSAT-physics2-Q17-F02.figure.json), [2023 6월 16번](examples/reference/2023-JUN-physics2-Q16-F02.figure.json), [2024 수능 10번](examples/reference/2024-CSAT-physics2-Q10-F02.figure.json), [2024 수능 20번](examples/reference/2024-CSAT-physics2-Q20-F02.figure.json), [2024 6월 5번](examples/reference/2024-JUN-physics2-Q05-F02.figure.json), [2024 6월 6번](examples/reference/2024-JUN-physics2-Q06-F02.figure.json), [2026 수능 15번](examples/reference/2026-CSAT-physics2-Q15-F02.figure.json), [2026 6월 9번](examples/reference/2026-JUN-physics2-Q09-F02.figure.json), [2026 6월 12번](examples/reference/2026-JUN-physics2-Q12-F02.figure.json), [2027 6월 14번](examples/reference/2027-JUN-physics2-Q14-F02.figure.json), [2027 9월 13번](examples/reference/2027-SEP-physics2-Q13-F02.figure.json) |
| 화학Ⅰ (20건) | [2023 수능 7번](examples/reference/2023-CSAT-chem1-Q07-F01.figure.json), [2023 수능 11번](examples/reference/2023-CSAT-chem1-Q11-F01.figure.json), [2023 6월 2번](examples/reference/2023-JUN-chem1-Q02-F01.figure.json), [2023 6월 19번](examples/reference/2023-JUN-chem1-Q19-F01.figure.json), [2023 9월 2번](examples/reference/2023-SEP-chem1-Q02-F01.figure.json), [2024 수능 4번](examples/reference/2024-CSAT-chem1-Q04-F01.figure.json), [2024 6월 13번](examples/reference/2024-JUN-chem1-Q13-F01.figure.json), [2024 6월 17번](examples/reference/2024-JUN-chem1-Q17-F01.figure.json), [2024 9월 5번](examples/reference/2024-SEP-chem1-Q05-F01.figure.json), [2025 수능 12번](examples/reference/2025-CSAT-chem1-Q12-F01.figure.json), [2025 9월 6번](examples/reference/2025-SEP-chem1-Q06-F02.figure.json), [2026 수능 5번](examples/reference/2026-CSAT-chem1-Q05-F01.figure.json), [2026 6월 7번](examples/reference/2026-JUN-chem1-Q07-F01.figure.json), [2026 6월 9번](examples/reference/2026-JUN-chem1-Q09-F01.figure.json), [2026 9월 11번](examples/reference/2026-SEP-chem1-Q11-F01.figure.json), [2026 9월 14번](examples/reference/2026-SEP-chem1-Q14-F01.figure.json), [2027 6월 5번](examples/reference/2027-JUN-chem1-Q05-F01.figure.json), [2027 6월 15번](examples/reference/2027-JUN-chem1-Q15-F01.figure.json), [2027 6월 16번](examples/reference/2027-JUN-chem1-Q16-F01.figure.json), [2027 9월 8번](examples/reference/2027-SEP-chem1-Q08-F01.figure.json) |
| 화학Ⅱ (23건) | [2023 6월 8번](examples/reference/2023-JUN-chem2-Q08-F01.figure.json), [2023 9월 10번](examples/reference/2023-SEP-chem2-Q10-F01.figure.json), [2024 6월 2번](examples/reference/2024-JUN-chem2-Q02-F01.figure.json), [2024 6월 10번](examples/reference/2024-JUN-chem2-Q10-F01.figure.json), [2024 6월 18번](examples/reference/2024-JUN-chem2-Q18-F02.figure.json), [2024 9월 6번](examples/reference/2024-SEP-chem2-Q06-F01.figure.json), [2024 9월 8번](examples/reference/2024-SEP-chem2-Q08-F02.figure.json), [2024 9월 13번](examples/reference/2024-SEP-chem2-Q13-F01.figure.json), [2024 9월 14번](examples/reference/2024-SEP-chem2-Q14-F01.figure.json), [2025 수능 11번](examples/reference/2025-CSAT-chem2-Q11-F01.figure.json), [2025 6월 5번](examples/reference/2025-JUN-chem2-Q05-F01.figure.json), [2025 6월 14번](examples/reference/2025-JUN-chem2-Q14-F01.figure.json), [2025 9월 8번](examples/reference/2025-SEP-chem2-Q08-F02.figure.json), [2025 9월 10번](examples/reference/2025-SEP-chem2-Q10-F01.figure.json), [2025 9월 16번](examples/reference/2025-SEP-chem2-Q16-F01.figure.json), [2026 수능 6번](examples/reference/2026-CSAT-chem2-Q06-F01.figure.json), [2026 수능 7번](examples/reference/2026-CSAT-chem2-Q07-F02.figure.json), [2026 수능 8번](examples/reference/2026-CSAT-chem2-Q08-F01.figure.json), [2026 수능 13번](examples/reference/2026-CSAT-chem2-Q13-F02.figure.json), [2026 9월 11번](examples/reference/2026-SEP-chem2-Q11-F01.figure.json), [2027 수능 10번](examples/reference/2027-CSAT-chem2-Q10-F01.figure.json), [2027 6월 3번](examples/reference/2027-JUN-chem2-Q03-F01.figure.json), [2027 6월 17번](examples/reference/2027-JUN-chem2-Q17-F01.figure.json) |
| 생명과학Ⅰ (15건) | [2023 수능 15번](examples/reference/2023-CSAT-biology1-Q15-F02.figure.json), [2023 6월 11번](examples/reference/2023-JUN-biology1-Q11-F02.figure.json), [2023 9월 15번](examples/reference/2023-SEP-biology1-Q15-F02.figure.json), [2024 수능 10번](examples/reference/2024-CSAT-biology1-Q10-F02.figure.json), [2024 6월 7번](examples/reference/2024-JUN-biology1-Q07-F01.figure.json), [2024 6월 11번](examples/reference/2024-JUN-biology1-Q11-F01.figure.json), [2024 9월 12번](examples/reference/2024-SEP-biology1-Q12-F02.figure.json), [2025 수능 12번](examples/reference/2025-CSAT-biology1-Q12-F02.figure.json), [2025 6월 15번](examples/reference/2025-JUN-biology1-Q15-F02.figure.json), [2025 9월 9번](examples/reference/2025-SEP-biology1-Q09-F02.figure.json), [2025 9월 10번](examples/reference/2025-SEP-biology1-Q10-F02.figure.json), [2026 수능 13번](examples/reference/2026-CSAT-biology1-Q13-F02.figure.json), [2026 6월 13번](examples/reference/2026-JUN-biology1-Q13-F02.figure.json), [2027 수능 13번](examples/reference/2027-CSAT-biology1-Q13-F02.figure.json), [2027 6월 13번](examples/reference/2027-JUN-biology1-Q13-F02.figure.json) |
| 생명과학Ⅱ (1건) | [2026 수능 6번](examples/reference/2026-CSAT-biology2-Q06-F01.figure.json) |
| 지구과학Ⅰ (14건) | [2023 수능 19번](examples/reference/2023-CSAT-earth1-Q19-F03.figure.json), [2024 수능 14번](examples/reference/2024-CSAT-earth1-Q14-F01.figure.json), [2024 6월 16번](examples/reference/2024-JUN-earth1-Q16-F01.figure.json), [2024 9월 2번](examples/reference/2024-SEP-earth1-Q02-F01.figure.json), [2025 수능 16번](examples/reference/2025-CSAT-earth1-Q16-F02.figure.json), [2025 수능 19번](examples/reference/2025-CSAT-earth1-Q19-F02.figure.json), [2025 6월 7번](examples/reference/2025-JUN-earth1-Q07-F02.figure.json), [2026 수능 18번](examples/reference/2026-CSAT-earth1-Q18-F01.figure.json), [2026 6월 20번](examples/reference/2026-JUN-earth1-Q20-F01.figure.json), [2026 9월 12번](examples/reference/2026-SEP-earth1-Q12-F02.figure.json), [2026 9월 15번](examples/reference/2026-SEP-earth1-Q15-F01.figure.json), [2026 9월 19번](examples/reference/2026-SEP-earth1-Q19-F01.figure.json), [2027 수능 16번](examples/reference/2027-CSAT-earth1-Q16-F02.figure.json), [2027 수능 18번](examples/reference/2027-CSAT-earth1-Q18-F01.figure.json) |
| 지구과학Ⅱ (9건) | [2023 수능 20번](examples/reference/2023-CSAT-earth2-Q20-F01.figure.json), [2023 6월 1번](examples/reference/2023-JUN-earth2-Q01-F01.figure.json), [2024 6월 12번](examples/reference/2024-JUN-earth2-Q12-F02.figure.json), [2025 9월 20번](examples/reference/2025-SEP-earth2-Q20-F01.figure.json), [2026 수능 5번](examples/reference/2026-CSAT-earth2-Q05-F01.figure.json), [2026 6월 6번](examples/reference/2026-JUN-earth2-Q06-F02.figure.json), [2027 수능 10번](examples/reference/2027-CSAT-earth2-Q10-F02.figure.json), [2027 수능 14번](examples/reference/2027-CSAT-earth2-Q14-F02.figure.json), [2027 9월 8번](examples/reference/2027-SEP-earth2-Q08-F01.figure.json) |
| 경제 (115건) | [2023 수능 3번](examples/reference/2023-CSAT-kyungje-Q03-T01.figure.json), [2023 수능 8번](examples/reference/2023-CSAT-kyungje-Q08-T01.figure.json), [2023 수능 9번](examples/reference/2023-CSAT-kyungje-Q09-T01.figure.json), [2023 수능 10번](examples/reference/2023-CSAT-kyungje-Q10-T01.figure.json), [2023 수능 12번](examples/reference/2023-CSAT-kyungje-Q12-T01.figure.json), [2023 수능 13번](examples/reference/2023-CSAT-kyungje-Q13-T01.figure.json), [2023 수능 16번](examples/reference/2023-CSAT-kyungje-Q16-T01.figure.json), [2023 수능 17번](examples/reference/2023-CSAT-kyungje-Q17-T01.figure.json), [2023 6월 7번](examples/reference/2023-JUN-kyungje-Q07-T01.figure.json), [2023 6월 12번](examples/reference/2023-JUN-kyungje-Q12-T01.figure.json), [2023 6월 14번](examples/reference/2023-JUN-kyungje-Q14-F01.figure.json), [2023 6월 16번](examples/reference/2023-JUN-kyungje-Q16-T01.figure.json), [2023 6월 18번](examples/reference/2023-JUN-kyungje-Q18-T01.figure.json), [2023 6월 19번](examples/reference/2023-JUN-kyungje-Q19-T01.figure.json), [2023 6월 20번](examples/reference/2023-JUN-kyungje-Q20-T01.figure.json), [2023 9월 5번](examples/reference/2023-SEP-kyungje-Q05-T01.figure.json), [2023 9월 7번](examples/reference/2023-SEP-kyungje-Q07-T01.figure.json), [2023 9월 12번](examples/reference/2023-SEP-kyungje-Q12-T01.figure.json), [2023 9월 14번](examples/reference/2023-SEP-kyungje-Q14-T01.figure.json), [2023 9월 16번](examples/reference/2023-SEP-kyungje-Q16-T01.figure.json), [2023 9월 17번](examples/reference/2023-SEP-kyungje-Q17-T01.figure.json), [2023 9월 18번](examples/reference/2023-SEP-kyungje-Q18-T01.figure.json), [2023 9월 20번](examples/reference/2023-SEP-kyungje-Q20-T01.figure.json), [2024 수능 5번](examples/reference/2024-CSAT-kyungje-Q05-T01.figure.json), [2024 수능 7번](examples/reference/2024-CSAT-kyungje-Q07-T01.figure.json), [2024 수능 8번](examples/reference/2024-CSAT-kyungje-Q08-T01.figure.json), [2024 수능 10번](examples/reference/2024-CSAT-kyungje-Q10-T01.figure.json), [2024 수능 11번](examples/reference/2024-CSAT-kyungje-Q11-T01.figure.json), [2024 수능 12번](examples/reference/2024-CSAT-kyungje-Q12-T01.figure.json), [2024 수능 15번](examples/reference/2024-CSAT-kyungje-Q15-T01.figure.json), [2024 수능 16번](examples/reference/2024-CSAT-kyungje-Q16-T01.figure.json), [2024 수능 20번](examples/reference/2024-CSAT-kyungje-Q20-T01.figure.json), [2024 6월 6번](examples/reference/2024-JUN-kyungje-Q06-T01.figure.json), [2024 6월 20번](examples/reference/2024-JUN-kyungje-Q20-T01.figure.json), [2024 9월 5번](examples/reference/2024-SEP-kyungje-Q05-T01.figure.json), [2024 9월 6번](examples/reference/2024-SEP-kyungje-Q06-T01.figure.json), [2024 9월 11번](examples/reference/2024-SEP-kyungje-Q11-T01.figure.json), [2024 9월 13번](examples/reference/2024-SEP-kyungje-Q13-T01.figure.json), [2024 9월 16번](examples/reference/2024-SEP-kyungje-Q16-F01.figure.json), [2024 9월 17번](examples/reference/2024-SEP-kyungje-Q17-T01.figure.json), [2024 9월 20번](examples/reference/2024-SEP-kyungje-Q20-T01.figure.json), [2025 수능 4번](examples/reference/2025-CSAT-kyungje-Q04-F01.figure.json), [2025 수능 5번](examples/reference/2025-CSAT-kyungje-Q05-T01.figure.json), [2025 수능 9번](examples/reference/2025-CSAT-kyungje-Q09-T01.figure.json), [2025 수능 10번](examples/reference/2025-CSAT-kyungje-Q10-T01.figure.json), [2025 수능 13번](examples/reference/2025-CSAT-kyungje-Q13-T01.figure.json), [2025 수능 17번](examples/reference/2025-CSAT-kyungje-Q17-T01.figure.json), [2025 수능 18번](examples/reference/2025-CSAT-kyungje-Q18-T01.figure.json), [2025 6월 3번](examples/reference/2025-JUN-kyungje-Q03-T01.figure.json), [2025 6월 5번](examples/reference/2025-JUN-kyungje-Q05-T01.figure.json), [2025 6월 6번](examples/reference/2025-JUN-kyungje-Q06-F01.figure.json), [2025 6월 8번](examples/reference/2025-JUN-kyungje-Q08-T01.figure.json), [2025 6월 10번](examples/reference/2025-JUN-kyungje-Q10-T01.figure.json), [2025 6월 11번](examples/reference/2025-JUN-kyungje-Q11-T01.figure.json), [2025 6월 14번](examples/reference/2025-JUN-kyungje-Q14-T01.figure.json), [2025 6월 15번](examples/reference/2025-JUN-kyungje-Q15-T01.figure.json), [2025 6월 16번](examples/reference/2025-JUN-kyungje-Q16-T01.figure.json), [2025 6월 17번](examples/reference/2025-JUN-kyungje-Q17-T01.figure.json), [2025 6월 19번](examples/reference/2025-JUN-kyungje-Q19-T01.figure.json), [2025 9월 5번](examples/reference/2025-SEP-kyungje-Q05-T01.figure.json), [2025 9월 7번](examples/reference/2025-SEP-kyungje-Q07-T01.figure.json), [2025 9월 10번](examples/reference/2025-SEP-kyungje-Q10-T01.figure.json), [2025 9월 12번](examples/reference/2025-SEP-kyungje-Q12-T01.figure.json), [2025 9월 15번](examples/reference/2025-SEP-kyungje-Q15-T01.figure.json), [2025 9월 16번](examples/reference/2025-SEP-kyungje-Q16-T01.figure.json), [2025 9월 17번](examples/reference/2025-SEP-kyungje-Q17-T01.figure.json), [2025 9월 18번](examples/reference/2025-SEP-kyungje-Q18-T01.figure.json), [2025 9월 20번](examples/reference/2025-SEP-kyungje-Q20-T01.figure.json), [2026 수능 3번](examples/reference/2026-CSAT-kyungje-Q03-T01.figure.json), [2026 수능 4번](examples/reference/2026-CSAT-kyungje-Q04-T01.figure.json), [2026 수능 8번](examples/reference/2026-CSAT-kyungje-Q08-T01.figure.json), [2026 수능 10번](examples/reference/2026-CSAT-kyungje-Q10-T01.figure.json), [2026 수능 11번](examples/reference/2026-CSAT-kyungje-Q11-T01.figure.json), [2026 수능 14번](examples/reference/2026-CSAT-kyungje-Q14-T01.figure.json), [2026 수능 15번](examples/reference/2026-CSAT-kyungje-Q15-T01.figure.json), [2026 수능 17번](examples/reference/2026-CSAT-kyungje-Q17-T01.figure.json), [2026 6월 7번](examples/reference/2026-JUN-kyungje-Q07-T01.figure.json), [2026 6월 12번](examples/reference/2026-JUN-kyungje-Q12-T01.figure.json), [2026 6월 13번](examples/reference/2026-JUN-kyungje-Q13-T01.figure.json), [2026 6월 14번](examples/reference/2026-JUN-kyungje-Q14-T01.figure.json), [2026 6월 15번](examples/reference/2026-JUN-kyungje-Q15-F01.figure.json), [2026 6월 18번](examples/reference/2026-JUN-kyungje-Q18-T01.figure.json), [2026 6월 19번](examples/reference/2026-JUN-kyungje-Q19-T01.figure.json), [2026 6월 20번](examples/reference/2026-JUN-kyungje-Q20-T01.figure.json), [2026 9월 3번](examples/reference/2026-SEP-kyungje-Q03-T01.figure.json), [2026 9월 6번](examples/reference/2026-SEP-kyungje-Q06-T01.figure.json), [2026 9월 7번](examples/reference/2026-SEP-kyungje-Q07-F01.figure.json), [2026 9월 12번](examples/reference/2026-SEP-kyungje-Q12-T01.figure.json), [2026 9월 14번](examples/reference/2026-SEP-kyungje-Q14-T01.figure.json), [2026 9월 15번](examples/reference/2026-SEP-kyungje-Q15-F01.figure.json), [2026 9월 17번](examples/reference/2026-SEP-kyungje-Q17-T01.figure.json), [2026 9월 18번](examples/reference/2026-SEP-kyungje-Q18-T01.figure.json), [2026 9월 19번](examples/reference/2026-SEP-kyungje-Q19-T01.figure.json), [2026 9월 20번](examples/reference/2026-SEP-kyungje-Q20-T01.figure.json), [2027 수능 3번](examples/reference/2027-CSAT-kyungje-Q03-T01.figure.json), [2027 수능 5번](examples/reference/2027-CSAT-kyungje-Q05-T01.figure.json), [2027 수능 12번](examples/reference/2027-CSAT-kyungje-Q12-T01.figure.json), [2027 수능 13번](examples/reference/2027-CSAT-kyungje-Q13-T01.figure.json), [2027 수능 14번](examples/reference/2027-CSAT-kyungje-Q14-T01.figure.json), [2027 수능 15번](examples/reference/2027-CSAT-kyungje-Q15-T01.figure.json), [2027 수능 18번](examples/reference/2027-CSAT-kyungje-Q18-T01.figure.json), [2027 수능 20번](examples/reference/2027-CSAT-kyungje-Q20-T01.figure.json), [2027 6월 3번](examples/reference/2027-JUN-kyungje-Q03-T01.figure.json), [2027 6월 4번](examples/reference/2027-JUN-kyungje-Q04-T01.figure.json), [2027 6월 8번](examples/reference/2027-JUN-kyungje-Q08-T01.figure.json), [2027 6월 11번](examples/reference/2027-JUN-kyungje-Q11-T01.figure.json), [2027 6월 14번](examples/reference/2027-JUN-kyungje-Q14-T01.figure.json), [2027 6월 15번](examples/reference/2027-JUN-kyungje-Q15-T01.figure.json), [2027 6월 19번](examples/reference/2027-JUN-kyungje-Q19-T01.figure.json), [2027 6월 20번](examples/reference/2027-JUN-kyungje-Q20-T01.figure.json), [2027 9월 10번](examples/reference/2027-SEP-kyungje-Q10-T01.figure.json), [2027 9월 15번](examples/reference/2027-SEP-kyungje-Q15-T01.figure.json), [2027 9월 18번](examples/reference/2027-SEP-kyungje-Q18-T01.figure.json), [2027 9월 19번](examples/reference/2027-SEP-kyungje-Q19-T01.figure.json), [2027 9월 20번](examples/reference/2027-SEP-kyungje-Q20-T01.figure.json) |
| 사회·문화 (28건) | [2023 수능 11번](examples/reference/2023-CSAT-sahoe-Q11-T01.figure.json), [2023 9월 15번](examples/reference/2023-SEP-sahoe-Q15-T01.figure.json), [2023 9월 20번](examples/reference/2023-SEP-sahoe-Q20-T01.figure.json), [2024 수능 15번](examples/reference/2024-CSAT-sahoe-Q15-T01.figure.json), [2024 9월 5번](examples/reference/2024-SEP-sahoe-Q05-T01.figure.json), [2024 9월 11번](examples/reference/2024-SEP-sahoe-Q11-T01.figure.json), [2024 9월 19번](examples/reference/2024-SEP-sahoe-Q19-T01.figure.json), [2024 9월 20번](examples/reference/2024-SEP-sahoe-Q20-T01.figure.json), [2025 수능 14번](examples/reference/2025-CSAT-sahoe-Q14-T01.figure.json), [2025 수능 20번](examples/reference/2025-CSAT-sahoe-Q20-T01.figure.json), [2025 6월 9번](examples/reference/2025-JUN-sahoe-Q09-T01.figure.json), [2025 9월 9번](examples/reference/2025-SEP-sahoe-Q09-T01.figure.json), [2025 9월 15번](examples/reference/2025-SEP-sahoe-Q15-T01.figure.json), [2025 9월 20번](examples/reference/2025-SEP-sahoe-Q20-T01.figure.json), [2026 수능 4번](examples/reference/2026-CSAT-sahoe-Q04-T01.figure.json), [2026 수능 15번](examples/reference/2026-CSAT-sahoe-Q15-T01.figure.json), [2026 6월 7번](examples/reference/2026-JUN-sahoe-Q07-F01.figure.json), [2026 6월 14번](examples/reference/2026-JUN-sahoe-Q14-T01.figure.json), [2026 9월 9번](examples/reference/2026-SEP-sahoe-Q09-T01.figure.json), [2026 9월 10번](examples/reference/2026-SEP-sahoe-Q10-T01.figure.json), [2026 9월 14번](examples/reference/2026-SEP-sahoe-Q14-T01.figure.json), [2026 9월 15번](examples/reference/2026-SEP-sahoe-Q15-T01.figure.json), [2026 9월 20번](examples/reference/2026-SEP-sahoe-Q20-T01.figure.json), [2027 수능 20번](examples/reference/2027-CSAT-sahoe-Q20-T01.figure.json), [2027 6월 15번](examples/reference/2027-JUN-sahoe-Q15-T01.figure.json), [2027 6월 20번](examples/reference/2027-JUN-sahoe-Q20-F01.figure.json), [2027 9월 15번](examples/reference/2027-SEP-sahoe-Q15-T01.figure.json), [2027 9월 20번](examples/reference/2027-SEP-sahoe-Q20-T01.figure.json) |
| 정치와 법 (20건) | [2023 수능 10번](examples/reference/2023-CSAT-jungchi-Q10-T01.figure.json), [2023 수능 15번](examples/reference/2023-CSAT-jungchi-Q15-T01.figure.json), [2023 수능 20번](examples/reference/2023-CSAT-jungchi-Q20-T02.figure.json), [2023 6월 2번](examples/reference/2023-JUN-jungchi-Q02-T01.figure.json), [2023 9월 14번](examples/reference/2023-SEP-jungchi-Q14-T01.figure.json), [2024 수능 5번](examples/reference/2024-CSAT-jungchi-Q05-T01.figure.json), [2024 수능 10번](examples/reference/2024-CSAT-jungchi-Q10-T01.figure.json), [2024 수능 20번](examples/reference/2024-CSAT-jungchi-Q20-T01.figure.json), [2024 6월 5번](examples/reference/2024-JUN-jungchi-Q05-T01.figure.json), [2024 9월 6번](examples/reference/2024-SEP-jungchi-Q06-T01.figure.json), [2024 9월 12번](examples/reference/2024-SEP-jungchi-Q12-T01.figure.json), [2025 수능 5번](examples/reference/2025-CSAT-jungchi-Q05-T01.figure.json), [2026 수능 5번](examples/reference/2026-CSAT-jungchi-Q05-F01.figure.json), [2026 6월 5번](examples/reference/2026-JUN-jungchi-Q05-T01.figure.json), [2026 6월 20번](examples/reference/2026-JUN-jungchi-Q20-T01.figure.json), [2027 수능 6번](examples/reference/2027-CSAT-jungchi-Q06-T01.figure.json), [2027 수능 9번](examples/reference/2027-CSAT-jungchi-Q09-T01.figure.json), [2027 수능 20번](examples/reference/2027-CSAT-jungchi-Q20-T01.figure.json), [2027 9월 5번](examples/reference/2027-SEP-jungchi-Q05-T01.figure.json), [2027 9월 15번](examples/reference/2027-SEP-jungchi-Q15-T01.figure.json) |
| 세계지리 (18건) | [2023 수능 15번](examples/reference/2023-CSAT-segyeji-Q15-F01.figure.json), [2023 수능 17번](examples/reference/2023-CSAT-segyeji-Q17-F01.figure.json), [2023 6월 12번](examples/reference/2023-JUN-segyeji-Q12-F01.figure.json), [2023 6월 13번](examples/reference/2023-JUN-segyeji-Q13-F01.figure.json), [2023 6월 14번](examples/reference/2023-JUN-segyeji-Q14-T01.figure.json), [2023 9월 7번](examples/reference/2023-SEP-segyeji-Q07-F01.figure.json), [2024 9월 19번](examples/reference/2024-SEP-segyeji-Q19-F01.figure.json), [2025 6월 18번](examples/reference/2025-JUN-segyeji-Q18-T01.figure.json), [2026 수능 7번](examples/reference/2026-CSAT-segyeji-Q07-F01.figure.json), [2026 수능 17번](examples/reference/2026-CSAT-segyeji-Q17-T01.figure.json), [2026 6월 15번](examples/reference/2026-JUN-segyeji-Q15-F01.figure.json), [2026 9월 11번](examples/reference/2026-SEP-segyeji-Q11-F01.figure.json), [2026 9월 20번](examples/reference/2026-SEP-segyeji-Q20-T01.figure.json), [2027 수능 6번](examples/reference/2027-CSAT-segyeji-Q06-F01.figure.json), [2027 6월 15번](examples/reference/2027-JUN-segyeji-Q15-F01.figure.json), [2027 9월 13번](examples/reference/2027-SEP-segyeji-Q13-F01.figure.json), [2027 9월 15번](examples/reference/2027-SEP-segyeji-Q15-T01.figure.json), [2027 9월 17번](examples/reference/2027-SEP-segyeji-Q17-F01.figure.json) |
| 한국지리 (10건) | [2023 수능 18번](examples/reference/2023-CSAT-hangukji-Q18-F01.figure.json), [2023 6월 20번](examples/reference/2023-JUN-hangukji-Q20-F01.figure.json), [2023 9월 2번](examples/reference/2023-SEP-hangukji-Q02-F01.figure.json), [2025 6월 16번](examples/reference/2025-JUN-hangukji-Q16-F01.figure.json), [2025 6월 17번](examples/reference/2025-JUN-hangukji-Q17-F01.figure.json), [2026 9월 16번](examples/reference/2026-SEP-hangukji-Q16-F01.figure.json), [2027 6월 10번](examples/reference/2027-JUN-hangukji-Q10-F01.figure.json), [2027 9월 6번](examples/reference/2027-SEP-hangukji-Q06-F02.figure.json), [2027 9월 11번](examples/reference/2027-SEP-hangukji-Q11-F01.figure.json), [2027 9월 18번](examples/reference/2027-SEP-hangukji-Q18-F02.figure.json) |

</details>

인쇄된 수치는 그대로 옮겼다. 수치가 생략된 막대·점·곡선은 눈금에서 읽은 근삿값을 썼고, 눈금이 없는 방사축과 파형은 상대 거리나 진폭을 기준으로 삼았다. 해당 명세의 `description`에서 판독 기준을 확인할 수 있다.

```sh
npm run check:references
npm run check:references -- --only 2027-JUN-chem1-Q07-F01
npm run check:references -- --regression
```

원본 대조에는 개발 의존성과 Fontconfig가 필요하다. `--fonts /path/to/fonts`로 대조용 PNG를 그릴 때 사용할 글꼴 파일이나 디렉터리를 지정할 수 있다. 자동 배치되는 축·범례의 폭까지 같은 조건으로 재려면 해당 글꼴을 명세가 렌더링되는 호스트에도 설치한다. 별도 지정이 없으면 설치된 글꼴 중 각 문자에 필요한 글리프가 있는 후보를 찾아 실제 파일·해시를 기록한다. 일반 SVG는 뷰어에 설치된 글꼴에 따라 외형이 달라질 수 있다.

전체 검사를 통과하면 [원본 비교 갤러리](test-results/reference/index.html)가 생성된다. 원본이나 겹쳐 보기로 전환해 글자 위치를 대조할 수 있다. 각 문항에서 배포용 SVG, 텍스트 편집용 SVG, 작성용 명세와 측정값을 열 수 있다.

각 사례의 `test-results/reference/<ID>/`에는 새로 렌더링한 SVG·PNG, 원본 쪽이 더 짙은 곳을 빨강으로, 재현본 쪽이 더 짙은 곳을 청록으로 나타낸 오버레이, 영역별 `metrics.json`이 생성된다. 두 영상의 밝기가 같으면 회색조로 보인다. 보고서에는 원본 PNG·출력 SVG·PNG와 사용한 글꼴 파일의 SHA-256도 남는다. 원본과 출력 크기가 다르면 비교를 중단한다.

| 지표 | 판독 방법 |
|---|---|
| 잉크 IoU | 회색값 192 미만인 두 잉크 마스크의 교집합을 합집합으로 나눈다. 두 마스크가 정확히 일치하면 1이다. |
| 회색조 평균 절대 오차 | 원본과 출력의 같은 위치에서 밝기 차이를 구한다. 범위는 0~255이고 작을수록 가깝다. |
| 1px 허용 경계 정밀도·재현율 | 서로의 경계가 3×3 이웃 안에 있는지 양방향으로 계산한다. 선이 한 픽셀 밀린 경우도 일치할 수 있으므로 IoU와 함께 읽는다. |

`--regression`은 각 사례에 기록한 IoU 하한으로 변화를 검사한다. 이 하한은 해당 사례와 글꼴 환경에서 교정한 회귀 기준이다. 기본 639개 기출에는 교정 당시의 글자 폭을 재현하기 위해 `AppleGothic`을 명시한 문서와 `KoPubWorldDotum`으로 지정한 범례가 있다. 등록된 글꼴이 없으면 대체 서체로 그려지므로 `metrics.json`의 `fonts`에서 실제 사용한 글꼴과 해시를 확인한다. 새 도판은 원본 위치와 관심 영역을 목록에 추가한 뒤 같은 방식으로 검사할 수 있다.

## 라이브러리 API

TypeScript에서 직접 명세를 작성할 때는 `satisfies FigureSpec`으로 표식 종류와 속성을 검사할 수 있다.

```ts
import {compileFigure, renderSVG, type FigureSpec} from "kice-figure";

const figure = {
  figureVersion: 1,
  page: {width: 100, height: 60},
  marks: [{type: "fraction", x: 12, y: 30, numerator: "거리", denominator: "시간"}]
} satisfies FigureSpec;

const vegaSpec = compileFigure(figure);
const svg = await renderSVG(vegaSpec);
const portable = await renderSVG(vegaSpec, {portable: true});
```

파일이나 API에서 읽은 JSON은 `assertFigureSchema(input)`에 넘기면 검증된 `FigureSpec`을 돌려받는다. `compileFigure`는 표준 Vega `Spec`을 반환하며, 패키지는 같은 타입을 `VegaSpec`으로도 제공한다.

편집기는 원본 `figure`를 저장한다. 컴파일 결과는 표준 Vega 도구와 교환하고, SVG는 조판에 사용한다.
