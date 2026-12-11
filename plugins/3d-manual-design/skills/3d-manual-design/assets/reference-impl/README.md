# 레퍼런스 구현 — 기본 엔진 `base-engine/` (조작형 + 유지관리형 + 문제해결형 + 안내형)

`base-engine/`의 `app.js`(단계 진행·입력·TTS 연동)는 제품과 무관한 공용 엔진이다. `data.js`, `panel.js`, `viewer.js`의 부품·카메라·모드 이름은 처음 만든 예시 제품(조작 패널이 있는 주방 가전) 값이니, 새 제품에서는 이 세 파일을 제품에 맞게 새로 쓴다.

새 제품을 만들 때 출발점으로 복사해 쓴다. 공용 틀과 제품 전용 부분을 구분해 두었다.

| 파일 | 공용/제품 | 새 제품에서 할 일 |
|---|---|---|
| `index.html` | 공용 | 그대로 (title, meta만 수정) |
| `css/style.css` | 공용 | `:root` 토큰만 교체 (`references/theming.md`) |
| `js/icons.js` | 공용 | 기능 아이콘 추가 |
| `js/tts.js`, `js/sound.js` | 공용 | 읽기 치환 규칙(FIX)에 제품 용어 추가 |
| `js/app.js` | 공용 엔진 | 새 action(dial, insert 등)이 필요하면 포인터 처리에 추가 |
| `js/viewer.js` | **절반 제품** | `CAMERAS`, `load()`의 재질표·피벗·소품, `apply()`의 상태→움직임 매핑을 새로 작성 |
| `js/panel.js` | **제품** | 조작 패널이 있는 제품만. 없으면 삭제하고 viewer에서 panelMesh 제거 |
| `js/data.js` | **제품** | PRODUCT, CATEGORIES, BASE_STATE, FUNCTIONS, SHEETS, PART_LABELS 전부 새로 |

## 모델 · 검수 스크립트
- `stp2glb.py` — STEP → 부품별 GLB (OCP + trimesh). 이후 부품 그룹 이름 붙이기 → gltf-transform `weld/simplify/quantize`
- `find_marks.py`, `extract_marks.py` — CAD 각인 글자 찾기·추출 (3d-staging M1)
- `mark_counters.py` — 각인 글자 속 섬(B·O 안쪽)을 바탕으로 돌리는 판정 (3d-staging M10)
- `qa_try_all.py` — 모든 기능을 직접 해보기로 끝까지 자동 진행 (Playwright)

## 렌더링
`base-engine/js/viewer.js`의 조명·강조는 이전 방식(ACES + RoomEnvironment + 프레넬 글로우)이다. 새 제품은 `references/rendering.md`(L1~L7)대로 바꿔 쓴다: Neutral 톤매핑, 스튜디오 HDRI, 그림자 키 라이트, ShadowMaterial, OutlinePass.

## 렌더링 · 최적화 공용 코드
- `render-setup.js` — Neutral 톤매핑, 스튜디오 HDRI 반사, **제품 크기·밝기에 맞춰 자동 계산하는 스튜디오 조명**(`setupStudioLights`, `toneOf`, `makeStudioStage` 경계 없는 바닥), 유광·홈 재질(`glossPlastic`, `recess`), `fixWinding`, 필요할 때만 그리는 렌더 루프 (rendering.md L1~L8)
- `simplify-by-part.mjs` — 부품별 단순화 강도 (3d-staging M3)
- `stp2glb.py` 인자: `in.stp out.glb [선형편차mm=0.4] [각도rad=0.35]` → 권장 `0.25 0.2`, CAD 곡면 법선 포함
- HDRI: `../env/studio.exr`, `../env/studio_small_03_1k.hdr.json`
- 녹음 음성 생성: `../tts/` (design-rules U13)
- 실제 적용 예: OLIVPET 스마트 펫하우스 매뉴얼(리깅 반려동물·녹음 음성·필요할 때만 그리기), 헬로키티 공기청정기 매뉴얼(외곽선 강조·둘러보기/동작 보기·안내 문서 분리)

