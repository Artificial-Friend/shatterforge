// The page as a player has it, on a virtual clock (game/lab/play_check.cjs loads this before the page's scripts).
// Not the lab: the lab runs the engine inline, with no debris limit, its own frame loop and one act per run. Here
// the page's own loop runs, with the worker, the saved settings and the budgets, and only time is replaced:
// - a frame is 1/hz s whatever the wall time (performance.now and requestAnimationFrame);
// - the GPU's work and its buffer maps are waited for before the next frame: a GPU that answers within the frame,
//   which the software GPU (a second a step) never is, and a player's GPU always;
// - the worker's answers reach the page jobLag frames after they were asked for, debris read-backs readLag frames.
// What happens when is then the same on every run, and a slow machine changes only how long the check takes.
(() => {
  const C = window.__HCFG || {};
  const H = window.__H = { f: 0, raf: [], sent: [], held: [], reads: [], maps: 0, script: C.script || [], samples: [], done: false, stopAt: C.stopAt || 600, every: C.every || 10, log: [], gate: false };
  const realNow = performance.now.bind(performance); H.cbMs = 0;   // (wall time of the page's own frame callbacks: its JS on the main thread)
  const FR = 1000 / (C.hz || 60); let vt = 5000;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  performance.now = () => vt;
  window.requestAnimationFrame = (cb) => { H.raf.push(cb); return 0; };
  const jobLag = () => (C.jobLag ?? 2), readLag = () => (C.readLag ?? 2);
  if (C.noGpu) Object.defineProperty(navigator, 'gpu', { get: () => undefined });
  // (failCompile: the shader modules come back with an error, as from a compiler that refuses them)
  if (C.failCompile) { const c0 = GPUDevice.prototype.createShaderModule; let n = 0; GPUDevice.prototype.createShaderModule = function (d) { const m = c0.call(this, d); if (d.code.length > 5000) m.getCompilationInfo = async () => ({ messages: [{ type: 'error', lineNum: 1929, linePos: 1, message: 'a refusal made up by the check' }] }); return m; }; }
  if (C.noWorker) window.Worker = function () { throw new Error('no worker'); };
  else {
    const RW = window.Worker;
    window.Worker = class {
      constructor(u) { this.w = new RW(u); this._on = null;
        this.w.onmessage = (m) => { if (m.data.op === 'ready') { this._on && this._on(m); return; } const at = H.sent.shift(); if (!H.gate) { this._on && this._on(m); return; }   /* (before the harness has the clock: at once; a benchmark cuts before it) */ H.held.push({ due: at + jobLag(), m, self: this }); };
        this.w.onerror = (e) => { H.log.push('worker error ' + e.message); this.onerror && this.onerror(e); }; }
      set onmessage(f) { this._on = f; } get onmessage() { return this._on; }
      // (C.jobLog: every message to the engine's worker is kept, in order, with its frame: game/lab/replay.cjs runs
      // them through the same wasm without the page or the GPU)
      postMessage(msg, tr) { if (C.jobLog) { const o = { f: H.f - (H.f0 || 0) }; for (const k in msg) { const v = msg[k]; if (k === 'wasm') continue; o[k] = ArrayBuffer.isView(v) ? Array.from(v) : v; } (H.jobs = H.jobs || []).push(o); }
        if (msg.op !== 'init' && msg.op !== 'param') H.sent.push(H.f); this.w.postMessage(msg, tr || []); }
    };
  }
  // every buffer map counted: a frame waits for the GPU's answers (a fast GPU answers within the frame)
  const map0 = GPUBuffer.prototype.mapAsync;
  GPUBuffer.prototype.mapAsync = function (...a) { H.maps++; const p = map0.apply(this, a); const dn = () => { H.maps--; }; p.then(dn, dn); return p; };
  H.install = () => {   // once the page has its GPU world
    if (gpu) for (const k of ['readPose', 'readParticles']) { if (!gpu[k]) continue; const f0 = gpu[k].bind(gpu);
      gpu[k] = (...a) => { const rec = { due: H.f + readLag(), done: false, v: null, res: null }; f0(...a).then(v => { rec.v = v; rec.done = true; }); H.reads.push(rec); return new Promise(r => { rec.res = r; }); }; }
    if (gpu && C.fast) Object.defineProperty(gpu, 'gpuMs', { get: () => ({ all: C.gpuMs || 3 }), set: () => {} });   // (C.gpuMs: what a step costs the GPU, as the page's pacing sees it)
    H.render0 = renderer.render.bind(renderer); if (C.noRender) renderer.render = () => {};
    // (C.shotCam [x, y, z, look x, y, z]: the pictures are taken from there, the player's camera put back after)
    H.shots = {}; H.shot = () => { drawDebris(performance.now() + 1000); const sc = C.shotCam, p0 = cam.position.clone(), q0 = cam.quaternion.clone();
      if (sc) { cam.position.set(sc[0], sc[1], sc[2]); cam.lookAt(sc[3], sc[4], sc[5]); cam.updateMatrixWorld(true); }
      H.render0(scene, cam); H.shots[H.f - H.f0] = cv.toDataURL('image/jpeg', 0.85);
      if (sc) { cam.position.copy(p0); cam.quaternion.copy(q0); cam.updateMatrixWorld(true); } };
    if (C.track) H.trackInstall();
    H.f0 = H.f; H.gate = true;
  };
  // ---- tracking (C.track; 30 Nov: "a building bends, then is static again; performance worse; debris dancing,
  // changing its form"): what the page does each frame, and what each resting piece of debris is and is drawn as
  H.trackInstall = () => {
    const c = H.cnt = { view: 0, viewFloats: 0, remesh: 0, statics: 0, staticShapes: 0, added: 0, broke: 0, jobs: {}, engineMs: 0, pumpMs: 0 };
    const wrap = (name, f) => { const g0 = window[name]; if (typeof g0 !== 'function') { H.log.push('track: no ' + name); return; } window[name] = function (...a) { f(a); return g0.apply(this, a); }; };
    wrap('showView', a => { if (a[0] && !(a[0][0] === 0 && a[0][1] === 0)) { c.view++; c.viewFloats += a[0].length; } });
    wrap('chunkMesh', () => { c.remesh++; });
    wrap('applyStatic', a => { c.statics++; c.staticShapes += (a[0] && a[0].length) || 0; });
    wrap('addPieces', a => { c.added += (a[0] && a[0].length) || 0; });
    wrap('finishInner', a => { const r = a[0]; c.jobs[r.op] = (c.jobs[r.op] || 0) + 1; c.engineMs += r.ms || 0; });
    c.events = 0; c.crushed = 0; if (gpu) { const t0 = gpu.takeEvents.bind(gpu); gpu.takeEvents = () => { const e = t0(); c.events += e.length; return e; }; if (gpu.takeCrushed) { const k0 = gpu.takeCrushed.bind(gpu); gpu.takeCrushed = () => { const e = k0(); c.crushed += e.length; return e; }; } }
    H.trk = []; H.bod = new Map(); H.par = new Map(); H.dance = { shapes: 0, drawn: 0, moved: 0, pMoved: 0, pTurned: 0, ex: [] };
  };
  H.track = () => {
    const c = H.cnt, f = H.f - H.f0;
    // bodies: what each is (its shapes) and how the last read-back draws it; counted once it has been still 30 frames
    const r = snapCur, drawn = new Map();
    if (r && gpu) { const n = r.pose.length / 10; for (let k = 0; k < n; k++) { const sh = gpu.shapes[r.slots[k] - 1]; if (!sh || sh.dead) continue; const o = k * 10; let e = drawn.get(sh.body); if (!e) drawn.set(sh.body, e = []); e.push(r.slots[k], r.hulls ? r.hulls[k] : 0, Math.round(r.pose[o + 7] * 1000), Math.round(r.pose[o + 8] * 1000), Math.round(r.pose[o + 9] * 1000)); } }
    let still = 0;
    if (gpu && lastBodies && lastVel) for (let i = 2; i <= gpu.n; i++) {
      const b = gpu.bodies[i - 1]; if (!b || b.dead || b.ball) { H.bod.delete(i); continue; }
      const o = (i - 1) * 7, vo = (i - 1) * 3; if (o + 6 >= lastBodies.length) continue;
      const sp = Math.hypot(lastVel[vo], lastVel[vo + 1], lastVel[vo + 2]);
      const sig = (gpu.bodyShapes.get(i) || []).map(sl => { const s = gpu.shapes[sl - 1]; return s && !s.dead ? sl + ':' + (s.hull || 0) + ':' + s.h.map(x => Math.round(x * 1000)).join('x') : ''; }).join('|');
      const dsig = (drawn.get(i) || []).join(',');
      const pos = [lastBodies[o], lastBodies[o + 1], lastBodies[o + 2], lastBodies[o + 3], lastBodies[o + 4], lastBodies[o + 5], lastBodies[o + 6]];
      let e = H.bod.get(i);
      if (!e || e.gen !== b) { H.bod.set(i, e = { gen: b, rest: 0, sig, dsig, pos }); continue; }
      e.rest = sp < 0.02 ? e.rest + 1 : 0;
      if (e.rest > 30) {
        still++;
        const d = Math.hypot(pos[0] - e.pos[0], pos[1] - e.pos[1], pos[2] - e.pos[2]), q = 1 - Math.abs(pos[3] * e.pos[3] + pos[4] * e.pos[4] + pos[5] * e.pos[5] + pos[6] * e.pos[6]);
        if (sig !== e.sig) { H.dance.shapes++; if (H.dance.ex.length < 12) H.dance.ex.push({ f, body: i, what: 'shapes', was: e.sig.slice(0, 80), now: sig.slice(0, 80) }); }
        if (dsig !== e.dsig && dsig && e.dsig) { H.dance.drawn++; if (H.dance.ex.length < 12) H.dance.ex.push({ f, body: i, what: 'drawn', was: e.dsig.slice(0, 80), now: dsig.slice(0, 80) }); }
        if (d > 0.002 || q > 1e-6) { H.dance.moved++; if (H.dance.ex.length < 12) H.dance.ex.push({ f, body: i, what: 'moved', mm: +(d * 1000).toFixed(1), turn: +q.toExponential(1), speed: +sp.toFixed(4) }); }
      }
      e.sig = sig; if (dsig) e.dsig = dsig; e.pos = pos;
    }
    // crumbs asleep (state 2): where and how turned the read-back has them
    const pr = r && r.parts; let pStill = 0;
    if (pr && pr.list) for (const i of pr.list) {
      const d = pr.data, o = i * 12, inf = pInfo[i]; if (!inf || inf.dead) continue;
      const cur = [d[o], d[o + 1], d[o + 2], d[o + 6], d[o + 7], d[o + 8], d[o + 9], d[o + 10], inf.gen];
      const e = H.par.get(i);
      if (e && e[8] === cur[8] && e[7] === 2 && cur[7] === 2) { pStill++; if (Math.hypot(cur[0] - e[0], cur[1] - e[1], cur[2] - e[2]) > 0.002) H.dance.pMoved++; if (1 - Math.abs(cur[3] * e[3] + cur[4] * e[4] + cur[5] * e[5] + cur[6] * e[6]) > 1e-6) H.dance.pTurned++; }
      H.par.set(i, cur);
    }
    // (how long the chunk that has waited longest for its mesh has waited, in frames)
    let waitAge = 0;
    if (typeof pendingChunks !== 'undefined') { H.pc = H.pc || new Map(); const now = new Set(); for (const e of pendingChunks) { const k = e.k + ':' + e.need; now.add(k); if (!H.pc.has(k)) H.pc.set(k, f); waitAge = Math.max(waitAge, f - H.pc.get(k)); } for (const k of H.pc.keys()) if (!now.has(k)) H.pc.delete(k); }
    H.trk.push([f, structMoving ? 1 : 0, +(structSag * 1000).toFixed(2), gpu ? gpu.stats.awake : 0, gpu ? gpu.stats.pActive : 0, stepsDone, c.view, c.viewFloats, c.remesh, c.statics, c.staticShapes, c.added, (c.jobs.structure || 0), (c.jobs.impacts || 0), Math.round(c.engineMs), still, pStill, H.dance.shapes, H.dance.drawn, H.dance.moved, H.dance.pMoved, H.dance.pTurned, structWearing || 0, +(structRatio || 0).toFixed(3), typeof debrisCapped !== 'undefined' ? debrisCapped : 0, Math.round(H.cbMs), waitAge, typeof wornJoints !== 'undefined' ? wornJoints : 0, typeof failedJoints !== 'undefined' ? failedJoints : 0]);
  };
  async function tick() {
    if (H.gate) {
      const next = H.f + 1;
      // a lost device answers nothing more: the harness stops waiting for it (the page's own frames go on, as on a real screen)
      if (!H.lostSeen && dev && !H.lostHook) { H.lostHook = 1; dev.lost.then(() => { H.lostSeen = 1; }); }
      if (!H.lostSeen && dev) await Promise.race([dev.queue.onSubmittedWorkDone().catch(() => {}), sleep(5000)]);
      let guard = 0;
      while (!H.lostSeen && (H.maps > 0 || H.sent.some(at => at + jobLag() <= next) || H.reads.some(r => r.due <= next && !r.done)) && guard++ < 60000) await sleep(1);
      if (guard >= 60000) H.log.push('frame ' + next + ' waited 60 s: maps ' + H.maps + ' sent ' + H.sent.length + ' reads ' + H.reads.filter(r => !r.done).length);
    }
    H.f++; vt += FR;
    if (H.gate) {
      const due = H.held.filter(h => h.due <= H.f); H.held = H.held.filter(h => h.due > H.f);
      for (const h of due) h.self._on && h.self._on(h.m);
      const rd = H.reads.filter(r => r.due <= H.f && r.done); H.reads = H.reads.filter(r => !(r.due <= H.f && r.done));
      for (const r of rd) r.res(r.v);
      await null; await null; await sleep(0);
      for (const s of H.script) if (s.f === H.f - H.f0) { try { (0, eval)(s.code); } catch (e) { H.log.push('script ' + s.f + ': ' + e.message); } }
    }
    const cbs = H.raf; H.raf = [];
    const tcb = realNow();
    for (const cb of cbs) { try { cb(vt); } catch (e) { H.log.push('frame ' + H.f + ': ' + e.message + ' ' + String(e.stack).split('\n')[1]); } }
    H.cbMs += realNow() - tcb;
    if (H.gate && (C.shots || []).includes(H.f - H.f0)) { try { H.shot(); } catch (e) { H.log.push('shot: ' + e.message); } }
    // (every frame: is less drawn than exists, and for how many frames running)
    if (H.gate && H.sample && !C.noGpu) { try { const x = H.sample(), d = (x.statDrawn + x.drawnB + x.drawnP) - (x.stat + x.bod + x.par); H.def = H.def || { run: 0, longest: 0, worst: 0, frames: 0, at: 0 }; if (d < -0.05) { H.def.run++; H.def.frames++; H.def.worst = Math.min(H.def.worst, d); if (H.def.run > H.def.longest) { H.def.longest = H.def.run; H.def.at = x.f; } } else H.def.run = 0;
      // (and more drawn than exists: debris drawn over the place it left, while its chunk waits for a later change's debris)
      H.sur = H.sur || { run: 0, longest: 0, worst: 0, frames: 0, at: 0 }; if (d > 0.05) { H.sur.run++; H.sur.frames++; H.sur.worst = Math.max(H.sur.worst, d); if (H.sur.run > H.sur.longest) { H.sur.longest = H.sur.run; H.sur.at = x.f; } } else H.sur.run = 0; } catch (e) {} }
    if (H.gate && C.track && H.trk) { try { H.track(); } catch (e) { if (H.log.length < 20) H.log.push('track: ' + e.message + ' ' + String(e.stack).split('\n')[1]); } }
    if (H.gate && H.sample && (H.f - H.f0) % H.every === 0) { try { H.samples.push(H.sample()); } catch (e) { H.log.push('sample: ' + e.message); } }
    if (H.gate && H.f - H.f0 >= H.stopAt) { H.done = true; return; }
    setTimeout(tick, H.gate ? 0 : 16);
  }
  setTimeout(tick, 0);
  H.sample = () => {
    const vol = (h, hull) => 8 * h[0] * h[1] * h[2] * (hull ? GpuWorld.hulls.hulls[hull].vol : 1);
    let stat = 0; for (let k = 0; k < E.chunk_count(); k++) stat += E.chunk_volume(k);
    let statDrawn = 0; for (const k in chunkVol) statDrawn += chunkVol[k];
    let bod = 0, nb = 0, ballsLive = 0, ballP = null;
    if (gpu) gpu.bodies.forEach((b, i) => { if (!b || b.dead || i === 0) return; if (b.ball) { ballsLive++; if (lastBodies && i * 7 + 2 < lastBodies.length) ballP = [lastBodies[i * 7], lastBodies[i * 7 + 1], lastBodies[i * 7 + 2]].map(x => +x.toFixed(1)); return; } nb++; for (const k of gpu.bodyShapes.get(i + 1) || []) { const sh = gpu.shapes[k - 1]; if (sh && !sh.dead) bod += vol(sh.h, sh.hull); } });
    let par = 0, np = 0; pInfo.forEach(x => { if (x && !x.dead) { par += vol(x.h, 0); np++; } });
    let dB = 0, dP = 0, dn = 0; const r = snapCur;
    if (r && gpu) { const n = r.pose.length / 10; for (let k = 0; k < n; k++) { const sh = gpu.shapes[r.slots[k] - 1]; if (!sh || sh.dead || (gpu.bodies[sh.body - 1] || {}).ball) continue; const o = k * 10; if (r.pose[o + 1] < -500) continue; dB += vol([r.pose[o + 7], r.pose[o + 8], r.pose[o + 9]], sh.hull); dn++; }
      if (r.parts && r.parts.list) for (const i of r.parts.list) { const x = pInfo[i]; if (x && !x.dead) dP += vol(x.h, 0); } }
    return { f: H.f - H.f0, bricks: E.bricks_alive(), stat: +stat.toFixed(2), statDrawn: +statDrawn.toFixed(2), bod: +bod.toFixed(2), nb, par: +par.toFixed(2), np, drawnB: +dB.toFixed(2), drawnP: +dP.toFixed(2), dn, awake: gpu ? gpu.stats.awake : -1, pAct: gpu ? gpu.stats.pActive : -1, steps: stepsDone, atRead: stepsAtRead, read: readSeq, skipped: gpu ? gpu.skipped || 0 : 0, capped: debrisCapped, pFar: partsFar, bFar: bodiesFar, pCrushed: partsCrushed, dust: dustBricks, lost: spillLost, pendCh: pendingChunks.length, busy: busy ? busy.op : '', balls: ballsLive, ballP, sub: gpu ? gpu.substeps : 0, dLive: debrisLive, issues: [...health.issues.keys()].join(','), punch: [punchStat.sent, punchStat.through, punchStat.stopped], last: (lastBlast || '').slice(0, 60) };
  };
})();
