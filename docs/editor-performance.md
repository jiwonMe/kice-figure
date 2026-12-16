# 편집 성능과 화질 확인

## 실행

Playwright의 Chromium이 설치된 환경에서 저장소 루트로 이동해 실행한다. 정적 빌드를 로컬 파일에서 읽으므로 별도 서버가 필요 없다.

```sh
# 전체 시나리오를 빌드하고 검사한다.
npm run editor:perf -- --check

# 기존 빌드에서 기기 픽셀 비율 2, 한 프레임당 입력 4회로 검사한다.
DPR=2 BURST=4 STEPS=120 node scripts/measure-editor.mjs --strict

# 더 오래 입력하면서 가장 느린 1초의 실제 화면 변경 횟수도 검사한다.
DPR=2 BURST=4 STEPS=360 node scripts/measure-editor.mjs --strict
EDITOR_BROWSER=webkit DPR=2 BURST=4 STEPS=360 node scripts/measure-editor.mjs --strict

# 같은 환경에서 빌드 디렉터리만 바꿔 일부 항목을 측정한다.
EDITOR_BUILD=dist/editor node scripts/measure-editor.mjs snapping largeResize image photoSize worldZoom

# 긴 변이 4,096픽셀인 삽화로 도판과 삽화 편집기를 검사한다.
DPR=2 STEPS=240 node scripts/measure-editor.mjs --strict --large-image image bigImage photoSize caption inkZoom

# Playwright의 WebKit이 설치된 경우 같은 편집 동작과 화질을 비교한다.
EDITOR_BROWSER=webkit DPR=2 node scripts/measure-editor.mjs image photoSize zoom worldZoom
EDITOR_BROWSER=webkit node scripts/check-science-editor.mjs editImagePixels editImageAppearance

# 4,096픽셀 원본에서 이동·크기 조절 도중의 화면을 캡처해 확정 후와 비교한다.
EDITOR_LARGE_IMAGE=1 node scripts/check-science-editor.mjs editImageAppearance
EDITOR_BROWSER=webkit EDITOR_LARGE_IMAGE=1 node scripts/check-science-editor.mjs editImageAppearance

# 이미지 두 종류와 기기 배율 두 가지, 도판 확대율 네 가지를 조합한다.
EDITOR_IMAGE_MATRIX=1 node scripts/check-science-editor.mjs editImageAppearance
EDITOR_BROWSER=webkit EDITOR_IMAGE_MATRIX=1 node scripts/check-science-editor.mjs editImageAppearance
```

측정 창은 1390×935 CSS 픽셀이다. 기본값은 `EDITOR_BROWSER=chromium`, `DPR=1`, `STEPS=120`, `BURST=4`다. 각 작업마다 브라우저 컨텍스트를 새로 열어 글꼴과 문서가 준비될 때까지 기다린다. 포인터를 누른 뒤 연속 이동하거나 휠을 움직이는 구간을 잰다. 파일 열기, 최초 선택, 손을 뗀 뒤의 검증과 저장 시간은 측정에 포함하지 않는다.

기본 도형 문서는 사각형과 점 140개로 구성한다. `snapping`, `largeResize`, `allMove`, `allSize`, `marquee`, `copy`, `bigField`, `bigImage`에는 점을 1,000개 넣는다. 각 프레임에 여러 번 이동한 포인터의 마지막 좌표를 반영하고, 손을 뗐을 때는 다음 프레임을 기다리지 않고 최종 좌표를 확정한다.

레이어 목록이 160행을 넘으면 보이는 구간과 위아래 14행씩을 그린다. 키보드 초점이 있는 행과 인접한 행, 드래그 중인 행도 유지한다. `editLayerWindow`는 1,001개 레이어의 전체 범위 선택, 화면 밖 검색, 선택한 행으로 스크롤, 접기와 펼치기, 순서 변경 및 실행 취소를 검사한다.

삽화 이동, 크기 조절, 주석 편집, 확대는 기본적으로 1,536×1,024픽셀인 해안 침식 그림을 사용한다. `--large-image`를 지정하면 같은 주석과 배치에 4,096×2,730픽셀인 고정 난수 패턴의 회색조 PNG를 사용한다. 두 입력 모두 이미지를 여는 작업이 끝난 뒤 측정을 시작한다.

| 작업 | 시나리오 |
| --- | --- |
| 도형 이동, 크기 조절, 정렬선 | `dense`, `resize`, `snapping`, `largeResize` |
| 여러 레이어의 이동과 크기 조절 | `groupMove`, `groupSize`, `allMove`, `allSize` |
| 범위 선택과 선택 영역 복제 | `marquee`, `copy` |
| 속성, 일괄 속성, 용지 크기 | `property`, `bigField`, `batch`, `paper` |
| 선 끝점과 보조선 | `line`, `guide` |
| 이미지 이동과 크기, 삽화 주석, 삽화 확대 | `image`, `bigImage`, `photoSize`, `caption`, `inkZoom` |
| 도판 확대, 수학 작도의 점 | `zoom`, `math` |
| 지도 이동, 확대, 경로와 지명 | `world`, `korea`, `worldZoom`, `koreaZoom`, `worldPins`, `worldLabel`, `koreaLabel`, `globe` |

## 수치 읽기

각 줄은 JSON 한 건이다. 첫 줄에 브라우저 버전과 입력 조건을 기록한다. 시나리오마다 아래 값을 출력한다.

- `fps`는 브라우저가 호출한 애니메이션 프레임의 평균 빈도다.
- `updates`와 `updatesPerSecond`는 도형의 표시 위치·크기, 작도점 또는 카메라가 실제로 바뀐 횟수와 초당 횟수다. 정렬선 시나리오는 가로 방향으로만 정렬되게 배치해 세로 이동을 계속 확인한다.
- `minUpdatesInSecond`는 연속한 1초 동안 관찰된 화면 변경 횟수의 최솟값이다. 첫 입력 시점과 각 변경 시점부터 1초씩 겹쳐서 검사하므로 첫 반응이 늦거나 중간에 움직임이 멈추는 경우가 반영된다. 측정 시간이 1초 미만인 경우 `null`이다.
- `p95ms`, `maxMs`, `overBudget`은 프레임 간격의 95백분위, 최댓값, 허용 간격을 넘긴 횟수다.
- `firstUpdateMs`는 이동 입력을 시작한 뒤 표시 좌표가 처음 바뀔 때까지 걸린 시간이다. 변화가 없으면 `null`이다. `maxUpdateGapMs`는 첫 변화 이후 화면 변경 사이의 최장 간격이며 마지막 변화부터 측정 종료까지의 시간도 포함한다. 브라우저가 콜백을 늦게 실행하는 경우도 잡기 위해 두 값은 실제 좌표를 읽은 시점에 `performance.now()`로 잰다.
- `swaps`는 편집 중 도판 전체의 SVG 루트가 교체된 횟수다.
- `releaseFrameMs`는 포인터를 놓은 직후부터 다음 화면 갱신 콜백이 실행될 때까지 걸린 시간이다. 드래그가 끝나는 순간 이미지 때문에 화면이 멈추는지 확인할 수 있다. 휠에는 이 값이 없으며, 파일 저장이나 비동기 작업의 완료 시간은 포함하지 않는다.

`--check`는 평균 59fps 이상, 95백분위 17.2ms 이하, 프레임 중 95% 이상에서 화면 변경, SVG 루트 교체 0회가 기준이다. `--strict`는 여기에 초당 화면 변경 평균 59회 이상, 측정 구간 안의 모든 1초 구간에서 화면 변경 60회 이상을 요구한다. 프레임 간격과 화면 변경 간격이 한 번이라도 17.2ms를 넘으면 실패한다. 60Hz의 한 주기는 약 16.67ms이며 타이머 오차를 허용한다. 첫 변화까지의 지연은 별도로 기록한다. 실패한 시나리오가 있어도 나머지를 끝까지 측정하고 종료 코드 1을 반환한다.

브라우저의 프레임 콜백과 표시 좌표를 측정한다. 실제 모니터의 출력 시점, GPU 합성 지연, 입력 장치 지연은 별도다. 결과를 비교할 때는 브라우저 버전, 화면 배율과 전원 상태를 맞추고 병렬 빌드나 다른 테스트를 중지한 상태에서 실행한다.

## 화질과 취소 동작

이동할 때는 기존 SVG와 이미지 원본을 유지한다. 이미지를 누르는 순간 이동 거리를 0으로 초기화해 브라우저가 첫 이동을 준비하게 하고 클릭·이동·취소가 끝나면 해제한다. 소수점 좌표에서 이미지가 흐려지지 않도록 별도 비트맵으로 합성하는 설정은 피한다. 레이어만 다시 그릴 때 큰 비트맵을 대신해 쓰는 작은 이미지는 치수 계산용이다. 화면에 표시하거나 저장하는 데이터에는 사용하지 않는다.

데이터 URL이 262,144자 이상인 PNG, JPEG, WebP는 도판과 삽화 편집기에서 같은 원본 바이트를 가리키는 임시 주소로 표시한다. WebKit이 매 프레임 긴 주소를 처리하는 비용을 줄인다. 이미 화면에 있는 삽화와 크기가 고정된 일반 이미지는 편집을 확정할 때도 검증된 원본을 재사용한다. 마지막으로 사용한 화면에서 이미지가 사라지면 주소를 해제한다. 저장한 문서와 내보낸 SVG에는 원본이 포함된다.

삽화 편집기로 이미지를 가져올 때 기존 해상도 제한인 긴 변 4,096픽셀과 총 1,200만 픽셀을 적용하고, 문서 크기 제한 안에서는 PNG로 저장한다. 불투명 이미지가 데이터 URL 1,600만 자를 초과할 때 JPEG 품질 0.96을 사용한다. 외부 모델에 보낼 참조용 이미지는 별도 크기 제한을 따른다.

지도 이동 중에는 현재 축척에서 만든 지형을 재사용하고 지명과 기호는 원래 크기로 그린다. 확대 중에는 브라우저가 합성한 지형이 잠시 부드럽게 보일 수 있다. 확대가 끝나면 해당 축척으로 경계를 다시 계산한다. 삽입 지도, 복잡한 경계선·영역·무늬, 일부 투영 변환에는 기존의 간략한 미리보기가 쓰일 수 있다. 내보내기에는 확정된 도판의 렌더러를 사용한다.

`editImageAppearance`는 360×236 CSS 픽셀 영역을 따라가며 이동 전과 이동 중, 이동 중과 확정 후, 크기 조절 중과 확정 후를 각각 비교한다. 세 비교 모두 RGBA 채널당 평균 절대 오차가 0.2/255 미만이어야 한다. 기본 기기 픽셀 비율은 2다.

`EDITOR_IMAGE_MATRIX=1`을 지정하면 일반·고해상도 이미지를 기기 픽셀 비율 1과 2에서, 처음 화면에 맞춘 크기의 85%, 100%, 113.7%, 125%로 검사한다. 한 조건에 한 줄씩 픽셀 수와 평균 오차를 출력한다. `errors.moving`은 이동 전과 이동 중, `dropping`과 `resizing`은 각각 이동과 크기 조절 중의 화면과 확정 후의 차이다. `committedMs`는 크기 조절을 마친 후 새 SVG가 설치된 것을 처음 확인한 프레임까지 걸린 시간이다.

`editImagePixels`는 불투명 PNG의 모든 픽셀과 임시 주소가 가리키는 원본 바이트, SVG에 포함된 원본, 실행 취소 후 임시 주소 해제를 확인한다. `editImageSources`는 서로 다른 PNG·JPEG를 한 문서에 넣고, 그룹 안팎의 삽화와 일반 이미지가 내보내기 및 전체 삭제 후 실행 취소에서도 원본을 유지하는지 확인한다.

아래 회귀 테스트는 화질과 함께 마지막 포인터 좌표, 취소와 실행 취소, 연속 이동 후 내보낸 SVG 좌표, 지도 확대 도중의 재입력을 검증한다.

```sh
node scripts/check-science-editor.mjs editLayerWindow editRangeFrames editSiblingGroups editPlacement editFrames editNumber editBatch editBitmap editImagePixels editImageAppearance editSharedImages editImageSources editZoom editMathInk
node scripts/check-science-editor.mjs editMapWorld editMapKorea editMapSymbols editRegionLabel editMapProjection editProjectionFallback editMapPick editPanChain
```
