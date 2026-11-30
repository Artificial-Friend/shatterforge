// ---- tower meshes, one per storey band
const towerMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const chunks = [], chunkVol = {};
function chunkMesh(k) {
  chunkVol[k] = E.chunk_volume ? E.chunk_volume(k) : 0;
  if (LAB.on) LAB.staticDrawn = Object.values(chunkVol).reduce((a, b) => a + b, 0);
  const vl = E.chunk_vlen(k), il = E.chunk_ilen(k);
  const v = new Float32Array(E.memory.buffer, E.chunk_vptr(k), vl).slice();
  const ix = new Uint32Array(E.memory.buffer, E.chunk_iptr(k), il).slice();
  const g = new THREE.BufferGeometry();
  const ib = new THREE.InterleavedBuffer(v, 9);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
  g.setAttribute('color', new THREE.InterleavedBufferAttribute(ib, 3, 6));
  g.setIndex(new THREE.BufferAttribute(ix, 1));
  if (chunks[k]) { scene.remove(chunks[k]); chunks[k].geometry.dispose(); }
  const m = new THREE.Mesh(g, towerMat); m.castShadow = true; m.receiveShadow = true;
  chunks[k] = m; scene.add(m);
}

// ---- debris (GPU bodies), drawn as instanced boxes
// every debris shape the GPU can hold is drawn: with fewer instances than shapes, which ones were left out
// changed from frame to frame (flicker, half the building gone)
const MAXP = 65536;   // particles the GPU holds (crumbs)
const MAXD = 140000 + MAXP;
const dMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshLambertMaterial(), MAXD);
dMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dMesh.count = 0;
// debris moves every frame: never cull it by a bounding sphere computed once (it was computed while empty, so
// the camera culled all debris while the shadow pass still drew it)
dMesh.frustumCulled = false; dMesh.castShadow = true; dMesh.receiveShadow = true;
// the per-instance colour buffer, sized for every instance (setColorAt would size it by the current count, 0)
dMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXD * 3).fill(1), 3); dMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
scene.add(dMesh);
// convex chunks: one instanced mesh per cell of the library (made when first needed), drawn from the same
// read-backs; a chunk's instance is its cell in [-1,1]^3, scaled by the shape's h
const hullMeshes = new Map(), HULL_CAP = 16384;
// (a runtime hull is one free piece's shape, shared only by identical members: 256 instances, not the library's
// 16,384, whose buffers take 1.2 MB a mesh)
const hullCap = (id) => id >= GpuWorld.hulls.lib ? 256 : HULL_CAP;
function hullMesh(id) {
  let m = hullMeshes.get(id); if (m) return m;
  const H = GpuWorld.hulls.hulls[id], pos = [];
  for (const f of H.faces) for (let t = 1; t + 1 < f.v.length; t++) for (const i of [f.v[0], f.v[t], f.v[t + 1]]) pos.push(...H.V[i]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  m = new THREE.InstancedMesh(g, dMesh.material, hullCap(id));
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(hullCap(id) * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  scene.add(m); hullMeshes.set(id, m); return m;
}
// where each read-back shape is drawn: box (-1) or a chunk mesh, and its instance there
function drawTargets(r) {
  const n = r.pose.length / 10, tgt = new Int32Array(n), idx = new Int32Array(n), cnt = new Map();
  let nb = 0;
  for (let k = 0; k < n; k++) {
    // (the shape's kind as the read-back took it, not the slot's of today: gpu_world.js readPose)
    const h = r.hulls ? r.hulls[k] : 0;
    if (!h) { tgt[k] = -1; idx[k] = nb++; continue; }
    const c = cnt.get(h) || 0; if (c >= hullCap(h)) { tgt[k] = -2; continue; }
    tgt[k] = h; idx[k] = c; cnt.set(h, c + 1);
  }
  r.tgt = tgt; r.tidx = idx; r.nBox = nb; r.hullCount = cnt;
}
// the same colours as the tower mesh (engine/src/mesh.rs colour): by material and paint, a little variation
const GLASS = 3, TIMBER = 4;
const PAINTCOL = [[0.62, 0.61, 0.58], [0.56, 0.56, 0.54], [0.79, 0.77, 0.71], [0.67, 0.65, 0.61], [0.58, 0.57, 0.55]];
// (finishes of their own, whatever the material: mesh.rs colour, paints 9 to 15)
const FINISH = { 9: [0.87, 0.84, 0.77], 10: [0.93, 0.92, 0.89], 11: [0.78, 0.70, 0.56], 12: [0.42, 0.31, 0.23], 13: [0.50, 0.24, 0.18], 14: [0.66, 0.36, 0.25], 15: [0.24, 0.34, 0.28] };
const colTmp = new THREE.Color();
const VIEW_FREE = [0.56, 0.47, 0.70];   // (violet: not blue, green, yellow or red, the view's scale of stress)
function debrisColour(code, k) {
  const m = code & 7, paint = (code >> 4) & 15;
  const c = m === GLASS ? [0.36, 0.50, 0.58] : FINISH[paint] ? FINISH[paint] : m === 1 ? [0.60, 0.36, 0.28] : m === TIMBER ? (paint === 8 ? [0.62, 0.46, 0.30] : [0.86, 0.84, 0.79]) : m === 2 ? [0.36, 0.40, 0.44] : (PAINTCOL[paint] || [0.7, 0.7, 0.7]);
  const h = ((Math.imul(k, 2654435761) >>> 24) & 255) / 255, s = 0.96 + 0.06 * h;
  // In the engineer's view what has left the structure has one colour, off the scale of stress (VIEW_FREE): falling
  // pieces, crumbs and rubble. In their materials' colours the view seemed to switch off wherever a building came
  // down (reported 13 Nov: a fallen building drawn grey beside its blue columns).
  if (+setting.view) { const t = 0.90 + 0.16 * h; return colTmp.setRGB(VIEW_FREE[0] * t, VIEW_FREE[1] * t, VIEW_FREE[2] * t); }
  // the tower mesh is sRGB-like vertex colour: keep the same space
  return colTmp.setRGB(c[0] * s, c[1] * s, c[2] * s);
}
const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), PP = new THREE.Vector3(), SS = new THREE.Vector3();
let particlesDrawn = 0;
let reading = 0, debrisShapes = 0, pendingChunks = [], readGen = 0;
// Debris poses come back from the GPU a frame or more late, and not every frame: they are drawn blended
// between the last two read-backs (matched shape by shape), so motion stays smooth.
const flick = { vanished: 0, jumps: 0 };
let snapPrev = null, snapCur = null, stepsDone = 0, readsDone = 0, readSeq = 0, readLatest = 0, stepsAtRead = 0;
// main-thread time per frame by stage (smoothed), shown in the HUD
const perf = {};
function timed(name, fn) { const t = performance.now(); const r = fn(); const d = performance.now() - t; perf[name] = perf[name] == null ? d : perf[name] * 0.9 + d * 0.1; return r; }
function perfAdd(name, d) { perf[name] = perf[name] == null ? d : perf[name] * 0.9 + d * 0.1; }
// Several read-backs are kept in flight (each resolves a frame or more after it was issued), so a fresh one
// arrives every frame; an older one arriving after a newer is dropped.
// The chunks whose mesh waits for a read-back, drawn now: for when none is coming. (30 Nov: with the GPU world
// asleep the page does not step or read, pullDebris is not called, and what the structure's steps wrote for the
// building's shape and the engineer's view waited for ever: the view of a building still working stood still,
// 24 chunks waiting after 100 frames in play_check bend.)
function flushChunks() { if (!pendingChunks.length) return; const due = new Set(pendingChunks.map(e => e.k)); pendingChunks = []; for (const k of due) chunkMesh(k); }
// ---- debris is drawn from the frame it is made in
// A hole in the building and the debris that came out of it are drawn in the same frame. The page's copy of the
// bricks changes when the engine answers; the debris is on the GPU from then, but a read-back that shows it comes a
// frame or more later. Until 30 Nov the building's mesh waited for that read-back, chunk by chunk, and a chunk meshed
// for one change showed every later change to it too: a part cut free one answer later was in neither picture
// for 1 to 5 frames (play_check hz144, 24 Nov: 52.85 m3 once). Now every piece and crumb made from the standing
// structure is put into the read-backs that were issued before it existed, at the place it was made, and the mesh
// changes at once. (Pieces cut from a moving body are placed by the GPU from their parent's pose and replace its
// shapes in one read-back: they need none of this.)
let newborn = [];   // { need: the first read-back that has them itself, shapes: [{ slot, gen, pose[10], mat, col, hull }], parts: [{ i, gen, rec[12] }] }
function bornDebris(idxs, parts, pent) {
  if (!gpu) return;
  const nb = { need: readSeq + 1, shapes: [], parts: [] };
  for (const idx of idxs) {
    const gb = idx ? gpu.bodies[idx - 1] : null; if (!gb || gb.dead || !gb.p || !gb.q) continue;
    for (const slot of gpu.bodyShapes.get(idx) || []) {
      const sh = gpu.shapes[slot - 1]; if (!sh || sh.dead) continue;
      const wp = vadd(gb.p, qrot(gb.q, sh.lp || [0, 0, 0])), wq = qmul(gb.q, sh.lq || [0, 0, 0, 1]);
      nb.shapes.push({ slot, gen: gpu.shapeGen ? gpu.shapeGen[slot - 1] || 0 : 0, pose: [...wp, ...wq, ...sh.h], mat: sh.mat, col: sh.col ?? sh.mat, hull: sh.hull || 0 });
    }
  }
  parts.forEach((i, k) => { if (i < 0 || !pInfo[i] || pent[k].e.wait) return; const e = pent[k].e, q = e.q || [0, 0, 0, 1]; nb.parts.push({ i, gen: pInfo[i].gen, rec: [...e.p, ...e.v, ...q, 1, e.r] }); });
  if (!nb.shapes.length && !nb.parts.length) return;
  newborn.push(nb);
  // (and into the read-back being drawn now; before the first one has come, an empty one: the rooms' contents, made
  // by the first structure step, were not drawn for the 2 frames until it came. play_check noworker)
  if (!snapCur) snapCur = { pose: new Float32Array(0), mats: new Uint8Array(0), cols: new Uint16Array(0), hulls: new Uint16Array(0), balls: new Uint8Array(0), slots: new Uint32Array(0), gens: new Uint32Array(0), body: new Float32Array(0), vel: new Float32Array(0), ang: new Float32Array(0), frame: gpu.frame, t: clock(), parts: { data: new Float32Array(0), n: 0, frame: gpu.frame, gensAt: [] } };
  augmentRead(snapCur, snapCur.parts, readLatest); adoptRead(snapCur); drawnFinal = null;
}
// a read-back issued as number `seq`, given what was made after it
function augmentRead(r, pr, seq) {
  if (!newborn.length || !r) return;
  const have = new Set(); for (let k = 0; k < r.slots.length; k++) have.add(r.gens[k] * 1048576 + r.slots[k]);
  const add = [], padd = [];
  for (const nb of newborn) {
    if (nb.need <= seq) continue;
    for (const s of nb.shapes) { const sh = gpu.shapes[s.slot - 1]; if (!sh || sh.dead || (gpu.shapeGen ? gpu.shapeGen[s.slot - 1] || 0 : 0) !== s.gen || have.has(s.gen * 1048576 + s.slot)) continue; have.add(s.gen * 1048576 + s.slot); add.push(s); }
    for (const q of nb.parts) { const inf = pInfo[q.i]; if (inf && !inf.dead && inf.gen === q.gen) padd.push(q); }
  }
  if (add.length) {
    const n0 = r.slots.length, n = n0 + add.length;
    const grow = (A, per) => { const B = new A.constructor(n * per); B.set(A); return B; };
    r.pose = grow(r.pose, 10); r.mats = grow(r.mats, 1); r.cols = grow(r.cols, 1); r.hulls = grow(r.hulls, 1); r.balls = grow(r.balls, 1); r.slots = grow(r.slots, 1); r.gens = grow(r.gens, 1);
    add.forEach((s, k) => { const o = n0 + k; r.pose.set(s.pose, o * 10); r.mats[o] = s.mat; r.cols[o] = s.col; r.hulls[o] = s.hull; r.slots[o] = s.slot; r.gens[o] = s.gen; });
  }
  if (padd.length && pr) {
    const top = padd.reduce((m, q) => Math.max(m, q.i + 1), pr.n || 0);
    if (!pr.data || pr.data.length < top * 12) { const d = new Float32Array(top * 12); if (pr.data) d.set(pr.data.subarray(0, Math.min(pr.data.length, d.length))); pr.data = d; }
    // (only where the read-back has nothing, or a particle of an earlier generation that has since gone)
    for (const q of padd) { if ((pr.gensAt ? pr.gensAt[q.i] : 0) === q.gen && pr.data[q.i * 12 + 10] !== 0) continue; pr.data.set(q.rec, q.i * 12); if (pr.gensAt) pr.gensAt[q.i] = q.gen; }
    pr.n = Math.max(pr.n || 0, top);
  }
}
// the lists a read-back is drawn from, made again after it was added to
function adoptRead(r) {
  r.index = new Map(); for (let k = 0; k < r.slots.length; k++) r.index.set(r.gens[k] * 1048576 + r.slots[k], k);
  const pr = r.parts;
  if (pr && pr.data) {
    const d = pr.data, list = [];
    for (let i = 0; i < pr.n; i++) { const st = d[i * 12 + 10], inf = pInfo[i]; if (!inf || inf.dead || st === 0 || st === 4 || st === 3 || (pr.gensAt && inf.gen !== pr.gensAt[i])) continue; list.push(i); }
    pr.list = list; pr.gens = list.map(i => pInfo[i].gen); pr.index = new Map(); list.forEach((i, k) => pr.index.set(pInfo[i].gen * 1048576 + i, k));
  }
  drawTargets(r);
  const n = Math.min(MAXD, r.pose.length / 10), nb = Math.min(MAXD, r.nBox);
  for (let k = 0; k < n; k++) { const t = r.tgt[k]; if (t === -2) continue; (t < 0 ? dMesh : hullMesh(t)).setColorAt(r.tidx[k], debrisColour(r.cols[k], r.slots[k])); }
  const np = pr && pr.list ? Math.min(MAXD - nb, pr.list.length) : 0;
  for (let k = 0; k < np; k++) dMesh.setColorAt(nb + k, debrisColour(pInfo[pr.list[k]].col, 7919 * pr.list[k] + 1));
  if (dMesh.instanceColor) { dMesh.instanceColor.updateRange.count = (nb + np) * 3; dMesh.instanceColor.needsUpdate = true; }
  for (const [h, c] of r.hullCount) { const m = hullMesh(h); m.instanceColor.updateRange.count = c * 3; m.instanceColor.needsUpdate = true; }
}
const MAX_READS = 3;
let lastReadReal = -1, drawnFinal = null;
function pullDebris() {
  if (!gpu || !diag.readback || reading >= MAX_READS) return;
  // pieces of a break wait for the next step to be placed: a read-back before it would show them where the
  // parent was, then jump
  if (gpu.placing()) return;
  // at rest (every step since the last read-back skipped, nothing changed): the last one still holds, and the
  // GPU and the page do nothing for it; settled rubble is scenery
  // (and the steps since count as read: the page steps at most 3 past the newest read-back, and with none issued at
  // rest it stopped stepping, so whatever came next, a ball, a blast's pieces, never stepped, never read, never
  // showed: "clicking does nothing" on the complex building, whose furniture falls asleep while the page still steps;
  // and the benchmark stood still at 39.6 s once its rubble had settled. Reproduced headless, play/rest.cjs.)
  if (!LAB.on && gpu.realFrame === lastReadReal && snapCur) {
    stepsAtRead = stepsDone;
    // (chunks waiting for the read-back that shows their debris: with the world at rest and nothing sent to it
    // since, none is coming and no debris with it: the engineer's view of a building at rest, a lot that sagged)
    if (pendingChunks.length && gpu.statsInputs === gpu.inputs && !gpu.wakeReq) { const due = new Set(pendingChunks.map(e => e.k)); pendingChunks = []; for (const k of due) chunkMesh(k); }
    return;
  }
  lastReadReal = gpu.realFrame;
  reading++;
  const seq = ++readSeq, issuedAt = stepsDone;
  const tr = performance.now();
  // particle generations now: a slot freed and reused before this read-back arrives holds another particle,
  // and the data shows the old one (matching them by today's generation drew a crumb flying across the scene)
  const pgen = pInfo.map(x => (x ? x.gen : 0));
  labGate(Promise.all([gpu.readPose(debrisFrom), gpu.readParticles ? gpu.readParticles() : null])).then(([r, pr]) => {
    r.parts = pr;
    perfAdd('read wait', performance.now() - tr);
    reading--;
    if (seq < readLatest) return;
    readLatest = seq; readsDone++; stepsAtRead = Math.max(stepsAtRead, issuedAt);
    const t0 = performance.now();
    // debris made after this read-back was issued is not in it: it is put in, where it was made (bornDebris)
    if (pr) pr.gensAt = pgen;   // (the particles' generations when it was issued: a slot's data is that particle's)
    augmentRead(r, pr, seq);
    newborn = newborn.filter(nb => nb.need > seq);
    if (pendingChunks.length) flushChunks();
    r.t = clock();
    // shapes are matched between read-backs by slot and generation (a reused slot holds another body)
    r.index = new Map(); for (let k = 0; k < r.slots.length; k++) r.index.set(r.gens[k] * 1048576 + r.slots[k], k);
    snapPrev = snapCur; snapCur = r;
    // flicker check: between two read-backs, a shape must not vanish unless its body was broken or removed, nor
    // move much further than its speed allows
    if (snapPrev && snapPrev.frame < r.frame) {
      const P = snapPrev, dt = (r.frame - P.frame) / 60;
      for (let k = 0; k < P.slots.length; k++) {
        const key = P.gens[k] * 1048576 + P.slots[k], j = r.index.get(key);
        if (j === undefined) {
          const sh = gpu.shapes[P.slots[k] - 1];
          if (sh && !sh.dead && (gpu.shapeGen ? gpu.shapeGen[P.slots[k] - 1] || 0 : 0) === P.gens[k]) flick.vanished++;
          continue;
        }
        const dx = r.pose[j * 10] - P.pose[k * 10], dy = r.pose[j * 10 + 1] - P.pose[k * 10 + 1], dz = r.pose[j * 10 + 2] - P.pose[k * 10 + 2];
        const b = P.slots[k] && gpu.shapes[P.slots[k] - 1] ? gpu.shapes[P.slots[k] - 1].body : 0, vo = (b - 1) * 3;
        const sp = r.vel && vo + 2 < r.vel.length ? Math.hypot(r.vel[vo], r.vel[vo + 1], r.vel[vo + 2]) : 0;
        if (Math.hypot(dx, dy, dz) > 1 + 3 * (sp + 10) * dt) flick.jumps++;
      }
    }
    // particles: crushed ones go (as dust); the draw list is the live ones with their colours
    if (pr) {
      const d = pr.data, list = [];
      for (let i = 0; i < pr.n; i++) {
        const st = d[i * 12 + 10], inf = pInfo[i];
        if (!inf || inf.dead || st === 0 || st === 4 || inf.gen !== pgen[i]) continue;
        if (st === 3) { inf.dead = true; gpu.killParticle(i); partsCrushed++; continue; }
        if (farDist < Infinity) {
          const x = d[i * 12], y = d[i * 12 + 1], z = d[i * 12 + 2];
          if (!inf.o) inf.o = [x, y, z];
          else if (Math.hypot(x - inf.o[0], y - inf.o[1], z - inf.o[2]) > farDist) { inf.dead = true; window.__farKill = true; try { gpu.killParticle(i); } finally { window.__farKill = false; } partsFar++; continue; }
        }
        list.push(i);
      }
      pr.list = list; pr.gens = list.map(i => pInfo[i].gen);
      pr.index = new Map(); list.forEach((i, k) => pr.index.set(pInfo[i].gen * 1048576 + i, k));
    }
    cleanFar(r);
    capDebris(r, pr);
    if (LAB.on) labOnRead(r, pr);
    velHist.unshift({ v: r.vel, frame: r.frame }); if (velHist.length > 4) velHist.pop(); lastReadFrame = r.frame; lastBodies = r.body; lastVel = r.vel; lastAng = r.ang;
    drawTargets(r);
    const n = Math.min(MAXD, r.pose.length / 10), nb = Math.min(MAXD, r.nBox);
    for (let k = 0; k < n; k++) { const t = r.tgt[k]; if (t === -2) continue; (t < 0 ? dMesh : hullMesh(t)).setColorAt(r.tidx[k], debrisColour(r.cols[k], r.slots[k])); }
    const np = pr ? Math.min(MAXD - nb, pr.list.length) : 0;
    for (let k = 0; k < np; k++) dMesh.setColorAt(nb + k, debrisColour(pInfo[pr.list[k]].col, 7919 * pr.list[k] + 1));
    if (dMesh.instanceColor) { dMesh.instanceColor.updateRange.count = (nb + np) * 3; dMesh.instanceColor.needsUpdate = true; }
    for (const [h, c] of r.hullCount) { const m = hullMesh(h); m.instanceColor.updateRange.count = c * 3; m.instanceColor.needsUpdate = true; }
    perfAdd('read', performance.now() - t0 + (r.jsMs || 0));
  }, () => { reading = Math.max(0, reading - 1); });
}
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion();
function drawDebris(now) {
  const r = snapCur; if (!r) return;
  const p = snapPrev;
  // blend from the previous read-back to the latest over the interval between them (one interval behind)
  const span = p ? Math.max(r.t - p.t, 1) : 1;
  const a = p ? Math.min(1, (now - r.t) / span) : 1;
  // (drawn once at the end of its blend, a read-back stays drawn: nothing to rebuild until the next one)
  if (!LAB.on && a >= 1 && drawnFinal === r) return;
  if (a >= 1) drawnFinal = r;
  const n = Math.min(MAXD, r.pose.length / 10);
  const lab = LAB.on; if (lab) labDrawBegin();
  for (let k = 0; k < n; k++) {
    const o = k * 10;
    const j = p && a < 1 ? p.index.get(r.gens[k] * 1048576 + r.slots[k]) : undefined;
    if (j !== undefined) {
      const q = j * 10, b = 1 - a;
      PP.set(p.pose[q] * b + r.pose[o] * a, p.pose[q + 1] * b + r.pose[o + 1] * a, p.pose[q + 2] * b + r.pose[o + 2] * a);
      QA.set(p.pose[q + 3], p.pose[q + 4], p.pose[q + 5], p.pose[q + 6]); QB.set(r.pose[o + 3], r.pose[o + 4], r.pose[o + 5], r.pose[o + 6]);
      QQ.copy(QA).slerp(QB, a);
    } else {
      PP.set(r.pose[o], r.pose[o + 1], r.pose[o + 2]); QQ.set(r.pose[o + 3], r.pose[o + 4], r.pose[o + 5], r.pose[o + 6]);
    }
    SS.set(r.pose[o + 7], r.pose[o + 8], r.pose[o + 9]);
    M4.compose(PP, QQ, SS);
    const tg = r.tgt ? r.tgt[k] : -1;
    if (tg === -1) dMesh.setMatrixAt(r.tidx ? r.tidx[k] : k, M4); else if (tg > 0) hullMesh(tg).setMatrixAt(r.tidx[k], M4);
    if (lab) {
      const sh = gpu.shapes[r.slots[k] - 1], b = sh ? sh.body : 0, vo = (b - 1) * 3;
      let sp = r.vel && vo >= 0 && vo + 2 < r.vel.length ? Math.hypot(r.vel[vo], r.vel[vo + 1], r.vel[vo + 2]) : 0;
      // (what is drawn goes from the last read-back's place to this one's: its speed on the way is the faster of
      // the two read-backs', not this one's alone. A piece that lands between them is read at rest, and is drawn
      // covering its last step of flight.)
      if (j !== undefined && p.vel && vo >= 0 && vo + 2 < p.vel.length) sp = Math.max(sp, Math.hypot(p.vel[vo], p.vel[vo + 1], p.vel[vo + 2]));
      const hv = tg > 0 ? GpuWorld.hulls.hulls[tg].vol : 1;
      labDrawn(r.gens[k] * 1048576 + r.slots[k], PP.x, PP.y, PP.z, sp, (r.balls && r.balls[k]) || tg === -2 ? 0 : 8 * SS.x * SS.y * SS.z * hv);
    }
  }
  // particles, blended the same way (matched by slot and generation)
  let np = 0, np2 = 0;
  const pHull = new Map();
  const nb = r.tgt ? Math.min(MAXD, r.nBox) : n;
  const pr = r.parts, pp = p && p.parts;
  if (pr && pr.list) {
    // (all of them: drawn as cells they do not take the box mesh's instances; those drawn as boxes stop at MAXD)
    np = pr.list.length;
    const d = pr.data, pd = pp && pp.data;
    for (let k = 0; k < np; k++) {
      const i = pr.list[k], o = i * 12, inf = pInfo[i];
      const j = pp && pp.index && a < 1 ? pp.index.get(pr.gens[k] * 1048576 + i) : undefined;
      if (j !== undefined) {
        const q = pp.list[j] * 12, b = 1 - a;
        PP.set(pd[q] * b + d[o] * a, pd[q + 1] * b + d[o + 1] * a, pd[q + 2] * b + d[o + 2] * a);
        QA.set(pd[q + 6], pd[q + 7], pd[q + 8], pd[q + 9]); QB.set(d[o + 6], d[o + 7], d[o + 8], d[o + 9]);
        QQ.copy(QA).slerp(QB, a);
      } else { PP.set(d[o], d[o + 1], d[o + 2]); QQ.set(d[o + 6], d[o + 7], d[o + 8], d[o + 9]); }
      SS.set(inf.h[0], inf.h[1], inf.h[2]);
      const vol = 8 * SS.x * SS.y * SS.z;
      // a crumb is drawn as a Voronoi cell (one of the library's, by its slot), scaled to the crumb's volume; as a
      // cube it read as a pile of boxes. (Its physics is a sphere either way.)
      const hid = inf.hull ? inf.hull : setting.chunks && GpuWorld.hulls ? 1 + (Math.imul(i + 1, 2654435761) >>> 0) % (GpuWorld.hulls.hulls.length - 1) : 0;
      if (hid) {
        const sc = Math.cbrt(1 / GpuWorld.hulls.hulls[hid].vol); SS.multiplyScalar(sc);
        M4.compose(PP, QQ, SS);
        const c = (r.hullCount ? r.hullCount.get(hid) || 0 : 0) + (pHull.get(hid) || 0);
        if (c < hullCap(hid)) { const m = hullMesh(hid); m.setMatrixAt(c, M4); m.setColorAt(c, debrisColour(inf.col || 0, i)); pHull.set(hid, (pHull.get(hid) || 0) + 1); }
      } else if (nb + np2 < MAXD) { M4.compose(PP, QQ, SS); dMesh.setMatrixAt(nb + np2, M4); np2++; }
      if (lab) { let sp = Math.hypot(d[o + 3], d[o + 4], d[o + 5]); if (j !== undefined) { const q = pp.list[j] * 12; sp = Math.max(sp, Math.hypot(pd[q + 3], pd[q + 4], pd[q + 5])); } labDrawn(-(pr.gens[k] * 1048576 + i) - 1, PP.x, PP.y, PP.z, sp, vol); }
    }
  }
  dMesh.count = nb + np2; debrisShapes = n; particlesDrawn = np;
  dMesh.instanceMatrix.updateRange.count = (nb + np2) * 16; dMesh.instanceMatrix.needsUpdate = true;
  for (const [h, m] of hullMeshes) { const c = Math.min(hullCap(h), (r.hullCount ? r.hullCount.get(h) || 0 : 0) + (pHull.get(h) || 0)); m.count = c; if (c) { m.instanceMatrix.updateRange.count = c * 16; m.instanceMatrix.needsUpdate = true; if (pHull.get(h)) { m.instanceColor.updateRange.count = c * 3; m.instanceColor.needsUpdate = true; } } }
}

