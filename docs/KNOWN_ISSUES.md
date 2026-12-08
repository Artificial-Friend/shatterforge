# Known issues

The list every iteration starts from and ends at (CLAUDE.md, rule 9). An issue is here from the day it is
reported or found until the reporter confirms it gone on their machine.

- **State** is one of: **open** (not fixed), **fixed here** (a check that failed now passes, on the software GPU
  or natively; not yet confirmed on a real machine), **confirmed** (the reporter saw it gone), **by design**
  (kept, with the reason and what tells the player).
- **Guard** is the check that fails if the issue comes back. An issue without a guard is not "fixed here".
- **Reported** lists every date: an issue reported twice is a failure of the guard, and says so.
- docs/STATUS.md prints this table's ids with each guard's last result.

## Open or fixed here

| Id | The issue, in the reporter's words where there are any | Reported | Cause | Guard | State |
| --- | --- | --- | --- | --- | --- |
| KI-1 | "Instability: in engineering view building is bending but then engineering view for this building going off and it stays back to static" | 30 Nov (13 Nov: "upper storeys just fly in the air", another cause, fixed then; 13 Nov: "the view seemed to switch off wherever a building came down", another cause, fixed then) | Four faults (below): a wearing joint softened every step, so a damaged building never rested; wear had no end; a part could go any distance (9.4 m) and stay structure; the view's meshes waited for a debris read-back that never comes while the GPU world sleeps | `quarter::tests::a_cut_building_rests` (native); `play_check bend` | fixed here, unconfirmed |
| KI-2 | "Performance feels worse" | 30 Nov | Two things found, neither measured on a real GPU. (1) A big part lying still, woken once a second by a small piece rocking against it, woke every resting crumb under its box each time: lab `collapse`, 20,871 crumbs awake again about once a second, settled at 12.4 s where the build of 25 Nov settled at 9.83 s. The solver's rule was older; this round's different heap showed it. Three changes to how bodies wake followed, each found by the one before (docs/GPU.md, 30 November and 1 December); on the last, lab `collapse` settles at 7.72 s with nothing woken again. (2) A damaged building cost a structure job four times a second, a view of 20,000 numbers and three chunks meshed, with no end (KI-1). Not found: any difference in work between the builds of 19 and 25 Nov in one scene. Over a whole 70 s run the new build costs 2.7 s more page JS than the old (it meshes a chunk when the engine answers) | GPU tests `wokenstill` (280 of 300 crumbs awake for 28 frames before, 0 now), `wokenheap`, `lightwake`; lab `collapse`; `play_check bend` (the page's work in the last 10 s); a benchmark report from the reporter's machine | (1) and (2) fixed here, unconfirmed; open as a whole: needs that report (key K, Copy) |
| KI-3 | "When I break something debris start dancing, constantly changing its form" | 30 Nov | Three things found. (1) The damaged part of a building, drawn where it sags and written anew 9 to 42 times in 100 frames while its joints wore, and for 3 frames at a time thrown metres out of place (KI-1). (2) Crumbs woken all at once, once a second, under a part that lay still (KI-2 (1)): they shift as they settle again. (3) A small piece rocking between two poses on the heap: lab `collapse`, a 0.05 m3 piece 2 cm up and down with a period of 60 frames; after the fix of (2) it still moved 4 to 6 mm until 8.5 s. Traced on 1 December (lab `collapse`, 600 frames): a 923 kg piece creeping at 2 to 3 cm/s beside a 130 t part, then sliding off at 0.32 m/s and waking it, and the part rising 2.3 cm out of its heap with 2,235 crumbs awake at 10 s. A sleeping body is now woken only by what could move it, or by what is under it (GPU test `lightwake`): the part stays asleep and every body and crumb is asleep from frame 470 (7.8 s). The small piece's own creep before it sleeps is not changed. Not found: any shape or drawn size changing (0 in every tracked run) | (1) `play_check bend`, `still`; (2) GPU test `wokenstill`; (3) GPU test `lightwake`, lab `collapse` (settled by 10, energy gains 0) | (1), (2) and (3) fixed here, unconfirmed. (3) has no guard on the player's path (rule 9): `play_check still` moved nothing in its last 10 s before and after |
| KI-4 | "When I break something it just disappears" | 24 Nov | Three: Firefox refused the shaders (no GPU world); the debris limit removes debris (default 10,000, a large collapse makes 50,000); 223 pieces of furniture counted as debris | `engine/gpu/test_wgsl.cjs`; `play_check blast`, `low`, `tiny`, `nogpu`, `nocreate` | fixed here for Firefox and the furniture; the limit is **by design** and said on screen; the default limit is open until a real-GPU report says what it can be |
| KI-5 | "Steel ball doesn't work" | 24 Nov | No GPU world (KI-4), or no room for a body | `play_check blast` (the ball flies and breaks), `nogpu` | fixed here, unconfirmed |
| KI-6 | A part is missing from the picture for 2 to 5 frames as it breaks off | found 24 Nov | The building's mesh waited, chunk by chunk, for the read-back with the debris, and a chunk meshed for one change showed a later one too. Now debris is drawn from the frame it is made in and nothing waits | `play_check blast`, `hz144`: 0 frames with less, or more, drawn than exists | fixed here (5 frames and 52.85 m3 before, 0 now), unconfirmed |
| KI-7 | A resting 514 t ball rises 3.8 mm and takes 0.17 m/s as the floor under it moves | found 24 Nov | Standing structure pushes what rests on it and is not pushed back within a step (not proven). 1 December: lab `qroofball` counts 2 energy gains (1 on 24 November) | lab `qroofball`, energy gains: 0 | open |
| KI-8 | The weight of big loose bodies does not all reach the structure (66 t of 5,453 t sent) | found 24 Nov | A resting body's weight is booked at the standing brick within 4 m under its centre | none yet | open |
| KI-9 | The ball on the roof waits 1 to 6 s on each floor; on the page it could hang for good with nothing under it | found 24 Nov; 30 Nov | Its weight on loose pieces acts four times a second and on the structure once a second, and an overloaded floor fails a few joints a step. Its body is faceted, its weight worked out for a sphere: wedged by its corners (beyond the sphere's radius) it bore on nothing and stayed, 11.10 and 23.44 m down in two runs of `play_check benchball` on one build. Its bearing is now looked for out to the corners (1.3 r): no hang in three runs (24.72, 24.72, 30.35 m in 25 s); the lab's `qroofball` went 20.79 m with it and 26.05 m without, bearing on the structure at one or two points for seconds at a time. 1 December, on the build with the three wake changes: lab `qroofball` went 33.75 m (limit 30: met for the first time; it fails on 2 energy gains, KI-7). `play_check benchball`, one run: 25.14 m in 25 s, and at rest with nothing found under it for 7.25 s (the outer samples are now used only when nothing is under the sphere, and the check fails on 2 s of bearing on nothing) 1 December, on the build that crushes a sleeping piece (c09a5a3): lab 29.22 m, page 27.87 m with no hang (bore on nothing 0.25 s at most) and 430 pieces removed over the debris limit. Traced in the lab at 25 s (docs/LAB.md, 1 December, later): the ball goes down in stops and starts. For the last 12 frames it bears on a 29.4 t part of 39 boxes (85,000 to 148,000 N s a step; its weight is 84,000) that is itself pressed between a 275 t and a 37 t part with 100,000 to 960,000 N s a step and does not move; a 12.4 t part under the ball is gone a frame earlier. A lead, not shown by a scene: `pinch` crushes a piece only under a partner of 20 times its mass (`crush_ratio`), 514 t over 20 is 25.7 t, so the 29.4 t part is outside it and the 12.4 t one inside | lab `qroofball`, `play_check benchball` (30 m in 25 s) | open: under the limit in the lab and on the page on this build; the depth at 25 s is a snapshot of a descent in stops and starts |
| KI-10 | Lab scenarios failing since 19 Nov | found 19 Nov | Each its own: docs/LAB.md, 19 and 30 Nov; docs/GPU.md, "Still to do". Rerun on 30 Nov after the structure's rules and the solver changed: `qglass` passes now; `qchimney` fails (13 pieces moving further than their speed allows, not settled by 15 s); `qoffice` fails on more than before (6 such pieces, 2 pieces and 2 crumbs thrown up, 6 energy gains; on 24 Nov: 4, 0, 1, 0). `complex`, `rubble`, `masonry`, `mixed`, `timber`, `city`, `debriscap` not rerun: their rows are of 19 Nov. Rerun on 1 December on the wake changes: `qoffice` 5 pieces moving further than their speed allows, 1 piece and 9 crumbs thrown up, 2 energy gains, roof down 7.41 m; `qchimney` is KI-17. On the build of c09a5a3 (1 December, later): `qoffice` 4, 1, 9, 1; `complex` rerun: roof fall 2.75 m (limit 3), 1 energy gain, settled 8.7 s (2.54 m and 3 on 19 November); `qmill` not settled by 15 s (KI-17). The pieces "moving further than their speed allows" were looked at row by row: all 11 of `qchimney` and 3 of the 4 of `qoffice` are shapes of bodies made by a break one to four frames before, going on at the speed of the part they were while their own speed still read 0 (the lab's check, corrected in its own commit); one of `qoffice`, 0.53 m in a frame, is not explained by that | lab `complex`, lab `qoffice`, lab `qchimney`, lab `qglass`, lab `rubble`, lab `masonry`, lab `mixed`, lab `timber`, lab `city`, lab `debriscap` | open; `qoffice` not explained |
| KI-11 | A worker that answers after 15 s could become the engine without the settings | found 24 Nov (in the code) | fixed by ending the worker | none (rule 2 not met) | fixed, **unguarded** |
| KI-12 | Nothing has been measured on a real GPU since 9 November | standing | The only GPU here is a software one | reports under `bench/` | open; needs the reporter's machine |
| KI-13 | The player-path check is not the same run to run: three runs of `play_check still` on one build had the structure busy until 13.3, 15.2 and 18.3 s; `play_check benchball` on one build went 11.10 and 23.44 m, and on the next 24.72, 24.72 and 30.35 m, the last with 3,869 pieces removed over the debris limit where the others removed 457. 1 December: `benchball` 25.14 m on the next build, one run | found 30 Nov | Not known. The lab is the same run to run (`collapse --twice`); the player's path has the worker, the page's own pacing and read-backs that arrive in the order the browser resolves them | none: its limits are written to hold for every run | open |
| KI-14 | Lab `collapse` is not settled by 10 s: every piece is asleep at 8.7 s, 21 crumbs are awake at 9.2 s, 3 at 9.3 to 9.7 s, 1 of 21,120 at 10.0 s. On the build of 25 Nov it settled at 9.83 s | found 30 Nov | A crumb lodged by a piece that still moves may fall asleep only 2 s after the last piece near it has (the rule for a crumb flipping between two places, at quarter rate), and a 0.05 m3 piece rocks 4 to 6 mm until 8.5 s (KI-3 (3)). The limit has 0.17 s of margin on the old build. Not tried: stopping the piece's rocking. The limit is not loosened. 1 December: the cause was not the crumbs. A 130 t part was woken by a 923 kg piece sliding off it (KI-3 (3)); with that wake gone the collapse settles at 7.72 s (pass: 7.7 s), 0 energy gains | lab `collapse`, settled by 10; GPU test `lightwake` | fixed here (a fault of the solver alone; the limit was not touched) |
| KI-15 | The checks of the player's path stood still for ever with no GPU (`play_check nogpu`) | found 30 Nov | The check's own 5 s wait, added that day, used a device that is not there. A fault of the check, not of the page | `play_check nogpu` itself | fixed |
| KI-16 | When one of two heavy parts lying on each other falls asleep, the other is pressed into what is under it: lab `collapse`, frames 336 to 354, a 296 t part asleep on a 130 t part, the lower pressed 2.2 cm down (2.835 to 2.813 m) | found 1 Dec | A sleeping body is a wall in the step; the awake one takes the whole correction of their overlap. A body may fall asleep on its own after twice the rest time while what it touches still moves (`uf_sleep`). Not tried: letting it sleep alone only when what it touches is at rest | none: no GPU scene reproduces it yet | open |
| KI-17 | The chimney with its foot blown out on one side stands (lab `qchimney`: roof down 0.01 m, limit 10; 12.75 m on every build before 1 December) | found 1 Dec; caused by this round's wake rule (KI-3 (3)) | The 111 t shaft and the 10 t ring under it rest on loose pieces of 9 to 64 kg that have fallen asleep: asleep, a piece is a wall and is never crushed (`pinch` looks at moving bodies only); one 9 kg piece carried the shaft's whole weight (impulse 33,014 N s a step, the awake pieces beside it 200 to 1,100). Before the wake rule something woke those pieces again (the first, an 881 kg piece at frame 171; what woke it was not found) and awake they were crushed (79 in the run): the chimney fell by that accident, not by a rule Tried on 1 December (commit c09a5a3): in `pinch`, for a sleeping piece the downward part of what moving bodies put on it counts as squeeze. GPU scene `sleepprop`: a 518 t block let go on a sleeping 238 kg masonry cube stood on it before (block at 3.5 m), crushes it now (frame 1, block at 3.0 m); a sleeping 4,800 kg concrete pad that can bear it is not crushed. Lab `qchimney`, 900 frames: the chimney topples again, roof down 10 m at 15 s (the limit is 10: met with no margin), 11 crushed (79 with the wake rule off, 12.75 m), and it fails on 11 pieces moving further than their speed allows and on not being settled by 15 s (bodies asleep at 14.7 s, 2 crumbs awake at 15 s), as it did before this round (KI-10). On the pass with it lab `qmill` rests later (not settled by 15 s; 13.4 s before): a 3 t piece gripped by an 865 kg one creeps, lets go at 9.6 s and slides, and 15 bodies wake; that this change caused it is not shown (docs/LAB.md) | GPU `sleepprop`; lab `qchimney`, roof fall; lab `qmill`, settled | topples again; not closed: no margin, the scenario still fails, and `qmill` fails on the build with it |

## 7 December: the reporter's video of version 9 (build afe2500), real GPU

Reporter, 7 December, with an 80 s screen recording (2560 x 1262, engineer's view on): "I do not see changes to
both major issues that I already mentioned." So **KI-1 and KI-3 are reported a second time, and their guards
failed**: `play_check bend` and `still` passed on this build. Why they did not catch it: both cut one building
once and wait; the video is several cuts in a row on a building with rubble already on it, looked at from near,
and the guards have no check of the kind listed below (a part standing after its supports are gone, a colour
changing on a member nothing touches). The times below are the video's. Reproduced here on 7 December for the first two rows (`play_check hall3`, software GPU: the market hall's storey works for 16 s with nothing moving, falls 22 s after the last cut and then stands on the rubble as one loose body; docs/FIX_GUIDE.md, fault 0); the other rows are not reproduced yet. The plan for them, one at a time, is docs/FIX_GUIDE.md. Not known: that the video is of version 9 (nothing in the readout tells versions 8 and 9 apart).

| Video | What is seen | Belongs to |
| --- | --- | --- |
| 26 to 55 s | The market hall's upper storey, already drawn as loose (lilac) from 26 s, stands on the stumps of one bay for about 29 s, tilts slowly, and falls only at 55 s | KI-1 again; new: a loose part held up |
| 33 to 54 s | With the camera still and the rubble not moving, single beams go yellow, red, green, blue within a second (36.6 to 37.6 s), then yellow and red again (49 to 54 s) | KI-1 again |
| 36 s | The readout: 12 bodies awake and 399 crumbs moving while nothing in the picture moves | KI-3 again |
| 16 to 25 s | A slab falls as one lilac body tens of metres long with spike-shaped ends, stays leaning on the frame and goes into the ground | new |
| 59 to 80 s | The aqueduct: arch pieces stay in the air joined to nothing (70 to 72 s); a pier stands leaning on a few blocks to the end | new; KI-16's family |
| 58 s on | "243 pieces of debris removed", 2,066 by 70 s (limit 4,000 kept): rubble is taken away while the player looks at it | KI-9's "budget" |
| whole | 120 fps at the start, 77 at 36 s (444 bodies), 59 at 58 s, 45 at 70 s (941 bodies, 159 awake); steps 45 a second, time x0.97 | KI-2: the first numbers from the reporter's GPU |
| 8 to 17 s | Most of a floor edge goes red and yellow, back to green, and to red again, across cuts | KI-1 again |

Not found in the frames looked at (one a second, and five a second from 36.5 to 39 s): rubble at rest changing
shape. From 36.5 to 39 s the rubble is the same from frame to frame. If the "dancing" is elsewhere in the video,
its time is needed.

## 8 December: the reporter's second video (122 s), of the trial build "8 Dec, after 91120f9", real GPU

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

## KI-1, KI-2, KI-3: what was found on 30 November

The working, with every number, is docs/LAB.md, "30 November". In short:

- **KI-1.** Natively, 11 cuts of the Quarter's buildings stepped for 100 s: before, none but the barn and the
  tenement came to rest, the villa had cells 9.4 m from where they were built and a part leaving at 28.6 m/s;
  after, every one is at rest for good within 59.2 s, no cell is beyond 1 m or 4.43 m/s, and a lot is solved in at
  most 24% of the steps after its first rest. On the player's page (the market hall, 70 s): the structure busy to
  the end of the run before, until 24.7 s now; a chunk's mesh waited as long as the world slept before, 0 frames now.
- **KI-2.** What would decide it is a benchmark from the reporter's machine: press K, let it run, Copy, and the
  same for J. The reports of 8 and 9 November under `bench/` are the baseline. On the software GPU the collapse
  that woke its heap every second is the one thing found that a player could feel as slow.
- **KI-3.** If it shows again: key I and Copy while it is happening, and what was hit (a wall, a floor, with what).
  `play_check still` counts shape and size changes of everything loose, frame by frame; it found none. Crumbs
  woken together under a still part, and a small piece rocking, were found in the lab's collapse instead.

State on 1 December, on the build of commit c09a5a3 (the build with the change of KI-17; software GPU, one run
each; `lab-results/r30`). docs/STATUS.md has every row.

- Pass: the engine's 113 native tests; the GPU suite, 58 scenes; `play_check` blast, hz144, bend (busy until
  24.7 s, nothing waiting), still (14.3 s), low, noworker, tiny, nogpu, nocreate, lost, benchk; lab `collapse`
  (settled at 7.5 s), `ball`, `complexstand`, `complexcol`, `complexroom`, `keystone`, and 11 of the Quarter's 15
  scenarios (12 on the build before, 44e9460).
- Fail, and moved the wrong way against the build before (44e9460):
  - lab `qmill`: not settled by 15 s (13.4 s before). 10 bodies were awake at 9.7 s, then 25 to 42 from 10 s to
    12.8 s, all asleep at 14.5 s, 38 crumbs still awake at 15 s. Traced: a 3 t piece gripped between faces of an 865 kg piece creeps for 0.65 s, lets go at 9.6 s and slides; a piece is crushed after it (165 crumbs) and 15 bodies wake (docs/LAB.md, 1 December, later). The lab repeats exactly, so the difference is between the builds; that the change to `pinch` is its cause is not shown.
  - lab `qroofball`: the ball went 29.22 m by 25 s (limit 30; 33.75 m before), 2 energy gains on both builds
    (KI-7). It is not at rest at 25 s on either build (145 bodies awake, parts still breaking), so the depth is
    where it was at 25 s, not where it stops. Traced at 25 s: the ball is going down in stops and starts (nearly
    stopped on a 29 t part at 14.5 m, then down again at 0.48 m/s); it is not hung.
- Fail, as before or better:
  - lab `qchimney` (KI-17): the roof goes down 10 m again (0.01 m before); not settled by 15 s. Its 11 pieces
    moving further than their speed allows were the lab's check (corrected; 0 on the rerun).
  - lab `qoffice` (KI-10): 4 pieces moving further than their speed allows (1 with the lab's check corrected), 1 piece and 9 crumbs thrown up, 1
    energy gain (5, 1, 9, 2 before).
  - lab `complex` (KI-10): roof fall 2.75 m (limit 3), 1 energy gain; 2.54 m and 3 on 19 November, its last run.
  - `play_check benchball` (KI-9): the ball went 27.87 m by 25 s (25.14 m before) and is still going down then
    (25.2 m up at 20 s, 19 m at 25 s); it bore on nothing for at most 0.25 s (7.25 s before: the hang is gone in
    this run). New in this run: the page says "budget", 430 pieces removed over the "Debris kept at once" limit.
- Step times of this pass were 14 to 21% above the pass before it; 150 frames of lab `collapse` on the builds of
  25 November, 44e9460 and now, back to back and twice, differ by less than two runs of one build (medians 1,475
  to 1,568 ms a step, software GPU): it was the machine. For KI-2 this settles nothing: it needs a real GPU.
- Still open and not worked on: KI-7, KI-8, KI-12, KI-16. **Published on 1 December at the reporter's request** (the artifact's version 9, commit afe2500), with the failures above known, so that KI-1 to KI-3 can be checked on the reporter's machine and benchmark reports (K, J, Copy) taken. Nothing here is "confirmed" until then.

## Closed before 24 November

Reports from play before this list existed, as the docs of their day record them (docs/LAB.md, docs/DYNAMIC.md,
docs/STRUCTURE.md). They have guards in the lab and GPU suites; they are listed so that a recurrence is
recognised as one.

| Reported | In the reporter's words | Where it is written up |
| --- | --- | --- |
| 7 Nov | Huge parts, even a floor, vanished for good while the building came down; with more than half the ground storey removed the building stood | docs/LAB.md, "Parts no longer vanish" |
| 7 Nov | Big parts burst into particles when they land; things fall in slow motion; parts of the upper storeys fall with nothing touching them | docs/LAB.md, docs/STRUCTURE.md |
| 10 Nov | The 8 x 8 city at 3 frames a second with the engineer's view on | docs/DYNAMIC.md, "The engineer's view" |
| 13 Nov | Upper storeys "just fly in the air" over a ground storey shot away | docs/DYNAMIC.md, "Rules added" (rests are not forced) |
| 13 Nov | The engineer's view seemed to switch off wherever a building came down | docs/DYNAMIC.md (what has left the structure is violet); page check `view` |
| 15 Nov | The same cut came down differently with the engineer's view on | docs/LAB.md, 15 Nov; lab `collapse --twice-view` |
