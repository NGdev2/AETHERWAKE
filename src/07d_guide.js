/* =========================================================================
   The Pale Wanderer: a white-cloaked traveller who stands by the guild.
   Talk to them (E) and they lead you, on foot, all the way to the Portal
   of Despair. They wait when you fall behind and wave you on. Once there
   they point at the vortex.
   ========================================================================= */
const GUIDE = { f: null, state: 'home', route: [], i: 0, home: null, beckon: 0, lantern: null };
// ---------- finding a way on foot ----------
// A grid search over the land between them: water, lava, steep slopes and anything solid
// (houses, walls, trees, rocks, roots) are blocked. The grid path is then pulled taut, so
// they walk in long straight lines and only turn where they have to.
const GCELL = 3;
const _gn = new V3();
function guideBlocked(x, z) {
  const h = getHeight(x, z);
  if (h < 1.2 || lavaAt(x, z) > 0.05 || getNormal(x, z, _gn).y < 0.72) return true;
  for (const c of collidersNear(x, z)) {
    if (!insideFoot(c, x, z, 0.9)) continue;
    const top = topAt(c, x, z);
    if (top !== undefined && top < h + STEP_UP) continue;          // low enough to step onto
    const bottom = c.peak !== undefined ? c.base : c.bottom;
    if (bottom !== undefined && bottom > h + 2.2) continue;        // overhead (caps, bridges)
    return true;
  }
  return false;
}
function guideClear(a, b) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 1.2);
  for (let i = 1; i < n; i++) { const k = i / n; if (guideBlocked(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)) return false; }
  return true;
}
function guideRoute(from, to) {
  const M = 90;
  const x0 = Math.min(from.x, to.x) - M, z0 = Math.min(from.z, to.z) - M;
  const W = Math.ceil((Math.max(from.x, to.x) + M - x0) / GCELL), H = Math.ceil((Math.max(from.z, to.z) + M - z0) / GCELL);
  const N = W * H, cx = (i) => x0 + (i % W + 0.5) * GCELL, cz = (i) => z0 + (Math.floor(i / W) + 0.5) * GCELL;
  const idx = (x, z) => clamp(Math.floor((z - z0) / GCELL), 0, H - 1) * W + clamp(Math.floor((x - x0) / GCELL), 0, W - 1);
  const block = new Int8Array(N).fill(-1), gs = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const isBlocked = (i) => { if (block[i] < 0) block[i] = guideBlocked(cx(i), cz(i)) ? 1 : 0; return block[i] === 1; };
  // start and goal may sit right beside a wall: snap them to the nearest open cell
  const open = (i) => { if (!isBlocked(i)) return i; for (let r = 1; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const x = i % W + dx, z = Math.floor(i / W) + dz; if (x < 0 || z < 0 || x >= W || z >= H) continue; const j = z * W + x; if (!isBlocked(j)) return j; } return i; };
  const s = open(idx(from.x, from.z)), g = open(idx(to.x, to.z)), gx = g % W, gz = Math.floor(g / W);
  const hcost = (i) => { const dx = Math.abs(i % W - gx), dz = Math.abs(Math.floor(i / W) - gz); return (Math.max(dx, dz) + 0.414 * Math.min(dx, dz)) * GCELL; };
  // binary heap on f
  const heap = [], hf = [];
  const push = (i, f) => { heap.push(i); hf.push(f); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= hf[k]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; [hf[p], hf[k]] = [hf[k], hf[p]]; k = p; } };
  const pop = () => { const top = heap[0], li = heap.pop(), lf = hf.pop(); if (heap.length) { heap[0] = li; hf[0] = lf; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && hf[l] < hf[m]) m = l; if (r < heap.length && hf[r] < hf[m]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; [hf[m], hf[k]] = [hf[k], hf[m]]; k = m; } } return top; };
  gs[s] = 0; push(s, hcost(s));
  let best = s, bestH = hcost(s), steps = 0;
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.length && steps++ < 200000) {
    const i = pop(); if (closed[i]) continue; closed[i] = 1;
    if (i === g) { best = g; break; }
    const hc = hcost(i); if (hc < bestH) { bestH = hc; best = i; }
    const ix = i % W, iz = Math.floor(i / W);
    for (const [dx, dz, c] of DIRS) {
      const x = ix + dx, z = iz + dz; if (x < 0 || z < 0 || x >= W || z >= H) continue;
      const j = z * W + x; if (closed[j] || isBlocked(j)) continue;
      if (dx && dz && (isBlocked(iz * W + x) || isBlocked(z * W + ix))) continue;   // no cutting corners
      const ng = gs[i] + c * GCELL * (1 + (getHeight(cx(j), cz(j)) < 2.2 ? 0.5 : 0));  // prefer keeping off the shore
      if (ng < gs[j]) { gs[j] = ng; came[j] = i; push(j, ng + hcost(j)); }
    }
  }
  // walk back, then pull the string tight
  const raw = []; for (let i = best; i >= 0; i = came[i]) { raw.push(new V3(cx(i), 0, cz(i))); if (i === s) break; }
  raw.reverse();
  if (best === g) raw.push(to.clone());
  const pts = []; let a = from.clone();
  for (let k = 1; k < raw.length; ) {
    let far = k;
    for (let m = raw.length - 1; m > k; m--) if (m - k < 60 && guideClear(a, raw[m])) { far = m; break; }
    a = raw[far]; pts.push(a); k = far + 1;
  }
  if (!pts.length) pts.push(to.clone());
  return pts;
}
function setupGuide() {
  const d = guild.door, a = Math.atan2(PORTAL_POS.x - d.x, PORTAL_POS.z - d.z);
  const p = findLand(d.x + Math.sin(a) * 12 - 4, d.z + Math.cos(a) * 12 + 8, 1, 120, 0.85);
  const look = randomLook(mulberry32(808), { gender: 'm', hair: 0xf4f4f8, hairStyle: 'long', eye: 0xb8c8ff, coat: 0xe8e6ee, coat2: 0xc8c6d0, trim: 0x9aa0c8, shirt: 0xd8d6e0, pants: 0x8a8898, hat: 'brim', hatC: 0xdcdae4, long: true });
  const f = spawnFolk('human', p, look, { wander: 0, yaw: Math.atan2(d.x - p.x, d.z - p.z) });
  const lan = mesh(new THREE.IcosahedronGeometry(0.11, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 3.2) }), 0, -0.14, 0, f.R.handL); lan.castShadow = false;
  GUIDE.f = f; GUIDE.home = p.clone(); GUIDE.lantern = lan;
  INTERACT.push({ pos: f.pos, r: 2.8, icon: () => GUIDE.state === 'home' ? 'portal' : 'hand', ok: () => !player.mount || GUIDE.state !== 'home', act: talkGuide });
}
function talkGuide() {
  const G = GUIDE, f = G.f;
  AUDIO.greet('human'); if (f.R.face) f.R.face.talk = 1.8;
  if (G.state === 'home') {
    const exit = BLISS.overExit || PORTAL_POS;
    // walk the open country, then come straight in along the portal's front, between the stones
    const nrm = BLISS.overPortal ? BLISS.overPortal.normal : new V3(0, 0, 1);
    const approach = exit.clone().addScaledVector(nrm, 30);
    G.route = guideRoute(f.pos, approach);
    G.route.push(approach, exit.clone().addScaledVector(nrm, 14), exit.clone());
    G.i = 0; G.state = 'lead'; G.stuck = 0; G.lastD = 1e9;
    f.leading = true; f.gesture = 1.6; f.gestureKind = 1;
    f.yaw = Math.atan2(G.route[0].x - f.pos.x, G.route[0].z - f.pos.z);
    UI.emote(f.pos.clone().add(new V3(0, 2.7, 0)), 'portal');
  } else if (G.state === 'there') {
    f.yaw = Math.atan2(PORTAL_POS.x - f.pos.x, PORTAL_POS.z - f.pos.z); f.gesture = 2; f.gestureKind = 1;
    UI.emote(f.pos.clone().add(new V3(0, 2.7, 0)), 'portal');
  } else UI.emote(f.pos.clone().add(new V3(0, 2.7, 0)), 'heartE');
}
function updateGuide(dt, t) {
  const G = GUIDE, f = G.f; if (!f) return;
  const P = player, d = Math.hypot(P.pos.x - f.pos.x, P.pos.z - f.pos.z);
  if (Math.random() < dt * 5 && d < 60) sparks.spawn(f.pos.x + rr(-0.3, 0.3), f.pos.y + rr(0.2, 2), f.pos.z + rr(-0.3, 0.3), 0, rr(0.2, 0.6), 0, new THREE.Color(2, 2, 2.4), 0.16, 1.4, -0.2);
  if (G.state === 'lead') {
    const wp = G.route[G.i];
    const dir = new V3(wp.x - f.pos.x, 0, wp.z - f.pos.z);
    const ahead = (P.pos.x - f.pos.x) * dir.x + (P.pos.z - f.pos.z) * dir.z > 0;
    if (d > 22 && !ahead) {
      // wait and wave the traveller on
      f.target = null; f.speed = 0;
      f.yaw += angDiff(f.yaw, Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z)) * Math.min(1, dt * 4);
      G.beckon -= dt; if (G.beckon <= 0 && d < 130) { G.beckon = 3; f.gesture = 1.4; f.gestureKind = 0; UI.emote(f.pos.clone().add(new V3(0, 2.7, 0)), 'hand'); }
    } else {
      f.speed = P.mount ? 9.5 : d < 9 || ahead ? 7.2 : 5.8;
      f.target = wp;
      // if something is in the way, give up on this waypoint and head for the next
      const dl = dir.length();
      if (dl < G.lastD - 0.3) { G.lastD = dl; G.stuck = 0; } else G.stuck += dt;
      if (dl < 2.2) { G.i++; G.stuck = 0; G.lastD = 1e9; if (G.i >= G.route.length) arriveGuide(); }
      else if (G.stuck > 1.2) {
        // blocked after all: find a fresh way from where they stand to the rest of the route
        G.stuck = 0; G.lastD = 1e9; G.replans = (G.replans || 0) + 1;
        const goal = G.route[Math.min(G.route.length - 1, G.i + 1)];
        if (G.replans > 6) { G.i++; G.replans = 0; if (G.i >= G.route.length) arriveGuide(); }
        else { const sidestep = guideRoute(f.pos, goal); G.route.splice(G.i, Math.min(2, G.route.length - G.i), ...sidestep); }
      } else if (dl < G.lastD + 0.01 && G.stuck < 0.05) G.replans = 0;
    }
  } else if (G.state === 'there') {
    // once you have crossed over, or wandered far away, they go home
    if (DIM !== 'over' || d > 260) { f.pos.copy(G.home); f.home.copy(G.home); f.target = null; G.state = 'home'; f.leading = false; f.speed = 0; }
  }
}
function arriveGuide() {
  const G = GUIDE, f = G.f;
  G.state = 'there'; f.target = null; f.speed = 0; f.leading = false; f.home.copy(f.pos);
  f.yaw = Math.atan2(PORTAL_POS.x - f.pos.x, PORTAL_POS.z - f.pos.z);
  f.gesture = 3; f.gestureKind = 1;
  UI.emote(f.pos.clone().add(new V3(0, 2.7, 0)), 'portal'); AUDIO.greet('human');
  sparks.burst(f.pos.clone().add(new V3(0, 1.4, 0)), 40, new THREE.Color(2.5, 2.5, 3), 4, 0.3, 1, -1);
}
