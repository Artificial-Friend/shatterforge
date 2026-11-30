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
| KI-2 | "Performance feels worse" | 30 Nov | Two things found, neither measured on a real GPU. (1) A big part lying still, woken once a second by a small piece rocking against it, woke every resting crumb under its box each time: lab `collapse`, 20,871 crumbs awake again about once a second, settled at 12.4 s where the build of 25 Nov settled at 9.83 s. The solver's rule was older; this round's different heap showed it. (2) A damaged building cost a structure job four times a second, a view of 20,000 numbers and three chunks meshed, with no end (KI-1). Not found: any difference in work between the builds of 19 and 25 Nov in one scene. Over a whole 70 s run the new build costs 2.7 s more page JS than the old (it meshes a chunk when the engine answers) | GPU test `wokenstill` (280 of 300 crumbs awake for 28 frames before, 0 now); `play_check bend` (the page's work in the last 10 s); a benchmark report from the reporter's machine | (1) and (2) fixed here, unconfirmed; open as a whole: needs that report (key K, Copy) |
| KI-3 | "When I break something debris start dancing, constantly changing its form" | 30 Nov | Three things found. (1) The damaged part of a building, drawn where it sags and written anew 9 to 42 times in 100 frames while its joints wore, and for 3 frames at a time thrown metres out of place (KI-1). (2) Crumbs woken all at once, once a second, under a part that lay still (KI-2 (1)): they shift as they settle again. (3) A small piece rocking between two poses on the heap: lab `collapse`, a 0.05 m3 piece 2 cm up and down with a period of 60 frames; after the fix of (2) it still moves 4 to 6 mm until 8.5 s. Not found: any shape or drawn size changing (0 in every tracked run) | (1) `play_check bend`, `still`; (2) GPU test `wokenstill`; (3) none: lab `collapse`, "settled by 10", fails on its tail (KI-14) | (1) and (2) fixed here, unconfirmed; (3) open |
| KI-4 | "When I break something it just disappears" | 24 Nov | Three: Firefox refused the shaders (no GPU world); the debris limit removes debris (default 10,000, a large collapse makes 50,000); 223 pieces of furniture counted as debris | `engine/gpu/test_wgsl.cjs`; `play_check blast`, `low`, `tiny`, `nogpu`, `nocreate` | fixed here for Firefox and the furniture; the limit is **by design** and said on screen; the default limit is open until a real-GPU report says what it can be |
| KI-5 | "Steel ball doesn't work" | 24 Nov | No GPU world (KI-4), or no room for a body | `play_check blast` (the ball flies and breaks), `nogpu` | fixed here, unconfirmed |
| KI-6 | A part is missing from the picture for 2 to 5 frames as it breaks off | found 24 Nov | The building's mesh waited, chunk by chunk, for the read-back with the debris, and a chunk meshed for one change showed a later one too. Now debris is drawn from the frame it is made in and nothing waits | `play_check blast`, `hz144`: 0 frames with less, or more, drawn than exists | fixed here (5 frames and 52.85 m3 before, 0 now), unconfirmed |
| KI-7 | A resting 514 t ball rises 3.8 mm and takes 0.17 m/s as the floor under it moves | found 24 Nov | Standing structure pushes what rests on it and is not pushed back within a step (not proven) | lab `qroofball`, energy gains: 0 | open |
| KI-8 | The weight of big loose bodies does not all reach the structure (66 t of 5,453 t sent) | found 24 Nov | A resting body's weight is booked at the standing brick within 4 m under its centre | none yet | open |
| KI-9 | The ball on the roof waits 1 to 6 s on each floor; on the page it could hang for good with nothing under it | found 24 Nov; 30 Nov | Its weight on loose pieces acts four times a second and on the structure once a second, and an overloaded floor fails a few joints a step. Its body is faceted, its weight worked out for a sphere: wedged by its corners (beyond the sphere's radius) it bore on nothing and stayed, 11.10 and 23.44 m down in two runs of `play_check benchball` on one build. Its bearing is now looked for out to the corners (1.3 r): no hang in three runs (24.72, 24.72, 30.35 m in 25 s); the lab's `qroofball` went 20.79 m with it and 26.05 m without, bearing on the structure at one or two points for seconds at a time | lab `qroofball`, `play_check benchball` (30 m in 25 s) | open: the limit is not met in the lab, nor in two of three runs on the page |
| KI-10 | Lab scenarios failing since 19 Nov | found 19 Nov | Each its own: docs/LAB.md, 19 and 30 Nov; docs/GPU.md, "Still to do". Rerun on 30 Nov after the structure's rules and the solver changed: `qglass` passes now; `qchimney` fails (13 pieces moving further than their speed allows, not settled by 15 s); `qoffice` fails on more than before (6 such pieces, 2 pieces and 2 crumbs thrown up, 6 energy gains; on 24 Nov: 4, 0, 1, 0). `complex`, `rubble`, `masonry`, `mixed`, `timber`, `city`, `debriscap` not rerun: their rows are of 19 Nov | lab `complex`, lab `qoffice`, lab `qchimney`, lab `qglass`, lab `rubble`, lab `masonry`, lab `mixed`, lab `timber`, lab `city`, lab `debriscap` | open; `qoffice` is worse than on 24 Nov and not explained |
| KI-11 | A worker that answers after 15 s could become the engine without the settings | found 24 Nov (in the code) | fixed by ending the worker | none (rule 2 not met) | fixed, **unguarded** |
| KI-12 | Nothing has been measured on a real GPU since 9 November | standing | The only GPU here is a software one | reports under `bench/` | open; needs the reporter's machine |
| KI-13 | The player-path check is not the same run to run: three runs of `play_check still` on one build had the structure busy until 13.3, 15.2 and 18.3 s; `play_check benchball` on one build went 11.10 and 23.44 m, and on the next 24.72, 24.72 and 30.35 m, the last with 3,869 pieces removed over the debris limit where the others removed 457 | found 30 Nov | Not known. The lab is the same run to run (`collapse --twice`); the player's path has the worker, the page's own pacing and read-backs that arrive in the order the browser resolves them | none: its limits are written to hold for every run | open |
| KI-14 | Lab `collapse` is not settled by 10 s: every piece is asleep at 8.7 s, 21 crumbs are awake at 9.2 s, 3 at 9.3 to 9.7 s, 1 of 21,120 at 10.0 s. On the build of 25 Nov it settled at 9.83 s | found 30 Nov | A crumb lodged by a piece that still moves may fall asleep only 2 s after the last piece near it has (the rule for a crumb flipping between two places, at quarter rate), and a 0.05 m3 piece rocks 4 to 6 mm until 8.5 s (KI-3 (3)). The limit has 0.17 s of margin on the old build. Not tried: stopping the piece's rocking. The limit is not loosened | lab `collapse`, settled by 10 | open |
| KI-15 | The checks of the player's path stood still for ever with no GPU (`play_check nogpu`) | found 30 Nov | The check's own 5 s wait, added that day, used a device that is not there. A fault of the check, not of the page | `play_check nogpu` itself | fixed |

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

State at the end of 30 November (software GPU; docs/STATUS.md has every row):

- Pass: the engine's 113 native tests; the GPU suite, 55 scenes; `play_check` blast, hz144, bend, still, low,
  noworker, tiny, nogpu, nocreate, lost, benchk; lab `ball` and 12 of the Quarter's 15 scenarios.
- Fail: lab `collapse` (KI-14), `qchimney` and `qoffice` (KI-10), `qroofball` (KI-9, KI-7);
  `play_check benchball` (KI-9: 30.35 m in its last run, and the page says its debris limit was reached).
- Still open and not worked on: KI-7, KI-8, KI-12. **Not published**: the page in the artifact is the build of
  25 November, because the numbers above are not all good.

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
