import { test } from "node:test";
import assert from "node:assert/strict";
import { rows } from "../src/usage.js";

const req = (q = "") => new Request("https://x.test/mcp" + q, { headers: { "user-agent": "claude-code/2.1 (cli)" } });
const call = { method: "tools/call", params: { name: "get" } };

test("a call counts once, and once per missing thing", () => {
  const res = { result: { structuredContent: { missing: ["Dragon Roar", { asked: "sofa" }] } } };
  assert.deepEqual(rows(req(), "s", call, res, "d"), [
    ["d", "s", 0, "claude-code", "call:get"],
    ["d", "s", 0, "claude-code", "missing:dragon roar"],
    ["d", "s", 0, "claude-code", "missing:sofa"],
  ]);
});
test("our own tests are kept apart, errors and connections are named", () => {
  assert.deepEqual(rows(req("?us=1"), "s", call, { result: { isError: true } }, "d"), [["d", "s", 1, "claude-code", "error"]]);
  assert.deepEqual(rows(req(), "s", { method: "initialize", params: { clientInfo: { name: "Cursor" } } }, { result: {} }, "d"), [["d", "s", 0, "cursor", "connect"]]);
  assert.deepEqual(rows(req(), "s", { method: "tools/list" }, { result: {} }, "d"), []);
});
