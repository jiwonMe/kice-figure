# Figure Studio 데스크톱

Windows x64·ARM64용 설치 프로그램과 macOS Intel·Apple Silicon용 Universal 앱을 제공한다. Electron 안에서 웹 편집기와 같은 소스와 기출 자료를 사용한다. 편집·기출 검색·MCP 렌더링은 로컬에서 처리한다. AI 서비스 연결과 외부 출처 링크에는 네트워크가 필요하다.

## 설치와 작업 파일

- Windows x64용 앱은 [Microsoft Store](https://apps.microsoft.com/detail/9p74d0qjkvvm?hl=ko-KR&gl=KR)에서 설치한다. ARM64용 설치 파일을 직접 빌드하려면 [패키징과 코드 서명](#패키징과-코드-서명)을 참고한다.
- macOS에서는 DMG를 열고 **Figure Studio**를 응용 프로그램 폴더로 옮긴 뒤 실행한다.
- **파일 → 열기**에서 Figure JSON, KICEDraw, DSL 파일을 여러 개 선택할 수 있다. 파일을 실행 인자로 넘기거나 macOS에서 앱 아이콘에 놓아도 된다. 일반 JSON 전체의 기본 연결 프로그램을 바꾸지 않는다.
- **⌘/Ctrl + S**로 도판을 저장한다. 앱에서 직접 연 `.figure.json`은 원래 경로에 저장한다. 새 도판, 가져온 수학 원본, 공유 사본, 복구한 초안은 처음 저장할 때 위치를 선택한다. 원본이 외부에서 변경되면 새 위치를 고르거나 저장을 취소할 수 있다.
- **⌘/Ctrl + Shift + S**로 다른 이름으로 저장하고 **⌘/Ctrl + Shift + E**로 SVG를 내보낸다. 앱 내부의 자동 저장본과 사용자가 저장한 파일은 각각 관리한다. 최근 문서와 탭 복원은 앱의 사용자 데이터에 보관된다.
- 창을 옮길 때는 상단의 **새 탭** 버튼과 **빠른 검색** 사이의 빈 곳을 드래그한다. 탭을 끌면 순서를 바꾸고 두 번 누르면 이름을 고칠 수 있다. macOS에서는 왼쪽, Windows에서는 오른쪽에 기본 창 버튼이 있다.

## ChatGPT 연결

1. **Figure Studio 메뉴 → ChatGPT 연결** 또는 **연결 → ChatGPT 연결**을 선택한다. 도판 AI의 **AI 연결 설정 → ChatGPT 계정**에서도 같은 화면을 열 수 있다.
2. **Continue with ChatGPT**를 누르면 기본 브라우저가 열린다. 계정과 요청 권한을 확인하고 로그인한 뒤 앱으로 돌아온다.
3. 사용량 안내를 확인하고 모델을 고른 다음 **연결 설정 저장**을 누른다. 로그아웃은 같은 화면에서 할 수 있다.

앱은 ChatGPT를 사용할 때 내장 연결 프로그램을 자동으로 시작하고 창이 닫히면 종료한다. 별도 다운로드, Node.js 설치, 터미널 실행이 필요 없다. 로그인과 AI 요청에는 인터넷 연결이 필요하다.

내장 프로그램은 이 기기의 `127.0.0.1`에서 사용 가능한 포트를 선택한다. 앱과 웹용 프로그램은 함께 실행할 수 있다. 로그인 정보는 앱 전용 폴더에 운영체제의 암호화 기능으로 보호해 저장한다. 웹용 프로그램에서 로그인했어도 처음에는 앱에서 따로 로그인한다. [도판 AI 사용법](assistant.md)에서 전송 범위와 사용량 안내를 확인할 수 있다.

## 로컬 MCP 사용

1. 앱을 설치할 위치로 옮긴 뒤 **연결 → 로컬 MCP 서버**를 연다. 캔버스의 **Figure Studio 메뉴**에서도 열 수 있다.
2. **연결 테스트**로 내장 서버의 도구 목록을 확인한다. 클라이언트에 맞는 JSON이나 Codex용 TOML을 복사해 기존 MCP 설정에 병합한다. 클라이언트가 필요할 때 앱의 실행 파일로 서버를 시작한다. 앱 창이 닫혀 있어도 된다.
3. **현재 도판 보내기**로 숨긴 레이어까지 포함한 JSON 사본을 공유한다. 내장 서버가 만든 도판은 새 편집 탭으로 열린다. 앱을 꺼 둔 경우에도 자동으로 실행한다. 저장만 하려면 `open: false`를 지정한다. 이미 저장한 도판은 `show_figure` 또는 **공유 폴더 새로고침** 후 파일 이름을 눌러 연다.

클라이언트에 자동 등록하지 않는다. 서버는 네트워크 포트 없이 stdio로 동작한다. 기본으로 사용자 데이터의 `MCP` 하위 폴더만 공유한다. **현재 탭 편집 허용**을 누르면 해당 탭을 읽고 수정할 수 있다. 숨긴 레이어도 전송된다. 공유 종료 또는 탭 전환으로 실시간 접근을 중단한다. 원격 모델을 연결했다면 모델에 전달되는 도구 결과의 범위도 확인한다. 기존 웹 편집기의 ChatGPT 연결 프로그램은 별도 기능이다.

도구별 입력, 한도와 독립 실행 방법은 [로컬 MCP 사용법](../desktop/MCP.md)에 정리했다.

## 소스에서 실행

Node.js 22.12 이상과 npm을 사용한다. 루트와 데스크톱의 의존성을 따로 설치한다. 첫 빌드는 KICEDraw 엔진과 Electron 등 필요한 파일을 내려받는다.

```sh
npm ci
npm run desktop:setup
npm run desktop:build
npm run desktop:start
npm run desktop:test
```

데스크톱 전용 편집기는 `dist/desktop/editor`에 생성된다. 편집기 창은 Node.js에 직접 접근할 수 없고, 사전 컴파일한 JSON 스키마와 Vega 표현식 인터프리터를 쓴다. 테스트는 임시 사용자 프로필과 샘플 파일로 진행한다. 앱 화면을 띄울 수 있는 환경이 필요하다.

MCP만 빌드하려면 두 설치 명령 뒤에 `npm run mcp:build`를 실행한다. `dist/mcp` 폴더 전체를 다른 위치로 복사해도 된다. 독립 서버에는 기본 도구 11개, 공유 폴더를 지정하면 13개, 앱 내장 서버에는 16개가 있다. `npm run mcp:test`로 화면 없이 도구와 파일 공유를 점검하고, 한 세션에서 모든 편집 가능 기출을 차례로 검증할 수 있다.

```sh
node dist/mcp/server.mjs --help
node dist/mcp/server.mjs
node dist/mcp/server.mjs --workspace "/absolute/path/to/figure-share"
```

각 서버 실행 명령은 별개로 사용한다. MCP 클라이언트에서는 절대 경로로 실행하는 편이 안전하다. npm을 쓸 때는 안내 문구가 표준 출력에 섞이지 않도록 `npm run --silent mcp`를 사용한다. 앱과 서버를 다시 빌드한 뒤에는 연결된 클라이언트에서 서버를 재시작한다.

## 패키징과 코드 서명

| 명령 | 결과 |
| --- | --- |
| `npm run desktop:mac` | macOS에서 Universal DMG를 로컬용 임시 서명으로 빌드 |
| `npm run desktop:win` | Windows x64·ARM64를 담은 서명 없는 NSIS 설치 파일 빌드 |
| `npm run desktop:mac -- --test-sign` | 키체인의 Apple Development 인증서로 앱과 DMG 서명 |
| `npm run desktop:win -- --test-sign` | 이 빌드 전용 자체 서명 인증서로 실행 파일과 설치 프로그램 서명 |
| `npm run desktop:mac -- --release` | Developer ID Application으로 서명하고 Apple 공증과 티켓 검증 수행 |
| `npm run desktop:win -- --release` | 지정한 Windows 코드 서명 인증서를 사용하고 서명 검증 수행 |

산출물은 각각 `release/local`, `release/test`, `release/signed`에 쓴다. 설치 파일 생성을 생략하려면 `--dir`을 추가한다. 빌드한 앱을 다시 패키징할 때는 `node desktop/package.mjs mac --test-sign` 또는 `node desktop/package.mjs win --test-sign`을 쓴다. 빌드는 파일을 릴리스 서비스에 게시하지 않는다. macOS의 `--release`는 공증을 위해 앱과 DMG를 Apple로 제출한다.

- **macOS**는 Xcode와 서명용 개인 키가 있는 키체인이 필요하다. 인증서가 여러 개면 `CSC_NAME`으로 이름 일부 또는 지문을 지정한다. 정식 배포에는 [Developer ID Application](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/)과 공증 자격 증명이 필요하다. `APPLE_KEYCHAIN_PROFILE`에 미리 등록한 notarytool 프로필 이름을 지정하거나, `APPLE_API_KEY`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`를 설정한다. Apple Development 서명은 로컬 테스트용이다.
- **Windows** 테스트 서명에는 OpenSSL을 사용한다. macOS에서 Windows 파일을 서명할 때는 `osslsigncode`도 설치한다. 빌드마다 90일짜리 테스트 인증서를 만들고 개인 키를 폐기한다. 공개 인증서만 설치 파일과 같은 폴더에 둔다. 이 인증서로 서명 유무를 확인할 수 있지만 공인 게시자 신뢰를 제공하지 않는다. 테스트 서명본은 OS에서 게시자 경고가 나타날 수 있다. 테스트 인증서를 시스템의 신뢰 루트로 추가할 필요가 없다.
- **Windows 정식 배포**는 Windows 인증서 저장소의 `WIN_CSC_SHA1` 또는 서명용 PFX 경로 `WIN_CSC_LINK`와 비밀번호 `WIN_CSC_KEY_PASSWORD`를 지정한다. 공개 배포에는 신뢰할 수 있는 게시자 인증서와 그에 맞는 서명 환경이 필요하다. 키와 비밀번호는 저장소에 넣지 않는다. 배포 서명 설정이 없으면 빌드를 중단한다.

서명과 무결성을 확인하려면 macOS의 `codesign --verify --deep --strict`와 `hdiutil verify`, Windows PowerShell의 `Get-AuthenticodeSignature`를 사용한다. Windows 자체 서명본은 공개 인증서 지문도 함께 비교한다.
