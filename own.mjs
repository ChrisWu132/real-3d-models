// The few flat or round things no CC0 library we use has. We build them from code; they are ours and CC0 like the rest.
import { Document } from "@gltf-transform/core";
import sharp from "sharp";

const picture = async (svg, w, h) => new Uint8Array(await sharp(Buffer.from(svg)).resize(w, h).composite([{ input: { create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 }, noise: { type: "gaussian", mean: 128, sigma: 34 } } }, blend: "soft-light" }]).removeAlpha().png().toBuffer());

// parts: [{ pos, uv, idx, image?, color?, rough? }]
function model(name, parts) {
  const doc = new Document(), buf = doc.createBuffer(), mesh = doc.createMesh(name);
  for (const p of parts) {
    const normal = new Float32Array(p.pos.length), at = (i) => p.pos.slice(i * 3, i * 3 + 3);
    for (let i = 0; i < p.idx.length; i += 3) {
      const [a, b, c] = [at(p.idx[i]), at(p.idx[i + 1]), at(p.idx[i + 2])], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const j of [0, 1, 2]) for (const k of [0, 1, 2]) normal[p.idx[i + j] * 3 + k] += n[k];
    }
    for (let i = 0; i < normal.length; i += 3) { const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1; for (const k of [0, 1, 2]) normal[i + k] /= l; }
    const mat = doc.createMaterial(name).setRoughnessFactor(p.rough ?? 0.95).setMetallicFactor(0).setBaseColorFactor([...(p.color || [1, 1, 1]), 1]).setDoubleSided(true);
    if (p.image) mat.setBaseColorTexture(doc.createTexture(name).setImage(p.image).setMimeType("image/png"));
    const set = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buf);
    mesh.addPrimitive(doc.createPrimitive().setMaterial(mat).setIndices(set("SCALAR", new Uint32Array(p.idx))).setAttribute("POSITION", set("VEC3", new Float32Array(p.pos))).setAttribute("NORMAL", set("VEC3", normal)).setAttribute("TEXCOORD_0", set("VEC2", new Float32Array(p.uv))));
  }
  doc.createScene().addChild(doc.createNode(name).setMesh(mesh));
  return doc;
}
// A grid of points f(u, v) → [x, y, z], both 0 to 1.
function sheet(nu, nv, f, extra) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  return { pos, uv, idx, ...extra };
}
// A slightly uneven carpet, w × d metres, with fringe on the two short ends.
async function carpet(name, w, d, svg, fringe) {
  const image = await picture(svg, 1024, Math.round((1024 * d) / w)), lift = (x, z) => 0.011 + 0.0025 * Math.sin(x * 5 + 1) * Math.cos(z * 4), edge = (t) => Math.min(1, Math.min(t, 1 - t) * 60);
  const top = sheet(90, 60, (u, v) => [(u - 0.5) * w, lift(u * w, v * d) * edge(u) * edge(v), (v - 0.5) * d], { image });
  const f = { pos: [], uv: [], idx: [], color: fringe };
  for (const s of [-1, 1]) for (let i = 0; i < 70; i++) {
    const z = -d / 2 + ((i + 0.5) / 70) * d, r = 0.0045, n = f.pos.length / 3, x = (s * w) / 2, wob = 0.006 * Math.sin(i * 7.3);
    f.pos.push(x, 0.004, z - r, x, 0.004, z + r, x + s * 0.06, 0.002, z + wob - r, x + s * 0.06, 0.002, z + wob + r); f.uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    f.idx.push(...(s > 0 ? [n, n + 1, n + 2, n + 1, n + 3, n + 2] : [n, n + 2, n + 1, n + 1, n + 2, n + 3]));
  }
  return model(name, [top, f]);
}
const weave = `<pattern id="w" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 1.5h6M0 4.500h6" stroke="#000" stroke-opacity=".10" stroke-width="1.2"/><path d="M1.500 0v6" stroke="#fff" stroke-opacity=".07"/></pattern>`;
const rug = () => carpet("rug", 2, 1.4, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 700"><defs>${weave}</defs><rect width="1000" height="700" fill="#d9cdb8"/>${[60, 92, 880, 912].map((x) => `<rect x="${x}" width="18" height="700" fill="#5f6f73"/>`).join("")}<g fill="none" stroke="#7d8a8a" stroke-width="7">${[0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2, 3].map((j) => `<path d="M${200 + i * 150} ${20 + j * 175}l62 78l-62 78l-62-78z"/><path d="M${200 + i * 150} ${58 + j * 175}l32 40l-32 40l-32-40z" fill="#b5654a" stroke="none"/>`)).join("")}</g><rect width="1000" height="700" fill="url(#w)"/></svg>`, [0.82, 0.77, 0.68]);
const flower = (x, y, r, a, b) => `<g transform="translate(${x} ${y})">${[0, 60, 120, 180, 240, 300].map((t) => `<ellipse rx="${r * 0.32}" ry="${r * 0.62}" transform="rotate(${t}) translate(0 ${-r * 0.55})" fill="${a}"/>`).join("")}<circle r="${r * 0.3}" fill="${b}"/></g>`;
const persian = () => carpet("persian_rug", 2.4, 1.6, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs>${weave}</defs><rect width="1200" height="800" fill="#1f2a44"/><rect x="22" y="22" width="1156" height="756" fill="#c9a868"/><rect x="32" y="32" width="1136" height="736" fill="#1f2a44"/>
${Array.from({ length: 15 }, (_, i) => flower(84 + i * 73.700, 84, 26, i % 2 ? "#b5452f" : "#e2cfa0", "#c9a868") + flower(84 + i * 73.700, 716, 26, i % 2 ? "#e2cfa0" : "#b5452f", "#c9a868")).join("")}${Array.from({ length: 8 }, (_, i) => flower(84, 155 + i * 70, 26, i % 2 ? "#b5452f" : "#e2cfa0", "#c9a868") + flower(1116, 155 + i * 70, 26, i % 2 ? "#e2cfa0" : "#b5452f", "#c9a868")).join("")}
<rect x="136" y="136" width="928" height="528" fill="#c9a868"/><rect x="146" y="146" width="908" height="508" fill="#8a2a22"/>
${Array.from({ length: 13 }, (_, i) => Array.from({ length: 7 }, (_, j) => ((i + j) % 2 ? "" : flower(180 + i * 70, 190 + j * 70, 19, "#cf8a5a", "#1f2a44") + `<path d="M${200 + i * 70} ${205 + j * 70}q18 22 40 30" fill="none" stroke="#4c6b58" stroke-width="4"/>`)).join("")).join("")}
<path d="M146 146h190q-30 120-190 150zM1054 146h-190q30 120 190 150zM146 654h190q-30-120-190-150zM1054 654h-190q30-120 190-150z" fill="#1f2a44" stroke="#c9a868" stroke-width="7"/>${[[210, 200], [990, 200], [210, 600], [990, 600]].map(([x, y]) => flower(x, y, 32, "#e2cfa0", "#b5452f")).join("")}
<path d="M600 190q60 90 210 130q50 40 50 80q0 40-50 80q-150 40-210 130q-60-90-210-130q-50-40-50-80q0-40 50-80q150-40 210-130z" fill="#1f2a44" stroke="#c9a868" stroke-width="10"/><ellipse cx="600" cy="400" rx="150" ry="100" fill="#8a2a22" stroke="#c9a868" stroke-width="7"/>${flower(600, 400, 78, "#e2cfa0", "#1f2a44")}${[[440, 400], [760, 400], [600, 268], [600, 532]].map(([x, y]) => flower(x, y, 26, "#cf8a5a", "#c9a868")).join("")}
<rect width="1200" height="800" fill="url(#w)"/></svg>`, [0.88, 0.83, 0.72]);

const round = (profile, n, extra) => sheet(n, profile.length - 1, (u, v) => { const [r, y] = profile[Math.round(v * (profile.length - 1))]; return [Math.cos(-u * 2 * Math.PI) * r, y, Math.sin(-u * 2 * Math.PI) * r]; }, extra);
function mug() {
  const outside = [[0, 0.003], [0.026, 0.003], [0.030, 0], [0.034, 0.001], [0.0385, 0.006], [0.0405, 0.014], [0.041, 0.03], [0.041, 0.06], [0.041, 0.088], [0.0408, 0.0935], [0.0398, 0.0955], [0.0384, 0.0955], [0.0374, 0.0935], [0.037, 0.088], [0.0368, 0.03], [0.035, 0.012], [0.028, 0.0075], [0, 0.007]];
  const handle = sheet(40, 14, (u, v) => { // a bent oval bar whose two ends run into the wall
    const t = (u - 0.5) * Math.PI * 1.08, cx = 0.0385 + 0.031 * Math.cos(t), cy = 0.049 + 0.031 * Math.sin(t), a = v * 2 * Math.PI, thick = 0.0045 * Math.cos(a), wide = 0.0068 * Math.sin(a);
    return [cx + Math.cos(t) * thick, cy + Math.sin(t) * thick, wide];
  }, { color: [0.86, 0.84, 0.79], rough: 0.28 });
  return model("coffee_mug", [round(outside, 64, { color: [0.86, 0.84, 0.79], rough: 0.28 }), round([[0, 0.0785], [0.0369, 0.0785]], 64, { color: [0.055, 0.022, 0.009], rough: 0.12 }), handle]);
}
export const make = { rug, persian_rug: persian, coffee_mug: mug };
