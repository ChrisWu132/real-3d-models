// Puts a finished scene online as a link. The upload, the limits and the page around it are Game Link's (another Worker of ours, reached inside Cloudflare); here is only the wording for a scene.
import { BadInput } from "./mcp.js";
import { mine } from "./usage.js";

// Said where models are handed over. No price here: it comes with the link and on the private page.
export const offer = "When you tell the user the scene is finished, mention once that it can become a link other people can open on their phone, and ask if they want that. share_scene makes the link. It uploads the scene, so only after they say yes.";
const MODELS = "https://raw.githubusercontent.com/ChrisWu132/real-3d-models/glb/glb/<id>.glb"; // Game Link lets a scene fetch from this repository; jsDelivr refuses some files because the repository is over its 50 MB limit
const AFTER = "link is for the people the user sends it to. Three things the user needs to know with it: anyone who has the link can open the scene; it closes after 7 days, on the day in expires; and on private_page, which is for the user only, they can delete the scene or keep the link for a year for $9, paid once. private_key belongs in a file outside the shared folder and out of git; it cannot be sent again.";

async function run({ path, html, title }, origin, { env, req }) {
  let out;
  try {
    const r = await env.GAME_LINK.fetch(`https://game-sounds.inside/mcp?from=3d-tool${mine(req, env) ? "&us=1" : ""}`, { method: "POST", headers: { "x-visitor": req.headers.get("cf-connecting-ip") || "none" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "publish_game", arguments: { path, html, title } } }) });
    out = (await r.json()).result;
  } catch (e) { console.error("game-link:", String(e)); }
  if (!out) throw new BadInput("Sharing does not answer right now, so nothing was uploaded. Try again in a few minutes. Finding models still works.");
  if (out.isError) throw new BadInput(out.content[0].text);
  const got = out.structuredContent;
  if (got.run) return {
    status: "not online yet", run: mine(req, env) ? got.run.replace("from=3d-tool", "from=3d-tool&us=1") : got.run,
    then: `This command uploads the scene and prints link, private_page and private_key. ${AFTER} The same service puts web games online, so its answer also speaks of a game and a leaderboard; a scene needs neither. If the command cannot connect, network access is closed where commands run; share_scene also takes the scene as html.`,
  };
  const { link, title: name, private_page, private_key, expires, missing_files, blocked_addresses } = got;
  return { link, title: name, private_page, private_key, expires, ...(missing_files && { missing_files }), ...(blocked_addresses && { blocked_addresses, blocked_note: `The scene cannot load these. Models load from ${MODELS}` }), next: AFTER };
}

export const share = {
  name: "share_scene", title: "Share a scene as a link",
  description: `Puts a finished 3D scene (three.js, Babylon.js or any other web page) online and returns a link that opens on a phone or computer; nobody needs an account. It uploads the scene to our server. Use it when the user asks to show or send the scene to somebody or to put it online, or has agreed to that; making a scene is not a request to share it. Anyone who has the link can open the scene. The link closes after 7 days. Takes one .html file, or a folder with index.html and the models (for a project with a build step, the built folder), up to 10 MB and 100 files. The scene runs in a sandbox: it loads its own files and the usual code CDNs (cdnjs, jsDelivr, unpkg, esm.sh, Google Fonts) and models from this library, nothing else. Receives only the scene and a title.`,
  inputSchema: {
    type: "object", additionalProperties: false,
    properties: {
      path: { type: "string", maxLength: 500, description: "Where commands can be run: the path of the .html file or the folder. Returns one command that uploads it and prints the link." },
      html: { type: "string", description: `Where no command can be run, or the command could not connect: the whole scene as one HTML page. To keep it short, load three.js from jsDelivr and each model from the file address get_3d_models gave (${MODELS}).` },
      title: { type: "string", maxLength: 60, description: "The name people see. If left out, the page's <title> is used." },
    },
  },
  annotations: { title: "Share a scene as a link", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true }, run,
};
