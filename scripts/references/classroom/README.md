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
node --test dist/test/diagrams/presenter.test.js
```

- `pdf.py`와 `strips.mjs`는 PDF에 분할 삽입된 삽화 원본을 해상도가 낮아지기 전에 가져와 문항 좌표에 정렬한다. `registration`은 페이지 경계 반올림 차이가 있는 조각의 보정값이다.
- `poses.mjs`에 교실 기본 원화 9개의 수동 윤곽이 있다. 추가 인물은 `people/`에서 역할별로 나눈다. 인물별 `id`는 원문 문항, `box`는 삽화 안의 영역, `hand`는 손끝이다. `cutout.mjs`가 연결된 선을 따라 말풍선과 이름표를 제외한다. `solid`와 `windows`는 각각 옷 속에 남길 흰 면과 팔 사이로 비치는 배경, `desk`는 소매와 손가락 뒤로 이어지는 책상 경계다. `portrait-art.mjs`에서 종이 배경과 흰 옷을 구분하고, 선과 명암을 분리한다. `line-field.mjs`는 가는 선을 복원하고 `curves.mjs`와 `fair.mjs`는 베지어 윤곽을 만든다. 사라지기 쉬운 얼굴 선과 옷 무늬는 `details.mjs`와 `woven.mjs`에서 따로 다듬는다.
- `src/diagrams/presenter/` 아래의 `originals.json`은 크기, 출처, 검색어와 편집 기준점을 보관한다. `art/`에는 원화의 벡터 경로를 최대 6개씩 묶는다. Node는 동기 인쇄를 지원하고 에디터는 문서와 화면에 노출된 인물의 파일부터 읽는다. 원본 인쇄물의 망점과 가장자리 계조는 곡선으로 재구성하므로 렌더러와 배율에 따라 픽셀 차이가 생긴다.
- `export.mjs`는 `portraits/`의 개별 투명 SVG와 전체·분류별 SVG, 편집 가능한 `.figure.json`, 파일별 원문 정보를 담은 `index.csv`를 만든다. 외부 파일이나 폰트 없이 SVG를 사용할 수 있다.

## 편집하기

**인물 삽화**를 검색한다. 오른쪽에서 **인물 목록 크게 보기**를 누르면 역할별로 확인할 수 있다. `2023 수능 사문 16번`, `교복 안경`, `서양 사상가`처럼 검색해 방향키로 이동하고 두 번 클릭해 교체한다. 별을 누르면 이 브라우저의 즐겨찾기에 저장한다.

위쪽 손잡이로 높이, 아래쪽으로 반전, 손끝으로 가리킬 위치를 바꾼다. 높이를 끄는 중 Alt는 손끝을 고정하고 Shift는 10% 단위로 맞춘다. 오른쪽의 **손끝 고정**은 패널에서 자세와 방향을 바꿀 때도 같은 위치를 가리키게 한다. 선 색, 명암, 무늬를 조정한 상태로 개별 SVG를 복사하거나 저장할 수 있다.

`examPresenter`의 `x`, `y`는 왼쪽 위, `height`는 원래 비율을 유지하는 높이다. `ink`는 윤곽선 색, `shading`은 명암 강도(0~1), `texture`는 옷 무늬 표시 여부다. 기존 파일의 `detail`도 허용하며 모든 배율에서 벡터로 표시한다.
