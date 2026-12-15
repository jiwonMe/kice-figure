# 기출 교실 삽화

`sources.json`에 문항별 PDF 경로, SHA-256, 1부터 센 쪽 번호, 왼쪽 위 기준 자르기 영역(pt)을 기록한다. 영역은 `reference/목록.js`가 가리키는 기출 PNG와 대응한다. PDF는 저장소에 넣지 않는다.

## 인물 원화 갱신

프로젝트 루트에서 빌드 후 실행한다. PDF를 직접 준비한 경우 URL의 마지막 파일 이름으로 아래 폴더에 넣고 `--fetch`를 생략한다. PDF 추출에는 PyMuPDF 1.26.5를 사용했다.

```sh
npm run build
python3 scripts/references/classroom/pdf.py test-results/classroom --fetch
node scripts/references/classroom/originals.mjs test-results/classroom
npm run build
node --test dist/test/diagrams/presenter.test.js
```

- `poses.mjs`에서 인물별 영역, 손끝, 칠판과 겹친 경계, 흰 옷과 손의 불투명 영역을 지정한다. `mask.mjs`는 밖으로 이어지는 종이를 투명화한다. 몸 안쪽의 흰색을 남겨 어두운 배경 위에서도 얼굴이 비치지 않게 한다.
- 기본 크기(180 dpi)는 목록 PNG의 실제 픽셀을 사용한다. `originals.mjs`의 폴더 인수를 생략하면 이 크기만 다시 만든다. 확대용은 PDF의 같은 영역을 540 dpi로 렌더링해 맞춘다. 원본이 저해상도인 경우 확대본에도 그 한계가 남는다.
- `examPresenter`의 `x`, `y`는 왼쪽 위, `height`는 원래 비율을 유지하는 높이다. `detail`은 `auto`, `native`, `print` 중 하나다. 화면에서 원본보다 크게 배치하거나 `print`를 고른 경우에만 확대본을 읽는다. 좌우 반전은 원본의 열 순서를 역순으로 읽어 생성했다.
- 에디터에서 **인물 삽화**를 검색한다. 위쪽 손잡이는 높이, 아래쪽은 반전, 손끝은 가리킬 위치를 바꾼다. 높이를 끄는 중 Alt는 손끝을 고정하고 Shift는 10% 단위로 맞춘다. 오른쪽의 **손끝 고정**은 패널에서 자세와 방향을 바꿀 때도 같은 위치를 가리키게 한다.
