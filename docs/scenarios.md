# Guide experiments and simulation state

The shell’s Guide button is the standard entry point for Solar investigations. Discover replaces the former Session scenario selector and its prompt/setup/add buttons. It includes Apollo 11, ISS close-up and the northern Spain eclipse, plus personal experiments saved in this browser. Each tile and detail page use the same validated recipe. Built-in experiments run locally without Bridge or the development service.

Theory explains the controls, approximate orbital model, display scales, satellite snapshots and historical mission limits. The Guide follows the Discover/Theory structure, navigation index, responsive tiles and notebook/observatory themes used by gravitational dynamics. New visitors see Discover; the shell button and About action reopen it. Closing restores keyboard focus.

## Authoring

Each src/guide/content/<id>/ folder holds experiment.md (tile metadata and page text), preview.svg (labelled illustrative setup preview) and setup.json. src/guide/content.ts supplies the curated order. The simple Markdown renderer supports headings and paragraphs and renders text safely without raw HTML. Theory is authored in src/guide/content/theory.md.

ISS and eclipse recipes contain exported, validated SimulationState plus chart observation choices. scripts/capture-guide-setups.ts reproduces these through the existing issCloseUp and spainEclipseState functions. ISS starts at the bundled snapshot epoch; eclipse opens two views at the model-derived contact, with a one-day range and one simulated minute per real second. Apollo’s recipe invokes the existing local mission player, preserving the current observatory as its return state. All launches start paused and wait for renderer readiness. A preparation failure restores the captured session.

The launch page offers to save the current setup as a personal experiment before replacement. Saving captures current camera poses via solar:save-cameras, complete simulation state (including mission and return session), chart pair and chart visibility. Personal recipes are stored under solar.guide-experiments.v1, work offline, survive reload and can be exported or removed from their detail page. Storage errors remain explicit and block a launch when preserving work was selected. Saving never executes a recipe. No migration from prompt catalogues is required.

## Agent prompt files

scenarios/*.md and the grouped scenarios tool remain a separate agent capability for named reusable task prompts. They do not appear in the model UI. The tool lists/gets prompts and saves title/prompt; replacements require id, expectedRevision, title and prompt. These prompts are not deterministic Guide recipes or saved scientific results. The removed picker has no compatibility shim.

Simulation session import/export remains under Model UI → Session. It is separate from personal Guide experiment export.
