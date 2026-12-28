# Telescope owner review — 18 December 2026

Open **http://localhost:5173/dev/spacecraft** on the existing development server. If stopped, run `npm.cmd run dev` from this checkout. Start with **Three-quarter**, then **Optics detail** and **Structure detail**. Use **Profile** to inspect shield spacing or barrel attachments. Drag to orbit, right-drag to pan, scroll to zoom, and click a part to identify it. Select Roman in Observatory. Two independent views, orthographic projection, forced LODs, wireframe and Sun-only lighting are available.

![Webb browser view](browser/jwst-three-quarter.png)

![Roman browser view](browser/roman-three-quarter.png)

This is a review candidate, not an accepted flight-accurate model. The pipeline, runtime assets and inspection environment are delivered. **Recommend revise Webb before scientific acceptance**, particularly its inherited enclosure/mast height. **Recommend Roman for owner visual review as an illustrative deployed model**, with the inferred dimensions and older aft hardware below explicitly accepted or revised. Final visual acceptance belongs to the owner.

## What changed

Webb was completed first to establish acquisition, audit, packed master, assembly-based LOD export, reimport, validator and browser review. NASA Goddard A supplies named structure, bus, solar array and antenna hardware. NASA B was independently inspected and rejected as a flattened older concept. Eighteen overlapping source mirror shells were replaced with separate curved gold faces, bevels and backing. Five independent tensioned sunshield membranes replace the old surface representation, with varying separation, edge spreaders and cable attachments. An exploded flap was removed and the trim flap rebuilt. Gold is non-emissive metallic PBR; fine foil and cells use embedded procedural maps.

Roman uses only selected aft bus/truss regions of NASA A. Both downloads depict older WFIRST/AFTA configurations; B's Hubble-like silhouette was unsuitable. The barrel, deep opaque aperture, interior baffles, primary/secondary, asymmetric deployed aperture cover, six segmented SASS panels, mounting rails, hinges and deployed HGA were rebuilt against the 2026 references. Iteration corrected a see-through inner tube, floating thermal straps and unsupported panel stand-offs. Source aft details remain illustrative and require closer final-design comparison before asserting engineering fidelity.

All four candidates have matching front/side/rear/three-quarter audit views under identical neutral lighting, with hierarchy, materials, UVs, bounds and decoded GPU estimates in `C:/dev/spacecraft-authoring/audit`. Original GLBs remain immutable outside the application. Acquisition URLs, credits, SHA-256 and sizes are in [source-audit.json](source-audit.json). NASA media guidance and separate source credits are in [credits.json](../../public/models/spacecraft/credits.json). No external generation, AI rendering or proprietary conversion was used.

## Reference decisions and uncertainties

| Craft / evidence | Feature and result | Uncertainty / simplification |
| --- | --- | --- |
| Webb [sunshield dimensions](https://science.nasa.gov/mission/webb/webbs-sunshield/) | Membrane endpoints 21.197 × 14.162 m; exact authored outline | Full bounds include booms/trim hardware: 21.730 × 14.773 m. These are different endpoints, not a claim of 1% agreement for the complete envelope. |
| Webb [fact sheet](https://science.nasa.gov/mission/webb/fact-sheet/) and telescope overview | 18 segments, central opening, approximately 6.5 m aperture; segmented outline about 6.10 × 6.59 m | Nominal optical aperture is not the rectangular outline. Curvature/edge tolerances are illustrative. |
| Webb [ground footage](https://science.nasa.gov/svs/james-webb-space-telescope-sunshield-deployment-beauty-shots/) (2019), [deployment](https://svs.gsfc.nasa.gov/13546/) | Layering, boom attachments, warm/cold distinction; ground equipment excluded | Supplied SVS 13357 did not resolve to usable footage; substituted documented ground shots 1/5/16. Folded primary wings in these shots cannot establish the complete deployed mirror silhouette. |
| Webb inherited NASA A structure | Rear framework/enclosure and mast retained; full Sun-normal bound 12.005 m | **Unresolved significant flight-envelope discrepancy.** Do not interpret all inherited geometry as verified flown configuration. Needs dimensioned reference reconciliation; uniform scaling would incorrectly alter the independently calibrated aperture and shield. |
| Roman [final 360](https://svs.gsfc.nasa.gov/14971/), [assembly](https://svs.gsfc.nasa.gov/14970/), [space views](https://svs.gsfc.nasa.gov/20416/) (2026) | Axial, side and rear views compared with five local movie frames; six panels, open baffles, asymmetric cover | Public animation supports configuration, not precision CAD. Exterior barrel diameter approximately 3.30 m and contour are inferred, with uncertainty greater than 1%. |
| Roman [FAQ](https://science.nasa.gov/mission/roman-space-telescope/frequently-asked-questions/) | Axial overall envelope 12.700 m, SASS span 4.400 m (4.428 including rim rods), optical primary 2.400 m | Width rim departure 0.64%; length includes aft antenna overhang. Endpoints differ from cover-only dimensions in some NASA descriptions. Primary diameter does not set exterior scale. |
| Roman source A | Old inch-scale aft source converted by 0.0254; bus and truss retained | Small antenna/fittings, blanketing and aft detail may retain obsolete concept features. No assertion that every source component is final flight hardware. |

Reference stills, movies and four-angle master review renders are in `C:/dev/spacecraft-authoring/references` and `review`. Three non-collinear views were compared visually; no camera-calibrated photogrammetric solve or engineering tolerance validation is claimed. Both crafts' foil creases, repeated cells, fasteners, membrane tension and optical surfaces are authored approximations. No optical simulation, trajectory, historical pointing or centre of mass is supplied.

## Measured runtime results

Chrome 159 on Windows, NVIDIA RTX 3070 through ANGLE / Direct3D11, device pixel ratio 1.5. Benchmark canvas 1920 × 1080 physical pixels (1280 × 720 CSS), 5-second warmup and 30-second repeatable orbit, 1,801 frame samples each. Renderer: sRGB, no tone mapping, exposure 1, antialiasing and logarithmic depth; preview-only PCF shadows and local studio reflections/fill.

| Craft | LOD triangles 0 / 1 / 2 | LOD bytes 0 / 1 / 2 | Median / p95 | LOD 0 calls | First visible / full detail |
| --- | --- | --- | --- | --- | --- |
| Webb | 400,111 / 66,725 / 7,064 | 27,207,908 / 6,052,708 / 973,956 | 16.7 / 16.9 ms | 37 | 91.2 / 91.2 ms |
| Roman | 163,409 / 25,170 / 15,147 | 21,588,316 / 3,591,812 / 2,237,468 | 16.7 / 16.9 ms | 26 | 114.7 / 114.7 ms |

Load timings start at craft selection after manifest/environment setup, include local fetch/decode/upload, and exclude whole-page navigation. Webb uses a separate fresh private-cache origin; The original Roman 1.0.0 timing (105.6 ms) was its first GLB request in the private session; the revised 1.0.1 row reports a later local-session timing of 114.7 ms, not a new cold-cache result. The Webb benchmark originally began from an idle marker scene, so its raw 73-second first-visible value includes idle time and is **not** a load latency. Use `cold-startup.json` for the corrected measurement. Timing is local-machine evidence, not a guarantee for other hardware. Estimated RGBA8 mipmapped texture storage is 6.67 MiB per craft, excluding environment/shadow allocations and geometry buffers.

Roman LOD 0/1 are below the starting triangle ranges; no polygons were added to meet a minimum. Its LOD 2 exceeds the initial 8k maximum (15,147 triangles with the repaired cell). A smaller convex bus proxy visibly changed recesses and silhouette, so it was rejected. The delivered far model retains these surfaces; optimize that region further if strict 8k is mandatory. Webb remains within all starting ranges.

Ten close/marker and craft-switch cycles retain one unused completed asset, with bounded alternating pool bytes. See [switch-cycles.json](browser/switch-cycles.json). The split-view test kept an orthographic LOD 0 view at 1,239 CSS px and perspective LOD 1 at 362 px, with independent camera zoom and successful picking of barrel/bus. The 1 AU origin was enabled during that check. No external resource requests appear in the recorded diagnostics. A self-only CSP blocks external fetches; no OS-wide network settings were changed. Runtime has no Blender/MCP dependency or remote decoder.

## Validation and visual evidence

- `npm.cmd run check`: **0 errors, 0 warnings**. `npm.cmd test`: **185 passed** (176 baseline plus nine telescope tests). Production build passes; existing large-chunk and third-party annotation notices remain.
- All six Khronos Validator reports: **0 errors, 0 warnings**. `UNUSED_OBJECT` information entries describe unused UV/accessors. GLB header, embedded/local resources and SHA-256 checks pass.
- Reimports check finite geometry, positive transforms, texture resolutions, metre bounds and common anchors. Six-direction binary silhouettes compare LOD 1 at 500 px and LOD 2 at 150 px. Worst IoU: Webb 0.9914 / 0.9337, Roman 0.99294 / 0.96186. Far-level differences remove small fittings and a few thin edges; primary silhouettes/apertures remain recognizable. See [silhouette-report.json](silhouette-report.json).
- Tests cover equality, both hysteresis directions, direct jumps, near/inside/behind, camera zoom/types, resize, independent views, marker-only no-fetch, request deduplication, failure fallback, rapid craft changes, disposal during loading and stale completion rejection.
- Real browser marker startup: no GLB requests, zero pool entries. Deliberately missing LOD 0: visible LOD 1 fallback, one reported failure. See `browser/marker-startup.json` and `missing-fallback.json`.
- Twelve matching 1920 × 1080 browser views, plus eight same-view LOD captures, are in [browser](browser). Review Webb segment gaps/bevels and shield edge layers; Roman aperture occlusion and rear panel mounts. Studio views deliberately add artificial fill. Sun-only shaded optics become dark against black space; they are not artificially illuminated through shielding.
- Slow zoom recordings: `C:/dev/spacecraft-authoring/browser-video/jwst-slow-zoom-seekable.webm` and `roman-slow-zoom-seekable.webm`. The preview also records a fresh 24-second close-to-marker WebM on demand.
- Saved-master re-export was run from a clean working directory. Five GLBs are byte-identical. Webb LOD 0 differs only in five tangent float components by at most 0.000100017 after MikkTSpace recomputation; JSON, positions, indices, normals, UVs, transforms, materials and images match. See [reexport-comparison.json](reexport-comparison.json).
- An isolated asset-only local Git repository and clone verified real GLB binaries and all six hashes under this project's attributes; no LFS pointers. See [clean-binary-checkout.json](clean-binary-checkout.json). This is not a clean commit/checkout of all pre-existing unrelated work.

## Delivery and integration boundary

Editable packed masters are `C:/dev/spacecraft-authoring/masters/jwst-master.blend` and `roman-master.blend`; exact sizes/checksums are in [masters.json](masters.json). Preserve this external directory. Runtime assets/manifests/embedded maps and credits are under `public/models/spacecraft`. Reproducible modelling/export/audit scripts and unattended commands are in [tools/spacecraft/README.md](../../tools/spacecraft/README.md). There are no undocumented manual geometry edits. Blender 5.2.2 LTS, add-on 1.0.0, MCP server 1.0.2 and glTF exporter 5.2.40 were used. Connection was verified by an initial read-only scene query and viewport capture; MCP then drove dedicated-master review/refinement.

Work is on `codex/telescope-assets`, preserving the initial dirty checkout. No push, publication or deployment occurred. Normal startup source and scientific data have no telescope import. The existing development server supplies the isolated preview; production excludes its entry. Companion state/activation tools were unavailable. Automatic approval review blocked reloading the existing Solar tab to protect live state; no acknowledged live-state restoration or activation is claimed. That live-session startup check remains unverified unless separately authorized.

The next mission milestone should supply `SpacecraftView.update()` with craft ID, caller-owned AU position and attitude quaternion, local AU origin, metre camera and CSS viewport. `SpacecraftPool` shares immutable resources; each view owns transforms and LOD and must call `dispose()`. The adapter must supply the actual solar vector via `localSunDirection()`, integrate picking/markers, and distinguish scientific metres from any display magnification. Neither loader nor asset supplies mission positions or attitudes.
