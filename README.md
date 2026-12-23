# Small GLB files

485 CC0 models from [Poly Haven](https://polyhaven.com), one `.glb` each: about 12,000 triangles or fewer where the shape allows, 1024 px colour textures, real size in metres. For places that cannot download from Poly Haven, such as Claude chats and artifacts. Full quality files: https://polyhaven.com/models

Take only the ones you need:

```
git clone -q --depth 1 -b glb --filter=blob:none --sparse https://github.com/ChrisWu132/real-3d-models m3d
git -C m3d sparse-checkout set --no-cone /embed.mjs /glb/ArmChair_01.glb
node m3d/embed.mjs scene.html chair=ArmChair_01
```

The page then has `await loadModel(new GLTFLoader(), "chair")`. Made by `build-glb.mjs` on the main branch. Not affiliated with Poly Haven.
