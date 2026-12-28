# VizualLab shell migration — 26 November 2026

Owner approved the source-review proposal. Work is isolated on
`feature/vizuallab-shell`, source parent `ff88760991aa75fadc7393bdf55874fae4778eaf`.
Use retained versioned local shell/SDK packages for initial review, as explicitly
approved; no publishing, pushing or deployment. This supersedes the normal registry
delivery step for this bounded migration, not the validation/activation requirements.

The acknowledged pre-work session is workspace
`9c271e4f-21ab-4a15-97c4-4888eecb597e`, served build
`1794062204356-94361b858e33` (older accepted phase1 source). It reports one paused
view at 2026-10-29T17:25:00.159Z. Full state is retained externally. Activation must
capture the then-current state, not overwrite later user changes with this baseline.

## Boundary

Replace root frame, top toolbar/workspace bar, positioned settings/charts/Agent
panels and full-width footer with the shared header, tabbed Model UI, persistent
Agent pane and canvas-width bottom slot. Tabs: Display, Camera, Charts, Session.
Reuse existing control handlers and model timelines; preserve rich About sources.
Normal Display/Camera/Charts are unavailable in missions as before. Keep per-view
toolbars, recursive views, Apollo chapters/dashboard and renderer lifetimes.

187 existing files are protected by SHA-256 at
`C:/dev/artifacts/solar-shell-migration-20261126/protected-baseline.json`: all src/lib,
src/data, public assets, model-service, model-integration and visualization components
except Settings/Charts/AgentAccess presentation. Do not change their bytes. New UI
adapters belong under src/shell. State schema, controllers, tool schemas, readiness
and acknowledged activation protocol remain authoritative.

## Integration

Shared package first: generic Agent feature parity, strict explicit scenario submit,
rich model-owned About details and external navigation, disabled tabs. Solar pins
the reviewed SDK used by GD; keeps its descriptor/adapter and native approvals.
Scenario setup uses one ready acknowledged conversation and preserves unsent drafts.
No automatic replay, conversation creation or synthetic completion.

Scope old Solar styles to model-owned content so global app-shell/main/viewport/
panel/form rules cannot restyle the shell. Preserve canvas/mission styles and Solar
font/color inputs. Legacy workspace controls map to tab navigation; simultaneous
charts/settings requests focus Charts, with actual UI readback normalized. Selecting
Session keeps the Model UI open without inventing scientific state. Hiding panes
does not dispose their contents or the Agent session.

## Validation and activation

Run shared-package checks/build/tests and independent package review first, then
pin exact artifacts. Add focused UI/navigation/Agent submission tests. Use the
existing service build_candidate once ready; it already runs all Solar type/tests
and the model-development build. Do not run a duplicate preliminary Solar build.
Use activate_candidate exclusively for the served switch, then acknowledged full
state readback and existing state-comparison policy. Preserve all scientific hashes
and old accepted builds. Verify normal/mission UI, narrow layouts, same-side/floating
panes, timeline controls, sources, offline/manual operation, scenario gating and
permission/history behavior. No new scientific-accuracy claim follows from UI tests.

## Delivery and evidence

Shell 0.3.0 is pinned to SHA-256
`79b9c06ddfb31daa7bff2e057308ccc516dbef27581d88c7cfae73f6a9ef20b3`.
The unchanged reviewed SDK is pinned to
`269d4db17b84dacac93be3f16784cd7f27f4eb00fe705658a7f1d0245c2c7b79`.
The shared packed consumer passes 31 checks in development/production, with no
compiler warnings/errors. Independent shared review is closed; async history
failure, late-ready conversation transitions and keyboard fallback findings have
regressions. The identical artifact passes the existing 35-check GD Bridge/pane
suite in an isolated consumer; the real GD checkout is unchanged.

Reproducible scripts, source hashes, full live baseline, candidate UI/Bridge reports,
screenshots and activation/readback receipts are retained at
`C:/dev/artifacts/solar-shell-migration-20261126/`. UI checks load actual candidate
files through request fulfillment with isolated browser storage; large unchanged
textures use the existing service after byte comparison, and fonts use offline
fallback. They start no additional Solar service and claim no new live desktop/LLM
approval validation. Development activation remains service-owned.

The old AgentAccess component is removed. Workspace commands retain their schema:
`settings` now represents the Model UI (including Session), `charts` selects its
Charts tab, and `tab` retains scene/camera. Simultaneous settings/charts focuses
Charts and normalizes readback. Docking state stays shell-owned. About visibility
tracks native light dismissal. These are UI changes, not simulation-state fields.

Owner follow-up: shell 0.3.1 removes the Agent pane's requested-access selector.
Solar requests control capability so Bridge can offer both read-only and
model-control choices in its native popup. Only Bridge's actual grant authorizes
access. This uses the existing SDK and does not alter model permissions or actions.

Conversation-routing follow-up: retained shell 0.3.2/client 0.1.1-review.3 enable
inline model confirmations/questions and trusted source-review links. The source
review opens a top-level Bridge-owned browser page; the model cannot approve its
own source access. Unsupported native permissions produce conversation notices.
The new external browser-LLM adapter lives in Bridge and changes no Solar tools,
calculations, visualization or state contract. HTTPS/App activation is separate.
