# 오프라인 한국어 TTS: espeak-ng 음소 → Mimic3 KSS VITS (onnxruntime)
import sys, json, unicodedata, re, numpy as np, onnxruntime as ort, soundfile as sf
from piper_tts.phonemize_espeak import EspeakPhonemizer
D = '/tmp/vits-mimic3-ko_KO-kss_low/'
tok = {}
for line in open(D + 'tokens.txt', encoding='utf-8'):
    line = line.rstrip('\n')
    if not line: continue
    s, i = line.rsplit(' ', 1); tok[s if s else ' '] = int(i)
ph = EspeakPhonemizer()
sess = ort.InferenceSession(D + 'ko_KO-kss_low.onnx', providers=['CPUExecutionProvider'])
NAMES = [i.name for i in sess.get_inputs()]
def ids_for(text):
    out = [tok['^'], tok['_']]
    for sent in ph.phonemize('ko', text):
        words = ''.join(sent).split(' ')
        for wi, w in enumerate(words):
            if not w: continue
            for c in w:
                if c in tok: out += [tok[c], tok['_']]
            out += [tok['#'], tok['_']]
    out += [tok['$']]
    return out
def synth(text, path, length_scale=0.95):
    ids = ids_for(text)
    feeds = {NAMES[0]: np.array([ids], dtype=np.int64), NAMES[1]: np.array([len(ids)], dtype=np.int64)}
    if len(NAMES) > 2: feeds[NAMES[2]] = np.array([0.3, length_scale, 0.5], dtype=np.float32)
    audio = sess.run(None, feeds)[0].squeeze()
    audio = audio / max(1e-6, np.abs(audio).max()) * 0.9
    sf.write(path, audio, 22050)
    return len(audio) / 22050
if __name__ == '__main__':
    print(NAMES)
    print(synth(sys.argv[1], sys.argv[2]))
