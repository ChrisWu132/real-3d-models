#!/usr/bin/env node
// Puts 3D models inside one HTML file, so the scene shows them where links to other sites are blocked (Claude chats and artifacts).
// usage: node embed.mjs scene.html chair=ArmChair_01 plant=potted_plant_02
// The page then has: const chair = await loadModel(new GLTFLoader(), "chair"); scene.add(chair)
// Run it again after changing the list; the old block is replaced.
import { readFileSync, writeFileSync } from "node:fs";
const [page, ...list] = process.argv.slice(2);
if (!page || !list.length) { console.error("usage: node embed.mjs scene.html name=model-id ..."); process.exit(1); }
const data = Object.fromEntries(list.map((x) => {
  const [, name, id] = x.match(/^([\w-]+)=([\w-]+)$/) || [];
  if (!name) { console.error(`Cannot read "${x}". Write name=model-id`); process.exit(1); }
  try { return [name, readFileSync(new URL(`glb/${id}.glb`, import.meta.url)).toString("base64")]; } catch { console.error(`No model called ${id} here. Add /glb/${id}.glb to the sparse-checkout line.`); process.exit(1); }
}));
const block = `<script id="models3d">
// Sizes are real metres and models stand on y = 0. Clone the result to place the same model twice.
const loadModel = (() => {
  const data = ${JSON.stringify(data)};
  return async (loader, name) => {
    if (!data[name]) throw new Error("No model called " + name + ". There are: " + Object.keys(data).join(", "));
    const { scene } = await loader.parseAsync(Uint8Array.from(atob(data[name]), (c) => c.charCodeAt(0)).buffer, "");
    scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return scene;
  };
})();
</script>`;
let html = readFileSync(page, "utf8").replace(/<script id="models3d">[\s\S]*?<\/script>\n?/, "");
const at = html.search(/<script\b/i), put = at >= 0 ? at : Math.max(0, html.search(/<\/body>/i));
html = html.slice(0, put) + block + "\n" + html.slice(put);
writeFileSync(page, html);
console.log(`${Object.keys(data).join(", ")} are inside ${page} (${(html.length / 1048576).toFixed(1)} MB). Load one with await loadModel(new GLTFLoader(), "${Object.keys(data)[0]}").`);
