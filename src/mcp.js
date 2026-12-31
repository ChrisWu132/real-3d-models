// Minimal stateless MCP server over streamable HTTP. No dependencies.
import { count, known, step } from "./usage.js";
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST, OPTIONS" };
export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };
const BASE = "/3d-models";
const HOME = "https://anvolworks.com";
const PAGES = /^\/(sounds-list|privacy|see|guides\/[\w-]+)?(\.html)?$/;
// The site lives at anvolworks.com/3d-models. Pages on the old workers.dev address move there; everything programs use
// (/mcp, sounds, JSON) keeps answering on both.
function place(req) {
  const url = new URL(req.url);
  if (url.hostname === "www.anvolworks.com" || (url.hostname.endsWith(".workers.dev") && PAGES.test(url.pathname)))
    return { move: HOME + (url.pathname.startsWith(BASE) ? "" : BASE) + url.pathname.replace(/\.html$/, "") + url.search };
  if (BASE && url.pathname === BASE) return { move: `${url.origin}${BASE}/${url.search}` };
  const inside = BASE && url.pathname.startsWith(BASE + "/");
  if (inside) url.pathname = url.pathname.slice(BASE.length);
  return { url, origin: (/^[a-z0-9.:-]+$/i.test(url.host) ? url.origin : "https://invalid.example") + (inside ? BASE : "") };
}
export class BadInput extends Error {}

export function strings(v, name, max, len = 80) {
  if (!Array.isArray(v) || !v.length || v.length > max || v.some((s) => typeof s !== "string" || !s.trim() || s.length > len))
    throw new BadInput(`${name} must be a list of 1 to ${max} short strings.`);
  return v;
}

// tools: [{ name, title, description, inputSchema, annotations, run(args, origin, { env, req }) }]
// pages: { "/x.json": (url) => data } for our own pages.
export const server = ({ info, instructions, tools, pages = {} }) => ({
  async handle(msg, origin, ctx) {
    const { id, method, params = {} } = msg;
    if (id === undefined) return null;
    const ok = (result) => ({ jsonrpc: "2.0", id, result });
    if (method === "initialize") return ok({ protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: info, instructions });
    if (method === "ping") return ok({});
    if (method === "tools/list") return ok({ tools: tools.map(({ run, ...t }) => t) });
    if (method !== "tools/call") return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
    const tool = tools.find((t) => t.name === params.name);
    if (!tool) return { jsonrpc: "2.0", id, error: { code: -32602, message: `Unknown tool: ${params.name}` } };
    try {
      const out = await tool.run(params.arguments || {}, origin, ctx);
      return ok({ content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out });
    } catch (e) {
      if (!(e instanceof BadInput)) console.error(e.stack || String(e));
      return ok({ isError: true, content: [{ type: "text", text: e instanceof BadInput ? e.message : "The sound or model source did not answer. Try again in a minute." }] });
    }
  },
  async fetch(req, env, ctx) {
    const { url, origin, move } = place(req);
    if (move) return Response.redirect(move, 301);
    if (url.pathname === "/step" && req.method === "POST") { step(env, ctx, req, info.name, url.searchParams.get("w")); return new Response(null, { status: 204 }); }
    if (Object.hasOwn(pages, url.pathname)) { step(env, ctx, req, info.name, "open"); return Response.json(pages[url.pathname](url)); }
    if (url.pathname !== "/mcp") return known(await env.ASSETS.fetch(new Request(url, req)), req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (req.method !== "POST") return new Response("Use POST (MCP streamable HTTP).", { status: 405, headers: { ...CORS, allow: "POST, OPTIONS" } });
    const msg = await req.json().catch(() => null);
    if (!msg || typeof msg !== "object" || Array.isArray(msg)) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Send one JSON-RPC message." } }, { status: 400, headers: CORS });
    const res = await this.handle(msg, origin, { env, req });
    count(env, ctx, req, info.name, msg, res);
    return res ? Response.json(res, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
  },
});
