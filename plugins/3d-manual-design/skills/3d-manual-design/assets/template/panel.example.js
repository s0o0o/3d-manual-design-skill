// 조작 패널 — 캔버스 텍스처로 그려서 3D 모델 앞면에 붙인다.
// 버튼 좌표는 0..1 정규화(UV, 좌상단 기준). PDF 5페이지 레이아웃을 따름.
import * as THREE from 'three';

export const PANEL_W = 1024, PANEL_H = 800;

const MODES = [
  { id: 'slush', label: 'Slush', c: ['#ffd56b', '#f2a93b'] },
  { id: 'spiked', label: 'Spiked slush', c: ['#7fd3ff', '#2d7fe0'] },
  { id: 'milkshake', label: 'Milk shake', c: ['#ffc0d2', '#e2718f'] },
  { id: 'soda', label: 'Soda', c: ['#ffe4a8', '#d89a3a'] },
  { id: 'frozen', label: 'Frozen juice', c: ['#ffb36b', '#f07a1f'] },
  { id: 'frappe', label: 'Frappe', c: ['#d9b394', '#8a5a3c'] },
  { id: 'cold', label: 'Cold drinks', c: ['#c98a55', '#6b3b1c'] },
  { id: 'rinse', label: 'Rinse', c: ['#e4ecf3', '#8fa3b5'] },
];
export const MODE_LABEL = Object.fromEntries(MODES.map(m => [m.id, m.label]));

// 버튼 히트 영역
export const BUTTONS = {};
MODES.forEach((m, i) => {
  const col = i % 4, row = Math.floor(i / 4);
  BUTTONS[m.id] = { x: 0.31 + col * 0.125, y: 0.56 + row * 0.19, r: 0.052, kind: 'mode', mode: m };
});
BUTTONS.power = { x: 0.9, y: 0.2, r: 0.055 };
BUTTONS.start = { x: 0.9, y: 0.5, r: 0.055 };
BUTTONS.lock = { x: 0.9, y: 0.78, r: 0.055 };
BUTTONS.hardDown = { x: 0.1, y: 0.17, r: 0.05 };
BUTTONS.hardUp = { x: 0.1, y: 0.86, r: 0.045 };

export function hitButton(uv) {
  // uv: three.js (0..1, 아래가 0) → 캔버스 좌표
  const x = uv.x, y = 1 - uv.y;
  const ar = PANEL_W / PANEL_H;
  let best = null, bd = 1e9;
  for (const [id, b] of Object.entries(BUTTONS)) {
    const dx = (x - b.x) * ar, dy = y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < b.r * 1.5 && d < bd) { bd = d; best = id; }
  }
  return best;
}

export class ControlPanel {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = PANEL_W; this.canvas.height = PANEL_H;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.highlight = null;   // 강조할 버튼 id (또는 'modes')
    this.holdProgress = 0;
    this.pressFx = {};       // id → 눌림 효과 시간
  }

  press(id) { this.pressFx[id] = performance.now(); }

  draw(state, time) {
    const g = this.ctx, W = PANEL_W, H = PANEL_H;
    const blink = Math.sin(time * 6) > 0;
    const on = state.power !== 'off' && state.power !== 'blink';

    // 유리 패널 배경
    g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b0c0f'); bg.addColorStop(1, '#050608');
    g.fillStyle = bg; roundRect(g, 0, 0, W, H, 40); g.fill();
    const sheen = g.createLinearGradient(0, 0, W, H);
    sheen.addColorStop(0, 'rgba(255,255,255,0.07)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; roundRect(g, 0, 0, W, H, 40); g.fill();

    // 디스플레이 (88.8)
    let disp = null;
    if (state.err) disp = blink ? state.err : '';
    else if (on) disp = state.temp.toFixed(1);
    g.save();
    g.textAlign = 'right'; g.textBaseline = 'middle';
    g.font = '700 150px "DSEG7", "Pretendard", monospace';
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillText('88.8', 700, 190);
    if (disp !== null) {
      g.fillStyle = state.err ? '#ff5a5a' : '#f4f8ff';
      g.shadowColor = state.err ? '#ff3b3b' : 'rgba(180,220,255,0.9)'; g.shadowBlur = 24;
      g.fillText(disp, 700, 190);
    }
    g.restore();
    g.font = '600 34px Pretendard, sans-serif'; g.textAlign = 'left';
    g.fillStyle = on ? '#e9eef5' : 'rgba(255,255,255,0.08)';
    g.fillText('°C', 724, 150);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillText('°F', 724, 236);

    // 경도 막대 (아래부터 채움)
    const bars = 10;
    for (let i = 0; i < bars; i++) {
      const y = 260 + i * 38;
      const level = bars - i; // 위가 10
      const lit = on && level <= state.hard;
      g.fillStyle = lit ? (level > 6 ? '#3aa7ff' : '#f2f6fb') : 'rgba(255,255,255,0.07)';
      if (lit) { g.shadowColor = level > 6 ? '#3aa7ff' : '#cfe7ff'; g.shadowBlur = 12; }
      roundRect(g, 66, y, 72, 18, 4); g.fill(); g.shadowBlur = 0;
    }
    this._snow(g, BUTTONS.hardDown, 48, on);
    this._snow(g, BUTTONS.hardUp, 34, on);

    // 모드 버튼
    for (const m of MODES) {
      const b = BUTTONS[m.id];
      const cx = b.x * W, cy = b.y * H, r = b.r * W;
      const selected = state.mode === m.id;
      let alpha = on ? 1 : 0.1;
      if (on && state.mode && !selected && state.power === 'run') alpha = 0.18;
      if (selected && (state.power === 'ready' || state.power === 'run') && !blink) alpha = 0.45;
      g.globalAlpha = alpha;
      const grd = g.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r);
      grd.addColorStop(0, m.c[0]); grd.addColorStop(1, m.c[1]);
      g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      drawGlyph(g, m.id, cx, cy, r);
      g.fillStyle = '#f2f5f9'; g.font = '600 22px Pretendard, sans-serif'; g.textAlign = 'center';
      g.fillText(m.label, cx, cy + r + 30);
      if (selected && on) {
        g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r + 8, 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 1;
    }

    // 오른쪽 아이콘들
    const pw = BUTTONS.power;
    const powerLit = state.power === 'blink' ? blink : on;
    this._icon(g, 'power', pw, powerLit ? 1 : (state.plug ? 0.15 : 0.06));
    const st = BUTTONS.start;
    let stA = on ? 1 : 0.08;
    if (state.power === 'ready' && !blink) stA = 0.35;
    this._icon(g, 'start', st, stA);
    const lk = BUTTONS.lock;
    this._icon(g, 'lock', lk, on ? (state.lock ? 1 : 0.35) : 0.08, state.lock);

    // 눌림 효과
    const now = performance.now();
    for (const [id, t0] of Object.entries(this.pressFx)) {
      const k = (now - t0) / 450;
      if (k > 1) { delete this.pressFx[id]; continue; }
      const b = BUTTONS[id]; if (!b) continue;
      g.strokeStyle = `rgba(140,230,255,${1 - k})`; g.lineWidth = 6;
      g.beginPath(); g.arc(b.x * W, b.y * H, b.r * W * (1 + k * 0.9), 0, Math.PI * 2); g.stroke();
    }

    // 하이라이트(직접 해보기 대상)
    if (this.highlight) {
      const ids = this.highlight === 'modes' ? MODES.filter(m => m.id !== 'rinse').map(m => m.id) : [this.highlight];
      const pulse = 0.5 + 0.5 * Math.sin(time * 5);
      for (const id of ids) {
        const b = BUTTONS[id]; if (!b) continue;
        const cx = b.x * W, cy = b.y * H, r = b.r * W;
        g.save();
        g.strokeStyle = `rgba(110,231,255,${0.55 + pulse * 0.45})`;
        g.shadowColor = '#6ee7ff'; g.shadowBlur = 30;
        g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, r + 14 + pulse * 6, 0, Math.PI * 2); g.stroke();
        g.restore();
        if (this.holdProgress > 0 && id === this.highlight) {
          g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round';
          g.beginPath(); g.arc(cx, cy, r + 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.holdProgress); g.stroke();
        }
      }
    }
    this.texture.needsUpdate = true;
  }

  _snow(g, b, size, on) {
    const cx = b.x * PANEL_W, cy = b.y * PANEL_H;
    g.save(); g.translate(cx, cy);
    g.strokeStyle = on ? '#eef4fb' : 'rgba(255,255,255,0.1)'; g.lineWidth = size > 40 ? 6 : 5; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -size * 0.6);
      g.moveTo(0, -size * 0.38); g.lineTo(-size * 0.16, -size * 0.52);
      g.moveTo(0, -size * 0.38); g.lineTo(size * 0.16, -size * 0.52); g.stroke();
    }
    g.restore();
  }

  _icon(g, kind, b, alpha, filled) {
    const cx = b.x * PANEL_W, cy = b.y * PANEL_H, s = 38;
    g.save(); g.globalAlpha = alpha; g.translate(cx, cy);
    g.strokeStyle = '#f4f7fb'; g.fillStyle = '#f4f7fb'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
    if (alpha > 0.5) { g.shadowColor = 'rgba(200,235,255,0.8)'; g.shadowBlur = 16; }
    if (kind === 'power') {
      g.beginPath(); g.arc(0, 4, s * 0.85, -Math.PI * 0.32, Math.PI * 1.32); g.stroke();
      g.beginPath(); g.moveTo(0, -s); g.lineTo(0, 0); g.stroke();
    } else if (kind === 'start') {
      g.beginPath(); g.moveTo(-s * 0.9, -s * 0.8); g.lineTo(s * 0.15, 0); g.lineTo(-s * 0.9, s * 0.8); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(s * 0.45, -s * 0.75); g.lineTo(s * 0.45, s * 0.75);
      g.moveTo(s * 0.85, -s * 0.75); g.lineTo(s * 0.85, s * 0.75); g.stroke();
    } else if (kind === 'lock') {
      roundRect(g, -s * 0.7, -s * 0.05, s * 1.4, s * 1.0, 8);
      filled ? g.fill() : g.stroke();
      g.beginPath(); g.arc(0, -s * 0.05, s * 0.45, Math.PI, 0); g.stroke();
    }
    g.restore();
  }
}

function drawGlyph(g, id, cx, cy, r) {
  g.save(); g.translate(cx, cy);
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 3;
  if (id === 'rinse') {
    g.lineWidth = 5; g.strokeStyle = '#4a5d70';
    g.beginPath(); g.arc(0, 0, r * 0.45, 0, Math.PI * 1.6); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.2, 0, Math.PI * 2); g.stroke();
  } else {
    // 컵 실루엣 + 토핑
    const w = r * 0.62, h = r * 0.95;
    g.beginPath();
    g.moveTo(-w / 2, -h * 0.2); g.lineTo(w / 2, -h * 0.2); g.lineTo(w * 0.36, h * 0.55); g.lineTo(-w * 0.36, h * 0.55); g.closePath();
    g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1;
    g.beginPath(); g.ellipse(0, -h * 0.22, w * 0.55, h * 0.2, 0, Math.PI, 0); g.fill();
    g.beginPath(); g.moveTo(w * 0.1, -h * 0.35); g.lineTo(w * 0.35, -h * 0.75); g.stroke();
  }
  g.restore();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
