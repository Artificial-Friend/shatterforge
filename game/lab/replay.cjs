// The engine alone, fed the messages a page sent its worker (recorded by play_check with SF_JOBLOG=1:
// lab-results/play_<case>_jobs.json), through the same wasm and the same calls as engine/web/worker.js. No page, no
// GPU: a 55 s case in about two minutes. For the structure as the player's page drives it, debris loads and all.
//   node game/lab/replay.cjs lab-results/play_hall3_jobs.json [--until F] [--then S --every MS] [--param id=v ...]
// --until F: stop the record at frame F (60 a second). --then S: after it, S more seconds of structure checks as the
// page sends them with nothing else happening: one every --every ms while joints wear or the structure moves
// (default 250, the page's WEAR_EVERY), and one a second carrying the last debris loads. --param: set when the record
// ends. --lapse K: while joints wear, a check's time is K times the time since the last one (a trial).
// Prints a line for each second: structure checks, joints failed, wearing, worn so far, moving, worst ratio.
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const log = JSON.parse(fs.readFileSync(args[0], 'utf8'));
const until = +opt('--until', 1e9), then = +opt('--then', 0), every = +opt('--every', 250), lapse = +opt('--lapse', 1);
const params = args.map((a, i) => a === '--param' ? args[i + 1].split('=').map(Number) : null).filter(Boolean);
(async () => {
  const E = (await WebAssembly.instantiate(fs.readFileSync(path.join(__dirname, '../../target/wasm32-unknown-unknown/release/sf_demo.wasm')), {})).instance.exports;
  const init = log.find(d => d.op === 'init'); E.game_new_kind(init.storeys, init.kind); E.game_mesh(0);
  let sec = { n: 0, failed: 0, moving: 0 }, failedAll = 0, lastRest = null, lastF = 0;
  const run = (d) => {
    let n = 0;
    if (d.op === 'param') { E.set_param(d.id, d.v); return; }
    if (d.op === 'blast') n = E.blast(d.x, d.y, d.z, d.r);
    else if (d.op === 'punch') n = E.punch(d.x, d.y, d.z, d.dx, d.dy, d.dz, d.r, d.energy, d.mass, d.reach, d.gain);
    else if (d.op === 'structure') { E.set_param(4, d.dt || 0); if (d.rest) { lastRest = d.rest; E.rest_begin(); for (let k = 0; k < d.rest.length; k += 4) E.rest_load(d.rest[k], d.rest[k + 1], d.rest[k + 2], d.rest[k + 3]); } n = E.structure_step(d.max); sec.n++; sec.failed += n; failedAll += n; if (E.structure_dyn(0) > 0) sec.moving++; }
    else if (d.op === 'pblast') n = E.piece_blast(d.piece, d.x, d.y, d.z, d.r);
    else if (d.op === 'impacts') { const p = E.impacts_in(d.recs.length / 11); new Float32Array(E.memory.buffer, p, d.recs.length).set(d.recs); n = E.impacts(d.dt); }
    else if (d.op === 'snap') { for (const pc of d.pieces) n += E.piece_snap(pc); }
    return n;
  };
  const line = (s) => { console.log(`${String(s).padStart(3)} s: checks ${String(sec.n).padStart(3)} moving ${String(sec.moving).padStart(3)} failed ${String(sec.failed).padStart(4)} (in all ${String(failedAll).padStart(5)}) wearing ${String(E.structure_wearing()).padStart(3)} worn ${String(E.worn_total()).padStart(4)} worst ${E.structure_ratio().toFixed(3)} bricks ${E.bricks_alive()}`); sec = { n: 0, failed: 0, moving: 0 }; };
  let s = 1;
  for (const d of log) { if (d.op === 'init') continue; if (d.f > until) break; while (d.f >= s * 60) line(s++); run(d); lastF = d.f; }
  while (lastF >= s * 60 - 59 && s * 60 <= Math.min(until, lastF + 60)) line(s++);
  if (then) {
    // the page after the record: nothing blasts, nothing lands; the structure is checked as engine/web/worker.js pumps
    for (const [id, v] of params) E.set_param(id, v);
    console.log(`-- the record ends at frame ${lastF}; ${then} s more with the last debris loads (${lastRest ? lastRest.length / 4 : 0} cells)`);
    let t = 0, tStruct = 0, restNext = 1000, wearNext = 0, again = true;
    for (let ms = 0; ms < then * 1000; ms += 1000 / 60) {
      let job = null;
      if (ms >= restNext) { restNext = ms + 1000; job = { op: 'structure', max: 48, dt: Math.min(1, (ms - tStruct) / 1000), rest: lastRest || [] }; }
      else if (again || (wearNext && ms >= wearNext)) { job = { op: 'structure', max: 48, dt: Math.min(1, (E.structure_wearing() > 0 ? lapse : 1) * (ms - tStruct) / 1000) }; }
      if (job) { again = false; wearNext = 0; tStruct = ms; const n = run(job); if (E.structure_wearing() > 0) wearNext = ms + every; if (E.structure_dyn(0) > 0 || n > 0 || E.last_detached() > 0) again = true; }
      if (Math.floor((ms + 1000 / 60) / 1000) > t) { t++; line(s++); }
    }
  }
})();
