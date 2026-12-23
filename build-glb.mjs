// Makes one small .glb per Poly Haven model, for places that cannot reach Poly Haven (Claude chats and artifacts).
// usage: npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp
//        node build-glb.mjs OUT_DIR [id ...]      (no ids = every model; files already there are kept)
// The files live on the "glb" branch of this repo, so a normal clone of main stays small.
import { mkdirSync, existsSync, writeFileSync } from "node:fs";
import { WebIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplify, quantize, textureCompress, flatten, join } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

const [out, ...only] = process.argv.slice(2);
const TRIANGLES = 12000, HEADERS = { "user-agent": "real-3d-models-mcp/0.1" };
const get = async (url) => { for (let i = 0; ; i++) { try { const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r; } catch (e) { if (i === 2) throw e; } } };
const io = new WebIO().registerExtensions(ALL_EXTENSIONS);
const triangles = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() || p.getAttribute("POSITION")).getCount() / 3, 0);

async function build(id) {
  const g = (await (await get(`https://api.polyhaven.com/files/${id}`)).json()).gltf?.["1k"]?.gltf;
  if (!g) return "no glTF";
  const resources = Object.fromEntries(await Promise.all(Object.entries(g.include).map(async ([p, f]) => [p, new Uint8Array(await (await get(f.url)).arrayBuffer())])));
  const doc = await io.readJSON({ json: await (await get(g.url)).json(), resources });
  await doc.transform(dedup(), flatten(), join(), weld());
  const before = triangles(doc);
  if (before > TRIANGLES) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: TRIANGLES / before, error: 0.05 }));
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: "webp", slots: /^baseColor/, quality: 78 }), textureCompress({ encoder: sharp, targetFormat: "webp", slots: /^(?!baseColor)/, resize: [512, 512], quality: 78 }), quantize());
  const glb = await io.writeBinary(doc);
  writeFileSync(`${out}/${id}.glb`, glb);
  return `${Math.round(before)} -> ${Math.round(triangles(doc))} triangles, ${Math.round(glb.length / 1024)} KB`;
}

mkdirSync(out, { recursive: true });
await MeshoptSimplifier.ready;
const ids = only.length ? only : Object.keys(await (await get("https://api.polyhaven.com/assets?type=models")).json());
const todo = ids.filter((id) => !existsSync(`${out}/${id}.glb`));
await Promise.all(Array.from({ length: 6 }, async () => { for (let id; (id = todo.pop()); ) console.log(id, await build(id).catch((e) => "FAILED " + e.message)); }));
