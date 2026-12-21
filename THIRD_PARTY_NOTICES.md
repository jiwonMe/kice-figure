# Third-party notices

## KICEDraw

Our math library includes [KICEDraw catalogue and reproduction examples](https://github.com/jiwonMe/kicedraw-skills/tree/b9f289156a3168ddbeeb92b528ed1d9475275011/skills/kicedraw/references) with their original print widths. The editor uses the [KICEDraw Playground engine](https://github.com/jiwonMe/kicedraw-skills/tree/3234ae2c96a93e2a89efddda0b09a74724ac10ba/web/public/playground-engine). See [the engine's notices](https://github.com/jiwonMe/kicedraw-skills/blob/3234ae2c96a93e2a89efddda0b09a74724ac10ba/web/public/playground-engine/NOTICE.txt) and [build instructions](vendor/kicedraw/README.md).

### svgpath

(The MIT License)

Copyright (C) 2013-2015 by Vitaly Puzrin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

## Homepage logos

홈페이지의 로고는 [메가스터디](https://corp.megastudy.net/subvision/cibi), [시대인재](https://www.sdij.com/), [대성마이맥](https://cdnimg.mimacstudy.com/FRONT/common/ds_Logo.svg), [이투스](https://img.etoos.com/enp/front/main/2027/web/logo.svg), [서울특별시교육청](https://www.sen.go.kr/www/office/symbol/symbol.jsp), [경기도교육청](https://www.goe.go.kr/goe/na/ntt/selectNttInfo.do?mi=10102&nttSn=1027056)의 공식 자료를 웹용으로 최적화하고 CSS로 회색조를 적용한 것입니다.

## South Korea administrative boundaries

본 데이터는 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr)에서 공공누리 제1유형으로 개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor, https://github.com/vuski/admdongkor), CC BY 4.0으로 배포됩니다.

- [공공누리 제1유형](https://www.kogl.or.kr/info/licenseType1.do) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [원자료 이용 조건](https://github.com/vuski/admdongkor/blob/078ef4ac13b8bfeb215d2eabace49f4fdea71d5e/LICENSE-DATA)
- [sgg_20250101.parquet](https://github.com/vuski/admdongkor/blob/078ef4ac13b8bfeb215d2eabace49f4fdea71d5e/parquet/sgg_20250101.parquet) → src/maps/data/korea-20250101.json. EPSG:5179. Figure Studio computed interior label points (Shapely maximum inscribed circle), snapped boundaries within 1 m, converted to TopoJSON with Mapshaper 0.8.22 (no simplification, quantization 1000000), and derives provinces by merging shared TopoJSON arcs. Generalized for diagrams, not an authoritative boundary survey. Preserve attribution when redistributing.

## World map

Map geometry: [Natural Earth](https://www.naturalearthdata.com/) (public domain), distributed as [world-atlas](https://github.com/topojson/world-atlas) 2.0.2, countries-10m.json, countries-110m.json (interactive preview) and land-50m.json (homepage globe).

Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.

## World map context layers

[Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)의 공개 도메인 데이터 [v5.1.2](https://github.com/nvkelso/natural-earth-vector/releases/tag/v5.1.2)를 사용한다. [도시](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/), [하천](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/), [호수](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-lakes/)는 1:1,000만 축척이다.

- [prepare-atlas.mjs](scripts/maps/prepare-atlas.mjs)로 원본 GeoJSON의 SHA-256을 확인하고 [지도 데이터 폴더](src/maps/data)에 저장한다. `node scripts/maps/prepare-atlas.mjs` 또는 `node scripts/maps/prepare-atlas.mjs <GeoJSON 폴더>`로 다시 만들 수 있다.
- 도시의 한글명·영문명과 좌표를 선별했다. 하천과 호수는 각각 0.016°, 0.012° 허용 오차로 단순화하고 좌표를 0.0001° 단위로 반올림해 차분 부호화했다. 이 자료는 개략도 용도다.

- [행정구역](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/), [호수를 제외한 행정구역](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_10m_admin_1_states_provinces_lakes.geojson), [국가](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/) 자료도 같은 판본이다. [prepare-divisions.mjs](scripts/maps/prepare-divisions.mjs)는 ISO 숫자 코드를 기존 지도와 대조하고 공유 경계를 구성한 뒤 0.0025° 이내에서 단순화한다. 0.0001° 단위의 압축 좌표를 풀어서 면적과 방향을 확인한다. 고유 ISO 3166-2 코드가 없으면 원본의 행정구역 코드를 쓴다. `node scripts/maps/prepare-divisions.mjs [GeoJSON 폴더]`로 다시 만든다.

행정구역 또는 주제별 권역 자료를 다시 만든 뒤 `node scripts/maps/prepare-neighbours.mjs`를 실행한다. [인접 지역 목록](src/maps/data/divisions/neighbours.json)은 각 지역 묶음에서 같은 선분을 공유하는 두 도형의 행 번호를 한 번씩 기록한다. 거리나 이름에 근거한 추정은 사용하지 않는다.

## Korean peninsula

[한반도 북부와 주변국](src/maps/data/peninsula.json)은 공개 도메인인 [Natural Earth v5.1.2의 1:1,000만 국가 경계](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/)를 가공했다. 북부 외곽의 양 끝을 위에 명시한 남쪽 SGIS 경계의 가장 가까운 꼭짓점에 맞췄다. 군사분계선 표시는 남쪽 경계에서 두 꼭짓점을 잇는 구간을 사용한 개략도다. 남쪽 자료의 출처와 라이선스 표시는 그대로 적용된다.

`node scripts/maps/prepare-peninsula.mjs`는 원본 체크섬을 검증하고 남북 공유 경계를 분리한다. 좌표는 0.0001° 단위로 반올림한다. 주변국 선만 허용 오차 0.0025°로 단순화하며, 한반도에 직접 닿는 선을 따로 묶는다. 로컬의 `ne_10m_admin_0_countries.geojson`을 사용하려면 [준비 스크립트](scripts/maps/prepare-peninsula.mjs)에 원본 폴더 경로를 인자로 준다.

## Belgian language areas

Source: SIG-GR / GIS-GR 2026, NGI-Belgium, Statbel. [German-speaking community of Belgium 2026](https://data.public.lu/en/datasets/german-speaking-community-of-belgium-2026/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The German-speaking area was combined with the Natural Earth v5.1.2 regional boundaries, subtracted from Wallonia and simplified. Small fragments caused by differing country borders were removed. [Preparation and attribution](docs/maps.md#자료-출처와-재생성).

## South Korea river boundaries

[기후에너지환경부 하천정보관리 하천 공간정보](https://www.data.go.kr/data/15165046/fileData.do) 2026-09-14 배포본을 사용했다. 공공데이터포털의 이용허락 범위는 제한 없음이다. [변환기](scripts/maps/prepare-korea-rivers.py)는 면 경계를 EPSG:5179로 변환하고 국가하천은 16m, 지방하천은 32m 허용 오차로 단순화한 뒤 2m 격자로 압축한다. 원본 ZIP과 재생성 절차는 [지도 편집 안내](docs/maps.md)에 있다.

## Typography

The font stacks, script selection and optical adjustments in [src/print/typography.ts](src/print/typography.ts) are adapted from the kice-chart modules core/theme.ts and core/text.ts. The following notice applies to those portions.

MIT License

Copyright (c) 2026 Junhan2

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

The [Figure v1 authoring schema](schema/figure-v1.schema.json) incorporates the Vega 6 JSON Schema. Its `$comment` includes the Vega copyright and BSD-3-Clause license notice copied from the installed Vega package.

## ChatGPT sign-in

[OpenAI’s sign-in button asset](https://developers.openai.com/assets/siwc/sign-in-buttons/chatgpt-logo-white.svg) is used for the [Continue with ChatGPT](https://developers.openai.com/siwc/website) control. ChatGPT and its logo are trademarks of OpenAI.

The local connector includes [jose](https://github.com/panva/jose), copyright © 2018 Filip Skokan, under the MIT license. Its complete license is included in the distributed connector.

## Figure Studio Symbols

The offline preview uses a subset of [Noto Sans KR](https://github.com/google/fonts/tree/b38c5c93af322c45f633e17ac440ec1e6c94d489/ofl/notosanskr), copyright 2014–2021 Adobe. Figure Studio Symbols contains the regular weight of the Enclosed Alphanumerics and Enclosed CJK Letters and Months blocks. It was subset and renamed with FontTools 4.69.1. The [SIL Open Font License 1.1](desktop/fonts/FigureStudioSymbols-OFL.txt) is included with the font.
