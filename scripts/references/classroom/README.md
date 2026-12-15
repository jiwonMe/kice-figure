# 기출 인물 삽화

`sources.json`에 문항별 PDF 경로, SHA-256, 1부터 센 쪽 번호, 왼쪽 위 기준 영역(pt)과 180 dpi 원점(px)을 기록한다. PDF와 작업용 중간 파일은 저장소에 넣지 않는다.

## 인물 벡터 원화 갱신

프로젝트 루트에서 다음 순서로 실행한다. 변환에는 PyMuPDF 1.26.5와 Potrace 1.16을 사용했다. 원본 PDF를 직접 준비했다면 URL의 마지막 파일 이름으로 아래 폴더에 넣고 `--fetch`를 생략한다.

```sh
npm run build
python3 scripts/references/classroom/pdf.py test-results/classroom --fetch
node scripts/references/classroom/vectors.mjs test-results/classroom
npm run build
node scripts/references/classroom/export.mjs test-results/kice-classroom
node scripts/references/classroom/compare.mjs test-results/classroom test-results/kice-classroom/metrics.json
node --test dist/test/diagrams/presenter.test.js
```

- `pdf.py`와 `strips.mjs`는 PDF에 분할 삽입된 삽화 원본을 해상도가 낮아지기 전에 가져와 문항 좌표에 정렬한다. `registration`은 페이지 경계 반올림 차이가 있는 조각의 보정값이다.
- `poses.mjs`에 교실 기본 원화 9개의 수동 윤곽이 있다. 추가 인물은 `people/`에서 역할별로 나눈다. 인물별 `id`는 원문 문항, `box`는 삽화 안의 영역, `hand`는 손끝이다. `cutout.mjs`가 연결된 선을 따라 말풍선과 이름표를 제외한다. `solid`와 `windows`는 각각 옷 속에 남길 흰 면과 팔 사이로 비치는 배경, `desk`는 소매와 손가락 뒤로 이어지는 책상 경계다.
- `portrait-art.mjs`는 장면용 인물 9명과 추가 인물 231명에 같은 흰색 바탕을 만든다. 외곽선 안쪽에서만 바탕을 보간해 흰 셔츠가 비치거나 바깥에 흰 테가 생기는 것을 줄인다. 장면용 인물은 등록된 명암을 쓰고, 추가 인물은 `wash.mjs`에서 인접한 밝기를 비교해 먹선과 명암을 나눈다. `floor`는 바탕의 최소 밝기, `toneBudget`은 비슷한 회색을 합칠 때 허용할 오차다.
- `line-field.mjs`에서 펜 선의 경계를 보정하고 `curves.mjs`와 `fair.mjs`에서 베지어 곡선으로 만든다. `crisp`는 번짐이 적은 원화, `fine`은 머리카락 같은 가는 선을 살려야 하는 원화에 쓴다. `calibrate-ink.mjs`는 PDF 원본과 같은 좌표에 각 층을 다시 그려 선 중심부와 가장자리의 불투명도를 조절한다.
- 얼굴의 가는 선은 `details.mjs`, 직물과 격자 무늬는 `woven.mjs`와 `fabric.mjs`, 연단의 곡면과 마이크 반사광은 `lecterns.mjs`에서 다듬는다. 옷 무늬와 나뭇결은 먹선과 분리해 개별 인물의 속성창에서 켜고 끌 수 있다.
- `src/diagrams/presenter/` 아래의 `originals.json`은 크기, 출처, 검색어와 편집 기준점을 보관한다. `art/`에는 원화의 벡터 경로를 최대 6개씩 묶는다. Node는 동기 인쇄를 지원하고 에디터는 문서와 화면에 노출된 인물의 파일부터 읽는다. 원본 인쇄물의 망점과 가장자리 계조는 곡선으로 재구성하므로 렌더러와 배율에 따라 픽셀 차이가 생긴다.
- `export.mjs`는 `portraits/`의 개별 투명 SVG와 전체·분류별 SVG, 편집 가능한 `.figure.json`, 파일별 원문 정보를 담은 `index.csv`를 만든다. 외부 파일이나 폰트 없이 SVG를 사용할 수 있다.

## 인물별 오차 확인

`compare.mjs`로 내보내기에 사용하는 SVG를 PDF 내부 이미지의 해상도와 좌표에 맞춰 흰색 바탕에 다시 그린다. 대조군은 책상과 말풍선을 제외하고 인물 윤곽 안에서 얻은 회색조 원본이다. 자동으로 위치를 다시 맞추거나 흐림 처리를 하지 않는다. 이 검사는 분리한 영역 안에서의 재현도를 측정한다. 인물 경계에서 제외한 부분은 원문 대조와 배경색을 바꾼 검수가 별도로 필요하다.

- `mae`는 전체 영역에서 측정한 평균 절대 밝기 차이(0~255)다. `unequal`은 차이가 1 이상인 픽셀 수다.
- `inkMAE`는 원본과 SVG 어느 한쪽이라도 밝기가 248 미만인 부분만 측정한다. 흰 여백이 많은 인물도 눈과 입 등의 오차를 확인할 수 있다.
- `darkIoU`는 밝기가 128 미만인 영역의 교집합 넓이를 합집합 넓이로 나눈 값이다. 전체 수치는 각 인물의 픽셀 수를 합산해 구한다.
- `largeError`는 밝기가 65 이상 다른 픽셀 수다. `missingInk`는 원본이 160 미만이면서 결과가 215를 넘는 경우이고, `extraInk`는 반대다.
- 투명한 바탕에도 한 번 더 그린다. `interiorHoles`는 인물 안에서 알파가 64 미만인 픽셀, `outsidePaper`는 밖에서 알파가 191을 넘는 픽셀이다. 가장자리의 부드러운 처리를 오차로 세지 않도록 상하좌우 네 픽셀이 같은 편인 곳만 센다.

## 편집하기

**인물 삽화**를 검색한다. 오른쪽 **인물 선택**에서 연도나 동작을 입력한다. **전체 보기**를 누르면 역할별로 크게 확인할 수 있다. `2023 수능 사문 16번`, `교복 안경`, `서양 사상가`처럼 검색해 방향키로 이동하고 두 번 클릭해 교체한다. 별을 누르면 이 브라우저의 즐겨찾기에 저장한다.

위쪽 손잡이로 높이, 아래쪽으로 반전, 손끝으로 가리킬 위치를 바꾼다. 높이를 끄는 중 Alt는 손끝을 고정하고 Shift는 10% 단위로 맞춘다. 오른쪽의 **손끝 고정**은 패널에서 자세와 방향을 바꿀 때도 같은 위치를 가리키게 한다. **명암과 선**에서 선 색, 명암과 인물별 무늬를 조정하고 **인물 내보내기**에서 투명한 SVG를 복사하거나 저장한다. 선화로 바꾸면 무늬를 숨긴다. Ctrl/⌘ + Shift + F로 접힌 섹션 안의 속성과 SVG 저장 버튼을 찾을 수 있다.

`examPresenter`의 `x`, `y`는 왼쪽 위, `height`는 원래 비율을 유지하는 높이다. `ink`는 윤곽선 색, `shading`은 명암 강도(0~1), `texture`는 옷 무늬와 나뭇결 표시 여부다. 기존 파일의 `detail`도 허용하며 모든 배율에서 벡터로 표시한다.

## 교실 장면과 인쇄 활자

`examples/reference`의 교실 5건과 거리표 2건은 인물 외곽, 칠판, 표 테두리, 말풍선과 회전판의 모양을 각 오브젝트가 그린다. `imprint`는 글자의 기준 문항과 오브젝트를 가리킨다. `source`는 문항 ID이고 `part`는 해당 도판에 있는 인쇄 요소의 키다. 인물 없이 쓰는 거리표와 표제에도 같은 방식을 사용한다.

위의 `pdf.py`로 원본을 준비한 뒤 다음 명령을 실행한다. 처음부터 빌드할 때는 저장소에 든 경로 데이터를 사용한다.

```sh
node scripts/references/classroom/imprints.mjs test-results/classroom
npm run build
node scripts/references/classroom/scenes.mjs test-results/kice-classroom-scenes
node --test dist/test/diagrams/imprint.test.js dist/test/diagrams/spinner.test.js
```

- `imprints.mjs`는 셀의 왼쪽 위와 문구 중심에 맞춰 글자 윤곽을 저장한다. 스캔할 때 원판의 가장자리와 표의 획이 섞이지 않도록 영역을 제한한다. 원문 좌표와 본문이 확정된 문항만 등록한다. 편집 도중 달라진 문자열을 원래 필획에 잘못 연결하지 않도록 생성 전후에 원문을 대조한다.
- 내용과 조판 조건이 일치하는 부분은 등록된 활자를 쓴다. 글자나 서식을 고치면 해당 부분을 현재 글꼴로 조판한다. 이름을 모르는 도판과 `disabled: true`도 다시 조판한다. 캔버스에서 두 번 눌러 수정하는 대상은 실제 문구나 셀이다.
- `scenes.mjs`는 외부 글꼴과 이미지가 없는 전체 도판의 SVG, 편집용 JSON과 `metrics.json`을 쓴다. 원본과 같은 크기에서 밝기 192 미만인 부분의 교집합과 합집합을 구한다. `inkIoU`는 위치 오차를 허용하지 않는다. `precisionAt1Px`와 `recallAt1Px`에만 1픽셀 허용 범위가 있다. 인물별 PDF 측정과는 해상도와 임곗값이 다르다.
