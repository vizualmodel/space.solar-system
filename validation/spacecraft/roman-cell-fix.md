# Roman rear structure correction — revision 1.0.1

Open **http://localhost:5173/dev/spacecraft?craft=roman&view=structure** to inspect the repaired junction. Orbit around it, then use **Optics detail** to verify the front face. **Profile** shows the cell joining the barrel and supporting the exposed truss. Webb's GLBs and master are unchanged.

![Corrected rear cell in the browser](browser/roman-structure-detail.png)

The owner's observation was correct. Revision 1.0.0 had a single front-facing primary annulus and omitted the aft cell that should receive the retained truss terminals. Rear viewing therefore culled the optical face and exposed an empty junction. Simply turning off backface culling would show silver on the back of the mirror without repairing the missing structure.

The repair adds a closed, non-reflective mirror substrate behind the optical face, a retaining collar, a closed exterior aft enclosure, and mounting lands at the measured major truss terminals. The barrel transition was refined after an initial Blender render showed an intersecting seam. The main retained terminals near source x=0.60–0.64 m enter the cell, whose rear plane is x=0.70 m. The outer cell is an illustrative reconstruction informed by [NASA's final-design 360 reference](https://science.nasa.gov/svs/2026-roman-space-telescope-360-animation/), not dimensioned flight CAD; fine internal instruments are not represented. From behind, the expected view is an opaque supporting housing, not a second reflective optical surface.

`tools/spacecraft/roman_primary_cell.py` contains all new geometry. `produce.py` invokes it both for reproducible rebuilding and normal saved-master export. The editable master is `C:/dev/spacecraft-authoring/masters/roman-master.blend`, with an explicit pre-repair checkpoint at `roman-before-cell.blend`. Updated checksums are in [masters.json](masters.json).

| LOD | Triangles | Bytes | Meshes |
| --- | ---: | ---: | ---: |
| 0 | 163,409 | 21,588,316 | 26 |
| 1 | 25,170 | 3,591,812 | 26 |
| 2 | 15,147 | 2,237,468 | 24 |

All three levels retain the opaque cell. A regression test reads their actual binary vertex/index buffers and casts front-sided rays from behind, from the side and toward the front mirror. It fails if the rear disappears, the cell wall opens, or the repair covers the front optic. Nine spacecraft tests and all **185 project tests pass**; Svelte/TypeScript reports **zero errors/warnings**. Production build passes with the existing chunk/third-party notices. All six GLBs still have **zero Khronos errors/warnings**.

Saved-master exports from a clean working directory are byte-identical for all three revised Roman GLBs. Reimports pass bounds/anchors/texture checks. Six-direction worst silhouette IoU against LOD 0 is **0.99294 at the 500 px transition** and **0.96186 at 150 px**. The clean asset-only Git clone has been refreshed for this revision. Existing LOD 2 budget exception still applies.

Blender MCP was used for initial diagnosis, endpoint measurements, the first repair and refinement review. Five final master render angles, including an aft close-up, are at `C:/dev/spacecraft-authoring/review/roman-cell-final-*.png`. The browser was then inspected at the same junction and the six 1920 × 1080 captures plus four LOD comparisons were replaced in `validation/spacecraft/browser`. `roman-v1.0.0-profile.png` and `roman-v1.0.0-structure-detail.png` preserve the prior views for comparison.

The repeated 5-second warmup / 30-second browser orbit has 1,801 samples at 1920 × 1080: **16.7 ms median, 16.9 ms p95**, 26 maximum draw calls and 163,409 rendered triangles on the same RTX 3070 / Chrome / DPR 1.5 desktop. First visible/full detail was 114.7 ms in this local session; this is not a new cold-cache measurement. [Raw measurement](browser/roman-cell-benchmark.json).

The revised 23.916-second zoom demonstration is `C:/dev/spacecraft-authoring/browser-video/roman-slow-zoom-seekable.webm`. Earlier revision 1.0.0 Roman timing, switch-cycle and video records remain historical evidence, not measurements of this revision. No mission/scientific-state adapter, normal startup, shared shell or Bridge behavior was changed.
