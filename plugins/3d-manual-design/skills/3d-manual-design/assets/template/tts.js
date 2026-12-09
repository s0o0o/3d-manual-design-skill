// 음성 안내 — 브라우저 내장 Web Speech API (한국어 음성 자동 선택)
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let voice = null, enabled = true, lastEnd = 0, speaking = 0, gen = 0;

// 자연스러운 음성을 먼저 고른다 (Edge/Windows 온라인 음성 → Google → macOS → 기타 ko)
const PREFER = [/SunHi.*Online|InJoon.*Online|Hyunsu.*Online/i, /Natural/i, /Google/i, /Yuna|Siri/i, /Heami|SunHi|InJoon/i];
function pickVoice() {
  if (!synth) return;
  const ko = synth.getVoices().filter(v => /^ko(-|_|$)/i.test(v.lang));
  if (!ko.length) { voice = null; return; }
  for (const re of PREFER) { const v = ko.find(x => re.test(x.name)); if (v) { voice = v; return; } }
  voice = ko[0];
}
if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }

// 읽기 좋게 다듬기
const FIX = [
  [/MIN\s*~\s*MAX/g, '최소, 최대'], [/\(MAX\)/g, ''], [/\(MIN\)/g, ''], [/MAX/g, '최대'], [/MIN/g, '최소'],
  [/Rinse/gi, '린스'], [/Slush/g, '슬러시'], [/Milk shake/gi, '밀크셰이크'], [/Spiked slush/gi, '알코올 슬러시'],
  [/A\/S/g, '에이에스'], [/E1/g, '이 원'], [/E2/g, '이 투'], [/E3/g, '이 쓰리'], [/(\d+)℃/g, '$1도'],
  [/1\.5초/g, '1.5초'], [/\s*·\s*/g, ', '], [/\s*\n\s*/g, ' '], [/\(\d{3}-\d{3,4}-\d{4}\)/g, ''],
];
const clean = t => FIX.reduce((s, [a, b]) => s.replace(a, b), String(t)).replace(/\s{2,}/g, ' ').trim();

export const TTS = {
  get supported() { return !!synth; },
  get enabled() { return enabled && !!synth; },
  set enabled(v) { enabled = v; if (!v) this.stop(); },
  get busy() { return speaking > 0 || (!!synth && (synth.speaking || synth.pending)); },
  idleFor() { return this.busy ? 0 : (performance.now() - lastEnd) / 1000; },
  /** 말하기. queue=false면 이전 안내를 끊고 새로 시작 */
  say(text, { queue = false } = {}) {
    if (!this.enabled || !text) return;
    if (!queue) this.stop();
    if (!voice) pickVoice();
    const u = new SpeechSynthesisUtterance(clean(text));
    u.lang = 'ko-KR'; if (voice) u.voice = voice;
    u.rate = 1.04; u.pitch = 1; u.volume = 1;
    const my = gen;
    speaking++;
    const done = () => { if (my === gen) { speaking = Math.max(0, speaking - 1); lastEnd = performance.now(); } };
    u.onend = done; u.onerror = done;
    // 일부 브라우저는 onend가 오지 않으므로 안전장치
    setTimeout(() => { if (my === gen && speaking > 0 && !synth.speaking && !synth.pending) { speaking = 0; lastEnd = performance.now(); } }, 400 + clean(text).length * 160);
    synth.speak(u);
    if (synth.paused) synth.resume();
  },
  stop() { if (!synth) return; gen++; speaking = 0; lastEnd = performance.now(); synth.cancel(); },
  pause() { if (synth && synth.speaking) synth.pause(); },
  resume() { if (synth && synth.paused) synth.resume(); },
};
