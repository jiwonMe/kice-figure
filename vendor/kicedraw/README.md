# KICEDraw Playground

[공개된 ClassGeo 브라우저 엔진과 고지문](https://github.com/jiwonMe/kicedraw-skills/tree/b9f289156a3168ddbeeb92b528ed1d9475275011/web/public/playground-engine)을 그대로 사용한다. [준비 스크립트](../../scripts/math/prepare-engine.mjs)가 빌드 전에 이 폴더의 캐시, 인접한 `kicedraw-skills` 체크아웃, 고정된 공개 버전을 차례로 확인하고 두 파일의 SHA-256을 검증한다.

버전을 바꾸려면 공개 빌드의 커밋과 두 해시, 타입 선언을 함께 검토한다. `npm run math:prepare`로 동기화한 뒤 수학 예제와 출력 검사를 실행한다. `NOTICE.txt`에는 원본 엔진과 포함된 의존성의 고지문이 있다. 이 폴더에는 비공개 저장소의 소스를 복사하지 않는다.
