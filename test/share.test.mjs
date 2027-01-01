import { test } from "node:test";
import assert from "node:assert/strict";
const { default: server } = await import("../src/worker.js");
let sent; const answers = (result) => ({ GAME_LINK: { fetch: async (url, init) => { sent = { url, ip: init.headers["x-visitor"], args: JSON.parse(init.body).params.arguments }; return Response.json({ jsonrpc: "2.0", id: 1, result }); } } });
const ask = async (name, args, env = {}, q = "") => (await (await server.fetch(new Request("https://anvolworks.com/3d-models/mcp" + q, { method: "POST", headers: { "cf-connecting-ip": "7.7.7.7" }, body: JSON.stringify({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name, arguments: args } }) }), env, { waitUntil() {} })).json()).result;

test("share: with a path nothing is uploaded, the caller gets a command, and our own tests stay marked", async () => {
  const env = answers({ structuredContent: { status: "not published yet", run: "curl --data-binary '@a.html' 'https://anvolworks.com/game-link/upload?from=3d-tool'" } });
  const r = (await ask("share_scene", { path: "a.html" }, env)).structuredContent;
  assert.match(r.run, /from=3d-tool'$/); assert.equal(r.status, "not online yet"); assert.equal(r.link, undefined); assert.match(r.then, /anyone who has the link.*7 days.*\$9/);
  assert.deepEqual(sent, { url: "https://game-sounds.inside/mcp?from=3d-tool", ip: "7.7.7.7", args: { path: "a.html" } });
  assert.match((await ask("share_scene", { path: "a.html" }, env, "?us=1")).structuredContent.run, /from=3d-tool&us=1'$/); assert.match(sent.url, /\?from=3d-tool&us=1$/);
});
test("share: a refusal is passed on, and when Game Link is away only sharing stops", async () => {
  assert.equal((await ask("share_scene", {}, answers({ isError: true, content: [{ type: "text", text: "Give either path or html." }] }))).content[0].text, "Give either path or html.");
  for (const env of [{}, { GAME_LINK: { fetch: async () => { throw new Error("x"); } } }]) { const r = await ask("share_scene", { path: "a" }, env); assert.ok(r.isError); assert.match(r.content[0].text, /nothing was uploaded/); }
  assert.ok((await ask("get_3d_models", { items: ["chair"] })).structuredContent.models.length);
});
test("share: both places say it needs a yes and name no price, and it is not marked read-only", async () => {
  const { tools } = (await server.handle({ id: 1, method: "tools/list" })).result, t = tools.find((x) => x.name === "share_scene");
  for (const text of [t.description, (await ask("get_3d_models", { items: ["chair"] })).structuredContent.share]) { assert.match(text, /has agreed|after they say yes/); assert.doesNotMatch(text, /\$/); }
  assert.match(t.description, /Anyone who has the link/); assert.match(t.description, /7 days/);
  assert.equal(t.annotations.readOnlyHint, false); assert.equal((await ask("get_3d_models", { items: ["dragon"] })).structuredContent.share, undefined);
});
