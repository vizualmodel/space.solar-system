# Shared recording integration

Shell 0.6.1 (identical retained archive with GD) shows transport controls only for
movies. Ready/paused uses play; running uses colored pause; Stop and Cancel remain.
Snapshots do not flash the movie panel. Scheduled snapshots can cancel from the
camera action in Capture. Check/build and 211 tests pass; managed service remains
unavailable, so no activation occurred. Evidence:
`C:/dev/vizuallab-shell/validation/movie-dashboard-20261220/ACCEPTANCE.md`.

## Compact capture and Saved · 20 December 2026

Solar pins shell 0.6.0, identically with GD. Capture is a compact icon row followed
by Target and Saved selectors. Saved opens named captures directly with per-item
bins; existing browser media/previews remain available. Capture details allow naming.
Movie prepares an icon/tooltip dashboard; Record starts capture and any chooser or
schedule. Camera following remains intact. Explicit MCP start is still immediate.
Solar check/build, all 211 tests and actual capture/camera regressions pass. Managed
service connection was refused, so no live activation. Shared closure:
`C:/dev/vizuallab-shell/validation/compact-capture-20261220/ACCEPTANCE.md`.

## Live movie camera movement · 19 December 2026

Live capture follows the selected mounted viewport's effective camera each frame,
including held drags, orbit/pan, zoom, telescope FOV and pose changes during pause.
Viewport-owned renderer registrations are released on unmount and are pinned by
capture; switching the active view or moving another view never retargets a movie.
Replacement/removal fails explicitly and releases the offscreen export renderer.
Camera copying preserves the requested export aspect and uses the selected view's
focus/follow/observer coordinate context. Other display settings and initial source
identity stay pinned; metadata declares the camera policy. Capturing reads camera
state directly and never saves transient poses into SimulationState. Snapshots
retain their fixed acquisition view.

Type checks/build, 211 tests and actual decoded movie gesture/split-view/cleanup
checks pass. Orbit/alignment/surface lens copying and registration replacement are
covered by `tests/recording-camera.test.ts`; browser movies exercise normal orbit
views. Existing capture/preview/state regressions pass. Managed service remained
offline; no live activation. Shared evidence:
`C:/dev/vizuallab-shell/validation/live-camera-20261219/ACCEPTANCE.md`.

## Separate capture and MCP · 19 December 2026

Solar and GD pin the identical shell 0.5.0 archive. Record opens a compact target
selector, Snapshot/Movie actions and separate settings. Movies have nonmodal
pause/resume/Stop controls; completion opens details/save. Capture pause does not
pause Solar playback. Shared capture tools are composed into the existing Bridge
client and advertised by Solar's existing MCP service. Connection.svelte binds its
browser dispatcher to the same application-owned capture session; scenario client
exports and the authoritative simulation store remain intact.

`get_capture_state`, `capture_snapshot`, `record_movie`, `get_capture_result` and
`save_capture` expose asynchronous capture IDs, lifecycle control, bounded chunks
and browser-local saving. Screen sharing still requires a user gesture/chooser.
Type checks, all 207 tests (including actual MCP stdio discovery), production and
isolated model-development builds pass. Actual Solar PNG/live MP4 and preview
checks preserve exported scene state. Managed service was offline, so no live
activation occurred. Shared closure/evidence:
`C:/dev/vizuallab-shell/validation/capture-workflow-20261219/ACCEPTANCE.md`.

## Result actions and ZIP downloads · 1 December 2026

Solar and GD pin the identical retained shell 0.4.2 archive. Shared result actions
place preview/poster selection above a Download group (Movie/Snapshot, Poster,
Metadata, All ZIP). Save to local attachments retains additional takes; Record →
Local attachments opens that browser-local collection. Solar emits fflate's MIT
license alongside existing notices. The real live movie's individual files and
All ZIP download were checked in its isolated static production build, with
complete scene state preserved. No managed build activation or scientific change.
Current shared evidence/review:
`C:/dev/vizuallab-shell/validation/recording-actions-20261201/`.

## Playable previews follow-up · 1 December 2026

Solar and GD now pin the identical retained shell 0.4.1 archive. Session previews
display saved MP4 with native controls and the selected poster, without autoplay.
The actual Solar live movie was saved as the preview and played to completion via
native keyboard controls; complete exported scene state matched before/after.
Type checking, all 169 regressions and the static production build pass. The
managed candidate/activation tools are unavailable in this session; no live
activation was performed. Shared evidence/review:
`C:/dev/vizuallab-shell/validation/playable-previews-20261201/`.

## Initial recording integration

1 December 2026, `feature/shared-recording`. Solar uses the same retained VizualLab
shell 0.4.0 as Gravitational Dynamics. Normal mounted views advertise PNG and live
silent MP4; mission capture and retained-result replay are explicitly unavailable.
Each capture owns a separate SolarRenderer with a cloned camera/configuration and
the existing ephemeris/satellite presentation functions. It waits for texture
readiness with bounded cancellation and reports asset warnings/simplified satellite
detail. Renderer capture adds labels, UTC time, frame and scale annotations.

Forward playback scheduling has a recording-only run UUID. Natural TO completion,
manual pause and interruption remain distinct. The synchronous clock-update marker
lets the adapter identify manual seeks of any size without changing time values
or the version-1 state schema. Capture never starts/stops playback or changes model
settings. Live recording rejects source discontinuities.

Personal scene previews appear in Session. Their SHA-256 identity covers
version/start/end/speed/views/layout/active with canonical key ordering; it excludes
transient time/playing and the mutable name. Rename/autosaved clock ticks preserve
the identity, while changed scene configuration creates another preview identity.
All media stays in bounded, origin-specific IndexedDB storage with portable exports.

The managed development service was unavailable during this task, so no activation
was attempted. Qualification uses local type/tests/production build plus a disposable
browser running the production output, not another application service. All existing
169 tests pass. Shared/consumer reports and independent review are retained in
`C:/dev/artifacts/vizuallab-shell-recording-20261201/` and the shell's
`validation/recording-20261201/ACCEPTANCE.md`. Native chooser/OS permission UI and
other browser/encoder combinations are not claimed. Existing working-tree changes
were preserved. No production deployment or registry publication was performed.
