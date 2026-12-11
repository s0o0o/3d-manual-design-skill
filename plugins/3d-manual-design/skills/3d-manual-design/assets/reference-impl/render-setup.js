// 제품 렌더링 · 최적화 공용 코드 (rendering.md L1~L7)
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
  renderer.shadowMap.type = THREE.PCFShadowMap;          // radius·blurSamples로 부드럽게 (L3)
  renderer.shadowMap.autoUpdate = false;          // 상태가 바뀔 때만 needsUpdate = true
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
}

// 2) 반사 환경: 스튜디오 HDRI (로딩 전 RoomEnvironment 임시). 세기는 studioPreset().env (밝은 제품 0.3~0.35, 어두운 제품 0.45)
export function setupEnvironment(renderer, scene, url, onReady, intensity = 0.34) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = intensity;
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

// 3) 스튜디오 조명 (L3, L7): 스포트 키 1 + 차가운 림 1 + 낮은 반사광 1. 모두 제품 경계 상자에서 계산한다.
//    bbox: 제품 전체 THREE.Box3 (바닥 위에 놓인 상태). 제품마다 숫자를 고치지 말고 opts만 고른다.
//    opts.tone: 'light' | 'mid' | 'dark' — 외장 주색 명도. 모르면 toneOf(외장 색)으로.
//    opts.finish: 'satin'(보통 사출 플라스틱, 기본) | 'gloss'(피아노 유광) | 'matte'(무광·실리콘·패브릭) | 'metal'
export function toneOf(color) {
  const hsl = {}; new THREE.Color(color).getHSL(hsl, THREE.SRGBColorSpace);   // 화면에 보이는 명도 기준
  return hsl.l > 0.6 ? 'light' : hsl.l < 0.3 ? 'dark' : 'mid';
}
export function studioPreset({ tone = 'light', finish = 'satin' } = {}) {
  const p = { key: 1, rim: 1.05, env: 0.34, pedestal: 0x151827};   // 밝은 외장 기준
  if (tone === 'mid') Object.assign(p, { rim: 1.3, env: 0.4 });
  if (tone === 'dark') Object.assign(p, { key: 0.9, rim: 1.6, env: 0.45, pedestal: 0x5d6068 });
  if (finish === 'gloss') p.env = 0.5;
  if (finish === 'metal') p.env = 0.58;
  if (finish === 'matte') { p.key *= 1.1; p.env = 0.3; }
  return p;
}
export function setupStudioLights(scene, bbox, opts = {}) {
  const P = studioPreset(opts);
  const size = bbox.getSize(new THREE.Vector3()), c = bbox.getCenter(new THREE.Vector3());
  const diag = size.length();
  // 키: 정면(+z) 기준 왼쪽 위. 제품까지 거리 ≈ 대각선×2.6 (수평 ≈1.6, 높이 ≈2.0)
  const pos = new THREE.Vector3(-0.75, 0, 0.66).normalize().multiplyScalar(diag * 1.6);
  pos.y = diag * 2.0; pos.add(new THREE.Vector3(c.x, bbox.min.y, c.z));
  const dist = pos.distanceTo(c);
  const key = new THREE.SpotLight(0xfff4e6, 3.7 * dist * dist * P.key, 0, Math.atan(diag * 0.9 / dist), 1.0, 2);
  key.position.copy(pos); key.target.position.set(c.x + size.x * 0.05, bbox.min.y + size.y * 0.35, c.z);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = Math.max(0.1, dist - diag); key.shadow.camera.far = dist + diag * 1.5;
  key.shadow.bias = -0.0002; key.shadow.normalBias = diag * 0.004; key.shadow.radius = 7; key.shadow.blurSamples = 16;
  scene.add(key, key.target);
  // 림: 카메라 반대편 위, 연한 차가운 흰색 (채도 높은 색 금지) + 반대쪽 뒤 따뜻한 백라이트 ½
  const rim = new THREE.DirectionalLight(0xcfdcff, P.rim); rim.position.set(c.x + diag * 1.3, c.y + diag * 1.25, c.z - diag * 1.6);
  const back = new THREE.DirectionalLight(0xffe9d6, P.rim * 0.5); back.position.set(c.x - diag * 1.25, c.y + diag * 0.9, c.z - diag * 1.3);
  // 반사광: 키 반대쪽 낮게, 키의 ~15% (그림자 면이 납작하게 죽지 않게)
  const fill = new THREE.DirectionalLight(0xdfe7ff, 0.35 * P.key); fill.position.set(c.x + diag * 1.45, bbox.min.y + diag * 0.25, c.z + diag * 0.8);
  scene.add(rim, back, fill);
  scene.environmentIntensity = P.env;
  return { key, rim, back, fill, preset: P };
}

// 바닥 (L3, L8). radius = 제품·소품이 놓이는 영역 반지름. 받침대(원통)·강조색 테두리는 어느 모드에서도 쓰지 않는다.
//   floor: 'seamless' = 배경으로 녹아드는 무광 바닥 + 은은한 빛 웅덩이 + 가는 원 1개 + 바깥으로 사라지는 그림자 (작은 제품·소품 많은 장면)
//   floor: 'shadow'   = 바닥 없이 바깥으로 사라지는 부드러운 그림자만, 제품이 배경 위에 바로 선다 (큰 바닥 놓임 제품)
export function makeStudioStage(scene, radius, { tone = 'light', shadowOpacity = 0.56, floor: mode = 'seamless' } = {}) {
  const darkStage = tone !== 'dark';   // 밝은·중간 외장 → 어두운 무대, 어두운 외장 → 밝은 무대
  const fade = (stops, n = 512) => {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    const grd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    stops.forEach(([o, col]) => grd.addColorStop(o, col)); g.fillStyle = grd; g.fillRect(0, 0, n, n);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  let floor = null, pool = null, line = null;
  if (mode !== 'shadow') {
    // 1) 바닥: 가운데는 보이고 바깥으로 갈수록 투명 → 화면 끝에서 잘리는 가장자리가 없다
    floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 3, 128), new THREE.MeshStandardMaterial({
      color: darkStage ? 0x241b20 : 0xb9b6b3,   // 배경보다 한 단계 밝은 저채도 (배경 색조에 맞춰 조정)
      roughness: 0.66, metalness: 0, envMapIntensity: 0.25, transparent: true, depthWrite: false,
      alphaMap: fade([[0, '#fff'], [0.22, '#f2f2f2'], [0.5, '#7a7a7a'], [0.78, '#1c1c1c'], [1, '#000']]),
    }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = -2; scene.add(floor);
    // 2) 빛 웅덩이: 제품 아래만 살짝 밝게 (가산, 강조색을 아주 옅게 섞은 흰색)
    pool = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.1, 96), new THREE.MeshBasicMaterial({
      map: fade([[0, 'rgba(255,236,236,0.11)'], [0.45, 'rgba(255,230,230,0.05)'], [1, 'rgba(255,230,230,0)']]),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.001; pool.renderOrder = -1; scene.add(pool);
    // 3) 아주 가는 원 하나 (중심만 알려 주는 정도, 흰색 opacity 0.04~0.06)
    line = new THREE.Mesh(new THREE.RingGeometry(radius * 0.66, radius * 0.662, 192), new THREE.MeshBasicMaterial({
      color: darkStage ? 0xffffff : 0x000000, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide }));
    line.rotation.x = -Math.PI / 2; line.position.y = 0.0012; scene.add(line);
  }
  // 4) 그림자 받이: 반지름 바깥으로 부드럽게 사라짐 (소품 그림자가 직선으로 끊기지 않게)
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.5, 96), new THREE.ShadowMaterial({ color: 0x050103, opacity: shadowOpacity, depthWrite: false }));
  const r0 = (radius * 0.72).toFixed(3), r1 = (radius * 1.45).toFixed(3);
  catcher.material.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec2 vR;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = position.xy;');
    sh.fragmentShader = 'varying vec2 vR;\n' + sh.fragmentShader.replace('opacity * ( 1.0 - getShadowMask() )',
      `opacity * ( 1.0 - getShadowMask() ) * (1.0 - smoothstep(${r0}, ${r1}, length(vR)))`);
  };
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.0015; catcher.receiveShadow = true; catcher.renderOrder = 1; scene.add(catcher);
  return { floor, pool, line, catcher };   // 'shadow'면 floor·pool·line은 null
}

// (이전 방식) 방향광 키 + 흰 보조광. 새 제품은 setupStudioLights를 쓴다.
export function setupLights(scene, size = 6.5) {
  const key = new THREE.DirectionalLight(0xfff6ea, 2.0);
  key.position.set(-9.5, 9, 3.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 30 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = 5;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(9, 4, 2); scene.add(fill);
  return key;
}

// 4) 재질 (L4): 흰 플라스틱은 오프화이트. 유광은 Physical(clearcoat·sheen), 무광은 Standard. 구멍·틈 안쪽은 명도 -0.5 이상
export const whitePlastic = (color = 0xece9e2, o = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, ...o });
export const glossPlastic = (color = 0xe9e4da, o = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.22, sheen: 0.25, sheenRoughness: 0.6, sheenColor: 0xffffff,
    ior: 1.46, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, ...o });
export const recess = (outer, o = {}) => {             // 구멍·틈·홈 안쪽: 바깥 색에서 명도를 0.5 낮춘다
  const hsl = {}; new THREE.Color(outer).getHSL(hsl, THREE.SRGBColorSpace);
  return new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(hsl.h, hsl.s * 0.8, Math.max(0.06, hsl.l - 0.55), THREE.SRGBColorSpace), roughness: 0.85, side: THREE.DoubleSide, ...o });
};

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
      // 내리기만 한다 (L9): 올렸다 내렸다 하면 캔버스가 계속 다시 만들어져 화면이 깜빡인다
      if (avg > 1 / 40 && d > 1) d = Math.max(1, d - 0.25);
      if (d !== dpr) { dpr = d; viewer.renderer.setPixelRatio(d); viewer.resize(); viewer.renderer.render(viewer.scene, viewer.camera); } }
  };
}
