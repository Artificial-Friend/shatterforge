//! The level: the Quarter. Nine lots, three by three, 40 m apart, each a building of its own kind and material,
//! modelled on a real one or a real type. They share the ground and nothing else: the engine solves each lot on its
//! own (`sim::Tiles`).
//!
//! ```text
//!   north (+z)
//!   temple (marble, dry stone)      office tower (concrete frame)        tenement (load-bearing brick)
//!   aqueduct (stone arches)         market hall (braced steel, arcade)   mill, chimney, water tower (brick, steel)
//!   white villa (concrete, render)  glass house (steel, glass)           barn (timber frame)
//!   west (-x)                                                            east (+x)
//! ```
use crate::brick::{Bricks, TICK};
use alloc::vec::Vec;

pub const PITCH_M: f32 = 40.0;
pub const N: i32 = 3;
pub fn pitch() -> i32 { (PITCH_M / TICK) as i32 }

/// What stands on a lot.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum What { Villa, GlassHouse, Barn, Aqueduct, MarketHall, Mill, Chimney, WaterTower, Temple, Office, Tenement }
/// A thing on a lot: what, the lot (i east, j north), where its design origin goes from the lot's centre (m), its turn
/// (quarter turns about the vertical).
#[derive(Clone, Copy, Debug)]
pub struct Placed { pub what: What, pub lot: (i32, i32), pub at: (f32, f32), pub quarter: u8 }
pub const OFFICE_STOREYS: i32 = 10;
pub const MILL_STOREYS: i32 = 4;
pub const TENEMENT_STOREYS: i32 = 4;
pub fn layout() -> Vec<Placed> {
    use What::*;
    alloc::vec![
        Placed { what: Villa, lot: (0, 0), at: (0.0, 0.0), quarter: 2 },
        Placed { what: GlassHouse, lot: (1, 0), at: (3.375, 4.5), quarter: 0 },
        Placed { what: Barn, lot: (2, 0), at: (0.0, 0.0), quarter: 1 },
        Placed { what: Aqueduct, lot: (0, 1), at: (0.0, 0.0), quarter: 0 },
        Placed { what: MarketHall, lot: (1, 1), at: (0.0, -2.5), quarter: 0 },
        Placed { what: Mill, lot: (2, 1), at: (-3.0, 0.0), quarter: 0 },
        Placed { what: Chimney, lot: (2, 1), at: (13.0, -12.0), quarter: 0 },
        Placed { what: WaterTower, lot: (2, 1), at: (13.5, 10.0), quarter: 0 },
        Placed { what: Temple, lot: (0, 2), at: (0.0, 0.0), quarter: 0 },
        Placed { what: Office, lot: (1, 2), at: (0.0, 0.0), quarter: 0 },
        Placed { what: Tenement, lot: (2, 2), at: (0.0, 0.0), quarter: 1 },
    ]
}
/// A lot's centre (m).
pub fn lot_centre(lot: (i32, i32)) -> (f32, f32) { ((lot.0 as f32 - (N - 1) as f32 / 2.0) * PITCH_M, (lot.1 as f32 - (N - 1) as f32 / 2.0) * PITCH_M) }
/// Where a placed thing's design origin is in the world (m).
pub fn origin(p: &Placed) -> (f32, f32) { let c = lot_centre(p.lot); (c.0 + p.at.0, c.1 + p.at.1) }
/// The lot's index as the engine counts its tiles (`sim::Tiles::tile_of`).
pub fn lot_index(lot: (i32, i32)) -> i32 { lot.1 * N + lot.0 }
/// A point of a placed thing's design (m) in the world: turned with it and moved to its place.
pub fn to_world(p: &Placed, x: f32, y: f32, z: f32) -> [f32; 3] {
    let (c, s) = [(1.0f32, 0.0f32), (0.0, 1.0), (-1.0, 0.0), (0.0, -1.0)][(p.quarter & 3) as usize];
    let o = origin(p);
    [o.0 + c * x - s * z, y, o.1 + s * x + c * z]
}
pub fn bricks_of(w: What) -> Bricks {
    match w {
        What::Villa => crate::savoye::build(),
        What::GlassHouse => crate::farnsworth::build(),
        What::Barn => crate::barn::build(),
        What::Aqueduct => crate::aqueduct::build(),
        What::MarketHall => crate::complex::build(),
        What::Mill => crate::tower::build_kind(MILL_STOREYS, 1, 3),
        What::Chimney => crate::works::chimney(),
        What::WaterTower => crate::works::water_tower(),
        What::Temple => crate::temple::build(),
        What::Office => crate::tower::build_kind(OFFICE_STOREYS, 1, 0),
        What::Tenement => crate::tower::build_kind(TENEMENT_STOREYS, 1, 1),
    }
}
/// The quarter's bricks, with joints.
pub fn build() -> Bricks {
    let mut b = Bricks::new();
    let mut sid: u16 = 0;
    for p in layout() {
        let o = bricks_of(p.what);
        let top = o.structure.iter().copied().max().unwrap_or(0);
        let at = origin(&p);
        b.place(&o, [(at.0 / TICK) as i32, 0, (at.1 / TICK) as i32], p.quarter, sid);
        sid = sid.wrapping_add(top).wrapping_add(1);
    }
    b.build_joints();
    b.log.clear();
    b
}
/// The level's simulation.
pub fn new() -> crate::sim::Sim {
    let b = build();
    let top = (0..b.len() as u32).filter(|&i| b.alive(i)).map(|i| b.tbox(i).max[1]).max().unwrap_or(0);
    let mut g = crate::sim::Sim::from_bricks(b, crate::sim::Tiles { tile: pitch(), n: N, slices: top / crate::sim::BAND + 2 });
    // A TRIAL for the reporter to judge (8 Dec, fault 1 of docs/FIX_GUIDE.md), not a decision: while joints wear and
    // none fails, the structure's time runs 6 times the clock's (Sim::wear_lapse). Page, play_check hall3 with it:
    // the market hall's part down 6 to 7 s after the last cut and at rest at 31.5 s, where on the clock it was not
    // down 35 s after. Not run with it: play_check blast bend still, the lab (qglass, qchimney, nibble).
    g.wear_lapse = 6.0;
    g
}
/// Where the player starts: on the crossing south-east of the market hall, looking at it.
pub fn start() -> crate::math::V3 { crate::math::v3(20.0, 0.26, -20.0) }

#[cfg(test)]
mod tests {
    use super::*;
    extern crate std;
    #[test] fn the_quarter_is_what_it_should_be_and_stands() {
        let t = std::time::Instant::now();
        let b = build();
        let ms = t.elapsed().as_secs_f64() * 1e3;
        let free = (0..b.len() as u32).filter(|&i| b.alive(i) && b.piece(i).is_some()).count();
        std::println!("the quarter: {} bricks ({free} free pieces), {} joints, built in {ms:.0} ms", b.alive_count(), b.live_joints);
        for p in layout() { let o = bricks_of(p.what); let free = (0..o.len() as u32).filter(|&i| o.alive(i) && o.piece(i).is_some()).count(); std::println!("  {:?}: {} bricks ({free} free pieces), {} joints", p.what, o.alive_count(), o.live_joints); }
        // each thing's own count of bricks is in it: nothing lost or doubled in placing
        let sum: usize = layout().iter().map(|p| bricks_of(p.what).alive_count()).sum();
        assert_eq!(b.alive_count(), sum);
        // everything on its own lot, inside its tile; nothing joins two lots
        let half = PITCH_M as f64 * N as f64 / 2.0;
        let lot = |i: u32| { let c = b.centroid(i); let f = |v: f64| ((v + half) / PITCH_M as f64).floor() as i32; (f(c[0]), f(c[2])) };
        for i in 0..b.len() as u32 { if !b.alive(i) { continue; } let (lo, hi) = b.box_m(i); let _ = (lo, hi); let l = lot(i); assert!(l.0 >= 0 && l.0 < N && l.1 >= 0 && l.1 < N, "a brick off the map"); }
        for j in 0..b.ja.len() { let (a, c) = (b.ja[j], b.jb[j]); if a == crate::brick::NONE { continue; } assert_eq!(lot(a), lot(c), "a joint across lots"); }
        // only loose contents are detached
        let det = b.detached();
        assert!(det.iter().all(|d| d.iter().all(|&i| b.flags[i as usize] & crate::brick::F_LOOSE != 0)), "only loose contents are detached");
        // it stands: the first structure step fails nothing, at rest and as the dynamic structure
        for dynamic in [false, true] {
            let mut g = new();
            g.dynamic = dynamic;
            let t = std::time::Instant::now();
            let f = g.structure_step(64);
            let t1 = t.elapsed().as_secs_f64() * 1e3;
            let mut more = 0;
            let t = std::time::Instant::now();
            for _ in 0..8 { g.struct_dt = 0.25; more += g.structure_step(64); }
            let t2 = t.elapsed().as_secs_f64() * 1e3 / 8.0;
            std::println!("  {}: first step {t1:.0} ms, {f} failed, worst ratio {:.3}; then {t2:.0} ms a step, {more} failed, {} lots active; {} mesh chunks",
                if dynamic { "dynamic" } else { "at rest" }, g.max_ratio, g.active.iter().filter(|&&a| a).count(), g.chunks.len());
            assert_eq!(f + more, 0, "nothing fails under its own weight");
        }
    }
    // A building that has been cut comes to rest, and then costs nothing (30 Nov; docs/KNOWN_ISSUES.md, KI-1).
    // The report: "in engineering view building is bending but then engineering view for this building going off and
    // it stays back to static". Each case: ground columns of one of the Quarter's buildings shot out with 0.9 m blasts,
    // then 100 s of structure steps at 1/30 s, the view asked for, as the page steps it.
    //
    // Limits, written with the test:
    //   - no cell is ever reported further than 1 m or 0.15 rad from where it was built (structure::DYN_FAR_MOVE,
    //     DYN_FAR_TURN: beyond that it has left), nor faster than 4.43 m/s (a fall through 1 m; nothing hits it here);
    //   - by 90 s nothing is moving and nothing is wearing, and in the last 10 s no step iterates and none writes
    //     the view: at rest it costs nothing. (90 s: a joint wears through in at most 8 s, sim.rs WEAR_MAX_S, and
    //     the longest chain seen is 46 joints one after another in parts, 58 s.)
    //   - after its first rest a lot is solved in at most half of its steps: between two events it is at rest.
    //
    // Before (the build of 25 Nov, same cuts, quarter::tests::explore_bend then): the villa with three columns out
    // had cells 9.4 m from where they were built and a plastic turn of 0.5 rad; no case but the barn and the
    // tenement was at rest after 100 s (wearing 1 to 9 joints at 0.75 to 0.97 of strength, the lot solved and its
    // view written again and again: 68 times in the 4 s after the villa first rested with one column out).
    //   cargo test --release -p sf-demo a_cut_building_rests -- --nocapture     (SF_WHAT=office SF_CUT=6 for one)
    fn cut_and_watch(what: What, ncut: usize, verbose: bool) -> (f64, f64, usize, usize, usize, f64, std::string::String, usize, usize) {
        use crate::math::v3;
        let (rad, dt) = (0.9f32, 1.0f32 / 30.0);
        let pl = layout().into_iter().find(|p| p.what == what).unwrap();
        let lot = lot_index(pl.lot) as usize;
        let mut g = new(); g.dynamic = true; g.view_want = true; match std::env::var("SF_WEAR").as_deref() { Ok("clock") => g.wear_lapse = 1.0, Ok("skip") => { g.wear_lapse = 1.0; g.wear_jump = true; } Ok("lapse") => g.wear_lapse = std::env::var("SF_LAPSE").ok().and_then(|v| v.parse().ok()).unwrap_or(6.0), Ok("off") => { g.wear_lapse = 1.0; g.no_wear = true; } _ => {} }
        g.structure_step(64);
        g.view_in = g.view_out.clone(); g.view_apply(1.0, true);
        // the ground storey's columns and piers of this lot: slender bricks standing through 1.2 to 1.4 m
        let tl = g.tiles;
        let mut cols: Vec<[f64; 3]> = Vec::new();
        for i in 0..g.b.len() as u32 { if !g.b.alive(i) || g.b.flags[i as usize] & crate::brick::F_LOOSE != 0 { continue; } if tl.tile_of(g.b.x[i as usize] as i32, g.b.z[i as usize] as i32) as usize != lot { continue; }
            let (c, h) = g.b.box_m(i); if c[1] - h[1] < 1.2 && c[1] + h[1] > 1.4 && h[0] < 0.65 && h[2] < 0.65 && h[1] > 0.3 { cols.push([c[0], 1.5, c[2]]); } }
        cols.sort_by(|a, b| (a[0], a[2]).partial_cmp(&(b[0], b[2])).unwrap()); cols.dedup_by(|a, b| (a[0] - b[0]).abs() < 0.3 && (a[2] - b[2]).abs() < 0.3);
        for c in cols.iter().take(ncut) { for y in [0.9f32, 2.2] { g.blast(v3(c[0] as f32, y, c[2] as f32), rad); } }
        let (mut far, mut fast, mut first_rest, mut last_busy, mut solved_after, mut steps_after) = (0.0f64, 0.0f64, None, 0usize, 0usize, 0usize);
        let total = 3000usize;
        // (the longest spell with nothing done that work followed: steps)
        let (mut idle, mut gap) = (0usize, 0usize);
        for step in 0..total {
            g.struct_dt = dt; let n = g.structure_step(64);
            let wrote = g.view_out.len() > 2;
            if wrote { g.view_in = g.view_out.clone(); g.view_apply(1.0, true); }
            let st = g.dynst.get(&lot);
            // (the iterations of this step, over the lots it analysed: a lot at rest and left alone is not analysed,
            // and its own count is then its last step's)
            let (disp, turn, mv, speed) = st.map(|s| (s.0.max_disp(), s.0.max_turn(), s.1.moving(), s.1.speed)).unwrap_or((0.0, 0.0, false, 0.0));
            let (its, mv, speed) = (g.dyn_its, mv && g.moving, if g.moving { speed } else { 0.0 });
            far = far.max(disp).max(turn / crate::structure::DYN_FAR_TURN * crate::structure::DYN_FAR_MOVE); fast = fast.max(speed);
            if first_rest.is_none() && !mv && n == 0 && step > 4 { first_rest = Some(step); }
            if first_rest.is_some() { steps_after += 1; if its > 0 { solved_after += 1; } }
            if mv || n > 0 || its > 0 || wrote || g.wearing > 0 { last_busy = step; }
            if mv || n > 0 || its > 0 || wrote { if first_rest.is_some() { gap = gap.max(idle); } idle = 0; } else { idle += 1; }
            if verbose && (step % 150 == 0 || n > 0) { std::println!("{step:4} moving {mv} its {its:3} failed {n:2} sag {:7.1} mm wearing {} worn {} pieces {} lot ratio {:.3}", disp * 1e3, g.wearing, g.worn_total, g.pieces.len(), g.tile_ratio.get(lot).copied().unwrap_or(0.0)); }
        }
        let line = std::format!("{what:?}, {ncut} of {} columns out: furthest cell {:.0} mm, fastest {:.2} m/s; first at rest after {:.1} s; busy until {:.1} s; solved in {} of {} steps after its first rest; longest wait before more work {:.1} s; at the end {} joints failed, {} worn, {} pieces, lot at {:.3}",
            cols.len(), far * 1e3, fast, first_rest.unwrap_or(total) as f32 * dt, last_busy as f32 * dt, solved_after, steps_after, gap as f32 * dt, g.failed_total, g.worn_total, g.pieces.len(), g.tile_ratio.get(lot).copied().unwrap_or(0.0));
        (far, fast, last_busy, solved_after, steps_after, dt as f64, line, gap, g.failed_total as usize)
    }
    #[test] fn a_cut_building_rests() {
        let one = std::env::var("SF_WHAT").ok();
        let cases: Vec<(What, usize)> = match one.as_deref() {
            Some(w) => { let what = match w { "hall" => What::MarketHall, "mill" => What::Mill, "tenement" => What::Tenement, "barn" => What::Barn, "glass" => What::GlassHouse, "villa" => What::Villa, _ => What::Office }; std::vec![(what, std::env::var("SF_CUT").ok().and_then(|v| v.parse().ok()).unwrap_or(3))] }
            None => std::vec![(What::Office, 1), (What::Office, 6), (What::Villa, 1), (What::Villa, 3), (What::MarketHall, 3), (What::MarketHall, 6), (What::Mill, 3), (What::GlassHouse, 3), (What::GlassHouse, 6), (What::Tenement, 6), (What::Barn, 6)],
        };
        // (joints failed by the end with wear on the clock, SF_WEAR=clock, 7 Dec: what each case comes to)
        let clock = [19usize, 76, 4, 1373, 117, 427, 393, 45, 39, 1553, 0];
        let mut bad = Vec::new();
        for (k, (what, ncut)) in cases.into_iter().enumerate() {
            let (far, fast, last_busy, solved, after, dt, line, gap, failed) = cut_and_watch(what, ncut, one.is_some());
            std::println!("{line}");
            if far > crate::structure::DYN_FAR_MOVE + 1e-6 { bad.push(std::format!("{what:?} {ncut}: a cell {:.2} m from where it was built", far)); }
            if fast > 4.43 + 1e-3 { bad.push(std::format!("{what:?} {ncut}: a cell at {fast:.2} m/s")); }
            if last_busy as f64 * dt > 90.0 { bad.push(std::format!("{what:?} {ncut}: still busy at {:.0} s", last_busy as f64 * dt)); }
            // (7 Dec, the reporter's video: "bending, then static again". Printed, not yet limited: with wear on the
            // clock the longest wait at rest before more work is 0.5 to 7.8 s in 10 of these 11 cases. Two trials
            // judged here: SF_WEAR=off, no wear, rests at once but 6 of the 11 stand at 0.999 of strength with
            // 17, 44, 0, 9, 111, 423, 229, 43, 37, 1553, 0 joints failed, and on the page the glass house and the
            // chimney no longer came down; SF_WEAR=skip, `Sim::wear_jump`, waits of 0.1 s and the clock's joints in
            // 10 of 11, but not a fix on the page, where debris loads the floors. These cases have no debris: they
            // do not show the video's fault. For the trials only: a wait over 0.5 s, joints failed over 15% from the clock's.)
            if std::env::var("SF_WEAR").is_ok() {
                if gap as f64 * dt > 0.5 { bad.push(std::format!("{what:?} {ncut}: at rest for {:.1} s, then more work (busy until {:.1} s)", gap as f64 * dt, last_busy as f64 * dt)); }
                if one.is_none() { let want = clock[k]; if (failed as f64 - want as f64).abs() > (0.15 * want as f64).max(3.0) { bad.push(std::format!("{what:?} {ncut}: {failed} joints failed, {want} with wear on the clock")); } }
            }
            if after > 0 && 2 * solved > after { bad.push(std::format!("{what:?} {ncut}: solved in {solved} of {after} steps after its first rest")); }
        }
        assert!(bad.is_empty(), "{}", bad.join("; "));
    }
    // The market hall cut as `play_check hall3` cuts it (the reporter's video of 7 Dec): four rounds of two column
    // positions, at 2, 7, 13 and 20 s, 30 structure steps a second. Prints each second: steps moving, joints failed,
    // wearing, worn so far.   cargo test --release -p sf-demo hall3_native -- --ignored --nocapture   (SF_WEAR=skip|off)
    #[test] #[ignore] fn hall3_native() {
        use crate::math::v3;
        let dt = 1.0f32 / 30.0;
        let mut g = new(); g.dynamic = true; g.view_want = true;
        match std::env::var("SF_WEAR").as_deref() { Ok("clock") => g.wear_lapse = 1.0, Ok("skip") => { g.wear_lapse = 1.0; g.wear_jump = true; } Ok("lapse") => g.wear_lapse = std::env::var("SF_LAPSE").ok().and_then(|v| v.parse().ok()).unwrap_or(6.0), Ok("off") => { g.wear_lapse = 1.0; g.no_wear = true; } _ => {} }
        g.structure_step(64); g.view_in = g.view_out.clone(); g.view_apply(1.0, true);
        let rounds: [(usize, [[f32; 2]; 2]); 4] = [(60, [[9.0, -11.625], [6.0, -11.625]]), (210, [[3.0, -11.625], [9.0, -8.5]]), (390, [[9.0, -2.5], [6.0, -8.5]]), (600, [[3.0, -8.5], [9.0, 3.5]])];
        let (mut mvs, mut fails, mut solves) = (0usize, 0usize, 0usize);
        let secs: usize = std::env::var("SF_SECS").ok().and_then(|v| v.parse().ok()).unwrap_or(60);
        for step in 0..secs * 30 {
            for (at, cs) in &rounds { if *at == step { for c in cs { for y in [0.9f32, 2.2] { g.blast(v3(c[0], y, c[1]), 0.9); } } } }
            g.struct_dt = dt; let n = g.structure_step(48);
            if g.view_out.len() > 2 { g.view_in = g.view_out.clone(); g.view_apply(1.0, true); }
            if g.moving { mvs += 1; } fails += n; if g.dyn_its > 0 { solves += 1; }
            if step % 30 == 29 { std::println!("{:3} s: moving {mvs:2} solved {solves:2} failed {fails:4} wearing {:3} worn {:4} failed in all {:5} pieces {} worst {:.3}", step / 30 + 1, g.wearing, g.worn_total, g.failed_total, g.pieces.len(), g.max_ratio); mvs = 0; fails = 0; solves = 0; }
        }
    }
    // What the cap on failures a step does to a building that has lost its legs (8 Dec, the reporter's second video:
    // the temple's roof stood in the air for 40 s at "90,000% of strength"). Cuts SF_CUT ground columns of SF_WHAT
    // (temple, aqueduct, hall, office) and steps with at most SF_MAXFAIL failures a step (the page: 48), 30 steps a
    // second. Prints each second: joints failed so far, the lot's worst ratio, fastest cell, furthest cell, steps
    // moving, iterations, the slowest step (ms), bricks still in the structure above 3 m.
    //   SF_WHAT=temple SF_CUT=30 SF_MAXFAIL=48 cargo test --release -p sf-demo fall_cap -- --ignored --nocapture
    #[test] #[ignore] fn fall_cap() {
        use crate::math::v3;
        let what = match std::env::var("SF_WHAT").as_deref() { Ok("aqueduct") => What::Aqueduct, Ok("hall") => What::MarketHall, Ok("office") => What::Office, _ => What::Temple };
        let ncut: usize = std::env::var("SF_CUT").ok().and_then(|v| v.parse().ok()).unwrap_or(30);
        let maxf: usize = std::env::var("SF_MAXFAIL").ok().and_then(|v| v.parse().ok()).unwrap_or(48);
        let secs: usize = std::env::var("SF_SECS").ok().and_then(|v| v.parse().ok()).unwrap_or(40);
        // (SF_JOBDT: the time a step is told has passed since the last, s; the page tells it the real time, 1 s at
        // most, and the engine steps the structure by 0.1 s of it at most. SF_ITS: the solver's iterations a step at
        // most, for the 16 to 128 it has. SF_KICK: one hit of so many N s on the first column's top at 1 s.)
        let dt: f32 = std::env::var("SF_JOBDT").ok().and_then(|v| v.parse().ok()).unwrap_or(1.0 / 30.0);
        let max_it: usize = std::env::var("SF_ITS").ok().and_then(|v| v.parse().ok()).unwrap_or(0);
        let kick: f64 = std::env::var("SF_KICK").ok().and_then(|v| v.parse().ok()).unwrap_or(0.0);
        let pl = layout().into_iter().find(|p| p.what == what).unwrap();
        let lot = lot_index(pl.lot) as usize;
        let mut g = new(); g.dynamic = true; g.view_want = true;
        g.structure_step(64); g.view_in = g.view_out.clone(); g.view_apply(1.0, true);
        let tl = g.tiles;
        let on_lot = |g: &crate::sim::Sim, i: u32| g.b.alive(i) && g.b.flags[i as usize] & (crate::brick::F_LOOSE | crate::brick::F_DYNAMIC) == 0 && tl.tile_of(g.b.x[i as usize] as i32, g.b.z[i as usize] as i32) as usize == lot;
        let mut cols: Vec<[f64; 3]> = Vec::new();
        for i in 0..g.b.len() as u32 { if !on_lot(&g, i) { continue; } let (c, h) = g.b.box_m(i); if c[1] - h[1] < 1.2 && c[1] + h[1] > 1.4 && h[0] < 0.65 && h[2] < 0.65 && h[1] > 0.3 { cols.push([c[0], 1.5, c[2]]); } }
        cols.sort_by(|a, b| (a[0], a[2]).partial_cmp(&(b[0], b[2])).unwrap()); cols.dedup_by(|a, b| (a[0] - b[0]).abs() < 0.3 && (a[2] - b[2]).abs() < 0.3);
        std::println!("{what:?}: {} columns, {} cut, at most {maxf} failures a step", cols.len(), ncut.min(cols.len()));
        for c in cols.iter().take(ncut) { for y in [0.9f32, 2.2] { g.blast(v3(c[0] as f32, y, c[2] as f32), 0.9); } }
        // (SF_SWEEP=1: everything of the lot between 0.5 and 3 m is blasted away, on a grid: nothing holds what is above)
        if std::env::var("SF_SWEEP").is_ok() {
            let (mut lo, mut hi) = ([f32::MAX; 2], [f32::MIN; 2]);
            for i in 0..g.b.len() as u32 { if on_lot(&g, i) { let (c, h) = g.b.box_m(i); lo[0] = lo[0].min((c[0] - h[0]) as f32); hi[0] = hi[0].max((c[0] + h[0]) as f32); lo[1] = lo[1].min((c[2] - h[2]) as f32); hi[1] = hi[1].max((c[2] + h[2]) as f32); } }
            let mut x = lo[0]; while x <= hi[0] { let mut z = lo[1]; while z <= hi[1] { for y in [1.0f32, 2.4] { g.blast(v3(x, y, z), 1.2); } z += 1.4; } x += 1.4; }
            let low = (0..g.b.len() as u32).filter(|&i| on_lot(&g, i) && { let (c, h) = g.b.box_m(i); c[1] - h[1] < 2.0 && c[1] + h[1] > 1.2 }).count();
            std::println!("swept: {low} bricks of the lot still cross 1.2 to 2.0 m");
        }
        let (mut mvs, mut its, mut slow, mut fast, mut worst) = (0usize, 0usize, 0.0f64, 0.0f32, 0.0f32);
        let (mut capped, mut rest_at) = (0usize, None);
        for step in 0..secs * 30 {
            if kick > 0.0 && step == 30 { if let Some(c) = cols.last() { if lot < g.active.len() { g.active[lot] = true; } g.kicks.push(([c[0], 4.0, c[2]], [-kick, 0.0, 0.0], crate::structure::KICK_TIME)); std::println!("a hit of {kick} N s at {:?}", [c[0], 4.0, c[2]]); } }
            if max_it > 0 { if let Some(st) = g.dynst.get_mut(&lot) { st.1.max_it = max_it; } }
            let t = std::time::Instant::now();
            g.struct_dt = dt; let nf = g.structure_step(maxf);
            if g.dyn_capped { capped += 1; }
            if step > 4 && (g.moving || nf > 0) { rest_at = None; } else if rest_at.is_none() { rest_at = Some(step); }
            slow = slow.max(t.elapsed().as_secs_f64() * 1e3);
            if g.view_out.len() > 2 { g.view_in = g.view_out.clone(); g.view_apply(1.0, true); }
            if g.moving { mvs += 1; } its = its.max(g.dyn_its); fast = fast.max(g.dyn_speed); worst = worst.max(g.tile_ratio.get(lot).copied().unwrap_or(0.0));
            if step % 30 == 29 {
                let up = (0..g.b.len() as u32).filter(|&i| on_lot(&g, i) && g.b.box_m(i).0[1] > 3.0).count();
                let far = g.dynst.get(&lot).map(|s| s.0.max_disp()).unwrap_or(0.0);
                std::println!("{:3} steps: failed {:5} worst {:9.1} fastest {:9.2} m/s furthest {:7.1} mm moving {mvs:2} its {its:3} slowest step {slow:7.1} ms capped {capped:2} standing above 3 m {up}, pieces {}", step + 1, g.failed_total, worst, fast, far * 1e3, g.pieces.iter().filter(|p| !p.is_empty()).count());
                mvs = 0; its = 0; slow = 0.0; fast = 0.0; worst = 0.0; capped = 0;
            }
        }
        std::println!("at rest from step {:?} (each step told {dt} s; the structure's clock moves {:.3} s a step)", rest_at, dt.clamp(1.0 / 120.0, crate::sim::DYN_MAX_DT));
    }
    // What re-meshing one chunk of the standing structure costs (8 Dec, the reporter's second video: the page's frame
    // grew to 150 ms). `Sim::remesh` asks every brick of the world whether it is in the chunk.
    //   cargo test --release -p sf-demo remesh_cost -- --ignored --nocapture
    #[test] #[ignore] fn remesh_cost() {
        let mut g = new(); g.mesh = true;
        let n = g.chunks.len();
        let time = |g: &mut crate::sim::Sim| { let t = std::time::Instant::now(); for k in 0..n as i32 { g.remesh(k); } t.elapsed().as_secs_f64() * 1e3 / n as f64 };
        let bricks = |g: &crate::sim::Sim| (0..g.b.len() as u32).filter(|&i| g.b.alive(i)).count();
        std::println!("{} bricks, {n} chunks: {:.3} ms a chunk re-meshed", bricks(&g), time(&mut g));
        // (the temple's lot shot through on a grid, as hits split its bricks)
        let pl = layout().into_iter().find(|p| p.what == What::Temple).unwrap(); let (cx, cz) = lot_centre(pl.lot);
        let mut x = cx - 12.0; while x <= cx + 12.0 { let mut z = cz - 20.0; while z <= cz + 20.0 { for y in [1.5f32, 4.0, 6.5] { g.blast(crate::math::v3(x, y, z), 0.5); } z += 2.0; } x += 2.0; }
        std::println!("{} bricks, {n} chunks: {:.3} ms a chunk re-meshed", bricks(&g), time(&mut g));
    }
    #[test] fn nothing_in_the_quarter_wears_left_alone() {
        // A joint loaded past 0.7 of its strength wears (engine: wear_joints) and gives way in time: a building that
        // stands near its limit comes down by itself. Left alone for 10 s of structure checks, no joint of the
        // quarter is wearing and every lot has gone quiet. (The villa, turned half round on its lot, stood at 0.79
        // where it stands at 0.69 as designed: its ramp's spine wall touched the roof slabs' edges. 15 Nov.)
        let mut g = new();
        g.structure_step(64);
        for _ in 0..40 { g.struct_dt = 0.25; g.structure_step(64); }
        std::println!("the quarter after 10 s: worst ratio {:.3}, wearing {}, worn {}, failed {}, active {:?}", g.max_ratio, g.wearing, g.worn_total, g.failed_total, g.active);
        assert!(g.wearing == 0 && g.worn_total == 0 && g.failed_total == 0);
        assert!(g.active.iter().all(|&a| !a), "every lot is quiet");
    }
    #[test] fn a_design_point_lands_where_its_brick_does() {
        // the villa is turned half round: its entrance (design z = -4.75 - 4.5, the half round of glass) faces north
        let l = layout();
        let v = l.iter().find(|p| p.what == What::Villa).unwrap();
        let w = to_world(v, 0.0, 1.0, -9.25);
        assert!((w[0] + 40.0).abs() < 1e-4 && (w[2] - (-40.0 + 9.25)).abs() < 1e-4, "{w:?}");
        let mut g = new();
        // a ray down the aqueduct's line at the height of its channel's floor meets it at its west end
        let a = l.iter().find(|p| p.what == What::Aqueduct).unwrap();
        let o = to_world(a, -30.0, 8.375, 0.0);
        let t = g.raycast(crate::math::v3(o[0], o[1], o[2]), crate::math::v3(1.0, 0.0, 0.0), 100.0);
        assert!((t - (30.0 - 12.75)).abs() < 0.01, "the channel's west end, 12.75 m from the aqueduct's middle: {t}");
        // the barn is turned a quarter: its great door (the south gable in its design) faces east. A ray from the east
        // along its middle, 1.3 m up, goes in through the door, over the cart and past the bales, to the far gable's
        // boards (design z = 11.5)
        let bn = l.iter().find(|p| p.what == What::Barn).unwrap();
        let o = to_world(bn, 0.0, 1.3, -20.0);
        assert!((o[0] - 60.0).abs() < 1e-4 && (o[2] + 40.0).abs() < 1e-4, "{o:?}");
        let t = g.raycast(crate::math::v3(o[0], o[1], o[2]), crate::math::v3(-1.0, 0.0, 0.0), 100.0);
        assert!((t - (20.0 + 11.5)).abs() < 0.01, "through the door to the far gable: {t}");
    }
}
