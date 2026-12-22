// Minimal stateless MCP server over streamable HTTP. No dependencies.
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST, OPTIONS" };
export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };
export class BadInput extends Error {}

export function strings(v, name, max, len = 80) {
  if (!Array.isArray(v) || !v.length || v.length > max || v.some((s) => typeof s !== "string" || !s.trim() || s.length > len))
    throw new BadInput(`${name} must be a list of 1 to ${max} short strings.`);
  return v;
}

// tools: [{ name, title, description, inputSchema, annotations, run(args, origin) }]
export const server = ({ info, instructions, tools }) => ({
  async handle(msg, origin) {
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
      const out = await tool.run(params.arguments || {}, origin);
      return ok({ content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out });
    } catch (e) {
      if (!(e instanceof BadInput)) console.error(e.stack || String(e));
      return ok({ isError: true, content: [{ type: "text", text: e instanceof BadInput ? e.message : "The sound or model source did not answer. Try again in a minute." }] });
    }
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== "/mcp") return env.ASSETS.fetch(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (req.method !== "POST") return new Response("Use POST (MCP streamable HTTP).", { status: 405, headers: { ...CORS, allow: "POST, OPTIONS" } });
    const msg = await req.json().catch(() => null);
    if (!msg || typeof msg !== "object" || Array.isArray(msg)) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Send one JSON-RPC message." } }, { status: 400, headers: CORS });
    const res = await this.handle(msg, /^[a-z0-9.:-]+$/i.test(url.host) ? url.origin : "https://invalid.example");
    return res ? Response.json(res, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
  },
});
