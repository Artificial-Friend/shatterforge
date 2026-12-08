// The game as a player has it, checked: node game/lab/play_check.cjs [case ...]   (default: blast nogpu)
//   blast     default settings: a 0.7 m blast, a 1.2 m blast, then the ball, from where the player starts
//   low       the same with the settings a player on the Low preset has saved (and the debris budget: furniture
//             that has not been touched is not debris)
//   hz144     the same on a 144 Hz screen (more frames than steps)
//   noworker  the same with no Worker (the engine inline in the page)
//   nogpu     no WebGPU: the page must say so in play, on screen
//   nocreate  the shaders refused (as Firefox's compiler refused them until 24 Nov): the page must say so
//   lost      the GPU device lost in play: the page must say so
// The page runs its own loop, worker, settings and budgets on a virtual clock (game/lab/play_harness.js), on the
// software GPU. SF_NODE_MODULES: a node_modules folder with three; Playwright installed. One case at a time: two
// headless browsers with this page do not fit in 4 GB.
//
// Why (24 Nov): the user's report, "when I break something it just disappears and the steel ball doesn't work".
// Every check until then ran the lab (engine inline, no debris limit, fresh settings) or looked at one thing
// (page_check). None asked of the player's page: is what left the building still there, drawn, some seconds later;
// did the ball fly; and when the GPU world is not there, does the page say so. What each case showed before the
// fixes is in docs/LAB.md, "The player's page".
const { chromium } = require(process.env.PW || 'playwright'); const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..'), out = path.join(root, 'lab-results');
// What exists is drawn, in every frame: a hole does not show before its debris, nor debris over the place it has
// not left yet. Limit 0 frames either way since 30 Nov (KI-6). It was 2 x (read-back lag + 1) frames for a hole
// before its debris, measured 2 frames at 60 Hz and 5 at 144 Hz, 52.85 m3 once: the building's mesh waited for the
// read-back that showed the debris. Debris is now drawn from the frame it is made in (draw.js bornDebris).
const holeFrames = (cfg) => 2 * (cfg.readLag + 1);
const LOW = { phys: 'low', gfx: 'low', debris: 1500, crumbs: 64, rubble: 16, substeps: 6, colors: 10, gShadows: 0, gMap: 0, gPx: 1 };
const acts = (k) => [{ f: Math.round(300 * k), code: 'setRadius(0.7); doBlast();' }, { f: Math.round(420 * k), code: 'setRadius(1.2); doBlast();' }, { f: Math.round(560 * k), code: "setRadius('ball'); fireBall();" }];
const CASES = {
  blast: { cfg: { script: acts(1), stopAt: 760 }, expect: 'play' },
  low: { cfg: { script: acts(1), stopAt: 760, saved: LOW }, expect: 'play', budget: 1500 },
  hz144: { cfg: { script: acts(2.4), stopAt: 1820, hz: 144, every: 24, jobLag: 4, readLag: 4 }, expect: 'play' },
  noworker: { cfg: { script: acts(1), stopAt: 760, noWorker: 1 }, expect: 'play', worker: false },
  nogpu: { cfg: { script: [{ f: 40, code: 'setRadius(1.2); doBlast();' }, { f: 80, code: "setRadius('ball'); fireBall();" }], stopAt: 140, noGpu: 1 }, expect: 'said', key: 'gpu' },
  nocreate: { cfg: { script: [{ f: 40, code: 'setRadius(1.2); doBlast();' }], stopAt: 100, failCompile: 1 }, expect: 'said', key: 'gpu' },
  // a saved limit of 250 pieces of debris (the slider's least): the page must say that it removes debris
  tiny: { cfg: { script: [300, 340, 380].map(f => ({ f, code: 'setRadius(2.5); doBlast();' })), stopAt: 520, saved: { debris: 250 } }, expect: 'said', key: 'budget' },
  // the page's benchmarks through their own start (the key sets 'sf-bench' and reloads; the page starts it):
  // J, the 514 t ball on the office roof, to its end. Limits, set before its first run: the ball at least 30 m
  // down in 1,500 steps (as lab qroofball), volume lost under 2% of the building, no banner
  benchball: { cfg: { script: [], stopAt: +(process.env.SF_STOP || 1500), every: 30, bench: 'ball' }, expect: 'bench', down: 30 },
  // K, the collapse: that it starts (90 steps)
  benchk: { cfg: { script: [], stopAt: 90, every: 30, bench: '1' }, expect: 'bench' },
  // a building cut, then left alone (30 Nov; docs/KNOWN_ISSUES.md KI-1, KI-2): six ground columns of the market
  // hall shot out with the engineer's view on, 70 s. Limits, written with the case:
  //   - a chunk's mesh never waits, awake or asleep (on the build of 25 Nov the view stood still while the world slept);
  //   - in the last 10 s the structure is not moving and not wearing, and the page does nothing for it: no view
  //     written, no chunk meshed, and no structure job but the one a second that carries the rubble's weight;
  //   - nothing lying still changes: no shape, no drawn size, no move over 2 mm in a frame, in those 10 s.
  bend: { cfg: { script: [{ f: 30, code: "{ const el = $('s-view'); el.value = 1; el.dispatchEvent(new Event('input')); }" }, { f: 120, code: "for (const c of [[-9, -8.5], [-9, -2.5], [-9, 3.5], [-6, -11.625], [-3, -11.625], [-3, -8.5]]) for (const y of [0.9, 2.2]) jobs.blast.push({ op: 'blast', x: c[0], y, z: c[1], r: 0.9, ctx: { d: [0, 0, 1], t0: performance.now() } }); pump();" }], stopAt: 4200, every: 60, track: 1 }, expect: 'track', quiet: 600, shots: { frames: [110, 135, 160, 220, 400, 900, 1500, 4190], cam: [-32, 14, -30, -2, 6, -2] } },
  // what the player does, then watching (KI-3, "debris dancing, constantly changing its form"): two blasts at what
  // he looks at, the ball three times by 9 s, 60 s in all. In the last 10 s everything is asleep and nothing lying
  // still changes (as above). (60 s, not 25: a joint the last ball left wearing fails up to 8 s later, sim.rs
  // WEAR_MAX_S, and what it drops takes 3 s to settle: one run of 25 s had 35 pieces and 729 crumbs awake at 16 s.)
  // hall3 (7 Dec, docs/FIX_GUIDE.md, fault 0): what the reporter's video of 7 December does to the market hall, as
  // near as the picture tells: the south-east corner cut in four goes over 18 s (arcade piers, then the frame's
  // columns behind them, low and high), the engineer's view on, then 35 s of waiting. Not a guard yet: it is here
  // to show, on the player's page, the structure failing a joint or two a round long after the last cut
  // (the video: 878 to 909 failed joints over 23 s, worst joint 77, 139, 101, 83%). HALL3_STOP shortens it.
  hall3: { cfg: { script: [{ f: 30, code: "{ const el = $('s-view'); el.value = 1; el.dispatchEvent(new Event('input')); }" }]
    // (HALL3_PARAM=id=v: an engine parameter set at frame 31, for trials: 23=6 is Sim::wear_lapse)
    .concat(process.env.HALL3_PARAM ? [{ f: 31, code: `setParam(${process.env.HALL3_PARAM.split('=').join(', ')});` }] : [])
    .concat([[120, [[9, -11.625], [6, -11.625]]], [420, [[3, -11.625], [9, -8.5]]], [780, [[9, -2.5], [6, -8.5]]], [1200, [[3, -8.5], [9, 3.5]]]].map(([f, cs]) => ({ f, code: `for (const c of ${JSON.stringify(cs)}) for (const y of [0.9, 2.2]) jobs.blast.push({ op: 'blast', x: c[0], y, z: c[1], r: 0.9, ctx: { d: [0, 0, 1], t0: performance.now() } }); pump();` }))),
    stopAt: +(process.env.HALL3_STOP || 3300), every: 60, track: 1 }, expect: 'track', quiet: 600, shots: { frames: [110, 400, 760, 1180, 1500, 2100, 2700, 3290], cam: [32, 14, -30, 2, 6, -2] } },
  // (8 Dec, the reporter's second video, 77 to 121 s: steel balls into the temple, one every few seconds. Eight balls
  // of 1.5 m at 40 m/s (the video's: "steel ball 1.50 m at 40 m/s"; over 10 t, so ballWeights acts on them) from outside its long side, at three heights and four places along it; then 10 s of waiting.
  // Not a guard yet: for recording the engine's jobs, SF_JOBLOG=1, and game/lab/replay.cjs.)
  temple8: { cfg: { script: [{ f: 30, code: "{ const el = $('s-view'); el.value = 1; el.dispatchEvent(new Event('input')); }" }]
    .concat([[1.25, 4.0], [-2.5, 3.0], [4.5, 5.0], [0, 2.5], [-5, 4.5], [2.5, 3.5], [-1, 5.5], [6, 3.0]].map(([z, y], k) => ({ f: 120 + 240 * k, code: `{ const c = quarterAt('temple', 16, ${y}, ${z}), d = quarterDir('temple', -1, 0, 0); throwBall(c, 0.75, d.map(q => q * 40)); }` }))),
    stopAt: +(process.env.TEMPLE_STOP || 2640), every: 60, track: 1 }, expect: 'track', quiet: 600 },
  still: { cfg: { script: [{ f: 120, code: 'setRadius(1.2); doBlast();' }, { f: 200, code: 'setRadius(1.2); doBlast();' }, { f: 300, code: "setRadius('ball'); fireBall();" }, { f: 420, code: 'fireBall();' }, { f: 540, code: 'fireBall();' }], stopAt: 3600, every: 60, track: 1 }, expect: 'track', quiet: 600, asleep: true, shots: { frames: [110, 130, 210, 320, 440, 560, 700, 3590], cam: [34, 9, -34, 4, 5, -6] } },
  lost: { cfg: { script: [{ f: 200, code: 'dev.destroy();' }, { f: 230, code: 'setRadius(1.2); doBlast();' }], stopAt: 300 }, expect: 'said', key: 'lost' },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['blast', 'nogpu'];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const html = path.join(out, 'play_page.html');
  fs.writeFileSync(html, '<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0">' + fs.readFileSync(process.env.SF_HTML || path.join(root, 'dist/tower.html'), 'utf8') + '</body></html>');
  let threeJs; try { threeJs = fs.readFileSync(require.resolve('three/build/three.min.js'), 'utf8'); } catch (e) { threeJs = fs.readFileSync(path.join(process.env.SF_NODE_MODULES || '', 'three/build/three.min.js'), 'utf8'); }
  let failed = false;
  for (const name of names) {
    const cs = CASES[name]; if (!cs) { console.log(`FAIL play ${name}: no such case`); failed = true; continue; }
    const cfg = { fast: 1, noRender: 1, jobLag: 2, readLag: 2, every: 10, ...cs.cfg, ...(process.env.SF_JOBLOG ? { jobLog: 1 } : {}) };
    const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan'] });
    // (SF_SHOTS=1: pictures at the frames a case names, from its camera, into lab-results/shots/; looked at by a person)
    const shots = process.env.SF_SHOTS && cs.shots ? cs.shots : null; if (shots) { cfg.shots = shots.frames; cfg.shotCam = shots.cam; }
    const p = await b.newPage({ viewport: shots ? { width: 960, height: 600 } : { width: 400, height: 250 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/three.min.js', r => r.fulfill({ body: threeJs, contentType: 'text/javascript' }));
    await p.addInitScript(([c]) => { window.__HCFG = c; if (c.bench) localStorage.setItem('sf-bench', c.bench); if (c.saved) localStorage.setItem('sf-settings', JSON.stringify(c.saved)); }, [cfg]);
    await p.addInitScript({ path: path.join(__dirname, 'play_harness.js') });
    if (process.env.SF_DBG) { p.on('console', m => { if (m.type() === 'warning') console.log(`[${name}] ${m.text()}`); }); await p.addInitScript(() => { window.__dbg = true; }); }
    let res = { case: name, pass: false, why: [] };
    try {
      await p.goto('file://' + html);
      for (let i = 0; i < 600; i++) { await new Promise(r => setTimeout(r, 1000)); if (await p.evaluate(() => !$('go').disabled)) break; }
      const start = await p.evaluate(() => ({ gpu: !!gpu, worker: !!worker, warn: $('warn').textContent, debrisMax, selfTest: health.selfTest }));
      if (cfg.bench) {   // (started by the page; the harness takes the clock once the ball is down or the cuts are made)
        for (let i = 0; i < 900; i++) { await new Promise(r => setTimeout(r, 1000)); if (await p.evaluate(() => BENCH.phase === 'collapse' || !BENCH.on && $('bench-out').textContent.length > 0)) break; }
        await p.evaluate(() => { window.__b0 = { phase: BENCH.phase, kind: BENCH.kind, at: BENCH.ballAt, y: BENCH.kind === 'ball' ? benchBallY() : 0 }; __H.install(); });
      } else
      {
        // (SF_PROFILE=1: Chrome's sampling profiler over the run, main thread; the functions by their own time go to
        // lab-results/play_<case>_profile.txt. On the software GPU the WebGPU calls' own times are not a real GPU's;
        // the page's JavaScript is the page's JavaScript.)
        if (process.env.SF_PROFILE) { res.cdp = await p.context().newCDPSession(p); await res.cdp.send('Profiler.enable'); await res.cdp.send('Profiler.setSamplingInterval', { interval: +(process.env.SF_PROFILE_US || 2000) }); await res.cdp.send('Profiler.start'); }
        await p.evaluate(() => { __H.install(); $('go').click(); locked = true; });
      }
      for (let i = 0; i < 4000; i++) { await new Promise(r => setTimeout(r, 2000)); if (await p.evaluate(() => __H.done)) break; }
      const end = await p.evaluate(() => ({ done: __H.done, samples: __H.samples, log: __H.log, state: diagnosis(), moved: [...debrisBorn].filter(([b, f]) => !f.orig).slice(0, 5).map(([b, f]) => [b, f.p.map(x => +x.toFixed(1)), lastBodies ? [0, 1, 2].map(k => +lastBodies[(b - 1) * 7 + k].toFixed(1)) : null, (gpu.bodyShapes.get(b) || []).length, Math.round(gpu.bodies[b - 1].mass)]), deficit: __H.def || null, surplus: __H.sur || null, alert: $('alert').hidden ? '' : $('alert').textContent, hud: $('hud').textContent.slice(0, 400) }));
      if (res.cdp) {
        const { profile } = await res.cdp.send('Profiler.stop'); delete res.cdp;
        const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n])); let total = 0;
        const dts = profile.timeDeltas || [];
        profile.samples.forEach((id, k) => { const n = byId.get(id), f = n.callFrame, key = `${f.functionName || '(anonymous)'} :${f.lineNumber + 1}${f.url && !f.url.startsWith('file:') ? ' ' + f.url.split('/').pop() : ''}`; const d = (dts[k] || 0) / 1000; self.set(key, (self.get(key) || 0) + d); total += d; });
        const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 60);
        fs.writeFileSync(path.join(out, `play_${name}_profile.txt`), `total ${total.toFixed(0)} ms sampled\n` + top.map(([k, v]) => `${v.toFixed(0).padStart(8)} ms ${(100 * v / total).toFixed(1).padStart(5)}%  ${k}`).join('\n') + '\n');
      }
      if (process.env.SF_JOBLOG) { const jl = await p.evaluate(() => JSON.stringify(__H.jobs || [])); fs.writeFileSync(path.join(out, `play_${name}_jobs.json`), jl); }
      if (shots) { const sh = await p.evaluate(() => __H.shots || {}); fs.mkdirSync(path.join(out, 'shots'), { recursive: true }); for (const k in sh) fs.writeFileSync(path.join(out, 'shots', `${name}_${String(k).padStart(4, '0')}.jpg`), Buffer.from(sh[k].split(',')[1], 'base64')); }
      const S = end.samples, last = S[S.length - 1] || {}, why = res.why, tot = (x) => x.stat + x.bod + x.par, drawn = (x) => x.statDrawn + x.drawnB + x.drawnP;
      const need = (ok, text) => { if (!ok) why.push(text); };
      need(end.done, 'the run did not end'); need(!errs.length, 'page errors: ' + errs.slice(0, 2).join(' | ')); need(!end.log.length, 'harness log: ' + end.log.slice(0, 3).join(' | '));
      if (cs.expect === 'play') {
        const T0 = S.length ? tot(S[0]) : 0, a = cs.cfg.script.map(s => s.f), at = (f) => S.filter(x => x.f <= f).pop() || S[0];
        const before = at(a[0] - 1), mid = at(a[2] - 1);
        // nothing lost: structure + pieces + crumbs is what it was, at every sample, and nothing was removed
        const worst = Math.max(...S.map(x => Math.abs(tot(x) - T0)));
        // drawn is what exists: at the end, and never behind for two samples running
        let behind = 0, run = 0; const behindAt = []; for (const x of S) { const off = Math.abs(drawn(x) - tot(x)) > 0.05; run = off ? run + 1 : 0; behind = Math.max(behind, run); if (off) behindAt.push([x.f, +(drawn(x) - tot(x)).toFixed(2), x.pendCh, x.busy, x.read]); }
        const ballMoved = last.ballP && S.find(x => x.ballP) ? Math.hypot(...last.ballP.map((v, k) => v - S.find(x => x.ballP).ballP[k])) : 0;
        Object.assign(res, { gpu: start.gpu, worker: start.worker, self_test: start.selfTest, total_m3: +T0.toFixed(2), worst_change_m3: +worst.toFixed(3), left_structure_m3: +(before.stat - last.stat).toFixed(2), pieces_and_crumbs_m3: +((last.bod + last.par) - (before.bod + before.par)).toFixed(2), drawn_end_m3: +drawn(last).toFixed(2), exists_end_m3: +tot(last).toFixed(2), hole_before_debris: end.deficit, debris_over_its_place: end.surplus, moved_at_rest: end.moved, removed: { budget: last.capped, far: last.pFar + last.bFar, crushed: last.pCrushed, dust: last.dust, lost: last.lost }, ball: { live: last.balls, moved_m: +ballMoved.toFixed(1), look_ahead: last.punch, broke_m3: +(mid.stat - last.stat).toFixed(2) }, debris_counted_at_rest: before.dLive, issues: last.issues, steps: last.steps, frames: last.f });
        need(start.gpu, 'no GPU world: ' + start.warn); need(start.worker === (cs.worker !== false), `engine ${start.worker ? 'in a worker' : 'inline'}`);
        need(start.selfTest && start.selfTest.ok, 'the GPU self-check failed: ' + JSON.stringify(start.selfTest));
        need(worst < 0.05, `volume changed by ${worst.toFixed(3)} m3`);
        need(before.stat - last.stat > 1, `only ${(before.stat - last.stat).toFixed(2)} m3 left the structure`);
        need(Math.abs(drawn(last) - tot(last)) < 0.02, `drawn ${drawn(last).toFixed(2)} m3 of ${tot(last).toFixed(2)}`); need(end.deficit && end.deficit.longest === 0, `less drawn than exists for ${end.deficit ? end.deficit.longest : '?'} frames running, ${end.deficit ? (-end.deficit.worst).toFixed(2) : '?'} m3 at the worst (at frame ${end.deficit ? end.deficit.at : '?'}; limit 0: KI-6)`); need(end.surplus && end.surplus.longest === 0, `more drawn than exists for ${end.surplus ? end.surplus.longest : '?'} frames running, ${end.surplus ? end.surplus.worst.toFixed(2) : '?'} m3 at the worst (limit 0)`);
        need(last.capped + last.pFar + last.bFar + last.pCrushed + last.dust + last.lost === 0, 'debris removed: ' + JSON.stringify(res.removed));
        need(last.balls === 1 && ballMoved > 5, `the ball: ${last.balls} live, moved ${ballMoved.toFixed(1)} m`); need(last.punch[0] > 0 && mid.stat - last.stat > 0.05, `the ball broke ${(mid.stat - last.stat).toFixed(2)} m3 (look-ahead ${last.punch})`);
        // (the Quarter has 223 pieces of furniture. Before the fix all of them counted, from the first frame. Those
        // that have moved over half a metre by themselves as the level settles count, by the rule: 39 on 24 Nov)
        need(before.dLive <= 55, `${before.dLive} pieces counted as debris before anything was done (a quarter of the furniture: 55)`);
        need(!last.issues, 'the page complains: ' + last.issues + ' · ' + end.alert.slice(0, 200));
        if (cs.budget) need(start.debrisMax === cs.budget, `budget ${start.debrisMax}`);
      } else if (cs.expect === 'track') {
        const tk = await p.evaluate(() => ({ trk: __H.trk, dance: __H.dance, cnt: __H.cnt }));
        const T = tk.trk, N = T.length, q0 = T[N - 1 - cs.quiet], qe = T[N - 1], d = (i) => qe[i] - q0[i], Q = T.slice(N - cs.quiet);
        // (the longest any chunk waited for its mesh, frames)
        const wait = Math.max(...T.map(x => x[26]));
        const busyUntil = (() => { for (let k = N - 1; k >= 0; k--) if (T[k][1] || T[k][22] > 0) return T[k][0]; return 0; })();
        Object.assign(res, { gpu: start.gpu, worker: start.worker, frames: N, quiet_frames: cs.quiet, chunk_waited_frames: wait, structure_busy_until_s: +(busyUntil / 60).toFixed(1),
          in_quiet: { moving_frames: Q.filter(x => x[1]).length, wearing: qe[22], view_writes: d(6), chunks_meshed: d(8), structure_jobs: d(12), engine_ms: d(14), page_js_ms: d(25), awake: Math.max(...Q.map(x => x[3])), crumbs_awake: Math.max(...Q.map(x => x[4])), shapes_changed: d(17), drawn_changed: d(18), moved: d(19), crumbs_moved: d(20), crumbs_turned: d(21) },
          // (each second: bodies awake, crumbs awake, the structure moving, joints wearing)
          by_second: T.filter((x, i) => i % 60 === 59).map(x => [Math.round(x[0] / 60), x[3], x[4], x[1], x[22]]),
          // (each second: sag mm, worst ratio, structure jobs, joints worn through and joints failed so far)
          structure_by_second: T.filter((x, i) => i % 60 === 59).map(x => [Math.round(x[0] / 60), x[2], x[23], x[12], x[27], x[28]]),
          whole_run: { view_writes: qe[6], view_floats: qe[7], chunks_meshed: qe[8], structure_jobs: qe[12], engine_ms: qe[14], page_js_ms: qe[25], shapes_changed: qe[17], drawn_changed: qe[18], resting_bodies: qe[15], resting_crumbs: qe[16] }, examples: tk.dance.ex.slice(0, 4), issues: last.issues || '' });
        const iq = res.in_quiet;
        need(start.gpu, 'no GPU world: ' + start.warn);
        need(wait === 0, `a chunk's mesh waited ${wait} frames (limit 0: nothing waits since 30 Nov)`);
        need(iq.moving_frames === 0 && iq.wearing === 0, `the structure is not at rest in the last ${cs.quiet / 60} s: moving in ${iq.moving_frames} frames, ${iq.wearing} joints wearing (busy until ${res.structure_busy_until_s} s)`);
        need(iq.view_writes === 0 && iq.chunks_meshed === 0, `at rest the page still works for the structure: ${iq.view_writes} views written, ${iq.chunks_meshed} chunks meshed in the last ${cs.quiet / 60} s`);
        need(iq.structure_jobs <= cs.quiet / 60 + 1, `${iq.structure_jobs} structure jobs in the last ${cs.quiet / 60} s (one a second carries the rubble's weight)`);
        need(iq.shapes_changed === 0 && iq.drawn_changed === 0 && iq.moved === 0 && iq.crumbs_moved === 0 && iq.crumbs_turned === 0, `debris lying still changed in the last ${cs.quiet / 60} s: ${iq.shapes_changed} shapes, ${iq.drawn_changed} drawn sizes, ${iq.moved} moves, crumbs ${iq.crumbs_moved} moved ${iq.crumbs_turned} turned`);
        need(res.whole_run.shapes_changed === 0 && res.whole_run.drawn_changed === 0, `a piece lying still changed its form: ${res.whole_run.shapes_changed} shapes, ${res.whole_run.drawn_changed} drawn sizes`);
        if (cs.asleep) need(iq.awake === 0 && iq.crumbs_awake === 0, `not asleep in the last ${cs.quiet / 60} s: ${iq.awake} bodies, ${iq.crumbs_awake} crumbs awake`);
        need(!S.some(x => x.issues), 'the page complains: ' + S.map(x => x.issues).filter(Boolean)[0]);
      } else if (cs.expect === 'bench') {
        const bn = await p.evaluate(() => ({ b0: window.__b0, phase: BENCH.phase, kind: BENCH.kind, steps: stepsDone - BENCH.f0, y: BENCH.kind === 'ball' ? benchBallY() : 0, rows: BENCH.rows.length, each5s: BENCH.rows.filter((r, i) => i % 5 === 0).map(r => +(r.ballY || 0).toFixed(1)), capped: debrisCapped, bare: typeof ballBareMost === 'number' ? ballBareMost : -1 }));
        const T0 = S.length ? tot(S[0]) : 0, lostV = T0 - Math.min(...S.map(tot)), made = Math.max(...S.map(tot)) - T0;
        Object.assign(res, { gpu: start.gpu, worker: start.worker, self_test: start.selfTest, started: bn.b0, phase_end: bn.phase, steps: bn.steps, total_m3: +T0.toFixed(2), lost_m3: +lostV.toFixed(2), made_m3: +made.toFixed(3), pieces: last.nb, crumbs: last.np, removed_over_limit: bn.capped, issues: last.issues || '', ball_down_m: cs.down ? +(bn.b0.at[1] - bn.y).toFixed(2) : undefined, ball_y_each_5s: cs.down ? bn.each5s : undefined, ball_bore_on_nothing_longest_s: cs.down ? bn.bare / 4 : undefined, drawn_end_m3: +drawn(last).toFixed(2), exists_end_m3: +tot(last).toFixed(2) });
        need(start.gpu, 'no GPU world: ' + start.warn); need(bn.b0 && bn.b0.phase === 'collapse', 'the benchmark did not start: ' + JSON.stringify(bn.b0));
        need(bn.kind === (cfg.bench === 'ball' ? 'ball' : 'collapse'), 'the wrong benchmark: ' + bn.kind);
        // (a heavy ball at rest over 1 m up lies on something, and its weight goes there: found bearing on nothing
        // for 2 s on end it has hung, wedged by what the search does not see. 30 Nov: 10 s and more, to the end of
        // the run, at 11.10 and 23.44 m down, the ball's corners beyond the sphere's radius; 0 s since. Asked four
        // times a second, ball.js ballWeights)
        if (cs.down) need(bn.bare >= 0 && bn.bare <= 8, `the ball at rest bore on nothing for ${bn.bare / 4} s (limit 2): hung`);
        // (K cuts two ground storeys with 72 blasts and makes about 50,000 pieces and crumbs: with the default limit of
        // 10,000 most are removed, and the page says so. That is the setting at work; for K only the start is checked)
        if (cs.down) need(lostV < 0.02 * T0 && made < 0.05, `volume: ${lostV.toFixed(2)} m3 lost, ${made.toFixed(3)} made, of ${T0.toFixed(0)}`); else need(bn.steps >= 85 && made < 0.05, `steps ${bn.steps}, made ${made.toFixed(3)} m3`);
        need(last.np + last.nb > (S[0].np + S[0].nb), 'nothing broke');
        need(!S.some(x => x.issues && (cs.down || x.issues !== 'budget')), 'the page complains: ' + S.map(x => x.issues).filter(Boolean)[0]);
        if (cs.down) need(bn.b0.at[1] - bn.y >= cs.down, `the ball went down ${(bn.b0.at[1] - bn.y).toFixed(2)} m (limit >= ${cs.down})`);
      } else {
        // the page must say it, in play: the banner shown, with this trouble in it; and the state (key I) must hold it
        const bricks = [S[0] ? S[0].bricks : 0, last.bricks];
        Object.assign(res, { gpu: start.gpu, said: end.alert.slice(0, 260), issues: last.issues, start_card: start.warn.slice(0, 160), bricks, state: { off_because: end.state.off_because, device_lost: end.state.device_lost, self_test: end.state.self_test } });
        if (cs.key === 'budget') {   // (shown for 6 s after each removal: at any sample)
          Object.assign(res, { kept_at_most: start.debrisMax, removed: last.capped, pieces: last.nb, crumbs: last.np, said_at_samples: S.filter(x => (x.issues || '').split(',').includes('budget')).length });
          need(start.debrisMax === 250, `the limit is ${start.debrisMax}`); need(last.capped > 0, 'nothing was removed'); need(res.said_at_samples > 0, 'the page never said it removes debris');
        } else {
        need((last.issues || '').split(',').includes(cs.key), `nothing on screen about "${cs.key}" (issues: ${last.issues || 'none'})`);
        need(end.alert.length > 20, 'the banner is not shown'); }
        if (cs.key === 'gpu') { need(!start.gpu, 'a GPU world was made'); need(!!end.state.off_because, 'the state does not say why'); need(bricks[1] !== bricks[0], 'the blast changed nothing'); }
        if (cs.key === 'lost') need(!!end.state.device_lost, 'the state does not say the device was lost');
      }
      res.pass = !why.length;
    } catch (e) { res.why.push('the check itself failed: ' + e.message.split('\n')[0]); }
    await b.close();
    fs.writeFileSync(path.join(out, `play_${name}${process.env.SF_HTML ? '_before' : ''}.json`), JSON.stringify({ ...res, date: new Date().toISOString(), config: cfg }, null, 1));
    const { why, ...shown } = res;
    console.log(`${res.pass ? 'PASS' : 'FAIL'} play ${name}: ${JSON.stringify(shown)}`); for (const w of why) console.log('  FAIL ' + w);
    if (!res.pass) failed = true;
  }
  process.exit(failed ? 1 : 0);
})();
