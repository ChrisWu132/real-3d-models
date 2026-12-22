import { server, READ_ONLY, BadInput, strings } from "./mcp.js";
import { index, find } from "./match.js";

const API = "https://api.polyhaven.com";
const HEADERS = { "user-agent": "real-3d-models-mcp/0.1" };
const LICENSE = "CC0 1.0 (public domain). Free for commercial use, no credit required on the models.";
const CREDIT = "Powered by Poly Haven (polyhaven.com). Not affiliated with or endorsed by Poly Haven.";

const get = async (path) => {
  const r = await fetch(API + path, { headers: HEADERS, cf: { cacheTtl: 86400, cacheEverything: true }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`Poly Haven ${r.status} ${path}`);
  return r.json();
};
let memo, at = 0;
const catalog = async () => {
  if (!memo || Date.now() - at > 3600e3) [memo, at] = [index(await get("/assets?type=models")), Date.now()];
  return memo;
};
const m2 = (mm) => Math.round(mm / 10) / 100;
const about = (m) => ({
  id: m.id, name: m.name, triangles: m.triangles,
  ...(m.size && { size_m: { width: m2(m.size[0]), height: m2(m.size[2]), depth: m2(m.size[1]) } }),
  page: `https://polyhaven.com/a/${m.id}`, preview: m.thumb,
});
const SAFE = /^[\w./ -]+$/;

async function files(id, res) {
  const g = (await get(`/files/${encodeURIComponent(id)}`)).gltf || {};
  const used = g[res] ? res : ["1k", "2k", "4k"].find((r) => g[r]);
  if (!used) return null;
  const f = g[used].gltf;
  const list = [{ path: `${id}/${id}.gltf`, url: f.url, bytes: f.size }, ...Object.entries(f.include || {}).map(([p, x]) => ({ path: `${id}/${p}`, url: x.url, bytes: x.size }))];
  // These end up in a shell command, so accept only plain paths and the known host.
  if (list.some((x) => !SAFE.test(x.path) || x.path.includes("..") || !/^https:\/\/dl\.polyhaven\.org\/[\w./%-]+$/.test(x.url))) return null;
  return { resolution: used, list };
}

async function getModels({ items, resolution = "1k", max_triangles = 300000 }) {
  strings(items, "items", 12);
  if (!["1k", "2k", "4k"].includes(resolution)) throw new BadInput("resolution must be 1k, 2k or 4k.");
  if (!(Number.isInteger(max_triangles) && max_triangles > 0)) throw new BadInput("max_triangles must be a positive whole number.");
  const list = await catalog();
  const models = [], missing = [], urls = new Map();
  await Promise.all(items.map(async (asked, i) => {
    const hits = find(list, asked, max_triangles);
    const got = hits[0] && hits[0].score >= 6 && await files(hits[0].m.id, resolution);
    if (!got) {
      const heavy = !hits.length && find(list, asked)[0];
      missing[i] = { asked, ...(hits.length && { related: hits.slice(0, 3).map((h) => h.m.name) }), ...(heavy && { too_heavy: `${heavy.m.name} has ${heavy.m.triangles} triangles. Raise max_triangles to use it.` }) };
      return;
    }
    for (const f of got.list) urls.set(f.path, f.url);
    models[i] = {
      asked, ...about(hits[0].m), load: `models/${hits[0].m.id}/${hits[0].m.id}.gltf`, resolution: got.resolution,
      megabytes: Math.round(got.list.reduce((n, f) => n + f.bytes, 0) / 1e4) / 100,
      ...(!hits[0].exact && { note: `Closest match, not exact${hits[0].missed.length ? `: nothing here is also "${hits[0].missed.join(" ")}"` : ""}. Check the preview.` }),
      alternatives: hits.slice(1, 4).map((h) => ({ id: h.m.id, name: h.m.name, triangles: h.m.triangles, preview: h.m.thumb })),
    };
  }));
  const none = missing.filter(Boolean);
  console.log(JSON.stringify({ tool: "get_3d_models", items, missing: none.map((x) => x.asked) }));
  return {
    models: models.filter(Boolean), missing: none,
    ...(urls.size && {
      download: `curl -fsS --create-dirs ${[...urls].map(([p, u]) => `-o "models/${p}" "${u}"`).join(" ")}`,
      how_to_use: "Each model is one .gltf plus a .bin and textures. Keep the folder together and load the .gltf (three.js GLTFLoader, Babylon.js, Godot, Blender). Sizes are real, in metres.",
    }),
    ...(none.length && { missing_note: "No good match for these. Use a related model only if the user agrees; otherwise say it is not available." }),
    license: LICENSE, credit: CREDIT,
  };
}

const TOOLS = [
  {
    name: "get_3d_models", title: "Get real 3D models",
    description: "Get real, textured 3D models for a scene: furniture, plants, lamps, tools, food, rocks, trees, containers and other everyday props. Pass everything the scene needs in one call. Returns the closest match for each item with size in metres, triangle count, a preview image and one shell command that downloads every glTF file with its textures. CC0, free for commercial use, no key. Use it when a three.js, Babylon.js, Godot or Blender scene needs real models, or when boxes and cylinders look cheap.",
    inputSchema: {
      type: "object", required: ["items"], additionalProperties: false,
      properties: {
        items: { type: "array", minItems: 1, maxItems: 12, items: { type: "string", maxLength: 80 }, description: 'The objects to find, in English, thing last: ["sofa","potted plant","wooden table"].' },
        resolution: { type: "string", enum: ["1k", "2k", "4k"], default: "1k", description: "Texture size. 1k suits the web and small props; 2k or 4k suits close-ups." },
        max_triangles: { type: "integer", minimum: 1, default: 300000, description: "Skip models heavier than this. Try 30000 per model for phones." },
      },
    },
    annotations: { title: "Get real 3D models", ...READ_ONLY, openWorldHint: true }, run: getModels,
  },
  {
    name: "search_3d_models", title: "Search 3D models",
    description: "Search the CC0 3D model library by object name and compare candidates by size, triangle count and preview image. Use it to pick a different model than get_3d_models chose; pass the chosen name back to get_3d_models to get the files.",
    inputSchema: {
      type: "object", required: ["query"], additionalProperties: false,
      properties: {
        query: { type: "string", maxLength: 80, description: 'An object in English, e.g. "armchair" or "street lamp".' },
        limit: { type: "integer", minimum: 1, maximum: 20, default: 8, description: "How many results to return." },
      },
    },
    annotations: { title: "Search 3D models", ...READ_ONLY, openWorldHint: true },
    async run({ query, limit = 8 }) {
      strings([query], "query", 1);
      const hits = find(await catalog(), query);
      console.log(JSON.stringify({ tool: "search_3d_models", query, found: hits.length }));
      return { results: hits.slice(0, Math.min(Math.max(1, limit | 0), 20)).map((h) => about(h.m)), license: LICENSE, credit: CREDIT };
    },
  },
];
export default server({
  info: { name: "real-3d-models", title: "Real 3D Models", version: "0.1.1" },
  instructions: "Real CC0 3D models for scenes. Call get_3d_models once with every object the scene needs.", tools: TOOLS,
});
