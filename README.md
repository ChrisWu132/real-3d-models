# Real 3D Models

Textured 3D models your coding agent can fetch by itself: furniture, plants, lamps, tools, food, rocks and other everyday props.

Tell the agent what the scene needs. It gets the closest model for each object, with real size, triangle count, a preview and one command that downloads every GLB file. If nothing fits, it says so.

[See three of them](https://anvolworks.com/3d-models)

## Connect

```bash
claude mcp add --transport http real-3d-models https://anvolworks.com/3d-models/mcp
```

Codex:

```bash
codex mcp add real-3d-models --url https://anvolworks.com/3d-models/mcp
```

Any client that speaks MCP over HTTP works. No account, no key.

Then ask: *"My three.js living room is all boxes. Get me a real sofa, armchair and coffee table."*

## In Claude chats and artifacts

Links to other sites are blocked there, so the tool also returns a command that puts the models inside your HTML file.

The 485 files are on the [`glb` branch](https://github.com/ChrisWu132/real-3d-models/tree/glb): one GLB each, usually under 12,000 triangles and 400 KB, made by `build-glb.mjs`. For 2k to 8k textures, follow the `full_quality` link.

## Tools

- `get_3d_models(items, max_triangles)`: everything the scene needs in one call.
- `search_3d_models(query)`: compare candidates for one object.

The server logs which objects were asked for and which were missing, so we know what to add. See [privacy](https://anvolworks.com/3d-models/privacy).

## Run it yourself

```bash
npx wrangler dev
npm test
```

## License

Models: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), free for commercial use, no credit required. Powered by [Poly Haven](https://polyhaven.com), who made them. If you use them a lot, [support Poly Haven](https://polyhaven.com/support-us). Not affiliated with or endorsed by Poly Haven.

Code: MIT.
