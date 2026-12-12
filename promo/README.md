# Figure Studio 소개 영상

기출 도판을 찾아 문항에 맞게 편집하고 SVG로 저장하는 과정을 담은 32초 영상이다. 화면 비율은 16:9, 프레임 속도는 60fps다. 내레이션 없이 한글 자막과 이 영상에 맞춰 만든 음악, 조작음을 사용했다.

- [4K 영상](Figure-Studio-4K.mp4)과 [Full HD 영상](Figure-Studio.mp4)은 H.264 영상과 48kHz 스테레오 AAC 음성을 담은 MP4 파일이다.
- [표지](Figure-Studio.png)는 3840 × 2160 해상도다.
- 제목과 편집기 UI에는 로컬에 설치된 Toss Product Sans를 사용했다. 영상용 캡처에만 서체를 적용했고 도판 자체의 글꼴과 웹서비스 코드는 그대로 뒀다. 폰트 파일은 포함하지 않는다.

## 다시 만들기

Node.js 24와 uv를 사용했다. 저장소 루트에서 다음 명령을 실행한다. 루트 의존성이 이미 설치되어 있다면 첫 줄은 생략한다.

```sh
npm ci
npm run editor:build
npm ci --prefix promo
npm --prefix promo run capture
uv run promo/score.py
uv run promo/film.py
```

캡처에는 Playwright Chromium이 필요하다. 해당 버전이 없다면 `cd promo && npx playwright install chromium`으로 설치한다. 캡처 스크립트는 정적 빌드를 로컬에서 열고 검색, 데이터 셀 수정, 회로 소자 추가, 지도 지점 이동과 SVG 저장을 실행한다. 화면 구성, 편집 좌표, 도판 수는 이 빌드를 기준으로 한다. UI가 바뀌면 확대 구도와 포인터 위치를 확인한다.

## 편집

- `film.py`에서 화면 문구, 카메라와 장면 전환을 바꾼다. `uv run promo/film.py --stills 2.4 11.9 26.8`로 지정한 시점의 JPG를 확인할 수 있다.
- `score.py`는 120 BPM 음악을 합성한다. `sound.py`는 키 입력, 클릭, 전환음을 합쳐 최종 스테레오 음원을 만든다.
- 중간 파일은 `test-results/promo/`에 저장한다. 모든 장면이 렌더링된 뒤에는 `uv run promo/film.py --join`으로 음향과 영상만 다시 합칠 수 있다.

화면에는 프로젝트의 기출 라이브러리와 편집 도판을 사용했다. 세계지도 경계는 Natural Earth와 world-atlas 자료다. [원자료 및 라이선스 안내](../THIRD_PARTY_NOTICES.md)를 참고한다.
