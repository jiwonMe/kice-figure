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
- `poses.mjs`는 인물별 경계, 가리키는 손끝, 옷과 손의 불투명 영역을 지정한다. `portrait-art.mjs`에서 종이 배경과 흰 옷을 구분하고, 선과 명암을 분리한다. `line-field.mjs`는 가는 선을 복원하고 `curves.mjs`와 `fair.mjs`는 베지어 윤곽을 만든다. 사라지기 쉬운 얼굴 선과 옷 무늬는 `details.mjs`와 `woven.mjs`에서 따로 다듬는다.
- `src/diagrams/presenter/` 아래의 `originals.json`과 `paths.json`에 크기, 출처, 편집 기준점과 실제 벡터 경로를 저장한다. 원본 인쇄물의 망점과 가장자리 계조는 곡선으로 재구성하므로 렌더러와 배율에 따라 픽셀 차이가 생긴다.
- `export.mjs`는 개별 투명 SVG와 모음 SVG, 편집 가능한 모음 `.figure.json`을 만든다. 외부 파일이나 폰트 없이 SVG를 사용할 수 있다.

## 편집하기

**인물 삽화**를 검색한다. 위쪽 손잡이로 높이, 아래쪽으로 반전, 손끝으로 가리킬 위치를 바꾼다. 높이를 끄는 중 Alt는 손끝을 고정하고 Shift는 10% 단위로 맞춘다. 오른쪽의 **손끝 고정**은 패널에서 자세와 방향을 바꿀 때도 같은 위치를 가리키게 한다. 선 색, 명암, 무늬를 조정한 상태로 개별 SVG를 복사하거나 저장할 수 있다.

`examPresenter`의 `x`, `y`는 왼쪽 위, `height`는 원래 비율을 유지하는 높이다. `ink`는 윤곽선 색, `shading`은 명암 강도(0~1), `texture`는 옷 무늬 표시 여부다. 기존 파일의 `detail`도 허용하며 모든 배율에서 벡터로 표시한다.
