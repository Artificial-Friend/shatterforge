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
| KI-2 | "Performance feels worse" | 30 Nov | Not found as a regression: the builds of 19 and 25 Nov do the same work to the count in the same scene. Found and removed: a damaged building cost a structure job four times a second, a view of 20,000 numbers and three chunks meshed, with no end (KI-1). On a real GPU: not measured since 9 Nov | `play_check bend` (the page's work in the last 10 s); a benchmark report from the reporter's machine | open: needs that report (key K, Copy) |
| KI-3 | "When I break something debris start dancing, constantly changing its form" | 30 Nov | Not reproduced as loose debris: 0 shapes and 0 drawn sizes changed on the build of 25 Nov in every tracked run. What did change form on that build is the damaged part of a building, drawn where it sags and written anew 9 to 42 times in 100 frames while its joints wore, and for 3 frames at a time thrown metres out of place (KI-1) | `play_check still`; `play_check bend` | fixed here if that was it, unconfirmed; open if what was seen was loose rubble |
| KI-4 | "When I break something it just disappears" | 24 Nov | Three: Firefox refused the shaders (no GPU world); the debris limit removes debris (default 10,000, a large collapse makes 50,000); 223 pieces of furniture counted as debris | `engine/gpu/test_wgsl.cjs`; `play_check blast`, `low`, `tiny`, `nogpu`, `nocreate` | fixed here for Firefox and the furniture; the limit is **by design** and said on screen; the default limit is open until a real-GPU report says what it can be |
| KI-5 | "Steel ball doesn't work" | 24 Nov | No GPU world (KI-4), or no room for a body | `play_check blast` (the ball flies and breaks), `nogpu` | fixed here, unconfirmed |
| KI-6 | A part is missing from the picture for 2 to 5 frames as it breaks off | found 24 Nov | The building's mesh waited, chunk by chunk, for the read-back with the debris, and a chunk meshed for one change showed a later one too. Now debris is drawn from the frame it is made in and nothing waits | `play_check blast`, `hz144`: 0 frames with less, or more, drawn than exists | fixed here (5 frames and 52.85 m3 before, 0 now), unconfirmed |
| KI-7 | A resting 514 t ball rises 3.8 mm and takes 0.17 m/s as the floor under it moves | found 24 Nov | Standing structure pushes what rests on it and is not pushed back within a step (not proven) | lab `qroofball`, energy gains: 0 | open |
| KI-8 | The weight of big loose bodies does not all reach the structure (66 t of 5,453 t sent) | found 24 Nov | A resting body's weight is booked at the standing brick within 4 m under its centre | none yet | open |
| KI-9 | The ball on the roof waits 1 to 6 s on each floor; it bears on things up to 1.5 m from its sphere | found 24 Nov | Its weight on loose pieces acts four times a second; its body is faceted, its weight worked out for a sphere | lab `qroofball`, `play_check benchball` (30 m) | open (the limit is met; the mechanism is an allowance) |
| KI-10 | Lab scenarios failing since 19 Nov | found 19 Nov | Each its own: docs/LAB.md, 19 Nov; docs/GPU.md, "Still to do". Not rerun since the structure's rules changed on 30 Nov | lab `complex`, lab `qoffice`, lab `qchimney`, lab `qglass`, lab `rubble`, lab `masonry`, lab `mixed`, lab `timber`, lab `city`, lab `debriscap` | open |
| KI-11 | A worker that answers after 15 s could become the engine without the settings | found 24 Nov (in the code) | fixed by ending the worker | none (rule 2 not met) | fixed, **unguarded** |
| KI-12 | Nothing has been measured on a real GPU since 9 November | standing | The only GPU here is a software one | reports under `bench/` | open; needs the reporter's machine |
| KI-13 | The player-path check is not the same run to run: three runs of `play_check still` on one build had the structure busy until 13.3, 15.2 and 18.3 s, and one had a joint wear through at 16 s where the others had none wearing | found 30 Nov | Not known. The lab is the same run to run (`collapse --twice`); the player's path has the worker, the page's own pacing and read-backs that arrive in the order the browser resolves them | none: its limits are written to hold for every run | open |

## KI-1, KI-2, KI-3: what was found on 30 November

The working, with every number, is docs/LAB.md, "30 November". In short:

- **KI-1.** Natively, 11 cuts of the Quarter's buildings stepped for 100 s: before, none but the barn and the
  tenement came to rest, the villa had cells 9.4 m from where they were built and a part leaving at 28.6 m/s;
  after, every one is at rest for good within 59.2 s, no cell is beyond 1 m or 4.43 m/s, and a lot is solved in at
  most 24% of the steps after its first rest. On the player's page (the market hall, 70 s): the structure busy to
  the end of the run before, until 24.7 s now; a chunk's mesh waited as long as the world slept before, 0 frames now.
- **KI-2.** What would decide it is a benchmark from the reporter's machine: press K, let it run, Copy, and the
  same for J. The reports of 8 and 9 November under `bench/` are the baseline.
- **KI-3.** If it shows again: key I and Copy while it is happening, and what was hit (a wall, a floor, with what).
  `play_check still` counts shape and size changes of everything loose, frame by frame; it found none.

Not done in this round, and still open: KI-7 to KI-10 and KI-12. KI-10's scenarios were not rerun after the
structure's rules changed; their rows in docs/STATUS.md are of 19 November.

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
