// 음성 안내 — 미리 녹음한 한국어 음성(audio/*.mp3)을 기본으로 쓰고,
// 브라우저 음성(Web Speech)은 실제로 말하기 시작하는 것이 확인된 경우에만 쓴다.
// (Claude 데스크톱 앱 등 일부 환경은 한국어 음성이 있어도 말하기가 시작되지 않는다)
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null, enabled = true, lastEnd = 0, gen = 0;
let audio = null, manifest = null, webOk = null;   // webOk: null=미확인, true=동작, false=안 됨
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
  [/OLIVPET/g, '올리브펫'], [/LED/g, '엘이디'], [/MORIGAMI/g, '모리가미'], [/7가지/g, '일곱 가지'],
  [/A\/S/g, '에이에스'], [/(\d+)℃/g, '$1도'], [/\s*·\s*/g, ', '], [/\s*\n\s*/g, ' '],
];
const clean = t => FIX.reduce((s, [a, b]) => s.replace(a, b), String(t)).replace(/\s{2,}/g, ' ').trim();
const hash = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };

function playClip(text, my) {
  const h = hash(String(text));
  if (!manifest || !manifest[h]) return false;
  const a = new Audio(BASE + h + '.mp3');
  audio = a;
  const done = () => { if (my === gen && audio === a) { audio = null; lastEnd = performance.now(); } };
  a.onended = done; a.onerror = done;
  a.play().catch(done);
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
  get busy() { return !!(audio && !audio.paused && !audio.ended) || !!(this._web && this._web.busy); },
  idleFor() { return this.busy ? 0 : (performance.now() - lastEnd) / 1000; },
  /** 말하기. 이전 안내는 끊는다 */
  say(text) {
    if (!enabled || !text) return;
    this.stop();
    const my = gen;
    const useWeb = synth && voice && webOk !== false;
    if (useWeb) speakWeb(text, my, () => playClip(text, my));
    else if (!playClip(text, my) && synth && webOk !== false) speakWeb(text, my, () => {});
  },
  stop() { gen++; if (audio) { audio.pause(); audio = null; } if (this._web) this._web.busy = false; if (synth) synth.cancel(); lastEnd = performance.now(); },
  pause() { if (audio) audio.pause(); else if (synth && synth.speaking) synth.pause(); },
  resume() { if (audio) audio.play().catch(() => {}); else if (synth && synth.paused) synth.resume(); },
};
