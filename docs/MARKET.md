# Shatterforge against the destruction engines on the market, and the plan to pass them

Written 30 November 2026. This is the goal the work is measured against; docs/STATUS.md shows the targets below
with the last measured value of each, so every iteration shows the gap. Sources are linked where a claim about
another engine is made. Where an engine publishes no number, that is said, and nothing is made up for it.

## What "better" means here

A destruction engine is better for a game if it is better on the axes the player or the developer feels. Six, each
with a measure:

| Axis | Measure |
| --- | --- |
| **1. Why it stands and why it falls** | Is a structure held up by a model of load (weight, moments, material strength), or by "is it still attached"? Measured against closed-form results. |
| **2. How it breaks** | At run time anywhere, or along pieces cut in advance? Does the same hit give the same break every time because it was authored so? |
| **3. Stability** | Things at rest stay at rest: no jitter, no pieces changing, no building that keeps working after it has settled. Measured in frames and counts, limit 0. |
| **4. Scale at frame rate** | Bodies and particles simulated at 60 steps a second on a named GPU or CPU. |
| **5. Honesty of the picture** | What exists is drawn, where it is; nothing vanishes; mass is conserved. Measured in m³ and frames. |
| **6. Reach** | Where it runs (browser, native, console), networking, tools for people who are not its author. |

## The field

| Engine or game | 1. What holds a structure up | 2. How it breaks | 4. Scale published | 6. Reach | Source |
| --- | --- | --- | --- | --- | --- |
| **Chaos Destruction** (Unreal Engine 5) | A cluster is one rigid body; a connection graph between its pieces carries "strain" values, and a connection breaks when a collision or a field applies an impulse over its limit. The documentation describes no analysis of load: a building stands while its pieces are connected to an anchored one. | Pre-fractured in the editor ("artists construct the simulation assets using pre-fractured geometry"). | No numbers in the documentation; a cache system replays heavy destruction. | Every Unreal platform; editor tools; widely used. | [Epic, Destruction overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/destruction-overview) |
| **NVIDIA Blast** with its stress solver | A support graph of chunks joined by bonds. The stress extension "simulates iteratively spreading forces across bonds", from gravity and from impacts, with limits in tension, compression and shear, and propagates linear and angular momentum. This is a load model, the nearest thing on the market to Shatterforge's. | Pre-fractured chunks, a hierarchy of them. | None published; cost is "linearly proportional" to the iterations allowed a frame. | A library (now in Omniverse); the game supplies physics and rendering. | [NVIDIA, Blast stress solver](https://nvidia-omniverse.github.io/PhysX/blast/docs/api/extensions/ext_stress.html) |
| **The Finals** (Embark) | Described as the Red Faction approach: buildings of hundreds of fractured parts with stress calculated in real time. The GDC 2024 session covers connection-graph construction, simulation performance, and replication of the debris' state. | Pre-fractured parts. Season 8 (September 2025) added collapsing structures that damage other buildings. | None published. | A shipped multiplayer game on PC and consoles; not an engine for sale. | [GMTK, How games do destruction](https://gmtk.substack.com/p/how-games-do-destruction), [GDC 2024 session](https://schedule.gdconf.com/session/engineering-mayhem-technical-deep-dive-into-environmental-destruction-in-the-finals/900179), [80.lv](https://80.lv/articles/the-finals-new-destruction-system-brings-realism-and-simply-epic-vibes) |
| **Red Faction: Guerrilla** (2009) | "Stress": each brick has a weight and a strength, bricks are grouped in layers, a layer whose strength is below the weight above it fails. The calculation takes time, so buildings fall with a delay. | Pre-built bricks. | Ran on a PlayStation 3. | Shipped game. | [GMTK](https://gmtk.substack.com/p/how-games-do-destruction) |
| **Teardown** (Tuxedo Labs) | Attachment only: "a building stays up as long as it's attached to the ground, so a single strand of voxels can hold up a massive structure." | At run time, anywhere, voxel by voxel; loose voxels become rigid bodies at once. | None published; SIMD and multithreading on the CPU. | PC and consoles; mods; multiplayer since March 2026, by replaying destruction commands deterministically on every machine. | [GMTK](https://gmtk.substack.com/p/how-games-do-destruction), [80.lv interview, 17 March 2026](https://80.lv/articles/teardown-developer-breaks-down-multiplayer-and-voxel-destruction-tech) |
| **Battlefield 6** (Frostbite) | Authored: part-based destruction with designed ruins and debris piles ("a war-torn battlefield, not a moon landscape"). No load model is described. | Parts with health states, swapped and spawned. | None published; 64 players, events prioritised and culled. | Shipped game. | [EA, How Battlefield 6 redefined destruction](https://www.ea.com/en/news/how-battlefield-6-redefined-destruction) |
| **Instruments of Destruction** (Radiangames) | "Structural" destruction by the lead tech artist of Red Faction: Guerrilla; the sources found give no technical description. | Panels that shatter on impact. | None published. | PC game. | [PC Gamer, 27 April 2021](https://pcgamer.com/red-faction-guerrillas-lead-tech-designer-reveals-a-smashing-new-destruction-sandbox) |
| **Physics engines in the browser** (Havok for Babylon.js, Rapier, Bullet and Jolt as WebAssembly) | Nothing: they are rigid-body engines. Destruction would be built on top. | Not their job. | Havok: "3000 entities running for me at 60fps in a single thread" (a forum user, March 2024, no hardware named). Bullet as WebAssembly: 19,200 bodies as 24 worlds in parallel on an i9-13900K (June 2024). | Any browser; CPU only. | [Babylon.js forum, Havok](https://forum.babylonjs.com/t/havok-physics-benchmark-multithreading-question/49009), [Babylon.js forum, Bullet](https://forum.babylonjs.com/t/processing-19-200-rigidbodies-with-wasm-threading/51187) |
| **webphysics** (a WebGPU rigid and soft body solver, AVBD) | Nothing: a solver. | Not its job. | None published; "an initial proof of concept", Chrome only. | Browser, GPU. | [github.com/jure/webphysics](https://github.com/jure/webphysics) |

What was not found, and so is not claimed: a published body count at a frame rate for Chaos, Blast, The Finals,
Teardown or Battlefield; how The Finals or Instruments of Destruction compute stress in detail; whether any of them
models bending moments, plastic hinges or material ductility. If a talk or paper says so, it was not found here.

## Where Shatterforge stands, axis by axis

Numbers are this repository's own, with the run named.

**1. Why it stands and falls: ahead of everything found, on paper.** A spring network of rigid cells with normal,
shear, bending and torsion stiffness per joint, solved for gravity, rubble and hits together, stepped in time
(generalised-alpha), with joints of steel, reinforced concrete and timber that yield and stay bent
(docs/STRUCTURE.md, docs/DYNAMIC.md). It is checked against closed forms: a cantilever's first period within 1%,
a load let go peaking at 1.88 of its rest deflection where theory says 2 less damping, a plastic hinge keeping
0.0065 rad where theory says 0.0067 (`cargo test --release dyn_`, native). Blast's stress solver is the only
other load model found that is documented, and it documents no moments or yielding. Chaos, Teardown and
Battlefield hold structures up by attachment or authoring.

**2. How it breaks: level with Teardown in freedom, ahead in materials.** Any brick is cut at run time by any
blast, ball or impact; five materials with their own strengths, ductility and crushing energy. Teardown cuts
anywhere too, in one kind of voxel with no strength model. The pre-fractured engines break the same way each time.

**3. Stability: behind. This is where it loses today.** Three reports from play on 30 November (a building that
bends and then is static again, performance, debris that keeps changing) and the open items of 24 November are
all stability. A shipped Chaos or Teardown scene at rest is at rest. docs/KNOWN_ISSUES.md is the list; the
targets below are its numbers.

**4. Scale: behind, and not measured where it matters.** The last real-GPU reports are of 8 and 9 November
(`bench/`, an NVIDIA Ampere card, quality low): 444 bodies and 5,600 particles at 60 steps a second, 4.3 ms of GPU
time a step. Havok in a browser runs 3,000 bodies at 60 frames a second on one CPU thread. Shatterforge's GPU
solver should carry tens of thousands; nothing measured says it does. Every timing since 9 November is the
software GPU, which says nothing about a real one.

**5. Honesty of the picture: about level, with known gaps.** Volume is conserved to 0.01 m³ in 7,944 in the
player-path checks; nothing is undrawn as it breaks off (0 frames in `play_check blast` and `hz144`, software
GPU, 1 December; 5 frames before 30 November); with the default debris
limit a large collapse removes four fifths of its debris (by setting, said on screen).

**6. Reach: far behind.** One browser family verified (Chrome; Firefox compiles the shaders, not run), no
networking, no editor, no API a second developer could use, one author. Unreal ships on everything with tools.

## The plan to pass them

The order is the order of what loses today. Each stage has a gate that is a number in docs/STATUS.md. A stage is
not done until its gate holds on a real GPU, not on the software one.

**Stage A. At rest means at rest (axis 3).** Gates:
- A cut building comes to rest and is not stepped again until something changes: 0 structure steps in the 10 s
  after it rests, for every case of `quarter::tests::a_cut_building_rests` (native).
- A resting piece of debris does not change: 0 shape changes, 0 drawn changes, under 1 mm of motion a frame, over
  600 frames (`play_check still`).
- Nothing undrawn for even one frame as it breaks off (`play_check`, hole before debris: 0 frames).
- No check in docs/KNOWN_ISSUES.md open for more than two iterations without a decision written next to it.

**Stage B. Scale on a real GPU (axis 4).** Gates, on the reporter's machine, benchmark K and J, default preset,
reports under `bench/`:
- 60 steps a second with 10,000 bodies and 50,000 particles awake (today: 444 and 5,600 measured, low preset).
- No frame over 33 ms during a collapse (p99 of frame time).
- The debris limit raised to what that GPU carries, so that K removes nothing.
This needs benchmark reports from a real machine after every change to the solver; without them the stage cannot
be judged at all.

**Stage C. The model nobody else has, made visible (axes 1 and 2).** Falling pieces that bend
(docs/DEFORM.md, stages 1 to 5), a hit that goes on through what it breaks, warning before a collapse (creak,
visible sag). Gates are in DEFORM.md. This is the stage that makes the difference a player can see against
Chaos and Teardown; it is third because nothing built on an unstable base survives.

**Stage D. Reach (axis 6).** An API for a second developer (`sf-engine` as a crate and an npm package with one
documented page of calls), Firefox and Safari run and checked, deterministic replay of destruction commands as
the base of multiplayer (the lab is already deterministic frame by frame; Teardown's multiplayer is built on
exactly that). Gates: the demo built by someone else from the documentation alone; the same 600 frames bit for
bit on two machines.

## What is unrealistic, said plainly

- Passing Unreal on reach (platforms, tools, people who know it) is not a goal a one-author engine can hold.
  The aim is a narrower one: the best structural destruction that runs in a browser, usable by someone else.
- "Outperform" on scale against native engines on the same GPU is unproven either way until stage B's reports
  exist. If the WebGPU solver cannot hold 10,000 awake bodies at 60 steps a second on a mid-range card, the plan
  changes, and that will be written here.
- Axis 1 is ahead only as long as it is right. A model that makes a building twitch is worse, for a player, than
  no model. That is why stage A is first.
