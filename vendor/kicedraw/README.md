# KICEDraw Playground

[KICEDraw 1.1.2의 ClassGeo 브라우저 엔진과 고지문](https://github.com/jiwonMe/kicedraw-skills/tree/3234ae2c96a93e2a89efddda0b09a74724ac10ba/web/public/playground-engine)을 사용한다. [준비 스크립트](../../scripts/math/prepare-engine.mjs)가 빌드 전에 이 폴더의 캐시, 인접한 `kicedraw-skills` 체크아웃, 고정된 공개 버전을 차례로 확인하고 두 파일의 SHA-256을 검증한다.

공개 엔진이 내보내는 `viewport`를 사용해 인쇄와 같은 좌표계로 편집한다. 수능 프리셋에서 영문 한 글자인 축 이름은 수식 이탤릭체로, 원점은 정체로 조판한 벡터 윤곽을 사용한다.

준비할 때 아래 변경을 적용하고 각 단계의 SHA-256을 검사한다.

- 함수와 직선·원·다른 함수의 교점을 구할 때 이웃한 탐색 구간은 정확히 같은 경계를 공유한다. `(min + i * step) + step`과 `min + (i + 1) * step` 사이에서 근을 놓쳐 두 교점이 한 점으로 합쳐지는 문제를 방지한다. 마지막 구간에는 정의역의 오른쪽 끝을 쓴다. [교점 회귀 검사](../../test/math/intersection-grid.test.ts)에서 소수인 근의 위치와 순서를 확인한다.
- 엔진에 포함된 Upmath SVG 파서를 통해 인쇄용 수식을 등록할 수 있게 한다. 기존 엔진에 있는 수식이 우선한다.

저장한 DSL은 그대로 유지된다. 별도의 KICEDraw 실행기는 버전에 따라 경계 근을 다르게 계산할 수 있다.

버전을 바꾸려면 공개 빌드의 커밋과 원본 및 어댑터 적용 후 해시, 타입 선언을 함께 검토한다. `npm run math:prepare`로 동기화한 뒤 수학 예제와 출력 검사를 실행한다. `NOTICE.txt`에는 원본 엔진과 포함된 의존성의 고지문이 있다. 이 폴더에는 비공개 저장소의 소스를 복사하지 않는다.


## 기출에 쓰인 수식

[보충 수식](../../src/math/print/upmath.json)은 공개 기출·예제 중 엔진에 들어 있지 않은 식을 [Upmath](https://i.upmath.me/)로 조판한 결과다. `paths`에는 같은 모양을 한 번만 저장한다. 각 수식의 `ink`에는 `paths`의 0부터 시작하는 순번과 필요한 경우 글자의 가로·세로 위치를 저장한다. 엔진은 이를 읽어 기존 Upmath와 똑같은 경로를 만든다. 원본 SVG의 스크립트, URL, 식별자는 묶음에 넣지 않는다.

- 새 기출이나 예제를 넣고 `npm run math:formulas`를 실행한다. 기출과 작도 목록을 순회하며 엔진에서 찾을 수 없는 식만 외부 조판 서비스로 보낸다. 빌드와 테스트에서 이 수집 명령을 실행하지 않는다.
- `npm test`는 네트워크를 차단한 상태에서 기출과 예제의 수학 요소, 표 안 수식, 입체 단면 라벨과 확률 도구의 글자를 조판하고 동기·비동기 출력이 일치하는지 검사한다.
- `npm run check:references -- --math --upmath --regression`으로 인쇄 결과를 원본과 대조한 뒤 보충 수식을 커밋한다.
