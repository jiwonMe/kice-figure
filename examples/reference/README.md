# 기출 파일

[과목별 도판 목차](../README.md) · [사회탐구 지도](../catalog/social/maps.md) · [원본](../../reference) · [프로젝트 길잡이](../../docs/project-layout.md)

기출 ID는 학년도, 시험, 과목, 문항 번호, 자료 번호 순서입니다. 예를 들어 [2027-CSAT-hangukji-Q11-F01.figure.json](2027-CSAT-hangukji-Q11-F01.figure.json)은 2027학년도 수능 한국지리 11번의 첫 번째 그림입니다.

- `*.figure.json`은 편집 가능한 원본입니다. SVG가 함께 있는 도판도 있습니다.
- `cases.json`과 `*-baselines.json`은 회귀 검사 목록과 기준값입니다.
- 이 폴더의 경로를 사용 중인 편집기, 문서와 테스트가 있습니다. 과목별 분류와 링크는 `npm run catalog:build`로 갱신합니다.
