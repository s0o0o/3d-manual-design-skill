// 제품 렌더링 · 최적화 공용 코드 (rendering.md L1~L6)
// viewer.js에 그대로 옮겨 쓰거나 import해서 쓴다. 필요한 three 애드온: RoomEnvironment, EXRLoader(+libs/fflate)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

// 1) 렌더러: Neutral 톤매핑 + 그림자(필요할 때만 갱신) + 픽셀 비율 상한
export function setupRenderer(renderer) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;          // 상태가 바뀔 때만 needsUpdate = true
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
}

// 2) 반사 환경: 스튜디오 HDRI (로딩 전 RoomEnvironment 임시), 세기 0.4~0.7
export function setupEnvironment(renderer, scene, url, onReady) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  scene.environmentRotation.set(0, -0.6, 0);
  loadHDR(url).then(tex => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pmrem.fromEquirectangular(tex).texture; tex.dispose(); onReady && onReady();
  }).catch(e => console.warn('HDRI', e));
}

// .exr 그대로, 또는 base64로 감싼 .json(아티팩트 호스팅용)
export async function loadHDR(url) {
  const L = new EXRLoader();
  if (!url.endsWith('.json')) return L.loadAsync(url);
  const j = await (await fetch(url)).json();
  const bin = Uint8Array.from(atob(j.exr), c => c.charCodeAt(0));
  const d = L.parse(bin.buffer);
  const t = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type);
  if (d.colorSpace) t.colorSpace = d.colorSpace;          // flipY는 기본값(false) 유지
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// 3) 조명: 옆·위에서 비스듬한 키 라이트 1개(그림자) + 약한 보조광. size = 제품 반경(월드 단위)
export function setupLights(scene, size = 6.5) {
  const key = new THREE.DirectionalLight(0xfff6ea, 2.0);
  key.position.set(-9.5, 9, 3.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 30 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = 5;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(9, 4, 2); scene.add(fill);
  // 바닥 그림자 받이
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.32, depthWrite: false }));
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = -0.03; catcher.receiveShadow = true; catcher.renderOrder = -1;
  scene.add(catcher);
  return key;
}

// 4) 재질: 흰 플라스틱은 오프화이트 + 반무광, 단면(FrontSide). 유리·투명만 Physical
export const whitePlastic = (color = 0xece9e2, o = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, ...o });

// 5) STEP 법선을 쓰는 메시: 대칭 복사 부품 등에서 뒤집힌 삼각형 방향을 법선에 맞춘다
export function fixWinding(g) {
  const ix = g.index.array, P = g.attributes.position.array, N = g.attributes.normal.array;
  const ax = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
    ax.set(P[a], P[a + 1], P[a + 2]);
    ab.set(P[b] - ax.x, P[b + 1] - ax.y, P[b + 2] - ax.z); ac.set(P[c] - ax.x, P[c + 1] - ax.y, P[c + 2] - ax.z);
    fn.crossVectors(ab, ac);
    const d = fn.x * (N[a] + N[b] + N[c]) + fn.y * (N[a + 1] + N[b + 1] + N[c + 1]) + fn.z * (N[a + 2] + N[b + 2] + N[c + 2]);
    if (d < 0) { const k = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = k; }
  }
  g.index.needsUpdate = true;
}

// 6) 필요할 때만 그리는 렌더 루프 + 느린 기기에서 해상도 자동 하향
//    viewer.invalidate(true)를 apply()·resize·카메라 zoom 변경에서 부른다. controls 'change'에도 연결.
export function makeOnDemandLoop(viewer, { maxDpr = 1.75 } = {}) {
  let dirty = true, n = 0, sum = 0, dpr = Math.min(window.devicePixelRatio, maxDpr);
  viewer.invalidate = (shadow = false) => { dirty = true; if (shadow) viewer.renderer.shadowMap.needsUpdate = true; };
  viewer.controls.addEventListener('change', () => viewer.invalidate());
  return function frame(dt, moving) {           // moving: 소품 애니메이션 · 회전 등 매 프레임 바뀌는 것이 있으면 true
    if (moving) viewer.renderer.shadowMap.needsUpdate = true;
    const need = dirty || moving || viewer.camTween || viewer.controls.autoRotate || viewer.glowMeshes.length;
    if (!need) return;
    dirty = false;
    viewer.renderer.render(viewer.scene, viewer.camera);
    n++; sum += dt;
    if (n >= 45) { const avg = sum / n; n = 0; sum = 0; let d = dpr;
      if (avg > 1 / 40 && d > 1) d = Math.max(1, d - 0.25); else if (avg < 1 / 58 && d < maxDpr) d = Math.min(maxDpr, d + 0.25);
      if (d !== dpr) { dpr = d; viewer.renderer.setPixelRatio(d); viewer.resize(); } }
  };
}
