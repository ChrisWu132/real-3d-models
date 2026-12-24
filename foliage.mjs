// Trees come as millions of triangles, mostly separate leaf cards. A simplifier eats the leaves and leaves bare sticks,
// so instead: keep an even sample of the leaves, each redrawn as one larger quad, and keep only the thickest twigs.
const LEAF_QUADS = 0.7; // share of the triangle budget that goes to leaves

function parts(prim) {
  const ix = prim.getIndices().getArray();
  const parent = new Int32Array(prim.getAttribute("POSITION").getCount()).map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  for (let i = 0; i < ix.length; i += 3) { const a = find(ix[i]); parent[find(ix[i + 1])] = a; parent[find(ix[i + 2])] = a; }
  const out = new Map();
  for (let i = 0; i < ix.length; i += 3) { const r = find(ix[i]); if (!out.has(r)) out.set(r, []); out.get(r).push(ix[i], ix[i + 1], ix[i + 2]); }
  return [...out.values()];
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Stems share the leaf material. Redrawn as a quad they become planks, so long thin parts are left out.
function stem(tris, pos) {
  const P = [...new Set(tris)].map((i) => pos.getElement(i, []));
  const far = (from) => P.reduce((best, p) => (Math.hypot(...sub(p, from)) > Math.hypot(...sub(best, from)) ? p : best), from);
  const a = far(P[0]), b = far(a), axis = unit(sub(b, a));
  const wide = Math.max(...P.map((p) => Math.hypot(...cross(sub(p, a), axis))));
  return Math.hypot(...sub(b, a)) > 10 * wide;
}

// One quad in the leaf's own plane, with texture coordinates fitted to the leaf's.
function quad(tris, pos, uv, scale) {
  const ids = [...new Set(tris)], P = ids.map((i) => pos.getElement(i, [])), T = ids.map((i) => uv.getElement(i, []));
  const c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length);
  let n = [0, 0, 0], far = [1, 0, 0], best = 0;
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, d] = [0, 1, 2].map((k) => pos.getElement(tris[i + k], []));
    const f = cross(sub(b, a), sub(d, a)), s = dot(f, n) < 0 ? -1 : 1;
    n = [n[0] + s * f[0], n[1] + s * f[1], n[2] + s * f[2]];
  }
  n = unit(n);
  for (const p of P) { const d = sub(p, c), l = Math.hypot(...d); if (l > best) { best = l; far = d; } }
  const u = unit(sub(far, n.map((x) => x * dot(far, n)))), v = cross(n, u);
  const flat = P.map((p) => [dot(sub(p, c), u), dot(sub(p, c), v)]);
  // least squares: texture = m + gx * x + gy * y
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const mx = mean(flat.map((q) => q[0])), my = mean(flat.map((q) => q[1]));
  let xx = 0, xy = 0, yy = 0;
  for (const [x, y] of flat) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; }
  const det = xx * yy - xy * xy || 1;
  const fit = [0, 1].map((k) => {
    const m = mean(T.map((t) => t[k]));
    let xt = 0, yt = 0;
    flat.forEach(([x, y], i) => { xt += (x - mx) * (T[i][k] - m); yt += (y - my) * (T[i][k] - m); });
    const gx = (xt * yy - yt * xy) / det, gy = (yt * xx - xt * xy) / det;
    return (x, y) => m + gx * (x - mx) + gy * (y - my);
  });
  const xs = flat.map((q) => q[0]), ys = flat.map((q) => q[1]);
  const corners = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)], [Math.min(...xs), Math.max(...ys)]];
  return corners.map(([x, y]) => ({ p: [0, 1, 2].map((k) => c[k] + scale * (x * u[k] + y * v[k])), n, t: [fit[0](x, y), fit[1](x, y)] }));
}

export function thinFoliage(doc, budget) {
  const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
  const split = new Map(prims.map((p) => [p, parts(p)]));
  const leaves = prims.filter((p) => p.getMaterial()?.getAlphaMode() !== "OPAQUE" && split.get(p).length > 2000 && p.getAttribute("TEXCOORD_0"));
  if (!leaves.length) return false;
  for (const p of leaves) split.set(p, split.get(p).filter((t) => !stem(t, p.getAttribute("POSITION"))));
  const total = leaves.reduce((s, p) => s + split.get(p).length, 0);
  const keep = Math.min(1, (budget * LEAF_QUADS) / 2 / total), grow = Math.min(4, Math.sqrt(1 / keep));
  for (const prim of leaves) {
    const list = split.get(prim), count = Math.round(list.length * keep), step = list.length / count;
    const P = [], N = [], T = [], I = [];
    for (let k = 0; k < count; k++) {
      // a fixed, scattered pick so a rebuild gives the same file
      const at = Math.floor((k + ((k * 0.618034) % 1)) * step);
      const base = P.length / 3;
      for (const q of quad(list[at], prim.getAttribute("POSITION"), prim.getAttribute("TEXCOORD_0"), grow)) { P.push(...q.p); N.push(...q.n); T.push(...q.t); }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const make = (type, array) => doc.createAccessor().setType(type).setArray(array);
    for (const s of prim.listSemantics()) prim.setAttribute(s, null);
    prim.setAttribute("POSITION", make("VEC3", new Float32Array(P))).setAttribute("NORMAL", make("VEC3", new Float32Array(N))).setAttribute("TEXCOORD_0", make("VEC2", new Float32Array(T))).setIndices(make("SCALAR", new Uint32Array(I)));
    prim.getMaterial().setAlphaMode("MASK").setAlphaCutoff(0.4).setDoubleSided(true).setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(0.8);
  }
  // twigs: thousands of separate tubes, so keep the biggest ones
  for (const prim of prims) {
    const list = split.get(prim);
    if (leaves.includes(prim) || list.length <= 500) continue;
    const biggest = list.sort((a, b) => b.length - a.length).slice(0, 300).flat();
    prim.setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(biggest)));
  }
  return true;
}
