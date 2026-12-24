import { test } from "node:test";
import assert from "node:assert/strict";
import { rows } from "../src/usage.js";

const req = (q = "") => new Request("https://x.test/mcp" + q, { headers: { "user-agent": "claude-code/2.1 (cli)" } });
const NOW = Date.parse("2026-12-22T19:37:02Z");
const call = { method: "tools/call", params: { name: "get" } };

test("a call counts once, and once per missing thing", () => {
  const res = { result: { structuredContent: { missing: ["Dragon Roar", { asked: "sofa" }] } } };
  assert.deepEqual(rows(req(), "s", call, res, NOW), [
    ["2026-12-22", "s", 0, "claude-code", "call:get"],
    ["2026-12-22", "s", 0, "claude-code", "slot:19:30"],
    ["2026-12-22", "s", 0, "claude-code", "missing:dragon roar"],
    ["2026-12-22", "s", 0, "claude-code", "missing:sofa"],
  ]);
});
test("our own tests are kept apart, errors and connections are named", () => {
  assert.deepEqual(rows(req("?us=1"), "s", call, { result: { isError: true } }, NOW), [["2026-12-22", "s", 1, "claude-code", "error"]]);
  assert.deepEqual(rows(req(), "s", { method: "initialize", params: { clientInfo: { name: "Cursor" } } }, { result: {} }, NOW), [["2026-12-22", "s", 0, "cursor", "connect"]]);
  assert.deepEqual(rows(req(), "s", { method: "tools/list" }, { result: {} }, NOW), []);
});
