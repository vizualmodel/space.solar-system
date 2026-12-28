# Telescope asset production

Open **Model UI → Display → Observatories**, immediately below Satellites. Each of Webb, Roman, Hubble and ISS has camera, information and model icons. The cube opens the normal in-app inspection viewer; Back to model or Esc closes it without replacing the solar-system session. The inspector renderer is lazy-loaded. Public controls include viewpoints, lighting, two independent views, projection, orbit/zoom and saving the current view. Development measurements and synthetic-origin controls are hidden here. Camera icons instead visit the spacecraft in the main solar scene, using existing Hubble/ISS orbits and illustrative Webb/Roman L2 paths. Geometry loads only on approach. See [scene validation](../../validation/spacecraft/observatories-scene.md).

The full development review document remains at **http://localhost:5173/dev/spacecraft** on the existing Vite server. Do not start a second server over an existing model session. `preview-plugin.ts` supplies that separate document, which imports no Solar store, mission data or application component. It is not a production route. Both entry points now reuse `src/lib/spacecraft/inspector.ts`; production loads it only after an Inspect action. The old `src/dev/` entry modules re-export the shared implementation for existing authoring scripts.

Choose Webb or Roman, then use Three-quarter, Front, Rear, Profile, Optics detail and Structure detail. Orbit with left drag, pan with right drag, scroll to zoom, click a component to identify its assembly. Viewpoint and projection controls apply to the active camera; craft, LOD and lighting controls apply to both. The two-view switch gives independent cameras and automatic LOD selection. Orthographic zoom, forced/automatic LOD, wireframe, Sun-only lighting and a synthetic 1 AU origin are available. The capture button downloads six 1920 × 1080 WebGL images. Benchmark warms up for 5 seconds and measures 30 seconds at a 1920 × 1080 render resolution; Download diagnostics retains the measurements. The slow-zoom button records a 24-second WebM from optics to marker. Ten-cycle testing records resource counts in the diagnostics download. `node tools/spacecraft/review-videos.mjs C:/dev/spacecraft-authoring/browser-video` remuxes downloaded recordings locally with the existing Mediabunny dependency, adding seekable metadata without transcoding.

**Hubble and the International Space Station** are also available in Observatory, or directly at `/dev/spacecraft?craft=hubble` and `?craft=iss`. They reuse the existing `/models/hubble.glb` and `/models/iss.glb`, with the same metre normalization and ISS cleanup as the production renderer. The GLBs are unchanged. Each uses one existing detailed asset until it becomes a marker; reduced LOD controls/comparisons are disabled. Hubble has an Aperture detail preset and ISS has Modules detail. Picking identifies existing material batches. These older visual models retain their source configuration and simplifications; this addition is not a new Hubble/ISS asset-development milestone.

`node --import tsx tools/spacecraft/existing-metadata.ts` regenerates their small inspection manifests from the bundled models using the same adapter. Local Draco decoding uses the bundled JS decoder. The preview CSP permits local `blob:` fetches because Three's ImageBitmapLoader uses them for embedded textures; external origins remain blocked. See [catalog validation](../../validation/spacecraft/observatories-catalog.md).

Useful reproducible development URLs:

- `/dev/spacecraft?craft=roman` selects Roman.
- `/dev/spacecraft?level=marker` starts with **no craft GLB requests**.
- `/dev/spacecraft?missing=0` deliberately substitutes a missing close-up file to exercise the real browser fallback to LOD 1.

The preview document enforces a Content Security Policy restricted to its own origin (plus the local Vite WebSocket). External network, Blender and MCP endpoints are unavailable to its runtime. Environment reflections are generated locally with Three's RoomEnvironment. All shipping textures are embedded; no decoder, CDN or remote asset is needed.

## Authoring inputs and durable masters

Originals are immutable under `C:/dev/spacecraft-authoring/originals`. Acquisition URLs, original SHA-256, byte sizes, dates and candidate statistics are in `validation/spacecraft/source-audit.json`. Full hierarchy/material/UV/bounds audits, four matching neutral-lit source views per candidate and audit .blend files are at `C:/dev/spacecraft-authoring/audit`. Reference movies and locally extracted stills are in `C:/dev/spacecraft-authoring/references`. They are not deployed.

Editable packed masters:

- `C:/dev/spacecraft-authoring/masters/jwst-master.blend`
- `C:/dev/spacecraft-authoring/masters/roman-master.blend`

Exact master checksums are recorded in `validation/spacecraft/masters.json`. Preserve this authoring directory alongside the checkout. The masters contain named parts, independently editable optics/membranes, material graphs and packed maps. Neither contains the diagnostic stage. Scripts derive export copies, simplify named assemblies and triangulate only those copies. There are no undocumented manual geometry edits. Export scripts accept absolute input/output paths and can run from a clean working directory. Rebuilding masters from the cached originals is also supported.

Verified authoring environment: Blender **5.2.2 LTS**, hash `d13f752e3b9c`; bundled glTF exporter in that Blender distribution; Blender Lab MCP server **1.0.2**, add-on **1.0.0**. Runtime glTF `asset.generator` records the exact exporter version. The interactive listener is the pre-existing `127.0.0.1:9876`, with no additional listeners. The initial MCP scene query returned `Scene`, unsaved path, Cube/Light/Camera; an MCP viewport capture verified this. Batch operations use factory-startup background processes. Interactive review uses the same installed MCP through the SDK; no generation service or remote renderer is used.

## Reproduction on Windows

Use the installed executable and explicit absolute paths. Example from a clean directory, exporting the editable Webb master:

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' `
  --background --factory-startup --python-exit-code 1 `
  --python C:/dev/blu/space/solar-system/tools/spacecraft/produce.py -- `
  --craft jwst --cache C:/dev/spacecraft-authoring/originals `
  --work C:/dev/spacecraft-authoring/masters `
  --master C:/dev/spacecraft-authoring/masters/jwst-master.blend `
  --output C:/dev/spacecraft-authoring/reexport/jwst
if ($LASTEXITCODE -ne 0) { throw 'Export failed' }
```

Repeat with `roman` and its master. Omit `--master` to rebuild from cached NASA A and the versioned modelling script. `--refresh-textures` explicitly updates packed procedural maps before saving an existing master. No proprietary conversion is used. `.blend1` checkpoints are kept in the external authoring folder.

From the project directory:

```powershell
node tools/spacecraft/acquire.mjs C:/dev/spacecraft-authoring/originals
node tools/spacecraft/validate.mjs
node --import tsx --test tests/spacecraft.test.ts
```

The acquisition command requires network only when obtaining the authoring originals. Validation uses Khronos `gltf-validator` installed in the external `C:/dev/spacecraft-authoring/validation-deps` directory. Set `GLTF_VALIDATOR_MODULE` to a different installed module path when necessary. It is an authoring-only dependency, absent from the model's package/lockfile and runtime. All six reports must have zero errors. `UNUSED_OBJECT` information entries describe unused UVs/tangent accessors; they are not validator warnings.

Reimport/scale/anchor/silhouette check:

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' `
  --background --factory-startup --python-exit-code 1 `
  --python C:/dev/blu/space/solar-system/tools/spacecraft/reimport_verify.py -- `
  C:/dev/blu/space/solar-system/public/models/spacecraft `
  C:/dev/spacecraft-authoring/silhouettes
```

`roman_primary_cell.py` builds the closed mirror substrate and aft structural cell used by `produce.py`; Roman revision 1.0.1 also updates Structure detail to inspect the aft attachments. `audit.py CACHE OUT` audits/renders the four official source candidates. `render_review.py MASTER OUTPUT_PREFIX` renders four master angles on a disposable neutral stage. `reference_frames.py MOVIE OUT` extracts NASA reference movie frames locally with Blender's sequencer. To invoke installed interactive MCP tools, use `node tools/spacecraft/blender-mcp.mjs TOOL JSON_ARGUMENT_FILE`; set `BLENDER_MCP_PYTHON` if the installation differs. JSON files and logs stay outside the deployed tree. The tool supports viewport image capture and versioned Python execution without changing personal MCP configuration.

## Frame, scale and integration

All glTF vertex positions are local **metres**, unit root scale, right-handed: +Z is outward telescope boresight, +Y the projected Sun-facing reference, +X = +Y × +Z. Blender's corresponding frame is +X right, -Y boresight, +Z Sun-facing; the exporter's Y-up conversion is verified by reimported anchors. Webb's reference is the warm membrane/bus normal; Roman's is the deployed SASS photovoltaic normal. In this synthetic deployed pose both actual Sun-facing normals are +Y. A later oblique Sun normal must be supplied separately from this frame convention.

The pivot is a repeatable visual point in the bus, **not an asserted centre of mass**. In the original NASA Blender frames, Webb uses (0,0,0.8) m; Roman uses (2.6,0,0) m after interpreting its old source units as inches. Each LOD has the same root frame and anchors. All selections use the one LOD 0 bounding sphere, never a decimated bound. Manifests include revision, dimensions, sphere, anchor positions, hashes, byte lengths, texture dimensions, measured triangles, paths and approximations.

`src/lib/spacecraft/loader.ts` exposes `SpacecraftPool` and `SpacecraftView`. A view accepts craft ID, caller-owned AU position/quaternion, local AU origin, a metre camera and CSS viewport. `relativeMetres()` subtracts AU positions in JS double precision before conversion to GPU metres. Outputs are the render group, bounds, anchors, current level and diagnostics. `localSunDirection()` derives the actual caller-supplied scene Sun vector in the craft frame. There is no mission-position or attitude inference.

The pool deduplicates concurrent fetch/decode operations and shares immutable geometry/materials. Each view clones nodes, owns transforms/visibility and has independent hysteresis. First selection uses 500/150/10 CSS px; upgrades require >110%, downgrades <90%, with direct jumps. Effective perspective FOV, orthographic zoom, resize, camera-inside/near and behind-camera cases are handled. The current representation remains until a new one is ready. Missing close-up assets fall back coarser; failures report once per view/URL. Generation tokens reject stale completions. Reference-counted eviction retains at most one unused completed asset; teardown releases GPU buffers, materials and textures once.

Scientific scale remains distinct from any future display magnification. This milestone adds no ephemeris, date, launch, attitude telemetry, L2 placement, timeline item or satellite control. The future mission adapter needs only the typed pose/origin/camera/viewport inputs, an actual solar vector and picking integration.

## Materials and lighting limits

Materials use glTF metallic-roughness PBR. Gold is metallic and non-emissive. Foil uses a seeded, seamless 512² normal tile; solar cells use a 1024² color tile. Color textures are sRGB; normals are non-color. Normal/tangent frames are exported and invalid zero-length frames from degenerate inherited UVs are repaired to valid normal-orthogonal tangents. No fixed directional shadows are baked. Small creases/cells are textures; membrane spacing, structural edges and aperture depth are geometry.

The preview uses Solar's antialiasing, logarithmic depth, sRGB output, no tone mapping and exposure 1, with pixel ratio capped at 2. Local PCF shadows, neutral RoomEnvironment reflections and clearly labelled artificial fill are preview-only approximations for indirect light and self-reflection. Sun light comes from +Y, never through Webb's shield. Sun-only mode removes studio fill/environment against black. These settings do not alter the normal model renderer.

See [owner review](../../validation/spacecraft/REVIEW.md) for measured results, reference uncertainties and remaining inaccuracies. NASA credit and media guidance are retained separately in `public/models/spacecraft/credits.json`; no endorsement is implied. Existing Git LFS policy applies only to the star EXR; these GLBs are ordinary binary files, verified by header, size and SHA-256 checks.
