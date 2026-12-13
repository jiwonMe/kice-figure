# Third-party notices

## South Korea administrative boundaries

본 데이터는 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr)에서 공공누리 제1유형으로 개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor, https://github.com/vuski/admdongkor), CC BY 4.0으로 배포됩니다.

- [공공누리 제1유형](https://www.kogl.or.kr/info/licenseType1.do) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [원자료 이용 조건](https://github.com/vuski/admdongkor/blob/078ef4ac13b8bfeb215d2eabace49f4fdea71d5e/LICENSE-DATA)
- [sgg_20250101.parquet](https://github.com/vuski/admdongkor/blob/078ef4ac13b8bfeb215d2eabace49f4fdea71d5e/parquet/sgg_20250101.parquet) → src/maps/korea-20250101.json. EPSG:5179. Figure Studio computed interior label points (Shapely maximum inscribed circle), snapped boundaries within 1 m, converted to TopoJSON with Mapshaper 0.8.22 (no simplification, quantization 1000000), and derives provinces by merging shared TopoJSON arcs. Generalized for diagrams, not an authoritative boundary survey. Preserve attribution when redistributing.

## World map

Map geometry: [Natural Earth](https://www.naturalearthdata.com/) (public domain), distributed as [world-atlas](https://github.com/topojson/world-atlas) 2.0.2, countries-10m.json and countries-110m.json (interactive preview).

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
