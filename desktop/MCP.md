# Figure Studio 로컬 MCP 서버

이 폴더를 통째로 보관한다. 서버는 표준 입력과 출력(stdio)을 사용한다. MCP 클라이언트가 서버를 실행하고 종료하며, 별도 네트워크 포트나 계정이 필요 없다. 클라이언트가 외부 AI 서비스에 보내는 요청과 도구 결과에는 해당 서비스의 설정이 적용된다.

## 연결

데스크톱 앱을 설치했다면 **연결 → 로컬 MCP 서버 → 연결 테스트**를 누른다. JSON 또는 Codex용 TOML을 선택해 설정을 복사한다. 앱 내장 서버는 별도 Node.js 설치 없이 사용할 수 있다. 앱을 다른 경로로 옮겼다면 설정을 다시 복사한다.

독립 실행용 압축 파일은 먼저 압축을 풀고 Node.js 22.12 이상을 설치한다. 클라이언트의 MCP 설정에 아래 항목을 추가하고, 실제 설치 위치에 맞게 절대 경로를 바꾼다. 이미 등록된 다른 서버는 유지한다. 터미널에서 실행하면 요청을 기다리는 동안 빈 화면으로 보인다. 버전 확인은 `node server.mjs --version`으로 할 수 있다.

```json
{
  "mcpServers": {
    "figure-studio": {
      "command": "node",
      "args": ["/Users/me/Figure Studio/mcp/server.mjs"]
    }
  }
}
```

Windows의 경로는 JSON에서 `"C:\\Users\\me\\Figure Studio\\mcp\\server.mjs"`처럼 적는다. 클라이언트가 Node.js를 찾지 못하면 `command`에도 실행 파일의 절대 경로를 적는다.

## 사진과 기출 그림을 편집 가능한 도판으로 만들기

1. 기출 번호를 알면 `search_figures`와 `get_figure`로 원본 구조를 확인한다. 검색 결과가 비슷할 뿐이라면 첨부 그림을 기준으로 작업한다.
2. `search_elements`에 보이는 구조를 입력하고 `get_element`에 반환된 `preset` 이름을 넣어 실제 편집 요소의 구조를 확인한다. 순환도는 `flowCycle`, 순서도는 `flowDiagram`, 자료표는 `table`, 전기 회로는 `circuit`으로 찾을 수 있다.
3. `create_figure`의 `elements`에 전용 요소 또는 `preset`, 중심 위치 `at`, 바꿀 속성 `set`을 넣는다. 흐름도는 노드와 연결선, 표는 행과 셀로 구성한다. 글자와 ㉠·ⓐ 같은 기호는 텍스트로 두고 반환된 PNG를 원본과 비교한다.

아래 입력은 순환도와 표를 독립적으로 편집할 수 있는 두 레이어로 만든다.

```json
{
  "page": {"width": 660, "height": 353},
  "elements": [
    {"preset": "flowCycle", "at": {"x": 160, "y": 175}},
    {"type": "table", "x": 340, "y": 100, "width": 280, "rowHeight": 40,
      "rows": [{"cells": ["구분", "값"]}, {"cells": ["㉠", "ⓐ"]}]}
  ]
}
```

공유 폴더가 없으면 도판 JSON과 미리보기만 반환한다. 공유 폴더가 있으면 새 파일을 만들고, `name`을 생략하면 이름을 자동으로 정한다. 먼저 검토만 하려면 `previewOnly: true`를 지정한다.

## 파일 공유

위 설정으로는 개인 파일에 접근할 수 없다. 공유하려면 별도 폴더 하나를 만들고 `args` 마지막에 `"--workspace"`와 해당 폴더의 절대 경로를 추가한다. 데스크톱 앱이 복사해 주는 설정에는 앱 전용 공유 폴더가 이미 들어 있다.

- `search_figures`로 기출을 찾고 `get_figure`로 편집 가능한 원문을 읽는다. 검색 예시는 `27 수능 물1 15번`, `25 6모 한지`, `기후 그래프`다.
- `figure_schema`로 문법을 조회한다. `validate_figure`로 검증하고 `compile_figure`로 Vega 6 명세를 만든다. `render_figure`는 기본으로 PNG 이미지를 반환한다. `format`을 `svg`로 지정하면 SVG 원문을 받는다.
- 공유 폴더를 지정하면 `list_figures`와 `save_figure`가 추가된다. `get_figure`는 공유 폴더 바로 아래의 일반 `.figure.json` 파일도 읽을 수 있다. 하위 폴더, 링크, 8 MiB 초과 파일은 제외된다.
- 입력은 기출 ID인 `id`, Figure v1 객체인 `figure`, 공유 파일 이름인 `file` 중 하나만 지정한다. 외부 주소의 데이터는 지원하지 않는다. 데이터는 `data.values`에 넣고 이미지는 내장 PNG·JPEG·WebP를 사용한다.
- `save_figure`에는 확장자를 제외한 이름 `name`을 지정한다. 새 `.figure.json`이나 `.svg`만 만들 수 있다. 같은 이름이 있으면 저장을 거절한다. SVG는 내보내기를 원하는 경우에 사용한다. 직접 입력한 도판이 이미지나 경로 등으로 구성되면 `validate_figure`에서 편집성 경고를 확인한다. 의도한 자유 곡선 작품을 저장할 때만 `allowPrimitives: true`를 지정한다.
- 앱 내장 서버의 `create_figure`와 `save_figure`는 새 JSON을 편집 탭으로 연다. `opened`가 참이면 앱이 열기를 확인한 것이다. `open: false`는 저장만 한다. 기존 파일을 열거나 다시 시도할 때는 `show_figure`에 `file`을 지정한다. 열린 탭은 독립적인 사본이며 원본은 유지된다. 독립 서버에서는 자동 열기 없이 저장한다.
- 도판과 출력은 각각 8 MiB 이내로 제한된다. PNG는 한 변 4,096px, 전체 800만 화소까지 지원한다. 더 큰 도판은 SVG로 요청한다.

## 첫 요청 예시

> 27 수능 물1 15번의 회로도를 찾아서 PNG로 보여 줘. 도판을 검증한 다음 공유 폴더에 ‘회로도 연습’이라는 이름으로 편집 가능한 사본을 저장해 줘.

클라이언트에서 리소스 `figure://studio/guide`를 읽어도 간단한 사용법을 볼 수 있다. 공유 폴더 밖의 초안은 자동으로 전송되지 않는다. 공유를 끝내려면 해당 복사본을 폴더에서 옮기거나 클라이언트 설정에서 `--workspace`와 다음 인자를 지운 뒤 서버를 다시 연결한다.
