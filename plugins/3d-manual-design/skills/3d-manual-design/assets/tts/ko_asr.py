import sys, sherpa_onnx, soundfile as sf, numpy as np
D='/tmp/sherpa-onnx-zipformer-korean-2024-06-24/'
rec=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=D+'encoder-epoch-99-avg-1.int8.onnx', decoder=D+'decoder-epoch-99-avg-1.int8.onnx', joiner=D+'joiner-epoch-99-avg-1.int8.onnx', tokens=D+'tokens.txt', num_threads=4)
def asr(path):
    a, sr = sf.read(path, dtype='float32')
    if sr != 16000:
        import math; n=int(len(a)*16000/sr); a=np.interp(np.linspace(0,len(a)-1,n), np.arange(len(a)), a).astype(np.float32); sr=16000
    s=rec.create_stream(); s.accept_waveform(sr, a); rec.decode_stream(s); return s.result.text
if __name__=='__main__':
    for p in sys.argv[1:]: print(p, '→', asr(p))
