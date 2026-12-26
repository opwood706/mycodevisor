// 원본 GLB(부위별로 나뉜 여우·고양이)를 사무실용으로 바꾼다: 무릎과 손에 든 물건을 나누고, 면을 줄이고 압축한다.
// 실행: node pack.mjs <원본.glb> <결과.glb> [모양 오차] [suit]
// suit: 정장 색을 화면에서 바꿀 수 있게 정장 부분을 그림의 투명도에 표시한다.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(new URL(process.env.FRONTEND ?? "../../frontend/", import.meta.url));
const { MeshoptEncoder: enc, MeshoptSimplifier: simp } = await import(pathToFileURL(require.resolve("meshoptimizer")));
const sharp = require("sharp");
await enc.ready; await simp.ready;
const ERROR = Number(process.argv[4] ?? 0.00025); // 면을 줄일 때 허용하는 모양 오차(키 1.5 기준)
const MARK_SUIT = process.argv[5] === "suit";
const SUIT = [30, 36, 70]; // 원본 그림의 정장 색. 털은 더 밝은 남색(38, 46, 88)이라 구분된다.
const WHITE = [243, 242, 248];
const SCALE = 0.8; // 정수로 저장하는 좌표의 최댓값

const [source, target] = process.argv.slice(2);
const file = readFileSync(source);
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength));
const bin = file.subarray(28 + jsonLength);
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3 };
function read(index) {
  const { bufferView, byteOffset = 0, componentType, count, type } = gltf.accessors[index];
  const view = gltf.bufferViews[bufferView];
  const Type = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[componentType];
  const at = bin.byteOffset + (view.byteOffset ?? 0) + byteOffset;
  return new Type(bin.buffer.slice(at, at + count * SIZE[type] * Type.BYTES_PER_ELEMENT));
}
// 다리 관절에서 무릎까지의 높이. 고양이는 여우보다 다리가 짧다.
const nodeY = (name) => gltf.nodes.find((node) => node.name === name).translation[1];
const KNEE = nodeY("Body") + nodeY("LegL") > 0.26 ? -0.14 : -0.11;
const parts = []; // { name, at, material, p, n, u, f }
for (const node of gltf.nodes) {
  if (node.mesh === undefined) continue;
  const at = node.name === "Body" ? [0, 0, 0] : node.translation;
  const base = gltf.nodes.find((item) => item.name === "Body").translation;
  for (const { attributes, indices, material } of gltf.meshes[node.mesh].primitives) {
    const part = { name: node.name, at: at.map((v, i) => v + base[i]), material, p: read(attributes.POSITION), n: read(attributes.NORMAL), u: read(attributes.TEXCOORD_0), f: Uint32Array.from(read(indices)) };
    if (node.name === "ArmL" && !gltf.materials[material].name.startsWith("Arm")) parts.push({ ...part, name: "Item" });
    else if (node.name.startsWith("Leg")) splitLeg(part);
    else parts.push(part);
  }
}
// 오른팔을 들고 있는 원본은 그 팔을 인사용(ArmWave)으로 두고, 내린 오른팔은 왼팔을 뒤집어 쓴다(아래 nodes).
const raised = parts.filter((part) => part.name === "ArmR" && part.p.some((v, i) => i % 3 === 1 && v > 0.2));
for (const part of raised) part.name = "ArmWave";
// 무릎 높이를 길게 가로지르는 면은 그 높이에서 잘라, 허벅지와 종아리의 끝이 찢어지지 않게 한다.
function cutAtKnee(part) {
  const [p, n, u, f] = [part.p, part.n, part.u, []].map((v) => Array.from(v)), made = new Map();
  const cut = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!made.has(key)) {
      const t = (KNEE - p[a * 3 + 1]) / (p[b * 3 + 1] - p[a * 3 + 1]), mix = (v, size) => { for (let k = 0; k < size; k++) v.push(v[a * size + k] * (1 - t) + v[b * size + k] * t); };
      made.set(key, p.length / 3); mix(p, 3); mix(n, 3); mix(u, 2);
    }
    return made.get(key);
  };
  for (let i = 0; i < part.f.length; i += 3) {
    let [a, b, c] = part.f.subarray(i, i + 3);
    const y = [a, b, c].map((v) => part.p[v * 3 + 1]), up = y.map((v) => v > KNEE);
    if (Math.max(...y) - Math.min(...y) < 0.1 || up.every((v) => v === up[0])) { f.push(a, b, c); continue; }
    const alone = up.findIndex((v) => up.filter((w) => w === v).length === 1); // 혼자 다른 쪽에 있는 꼭짓점을 a로 둔다.
    [a, b, c] = [0, 1, 2].map((k) => [a, b, c][(alone + k) % 3]);
    const [ab, ac] = [cut(a, b), cut(a, c)];
    f.push(a, ab, ac, ab, b, c, ab, c, ac);
  }
  return { ...part, p: Float32Array.from(p), n: Float32Array.from(n), u: Float32Array.from(u), f: Uint32Array.from(f) };
}
function splitLeg(source) {
  const part = cutAtKnee(source);
  const { p, u, f } = part;
  const thigh = [], shin = [];
  for (let i = 0; i < f.length; i += 3) ((p[f[i] * 3 + 1] + p[f[i + 1] * 3 + 1] + p[f[i + 2] * 3 + 1]) / 3 > KNEE ? thigh : shin).push(f[i], f[i + 1], f[i + 2]);
  const side = part.name.slice(-1);
  const shinP = p.map((v, i) => (i % 3 === 1 ? v - KNEE : v));
  if (thigh.length === 0) return parts.push({ ...part, name: `Shin${side}`, at: [0, KNEE, 0], p: shinP, f: Uint32Array.from(shin), edge: true }); // 신발처럼 무릎 아래에만 있는 부분
  // 무릎을 굽혔을 때 틈을 메우는 공. 무릎 높이의 다리 단면보다 조금 작다.
  const ring = []; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - KNEE) < 0.012) ring.push([p[i], p[i + 2]]);
  const [x, z] = [0, 1].map((k) => { const v = ring.map((q) => q[k]), [a, b] = [Math.min(...v), Math.max(...v)]; return { middle: (a + b) / 2, radius: ((b - a) / 2) * 0.96 }; });
  // 무릎에 가장 가까운 앞쪽 바지 색을 공에 칠한다.
  let pick = 0, best = Infinity;
  for (let i = 0; i < p.length / 3; i++) { const d = Math.hypot(p[i * 3] - 0.045, p[i * 3 + 1] - KNEE, p[i * 3 + 2] - 0.09); if (d < best) [best, pick] = [d, i]; }
  const ball = { p: [], n: [], u: [], f: [] }, [rows, cols] = [14, 24];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const [a, b] = [(r / rows) * Math.PI, (c / cols) * 2 * Math.PI], n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
    ball.n.push(...n); ball.p.push(x.middle + n[0] * x.radius, KNEE + n[1] * z.radius, z.middle + n[2] * z.radius); ball.u.push(u[pick * 2], u[pick * 2 + 1]);
    if (r < rows && c < cols) { const k = r * (cols + 1) + c; ball.f.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1); }
  }
  parts.push({ ...part, name: `Thigh${side}`, f: Uint32Array.from(thigh), edge: true });
  parts.push({ ...part, name: `Thigh${side}`, p: Float32Array.from(ball.p), n: Float32Array.from(ball.n), u: Float32Array.from(ball.u), f: Uint32Array.from(ball.f), edge: true });
  parts.push({ ...part, name: `Shin${side}`, at: [0, KNEE, 0], p: shinP, f: Uint32Array.from(shin), edge: true });
}

// 정장 부분은 흰색(주름·재봉선은 그만큼 어둡게)으로 바꾸고 투명도를 낮춰 표시한다. 화면에서 여기에 정장 색을 곱한다.
// 투명도는 128~255만 쓴다. 0에 가까우면 압축할 때 색이 사라진다.
function markSuit(data, w, h) {
  const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const encode = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  const full = new Uint8Array(w * h);
  for (let i = 0; i < full.length; i++) if (data[i * 4] < 44 && data[i * 4 + 1] < 46 && data[i * 4 + 2] < 79) full[i] = 1;
  const nearSuit = (i) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && full[(y + dy) * w + x + dx]) return true;
    return false;
  };
  for (let i = 0; i < full.length; i++) {
    const c = data.subarray(i * 4, i * 4 + 4);
    if (full[i]) {
      const ratio = c[1] >= SUIT[1] - 5 ? 1 : linear(c[1]) / linear(SUIT[1]);
      c.fill(encode(ratio), 0, 3); c[3] = 128;
      continue;
    }
    // 정장과 흰 천의 경계: 섞인 비율만큼만 정장으로 표시한다.
    const t = (c[1] - SUIT[1]) / (WHITE[1] - SUIT[1]);
    const mixed = t < 0.97 && [0, 1, 2].every((k) => Math.abs(SUIT[k] + (WHITE[k] - SUIT[k]) * t - c[k]) < 14);
    if (mixed && nearSuit(i) && !(c[2] >= 79 && c[1] < 56)) { c.set(WHITE); c[3] = Math.round(255 - 127 * (1 - t)); }
  }
}

// 그림에서 모델이 쓰지 않는 여백을 가까운 색으로 채운다. 그대로 두면 멀리서 볼 때 여백 색이 이음새에 번진다.
async function fillMargins(bytes, users) {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  if (MARK_SUIT && users.some(({ name }) => /^(Body|Arm|Thigh|Shin)/.test(name))) markSuit(data, w, h);
  const used = new Uint8Array(w * h);
  for (const { u, f } of users) for (let i = 0; i < f.length; i += 3) {
    const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap((k) => [u[f[i + k] * 2] * w - 0.5, u[f[i + k] * 2 + 1] * h - 0.5]);
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(h - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(w - 1, Math.max(ax, bx, cx)); x++) {
      const [p, q] = [((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area];
      if (p >= 0 && q >= 0 && p + q <= 1) used[y * w + x] = 1;
    }
  }
  let edge = []; for (let i = 0; i < used.length; i++) if (used[i]) edge.push(i);
  if (edge.length === 0) return bytes;
  while (edge.length) {
    const next = [];
    for (const i of edge) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [x, y] = [(i % w) + dx, Math.floor(i / w) + dy], j = y * w + x;
      if (x < 0 || y < 0 || x >= w || y >= h || used[j]) continue;
      used[j] = 1; data.copyWithin(j * 4, i * 4, i * 4 + 4); next.push(j);
    }
    edge = next;
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 92 }).toBuffer();
}

const chunks = []; let size = 0, raw = 0, triangles = 0;
const out = { ...gltf, bufferViews: [], accessors: [], meshes: [], nodes: [] };
function push(bytes) { const at = size, pad = (4 - (bytes.length % 4)) % 4; chunks.push(bytes, new Uint8Array(pad)); size += bytes.length + pad; return at; }
function accessor(data, count, stride, mode, componentType, type, extra = {}) {
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength), packed = enc.encodeGltfBuffer(bytes, count, stride, mode, 0);
  out.bufferViews.push({ buffer: 1, byteOffset: raw, byteLength: bytes.length, ...(mode === "ATTRIBUTES" ? { byteStride: stride } : {}), target: mode === "ATTRIBUTES" ? 34962 : 34963, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: push(packed), byteLength: packed.length, byteStride: stride, count, mode } } });
  raw += Math.ceil(bytes.length / 4) * 4;
  return out.accessors.push({ bufferView: out.bufferViews.length - 1, componentType, count, type, ...extra }) - 1;
}
for (const { name, at, material, p, n, u, f, edge } of parts) {
  const attr = new Float32Array((p.length / 3) * 5);
  for (let i = 0; i < p.length / 3; i++) attr.set([n[i * 3], n[i * 3 + 1], n[i * 3 + 2], u[i * 2], u[i * 2 + 1]], i * 5);
  const [index] = simp.simplifyWithAttributes(f, p, 3, attr, 5, [0.03, 0.03, 0.03, 0.4, 0.4], null, 0, ERROR, edge ? ["LockBorder", "ErrorAbsolute"] : ["ErrorAbsolute"]);
  triangles += index.length / 3;
  const [map, count] = enc.reorderMesh(index, true, true);
  const pos = new Int16Array(count * 4), nor = new Int8Array(count * 4), uv = new Float32Array(count * 2);
  map.forEach((to, i) => {
    if (to === 0xffffffff) return;
    for (let k = 0; k < 3; k++) { pos[to * 4 + k] = Math.round((p[i * 3 + k] / SCALE) * 32767); nor[to * 4 + k] = Math.round(n[i * 3 + k] * 127); }
    uv.set([u[i * 2], u[i * 2 + 1]], to * 2);
  });
  const range = (pickOne) => [0, 1, 2].map((k) => { let m = pos[k]; for (let i = k; i < pos.length; i += 4) m = pickOne(m, pos[i]); return m; });
  const primitive = {
    attributes: {
      POSITION: accessor(pos, count, 8, "ATTRIBUTES", 5122, "VEC3", { normalized: true, min: range(Math.min), max: range(Math.max) }),
      NORMAL: accessor(nor, count, 4, "ATTRIBUTES", 5120, "VEC3", { normalized: true }),
      TEXCOORD_0: accessor(uv, count, 8, "ATTRIBUTES", 5126, "VEC2"),
    },
    indices: accessor(index, index.length, 4, "TRIANGLES", 5125, "SCALAR"), material,
  };
  const node = out.nodes.find((item) => item.name === name);
  if (node) out.meshes[node.mesh].primitives.push(primitive);
  else { out.meshes.push({ name, primitives: [primitive] }); out.nodes.push({ name, mesh: out.meshes.length - 1, translation: at, scale: [SCALE, SCALE, SCALE] }); }
}
const imageOf = (material) => { const map = gltf.materials[material].pbrMetallicRoughness.baseColorTexture; return map && gltf.textures[map.index].extensions.EXT_texture_webp.source; };
if (raised.length) {
  const left = out.nodes.find((node) => node.name === "ArmL");
  out.nodes.push({ ...left, name: "ArmR", translation: [-left.translation[0], ...left.translation.slice(1)], scale: [-SCALE, SCALE, SCALE] });
}
out.images = [];
for (const [i, { bufferView, ...image }] of gltf.images.entries()) {
  const { byteOffset = 0, byteLength } = gltf.bufferViews[bufferView];
  const filled = await fillMargins(bin.subarray(byteOffset, byteOffset + byteLength), parts.filter((part) => imageOf(part.material) === i));
  out.bufferViews.push({ buffer: 0, byteOffset: push(new Uint8Array(filled)), byteLength: filled.length });
  out.images.push({ ...image, bufferView: out.bufferViews.length - 1 });
}
out.scenes = [{ nodes: out.nodes.map((_, i) => i) }]; out.scene = 0;
out.buffers = [{ byteLength: size }, { byteLength: raw, extensions: { EXT_meshopt_compression: { fallback: true } } }];
const added = ["EXT_meshopt_compression", "KHR_mesh_quantization"];
out.extensionsUsed = [...gltf.extensionsUsed, ...added]; out.extensionsRequired = [...(gltf.extensionsRequired ?? []), ...added];
let json = Buffer.from(JSON.stringify(out)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
const head = Buffer.alloc(20), mid = Buffer.alloc(8), total = 28 + json.length + size;
head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8); head.writeUInt32LE(json.length, 12); head.write("JSON", 16);
mid.writeUInt32LE(size, 0); mid.write("BIN\0", 4);
writeFileSync(target, Buffer.concat([head, json, mid, ...chunks]));
console.log(`${total} bytes, ${triangles} triangles,`, out.nodes.map((node) => node.name).join(" "));
