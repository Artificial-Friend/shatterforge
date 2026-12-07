# The guide to the faults of the 7 December video

Written 7 December 2026, before any fix. The faults are those listed in docs/KNOWN_ISSUES.md ("7 December: the
reporter's video"). The reporter asked for one fault at a time, the next one started only when the one before is
confirmed. This file is the order, and for each fault: what is seen, the number that says it is there, what could
cause it and the measurement that tells the causes apart, the guard, and what "confirmed" needs.

## The rules of the round

1. **One fault in hand.** No code for fault N+1 while fault N is not confirmed. Things noticed on the way are
   written into KNOWN_ISSUES, not fixed.
2. **The order of work on a fault**: reproduce it in numbers on the player's page (a `play_check` case that fails
   on the build of the video) -> find the cause by measurement -> one change -> the guard passes -> the checks that
   cover the change (CLAUDE.md, rule 1) -> pictures from the guard -> publish that one fix -> stop.
3. **Confirmed means the reporter, on their machine** (CLAUDE.md, rule 9). The guards on the software GPU passed
   twice while the fault was there on the real one, so a pass here is "fixed here" and no more. Each fault
   therefore ends in one published build and a wait. If a lighter rule is wanted (go on when the guard passes
   here), the reporter says so and this line changes.
4. **What a cycle costs here**: the software GPU takes 1.5 to 4 s a step, so a 70 s case is 1 to 2 hours and the
   lab's quick suite about 5 hours. On the reporter's machine with a real GPU the same checks take minutes; this
   guide is written so that it can be followed there (Claude Code locally) as well as here.
5. Before any run longer than a minute: a 30 s run that shows it measures what it is meant to.

## What the video's own readout says (crops at native size; the reporter's GPU)

| Video | Worst joint | Sag, moving | Failed joints | Awake bodies / crumbs moving | Last structure round |
| --- | --- | --- | --- | --- | --- |
| 30 s | 77% | 51.6 mm, at rest | 878 | 24 / 142 | 1 failure |
| 37 s | 139% | 174.8 mm, 1,621 mm/s | 897 | 53 / 1,393 | 1 failure |
| 44 s | 101% | 26.9 mm, 242 mm/s | 906 | 16 / 1,222 | 2 failures |
| 53 s | 83% | 29.5 mm, at rest | 909 | 3 / 282 | 1 failure |

Also: GPU 2.6 to 8.7 ms a step; main thread: render 7.3 to 9.0 ms, frame js 9.4 to 11.6 ms, read wait 31 to
43 ms; 60 steps a second until 58 s, 45 at 66 s (time x0.97); "rubble on its floors" 4 to 7 t; flicker check
0 vanished, 0 jumps. Lilac in the engineer's view is `VIEW_FREE`: what has left the structure
(`engine/web/draw.js`).

Not known: that the video is of version 9. Nothing in the readout differs between versions 8 and 9. The reporter
can settle it by reloading the page before the next recording; a build stamp in the readout is part of fault 0.

## Fault 0. The guards do not see what the reporter sees (first, because every later fault needs it)

- Seen: `play_check bend` and `still` pass on the build; the video shows the faults.
- Work: a case `hall3` that does what the video does to the market hall (the first building; the arcade of 59 to 80 s is the aqueduct) (the cuts of 2 to 25 s in order and
  place, then 30 s of waiting), and reads each frame: failed joints, worst joint, sag and its speed, bricks whose
  colour changed, awake bodies, crumbs moving, and the largest loose body with what holds it up.
- It is there when: on build afe2500 the case shows, after the last cut, failures in more than 3 structure rounds
  spread over more than 10 s, or bricks changing colour in a second in which no joint failed and nothing moved.
- Also: a build stamp (commit and date) in the readout, so a recording says what it is of.
- If the case cannot be made to show it on the software GPU: that is written down, and the case goes to the
  reporter's machine (`node game/lab/play_check.cjs hall3` there, real GPU).
- Confirmed when: the case fails here on afe2500 for the same reason as in the video. (No publish needed.)

## Fault 1. The building works, rests, and works again (KI-1, second report; video 26 to 55 s and 8 to 17 s)

- Reporter: "in engineering view building is bending but then engineering view for this building going off and it
  stays back to static."
- The number: after the last cut the structure fails one or two joints a round for 23 s or more (878 to 909), the
  worst joint goes 77, 139, 101, 83%, and it is "at rest" in between. Limit: once at rest (no failure, sag speed
  under 1 mm/s for 2 s) no joint fails and no brick changes colour until something new hits it.
- Causes to tell apart:
  a. The load on it keeps changing: rubble and loose parts lying on it creep or are re-weighed each second
     ("one round a second carries the rubble's weight"). Measure: the rubble load per floor per round; if failures
     follow changes in it, this is it. Then the fault is in what lies on it (fault 2 or 3), or in re-weighing.
  b. It is really failing slowly: each failure moves load to the next joint, which fails a round later, and a
     round is a second. Measure: run the rounds to the end at once with the load frozen; if the same joints fail in
     the same order, the collapse is right and too slow, and the fix is rounds that go on while joints fail.
  c. Rest is declared too early (the 2 s rule) while a joint is above 100%. Measure: worst joint at each "rest".
- Guard: `hall3` with the limit above; native test of the engine if (b) or (c).
- Regression set: `cargo test --release`, `play_check blast bend still hall3`, lab `collapse`, `qballhall`, `qmill`, `quarter`.

## Fault 2. A loose part that stays up (video 26 to 55 s, 59 to 80 s, 16 to 25 s)

Three sights, taken as one family until measured otherwise:
- the market hall's upper storey, loose from 26 s, stands on its own legs and a stump for 29 s (while the structure
  reports only 4 to 7 t of rubble on its floors: the storey's weight is not on the structure);
- arch pieces of the arcade in the air joined to nothing (70 to 72 s), a pier leaning on a few blocks;
- a slab as one body tens of metres long, leaning, its end in the ground (16 to 25 s).
- Causes to tell apart:
  a. A loose part is one rigid body and breaks only on impact: standing or leaning, nothing breaks it. Measure:
     in `hall3`, the largest loose body's mass, shape count, the forces on its contacts against what its own
     members can carry. Fix direction: a loose part keeps being judged as structure (docs/DEFORM.md, stage C of
     docs/MARKET.md), at least "break where its own weight exceeds the joint".
  b. A sleeping body does not wake when what it rests on is removed (by a cut, by crushing, or by the debris
     limit: the arcade pieces hang after "pieces removed" begins). Measure: a GPU scene, a block asleep on a
     block that is deleted; it must fall within a frame.
  c. The slab's end in the ground: the body's collision shape is not what is drawn, or it is pushed through.
     Measure: its boxes against the ground plane in the trace.
- Guard: GPU scenes for (b) and (c); `hall3` and an arcade case for (a): no loose body stands for more than 3 s
  on contacts that carry more than its members' strength.
- This is the largest piece of work in the list (a) and may need stages of its own.

## Fault 3. Debris that does not come to rest (KI-3, second report)

- Reporter: "when I break something debris start dancing constantly changing its form."
- The number: with the picture still, 3 to 53 bodies awake and 142 to 1,393 crumbs "moving" for 25 s. Limit: 10 s
  after the last break, 0 awake, 0 moving, 0 shapes changed.
- **Not yet seen by me in the frames**: rubble changing shape. From 36.5 to 39 s it is the same in every frame.
  The reporter is asked for the second of the video where it shows, or a new recording from near.
- Causes to tell apart: (a) it is fault 1 and 2 (things keep falling onto the heap, so it is never left alone);
  measure after those are fixed. (b) crumbs counted as moving that are not (a read-out fault). (c) pieces on a
  heap really creeping (docs/GPU.md, "small piece creep"; KI-16). (d) meshes of resting pieces rebuilt.
- Guard: `play_check still` on the `hall3` sequence, from near, with the limit above.

## Fault 4. Rubble taken away while it is looked at (video 58 s on)

- Seen: "243 pieces of debris removed", 2,066 by 70 s, with the limit at 4,000 kept.
- The number: pieces removed inside the player's view. Limit: 0.
- Work: remove only what is asleep, far and out of view, oldest first; and set the default limit from what the
  machine carries (the GPU step is 2.6 to 8.7 ms at 941 bodies: there is room). Needs benchmark K and J reports.
- Guard: `play_check benchk` with "removed in view" read out.

## Fault 5. Frame rate (KI-2; video: 120 fps at the start, 45 at 70 s)

- The number: at 941 bodies, 45 fps and 45 steps a second. The GPU step is under 9 ms; the main thread is
  render 7 to 9 ms and frame js 9 to 12 ms, and the read-back waits 31 to 43 ms.
- So the first suspect is the page's drawing and JavaScript, not the solver. Measure on the reporter's machine:
  benchmark K and J reports (never received), and a performance profile of 10 s at the bad moment.
- This cannot be worked on from the software GPU at all. It is done on the reporter's machine or not at all.
- Gate: docs/MARKET.md, stage B.

## Order

0 -> 1 -> 2b, 2c (small) -> 3 -> 4 -> 2a (large) -> 5. Fault 1 first after the reproduction because it is the
reporter's first and oldest; 2a late because it is the largest; 5 last because it needs the reporter's machine.
The order changes only with a reason written here.

## Asked of the reporter

1. The second in the video where debris "dances", or a new recording of it from near.
2. At a bad moment, key I (the full state, to copy) pasted here.
3. Benchmark K and J, then Copy, pasted here.
4. Whether "confirmed" is you on your machine (rule 3 above) or the guard passing here.

## State

| Fault | State | Date |
| --- | --- | --- |
| 0 | **reproduced here** (software GPU, `play_check hall3`, 3,300 frames, `lab-results/play_hall3.json`, pictures `lab-results/shots/hall3_*.jpg`). Cuts at 2, 7, 13 and 20 s. All debris asleep from second 26. From 26 to 41 s nothing in the picture moves and the structure runs 3 to 9 jobs a second, the whole upper storey yellow and orange in the engineer's view; at 42 s it comes down (137 bodies awake), 22 s after the last cut, and from 45 s the storey and roof stand on the rubble as one loose body to the end of the run (55 s). The same as the video's 26 to 55 s. Also in the record of `play_check bend` of 1 December, which passed: one cut at 2 s, debris asleep by second 7, structure working until 24.7 s. Still to do for fault 0: the build stamp in the readout (a page change; it goes out with fault 1's fix) | 7 Dec |
| 1 | **in hand: second fix under check, nothing published.** Cause (native, `quarter::tests::a_cut_building_rests`, 11 cut buildings, no GPU): the wear rule. A joint above its sustained share (75% of strength; timber 70%) wears for up to 8 s and then fails; the building stands still while it does, then works again. With wear on the clock the longest wait at rest before more work was 0.5 to 7.8 s in 10 of the 11 cases, and the work went on until up to 59.2 s (market hall, 3 columns out: at rest at 2.3 s, a wait of 7.8 s, busy until 20.5 s). **First fix, wear off in the game: refused.** Natively every case rested once, but 6 of the 11 stood at 0.999 of their strength; on the page (software GPU) `play_check hall3` rested at 26.1 s and stayed (before: work from 26 to 41 s, down at 42 s) and `bend` was busy until 7.6 s (before 24.7 s), but the lab's `qglass` failed where it had passed (roof fall 0.3 m, limit >= 1; 4 energy gains) and `qchimney`'s roof fell 3.57 m where it had fallen 10 m: buildings that should come down stood. Also measured and refused: wear 1,000 times faster (rests once, but everything above the share fails together: office with 6 columns out 3,966 joints failed for 76); skipping the wait after 1 quiet step (the same office: 3,255). **Second fix, in the engine: the wait is skipped** (`Sim::wear_jump`): while the structure moves or fails, wear follows the clock; after 3 quiet structure steps the wear of the step is the time to the next wearing joint's softening step or failure. The same joints wear in the same order. Native, the 11 cases: longest wait 0.1 s; joints failed the same as on the clock in 10 (villa, 3 columns out: 1,515 for 1,373, down either way); busy until 3.3, 10.6, 1.7, 29.9, 3.8, 3.4, 16.6, 3.7, 4.4, 1.7, 0.6 s (on the clock 10.6, 35.3, 5.9, 59.2, 20.5, 12.6, 43.7, 4.2, 7.7, 3.8, 0.6). The guard is two-sided: no wait over 0.5 s at rest before more work (fails on the clock, `SF_WEAR=clock`), and the joints failed within 15% of the clock's. `cargo test --release`: 12 and 101 pass. Page and lab checks running (`lab-results/r08/`). Found on the way, not touched: with the 1-step skip the office, largely down, kept moving 0.1 mm to and fro with no failures from 30 s to the end of the run (100 s): a structure that does not come to rest by itself | 7 Dec |
| 2 | waits for 1 | |
| 3 | waits | |
| 4 | waits | |
| 5 | waits for reports from the reporter's machine | |
