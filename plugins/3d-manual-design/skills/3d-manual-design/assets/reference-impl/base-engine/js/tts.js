// 음성 안내 — 미리 녹음한 한국어 음성(audio/*.mp3)을 기본으로 쓰고,
// 브라우저 음성(Web Speech)은 실제로 말하기 시작하는 것이 확인된 경우에만 쓴다.
// (Claude 데스크톱 앱 등 일부 환경은 한국어 음성이 있어도 말하기가 시작되지 않는다)
// 재생 바 동기화: length(text)로 문장 길이(초)를, clipTime(text)로 지금 읽고 있는 위치를,
// seekTo(text, 초)로 바를 누른 위치부터 다시 읽게 한다 (app.js의 설명 듣기 재생 바가 이것을 시계로 쓴다).
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null, enabled = true, lastEnd = 0, gen = 0;
let audio = null, clipText = null, manifest = null, webOk = null;   // webOk: null=미확인, true=동작, false=안 됨
const BASE = new URL('../audio/', import.meta.url).href;
fetch(BASE + 'index.json').then(r => r.ok ? r.json() : null).then(m => { manifest = m; }).catch(() => {});

const PREFER = [/SunHi.*Online|InJoon.*Online|Hyunsu.*Online/i, /Natural/i, /Google/i, /Yuna|Siri/i];
function pickVoice() {
  if (!synth) return;
  const ko = synth.getVoices().filter(v => /^ko(-|_|$)/i.test(v.lang));
  voice = null;
  for (const re of PREFER) { const v = ko.find(x => re.test(x.name)); if (v) { voice = v; return; } }
  // 고품질(온라인 · 자연어) 음성이 없으면 녹음 음성을 쓴다
}
if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }

const FIX = [
  [/MIN\s*~\s*MAX/g, '최소, 최대'], [/\(MAX\)/g, ''], [/\(MIN\)/g, ''], [/MAX/g, '최대'], [/MIN/g, '최소'],
  [/Rinse/gi, '린스'], [/Slush/g, '슬러시'], [/Milk shake/gi, '밀크셰이크'], [/Spiked slush/gi, '알코올 슬러시'],
  [/A\/S/g, '에이에스'], [/E1/g, '이 원'], [/E2/g, '이 투'], [/E3/g, '이 쓰리'], [/(\d+)℃/g, '$1도'],
  [/1\.5초/g, '1.5초'], [/\s*·\s*/g, ', '], [/\s*\n\s*/g, ' '], [/\(\d{3}-\d{3,4}-\d{4}\)/g, ''],
];
const clean = t => FIX.reduce((s, [a, b]) => s.replace(a, b), String(t)).replace(/\s{2,}/g, ' ').trim();
const hash = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };

// 녹음 파일은 Blob으로 받아 둔다: 범위 요청(Range)을 지원하지 않는 서버에서도 중간 위치로 옮길 수 있게
const blobs = new Map();
function blobOf(h) {
  if (!blobs.has(h)) blobs.set(h, fetch(BASE + h + '.mp3').then(r => r.ok ? r.blob() : null).then(b => b && URL.createObjectURL(b)).catch(() => null));
  return blobs.get(h);
}

/** 녹음 파일 재생. at=시작 위치(초), autoplay=false면 멈춘 채로 준비만 */
function playClip(text, my, at = 0, autoplay = true) {
  const h = hash(String(text));
  if (!manifest || !manifest[h]) return false;
  const a = new Audio();
  a._pending = at; a._want = autoplay; a._loading = true;
  audio = a; clipText = String(text);
  const done = () => { if (my === gen && audio === a) { audio = null; clipText = null; lastEnd = performance.now(); } };
  a.onended = done; a.onerror = done;
  blobOf(h).then(url => {
    if (audio !== a) return;
    a.addEventListener('loadedmetadata', () => {
      if (at > 0) { try { a.currentTime = Math.min(at, Math.max(0, a.duration - 0.05)); } catch { /* 처음부터 */ } }
      a._pending = null; a._loading = false;
      if (a._want) a.play().catch(done);
    }, { once: true });
    a.src = url || (BASE + h + '.mp3');
  });
  return true;
}

function speakWeb(text, my, fallback) {
  const u = new SpeechSynthesisUtterance(clean(text));
  u.lang = 'ko-KR'; if (voice) u.voice = voice; u.rate = 1.04;
  let started = false;
  const st = { busy: true }; TTS._web = st;
  const done = () => { if (my === gen) { st.busy = false; lastEnd = performance.now(); } };
  u.onstart = () => { started = true; webOk = true; };
  u.onend = done; u.onerror = done;
  synth.speak(u);
  // 1.2초 안에 시작하지 않으면 이 환경의 브라우저 음성은 쓰지 않는다
  setTimeout(() => { if (!started && my === gen) { webOk = false; synth.cancel(); st.busy = false; fallback(); } }, 1200);
}

export const TTS = {
  _web: null,
  get supported() { return !!(manifest || synth); },
  get enabled() { return enabled; },
  set enabled(v) { enabled = v; if (!v) this.stop(); },
  get busy() { return !!(audio && (audio._loading ? audio._want : !audio.paused && !audio.ended)) || !!(this._web && this._web.busy); },
  idleFor() { return this.busy ? 0 : (performance.now() - lastEnd) / 1000; },
  /** 이 문장을 읽는 데 걸리는 시간(초). 녹음 길이를 쓰고, 없으면 브라우저 음성 속도로 어림한다. 음성이 꺼져 있으면 0 */
  length(text) {
    if (!enabled || !text) return 0;
    const h = hash(String(text));
    if (manifest && manifest[h]) return manifest[h];
    if (synth && webOk !== false) return 0.4 + clean(text).length * 0.15;
    return 0;
  },
  /** 지금 이 문장의 녹음을 읽고 있는 위치(초). 녹음 재생 중이 아니면 null (브라우저 음성은 위치를 알 수 없다) */
  clipTime(text) {
    if (!audio || clipText !== String(text) || audio.ended) return null;
    return audio._pending != null ? audio._pending : audio.currentTime;
  },
  /** 재생 바를 누른 위치(초)부터 이 문장을 다시 읽는다. 문장 끝을 넘으면 음성을 멈춘다 */
  seekTo(text, sec, play = true) {
    if (!enabled || !text) return;
    const len = this.length(text);
    if (sec >= len - 0.1) { if (audio || (this._web && this._web.busy)) this.stop(); return; }
    if (audio && clipText === String(text) && !audio._loading) {
      try { audio.currentTime = sec; } catch { /* 처음부터 */ }
      audio._want = play;
      if (play && audio.paused) audio.play().catch(() => {});
      return;
    }
    if (this._web && this._web.busy && !audio) return;   // 브라우저 음성은 중간부터 읽을 수 없다
    this.stop();
    const my = gen;
    if (!playClip(text, my, sec, play) && sec < 0.5 && play) this.say(text);
  },
  /** 말하기. 이전 안내는 끊는다 */
  say(text) {
    if (!enabled || !text) return;
    this.stop();
    const my = gen;
    const useWeb = synth && voice && webOk !== false;
    if (useWeb) speakWeb(text, my, () => playClip(text, my));
    else if (!playClip(text, my) && synth && webOk !== false) speakWeb(text, my, () => {});
  },
  stop() { gen++; if (audio) { audio.pause(); audio = null; } clipText = null; if (this._web) this._web.busy = false; if (synth) synth.cancel(); lastEnd = performance.now(); },
  pause() { if (audio) { audio._want = false; audio.pause(); } else if (synth && synth.speaking) synth.pause(); },
  resume() { if (audio) { audio._want = true; if (!audio._loading) audio.play().catch(() => {}); } else if (synth && synth.paused) synth.resume(); },
};
