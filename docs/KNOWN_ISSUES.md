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
| KI-1 | "Instability: in engineering view building is bending but then engineering view for this building going off and it stays back to static" | 30 Nov (13 Nov: "upper storeys just fly in the air", a different cause, fixed then) | See "KI-1" below: four faults | `quarter::tests::a_cut_building_rests` (native); `play_check bend` | see below |
| KI-2 | "Performance feels worse" | 30 Nov | See "KI-2" below | `play_check bend` (work counted per frame); a benchmark report from the reporter's machine | see below |
| KI-3 | "When I break something debris start dancing, constantly changing its form" | 30 Nov | See "KI-3" below | `play_check still` | see below |
| KI-4 | "When I break something it just disappears" | 24 Nov | Three: Firefox refused the shaders (no GPU world); the debris limit removes debris (default 10,000, a large collapse makes 50,000); 223 pieces of furniture counted as debris | `engine/gpu/test_wgsl.cjs`; `play_check blast`, `low`, `tiny`, `nogpu`, `nocreate` | fixed here for Firefox and the furniture; the limit is **by design** and said on screen; the default limit is open until a real-GPU report says what it can be |
| KI-5 | "Steel ball doesn't work" | 24 Nov | No GPU world (KI-4), or no room for a body | `play_check blast` (the ball flies and breaks), `nogpu` | fixed here, unconfirmed |
| KI-6 | A part is missing from the picture for 2 to 5 frames as it breaks off | found 24 Nov | A chunk re-meshed for one break shows a later break too, before that one's debris is read back | `play_check hz144`: hole before its debris, limit 0 frames | open |
| KI-7 | A resting 514 t ball rises 3.8 mm and takes 0.17 m/s as the floor under it moves | found 24 Nov | Standing structure pushes what rests on it and is not pushed back within a step (not proven) | lab `qroofball`, energy gains: 0 | open |
| KI-8 | The weight of big loose bodies does not all reach the structure (66 t of 5,453 t sent) | found 24 Nov | A resting body's weight is booked at the standing brick within 4 m under its centre | none yet | open |
| KI-9 | The ball on the roof waits 1 to 6 s on each floor; it bears on things up to 1.5 m from its sphere | found 24 Nov | Its weight on loose pieces acts four times a second; its body is faceted, its weight worked out for a sphere | lab `qroofball`, `play_check benchball` (30 m) | open (the limit is met; the mechanism is an allowance) |
| KI-10 | Lab scenarios failing since 19 Nov: `complex`, `qoffice`, `qchimney`, `qglass`, `rubble`, `masonry`, `mixed`, `timber`, `city`, `debriscap` | found 19 Nov | Each its own: docs/LAB.md, 19 Nov; docs/GPU.md, "Still to do" | the scenarios themselves | open |
| KI-11 | A worker that answers after 15 s could become the engine without the settings | found 24 Nov (in the code) | fixed by ending the worker | none (rule 2 not met) | fixed, **unguarded** |
| KI-12 | Nothing has been measured on a real GPU since 9 November | standing | The only GPU here is a software one | reports under `bench/` | open; needs the reporter's machine |

## KI-1, KI-2, KI-3: what was found on 30 November

To be completed with the numbers of this round (see docs/LAB.md, 30 November).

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
