// three.js 뷰어 — 모델 로딩, 상태 → 3D 반영, 카메라 프리셋, 피킹, 강조(글로우)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ControlPanel, hitButton, BUTTONS, PANEL_W, PANEL_H } from './panel.js';

// p: 카메라 위치, t: 바라보는 점, k: 거리 배율
export const CAMERAS = {
  home:     { p: [5.6, 2.9, 8.2],  t: [0, -0.25, 0.2], k: 1 },
  front:    { p: [3.4, 1.4, 8.6],  t: [0, -0.6, 0.6], k: 1.45 },
  panel:    { p: [0.55, -0.55, 4.3], t: [0, -0.9, 1.2], k: 1.45 },
  tray:     { p: [3.0, 0.6, 6.4],  t: [-0.5, -1.3, 1.2], k: 1.6 },
  side:     { p: [6.0, 2.6, 6.6],  t: [-0.6, 0.0, 0.9], k: 1.6 },
  drum:     { p: [4.2, 2.6, 6.6],  t: [-0.5, 0.0, 0.8], k: 1.6 },
  latch:    { p: [5.6, 2.9, 1.6],  t: [0.5, 0.6, -0.2], k: 1.55 },
  top:      { p: [2.6, 5.0, 5.2],  t: [0, 1.0, 0.4], k: 1.55 },
  run:      { p: [3.8, 1.2, 6.6],  t: [0, -0.2, 0.7], k: 1.6 },
  dispense: { p: [3.6, 0.2, 5.6],  t: [0, -0.8, 1.5], k: 1.55 },
  back:     { p: [-5.0, 1.8, -8.4], t: [0.2, -1.1, -1.4], k: 1.3 },
};

const PANEL_SIZE = { w: 1.22, h: 1.22 * PANEL_H / PANEL_W, y: -0.98, z: 1.207 };
const SPOUT = new THREE.Vector3(0, -0.2, 1.66);
const CUP = { y: -1.86, z: 1.66, h: 0.92, rTop: 0.3, rBot: 0.23 };

export class Viewer {
  constructor(container) {
    this.el = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.camera.position.set(...CAMERAS.home.p);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    // (이전 방식 조명) 새 제품은 ../render-setup.js의 setupStudioLights(scene, 제품 Box3, { tone, finish }) +
    // makeStudioStage로 바꾼다 — 스포트 키 + 차가운 흰 림 + 낮은 반사광 (rendering.md L3, L7). 색 있는 림·반구광 금지
    const key = new THREE.DirectionalLight(0xfff4e6, 1.6); key.position.set(-4, 8, 6); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xcfdcff, 1.0); rim.position.set(6, 3, -5); this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xdfe7ff, 0.3); fill.position.set(6, 1, 3); this.scene.add(fill);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.2; this.controls.maxDistance = 18;
    this.controls.target.set(...CAMERAS.home.t);
    this.controls.autoRotateSpeed = 0.9;
    this.controls.addEventListener('start', () => { this.userInteracting = true; this.lastInteract = performance.now(); this.camTween = null; });
    this.controls.addEventListener('end', () => { this.userInteracting = false; this.lastInteract = performance.now(); if (this._spCache) this._spCache.dirty = true; });
    this.autoRotate = true; this.idleRotate = false; this.lastInteract = 0;

    this.parts = {};      // key → mesh
    this.pivots = {};
    this.glowMeshes = [];
    this.pickables = [];
    this.panel = new ControlPanel();
    this.state = null;
    this.spinAngle = 0;
    this.off = { x: 0, y: 0 };        // 화면 오프셋(패널에 가려지는 영역 보정)
    this.offTarget = { x: 0, y: 0 };
    this.zoomTarget = 1;
    this.clock = new THREE.Clock();
    this.onFrame = null;

    this._shadow();
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  _shadow() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.25)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6.6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, -2.215, 0.1);
    this.scene.add(m);
  }

  async load(url, onProgress) {
    const loader = new GLTFLoader();

    const gltf = url.endsWith('.json') ? await loadEmbedded(loader, url, onProgress)
      : await loader.loadAsync(url, e => onProgress && e.total && onProgress(e.loaded / e.total));
    const meshes = {};
    gltf.scene.traverse(o => { if (o.isMesh) meshes[o.name] = o; });

    const M = {
      body: new THREE.MeshPhysicalMaterial({ color: 0xf1f0ec, roughness: 0.38, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
      side: new THREE.MeshPhysicalMaterial({ color: 0xe9e8e4, roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide }),
      dark: new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.55 }),
      black: new THREE.MeshPhysicalMaterial({ color: 0x0a0b0d, roughness: 0.15, clearcoat: 1 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xd9dee4, roughness: 0.22, metalness: 1 }),
      clear: new THREE.MeshPhysicalMaterial({ color: 0xeaf6ff, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.2,
        clearcoat: 1, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
      white: new THREE.MeshPhysicalMaterial({ color: 0xfbfbfa, roughness: 0.3, clearcoat: 0.5 }),
      grey: new THREE.MeshStandardMaterial({ color: 0x9aa1aa, roughness: 0.45, metalness: 0.2 }),
      cord: new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.6 }),
    };
    const matFor = {
      base: M.dark, feet: M.dark, deck: M.grey, topHousing: M.body, sideL: M.side, sideR: M.side, backPanel: M.body,
      frontPanel: M.black, drum: M.steel, shaft: M.steel, latchL: M.dark, latchR: M.dark, trayBase: M.dark, trayGrate: M.grey,
      screw: M.white, container: M.clear, containerSeal: M.white, lid: M.dark, spout: M.white, handle: M.dark, cord: M.cord,
    };

    const root = new THREE.Group(); this.scene.add(root); this.root = root;
    for (const [name, mesh] of Object.entries(meshes)) {
      let geo = mesh.geometry;
      geo = toCreasedNormals(geo, THREE.MathUtils.degToRad(34));
      mesh.geometry = geo;
      mesh.material = matFor[name] || M.body;
      mesh.userData.key = name;
      if (name === 'container') mesh.renderOrder = 5;
      this.parts[name] = mesh;
      this.pickables.push(mesh);
    }

    const pivot = (name, p) => { const g = new THREE.Group(); g.position.copy(p); this.pivots[name] = g; return g; };
    const attach = (parent, mesh, pv) => { if (!mesh) return; if (pv) mesh.position.sub(pv); parent.add(mesh); };

    // 정적 본체
    for (const k of ['base', 'feet', 'deck', 'topHousing', 'sideL', 'sideR', 'backPanel', 'frontPanel', 'drum', 'shaft', 'cord'])
      attach(root, this.parts[k]);
    // 물받이
    const tray = pivot('tray', new THREE.Vector3()); root.add(tray);
    attach(tray, this.parts.trayBase); attach(tray, this.parts.trayGrate);
    // 스큐류 (드럼 축 기준)
    const axis = new THREE.Vector3(0, 0.64, 0);
    const screwSlide = pivot('screwSlide', new THREE.Vector3()); root.add(screwSlide);
    const screwSpin = pivot('screwSpin', axis); screwSlide.add(screwSpin);
    attach(screwSpin, this.parts.screw, axis);
    // 잠금 래치
    for (const [k, x] of [['latchL', -0.8], ['latchR', 0.8]]) {
      const pv = new THREE.Vector3(x, 0.99, -0.81);
      const g = pivot(k, pv); root.add(g); attach(g, this.parts[k], pv);
    }
    // 컨테이너 그룹
    const cont = pivot('container', new THREE.Vector3()); root.add(cont);
    attach(cont, this.parts.container); attach(cont, this.parts.containerSeal); attach(cont, this.parts.spout);
    const lidP = new THREE.Vector3(0, 1.93, -0.48); const lid = pivot('lid', lidP); cont.add(lid); attach(lid, this.parts.lid, lidP);
    const hP = new THREE.Vector3(0, 1.12, 1.92); const hd = pivot('handle', hP); cont.add(hd); attach(hd, this.parts.handle, hP);

    // 음료(내용물)
    this.liquidMat = new THREE.MeshPhysicalMaterial({ color: 0x3d8bff, roughness: 0.35, transmission: 0, transparent: true,
      opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, clearcoat: 0.5 });
    const lg = new THREE.BoxGeometry(1.32, 1, 2.0, 1, 1, 1); lg.translate(0, 0.5, 0);
    this.liquid = new THREE.Mesh(lg, this.liquidMat);
    this.liquid.position.set(0, -0.12, 0.45); this.liquid.renderOrder = 4;
    cont.add(this.liquid);
    // 컨테이너 각인 (MIN · MAX · MILKSHAKE/COFFEE MAX) — STEP 원본에서 추출한 글자 메시
    try {
      const mk = await (await fetch(url.replace(/[^/]*$/, 'marks.json'))).json();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(mk.position, 3));
      g.setIndex(mk.index);
      const marks = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.95,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false }));
      marks.renderOrder = 8; marks.userData.key = 'container';
      cont.add(marks); this.marks = marks;
    } catch (e) { console.warn('marks', e); }

    // 조작 패널 (캔버스 텍스처)
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_SIZE.w, PANEL_SIZE.h),
      new THREE.MeshBasicMaterial({ map: this.panel.texture, transparent: true, toneMapped: false }));
    pm.position.set(0, PANEL_SIZE.y, PANEL_SIZE.z); pm.userData.key = 'panel';
    root.add(pm); this.panelMesh = pm; this.pickables.push(pm);

    this._props(root);
    this._glowSetup();
    this.loaded = true;
  }

  _props(root) {
    // 컵
    const pts = [];
    pts.push(new THREE.Vector2(0, 0));
    pts.push(new THREE.Vector2(CUP.rBot, 0));
    pts.push(new THREE.Vector2(CUP.rTop, CUP.h));
    pts.push(new THREE.Vector2(CUP.rTop - 0.015, CUP.h));
    pts.push(new THREE.Vector2(CUP.rBot - 0.015, 0.02));
    const cupMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 });
    this.cup = new THREE.Group();
    const cupMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), cupMat); cupMesh.renderOrder = 7;
    this.cup.add(cupMesh);
    const fillGeo = new THREE.CylinderGeometry(CUP.rTop - 0.02, CUP.rBot - 0.02, CUP.h, 40); fillGeo.translate(0, CUP.h / 2, 0);
    this.cupFillMat = new THREE.MeshPhysicalMaterial({ color: 0x3d8bff, roughness: 0.5, transparent: true, opacity: 0.9 });
    this.cupFill = new THREE.Mesh(fillGeo, this.cupFillMat); this.cupFill.renderOrder = 6;
    this.cup.add(this.cupFill);
    this.cup.position.set(0, CUP.y, CUP.z);
    root.add(this.cup);

    // 출수 줄기
    const sg = new THREE.CylinderGeometry(0.06, 0.07, 1, 16); sg.translate(0, -0.5, 0);
    this.streamMat = new THREE.MeshPhysicalMaterial({ color: 0x3d8bff, roughness: 0.4, transparent: true, opacity: 0.9 });
    this.stream = new THREE.Mesh(sg, this.streamMat); this.stream.position.copy(SPOUT); root.add(this.stream);

    // 원료 병 (투입 연출)
    const bp = [[0, 0], [0.22, 0], [0.24, 0.04], [0.24, 0.62], [0.12, 0.82], [0.09, 0.98], [0.1, 1.02], [0, 1.02]].map(p => new THREE.Vector2(...p));
    this.bottle = new THREE.Group();
    const bottleMesh = new THREE.Mesh(new THREE.LatheGeometry(bp, 32),
      new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, roughness: 0.05, transparent: true, opacity: 0.45, clearcoat: 1, depthWrite: false }));
    bottleMesh.position.y = -1.02; // 병 입구를 원점으로
    const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 24), this.liquidMat.clone());
    bl.position.y = -0.8; bl.material.opacity = 0.85;
    this.bottleLiquid = bl;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.22, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xff6f91, roughness: 0.5 }));
    label.position.y = -0.62;
    this.bottle.add(bottleMesh, bl, label);
    root.add(this.bottle);
    const pg = new THREE.CylinderGeometry(0.035, 0.05, 1, 12); pg.translate(0, -0.5, 0);
    this.pourStream = new THREE.Mesh(pg, this.liquidMat.clone()); root.add(this.pourStream);

    // 세척 천
    const cg = new THREE.BoxGeometry(0.7, 0.08, 0.5, 6, 1, 4);
    const pos = cg.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + Math.sin(pos.getX(i) * 9) * 0.015);
    cg.computeVertexNormals();
    this.cloth = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0x7cc7e8, roughness: 0.95 }));
    root.add(this.cloth);
  }

  // ---------- 강조(글로우) ----------
  _glowSetup() {
    this.glowMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x6ee7ff) }, uTime: { value: 0 }, uAlpha: { value: 1 } },
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uTime; uniform float uAlpha; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(clamp(1.0 - abs(dot(vN, vV)), 0.0, 1.0), 2.2); float p = 0.65 + 0.35*sin(uTime*4.0);
          gl_FragColor = vec4(uColor*(0.18 + f*1.6)*p, (0.22 + f)*uAlpha); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.glowMatRed = this.glowMat.clone(); this.glowMatRed.uniforms.uColor.value = new THREE.Color(0xff5470);
    // 'fill': 크고 흰 부품(본체 전체 등)은 가산 발광이 흰 면에 묻혀 테두리만 빛난다 → 강조색을 반투명하게 덮어 칠한다 (단계에 glow: 'fill')
    this.glowMatFill = new THREE.ShaderMaterial({
      uniforms: this.glowMat.uniforms, vertexShader: this.glowMat.vertexShader,
      fragmentShader: `uniform vec3 uColor; uniform float uTime; uniform float uAlpha; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(clamp(1.0 - abs(dot(vN, vV)), 0.0, 1.0), 1.6); float p = 0.75 + 0.25*sin(uTime*4.0);
          gl_FragColor = vec4(uColor, clamp((0.14 + f*0.85)*p, 0.0, 0.9)*uAlpha); }`,
      transparent: true, depthWrite: false, depthTest: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
  }

  setGlow(keys, color = 'cyan') {
    for (const g of this.glowMeshes) g.parent && g.parent.remove(g);
    this.glowMeshes = [];
    this.panel.highlight = null;
    if (!keys) return;
    if (typeof keys === 'string') { this.panel.highlight = keys.slice(4); return; }
    for (const k of keys) {
      const m = this.parts[k]; if (!m) continue;
      const gm = new THREE.Mesh(m.geometry, color === 'red' ? this.glowMatRed : color === 'fill' ? this.glowMatFill : this.glowMat);
      gm.position.copy(m.position); gm.rotation.copy(m.rotation); gm.scale.copy(m.scale); gm.renderOrder = 20;
      m.parent.add(gm); this.glowMeshes.push(gm);
    }
  }

  // ---------- 상태 반영 ----------
  apply(s) {
    if (!this.loaded) return;
    this.state = s;
    const P = this.pivots;
    P.tray.position.z = (1 - s.tray) * 1.55;
    // 분리한 부품은 앞으로 뺀 뒤 왼쪽 작업대(바닥)로 옮겨 놓는다
    placeOut(P.screwSlide, 1 - s.screw, { z: 2.0, x: -2.3, y: -2.27, z2: 1.4 });
    placeOut(P.container, 1 - s.container, { z: 2.7, x: -4.0, y: -2.0, z2: 0.4 });
    P.latchL.rotation.x = -(1 - s.latch) * 1.25;
    P.latchR.rotation.x = -(1 - s.latch) * 1.25;
    P.lid.rotation.x = -s.lid * 1.75;
    P.handle.rotation.x = s.handle * 0.7;

    // 내용물
    const water = s.liquidKind === 'water';
    const base = new THREE.Color(water ? 0x9ad6ff : 0x2f7dff);
    const ice = new THREE.Color(water ? 0xcfeaff : 0xa9d2ff);
    const col = base.clone().lerp(ice, water ? 0 : s.frost * 0.75);
    this.liquidMat.color.copy(col);
    this.liquidMat.opacity = water ? 0.32 : 0.62 + s.frost * 0.3;
    this.liquidMat.roughness = 0.2 + s.frost * 0.7;
    this.liquid.visible = s.liquid > 0.005;
    this.liquid.scale.y = Math.max(0.001, s.liquid * 1.85);
    this.cupFillMat.color.copy(col); this.streamMat.color.copy(col);
    this.cupFillMat.opacity = water ? 0.45 : 0.92;

    // 컵 / 출수
    this.cup.visible = s.cup > 0.01;
    this.cup.scale.setScalar(0.6 + 0.4 * Math.min(1, s.cup));
    this.cupFill.visible = s.cupFill > 0.01;
    this.cupFill.scale.y = Math.max(0.001, s.cupFill * 0.88);
    const flowing = s.handle > 0.45 && this.cup.visible;
    this.stream.visible = flowing;
    if (flowing) {
      const top = CUP.y + s.cupFill * 0.88 * CUP.h;
      this.stream.scale.set(1, Math.max(0.02, SPOUT.y - top), 1);
    }

    // 병 · 붓기
    const pour = s.pour;
    this.bottle.visible = pour > 0.01;
    this.pourStream.visible = pour > 0.25 && pour < 0.98 && s.lid > 0.6;
    if (this.bottle.visible) {
      const tilt = THREE.MathUtils.smoothstep(pour, 0, 0.3) * 2.1;
      this.bottle.position.set(0.05, 2.55 + (1 - Math.min(1, pour * 4)) * 0.4, 0.25);
      this.bottle.rotation.set(0, 0, 0); this.bottle.rotateX(Math.PI - tilt + 0.25);
      this.bottleLiquid.material.color.copy(base);
      this.bottleLiquid.scale.y = Math.max(0.05, 1 - pour);
      this.pourStream.position.set(0.05, 2.55, 0.25);
      this.pourStream.scale.y = 2.55 - (-0.12 + s.liquid * 1.85);
      this.pourStream.material.color.copy(base);
    }

    // 천
    this.cloth.visible = s.cloth > 0.5;
    if (this.cloth.visible) {
      const w = s.wipe;
      this.cloth.position.set(Math.sin(w * Math.PI * 7) * 0.22, 1.2, -0.3 + w * 1.0);
    }
    // 드럼 광택(닦은 정도)
    this.parts.drum.material.roughness = 0.42 - s.wipe * 0.25;
  }

  // ---------- 카메라 ----------
  goto(name, dur = 1.1) {
    const c = CAMERAS[name]; if (!c) return;
    const t1 = new THREE.Vector3(...c.t);
    const p1 = new THREE.Vector3(...c.p).sub(t1).multiplyScalar(c.k || 1).add(t1);
    if (this._spCache) this._spCache.dirty = true;
    // 카메라는 직선이 아니라 제품 둘레를 도는 궤도로 옮긴다 (반대편 시점으로 갈 때 제품을 뚫고 지나가며 뒤집히지 않게)
    const t0 = this.controls.target.clone();
    const s0 = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(t0));
    const s1 = new THREE.Spherical().setFromVector3(p1.clone().sub(t1));
    let dth = s1.theta - s0.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));   // 짧은 쪽으로 돈다
    const turn = Math.abs(dth) / Math.PI;                                           // 0 ~ 1 (반 바퀴)
    this.camTween = { t0, t1, s0, s1, dth, turn, k: 0, dur: Math.max(0.01, dur * (1 + 0.7 * turn)) };
  }

  // ---------- 피킹 ----------
  pick(clientX, clientY) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const vis = this.pickables.filter(m => isVisible(m) && m.material && !(m.userData.key === 'container' && false));
    const hits = rc.intersectObjects(vis, false);
    if (!hits.length) return null;
    // 투명 컨테이너 뒤에 다른 대상이 있으면 그 대상도 후보로
    const keys = hits.map(h => h.object.userData.key);
    const h0 = hits[0];
    let btn = null;
    const ph = hits.find(h => h.object === this.panelMesh);
    if (ph && ph.uv) btn = hitButton(ph.uv);
    return { key: h0.object.userData.key, keys, button: btn, point: h0.point };
  }

  // 라벨 위치: 부품 경계 상자 중심 (U14, U15의 label.part)
  partAnchor(key) {
    const m = this.parts[key]; if (!m) return null;
    m.updateWorldMatrix(true, true);
    return new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
  }
  toWorld(local) { return new THREE.Vector3(...local); }

  // 대상의 화면 좌표 (손 가이드 위치)
  screenPos(target) {
    let p;
    if (typeof target === 'string' && target.startsWith('btn:')) {
      let id = target.slice(4); if (id === 'modes') id = 'spiked';
      const b = BUTTONS[id]; if (!b) return null;
      p = new THREE.Vector3((b.x - 0.5) * PANEL_SIZE.w, (0.5 - b.y) * PANEL_SIZE.h, 0.01);
      this.panelMesh.localToWorld(p);
    } else if (Array.isArray(target)) {
      const key = target[0] === 'latchL' ? 'latchR' : target[0];
      const m = this.parts[key]; if (!m) return null;
      const c = this._spCache;
      if (!c || c.key !== key || (c.dirty && !this.camTween)) {
        const wp = this._surfacePoint(key);
        this._spCache = { key, local: m.worldToLocal(wp.clone()), dirty: !!this.camTween };
      }
      m.updateWorldMatrix(true, false);
      p = m.localToWorld(this._spCache.local.clone());
    } else if (target && target.isVector3) p = target.clone();
    if (!p) return null;
    const v = p.clone().project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * r.width + r.left, y: (-v.y * 0.5 + 0.5) * r.height + r.top, behind: v.z > 1 };
  }

  // 대상 메시 표면 위, 화면상 중심에 가장 가까우면서 카메라에 보이는 점
  _surfacePoint(key) {
    const m = this.parts[key]; if (!m) return null;
    if (!m.userData.samples) {
      const pos = m.geometry.attributes.position, n = pos.count, step = Math.max(1, Math.floor(n / 400));
      const arr = []; for (let i = 0; i < n; i += step) arr.push(new THREE.Vector3().fromBufferAttribute(pos, i));
      m.userData.samples = arr;
    }
    m.updateWorldMatrix(true, false);
    const pts = m.userData.samples.map(v => v.clone().applyMatrix4(m.matrixWorld));
    const scr = pts.map(v => v.clone().project(this.camera));
    const cx = scr.reduce((a, v) => a + v.x, 0) / scr.length, cy = scr.reduce((a, v) => a + v.y, 0) / scr.length;
    const order = scr.map((v, i) => [Math.hypot(v.x - cx, (v.y - cy) * 0.8), i]).sort((a, b) => a[0] - b[0]);
    const rc = new THREE.Raycaster();
    for (let j = 0; j < Math.min(order.length, 40); j++) {
      const i = order[j][1], v = scr[i];
      rc.setFromCamera(new THREE.Vector2(v.x, v.y), this.camera);
      const hits = rc.intersectObjects(this.pickables.filter(isVisible), false)
        .filter(h => h.object.userData.key !== 'container' || key === 'container');
      if (hits.length && hits[0].object === m) return hits[0].point;
    }
    return pts[order[0][1]];
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    const sz = w + 'x' + h + '@' + this.renderer.getPixelRatio();
    if (sz === this._lastSize) return;   // 같은 크기면 캔버스를 다시 만들지 않는다 (L9: 만들 때마다 화면이 비워져 깜빡임)
    this._lastSize = sz;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this._applyOffset();
    if (this.loaded) this.renderer.render(this.scene, this.camera);   // 크기 바꾼 캔버스는 비워지므로 같은 프레임에 바로 다시 그린다
  }
  _applyOffset() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (Math.abs(this.off.x) + Math.abs(this.off.y) > 0.001) this.camera.setViewOffset(w, h, -w * this.off.x * 0.5, h * this.off.y * 0.5, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  start() {
    const loop = () => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.25, this.clock.getDelta());
      const t = this.clock.elapsedTime;
      if (this.camTween) {
        const c = this.camTween; c.k = Math.min(1, c.k + dt / c.dur);
        const e = c.k < 0.5 ? 4 * c.k ** 3 : 1 - (-2 * c.k + 2) ** 3 / 2;
        this.controls.target.lerpVectors(c.t0, c.t1, e);
        const r = (c.s0.radius + (c.s1.radius - c.s0.radius) * e) * (1 + 0.18 * c.turn * Math.sin(Math.PI * e));   // 크게 돌 땐 살짝 물러났다 다가온다
        const phi = Math.min(Math.PI - 0.05, Math.max(0.05, c.s0.phi + (c.s1.phi - c.s0.phi) * e));
        this.camera.position.setFromSpherical(new THREE.Spherical(r, phi, c.s0.theta + c.dth * e)).add(this.controls.target);
        if (c.k >= 1) this.camTween = null;
      }
      const ox = this.offTarget.x - this.off.x, oy = this.offTarget.y - this.off.y;
      if (Math.abs(ox) + Math.abs(oy) > 0.0005) {
        const k = Math.min(1, dt * 5); this.off.x += ox * k; this.off.y += oy * k;
        this._applyOffset();
      }
      const idle = !this.userInteracting && performance.now() - this.lastInteract > 4000;
      this.controls.autoRotate = this.autoRotate && idle && !this.camTween;
      this.controls.update();
      if (this.state) {
        this.spinAngle += dt * this.state.spin * 5;
        if (this.pivots.screwSpin) this.pivots.screwSpin.rotation.z = this.spinAngle;
        this.panel.draw(this.state, t);
        this.liquid.rotation.z = this.state.spin > 0 ? Math.sin(t * 9) * 0.006 : 0; // 교반 중 출렁임
      }
      this.glowMat.uniforms.uTime.value = t; this.glowMatRed.uniforms.uTime.value = t;
      this.renderer.render(this.scene, this.camera);
      this.onFrame && this.onFrame(dt, t);
    };
    loop();
  }
}

// .gltf(JSON, 버퍼 base64 내장)을 직접 읽어 메모리에서 GLB로 조립.
// data: 주소를 fetch하지 않으므로 엄격한 보안 정책(CSP)의 호스팅에서도 동작한다.
async function loadEmbedded(loader, url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('model ' + res.status);
  const total = +res.headers.get('content-length') || 1900000;
  const reader = res.body.getReader(); const parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onProgress && onProgress(Math.min(0.95, got / total)); }
  const json = JSON.parse(new TextDecoder().decode(await new Blob(parts).arrayBuffer()));
  const b0 = json.buffers[0];
  const b64 = b0.uri.slice(b0.uri.indexOf(',') + 1);
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  delete b0.uri;
  const enc = new TextEncoder();
  let js = enc.encode(JSON.stringify(json));
  const jpad = (4 - js.length % 4) % 4, bpad = (4 - bin.length % 4) % 4;
  const total2 = 12 + 8 + js.length + jpad + 8 + bin.length + bpad;
  const glb = new ArrayBuffer(total2), dv = new DataView(glb), u8 = new Uint8Array(glb);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total2, true);
  dv.setUint32(12, js.length + jpad, true); dv.setUint32(16, 0x4E4F534A, true);
  u8.set(js, 20); u8.fill(0x20, 20 + js.length, 20 + js.length + jpad);
  let o = 20 + js.length + jpad;
  dv.setUint32(o, bin.length + bpad, true); dv.setUint32(o + 4, 0x004E4942, true);
  u8.set(bin, o + 8);
  return loader.parseAsync(glb, '');
}

// u: 0(장착) → 1(분리). 0~0.5 앞으로 빼기, 0.5~1 옆으로 옮겨 내려놓기
function placeOut(obj, u, o) {
  const a = THREE.MathUtils.smoothstep(u, 0, 0.5), b = THREE.MathUtils.smoothstep(u, 0.45, 1);
  obj.position.set(o.x * b, o.y * b + Math.sin(Math.PI * b) * 0.6, o.z * a + (o.z2 - o.z) * b);
}
function isVisible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
