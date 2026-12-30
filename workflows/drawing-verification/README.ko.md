[English](./README.md) · 한국어

# 도면 검증

3D 모델로 만든 도면을 확인하는 검사 세 가지다. 측정하고 보고할 뿐, 선을 옮기거나 바꾸지 않는다.

| 스크립트 | 확인하는 것 |
|---|---|
| `alignment_check.py` | 벡터 선이 렌더의 경계에서 얼마나 떨어져 있는가 |
| `continuity_audit.py` | 선 정리 중에 기록된 이유 없이 사라진 선이 있는가 |
| `pdf_scale_check.py` | 내보낸 PDF의 도면이 표기한 축척과 실제로 같은가 |

## 사용

```
pip install -r requirements.txt
python alignment_check.py lines.json normal.png result.json --grid 8,5 --exclude-layer Glass
python continuity_audit.py source.json kept.json excluded.json result.json --size 3840,2160
python pdf_scale_check.py config.json
```

**선 파일**은 픽셀 좌표 목록이다. 점 2개는 직선, 4개는 3차 베지어 곡선이다.

```json
[{ "points": [[80, 80], [180, 80]], "layer": "Frame", "class": "frame", "behind_glass": false }]
```

**축척 설정:** `crop`은 SVG에서 보이는 부분이며 SVG 단위로 적는다. `x`와 `y`는 쪽에서 도면의 왼쪽 위 모서리 위치(mm)다. 도면이 없거나 축척이 틀리면 오류로 끝난다.

```json
{ "pdf": "sheet.pdf", "tolerance": 0.001,
  "drawings": [{ "id": "plan", "page": 1, "svg": "plan.svg", "groups": ["WALLS"], "x": 30, "y": 40,
                 "crop": [0, 0, 1000, 600], "margin": 0, "model_mm_per_unit": 50, "denominator": 200 }] }
```

## 결과 읽는 법

- **정렬:** 값이 크면 확인할 곳이라는 뜻이지 오류라는 증거는 아니다. 패스에 경계가 없거나 비슷한 평행선이 반복되면 측정이 미끄러진다. 유리 이음선은 경계가 남지 않는 경우가 많으니 레이어를 제외한다.
- **사라진 선:** 가까운 평행선을 합친 곳이 작은 손실로 나올 수 있다.
- **축척:** SVG에서 polyline과 polygon의 `points`만 읽는다. SVG path와 transform은 지원하지 않는다.

## 테스트

`python -m pytest tests`로 새로 만든 단순 도형 테스트 11개를 실행한다. 일부러 옮긴 선, 지운 선, 97%로 출력한 쪽, 도면이 빠진 쪽을 포함한다. Linux의 Python 3.13과 `requirements.txt`의 버전에서 확인했다.

프로젝트 자료에서는 렌더 1장의 정렬과 2장의 사라진 선 검사가 원본 스크립트와 완전히 같았다. 축척 검사는 최종 포트폴리오의 도면 5개를 표기 축척과 0.01% 이내로 읽었다. 이 버전은 pdfplumber를 쓰고, 원본 스크립트는 PyMuPDF를 썼다. 프로젝트 자료는 여기에 넣지 않았다.

## 기여

건축 설계, 작업 방향, 평가 기준은 Hyojeong Choi가 정했다. 스크립트는 AI 도구 Claude의 도움을 받아 만들었다. 검증은 자동 테스트와 사용자가 지켜보는 실행으로 했다.
