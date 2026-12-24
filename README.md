# Small GLB files

556 CC0 models, one `.glb` each: about 12,000 triangles or fewer where the shape allows, textures up to 1024 px, real size in metres. Most are from [Poly Haven](https://polyhaven.com); the source, author and license of every other one are in [sources.json](https://github.com/ChrisWu132/real-3d-models/blob/main/sources.json) on the main branch. For places that cannot download from those sites, such as Claude chats and artifacts.

Take only the ones you need:

```
git clone -q --depth 1 -b glb --filter=blob:none --sparse https://github.com/ChrisWu132/real-3d-models m3d
git -C m3d sparse-checkout set --no-cone /embed.mjs /glb/ArmChair_01.glb
node m3d/embed.mjs scene.html chair=ArmChair_01
```

The page then has `await loadModel(new GLTFLoader(), "chair")`. Made by `build-glb.mjs` on the main branch. Not affiliated with any of the sources.
