// Makes one small .glb per model: every Poly Haven model, plus the CC0 models from other places listed in sources.json.
// usage: npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp
//        node build-glb.mjs OUT_DIR [id ...]      (no ids = every model; files already there are kept)
// The files live on the "glb" branch of this repo, so a normal clone of main stays small.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { WebIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplify, quantize, textureCompress, flatten, join, metalRough, getBounds } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { thinFoliage } from "./foliage.mjs";
import { make } from "./own.mjs";

const [out, ...only] = process.argv.slice(2);
const TRIANGLES = 12000, HEADERS = { "user-agent": "real-3d-models-mcp/0.1" };
const get = async (url) => { for (let i = 0; ; i++) { try { const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(600000) }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r; } catch (e) { if (i === 2) throw e; } } };
const io = new WebIO().registerExtensions(ALL_EXTENSIONS);
const triangles = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() || p.getAttribute("POSITION")).getCount() / 3, 0);

const sources = JSON.parse(readFileSync(new URL("sources.json", import.meta.url)));

const bytes = async (url) => new Uint8Array(await (await get(url)).arrayBuffer());

// Leaf textures in Poly Haven's glTF are JPEGs; the leaf outline is a separate map. Without it, leaves render as rectangles.
async function cutOut(doc, files) {
  for (const material of doc.getRoot().listMaterials()) {
    const key = Object.keys(files).find((k) => k.toLowerCase() === "alpha" || (k.endsWith("_alpha") && material.getName().endsWith(k.slice(0, -6))));
    const texture = material.getBaseColorTexture(), map = files[key]?.["1k"];
    if (!map || !texture || (await sharp(texture.getImage()).metadata()).hasAlpha) continue;
    const { data, info } = await sharp(texture.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const alpha = await sharp(await bytes((map.png || map.jpg).url)).resize(info.width, info.height).extractChannel(0).raw().toBuffer();
    const png = await sharp(data, { raw: info }).joinChannel(alpha, { raw: { width: info.width, height: info.height, channels: 1 } }).png().toBuffer();
    texture.setImage(new Uint8Array(png)).setMimeType("image/png").setURI("");
    material.setAlphaMode("MASK").setAlphaCutoff(0.4).setDoubleSided(true);
  }
}

async function polyhaven(id) {
  const files = await (await get(`https://api.polyhaven.com/files/${id}`)).json();
  const g = files.gltf?.["1k"]?.gltf;
  if (!g) return null;
  const resources = Object.fromEntries(await Promise.all(Object.entries(g.include).map(async ([p, f]) => [p, await bytes(f.url)])));
  const doc = await io.readJSON({ json: await (await get(g.url)).json(), resources });
  await cutOut(doc, files);
  return doc;
}

// Other sources come in any unit: scale to the real size in sources.json and stand the model on y = 0, centred.
function place(doc, { height_m, length_m }) {
  const scene = doc.getRoot().listScenes()[0];
  const { min, max } = getBounds(scene);
  const k = height_m ? height_m / (max[1] - min[1]) : length_m / Math.max(max[0] - min[0], max[2] - min[2]);
  const root = doc.createNode("model").setScale([k, k, k]).setTranslation([-(min[0] + max[0]) / 2 * k, -min[1] * k, -(min[2] + max[2]) / 2 * k]);
  for (const node of scene.listChildren()) root.addChild(node);
  scene.addChild(root);
}

async function build(id) {
  const other = sources[id];
  const doc = make[id] ? await make[id]() : other ? await io.readBinary(await bytes(other.file)) : await polyhaven(id);
  if (!doc) return "no glTF";
  if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === "KHR_materials_pbrSpecularGlossiness")) await doc.transform(metalRough());
  await doc.transform(dedup(), flatten(), join(), weld());
  const before = triangles(doc);
  const colour = thinFoliage(doc, TRIANGLES) ? 768 : 1024; // trees carry more textures, so smaller ones
  const now = triangles(doc);
  if (now > TRIANGLES) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: TRIANGLES / now, error: 0.05 }));
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: "webp", slots: /^baseColor/, resize: [colour, colour], quality: 78 }), textureCompress({ encoder: sharp, targetFormat: "webp", slots: /^(?!baseColor)/, resize: [512, 512], quality: 78 }));
  if (other) place(doc, other);
  await doc.transform(quantize());
  const glb = await io.writeBinary(doc);
  writeFileSync(`${out}/${id}.glb`, glb);
  return `${Math.round(before)} -> ${Math.round(triangles(doc))} triangles, ${Math.round(glb.length / 1024)} KB`;
}

mkdirSync(out, { recursive: true });
await MeshoptSimplifier.ready;
const ids = only.length ? only : [...Object.keys(await (await get("https://api.polyhaven.com/assets?type=models")).json()), ...Object.keys(sources)];
const todo = ids.filter((id) => !existsSync(`${out}/${id}.glb`));
await Promise.all(Array.from({ length: 6 }, async () => { for (let id; (id = todo.pop()); ) console.log(id, await build(id).catch((e) => "FAILED " + e.message)); }));
