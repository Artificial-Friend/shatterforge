# Rules for working on Shatterforge

Layout: `engine/` is the engine (the future SDK: the Rust crate `sf-engine`, the GPU world, the page runtime); `game/` is its demo game (the level, which is the Quarter, docs/QUARTER.md; the player, wasm exports, page, lab). The engine never depends on the game, except that its tests take the game's level files as fixtures. `legacy/` is the retired first engine. See README.md.

These hold for every change, by anyone (people or Claude).

## Tests follow the code
1. **Run the checks that cover what you changed, before you commit.**
   - `engine/src/` or `game/src/` (Rust): `cargo test --release` at the root (both crates), then rebuild the wasm and the page.
   - `engine/gpu/gpu_world.js`: `node engine/gpu/test_gpu.cjs` (all scenes; `tools/check.sh` does both).
   - `engine/web/`, `game/web/`, `game/lab/` (the page, the lab): `python3 game/build.py`, then at least `node game/lab/lab.cjs collapse --frames 150`.
   - Anything a player can see or feel (the page's loop, drawing, the worker, settings, the structure's steps as the page drives them): `node game/lab/play_check.cjs blast bend still` as well.
   - Anything that changes physics, breaking, read-backs or drawing: `tools/check.sh lab` (the lab's quick suite) before publishing a build.
2. **Every bug fixed gets a check that would have caught it**: a GPU test scene, an engine test, or a lab check or scenario. Say in the test what it reproduces and the numbers before and after the fix.
3. **Never loosen a limit to make a check pass.** If a limit was wrong, change it in its own commit and give the physical reason in the code next to it and in docs/LAB.md or docs/GPU.md.
4. **New features get scenarios.** A new material, building kind, tool or physics feature gets a lab scenario or GPU test scene, and its limits are written down when it is added.
5. **A check that fails and stays failing is a known problem, written down**: in docs/GPU.md ("Still to do") or docs/LAB.md, with what was tried. It may leave the default run only with that note (as `compound` has).

## The state is always current
6. **docs/STATUS.md is the state.** It is generated from the last results: run `tools/check.sh` (or `tools/check.sh status` after running checks by hand) and commit STATUS.md with the change. A commit that changes code without an updated STATUS.md says why in its message (for example, docs only).
7. **Numbers in docs come from runs, with the run named** (test, scenario, frames, software or real GPU). Software-GPU timings compare only with other software-GPU timings.
8. **Results from real machines** (the lab's Copy JSON, benchmark reports) go under `bench/` with the machine and date in the file name, and STATUS.md or the docs say which numbers came from them.

## Issues from play are never lost
9. **docs/KNOWN_ISSUES.md is the list of what is wrong.** Every iteration starts by reading it and ends by updating it.
   - A report from play goes in the same day, in the reporter's words, with the date. An issue reported a second time gets the second date: its guard failed, and the entry says why.
   - "Fixed here" needs a guard that runs the game as the player has it (`game/lab/play_check.cjs`), or a native test for a fault of the engine alone, that failed before the fix. Until the reporter confirms it on their machine it stays "fixed here", not "confirmed".
   - A new symptom is first reproduced in numbers (native, then the player's page), then fixed, then looked at (pictures from `play_check`), and only then published. Not reproduced is a state, written down with what was tried; it is not closed.
   - docs/STATUS.md prints the list with each guard's last result.
10. **docs/MARKET.md is the goal.** It compares the engine with the others on the market on six axes and has the plan to pass them, in stages with gates. STATUS.md shows the gates of the stage in hand with their last measured values. A change that moves a gate says so in its commit; a round that moves none says which stage it served.

## Practical
- The lab runs on a virtual clock: a slow GPU changes only the wall time. On the software GPU a 4-storey collapse step takes ~4 s, so use `--frames` for quick runs and the full length before publishing.
- `SF_NODE_MODULES` must point to a `node_modules` folder with `three` for `game/lab/lab.cjs`; Playwright must be installed.
