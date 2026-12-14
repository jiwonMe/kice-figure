# 한국지리 지형도 원자료

[Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/)의 2021년 공개 자료에서 해당 지역의 지표 높이를 뽑는다. 자료 확인일은 2026년 12월 14일이다. [이용 조건 제6조](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf)의 가공 자료 출처와 책임 제한 문구를 개별 파일의 `grid.geo.credit`, `grid.geo.notice`에 포함한다. 파생 자료를 재배포할 때도 두 문구와 이용 조건을 유지한다.

[설정 파일](sheets.json)에 각 지도의 중심 경위도, 가로 거리(m), 인쇄할 사각형, 전처리 강도와 등고선 간격을 기록했다. 숫자 위치, 주목할 구역과 봉우리는 경위도를 사용한다. 지도 글자와 인출선 길이는 인쇄 단위로 지정한다.

| 학년도·시험·문항 | 왼쪽 지도 | 오른쪽 지도 |
| --- | --- | --- |
| [2023학년도 6월 10번](../../../examples/reference/2023-JUN-hangukji-Q10-F01.figure.json) | 양구 해안분지 | 태백 매봉산 |
| [2023학년도 6월 16번](../../../examples/reference/2023-JUN-hangukji-Q16-F01.figure.json) | 정선 민둥산 | 제주 산굼부리 |
| [2026학년도 6월 9번](../../../examples/reference/2026-JUN-hangukji-Q09-F01.figure.json) | 울릉 알봉과 나리분지 | 양구 해안분지 |
| [2027학년도 9월 12번](../../../examples/reference/2027-SEP-hangukji-Q12-F01.figure.json) | 제주 아부오름 | 울릉 성인봉 |

## 다시 만들기

저장소 루트에서 아래 명령을 실행한다. 첫 실행 때 공개 GeoTIFF 네 장을 내려받는다. 오프라인에서는 캐시 경로에 이미 받은 파일이 있으면 된다. 내려받거나 재사용할 때 [생성기](prepare.py)에 적힌 SHA-256과 좌표계를 검사한다. 원자료는 저장소와 브라우저 번들에 넣지 않는다.

```sh
uv venv --python 3.12 test-results/terrain-env
uv pip install --python test-results/terrain-env/bin/python numpy==2.5.5 scipy==1.18.1 rasterio==1.5.2
test-results/terrain-env/bin/python scripts/maps/terrain/prepare.py --check
```

- `--check`는 기존 JSON과 바이트 단위로 비교한다. `--output test-results/terrain-preview`를 사용하면 별도 폴더에 새 결과를 만든다. 두 옵션 모두 생략하면 해당 네 파일을 갱신한다.
- `--cache`의 기본 위치는 `test-results/terrain`이다. 원본을 읽고 필요한 곳의 픽셀 중심을 기준으로 평활화한 뒤 삼차 보간해 사각 격자로 표본화한다. WGS84 지도 중심에서 경도·위도 1도에 해당하는 길이로 가로·세로 범위와 축척을 정한다.
- 지도에 `grid.generate`가 있으면 [등치선 생성기](../../../src/earth/isoline/grid.ts)가 표고에서 선을 계산하고 지정한 지명과 수치를 배치한다. [회귀 검사](../../../test/earth/isoline-survey.test.ts)에서 출력과 편집기의 일치 여부, 좌표, 축척, 기호, 표고 보간을 확인한다.

## 정확도

인쇄본의 지형과 표식에 맞춰 지역과 범위를 추정한 출제용 재구성이다. 사용한 수치표면모델은 수목과 건물 높이를 포함할 수 있다. 산지의 가파른 굴곡, 함몰지 모양과 일부 등고선 수가 인쇄본과 다르다. 축척은 실제 자료의 가로 거리를 반영하므로 평가원 원본의 막대 길이와도 다르다. 자료의 위치와 표고를 측량, 정답 판정, 실제 이동 경로 선택에 사용하지 않는다.
