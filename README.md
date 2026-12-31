# Real 3D Models

Textured 3D models your coding agent can fetch by itself: furniture, plants, trees, lamps, tools, food, rocks, people, animals, vehicles, buildings, electronics and other everyday props.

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

The 764 files are on the [`glb` branch](https://github.com/ChrisWu132/real-3d-models/tree/glb): one GLB each, usually around 12,000 triangles or fewer and mostly under 600 KB (trees up to 1 MB), made by `build-glb.mjs`; a rug, a Persian rug and a mug come from code in `own.mjs`. The `full_quality` link leads to each model's source; Poly Haven has 2k to 8k textures there.

## Tools

- `get_3d_models(items, max_triangles)`: everything the scene needs in one call.
- `search_3d_models(query)`: compare candidates for one object.
- `share_scene(path or html, title)`: put a finished scene online as a link, when you ask for it. Anyone with the link can open it. It closes after 7 days; $9 once keeps it for a year. The upload goes to [Game Link](https://anvolworks.com/game-link).

The answer also has a page for you: [turn the models in the browser and swap the ones you do not like](https://anvolworks.com/3d-models/see?m=dome_camping_tent,hiking_backpack,german_shepherd_dog,campfire_logs).

The server logs which objects were asked for and which were missing or over the triangle limit, so we know what to add. See [privacy](https://anvolworks.com/3d-models/privacy).

## Run it yourself

```bash
npx wrangler dev
npm test
```

## License

Models: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), free for commercial use, no credit required.

Where they come from:

- Most are made by [Poly Haven](https://polyhaven.com). If you use them a lot, [support Poly Haven](https://polyhaven.com/support-us).
- Models Poly Haven does not have are listed one by one in [sources.json](sources.json) with their source page, author and license: AI-generated models from [Mint's CC0 catalog](https://github.com/mintdotgg/free-3d-models), and two museum scans that Virtual Museums of Małopolska uploaded to Sketchfab as CC0 (fetched through [Objaverse](https://huggingface.co/datasets/allenai/objaverse)).

Not affiliated with or endorsed by any of them.

Code: MIT.
