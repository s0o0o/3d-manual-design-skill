import json, re, os, subprocess, numpy as np, soundfile as sf, sys
sys.path.insert(0, '/home/claude/scripts')
import ko_tts
L = json.load(open('/home/claude/work/lines.json'))
OUT = '/home/claude/site/audio'; os.makedirs(OUT, exist_ok=True)
SR = 22050; gap = np.zeros(int(SR * 0.22), dtype=np.float32)
man = {}
for it in L:
    parts = [p.strip() for p in re.split(r'(?<=[.!?])\s+', it['say']) if p.strip()]
    chunks = []
    for p in parts:
        ko_tts.synth(p, '/tmp/_p.wav', 1.12)
        a, _ = sf.read('/tmp/_p.wav', dtype='float32'); chunks += [a, gap]
    audio = np.concatenate(chunks[:-1]) if chunks else gap
    sf.write('/tmp/_a.wav', audio, SR)
    mp3 = f"{OUT}/{it['hash']}.mp3"
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/_a.wav', '-ac', '1', '-ar', '22050', '-b:a', '40k', mp3], check=True)
    man[it['hash']] = round(len(audio) / SR, 2)
json.dump(man, open(f'{OUT}/index.json', 'w'))
print(len(man), 'files', round(sum(man.values()), 1), 'sec total')
