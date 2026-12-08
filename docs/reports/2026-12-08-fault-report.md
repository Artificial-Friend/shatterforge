# Fault report, 8 December: the reporter's second video (122 s), trial build "8 Dec, after 91120f9", real GPU

Reporter, 8 December: "I still see dancing debris, unstable architect view and many other issues. Performance is low
but for now it could be expected since we did no optimization unless we have issues in our architecture because so
far it seems worse than what Physx can provide." Asked for: all issues identified, described, their root causes, on
one page; major ones only ("wrong physics, bottlenecks, bad calculations and severe bugs"); the architecture may
change; no engine code hardcoded to this demo.

So **KI-1 (the unstable view) and KI-3 (dancing debris) are reported a third time**, on a build that carried a trial
for KI-1 (wear six times faster, `Sim::wear_lapse`). The trial is seen and not accepted: the market hall's delayed
falls came 6 s and 2 to 4 s after the cuts (22 s and more before), and the view still flickers. Why the guards did
not catch it: there is no guard for a part that stands with its supports gone, for a colour changing on a member
nothing touches, or for a heap changing while nothing lands on it; and the page harness on the software GPU answers
structure jobs many times faster relative to physics than a real machine does, so what waits in the job queue there
(seconds) does not wait here.

The page with every fault, its evidence and its cause: `docs/reports/2026-12-08-fault-report.html` (published as an
artifact, "Shatterforge Fault Report"). Its faults, with how each is known (V: read off the video; H: measured here
natively; C: read in the code; ?: not known):

| # | Fault | Evidence | Cause |
| --- | --- | --- | --- |
| 1 | A failing building is let go 48 joints at a time, in slow motion (temple, 79 to 121 s; aqueduct 55 to 63 s) | V: failed joints rise by exactly 48 a round, 3,805 to 4,764 in 39 s, rounds of 467 to 2,893 ms; "sag 1000.0 mm". H: the temple, all 48 columns cut, needs 102 structure steps to rest with 48 failures a step and 25 with no limit; 24 told 2 s a step (`quarter::tests::fall_cap`); about 590 bricks above 3 m stay in the structure there, and all of them with 30 of 48 cut, so how much of the video's roof should be down is not known. On the page here (`play_check temple8`, five balls of 1.5 m at 40 m/s, software GPU): 50 to 80 structure jobs in the 4 s after each ball, 314 for 22 s of play, 1.9 s of engine time each; the harness's clock waits for them, so the wait itself does not show here | C: 48 failures a job at most (`engine/web/worker.js`), one job at a time, and the structure's time moves 0.1 s a job at most (`DYN_MAX_DT`): a collapse takes its steps times the job time. ?: the video's exact state not reproduced |
| 2 | A structure step takes seconds and everything waits behind it | V: rounds 11 to 205 ms (hall), 104 to 632 (aqueduct), 467 to 2,893 (temple); a break 578 to 2,434 ms "to the screen"; bricks 6,373 to 17,528. H: the job record of `play_check hall3` (8 Dec, build b134708) replayed through the engine of 91120f9: 339 solves, median 41 ms, slowest 1,445 ms, 169 stopped at the iteration cap; about 19 ms a step and 0.6 ms an iteration | C: the lot's network is built again every step and solved on one thread in f64 (the iterations are the larger cost); one worker, one queue |
| 3 | Joints at 99,000% of strength, cells at 3.9 km/s | V: worst joint 27,952 to 98,953% every second from 79 s; "moving 3,943,763 mm/s". H: temple, columns cut: worst 728.8 with the cap and solved to convergence alike; one hit of 556 kN s: fastest cell 222 m/s, 423 joints failed | C: a linear network with its supports gone, reported while its failures queue; a hit's whole impulse on the nearest cell (`KICK_TIME`). ?: km/s not reproduced in size |
| 4 | The engineer's view flickers (KI-1, third report) | V: the aqueduct's pier three colours in 1.4 s, camera still; worst ratio 408, 77, 78, 78, 79, 31,625, 86 at 7 to 13 s | C: a brick's colour is the worst ratio of the step just solved, unfiltered; colours baked into chunk meshes; H: the wear chain under the debris's weight (FIX_GUIDE, fault 1) |
| 5 | A fallen part never breaks under its own weight | V: the aqueduct stands as loose bodies 64 to 73 s; its deck comes down as one beam about 30 m long | C: a loose part is one rigid body, broken only by impacts, GPU break plans, or a heavy ball on it |
| 6 | Debris that keeps changing its form (KI-3, third report) | V: 8,577 pieces removed by the budget from 49 s, in view; crumbs from every rationed round; 1,400 to 2,700 of 2,900 particles "moving" from 90 s; a 2 m block squeezed out from under the loose aqueduct at 66 s | C: `capDebris`; docs/GPU.md (mass ratio 20, `landing163`, chatter of 2 to 4 cm/s under sleeping). ?: whether a heap left alone changes |
| 7 | 120 frames a second to 27 with 19 bodies awake, then to 5 | V: at 90 s 25.6 ms of JavaScript in a frame (render 15.6, draw 3.7) and read 7.0 + apply 14.9 ms a read-back outside it: 47 ms for a 37 ms interval; frame JavaScript 40 to 152 ms after 96 s, about 95 ms of it untimed at 115 s; physics at 4 to 11 steps a second | C: physics on WebGPU, drawing on WebGL: every pose read back and uploaded again (read, apply, draw: 26 of the 47 ms). H: a profile of the page's main thread in `temple8` (render off): of the page's own functions' time 51% is read-back to instance matrices, 11% GPU submits, 10% chunk re-meshing, 4% the rays under balls; a chunk re-mesh is 0.07 ms at 6,373 bricks and 0.66 ms at 29,852 (`quarter::tests::remesh_cost`). ?: what grows after 96 s (not reproduced); the GPU step at 13 to 35 ms at the end |
| 8 | The same cut, another outcome | H: temple 992 or 603 joints failed by the time told a step; `hall3` down 22 s after the last cut on 7 Dec, not down after 35 s on 8 Dec | C: the real time between jobs is an input to the physics; the GPU world repeats for the same inputs (docs/GPU.md, "Determinism"), but on the page its inputs arrive at real times. ?: which of these made the two `hall3` runs differ |

None has a guard yet. Nothing is fixed.

## What to change, in order (from the page)

1. No ration on failure: every joint over strength fails in the step that finds it; a part past the 1 m bound or many times over strength is cut loose whole (measured: 25 steps to rest for 102). The engine already lets go of what is no longer joined to the ground after each step.
2. A fixed clock for the structure; blasts and impacts on their own path, not queued behind a solve.
3. One model for standing and loose parts: the joint graph stays on a body, its contacts are its supports.
4. A persistent, incremental structure solve; then faster arithmetic or the GPU.
5. One device for physics and drawing (the renderer on WebGPU; colour and pose as buffers).
6. The debris solver's open items (a heavy body on light ones).

## Where the engine knows the demo

- The structure is split into independent solves by a fixed grid of square tiles (`Tiles`, `tile_of` in engine/src/sim.rs, 18 places), not by what is joined; mesh chunks are tiles in storey-high slices.
- engine/web tests bodies for `ball` and `labBall` (5 places), has 18 lab hooks, and reads the page's settings and HTML elements (12 places).

The page: the artifact "Shatterforge Fault Report" (https://claude.ai/artifact/GHNmTjsZmLFsADqyrbq2up); its HTML is docs/reports/2026-12-08-fault-report.html in the repository (branch test).
