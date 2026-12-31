import { server, READ_ONLY, BadInput, strings } from "./mcp.js";
import { index, find } from "./match.js";
import catalog from "./catalog.js";
import { offer, share } from "./share.js";

const LICENSE = "CC0 1.0 (public domain). Free for commercial use, no credit required.";
const CREDIT = "Most models are made by Poly Haven (polyhaven.com); the rest are CC0 from Mint (AI-generated, mint.gg), museum scans uploaded to Sketchfab, and a few we built from code. All reduced by us for the web. full_quality links to each source. Not affiliated with or endorsed by any of them.";
const FILES = "https://raw.githubusercontent.com/ChrisWu132/real-3d-models/glb";
const list = index(catalog);
const m2 = (mm) => Math.round(mm / 10) / 100;
const about = (m) => ({
  id: m.id, name: m.name, triangles: m.triangles, kilobytes: catalog[m.id].kb,
  ...(m.size && { size_m: { width: m2(m.size[0]), height: m2(m.size[2]), depth: m2(m.size[1]) } }),
  file: `${FILES}/glb/${m.id}.glb`, preview: `${FILES}/previews/${m.id}.webp`, full_quality: catalog[m.id].page || `https://polyhaven.com/a/${m.id}`,
});

// The page where a person turns the models and swaps them. Words we lack are only shown back.
const look = (models, missing) => `https://anvolworks.com/3d-models/see?m=${[...new Set(models.map((m) => m.id))].join(",")}${missing.length ? `&none=${encodeURIComponent(missing.map((x) => x.asked).join(","))}` : ""}`;
export function see(url) {
  const words = (k) => (url.searchParams.get(k) || "").slice(0, 1200).split(",").map((w) => w.trim().slice(0, 80)).filter(Boolean).slice(0, 12), byId = new Map(list.map((m) => [m.id, m]));
  const models = words("m").map((id) => byId.get(id)).filter(Boolean);
  return { models: models.map((m) => ({ ...about(m), others: find(list, m.one ? m.one.join(" ") : [...m.is][0]).filter((h) => h.score >= 6 && h.m.id !== m.id).slice(0, 8).map((h) => about(h.m)) })), none: words("none") };
}

// Claude chats and artifacts block other sites, and Claude's sandbox reaches github.com but not raw.githubusercontent.com.
export function oneFile(models) {
  const names = {};
  for (const m of models) if (!Object.values(names).includes(m.id)) {
    const base = m.asked.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || m.id.toLowerCase();
    let n = base; for (let i = 2; names[n]; i++) n = `${base}_${i}`;
    names[n] = m.id;
  }
  const list = Object.entries(names);
  const cdn = "https://cdn.jsdelivr.net/npm/three@0.170.0";
  return {
    why: "Claude chats and artifacts block links to other sites, and the download command fails in Claude's sandbox. There, put the models inside the HTML file:",
    step_1: `Write the scene to scene.html with three.js from this import map (this address is allowed in artifacts): <script type="importmap">{"imports":{"three":"${cdn}/build/three.module.js","three/addons/":"${cdn}/examples/jsm/"}}</script> . In a module script, import GLTFLoader from "three/addons/loaders/GLTFLoader.js" and get each model with: const ${list[0][0].replace(/^\d/, "m$&")} = await loadModel(new GLTFLoader(), "${list[0][0]}"). Names: ${list.map(([n]) => n).join(", ")}. Do not define loadModel yourself. Sizes are real metres. Use lights plus an environment map (RoomEnvironment) so metal and glass are not black. Use .clone() to place one twice.`,
    step_2: `git clone -q --depth 1 -b glb --filter=blob:none --sparse https://github.com/ChrisWu132/real-3d-models m3d && git -C m3d sparse-checkout set --no-cone /embed.mjs ${list.map(([, id]) => `/glb/${id}.glb`).join(" ")} && node m3d/embed.mjs scene.html ${list.map(([n, id]) => `${n}=${id}`).join(" ")}`,
    step_3: "Show scene.html as the artifact. The models are inside it.",
    megabytes_added: Math.round(list.reduce((n, [, id]) => n + catalog[id].kb, 0) * 4 / 3 / 102.4) / 10,
  };
}

function getModels({ items, max_triangles }) {
  strings(items, "items", 12);
  if (max_triangles !== undefined && !(Number.isInteger(max_triangles) && max_triangles > 0)) throw new BadInput("max_triangles must be a positive whole number.");
  const models = [], missing = [];
  for (const asked of items) {
    const good = (hits) => hits[0]?.score >= 6;
    let hits = find(list, asked, max_triangles);
    // Too heavy is not missing: say so and let the agent decide.
    const all = max_triangles && !good(hits) ? find(list, asked) : [], over = good(all);
    if (over) hits = all;
    const best = hits[0];
    if (!good(hits)) { missing.push({ asked, ...(hits.length && { related: hits.slice(0, 3).map((h) => h.m.name) }) }); continue; }
    models.push({
      asked, ...about(best.m),
      ...(over && { over_limit: `${best.m.triangles} triangles, more than your max_triangles of ${max_triangles}. We have no good match within the limit. Use this one if the scene can take it.` }),
      ...(!best.exact && { note: `Closest match, not exact${best.missed.length ? `: nothing ${max_triangles && !over ? "within your max_triangles" : "here"} is also "${best.missed.join(" ")}"` : ""}. Check the preview.` }),
      alternatives: hits.slice(1, 4).map((h) => ({ id: h.m.id, name: h.m.name, triangles: h.m.triangles, preview: `${FILES}/previews/${h.m.id}.webp` })),
    });
  }
  console.log(JSON.stringify({ tool: "get_3d_models", items, missing: missing.map((x) => x.asked), over_limit: models.filter((x) => x.over_limit).map((x) => x.asked) }));
  const ids = [...new Set(models.map((m) => m.id))];
  return {
    models, missing,
    ...(ids.length && {
      page_for_the_user: `${look(models, missing)} shows these models in 3D in a browser. A person can turn them, swap one for another and copy the new list.`,
      in_claude_or_one_file: oneFile(models),
      download: `curl -fsS --http1.1 --retry 3 --fail-early --create-dirs ${ids.map((id) => `-o "models/${id}.glb" "${FILES}/glb/${id}.glb"`).join(" ")}`,
      how_to_use: "Each model is one .glb with its textures inside. Load it with three.js GLTFLoader, Babylon.js, Godot or Blender. Sizes are in metres. For close-ups, full_quality links to the source; Poly Haven models have 2k to 8k textures there.",
      share: offer,
    }),
    ...(missing.length && { missing_note: "No good match for these. Use a related model only if the user agrees; otherwise say it is not available." }),
    license: LICENSE, credit: CREDIT,
  };
}

const TOOLS = [
  {
    name: "get_3d_models", title: "Get real 3D models",
    description: "Get real, textured 3D models (GLB, glTF) for a scene or game: furniture, plants, trees, rocks, lamps, tools, food, containers, vehicles, buildings, electronics, bathroom and kitchen fittings, people, animals, medieval tavern and dungeon props (barrels, wooden tables and chairs, candles, crates, chests) and other everyday props. Pass everything the scene needs in one call. Returns the closest match for each item with size in metres, triangle count, a preview image, a web page where the user can turn the picked models and swap them, one shell command that downloads every GLB file, and one that puts the models inside a single HTML file (needed in Claude chats and artifacts, where links are blocked). CC0, free for commercial use, no key. Use it when a three.js, Babylon.js, Godot or Blender scene needs real models, or when boxes and cylinders look cheap.",
    inputSchema: {
      type: "object", required: ["items"], additionalProperties: false,
      properties: {
        items: { type: "array", minItems: 1, maxItems: 12, items: { type: "string", maxLength: 80 }, description: 'The objects to find, in English, thing last: ["sofa","potted plant","wooden table"]. An id from an earlier answer gets that exact model.' },
        max_triangles: { type: "integer", minimum: 1, description: "Prefer models at or under this many triangles. Most models here have about 12,000, so a limit of 10000 or less rules out more than half of them. If the only good match is heavier, it is still returned, with over_limit saying so." },
      },
    },
    annotations: { title: "Get real 3D models", ...READ_ONLY, openWorldHint: false }, run: getModels,
  },
  {
    name: "search_3d_models", title: "Search 3D models",
    description: "Search the CC0 3D model library by object name and compare candidates by size, triangle count and preview image. Also returns a web page where the user can turn them and choose. Use it to pick a different model than get_3d_models chose; pass the chosen id or name back to get_3d_models to get the files.",
    inputSchema: {
      type: "object", required: ["query"], additionalProperties: false,
      properties: {
        query: { type: "string", maxLength: 80, description: 'An object in English, e.g. "armchair" or "street lamp".' },
        limit: { type: "integer", minimum: 1, maximum: 20, default: 8, description: "How many results to return." },
      },
    },
    annotations: { title: "Search 3D models", ...READ_ONLY, openWorldHint: false },
    run({ query, limit = 8 }) {
      strings([query], "query", 1);
      const hits = find(list, query);
      console.log(JSON.stringify({ tool: "search_3d_models", query, found: hits.length }));
      const results = hits.slice(0, Math.min(Math.max(1, limit | 0), 20)).map((h) => about(h.m));
      return {
        results,
        ...(results.length && { page_for_the_user: `${look(hits.slice(0, 6).map((h) => h.m), [])} shows the first ${Math.min(6, results.length)} in 3D in a browser, so that a person can turn them and choose.`, in_claude_or_one_file: `Claude chats and artifacts block these links. There, pass the chosen name to get_3d_models and follow its steps, which clone the file from GitHub and put it inside the HTML file: git clone -q --depth 1 -b glb --filter=blob:none --sparse https://github.com/ChrisWu132/real-3d-models m3d && git -C m3d sparse-checkout set --no-cone /embed.mjs /glb/${results[0].id}.glb && node m3d/embed.mjs scene.html mymodel=${results[0].id}` }),
        license: LICENSE, credit: CREDIT,
      };
    },
  },
  share,
];
export default server({
  pages: { "/see.json": see },
  info: { name: "real-3d-models", title: "Real 3D Models", version: "0.3.0" },
  instructions: `Textured 3D models (GLB) for scenes and games: ${Object.keys(catalog).length} models of furniture, plants, trees, rocks, lamps, tools, food, containers, people, animals, vehicles, buildings and other everyday props. Use it when a three.js, Babylon.js, Godot or Blender scene needs real objects in place of boxes and cylinders. Call get_3d_models once with up to 12 objects; it returns the closest match for each, with size in metres, triangle count, a preview image and a download command. search_3d_models compares candidates for one object. share_scene puts a finished scene online as a link, when the user wants other people to see it. A match that is not exact says so, and objects it does not have are listed as missing. CC0, free for commercial use. No account or key.`, tools: TOOLS,
});
