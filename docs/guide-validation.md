# Solar Guide validation · 9 December 2026

Scope: provide the shell Guide with Discover, Theory and all three existing UI scenarios; remove the Session scenario picker. Scientific engines and shared shell packages are unchanged. Implementation is on codex/solar-system-guide, preserving the existing uncommitted shell/recording work.

The first candidate passed the configured Svelte check, complete test suite and model-development build. Its activation receipt reported restored=true. Desktop Chrome showed Discover, Theory, all three previews, experiment pages and the session controls without the old picker.

ISS close-up, the northern Spain eclipse and Apollo 11 were each launched from Discover and their detail page with the agent disconnected. ISS opened at real-time speed with a tracking station view. Eclipse opened two true-scale views at the model-derived contact with a one-day range and one-minute-per-second speed. Apollo opened chapter 1 with all sixteen chapters available; Exit returned to the previous eclipse session. The live adapter confirmed the exact normal time 2026-08-12T17:31:37.472Z and paused playback, plus Apollo chapter 0 and paused mission playback while active.

Saving a named personal ISS experiment through the Guide succeeded with the agent disconnected and added its tile and index entry. Automated tests cover complete state and chart capture, catalogue recreation, paused rerun, mission return state, recipe validation, bounded summaries and explicit corrupt/unavailable-storage failure.

The browser access host was unavailable. Native Chrome automation verified the desktop flows; attempts to use responsive DevTools and the alternate theme encountered native automation geometry/window errors. Phone-width and alternate-theme visual checks remain unverified. CSS includes responsive catalogue/index layouts and measured sticky-header offsets. No precision ephemeris or eclipse timing claims were added.

Final checks and activation use the model service's build_candidate/activate_candidate workflow. No push, publication or deployment is part of this change.
