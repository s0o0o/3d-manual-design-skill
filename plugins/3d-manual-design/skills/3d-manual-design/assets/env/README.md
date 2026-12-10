# 스튜디오 HDRI
- `studio.exr` — Poly Haven 계열 스튜디오 HDRI(CC0), `@pmndrs/assets` 패키지의 `hdri/studio.exr`에서 추출 (약 110KB)
- 웹 매뉴얼의 `models/`에 복사해서 `loadHDR('./models/studio.exr')`로 읽는다.
- 아티팩트 호스팅은 .exr을 못 올린다 → base64 JSON으로 감싸서 올린다:
  ```bash
  python3 -c "import base64,json;json.dump({'exr':base64.b64encode(open('studio.exr','rb').read()).decode()},open('studio.exr.json','w'))"
  ```
  그리고 `loadHDR('./models/studio.exr.json')`.
- 다른 분위기가 필요하면 같은 패키지의 `lobby`, `apartment`, `warehouse` 등을 쓸 수 있다(모두 CC0).
