# KICEDraw Playground

[공개된 ClassGeo 브라우저 엔진과 고지문](https://github.com/jiwonMe/kicedraw-skills/tree/b9f289156a3168ddbeeb92b528ed1d9475275011/web/public/playground-engine)을 사용한다. [준비 스크립트](../../scripts/math/prepare-engine.mjs)가 빌드 전에 이 폴더의 캐시, 인접한 `kicedraw-skills` 체크아웃, 고정된 공개 버전을 차례로 확인하고 두 파일의 SHA-256을 검증한다.

준비할 때 아래 두 가지를 적용하고 각 단계의 SHA-256을 검사한다.

- 내보내기 결과에 ClassGeo가 이미 계산한 `viewport`를 포함한다. 프레임·축·자유점이 없는 도면에서도 인쇄와 같은 좌표계로 편집할 수 있다.
- 함수와 직선·원·다른 함수의 교점을 구할 때 이웃한 탐색 구간은 정확히 같은 경계를 공유한다. `(min + i * step) + step`과 `min + (i + 1) * step` 사이에서 근을 놓쳐 두 교점이 한 점으로 합쳐지는 문제를 방지한다. 마지막 구간에는 정의역의 오른쪽 끝을 쓴다. [교점 회귀 검사](../../test/math/intersection-grid.test.ts)에서 소수인 근의 위치와 순서를 확인한다.

저장한 DSL은 그대로 유지된다. 별도의 KICEDraw 실행기는 버전에 따라 경계 근을 다르게 계산할 수 있다.

버전을 바꾸려면 공개 빌드의 커밋과 원본 및 어댑터 적용 후 해시, 타입 선언을 함께 검토한다. `npm run math:prepare`로 동기화한 뒤 수학 예제와 출력 검사를 실행한다. `NOTICE.txt`에는 원본 엔진과 포함된 의존성의 고지문이 있다. 이 폴더에는 비공개 저장소의 소스를 복사하지 않는다.
