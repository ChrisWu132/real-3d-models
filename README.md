# Real 3D Models

Textured 3D models your coding agent can fetch by itself: furniture, plants, lamps, tools, food, rocks and other everyday props.

Tell the agent what the scene needs. It gets the closest model for each object, with real size, triangle count, a preview and one command that downloads every glTF file with its textures. If nothing fits, it says so.

[See three of them](https://real-3d-models.chriswhp04.workers.dev)

## Connect

```bash
claude mcp add --transport http real-3d-models https://real-3d-models.chriswhp04.workers.dev/mcp
```

Codex:

```bash
codex mcp add real-3d-models --url https://real-3d-models.chriswhp04.workers.dev/mcp
```

Any client that speaks MCP over HTTP works. No account, no key.

Then ask: *"My three.js living room is all boxes. Get me a real sofa, armchair and coffee table."*

## Tools

- `get_3d_models(items, resolution, max_triangles)`: everything the scene needs in one call. Models over 300,000 triangles are skipped unless you raise the limit.
- `search_3d_models(query)`: compare candidates for one object.

The server logs which objects were asked for and which were missing, so we know what to add. See [privacy](https://real-3d-models.chriswhp04.workers.dev/privacy).

## Run it yourself

```bash
npx wrangler dev
npm test
```

## License

Models: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), free for commercial use, no credit required. Powered by [Poly Haven](https://polyhaven.com), who made them and run the API. If you use them a lot, [support Poly Haven](https://polyhaven.com/support-us). Not affiliated with or endorsed by Poly Haven.

Code: MIT.
