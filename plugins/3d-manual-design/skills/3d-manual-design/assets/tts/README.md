# 미리 녹음하는 한국어 음성 안내 (design-rules U13)

브라우저 음성(Web Speech)은 환경마다 다르다. Claude 데스크톱 앱(Windows)은 한국어 음성(Microsoft Heami)이 목록에 있어도
`speak()` 후 `onstart`가 오지 않고 소리가 나지 않았다. 그래서 모든 안내 문장을 mp3로 미리 만들어 둔다.

## 준비 (오프라인, GitHub 릴리스에서 받음)
```bash
pip install --break-system-packages sherpa-onnx soundfile onnxruntime piper-tts
curl -L -o ko.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-mimic3-ko_KO-kss_low.tar.bz2 && tar xjf ko.tar.bz2 -C /tmp
# (검증용) 한국어 음성 인식 모델
curl -L -o asr.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-zipformer-korean-2024-06-24.tar.bz2 && tar xjf asr.tar.bz2 -C /tmp
```
- 최신 sherpa-onnx는 이 모델의 음소 변환을 하지 않으므로 `ko_tts.py`가 piper-tts의 espeak-ng로 음소를 만들고 onnxruntime으로 직접 합성한다.
- 설정: noise 0.3, length 1.12, noise_w 0.5 (음성 인식으로 되읽었을 때 일치율이 가장 높았던 값, 약 0.8)

## 순서
1. `node gen_lines.mjs` — data.js의 FUNCTIONS로 앱이 읽는 모든 문장(소개+주의, 단계 instruction/hint, 완료, 잘했어요 등)을 모으고 FNV-1a 해시를 붙인다. **app.js가 TTS.say에 넘기는 문자열과 정확히 같아야 한다.** 경로는 스크립트 안에서 바꾼다.
2. `python3 gen_audio.py` — 문장별로 문장 단위 합성 → 0.22초 간격으로 이어 붙임 → `audio/<해시>.mp3`(40kbps) + `audio/index.json`
3. `ko_asr.py`로 되읽어 일치율이 낮은 문장은 표현을 바꿔 다시 만든다
4. 문구를 고치면 1~2를 다시 돌린다 (해시가 바뀌므로 옛 파일은 지운다)

## 재생 규칙 (`assets/template/tts.js`)
- 녹음 파일이 있으면 그것을 재생 (Blob으로 받아서: 재생 바를 눌러 중간으로 옮길 수 있게). 브라우저에 고품질 한국어 음성(온라인 · Natural · Google · Yuna)이 있으면 먼저 시도하되 **1.2초 안에 말하기가 시작되지 않으면** 그 환경에서는 브라우저 음성을 끄고 녹음 파일로 전환.
- 첫 재생은 사용자 클릭에서 시작되므로 자동 재생 제한에 걸리지 않는다.
- 재생 바 연동(design-rules U19): `TTS.length(text)`=녹음 길이(index.json), `TTS.clipTime(text)`=지금 읽는 위치, `TTS.seekTo(text, 초, 재생여부)`=그 위치부터 다시. `index.json`의 길이가 실제 mp3와 같아야 한다.
