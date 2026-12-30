[English](./README.md) · 한국어

# 건축 도면 제작 워크플로우

건축 도면, 시각화, 편집 작업에서 나온 스크립트와 작업 기록이다. 문서마다 실제로 실행하고 확인한 것과 확인하지 않은 것을 구분해 적었다.

## 사례 연구

| 사례 | 내용 |
|---|---|
| [Janowiec Castle, Firlej Wing](./case-studies/janowiec-castle/README.ko.md) | Rhino 모델에서 검증된 도면과 A3 포트폴리오까지: 선 정리, 채색 오류, 축척 확인, InDesign 스크립트 |

## 워크플로우

| 워크플로우 | 내용 | 시험 방법 |
|---|---|---|
| [선 정리](./workflows/linework-processing/README.ko.md) | 중복 선 제거, 겹친 선 병합, 곡선 조각 잇기 | 자동 테스트 |
| [도면 검증](./workflows/drawing-verification/README.ko.md) | 선 정렬, 사라진 선, PDF 도면의 실제 축척 측정 | 자동 테스트 |
| [InDesign 포트폴리오](./workflows/indesign-portfolio/README.ko.md) | 내용 파일로 문서를 만들고 출력, 패키지, 검사까지 실행 | 모의 시험, InDesign 2026에서 예제 1회 실행 |

## 기여

건축 설계, 작업 방향, 평가 기준은 Hyojeong Choi가 정했다. 스크립트는 AI 도구 Claude의 도움을 받아 만들었다. 검증은 자동 테스트와 사용자가 지켜보는 실행으로 했다.

## 라이선스

| 부분 | 조건 |
|---|---|
| `workflows/`의 코드, 테스트, 안내문 | [MIT](./LICENSE) |
| `case-studies/`의 건축 설계, 이미지, 도면, 글 | [© Hyojeong Choi. All rights reserved](./case-studies/LICENSE.md). MIT 라이선스가 적용되지 않음 |

글꼴과 라이브러리는 포함하지 않았다. 각각의 라이선스를 따른다.
