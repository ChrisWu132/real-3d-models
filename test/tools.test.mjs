import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { default: catalog } = await import("../src/catalog.js");
const { index, find } = await import("../src/match.js");
const models = await import("../src/worker.js");
const { rows } = await import("../src/usage.js");
const asset = (name, tags = [], polycount = 1000) => ({ name, tags, categories: [], polycount, dimensions: [1000, 500, 800], download_count: 1 });
const call = async (s, name, args) => (await s.default.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, "https://x.test")).result;

test("3d: the thing itself must match, place words exclude", () => {
  const l = index({ a: asset("Street Lamp 01"), b: asset("Sofa 02"), c: asset("Desk Lamp", ["table"]), d: asset("Wooden Table 01"), e: asset("Huge Tree", [], 5e6), f: asset("Arm Chair 01") });
  assert.equal(find(l, "couch")[0].m.id, "b");
  assert.equal(find(l, "wooden table")[0].m.id, "d");
  assert.equal(find(l, "armchair")[0].m.id, "f");
  assert.ok(find(l, "floor lamp")[0].score < 6);
  assert.equal(find(l, "tree", 300000).length, 0);
  assert.equal(find(l, "dragon").length, 0);
});
test("3d: bad input is refused before any request", async () => {
  for (const a of [{}, { items: [] }, { items: ["sofa"], max_triangles: -1 }]) assert.ok((await call(models, "get_3d_models", a)).isError);
});
test("3d: a set comes back with both ways to get the files", async () => {
  const r = (await call(models, "get_3d_models", { items: ["sofa", "Wooden table!", "wooden table", "dragon"] })).structuredContent;
  assert.deepEqual(r.missing.map((m) => m.asked), ["dragon"]);
  assert.match(r.in_claude_or_one_file.step_2, /scene\.html sofa=\w+ wooden_table=\w+$/);
  assert.equal(r.download.split("curl").length, 2);
  assert.ok(r.models.every((m) => m.kilobytes > 0));
});
test("3d: asked-for things that only failed on wording", async () => {
  const r = (await call(models, "get_3d_models", { items: ["sword", "street lantern", "covered car", "car", "palm tree", "floor lamp"] })).structuredContent;
  assert.deepEqual(r.models.map((m) => m.id), ["antique_katana_01", "street_lamp_01", "covered_car", "hatchback_car", "coconut_palm_tree", "modern_floor_lamp"]);
});
test("3d: a word in a name must not return the wrong object, and every source is on record", async () => {
  const r = (await call(models, "get_3d_models", { items: ["sack", "fallen leaves", "roof tiles", "radiator", "mountain", "toilet"] })).structuredContent;
  assert.deepEqual(r.missing.map((m) => m.asked), ["sack", "fallen leaves", "roof tiles", "radiator", "mountain"]);
  assert.match(r.models[0].full_quality, /^https:\/\/mint\.gg\//);
  const sources = JSON.parse(readFileSync(new URL("../sources.json", import.meta.url)));
  for (const [id, s] of Object.entries(sources)) assert.ok(s.license === "CC0-1.0" && s.author && catalog[id].page === s.page, id);
});
test("3d: a model heavier than max_triangles is returned and marked, not called missing", async () => {
  const get = async (args) => (await call(models, "get_3d_models", args)).structuredContent;
  const items = ["street lamp", "fire hydrant", "traffic cone", "backpack"];
  const r = await get({ items, max_triangles: 8000 });
  assert.deepEqual(r.missing.map((m) => m.asked), ["backpack"]);
  assert.deepEqual(r.models.map((m) => m.id), (await get({ items })).models.map((m) => m.id));
  for (const m of r.models) assert.ok(m.triangles > 8000 && m.over_limit.includes(`${m.triangles} triangles`), m.id);
  const what = rows(new Request("https://x.test/mcp"), "s", { method: "tools/call", params: { name: "get" } }, { result: { structuredContent: r } }).map((x) => x[4]);
  assert.deepEqual(what.slice(2), ["missing:backpack", "over:street lamp", "over:fire hydrant", "over:traffic cone"]);
  const light = await get({ items: ["sofa"], max_triangles: 12000 });
  assert.ok(light.models[0].triangles <= 12000 && !light.models[0].over_limit);
});
