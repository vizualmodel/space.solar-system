# Observatories catalog — Hubble and ISS

Open [Hubble](http://localhost:5173/dev/spacecraft?craft=hubble) or [International Space Station](http://localhost:5173/dev/spacecraft?craft=iss). The Observatory selector now contains Webb, Roman, Hubble and ISS. Hubble's Aperture detail and ISS's Modules detail are adapted to their different scales. Orbit/pan/zoom, reset, front/rear/profile, wireframe, lighting, two cameras, picking, image capture and diagnostics remain available.

Webb and Roman have inspection assets, without mission trajectories or pointing in the main simulation. Hubble and ISS already have separate Earth-orbit support in the production model; the catalog addition reuses their existing visual models without changing those orbit/state paths. The subsequent [main-menu integration](observatories-menu.md) makes all four available under Display → Observatories.

![Hubble inspector](browser/hubble-three-quarter.png)

![ISS inspector](browser/iss-three-quarter.png)

| Entry | Existing local asset | Prepared triangles / calls | Prepared dimensions (m) |
| --- | --- | --- | --- |
| Hubble | `/models/hubble.glb`, 1,694,988 bytes | 7,672 / 5 | 11.511 × 12.592 × 13.200 |
| ISS | `/models/iss.glb`, 476,992 bytes | 172,200 / 18 | 109.000 × 14.643 × 71.655 |

The original GLB files are unchanged. `src/dev/existing-observatories.ts` reuses `normalizeSatelliteModel`, including the existing seven-object ISS authoring-debris removal, material profiles and metre calibration. Hubble gets a preview-only +90° X rotation to put its long barrel along Z. The models retain their existing configuration and geometry limits; Hubble's supplied aperture geometry is simplified and no new internal optics are modelled. ISS has no telescope boresight, and solar-array articulation is not simulated. These are synthetic inspection poses, not historical attitudes or reconstructions of a specific servicing/assembly date.

Each new manifest's three distance slots point to the same existing file. The loader therefore uses one full-detail representation and the normal 10-pixel marker threshold/hysteresis. It does not pretend to have three newly authored LODs. Reduced-LOD controls and comparison captures are disabled for these entries. Concurrent views share one asset, with independent camera transforms and visibility. Source credits are appended to `public/models/spacecraft/credits.json`; existing attribution is also documented in `docs/satellite-models.md`.

Browser inspection found two local-decoding constraints. Draco now uses the already bundled JavaScript decoder in the preview, retaining its restriction on dynamic Wasm compilation. ImageBitmapLoader fetches local object URLs for embedded image bytes, so `connect-src blob:` was added to the preview CSP. Without it, image decoding silently returned missing maps, making Hubble white and omitting Webb/Roman texture detail. The CSP continues to block external origins. All four entries were reviewed again and their six 1920 × 1080 browser captures refreshed after this correction. No GLB geometry or material definitions were changed for this fix.

The current downloaded diagnostics show **zero asset failures and no external-origin resource requests**. Hubble has five embedded maps (approximately 12 MiB RGBA8 with mips); Webb and Roman each show approximately 6.67 MiB of decoded model textures. ISS's existing material profiles are untextured. Environment and shadow allocations are excluded from those estimates. Runtime disposal now also closes unique decoded ImageBitmaps when their asset is evicted.

Checks: **189 project tests pass**, including single-asset deduplication/marker behavior, actual metadata-to-geometry/hash registration for both models, named picking batches, shared bitmap disposal, and the previous Webb/Roman regressions. Svelte/TypeScript and the production build are checked separately. Browser evidence includes ISS module detail, two independent ISS views sharing one asset and successful picking of `ISS / ISS insulation`, plus repeated switching through all four entries.

Current rolling browser p95 was approximately 16.8–16.9 ms on the existing RTX 3070 / Chrome / DPR 1.5 desktop; these are interaction diagnostics, not new 30-second orbit measurements. Earlier recorded Webb/Roman orbit benchmarks predate the embedded-texture CSP correction and should not be treated as final textured-render benchmarks. The original source/master/export validation is unaffected. Raw current diagnostics are `browser/{jwst,roman,hubble,iss}-catalog-diagnostics.json`; switching evidence is `browser/catalog-switch-cycles.json`.

At this catalog-validation checkpoint the inspector was served only by the development Vite plugin. The later user-requested [main-menu integration](observatories-menu.md) adds an on-demand production viewer under Display → Observatories, using the same rendering code. The scientific-state paths, shared shell/Bridge and mission positions remain unchanged.
