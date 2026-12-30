[English](./README.md) · 한국어

# InDesign 포트폴리오

내용 파일로 문서를 만들고, 출력하고, 패키지로 묶고, 검사하는 InDesign 스크립트 두 개다. 실행할 때마다 새 폴더에 저장하므로 기존 파일을 덮어쓰지 않는다.

> **상태:** 2026년 12월 31일, Windows PC 한 대의 InDesign 2026 (21.6) 한국어판에서 두 스크립트로 예제를 오류 없이 실행했다. 그다음 PDF를 직접 보고 치수를 쟀다. 다른 버전과 컴퓨터에서는 시험하지 않았다.

| 스크립트 | 하는 일 |
|---|---|
| `RUN_Build.jsx` | 링크와 글꼴 확인, 스타일·그리드·쪽 생성, 도면마다 출력 시험, INDD·IDML·PDF·패키지 저장 |
| `RUN_Finalise.jsx` | 승인한 문서를 복사해 검토 레이어를 끄고, 고품질 PDF와 작은 PDF를 내보내고, 패키지 안의 문서를 직접 열어 링크·글꼴·글을 검사 |

| 파일 | 내용 |
|---|---|
| `scripts/common/layout_config.jsxinc` | 판형, 그리드, 색, 레이어, 스타일 |
| `scripts/common/indesign_helpers.jsxinc` | 기록, 배치, 검사, 출력 함수 |
| `scripts/project/content.jsxinc` | 쪽에 들어가는 모든 내용. 예제는 가상의 파빌리온 |
| `scripts/project/finalise_settings.jsxinc` | 원본 폴더, 이름, PDF 설정 |

## 예제 실행

1. 예제 파일을 만든다.
   ```
   pip install reportlab pillow
   python example/make_example_links.py
   ```
2. [Inter](https://github.com/rsms/inter)를 받아 Regular, SemiBold, Bold를 설치한다. OTF 파일 3개는 `scripts` 옆에 새로 만든 `Fonts` 폴더에도 복사한다. 글꼴은 저장소에 없다.
3. InDesign의 스크립트 패널에서 **사용자** 폴더를 오른쪽 클릭해 폴더를 연다. `indesign-portfolio` 폴더 전체를 그 안에 복사한다.
4. 패널에서 `indesign-portfolio/scripts/RUN_Build.jsx`를 더블클릭한다. 결과는 `indesign-portfolio/Build_R01`에 있다.
5. 내보낸 PDF를 확인한다. 맞으면 문서를 닫고 `RUN_Finalise.jsx`를 더블클릭한다. 결과는 `Final_R01`에 있다.

결과 폴더마다 문제가 생긴 단계를 알 수 있는 `RUN_LOG.txt`와 `RUN_RESULT.json`이 있다. 둘 다 PC의 파일 경로가 들어 있으니 확인 없이 공유하지 않는다. 패키지 폴더에는 PC의 글꼴 사본이 들어 있으니 공개하지 않는다.

예제에서는 최종 PDF 두 개의 크기가 같다. 이미지가 이미 200 ppi보다 낮아 줄일 것이 없기 때문이다.

## 검사 항목

누락된 링크와 글꼴, 넘친 글, 쪽을 벗어난 항목, 100%가 아닌 도면, 출력에서 사라진 도면, 패키지 밖을 가리키는 링크를 알려준다.

**실행한 뒤에는 항상 PDF를 직접 본다.** 원본 프로젝트에서 도면이 빠졌는데도 문제가 없다고 나온 적이 있다. 출력 시험은 그 뒤에 추가했다.

## 테스트

```
cd tests
npm install
npm test
```

InDesign을 흉내 낸 시험 6개다. 전체 실행, 두 번째 실행, 링크 누락, 글꼴 누락, 출력에서 사라진 도면, 패키지 밖 링크를 다룬다. 레이아웃이 아니라 동작 순서를 확인한다. Linux의 Node 22에서 확인했다.

## 기여

건축 설계, 작업 방향, 평가 기준은 Hyojeong Choi가 정했다. 스크립트는 AI 도구 Claude의 도움을 받아 만들었다. 검증은 자동 테스트와 사용자가 지켜보는 실행으로 했다.
