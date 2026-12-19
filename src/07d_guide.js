/* =========================================================================
   The Pale Wanderer: a white-cloaked traveller who stands by the guild.
   Talk to them (E) and they lead you, on foot, all the way to the Portal
   of Despair. They wait when you fall behind and wave you on. Once there
   they point at the vortex.
   ========================================================================= */
const GUIDE = { f: null, state: 'home', route: [], i: 0, home: null, beckon: 0, lantern: null };
function guideRoute(from, to) {
  // a straight walk, bent around water, lava and steep ground
  const pts = [], n = new V3();
  const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz), px = -dz / L, pz = dx / L;
  const okAt = (x, z) => getHeight(x, z) > 1.2 && lavaAt(x, z) < 0.05 && getNormal(x, z, n).y > 0.72;
  let side = 0;
  for (let s = 24; s < L; s += 24) {
    const bx = from.x + dx * s / L, bz = from.z + dz * s / L;
    let best = null;
    for (const o of [side, 0, 18, -18, 36, -36, 60, -60, 90, -90, 130, -130]) { const x = bx + px * o, z = bz + pz * o; if (okAt(x, z)) { best = new V3(x, 0, z); side = o * 0.6; break; } }
    if (best) pts.push(best);
  }
  pts.push(to.clone());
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
  AUDIO.greet('human');
  if (G.state === 'home') {
    const exit = BLISS.overExit || PORTAL_POS;
    // walk the open country, then come straight in along the portal's front, between the stones
    const nrm = BLISS.overPortal ? BLISS.overPortal.normal : new V3(0, 0, 1);
    const approach = exit.clone().addScaledVector(nrm, 30);
    G.route = guideRoute(f.pos, approach).filter(p => Math.hypot(p.x - PORTAL_POS.x, p.z - PORTAL_POS.z) > 45);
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
      if (dl < 3 || G.stuck > 1.6) { G.i++; G.stuck = 0; G.lastD = 1e9; if (G.i >= G.route.length) arriveGuide(); }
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
