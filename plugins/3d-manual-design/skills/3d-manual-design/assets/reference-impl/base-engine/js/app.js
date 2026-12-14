import * as THREE from 'three';
import { Viewer } from './viewer.js';
import { CATEGORIES, BASE_STATE, FUNCTIONS, SHEETS, SHEET_HTML, PART_LABELS } from './data.js';
import { ICONS, hydrateIcons, setIcon } from './icons.js';
import { Sound } from './sound.js';
import { TTS } from './tts.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('slushy3d:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('slushy3d:' + k, JSON.stringify(v)); } catch { /* 저장 불가 환경 */ } },
};
const settings = { sound: store.get('sound', true), rotate: store.get('rotate', true), voice: store.get('voice', true) };
Sound.enabled = settings.sound;
TTS.enabled = settings.voice;

const LEAD = 1.15;          // 설명 듣기: 손 가이드 → 동작까지 대기
const AUTO_NEXT = 2.6;      // 설명 듣기: 단계 완료 후 자동 진행
// 설명 듣기 한 단계의 길이 = 동작 애니메이션과 음성 안내 중 긴 쪽 (재생 바가 음성과 같이 끝나도록)
const stepTotal = step => Math.max(LEAD + step.dur, TTS.length(step.instruction) + 0.35);
const HOLD_TIME = 1.5;
const MODE_IDS = ['slush', 'spiked', 'milkshake', 'soda', 'frozen', 'frappe', 'cold'];
const HOME_STATE = { ...BASE_STATE, power: 'standby', liquid: 0.64, frost: 0.85, temp: -2 };

const viewer = new Viewer($('#stage'));
hydrateIcons();

// ------------------------------------------------------------------ 화면 전환
let screen = 'loading';
function show(id) {
  screen = id;
  $$('.screen').forEach(s => s.classList.toggle('show', s.id === id || (id !== 'loading' && s.id === 'guide' && s.classList.contains('keep'))));
  layoutView();
}
const isPortrait = () => (innerWidth <= 760 && innerHeight > innerWidth) || innerWidth <= 560;
function layoutView() {
  if (screen === 'home' || screen === 'guide') {
    if (isPortrait()) { viewer.offTarget = { x: 0, y: 0.6 }; viewer.zoomTarget = 0.42; }
    else { viewer.offTarget = { x: $('.home-panel').offsetWidth / innerWidth, y: 0 }; viewer.zoomTarget = 1; }
  } else { viewer.offTarget = { x: 0, y: isPortrait() ? 0.1 : 0.09 }; viewer.zoomTarget = isPortrait() ? 0.56 : 1; }
}
addEventListener('resize', layoutView);

// ------------------------------------------------------------------ 홈
let activeCat = store.get('cat', 'all');
function renderHome() {
  const tabs = $('#tabs');
  tabs.innerHTML = CATEGORIES.map(c => `<button class="tab ${c.id === activeCat ? 'on' : ''}" data-cat="${c.id}"><span class="tab-ic">${ICONS[c.icon]}</span><span>${c.label}</span></button>`).join('');
  tabs.querySelectorAll('.tab').forEach(b => b.onclick = () => { activeCat = b.dataset.cat; store.set('cat', activeCat); Sound.tap(); renderHome(); });
  const items = FUNCTIONS.map(f => ({ ...f, kind: 'fn' })).filter(it => activeCat === 'all' || it.cat === activeCat);
  $('#fnList').innerHTML = items.map((it, i) => `
    <li><button class="fn-card" data-kind="${it.kind}" data-id="${it.id}" style="animation-delay:${i * 0.035}s">
      <span class="ic">${ICONS[it.icon] || ''}</span>
      <span class="txt"><small>${it.sub}</small><b>${it.title}</b></span>
      <span class="go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 7l5 5-5 5"/></svg></span>
    </button></li>`).join('');
  $$('#fnList .fn-card').forEach(b => b.onclick = () => { Sound.tap(); openFunction(b.dataset.id, 'watch'); });
  // 안내 문서: 따라 하는 기능이 아니라 읽는 자료라 목록·탭과 분리해 패널 아래에 둔다
  $('#docs').innerHTML = `<p class="docs-h">안내 문서</p><div class="docs-grid">${SHEETS.map(d =>
    `<button class="doc-chip" data-sheet="${d.id}"><i>${ICONS[d.icon] || ''}</i><span>${d.title}</span></button>`).join('')}</div>`;
  $$('#docs .doc-chip').forEach(b => b.onclick = () => { Sound.tap(); openSheet(b.dataset.sheet); });
}
function goHome() {
  stopRun(); TTS.stop();
  show('home');
  viewer.setGlow(null);
  viewer.apply({ ...HOME_STATE });
  viewer.goto('home', 1.3);
  viewer.autoRotate = settings.rotate;
  Sound.hum(false);
}

// ------------------------------------------------------------------ 상태 계산
function buildStates(fn) {
  let cur = { ...BASE_STATE, ...fn.init };
  return fn.steps.map(step => {
    const start = { ...cur, ...(step.set || {}) };
    const mid = { ...start, ...(step.to || {}) };
    const end = { ...mid, ...(step.after || {}) };
    const split = Object.entries(step.after || {}).some(([k, v]) => typeof v === 'number' && v !== mid[k]);
    cur = end;
    return { start, mid, end, split };
  });
}
const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
function lerpState(a, b, e) {
  const o = { ...a };
  for (const k in b) {
    if (typeof a[k] === 'number' && typeof b[k] === 'number') o[k] = a[k] + (b[k] - a[k]) * e;
    else o[k] = e >= 1 ? b[k] : a[k];
  }
  return o;
}
function stateAt(i, t) {
  const S = run.states[i];
  if (t <= 0) return { ...S.start };
  if (t >= 1) return { ...S.end };
  if (S.split) {
    const k = 0.76;
    if (t < k) return lerpState(S.start, S.mid, ease(t / k));
    const nums = Object.fromEntries(Object.entries(S.end).filter(([, v]) => typeof v === 'number'));
    return lerpState(S.mid, nums, ease((t - k) / (1 - k)));
  }
  return lerpState(S.start, S.mid, ease(t));
}

// ------------------------------------------------------------------ 기능 실행
let run = null;
function stopRun() {
  TTS.stop();
  if (!run) return;
  run = null;
  hideHand(); clearLabels(); hidePopup();
  $('#done').classList.remove('show');
  $('#nextBtn').classList.remove('show');
  viewer.controls.enabled = true;
}

function openFunction(id, mode = 'watch', startIdx = 0) {
  const fn = FUNCTIONS.find(f => f.id === id);
  if (!fn) return;
  if (fn.kind) mode = 'watch';   // 둘러보기(tour) · 동작 보기(flow)는 보기 전용 (U14, U15)
  stopRun();
  run = { fn, mode, idx: startIdx, states: buildStates(fn), phase: 'intro', el: 0, playing: true, done: new Set(), hold: 0, drag: null };
  show('fn');
  viewer.autoRotate = false;
  $('#fnTitle').textContent = fn.title;
  setSegUI(mode);
  $('#fn').classList.toggle('guided', !!fn.kind);
  $('#fn').dataset.kind = fn.kind || 'steps';
  $('#nextBtn').textContent = fn.kind === 'tour' ? '다음 부분' : '다음 단계';
  renderSteps();
  $('#done').classList.remove('show');
  enterStep(startIdx, true);
  // 시작 팝업
  const introText = `${fn.title}. ${fn.summary} 주의 사항. ${fn.advice}`;
  if (mode === 'watch') { showPopup(adviceHTML(fn), 0); TTS.say(introText); }
  else { showPopup(`<div class="center"><div class="bang">!</div><p>화면 속 제품을 직접 조작하며<br>사용 방법을 익혀보세요.</p></div>`, 0, 'center'); TTS.say('화면 속 제품을 직접 조작하며 사용 방법을 익혀보세요.'); }
  run.phase = 'intro'; run.introLeft = mode === 'watch' ? 3.4 : 2.4;
  // 설명 듣기: 시작 안내(주의 사항)를 읽는 동안에도 재생 바가 음성과 같이 차오른다
  run.introText = introText; run.introEl = 0; run.introTotal = Math.max(run.introLeft, TTS.length(introText) + 0.35);
}

function adviceHTML(fn) {
  return `<h4>${fn.summary}</h4><div class="warn-row"><span class="bang">!</span><div><b>주의 사항</b><p>${fn.advice}</p></div></div>`;
}

function enterStep(i, fromIntro = false) {
  const step = run.fn.steps[i];
  run.idx = i; run.el = 0; run.t = 0; run.hold = 0; run.drag = null; run.pressed = false; run.pressAt = undefined; run.handSince = null;
  run.phase = fromIntro ? 'intro' : (run.mode === 'watch' ? 'lead' : 'await');
  viewer.apply(stateAt(i, 0));
  viewer.goto(step.camera, fromIntro ? 1.6 : 1.1);
  viewer.setGlow(step.target);
  viewer.panel.holdProgress = 0;
  setCaption(run.mode === 'watch' ? step.instruction : step.hint);
  $('#nextBtn').classList.remove('show');
  renderSteps();
  updatePlayIcon();
  updateLabels(true);
  if (!fromIntro) narrate(step);
}
function narrate(step) { TTS.say(run.mode === 'watch' ? step.instruction : step.hint); }

function finishStep() {
  const i = run.idx;
  run.done.add(i);
  viewer.apply(stateAt(i, 1));
  if (!run.fn.kind) viewer.setGlow(null);
  hideHand();
  renderSteps();
  if (run.mode === 'try') {
    Sound.success();
    flashCaption('good');
    setCaption('잘했어요! ' + run.fn.steps[i].instruction);
    TTS.say('잘했어요!');
  }
  if (i >= run.fn.steps.length - 1) {
    run.phase = 'end';
    setTimeout(() => run && run.phase === 'end' && showDone(), run.mode === 'try' ? 1400 : 1500);
  } else {
    run.phase = 'wait'; run.el = 0;
    $('#nextBtn').classList.add('show');
  }
  updatePlayIcon();
}

function nextStep() {
  if (!run) return;
  if (run.idx < run.fn.steps.length - 1) { Sound.tap(); enterStep(run.idx + 1); }
}

function showDone() {
  if (!run) return;
  Sound.complete();
  const fn = run.fn;
  TTS.say(`${fn.title} 완료! ` + (run.mode === 'try' ? '모든 단계를 직접 해보셨어요.' : '이제 직접 해보며 익혀 볼까요?'));
  $('#doneTitle').textContent = `${fn.title} 완료!`;
  $('#doneText').textContent = run.mode === 'try' ? '모든 단계를 직접 해보셨어요. 실제 제품에서도 같은 순서로 진행하면 돼요.' : '모든 단계를 확인했어요. 이제 직접 해보며 익혀 볼까요?';
  $('#doneSwitch').textContent = run.mode === 'try' ? '설명 듣기' : '직접 해보기';
  $('#doneSwitch').classList.toggle('hidden', !!fn.kind);
  if (fn.kind === 'tour') $('#doneText').textContent = '모든 부분을 둘러봤어요. 모델에서 부분을 눌러 다시 볼 수도 있어요.';
  if (fn.kind === 'flow') $('#doneText').textContent = '동작 흐름을 처음부터 끝까지 따라가 봤어요.';
  const idx = FUNCTIONS.indexOf(fn);
  const nxt = FUNCTIONS[idx + 1];
  $('#doneNext').textContent = nxt ? `다음: ${nxt.title}` : '목록으로';
  $('#doneHome').classList.toggle('hidden', !nxt);
  $('#doneNext').onclick = () => { Sound.tap(); nxt ? openFunction(nxt.id, run.mode) : goHome(); };
  $('#done').classList.add('show');
}
$('#doneHome').onclick = () => { Sound.tap(); goHome(); };
$('#doneReplay').onclick = () => { Sound.tap(); openFunction(run.fn.id, run.mode); };
$('#doneSwitch').onclick = () => { Sound.tap(); openFunction(run.fn.id, run.mode === 'try' ? 'watch' : 'try'); };

// ------------------------------------------------------------------ 프레임 업데이트
viewer.onFrame = (dt) => {
  if (run) tick(dt);
  updateHand();
  updateLabels();
  const s = viewer.state;
  Sound.hum(!!(s && s.spin > 0.5 && screen === 'fn'));
  $('#caption').classList.toggle('speaking', screen === 'fn' && TTS.busy);
  if (viewer.zoomTarget !== undefined && Math.abs(viewer.camera.zoom - viewer.zoomTarget) > 0.002) {
    viewer.camera.zoom += (viewer.zoomTarget - viewer.camera.zoom) * Math.min(1, dt * 5);
    viewer.camera.updateProjectionMatrix();
  }
};

function tick(dt) {
  const step = run.fn.steps[run.idx];
  if (run.phase === 'intro') {
    run.introLeft -= dt;
    if (run.introLeft <= 0 && TTS.idleFor() > 0.35) { hidePopup(); run.phase = run.mode === 'watch' ? 'lead' : 'await'; run.el = 0; narrate(step); }
    if (run.phase === 'intro' && run.mode === 'watch') {
      const ct = TTS.clipTime(run.introText);
      run.introEl = ct != null ? ct : run.introEl + dt;
      setTrack(Math.min(1, run.introEl / run.introTotal));
    } else setTrack(0);
    return;
  }
  if (run.mode === 'watch') {
    if (!run.playing) return;
    const total = stepTotal(step);
    if (run.phase === 'lead' || run.phase === 'anim') {
      // 녹음 음성을 읽는 중이면 그 재생 위치를 시계로 쓴다 (불러오는 동안 바도 기다린다)
      const ct = TTS.clipTime(step.instruction);
      run.el = ct != null ? ct : run.el + dt;
      // 카메라가 멈추고 손이 0.8초 이상 보인 뒤에 누른다 (손이 안 보이면 카메라가 멈춘 뒤 2.5초, 늦어도 6초 뒤 진행)
      const handReady = !viewer.camTween && run.handSince != null && performance.now() - run.handSince >= 800;
      if (run.el >= LEAD && !run.pressed && (handReady || (!viewer.camTween && run.el >= LEAD + 2.5) || run.el >= LEAD + 6 || run.fn.kind)) { run.pressed = true; run.pressAt = run.el; actionFx(step); run.phase = 'anim'; }
      // 손이 실제로 누르기 전에는 동작을 시작하지 않는다. LEAD부터 먼저 움직이면 누르는 순간 처음으로 되돌아가
      // 케이블이 빠졌다 다시 꽂히거나 투시가 풀렸다 다시 되는 것처럼 '한 번 더' 재생돼 보인다 (interaction.md 손 누름 규칙)
      const t = run.pressed ? Math.max(0, Math.min(1, (run.el - (run.pressAt ?? LEAD)) / step.dur)) : 0;
      viewer.apply(stateAt(run.idx, t));
      setTrack(Math.min(1, run.el / total));
      if (run.el >= Math.max(total, (run.pressed ? (run.pressAt ?? LEAD) : run.el + 1) + step.dur)) finishStep();
    } else if (run.phase === 'wait') {
      run.el += dt; setTrack(1);
      if (run.el >= (TTS.enabled ? 1.0 : AUTO_NEXT) && TTS.idleFor() > 0.6) nextStep();
    }
  } else {
    if (run.phase === 'await' && run.holding) {
      run.hold = (performance.now() - run.holdStart) / 1000;
      viewer.panel.holdProgress = Math.min(1, run.hold / HOLD_TIME);
      if (run.hold >= HOLD_TIME) { run.holding = false; viewer.panel.holdProgress = 0; startTryAnim(step); }
    }
    if (run.phase === 'anim') {
      run.t = Math.min(1, run.t + dt / (step.dur * 0.85));
      viewer.apply(stateAt(run.idx, run.t));
      if (run.t >= 1) finishStep();
    }
    if (run.phase === 'wait') { run.el += dt; if (run.el >= 1.1 && TTS.idleFor() > 0.15) nextStep(); }
  }
}

function actionFx(step) {
  if (run.fn.kind) return;           // 보기 전용: 강조 유지
  if (typeof step.target === 'string') {
    let id = step.target.slice(4);
    if (id === 'modes') id = 'slush';
    viewer.panel.press(id); Sound.beep();
  } else Sound.move();
  viewer.setGlow(null);
  hideHand();
}
function startTryAnim(step) {
  actionFx(step);
  run.phase = 'anim'; run.t = 0;
}

// ------------------------------------------------------------------ 입력 (직접 해보기)
const stageEl = $('#stage');
let down = null;
stageEl.addEventListener('pointerdown', e => {
  Sound.unlock();
  closeFab();
  if (run && run.fn.kind === 'tour') { down = { x: e.clientX, y: e.clientY, tour: true, moved: 0 }; return; }
  if (!run || run.mode !== 'try' || run.phase !== 'await') { down = null; return; }
  const hit = viewer.pick(e.clientX, e.clientY);
  const step = run.fn.steps[run.idx];
  const ok = hit && matchTarget(hit, step);
  down = { x: e.clientX, y: e.clientY, hit, ok, moved: 0 };
  if (ok && step.action === 'hold') { run.holding = true; run.hold = 0; run.holdStart = performance.now(); viewer.controls.enabled = false; }
  if (ok && step.action === 'drag') { run.drag = { x: e.clientX, y: e.clientY, p: 0 }; viewer.controls.enabled = false; hideHand(); }
});
addEventListener('pointermove', e => {
  if (!down) return;
  down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
  if (run && run.drag && run.phase === 'await') {
    const step = run.fn.steps[run.idx];
    const d = run.drag;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    const vertical = step.target.includes('handle');
    const need = Math.min(innerHeight, innerWidth) * (vertical ? 0.22 : 1.1);
    d.p = vertical ? Math.max(d.p, dy / need) : d.p + Math.abs(dx) / need;
    d.x = vertical ? d.x : e.clientX;
    if (!vertical) d.y = e.clientY;
    const t = Math.min(1, Math.max(0, d.p));
    viewer.apply(stateAt(run.idx, vertical ? t * 0.76 : t));
    if (t >= 1) { run.drag = null; viewer.controls.enabled = true; run.phase = 'anim'; run.t = vertical ? 0.76 : 0.99; }
  }
});
addEventListener('pointerup', e => {
  if (!down) return;
  const d = down; down = null;
  viewer.controls.enabled = true;
  if (d.tour) {                      // 둘러보기: 모델에서 부분을 누르면 그 부분으로 이동
    if (!run || d.moved > 8) return;
    const hit = viewer.pick(e.clientX, e.clientY);
    const k = hit && run.fn.steps.findIndex(st => matchTarget(hit, st));
    if (k >= 0 && k !== run.idx) { Sound.tap(); hidePopup(); run.playing = true; enterStep(k); }
    return;
  }
  if (!run || run.mode !== 'try') return;
  const step = run.fn.steps[run.idx];
  if (run.holding) {
    run.holding = false; viewer.panel.holdProgress = 0;
    if ((performance.now() - run.holdStart) / 1000 >= HOLD_TIME) { startTryAnim(step); return; }
    setCaption('조금 더 길게 눌러 주세요. (약 1.5초)'); flashCaption('shake'); TTS.say('조금 더 길게 눌러 주세요.');
  }
  if (run.drag) { // 드래그가 덜 됐으면 원위치
    run.drag = null; viewer.apply(stateAt(run.idx, 0));
    setCaption(step.hint); flashCaption('shake');
  }
  if (run.phase !== 'await' || d.moved > 8) return;
  if (d.ok && step.action === 'click') startTryAnim(step);
  else if (!d.ok && d.hit) wrong(step);
});

function matchTarget(hit, step) {
  const tg = step.target;
  if (typeof tg === 'string') {
    const id = tg.slice(4);
    if (!hit.button) return false;
    return id === 'modes' ? MODE_IDS.includes(hit.button) : hit.button === id;
  }
  for (const k of hit.keys) {
    if (tg.includes(k)) return true;
    if (k === 'container' || k === 'panel') continue; // 투명/얇은 대상 통과
    return false;
  }
  return false;
}
function wrong(step) {
  Sound.wrong();
  const v = $('#vignette'); v.classList.add('flash'); setTimeout(() => v.classList.remove('flash'), 120);
  setCaption(step.hint); flashCaption('shake');
  if (!TTS.busy) TTS.say(step.hint);
}

// ------------------------------------------------------------------ 손 가이드 · 라벨
const handEl = $('#hand');
function hideHand() { handEl.classList.add('hidden'); }
function updateHand() {
  if (!run || screen !== 'fn') return hideHand();
  const step = run.fn.steps[run.idx];
  if (run.fn.kind) return hideHand();
  const showIt = (run.mode === 'watch' && run.phase === 'lead' && run.playing) || (run.mode === 'try' && run.phase === 'await' && !run.drag);
  if (!showIt) { run.handSince = null; return hideHand(); }
  const p = viewer.screenPos(step.target);
  if (!p || p.behind) { run.handSince = null; return hideHand(); }
  if (viewer.camTween) run.handSince = null; else if (run.handSince == null) run.handSince = performance.now();
  handEl.classList.remove('hidden');
  const vertical = Array.isArray(step.target) && step.target.includes('handle');
  handEl.classList.toggle('drag-down', step.action === 'drag' && vertical);
  handEl.classList.toggle('drag-side', step.action === 'drag' && !vertical);
  handEl.classList.toggle('hold', step.action === 'hold');
  handEl.style.left = p.x + 'px'; handEl.style.top = p.y + 'px';
}

let labelKey = null, labelEls = [];
function clearLabels() { $('#labels').innerHTML = ''; labelEls = []; labelKey = null; }
function updateLabels() {
  const s = viewer.state;
  const stepLabel = run && run.fn.steps[run.idx] && run.fn.steps[run.idx].label;
  const key = stepLabel ? 'step:' + run.fn.id + run.idx : (run && s ? s.labels : null);
  if (key !== labelKey) {
    clearLabels(); labelKey = key;
    if (stepLabel) {
      const el = document.createElement('div'); el.className = 'plabel solo';
      el.innerHTML = `<i></i><span>${stepLabel.name}</span>`; $('#labels').appendChild(el);
      labelEls = [{ el, part: stepLabel.part }];
    } else if (key && PART_LABELS[key]) {
      labelEls = PART_LABELS[key].map(l => {
        const el = document.createElement('div'); el.className = 'plabel';
        el.innerHTML = `<i>${l.n}</i><span>${l.name}</span>`; $('#labels').appendChild(el);
        return { el, at: l.at };
      });
    }
  }
  for (const L of labelEls) {
    const p = viewer.screenPos(L.part ? viewer.partAnchor(L.part) : viewer.toWorld(L.at));
    if (!p || p.behind) { L.el.style.opacity = 0; continue; }
    L.el.style.opacity = 1;
    L.el.style.left = (p.x - 11) + 'px'; L.el.style.top = (p.y - 11) + 'px';
  }
}

// ------------------------------------------------------------------ 하단 UI
// 자막: 문장이 둘 이상이면 '~다.' '~요.' 뒤에서 줄을 바꿔 문장 단위로 보이게 한다 (애매한 곳에서 끊기지 않게, interaction.md 자막 규칙)
const escHTML = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const captionHTML = text => escHTML(text).replace(/([다요]\.|[!?])\s+(?=\S)/g, '$1<br>');
function setCaption(text) {
  const c = $('#caption'), span = $('#captionText');
  const h0 = c.getBoundingClientRect().height;
  span.innerHTML = captionHTML(text);
  // 자막 상자 높이가 바뀌면 늘 부드럽게 늘어나고 줄어든다
  c.style.height = '';
  const h1 = c.getBoundingClientRect().height;
  if (h0 > 0 && Math.abs(h1 - h0) > 1) {
    c.style.height = h0 + 'px'; void c.offsetHeight; c.style.height = h1 + 'px';
    clearTimeout(c._ht); c._ht = setTimeout(() => { c.style.height = ''; }, 420);
  }
  c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap');
}
function flashCaption(cls) {
  const c = $('#caption'); c.classList.remove('shake', 'good'); void c.offsetWidth; c.classList.add(cls);
  setTimeout(() => c.classList.remove(cls), cls === 'good' ? 1100 : 450);
}
function renderSteps() {
  if (!run) return;
  const steps = run.fn.steps, n = steps.length, i0 = run.idx;
  if (run.fn.kind === 'tour') {     // 둘러보기: 번호 점 대신 '‹ 3 / 7 이름 ›'
    $('#steps').innerHTML = `<button class="pg" data-d="-1" aria-label="이전 부분" ${i0 === 0 ? 'disabled' : ''}>‹</button>
      <span class="pg-label"><em>${i0 + 1} / ${n}</em><b>${steps[i0].title}</b></span>
      <button class="pg" data-d="1" aria-label="다음 부분" ${i0 === n - 1 ? 'disabled' : ''}>›</button>`;
    $$('#steps .pg').forEach(b => b.onclick = () => { Sound.tap(); hidePopup(); $('#done').classList.remove('show'); run.playing = true; enterStep(Math.max(0, Math.min(n - 1, run.idx + +b.dataset.d))); });
    return;
  }
  if (run.fn.kind === 'flow') {     // 동작 보기: 번호 대신 흐름 이름
    $('#steps').innerHTML = steps.map((s, i) => `${i ? '<i class="chap-sep">›</i>' : ''}<button class="chap ${i === i0 ? 'on' : ''} ${run.done.has(i) ? 'passed' : ''}" data-i="${i}">${s.title}</button>`).join('');
    $$('#steps .chap').forEach(b => b.onclick = () => { Sound.tap(); hidePopup(); $('#done').classList.remove('show'); run.playing = true; enterStep(+b.dataset.i); });
    return;
  }
  $('#steps').innerHTML = run.fn.steps.map((s, i) =>
    `<button class="step-dot ${i === run.idx ? 'on' : ''} ${run.done.has(i) ? 'passed' : ''}" data-i="${i}">${i + 1}<span class="tip">${s.title}</span></button>`).join('');
  $$('#steps .step-dot').forEach(b => b.onclick = () => { Sound.tap(); hidePopup(); $('#done').classList.remove('show'); run.playing = true; enterStep(+b.dataset.i); });
}
function setTrack(f) {
  $('#trackFill').style.width = (f * 100) + '%';
  $('#trackKnob').style.left = (f * 100) + '%';
}
function updatePlayIcon() {
  const i = $('#playBtn i');
  if (!run) return;
  if (run.mode === 'watch' && run.phase === 'end') setIcon(i, 'replay');
  else setIcon(i, run.playing ? 'pause' : 'play');
}
$('#playBtn').onclick = () => {
  if (!run) return;
  Sound.tap();
  if (run.phase === 'end') { openFunction(run.fn.id, 'watch'); return; }
  run.playing = !run.playing; updatePlayIcon();
  run.playing ? TTS.resume() : TTS.pause();
};
// 진행 바 스크럽
let scrubbing = false;
function scrubTo(e) {
  if (!run || run.mode !== 'watch') return;
  const r = $('#track').getBoundingClientRect();
  const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  const step = run.fn.steps[run.idx];
  const total = stepTotal(step);
  if (run.phase === 'intro') hidePopup();
  run.el = f * total; run.phase = 'anim'; run.pressed = run.el >= LEAD; run.pressAt = undefined;
  if (run.el < LEAD) run.phase = 'lead';
  $('#nextBtn').classList.remove('show');
  TTS.seekTo(step.instruction, run.el, run.playing);   // 음성도 누른 위치부터
  if (f >= 1) { finishStep(); return; }
  viewer.apply(stateAt(run.idx, Math.max(0, (run.el - LEAD) / step.dur)));
  setTrack(f);
}
$('#track').addEventListener('pointerdown', e => { scrubbing = true; $('#track').setPointerCapture(e.pointerId); scrubTo(e); });
$('#track').addEventListener('pointermove', e => scrubbing && scrubTo(e));
$('#track').addEventListener('pointerup', () => { scrubbing = false; });
$('#nextBtn').onclick = nextStep;
$('#adviceBtn').onclick = () => { if (!run) return; Sound.tap(); showPopup(adviceHTML(run.fn), 4.5); };

// 모드 토글
function setSegUI(mode) {
  $$('#seg button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  const on = $('#seg button.on'), thumb = $('.seg-thumb');
  requestAnimationFrame(() => { thumb.style.width = on.offsetWidth + 'px'; thumb.style.transform = `translateX(${on.offsetLeft - 3}px)`; });
  $('#fn').classList.toggle('try', mode === 'try');
}
$$('#seg button').forEach(b => b.onclick = () => {
  if (!run || run.mode === b.dataset.mode) return;
  Sound.tap();
  openFunction(run.fn.id, b.dataset.mode, run.phase === 'end' ? 0 : run.idx);
});

// 팝업
let popupTimer = null;
function showPopup(html, secs, cls = '') {
  const card = $('#popupCard'); card.className = 'popup-card ' + cls; card.innerHTML = html;
  $('#popup').classList.add('show');
  clearTimeout(popupTimer);
  if (secs) popupTimer = setTimeout(hidePopup, secs * 1000);
}
function hidePopup() { $('#popup').classList.remove('show'); clearTimeout(popupTimer); }
$('#popupCard').onclick = () => {
  hidePopup();
  if (run && run.phase === 'intro') { run.introLeft = 0; TTS.stop(); }
};

// ------------------------------------------------------------------ 메뉴 · 모달
function closeFab() { $('#fab').classList.remove('open'); setIcon($('#fabToggle i'), 'menu'); }
$('#fabToggle').onclick = () => {
  Sound.tap();
  const open = !$('#fab').classList.contains('open');
  $('#fab').classList.toggle('open', open); setIcon($('#fabToggle i'), open ? 'close' : 'menu');
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-action]'); if (!a) return;
  const act = a.dataset.action;
  Sound.tap();
  if (act === 'home') goHome();
  if (act === 'settings') openSettings();
  if (act === 'more') openMore();
  if (act === 'camreset' && run) viewer.goto(run.fn.steps[run.idx].camera, 0.9);
  if (act !== 'home') closeFab();
});

function openModal(title, html) {
  $('#modalTitle').textContent = title; $('#modalBody').innerHTML = html;
  hydrateIcons($('#modalBody'));
  $('#modal').classList.add('show');
}
function closeModal() { $('#modal').classList.remove('show'); }
$('#modalClose').onclick = closeModal;
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeFab(); }
  if (run && screen === 'fn' && (e.key === 'ArrowRight') && run.idx < run.fn.steps.length - 1) enterStep(run.idx + 1);
  if (run && screen === 'fn' && (e.key === 'ArrowLeft') && run.idx > 0) enterStep(run.idx - 1);
  if (run && screen === 'fn' && e.key === ' ' && run.mode === 'watch') { e.preventDefault(); $('#playBtn').click(); }
});

function openSheet(id) {
  const s = SHEETS.find(x => x.id === id);
  openModal(s.title, SHEET_HTML[id]);
}
function openMore() {
  openModal('안내 자료', `<div class="sheet-links">${SHEETS.map(s => `<button data-sheet="${s.id}"><i data-icon="${s.icon}"></i><div><b>${s.title}</b><br><span class="muted">${s.sub}</span></div></button>`).join('')}</div>`);
  $$('#modalBody [data-sheet]').forEach(b => b.onclick = () => { Sound.tap(); openSheet(b.dataset.sheet); });
}
function openSettings() {
  openModal('설정', `
    <div class="set-row"><div><b>음성 안내</b><span>${TTS.supported ? '단계 설명을 소리로 읽어 줍니다' : '이 브라우저는 음성 안내를 지원하지 않아요'}</span></div><button class="switch ${settings.voice ? 'on' : ''}" data-set="voice" aria-label="음성 안내"></button></div>
    <div class="set-row"><div><b>효과음</b><span>버튼 · 동작 사운드</span></div><button class="switch ${settings.sound ? 'on' : ''}" data-set="sound" aria-label="효과음"></button></div>
    <div class="set-row"><div><b>자동 회전</b><span>홈 화면에서 4초 후 제품이 천천히 회전</span></div><button class="switch ${settings.rotate ? 'on' : ''}" data-set="rotate" aria-label="자동 회전"></button></div>
    <div class="set-row"><div><b>빠른 가이드</b><span>3D 뷰어 조작 방법 다시 보기</span></div><button class="btn-ghost" id="showGuide">보기</button></div>`);
  $$('#modalBody [data-set]').forEach(b => b.onclick = () => {
    const k = b.dataset.set; settings[k] = !settings[k]; store.set(k, settings[k]); b.classList.toggle('on', settings[k]);
    if (k === 'sound') Sound.enabled = settings.sound;
    if (k === 'voice') TTS.enabled = settings.voice;
    if (k === 'rotate' && screen === 'home') viewer.autoRotate = settings.rotate;
    Sound.tap();
  });
  $('#showGuide').onclick = () => { closeModal(); openGuide(); };
}

// ------------------------------------------------------------------ 가이드 · 부팅
let afterGuide = null;
function openGuide(next) {
  afterGuide = next || null;
  $('#guide').classList.add('show', 'keep');
}
$('#guideStart').onclick = () => {
  Sound.unlock(); Sound.tap();
  store.set('hideGuide', $('#guideHide').checked);
  $('#guide').classList.remove('show', 'keep');
  if (afterGuide) { const f = afterGuide; afterGuide = null; f(); }
};

async function boot() {
  renderHome();
  try {
    await viewer.load('./models/slush.gltf.json', p => { $('#loadBar').style.width = Math.round(p * 100) + '%'; });
  } catch (err) {
    console.error(err);
    $('#loadText').textContent = location.protocol === 'file:' ? '3D 모델을 불러오지 못했어요. 폴더의 start.bat으로 열어 주세요.' : '3D 모델을 불러오지 못했어요. 새로고침해 주세요. (' + (err && err.message || err) + ')';
    return;
  }
  $('#loadBar').style.width = '100%';
  viewer.apply({ ...HOME_STATE });
  viewer.autoRotate = settings.rotate;
  viewer.start();
  // 딥링크: #make, #make/try
  const [hid, hmode] = location.hash.slice(1).split('/');
  setTimeout(() => {
    $('#loading').classList.remove('show');
    goHome();
    if (hid && FUNCTIONS.some(f => f.id === hid)) openFunction(hid, hmode === 'try' ? 'try' : 'watch');
    else if (!store.get('hideGuide', false)) openGuide();
  }, 350);
}
boot();
window.__manual = { viewer, openFunction, goHome, showDone, get run() { return run; } };
