# 수학 원문 대조 자료

2023~2027학년도 6월·9월 평가원 모의평가와 수능 15회에 [교육부가 공개한 2028학년도 수능 예시문항](https://www.moe.go.kr/boardCnts/viewRenew.do?boardID=340&boardSeq=103207&lev=0&m=020501&opType=N&page=33&s=moe) 중 수학만 더했다. [색인](index.json)에서 문항별 제목, PDF 파일과 쪽수, 도판의 위치, 가로 인쇄 폭을 찾을 수 있다. 시험지 원문과 그림의 출처는 한국교육과정평가원이다. PDF 전체는 저장소와 웹 빌드에서 제외한다.

학년도 | 6월 모의평가 | 9월 모의평가 | 수능 | 도판 수
---|---|---|---|---:
2023 | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20220609/go3/math_main_mun_F4E5W449.pdf) | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20220901/go3/math_main_mun_M85U3M61.pdf) | [확률과 통계](https://wdown.ebsi.co.kr/W61001/01exam/20221117/go3/mathA_mun_JXE21Q5B.pdf) · [미적분](https://wdown.ebsi.co.kr/W61001/01exam/20221117/go3/mathB_mun_4AO46P13.pdf) · [기하](https://wdown.ebsi.co.kr/W61001/01exam/20221117/go3/mathC_mun_F255ZF4A.pdf) | 35
2024 | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20230601/go3/math_main_mun_4276DL9B.pdf) | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20230906/go3/math_main_mun_5L13USVD.pdf) | [확률과 통계](https://wdown.ebsi.co.kr/W61001/01exam/20231116/go3/mathA_1_mun_Y38J49IY.pdf) · [미적분](https://wdown.ebsi.co.kr/W61001/01exam/20231116/go3/mathB_1_mun_13GC1N8A.pdf) · [기하](https://wdown.ebsi.co.kr/W61001/01exam/20231116/go3/mathC_1_mun_82OX9UN1.pdf) | 23
2025 | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20240604/go3/math_main_mun_83T1UW89_1.pdf) | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20240904/go3/math_main_mun_DY1DTNDD_2.pdf) | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20241114/go3/live_main_paper_1_math_2L9PZW2I.pdf) | 24
2026 | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20250604/go3/math_main_mun_T5AWI9DB_2.pdf) | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20250903/go3/math_main_mun_9A36W91J_1.pdf) | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20251113/go3/live_main_paper_1_math_9Q5HR738.pdf) | 25
2027 | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20260604/go3/math_main_mun_KKD67VZI.pdf) | [문제지](https://cdn.kice.re.kr/09mo-27suneung/09mo-27suneung_2.pdf) | [문제지](https://wdown.ebsi.co.kr/W61001/01exam/20261119/go3/live_main_paper_1_math_K63RYJL3.pdf) | 26

2028학년도 [수학 문제지](https://suneung-files.hdh061224.workers.dev/kice-v1/2028_prelim_math_q.pdf?name=2028%EC%98%88%EB%B9%84+%EC%88%98%ED%95%99+%EB%AC%B8%EC%A0%9C%EC%A7%80.pdf)는 12쪽짜리 별도 배포본을 사용했다. 교육부 안내서 부록 114~125쪽의 문항과 대조했다. 12·17·19·21·27·29번의 그림 6개를 `SAMPLE`로 구분했다.

기출 15회에서는 공통 33개, 확률과 통계 34개, 미적분 20개, 기하 46개를 수록했다. 한 이미지 안에 있는 여러 단계나 패널은 함께 두었다. 문항 번호와 본문, 조건만 담은 상자, 수식에 쓰인 기호, 답란은 독립 도판으로 세지 않았다. 표의 ID에는 T, 나머지 도판에는 F를 쓴다.

## 원문과 대조하기

- [PDF 위치와 SHA-256](../../scripts/math/references/sources.json)을 고정했다. 2023·2024학년도 수능은 선택과목별 분권에서 공통 8쪽을 한 번만 사용한다. 공통은 미적분 파일의 첫 8쪽, 각 선택과목은 해당 파일의 9~12쪽이다. 2023학년도 확률과 통계는 EBSi의 짝수형 파일을 사용했고 홀수형과 그림과 위치가 일치하는지 대조했다.
- 학년도와 시행 월, 문항 번호를 확인한 뒤 연접한 가로 이미지 조각을 결합한다. 7개 표는 PDF의 세로 경계선에서 격자를 식별한다. 기출 133개와 예시문항 6개를 합해 그림 132개, 표 7개로 총 139개다.
- `rect`는 원문 왼쪽 위에서 잰 PDF 포인트 좌표 `[left, top, right, bottom]`이다. 표 둘레는 선이 잘리지 않도록 2pt를 더했다. `widthMm`는 이 영역의 폭이다. 기출과 직접 대조하기 위한 PNG는 300dpi 회색조다.
- 두 가지 그림 크기를 구별한다. 도판을 그릴 때는 원문에서 실측한 폭을 우선하고, 실제 편집 크기에 맞춰 위치와 크기를 바꿀 수 있다. KICEDraw가 제공하는 독립 예제에는 예제별 설정이 있다.

저장소 루트에서 Python과 PyMuPDF 1.26.5, Pillow로 다시 만들 수 있다. `--review`를 추가하면 312쪽의 미리보기도 만든다.

```sh
python3 scripts/math/references/extract.py --download --check
```

원문은 `test-results/science-work/exam-pdf/`에 내려받는다. 다음 실행부터는 해시를 검증하고 기존 파일을 사용한다. `--check`는 색인, 크기, 원문 좌표, 이미지 픽셀의 일치 여부를 검사한다.

## 편집본과 원문 대조

과목별 링크에서 **편집**으로 완성본을 열거나 **백지**로 원문을 보며 다시 그릴 수 있다.

| 과목 | 편집본 |
|---|---:|
| [수학 공통](../../examples/catalog/math/math_common.md) | 33 |
| [확률과 통계](../../examples/catalog/math/math_prob.md) | 34 |
| [미적분](../../examples/catalog/math/math_calc.md) | 20 |
| [기하](../../examples/catalog/math/math_geo.md) | 46 |
| [2028 예시문항](../../examples/catalog/math/math_sample.md) | 6 |

```sh
npm run coverage:math
npm run check:references -- --math --regression
npm run check:references -- --math --regression --upmath
```

검사 후 `test-results/reference/math.html`에서 원본, 재현, 겹쳐 보기를 바꾸며 살펴본다. 좌우 방향키로 문항을 넘긴다. 한 문항만 검사할 때는 `--only 2028-SAMPLE-math_sample-Q17-F01`을 붙인다. 기본 검사는 저장된 수식과 로컬 조판을 사용한다. `--upmath`를 붙이면 편집기와 같이 캐시에 없는 수식을 Upmath로 요청하고, 연결이 어려울 때 MathJax를 사용한다.

[대조 기준](../../examples/reference/math-baselines.json)은 두 조판 경로 중 낮은 잉크 IoU의 97%를 소수 둘째 자리까지 내린 값이다. 원본에서 길이와 각도를 보기 좋게 생략한 경우에는 문제의 수학적 조건을 우선했다. 픽셀 대조와 별도로 [점 이동](../../test/math/motion.test.ts)과 [공간도형](../../test/math/spatial.test.ts)에서 작도 관계를 검사한다.
