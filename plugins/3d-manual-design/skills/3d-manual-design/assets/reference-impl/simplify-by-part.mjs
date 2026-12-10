// 부품별로 단순화 강도를 다르게: 작은 구멍·슬릿·각인이 있는 외장은 약하게
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplifyPrimitive, quantize, dedup, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
await MeshoptSimplifier.ready;
await doc.transform(weld({ tolerance: 0.0001 }));
const FINE = new Set(['feederBody', 'ring', 'fanBox', 'camCover', 'statusLed']);
const SHELL = new Set(['houseFront', 'houseBack', 'houseBottom']);   // 넓은 곡면 + 잔 디테일: 아주 약하게
let t = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const fine = FINE.has(m.getName()), shell = SHELL.has(m.getName());
  simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: shell ? 0.35 : fine ? 0.15 : 0.12, error: shell ? 0.00006 : fine ? 0.00022 : 0.0005, lockBorder: true });   // CAD 면 경계를 고정: 서로 다른 면의 법선이 섞이지 않게
  const n = p.getIndices().getCount() / 3; t += n; console.log(m.getName(), n);
}
await doc.transform(dedup(), prune(), quantize({ quantizePosition: 16 }));
console.log('total', t);
await io.write(process.argv[3], doc);
