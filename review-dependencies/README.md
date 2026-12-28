# Qualified local packages

Current delivery pins VizualLab shell **0.6.1** and Bridge client
**0.1.1-review.3**. `artifacts.json` records their exact filenames, versions and
SHA-256 digests; the lockfile records npm integrity. Older archives and the
notes below are retained as historical qualification evidence, not active pins.

The owner approved retained local packages for this initial shell migration.
`npm ci --offline --ignore-scripts` installs these exact locked archives; no sibling
repository or copied shared runtime source is used. Do not replace an archive
under the same identity. Review a new version and update its lock and hash record.

Shell 0.3.0 comes from `C:/dev/vizuallab-shell`, branch `feature/solar-consumer`.
Packed-consumer qualification: `build/acceptance-1795688915489/report.json` in that
repository (31 passing production/development checks). Bridge client
0.1.1-review.2 is the reviewed artifact already used by Gravitational Dynamics;
Solar keeps its existing descriptor, adapter and native approval configuration.
The canonical SHA-256 values are in `artifacts.json`.

The owner's access-selector follow-up uses shell 0.3.1, qualified by
`build/acceptance-1795691184556/report.json` (31 passing checks). The prior 0.3.0
archive is retained as the migration checkpoint. Access selection now belongs
solely to Bridge's popup; Solar permits Bridge to offer either supported grant.

Vite verifies archive/lock integrity and installed source bytes and embeds their
provenance in `build-info.json`. Nothing here bundles the Bridge host or runtime.
