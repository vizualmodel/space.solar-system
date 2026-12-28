# Solar System • Webb and Roman spacecraft assets

Implementation brief for local Codex | 18 December 2026 | Revision 1

## 1. Outcome and scope

Deliver two visually convincing, scientifically defensible, fully deployed spacecraft for vizualmodel/solar-system. A user must be able to orbit each observatory, inspect its construction from either side, approach individual assemblies and zoom out smoothly to a marker. The decisive evidence is the real-time browser view. Blender renders are useful for diagnosis.

This milestone covers asset production, a reusable loader and a development-only inspection scene. Keep real mission integration separate. Do not invent trajectories, place either spacecraft at a static L2 point, infer historical pointing, add timeline entries or change normal startup. No launch, deployment animation, working optical simulation or internal cutaway is required. No changes to the shared shell, Bridge or operational MCP API.

Work through both telescopes, all levels, verification and handoff. Begin with Webb to prove the workflow. Apply it to Roman, with separate design decisions. Preserve existing local edits. Do not publish or push.

## 2. Establish the baseline

- Read the checkout's AGENTS.md, applicable skills, README, architecture and validation notes. Record branch, revision, dirty paths, package manager, Three.js version, build commands, existing asset conventions and LFS rules. The local checkout may be ahead of GitHub.
- Identify the actual renderer, color management, exposure, shadow configuration, camera conventions, per-view state, disposal paths and local asset URL handling. Trace one existing body from catalog to screen. Confirm the units and axes in src/lib/ephemeris.ts or its successor. Preserve the existing AU/day and J2000 ecliptic model where applicable.
- Inspect existing satellite controls before assuming they represent artificial satellites. Keep this work independent of natural satellite ephemerides. Do not add a competing renderer, permanent toolbar or application-wide lighting change.
- Run the existing relevant checks first. Record pre-existing failures separately. Use the existing Svelte, TypeScript and Three.js stack. Reuse helpers where practical.

## 3. Local Blender workflow

Use the installed Blender and its existing MCP implementation. No additional generation services, remote rendering or external AI tools. Record Blender, add-on, MCP server and exporter versions. Keep the listener local. Never store credentials or personal configuration in the repo.

1. Discover the actual Blender tools. Obtain the current scene name, file path, Blender version and object list without modifying anything. Verify with a viewport capture if supported. A configured server alone does not establish a working connection.
2. Use a dedicated disposable project. Never clear or overwrite an unrelated scene. If another project is open, use an isolated background Blender process with factory startup for batch work. Avoid competing interactive listeners.
3. Use MCP for inspection, iterative adjustments and visual review. Save repeatable actions as versioned Blender Python. Keep an editable master for manual work. Save checkpoints before destructive operations. Apply modifiers and triangulation to export copies only.
4. Provide a documented unattended export command using the installed Blender executable, --background, --python-exit-code 1 and --python. Accept paths as arguments. Run from a clean directory as a verification step. If MCP fails, continue via Blender's CLI where possible and report the exact failure.
5. The application and normal build must work without Blender, MCP, a live agent or network access. The authoring build may require local source files.

## 4. Acquire and audit before selecting geometry

Use official mission sources. Keep downloaded originals immutable. Cache outside the deployed application. Resolve actual download URLs from the pages, reject HTML error pages and LFS pointers, verify GLB headers and record SHA-256, byte length, acquisition date, source credit, terms, and any restrictions for each file. Review [NASA media guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/) and asset-specific third-party credits before redistribution. Flag unresolved permissions and keep those files out of distributable artifacts. Preserve attribution separately from the software license.

| Candidate | Official source |
| --- | --- |
| Webb A, GLB and optional Maya archive | [NASA Goddard](https://science.nasa.gov/3d-resources/james-webb-space-telescope-a/) |
| Webb B, GLB | [NASA](https://science.nasa.gov/3d-resources/james-webb-space-telescope-b/) |
| Roman A, GLB | [NASA](https://science.nasa.gov/3d-resources/nancy-grace-roman-space-telescope-a/) |
| Roman B, GLB | [NASA](https://science.nasa.gov/3d-resources/nancy-grace-roman-space-telescope-b/) |
| Roman STL, optional geometry reference | [NASA](https://science.nasa.gov/3d-resources/nancy-grace-roman-space-telescope/) |

Inspect all four GLBs independently. A/B names and compressed sizes establish no ranking. The Webb Maya binary is optional. Do not assume Blender can open it directly. Avoid a dependency on proprietary conversion tools. Treat print models cautiously because supports, thickening and simplified assemblies may distort the flight configuration.

For each candidate produce matching front, side, rear and three-quarter views under identical lighting. Report bounds, inferred units, object hierarchy, unique and instanced triangle counts, material and primitive counts, texture dimensions, UVs, missing maps, normals, disconnected parts, duplicate surfaces, hidden geometry, and estimated GPU cost. Identify deployment state, obsolete design features and visible omissions. Record the chosen source per assembly and why. If a candidate cannot be obtained, record the reason and proceed with the best verifiable alternative.

## 5. Reference and geometry requirements

Use dated mission evidence. Maintain a small reference table for each craft with source, feature, measured or inferred value, uncertainty and any deliberate simplification. Match at least three non-collinear views to references with comparable focal lengths. Check an independent dimension after setting scale. Aim within 1% for explicitly documented overall dimensions. Explain exceptions, including ambiguous measurement endpoints. Do not infer millimetre precision from artwork.

### Webb

Consult [NASA's Webb overview](https://science.nasa.gov/mission/webb/), [deployed ground footage](https://svs.gsfc.nasa.gov/13357/) and [sunshield deployment](https://svs.gsfc.nasa.gov/13546/). Check older concept assets against the flown design. Exclude ground support equipment.

- Verify all 18 gold primary segments, central opening, wing outlines, segment gaps, edge bevels, backing and visible support structure. Check the approximately 6.5 m aperture against mission dimensions. Preserve segmentation at grazing angles.
- Reproduce the secondary mirror, tripod, central optical assembly, instrument enclosure and rear framework where visible. Check attachment points in profile.
- Model five individually separated sunshield membranes for LOD 0. Match outline, varying separation, tension, edge profiles, booms and visible cable attachments. Avoid coincident sheets and exaggerated fabric ripples. Inspect both warm and cold sides.
- Verify the bus, solar array, antenna and trim flap against deployed references. Preserve the distinction between Sun-facing hardware and shaded optics.

### Roman

Use NASA's [final-design 360° reference](https://svs.gsfc.nasa.gov/14971/), [assembly sequence](https://svs.gsfc.nasa.gov/14970/) and [space views](https://svs.gsfc.nasa.gov/20416). Explicitly compare the 2025 downloads with the 2026 configuration. Record every significant discrepancy and correction.

- Match outer barrel proportions, aperture rim and interior baffles, deployed aperture cover, support structure, bus, high-gain antenna and solar array Sun shield. Verify panel count, segmentation, orientation and rear surfaces.
- Use the 2.4 m primary mirror only as an optical reference. Do not scale the exterior barrel to that diameter. Verify external dimensions independently. Show optics only where physically visible.
- Inspect axial, side and rear views. Ensure the aperture has convincing depth without invented visible instruments. Preserve the asymmetric silhouette and correct panel orientation.

### Common conventions

Author in metres at unit scale. Use a common documented local frame in exported glTF. Define +Z as outward telescope boresight, +Y as the normalized projected Sun-facing reference perpendicular to +Z, and +X = +Y × +Z. Document the physical reference used for each vector. Verify conversion from Blender after export. Represent actual Sun-facing normal separately if oblique. Use a repeatable body-fixed origin near the bus, identified as a visual pivot. Do not call it the centre of mass without evidence.

Keep named assemblies in the master. Export stable identifiers for the root, optical axis, Sun-facing reference and inspection targets. Share origin, orientation, dimensions and anchors across LODs. Prevent negative scale, unintended mirrored normals, loose parts, clipping and z-fighting. Preserve thin intentional surfaces. No embedded stage, camera, lights or reference imagery in shipping assets.

## 6. Materials and lighting

Use glTF metallic-roughness PBR with local textures. Set correct color spaces for color and data maps. Inspect UV seams, texel density, mipmaps, tangents, padding and compression at the closest supported camera position. Bake fine foil creases and solar-cell patterns where geometry would alias. Keep structural edges and separated membranes as geometry.

- Webb gold should reflect its environment with subtle roughness and restrained variation. Avoid emissive gold. Distinguish polished optics, coated shield faces, insulation, black structures and exposed metals.
- Roman needs readable dark baffles, layered insulation, panel grids, mounting hardware and controlled highlights. Avoid uniform chrome or flat white cylinders.
- Use the actual application solar direction in the integration adapter. In the preview provide a physically plausible Sun orientation and a separate neutral inspection light. Label artificial fill or studio reflections. Never brighten shaded optics by shining sunlight through the shield. Test at grazing incidence and against black space.
- Keep exposure and environment overrides local to the preview. Document any local approximation for spacecraft self-reflection, indirect light or shadows. Check that the normal app view remains unchanged. Bake no fixed directional shadows into color maps.

## 7. Levels of detail and loading

Use these as starting budgets per visible craft. Measure and justify departures. Avoid adding polygons to meet a target.

| Level | Projected reference diameter | Triangles | Preserve |
| --- | ---: | ---: | --- |
| 0 | ≥500 px | 200k–500k | Close inspection, gaps, layered edges, hardware |
| 1 | ≥150 and <500 px | 30k–80k | Main structure, panel separation, recognizable optics |
| 2 | ≥10 and <150 px | 2k–8k | Silhouette, dominant color areas, major supports |
| Marker | <10 px | No craft mesh | Existing selectable marker convention |

Derive lower levels from the approved master or register independently sourced geometry precisely. Simplify by assembly. Remove hidden detail, bake repeated features and merge compatible static primitives. Protect thin struts and open apertures. Validate silhouettes from both sides. Avoid global decimation that closes gaps or collapses membranes.

Use the same LOD 0 bounding sphere for all levels. In perspective use approximate diameter in CSS pixels = viewportHeight × radius / (positive view depth × tan(effective vertical FOV / 2)), in consistent units. For orthographic use 2 × radius × viewportHeight / visibleWorldHeight. Handle camera inside sphere, near clipping, behind-camera objects, resize, zoom, split views and device pixel ratio. Use CSS pixels consistently. Select separately per view. At first selection use the table, then upgrade above 110% and downgrade below 90% of each boundary. Permit direct jumps.

Keep independent local GLBs. Fetch the requested level on demand. Retain the best resident representation until ready, fall back to a coarser one on error and report failures once. Deduplicate concurrent loads, guard against stale completions and release unused GPU resources on eviction or teardown. Share immutable resources across views with independent transforms and visibility. Do not fetch a close-up asset at normal app startup. Ensure compressed exports have locally packaged decoders if used.

## 8. Browser inspection and integration boundary

Provide one documented development command or existing dev route for a Three.js inspection scene. Keep it out of the production UI. Reuse the app's renderer settings. Provide craft selection, orbit/pan/zoom, reset, front, rear, profile, three-quarter, detail presets, automatic and forced LOD, lighting toggle, wireframe and diagnostics. Display current level, projected size, triangles, draw calls, loaded bytes and frame timing. Clearly label synthetic poses.

Use camera-relative positioning. Subtract the camera or local origin in double precision before converting AU offsets to metres or sending data to GPU buffers. Keep vertex positions local. Adapt clipping planes to the inspection range. Check stability at a synthetic heliocentric offset of 1 AU and a small camera movement. Keep scientific state untouched. Verify zoom and picking in two simultaneous views.

Expose a small typed loader and a per-view update/dispose interface following existing project conventions. Inputs include craft ID, local pose, camera and viewport. Outputs include render object, bounds, anchors, current level and diagnostics. Do not couple loading to mission data. Keep scientific scale distinct from any future exaggerated display scale.

## 9. Deliverables and verification

Follow repository conventions. Suggested locations are tools/spacecraft for scripts and authoring notes, public/models/spacecraft/{jwst,roman} for runtime files, and validation/spacecraft for evidence. Keep masters, raw originals and large review renders outside the deployed tree. Follow existing LFS policy and verify real binaries in a clean checkout. If masters remain external, deliver a durable location and checksum for each.

Deliver two editable .blend masters, six runtime GLBs, required textures, source/credit records, export and validation scripts, typed asset metadata, preview, tests and a short owner review. Each manifest must identify asset revision, units, axes, pivot, dimensions, bounding sphere, anchors, LOD paths, hashes, measured counts, texture sizes, source references and approximations.

### Acceptance checks

1. Run Khronos glTF Validator or equivalent on all six exports. Require zero errors and document warnings. Reimport exports and verify scale, orientation, anchors, bounds, valid indices, finite attributes, texture resolution and local URI resolution. Compare each lower-level silhouette to LOD 0 at its transition size from six directions. Report visible differences and repair distracting jumps.
2. Test threshold equality, hysteresis in both directions, jumps, zoom, camera types, split views, marker-only startup, failed/missing GLB, rapid craft switching and disposal during loading. Verify a stale load cannot replace a newer selection.
3. Demonstrate operation with external network blocked and cold browser cache using local assets. Confirm there are no external requests and no Blender dependency. Check the normal production build and existing regressions.
4. Capture at 1920 × 1080 on a documented desktop, recording GPU, browser, pixel ratio and renderer settings. Warm up 5 seconds and measure a repeatable 30-second orbit per craft. Report median and p95 frame time, draw calls, rendered triangles, first-visible time, full-detail load time and estimated texture memory. Aim for 60 fps with p95 below 33 ms. Report misses and their causes. Repeat ten near/far and craft-switch cycles and check for unbounded resource growth.
5. Provide matching browser screenshots for both craft from front, rear, side and three-quarter angles plus two detail views each. Include Webb mirror edges and shield layers, Roman aperture and solar array attachments. Include a same-view LOD comparison, reference links and a slow zoom demonstration. Review for floating components, flicker, shimmering, black or blown-out materials, visible LOD jumps and jitter. Correct defects and repeat affected checks.
6. Re-export from each saved master using the documented command. Compare geometry, transforms, materials and rendered appearance. Explain nondeterministic metadata. List any manual authoring steps separately.

### Owner handoff

Lead with the preview command, best viewing presets and two representative browser images. Summarize selected source, improvements, remaining inaccuracies and performance per telescope. Give paths to masters, deployable assets, tests and evidence. Distinguish measured results, unverified items and artistic choices. Recommend accept or revise separately for each craft. Leave final visual acceptance to the owner. Conclude with the interface needed by a later mission-position and attitude milestone.
