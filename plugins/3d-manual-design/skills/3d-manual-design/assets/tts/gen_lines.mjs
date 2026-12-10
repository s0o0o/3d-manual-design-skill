// 앱이 TTS.say()로 읽는 모든 문장을 모은다 (app.js와 같은 문자열 조합)
import { FUNCTIONS } from '/home/claude/site/js/data.js';
import fs from 'fs';
const src = fs.readFileSync('/home/claude/site/js/tts.js', 'utf8');
const FIX = eval(src.slice(src.indexOf('const FIX = [') + 12, src.indexOf('];', src.indexOf('const FIX = [')) + 1));
const clean = t => FIX.reduce((s, [a, b]) => s.replace(a, b), String(t)).replace(/\s{2,}/g, ' ').trim();
export const hash = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const lines = new Set(['화면 속 제품을 직접 조작하며 사용 방법을 익혀보세요.', '잘했어요!', '조금 더 길게 눌러 주세요.']);
for (const fn of FUNCTIONS) {
  lines.add(`${fn.title}. ${fn.summary} 주의 사항. ${fn.advice}`);
  lines.add(`${fn.title} 완료! 모든 단계를 직접 해보셨어요.`);
  lines.add(`${fn.title} 완료! 이제 직접 해보며 익혀 볼까요?`);
  for (const s of fn.steps) { lines.add(s.instruction); lines.add(s.hint); }
}
const out = [...lines].map(t => ({ hash: hash(t), text: t, say: clean(t) }));
fs.writeFileSync('/home/claude/work/lines.json', JSON.stringify(out, null, 1));
console.log(out.length, 'lines');
