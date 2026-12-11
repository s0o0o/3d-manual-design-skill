# 렌더링 (조명 · 반사 · 재질 · 강조)

모든 제품 공통. 수치는 시작값이고, 스크린샷을 보며 조정한다. 제품 하나에만 맞춘 값(특정 색 코드 등)은 여기 적지 않는다.
참고: 펫드라이룸 매뉴얼(스튜디오 HDRI · Neutral 톤매핑 · OutlinePass)과 KIDIO 매뉴얼의 스튜디오 조명(스포트 키 + 차가운 림 + 낮은 반사광 + 빛 받는 어두운 바닥)을 바탕으로 했다.
**조명 값은 제품마다 자동으로 계산한다**: 위치·거리·그림자 범위는 제품 경계 상자 크기에서, 세기·반사 환경은 외장 밝기와 마감(아래 '제품에 맞추기' 표)에서. 한 제품에서 고른 숫자를 그대로 복사하지 않는다.

## 규칙
- L1. **톤매핑은 Neutral**(`THREE.NeutralToneMapping`, 노출 0.95~1.0). ACES + RoomEnvironment만 쓰면 흰 제품이 회색으로 눌리거나 하얗게 날아가 CG처럼 보인다.
- L2. **반사 환경은 스튜디오 HDRI**를 PMREM으로 쓴다. `scene.environmentIntensity` 기본 0.3~0.45(**밝은 제품일수록 낮게** — 높으면 흰 외장이 뿌옇게 떠서 키 라이트의 명암이 사라진다. 유광·금속만 0.5~0.6), `environmentRotation.y`로 하이라이트 위치 조정. HDRI가 오기 전에는 RoomEnvironment로 먼저 그린다.
  - 에셋(둘 다 Poly Haven 계열 CC0): `assets/env/studio.exr`(EXRLoader) 또는 `assets/env/studio_small_03_1k.hdr.json`(RGBELoader). 아티팩트 호스팅은 .exr/.hdr를 못 올리므로 base64 JSON으로 감싸 `parse()`로 읽는다(DataTexture flipY 기본값 유지).
- L3. **스튜디오 조명 = 스포트 키 1 + 림 1 + 약한 반사광 1**, 모두 제품 경계 상자에서 계산한다(`render-setup.js` `setupStudioLights`).
  - **키(SpotLight, 그림자)**: 정면 기준 왼쪽 위에서 비스듬히. 제품까지 거리 ≈ 대각선×2.6(수평 ≈ 대각선×1.6, 높이 ≈ 대각선×2.0), `angle = atan(대각선×0.9 / 거리)`, `penumbra 1`, `decay 2`, 세기 ≈ 3.7 × 거리²(거리가 달라도 제품에 닿는 밝기가 같게). 바닥에 **빛 웅덩이**(가운데 밝고 가장자리로 어두워짐)가 생기고 제품 면에 위→아래 밝기 차이가 생겨 실물 사진처럼 보인다. 방향광(Directional) 키는 화면 전체가 고르게 밝아 CG처럼 보인다.
  - **림(Directional)**: 카메라 반대편 위(뒤쪽)에서, **연한 차가운 흰색**(예: `#cfdcff`). 실루엣 가장자리가 배경에서 떨어져 보이게 한다. 채도 높은 색(시안·강조색 등)은 외장에 색을 묻히므로 쓰지 않는다. 필요하면 반대쪽 뒤에 따뜻한 흰색 백라이트를 림의 ½로.
  - **반사광(fill)**: 키 반대쪽 낮은 곳에서 키의 ~15%. 그림자 쪽 면이 납작하게 죽지 않게 하는 정도. 반구광(Hemisphere)은 쓰지 않는다.
  - **그림자**: `PCFShadowMap`, 맵 2048, `radius ≈ 7`, `blurSamples 16`(가장자리가 부드럽게 번진 스튜디오 그림자), `bias -0.0002`, `normalBias` ≈ 대각선×0.004, `near/far`는 키 거리 ± 대각선.
  - **바닥**: 제품에 맞게 그림자만 또는 경계 없는 바닥 + 바깥으로 사라지는 그림자 받이 + 약한 방사형 접촉 그림자 → L8.
  - GTAO 같은 화면 공간 AO는 바닥에 줄무늬·실루엣에 점 노이즈가 생겨 기본으로 끈다. 틈의 어두움은 재질로 낸다(L4).
- L4. **사출 플라스틱**: 흰색은 순백이 아니라 약간 따뜻한 오프화이트. 광택은 실물에 맞춰 `roughness 0.3~0.5`. 유광 흰 외장은 `MeshPhysical` `clearcoat 0.4~0.45`, `clearcoatRoughness ≈ 0.22`, `sheen ≈ 0.25`(곡면 가장자리가 부드럽게 빛남). 무광은 clearcoat 0~0.2. 클리어코트를 0.6 넘게 주면 장난감처럼 보인다.
  - **구멍·틈·홈 안쪽**(스피커 구멍, 통풍구, 버튼 둘레 틈)은 바깥 면보다 명도를 0.5 이상 낮춘 별도 재질(roughness 0.85)로 깊이를 만든다.
  - **금속 소품·부품**(크롬 수전, 금속 너트, 스테인리스 판)은 전체 반사 환경(L2)을 낮춘 만큼 재질 `envMapIntensity ≈ 1.8~2.4`로 되돌린다. 안 그러면 금속이 검게 죽는다.
- L5. **단계 대상 강조는 외곽선(OutlinePass).** 프레넬 가산 글로우는 밝은 제품을 하얗게 날려 버린다. 경고 단계는 외곽선 색만 danger로.
- L6. **렌더링은 필요할 때만**: 상태 변화, 카메라 이동·자동 회전, 강조 맥동, 소품 애니메이션이 있을 때만 그리고 가만히 있으면 0프레임. 그림자 맵은 `autoUpdate=false`로 두고 바뀔 때만 갱신.
  - 픽셀 비율 상한 1.75, 프레임 간격이 25ms를 넘으면 0.25씩 낮춘다(최소 1).
  - 불투명 외장은 기본 `MeshStandardMaterial`, 클리어코트가 필요한 유광 외장·유리·투명 부품만 `MeshPhysical`.
  - 공용 코드: `assets/reference-impl/render-setup.js` (`makeOnDemandLoop`, `fixWinding`, HDRI·그림자 설정)

- L7. **배경은 저채도 스튜디오 톤.** 테마색을 쨍하게 깔지 않는다: 위가 조금 밝고 아래로 어두워지는 세로 그라데이션 + **제품 뒤에 은은한 방사형 밝음**(제품이 빛 속에 선 것처럼). 테마(강조)색은 UI 강조에만 쓴다(바닥에도 쓰지 않는다, L8). 어두운 제품이면 같은 구조를 밝은 회색 톤으로(theming.md §3).
- L8. **바닥은 제품에 맞게 두 가지 중 고른다** (원통 받침대 + 강조색 테두리는 어느 쪽에서도 쓰지 않는다 — 화면 끝에서 잘리고 싸 보임, 사용자 피드백 '밤티'). `makeStudioStage(scene, r, { tone, floor })`.
  - **그림자만 (`floor: 'shadow'`)**: 제품 자체가 바닥에 놓이는 큰 물건(펫하우스, 가전, 가구처럼 밑면이 넓고 화면을 크게 채우는 것), 소품이 거의 없고 제품 혼자 서 있는 장면. 배경 위에 부드러운 그림자만 → 가장 깔끔하다. 그림자 받이(ShadowMaterial)는 반지름 바깥으로 smoothstep으로 사라지게(직선으로 끊기지 않게), 접촉 그림자로 떠 보이지 않게.
  - **경계 없는 바닥 (`floor: 'seamless'`)**: 작거나 손에 드는 제품, 거치대에 꽂는 제품, 휴대폰·충전기·피부 같은 소품이 제품 옆에 같이 놓이는 장면, 제품을 들어 올리는 단계가 있어 '어디가 바닥인지' 기준이 필요한 경우. 큰 원판(제품 영역 반지름×3)에 방사형 alphaMap으로 가운데→바깥 투명하게 사라지는 무광 바닥(MeshStandard, roughness ≈0.65, envMapIntensity ≈0.25, 색은 배경보다 한 단계 밝은 저채도), 제품 아래 가산 빛 웅덩이(알파 ≈0.1), 중심을 알려 주는 아주 가는 원 1개(opacity 0.04~0.06), 그림자 받이도 위와 같이 바깥으로 사라지게.
  - 애매하면: 홈 화면 스크린샷을 두 모드로 찍어 비교해 더 깔끔한 쪽을 고른다. 고른 이유를 viewer.js `_stage` 주석에 한 줄 남긴다.
  - 사용자가 어느 쪽을 원한다고 하면 그 말이 우선.
  - 강조색은 바닥에 쓰지 않는다. 코드: `render-setup.js` `makeStudioStage`.

## 설정 시작값 (경계 상자 기준, `setupStudioLights`가 계산)
- 렌더러: Neutral, 노출 0.95~1.0(흰 외장이 날아가면 노출을 내리지 말고 외장 색을 오프화이트로), `outputColorSpace = SRGB`, `PCFShadowMap`, 투명 배경(`setClearColor(0, 0)`), MSAA 4
- 키: SpotLight `#fff4e6`, 위 L3 공식 (대각선 2.3이면 거리 ≈ 5.9, 세기 ≈ 130, angle ≈ 0.34)
- 림: `#cfdcff` 1.0~1.1 / 따뜻한 백라이트 `#ffe9d6` 0.55 / 반사광 `#dfe7ff` 0.35
- 반사 환경: 0.34(밝은 제품) ~ 0.45(어두운 제품)

## 제품에 맞추기 (자동 조정)
외장 주색의 명도 L(0~1, HSL)과 마감으로 고른다. 여러 색이면 화면에서 가장 넓은 면 기준.

| 제품 | 키 | 림 | 반사 환경 | 바닥 | 배경 |
|---|---|---|---|---|---|
| 밝은 외장 (L > 0.6, 흰·파스텔) | 기준 | ≈1.0 | 0.3~0.35 | 짙은 저채도(명도 8~12%) | 짙은 스튜디오 톤 |
| 중간 (0.3 ≤ L ≤ 0.6) | 기준 | ≈1.3 | 0.4 | 짙은 저채도 | 짙은 스튜디오 톤 |
| 어두운 외장 (L < 0.3, 검정·진회색) | ×0.9 | ≈1.6 | 0.45 | 중간 회색(명도 35~45%) | 밝은 스튜디오 톤 |
| 피아노 유광·금속 (`finish: 'gloss'`/`'metal'`) | 기준 | 기준 | 0.5~0.6 | — | — |
| 무광·실리콘·패브릭 (`finish: 'matte'`) | ×1.1 | 기준 | 0.3 | — | — |

코드: `const tone = toneOf(외장색); setupStudioLights(scene, new THREE.Box3().setFromObject(product), { tone, finish }); makeStudioStage(scene, 제품영역반지름, { tone, floor });  // floor는 L8 표로` — 보통 사출 플라스틱은 `finish: 'satin'`(기본).
- 크기는 공식이 알아서 맞춘다(제품을 1~3 월드 단위로 정규화해 두면 그림자 맵 해상도가 일정).
- 확인 순서: 홈 스크린샷에서 ① 바닥(그림자만 모드면 제품 주변)에 빛 웅덩이·부드러운 그림자 ② 제품 정면에 위→아래 밝기 차이 ③ 윤곽이 배경과 구분 ④ 흰 면이 날아가거나 회색으로 죽지 않음. 하나라도 안 되면 위 표의 해당 값만 한 단계 옮긴다.

## 재질 (CAD 색은 무시하고 다시 입힌다)
| 부위 | 재질 |
|---|---|
| 플라스틱 외장 | L4 |
| 그릴 패널 | 같은 계열 조금 어둡게, DoubleSide |
| 투명 컨테이너 | opacity .2, clearcoat 1, depthWrite false, renderOrder 높게 |
| 금속(드럼, 축) | metalness 1, roughness .22 |
| 손잡이·래치·받침 | 차콜, roughness .55 |
| 조작 패널 | 검정 유리 + 캔버스 텍스처(toneMapped false) |

| 제품 | 외장 | 포인트 |
|---|---|---|
| 가전(플라스틱) | L4 | 검정 유리 패널 |
| 가구(원목·합판) | MeshStandard, roughness .7, 나뭇결 색 2톤 | 철물은 metalness 1 |
| 금속 공구·기계 | metalness .8~1, roughness .3 | 고무 손잡이 roughness .9 |
| 투명 부품 | opacity .15~.25, depthWrite false | 각인은 3d-staging M1대로 |

## 강조 (외곽선) 구성
- EffectComposer(렌더 타깃 samples 4) → RenderPass → OutlinePass → OutputPass, 매 프레임 `composer.render()`
- OutlinePass: visibleEdgeColor = `--accent`보다 한 단계 **밝은** 색(어두운 무대에서 잘 보이게), hiddenEdgeColor = 같은 색 45% 명도, edgeGlow 1.5, edgeThickness 4, edgeStrength 6~11을 sin(4t)로 맥동
- `selectedObjects` = 단계 target 메시(그룹이면 그룹 통째로). `body`처럼 묶음 키는 외장 부품 전체
  - 대상 하나가 여러 메시로 이뤄지면(직접 만든 소품, 밸브 묶음 등) **묶음 전체**를 넣는다. 키 목록을 펼친 뒤 앞에서 몇 개만 자르면(slice) 대상의 일부만 빛난다 → 키마다 메시 묶음을 돌려주는 `groupOf(key)`를 두고 `selectedObjects = groupOf(keys[0])`.
- 작은 표시(터치 기호 등)는 외곽선 + 맥동 링을 함께
- resize 때 `composer.setPixelRatio`, `composer.setSize`도 같이
- 투시(x-ray) 외곽 표현에만 가산 프레넬을 쓴다. 셰이더에서 `pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), k)`처럼 **반드시 clamp** — dot이 1을 아주 살짝 넘으면 pow가 NaN이 되어 검은 점선이 생긴다
