# 렌더링 (조명 · 반사 · 재질 · 강조)

모든 제품 공통. 수치는 시작값이고, 스크린샷을 보며 조정한다. 제품 하나에만 맞춘 값(특정 색 코드 등)은 여기 적지 않는다.
참고: 펫드라이룸 매뉴얼의 설정(스튜디오 HDRI · Neutral 톤매핑 · 그림자 키 라이트 1개 · ShadowMaterial · OutlinePass)을 바탕으로 했다.

## 규칙
- L1. **톤매핑은 Neutral**(`THREE.NeutralToneMapping`, 노출 0.95~1.0). ACES + RoomEnvironment만 쓰면 흰 제품이 회색으로 눌리거나 하얗게 날아가 CG처럼 보인다.
- L2. **반사 환경은 스튜디오 HDRI**를 PMREM으로 쓴다. `scene.environmentIntensity` 0.4~0.75, `environmentRotation.y`로 하이라이트 위치 조정. HDRI가 오기 전에는 RoomEnvironment로 먼저 그린다.
  - 에셋(둘 다 Poly Haven 계열 CC0): `assets/env/studio.exr`(EXRLoader) 또는 `assets/env/studio_small_03_1k.hdr.json`(RGBELoader). 아티팩트 호스팅은 .exr/.hdr를 못 올리므로 base64 JSON으로 감싸 `parse()`로 읽는다(DataTexture flipY 기본값 유지).
- L3. **조명은 그림자를 드리우는 키 라이트 1개 + 약한 흰 보조광.** 키 라이트는 정면이 아니라 **옆·위에서 비스듬히** 비춰 곡면에 명암 그라데이션이 생기게 한다. 색 있는 림·반구광은 밝은 외장에 색을 묻히므로 쓰지 않는다.
  - 바닥: `ShadowMaterial` 그림자 받이 + 약한 방사형 접지 그림자. 받침대는 **환경 반사를 받지 않는 무광**(MeshLambert) — PBR 재질은 비스듬히 볼 때 HDRI를 반사해 회색으로 뜬다.
  - GTAO 같은 화면 공간 AO는 실루엣에 점 노이즈가 생기기 쉬워 기본으로 넣지 않는다.
- L4. **사출 플라스틱**: 흰색은 순백이 아니라 약간 따뜻한 오프화이트. 광택은 실물에 맞춰 `roughness 0.25~0.5`, `clearcoat 0~0.37`(유광이면 높게, 무광이면 낮게). 클리어코트를 너무 세게 주면 장난감처럼 보인다.
- L5. **단계 대상 강조는 외곽선(OutlinePass).** 프레넬 가산 글로우는 밝은 제품을 하얗게 날려 버린다. 경고 단계는 외곽선 색만 danger로.
- L6. **렌더링은 필요할 때만**: 상태 변화, 카메라 이동·자동 회전, 강조 맥동, 소품 애니메이션이 있을 때만 그리고 가만히 있으면 0프레임. 그림자 맵은 `autoUpdate=false`로 두고 바뀔 때만 갱신.
  - 픽셀 비율 상한 1.75, 프레임 간격이 25ms를 넘으면 0.25씩 낮춘다(최소 1).
  - 불투명 외장은 기본 `MeshStandardMaterial`, 클리어코트가 필요한 유광 외장·유리·투명 부품만 `MeshPhysical`.
  - 공용 코드: `assets/reference-impl/render-setup.js` (`makeOnDemandLoop`, `fixWinding`, HDRI·그림자 설정)

## 설정 시작값
- 렌더러: `outputColorSpace = SRGB`, `shadowMap.enabled`, `PCFShadowMap`, 투명 배경(`setClearColor(0, 0)`)
- 키 라이트: 옆·위에서 비스듬히(예: 왼쪽 위), 세기 1.4~2.0, 그림자 맵 2048, radius 4, bias -0.0002, normalBias 0.012 (제품 높이 ≈1.7 기준)
- 림: 흰색 ≤0.35, 뒤쪽 위
- 그림자 판: `ShadowMaterial` opacity 0.4~0.5 + 부드러운 방사형 접촉 그림자 텍스처. 움직이는 부품·소품 모두 `castShadow`
- 받침대: `MeshLambertMaterial`, 강조색 계열의 아주 어두운 색 + 약한 emissive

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
- OutlinePass: visibleEdgeColor = `--accent`보다 한 단계 진한 색, hiddenEdgeColor = 같은 색 30% 명도, edgeGlow 0.8, edgeThickness 3, edgeStrength 4.2~6.8을 sin(4t)로 맥동
- `selectedObjects` = 단계 target 메시(그룹이면 그룹 통째로). `body`처럼 묶음 키는 외장 부품 전체
- 작은 표시(터치 기호 등)는 외곽선 + 맥동 링을 함께
- resize 때 `composer.setPixelRatio`, `composer.setSize`도 같이
- 투시(x-ray) 외곽 표현에만 가산 프레넬을 쓴다. 셰이더에서 `pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), k)`처럼 **반드시 clamp** — dot이 1을 아주 살짝 넘으면 pow가 NaN이 되어 검은 점선이 생긴다
