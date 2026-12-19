/* =========================================================================
   The Red Tornado, and growing the lily back.
   In the Limbo a countdown runs. If you have not got out when it reaches
   zero, a red tornado comes. It hunts you for a couple of minutes, pulls
   you in, throws you about, and if it passes the golden lily (or catches
   you carrying it) the lily dies.
   When the storm has passed and the dust has settled, the Limbo gives up
   what it has been hiding, and the lily can be grown again:
     seed husk     left where the lily died
     bone trowel   at a broken portal ring; dig ember soil from the glowing vents
     sun shards    in the other broken rings
     rusty can     a lost traveller hands it over; fill it with tears at the weeping spring
     merge:  seed husk + ember soil   = potted seed
             rusty can + sun tear     = can of tears
             sun shard + sun shard    = sun lamp
   Plant the potted seed where the lily grew, water it, light it, and wait.
   ========================================================================= */
const STORM_IN = 240, STORM_LEN = 150, CALM_LEN = 120;
const STORM = { T: null, pos: new V3(), vel: new V3(), seekT: 0, target: null, hurtT: 0, gustT: 0, picks: [], fade: 0 };
const tornadoMat = (dark) => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uFade: { value: 0 }, uDark: { value: dark ? 1 : 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `uniform float uTime; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; float h = uv.y; p.x += sin(h*3.0 + uTime*0.9)*h*h*6.0; p.z += cos(h*2.5 + uTime*0.7)*h*h*5.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `uniform float uTime; uniform float uFade; uniform float uDark; varying vec2 vUv; ${GLSL_NOISE}
    void main(){
      float n = aw_fbm(vec2(vUv.x*7.0 - uTime*(2.2 + uDark) + vUv.y*5.0, vUv.y*4.0 - uTime*0.6));
      float bands = 0.5 + 0.5*sin(vUv.x*TAU_*3.0 + vUv.y*14.0 - uTime*6.0 + n*4.0);
      vec3 col = mix(vec3(0.09,0.01,0.01), vec3(0.9,0.16,0.06), n*bands*bands) * (1.0 - uDark*0.8);
      float a = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y)) * (0.35 + 0.65*n) * (0.55 + 0.45*bands);
      gl_FragColor = vec4(col, clamp(a * 1.7, 0.0, 0.95) * uFade);
    }`.replace(/TAU_/g, '6.2831'),
});
function buildTornado() {
  const g = new THREE.Group();
  const mk = (r0, r1, h, dark) => { const geo = new THREE.CylinderGeometry(r1, r0, h, 40, 24, true); geo.translate(0, h / 2, 0); const m = new THREE.Mesh(geo, tornadoMat(dark)); m.renderOrder = 6; m.frustumCulled = false; g.add(m); return m; };
  const outer = mk(4.5, 30, 85, false), inner = mk(2.2, 16, 80, true);
  const debris = [];
  for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(makeRock(0, 500 + i), natureMat); const s = rr(0.3, 1.2); m.scale.setScalar(s); g.add(m); debris.push({ m, a: rr(0, TAU), h: rr(2, 45), sp: rr(1, 2.2) }); }
  g.visible = false; LIMBO.scene.add(g);
  STORM.T = { g, outer, inner, debris };
}
function stormState() {
  const L = save.limbo;
  if (!L.storm) L.storm = { phase: 'wait', t: STORM_IN };
  return L.storm;
}
function resetStorm() { const L = save.limbo; L.storm = { phase: 'wait', t: STORM_IN }; if (STORM.T) { STORM.T.g.visible = false; STORM.fade = 0; } }
function startTornado() {
  const P = player, a = rr(0, TAU);
  STORM.pos.set(P.pos.x + Math.cos(a) * 90, 0, P.pos.z + Math.sin(a) * 90);
  const d = Math.hypot(STORM.pos.x, STORM.pos.z); if (d > 120) STORM.pos.multiplyScalar(120 / d);
  STORM.vel.set(0, 0, 0); STORM.seekT = 0; STORM.fade = 0; STORM.T.g.visible = true;
  AUDIO.tornadoHorn(); cam.shake = 0.8; UI.toast('tornado', '!');
  UI.flash(0.45, 0.1, '#5a0402'); setTimeout(() => UI.flash(0, 1.5), 150);
}
function killLily(torn) {
  const L = save.limbo, W = LIMBO.way;
  if (L.lilyDead) return;
  L.lilyDead = true; L.huskTaken = false; L.bed = 0; L.grow = 0;
  W.taken = true; W.carry = false; W.lily.visible = false; LIMBO.deadLily.visible = true;
  STORM.picks.forEach(p => p.taken = false);
  sparks.burst(W.seedPos.clone().add(new V3(0, 1, 0)), 120, new THREE.Color(2.4, 0.4, 0.2), 10, 0.5, 1.6, 0, 2);
  AUDIO.lostSigh(); AUDIO.riftWarn(3); UI.toast('ghostlily', '✕');
  if (torn) UI.emote(player.pos.clone().add(new V3(0, 2.6, 0)), 'tornado');
  writeSave();
}
function restoreLily() {
  const L = save.limbo, W = LIMBO.way;
  L.lilyDead = false; L.bed = 0; L.grow = 0; L.huskTaken = false;
  W.taken = false; W.lily.visible = true; LIMBO.deadLily.visible = false; updateBedLook();
}
// one call after a load, or whenever you arrive: make the world match the save
function syncLimboState() {
  const L = save.limbo; stormState();
  if (L.lilyDead) { LIMBO.way.taken = true; LIMBO.way.lily.visible = false; LIMBO.deadLily.visible = true; } else { LIMBO.deadLily.visible = false; }
  if (L.storm.phase === 'storm') { startTornado(); }
  updateBedLook();
}
function updateStorm(dt, t) {
  const L = save.limbo, S = stormState(), P = player, W = LIMBO.way, T = STORM.T;
  if (W.open) { T.g.visible = false; return; }  // the way home is open: the storm cannot reach you now
  S.t -= dt;
  if (S.phase === 'wait' && S.t <= 0) { S.phase = 'storm'; S.t = STORM_LEN; L.storms = (L.storms || 0) + 1; startTornado(); }
  else if (S.phase === 'storm' && S.t <= 0) {
    // it wears itself out
    if (L.lilyDead && !L.remnants) { S.phase = 'calm'; S.t = CALM_LEN; } else { S.phase = 'wait'; S.t = STORM_IN; }
    UI.toast('tornado', '✓');
  } else if (S.phase === 'calm' && S.t <= 0) {
    L.remnants = true; S.phase = 'wait'; S.t = STORM_IN;
    AUDIO.relic(1); UI.toast('hourglass', '✓'); UI.emote(P.pos.clone().add(new V3(0, 2.6, 0)), 'eye');
    writeSave();
  }
  // the tornado itself: it grows and strengthens the longer it rages, and each storm is fiercer than the last
  const on = S.phase === 'storm';
  const age = on ? clamp(1 - S.t / STORM_LEN) : 1;
  const fury = Math.min(0.6, (L.storms || 0) * 0.15);
  const k = (0.45 + age * 1.15) * (1 + fury);         // strength, 0.45 at birth, about 1.6 at its height
  const sc = 0.55 + age * 0.95 + fury * 0.5;          // size
  STORM.k = k; STORM.sc = sc;
  STORM.fade += ((on ? Math.min(1, S.t / 6) : 0) - STORM.fade) * Math.min(1, dt * 1.5);
  T.g.visible = STORM.fade > 0.01;
  if (!T.g.visible) return;
  T.outer.material.uniforms.uFade.value = STORM.fade; T.inner.material.uniforms.uFade.value = STORM.fade;
  if (on) {
    STORM.seekT -= dt;
    if (STORM.seekT <= 0) { STORM.seekT = rr(5, 9); STORM.target = !L.lilyDead && !W.taken && Math.random() < 0.35 ? W.seedPos : null; }
    const tg = STORM.target || P.pos;
    const dx = tg.x - STORM.pos.x, dz = tg.z - STORM.pos.z, dd = Math.hypot(dx, dz) || 1;
    const sp = (3.6 + k * 1.6) + Math.sin(t * 0.3) * 0.8;
    STORM.vel.x += ((dx / dd) * sp + Math.sin(t * 0.7) * 2 * k - STORM.vel.x) * Math.min(1, dt * 0.6);
    STORM.vel.z += ((dz / dd) * sp + Math.cos(t * 0.5) * 2 * k - STORM.vel.z) * Math.min(1, dt * 0.6);
    STORM.pos.x += STORM.vel.x * dt; STORM.pos.z += STORM.vel.z * dt;
    const r0 = Math.hypot(STORM.pos.x, STORM.pos.z); if (r0 > 122) STORM.pos.multiplyScalar(122 / r0);
  }
  STORM.pos.y = getHeight(STORM.pos.x, STORM.pos.z) - 1;
  // the funnel lurches and sways harder as it grows
  const sway = 0.04 + k * 0.05;
  T.g.position.set(STORM.pos.x + Math.sin(t * 7.3) * k * 0.6, STORM.pos.y, STORM.pos.z + Math.cos(t * 6.1) * k * 0.6);
  T.g.rotation.x = Math.sin(t * 1.3) * sway + Math.sin(t * 5.7) * sway * 0.3; T.g.rotation.z = Math.cos(t * 1.1) * sway + Math.sin(t * 4.9) * sway * 0.3;
  T.g.scale.set(sc, sc * (0.9 + age * 0.25), sc);
  T.outer.rotation.y += dt * (1.2 + k); T.inner.rotation.y -= dt * (1.8 + k * 1.4);
  for (const d of T.debris) { d.a += dt * d.sp * (0.7 + k * 0.5); const rad = 3 + d.h * 0.32; d.m.position.set(Math.cos(d.a) * rad, d.h + Math.sin(d.a * 2) * 2, Math.sin(d.a) * rad); d.m.rotation.x += dt * 2; d.m.rotation.y += dt * 1.5; }
  if (Math.random() < dt * 40 * STORM.fade * sc) smoke.spawn(STORM.pos.x + rr(-6, 6) * sc, STORM.pos.y + rr(0, 3), STORM.pos.z + rr(-6, 6) * sc, rr(-4, 4), rr(2, 6), rr(-4, 4), new THREE.Color(0.32, 0.05, 0.03), rr(2, 4) * sc, rr(2, 4));
  if (!on) return;
  stormForces(dt, t, k, sc);
  if (!L.lilyDead && !W.taken && Math.hypot(STORM.pos.x - W.seedPos.x, STORM.pos.z - W.seedPos.z) < 14 * sc) killLily(false);
}
// The wind acts on your velocity, never on your position, so your own movement always fights it.
// On foot you can barely hold your ground at the edge. Inside you are lifted and whirled round,
// but never much above a third of the funnel. Gliding (hold Space in the air) is how you get
// out: the wind bites less on a glider, and steering against it slowly wins.
function stormForces(dt, t, k, sc) {
  const P = player, W = LIMBO.way; if (P.dead) return;
  const px = P.pos.x - STORM.pos.x, pz = P.pos.z - STORM.pos.z, d = Math.hypot(px, pz) || 1e-3;
  const reach = 30 * sc + 6, core = 5 + 3 * sc;
  const near = clamp(1 - d / reach);
  cam.shake = Math.max(cam.shake || 0, near * (0.3 + k * 0.35));
  STORM.gustT -= dt; if (STORM.gustT <= 0 && d < 130) { STORM.gustT = 0.45; AUDIO.gust(clamp(1 - d / 120) * Math.min(1.3, 0.6 + k * 0.4)); }
  if (d >= reach) return;
  P.slip = clamp(near * 1.15) * 0.85;
  const nx = px / d, nz = pz / d, tx = -nz, tz = nx;     // outward, and round the funnel (counter-clockwise)
  // gusts: a force that wanders in direction and comes in surges
  STORM.gA = (STORM.gA ?? rr(0, TAU)) + (Math.sin(t * 0.9) * 1.6 + rr(-2, 2)) * dt;
  const surge = Math.max(0, Math.sin(t * 1.7 + Math.sin(t * 0.43) * 3)) ** 2;
  const grip = P.gliding ? 0.55 : P.onGround ? 0.75 : 0.9;   // how hard the wind bites
  const pull = k * 40 * near ** 1.2, swirl = k * 30 * near, gust = k * 20 * near * (0.3 + surge);
  const ax = (-nx * pull + tx * swirl + Math.cos(STORM.gA) * gust) * grip;
  const az = (-nz * pull + tz * swirl + Math.sin(STORM.gA) * gust) * grip;
  if (P.onGround) { P.vel.x += ax * dt; P.vel.z += az * dt; }
  else {
    // off the ground you ride the wind: round and round, slowly drawn to the middle
    const vt = k * 11 * near + 2, vin = k * 5 * near, gx = Math.cos(STORM.gA) * gust * 0.3, gz = Math.sin(STORM.gA) * gust * 0.3;
    const wx = tx * vt - nx * vin + gx, wz = tz * vt - nz * vin + gz, rate = P.gliding ? 3.2 : 4;
    P.vel.x += (wx - P.vel.x) * Math.min(1, dt * rate); P.vel.z += (wz - P.vel.z) * Math.min(1, dt * rate);
  }
  // the hover: while gliding, steer against the wind with what you have left
  if (P.gliding) {
    const kk = input.keys, f = camForward(), r = camRight(), mv = new V3();
    if (kk.has('KeyW')) mv.add(f); if (kk.has('KeyS')) mv.sub(f); if (kk.has('KeyD')) mv.add(r); if (kk.has('KeyA')) mv.sub(r);
    if (mv.lengthSq() > 0.01) { mv.setY(0).normalize(); P.vel.x += mv.x * 6 * dt; P.vel.z += mv.z * 6 * dt; P.st -= dt * 3 * near; }
  }
  // it turns you round with it
  const spin = (swirl / Math.max(d, 3)) * 0.6 * grip;
  P.yaw += spin * dt; cam.yaw += spin * dt * 0.35;
  // the lift: strong in the core, gentle at the skirts, and it gives out a good way below the top
  // the wind holds you up, so falls inside it never break bones; flung clear, you are on your own
  if (!P.gliding && P.vel.y < -20) P.vel.y += (-20 - P.vel.y) * Math.min(1, dt * 6);
  const g = getHeight(P.pos.x, P.pos.z), ceil = g + 6 + 9 * k * sc;
  const lift = k * 30 * clamp(1 - (d - core) / (reach * 0.45)) * clamp((ceil - P.pos.y) / 6);
  if (lift > 0.05) {
    P.vel.y += (lift - (P.gliding ? 4 : 10) * clamp((P.pos.y - ceil + 6) / 6)) * dt * grip;
    P.vel.y = Math.min(P.vel.y, 7 + k * 4);
    if (P.pos.y > g + 0.6) P.onGround = false;
  }
  if (P.pos.y > ceil) P.vel.y = Math.min(P.vel.y, -1);
  if (d < core) {
    STORM.hurtT -= dt; if (STORM.hurtT <= 0) { STORM.hurtT = 0.7; hurtPlayer(Math.round((hasRelic('aegis') ? 2 : 5) * k), null, true); }
    if (W.carry) killLily(true);
  }
}

// ---------- what the Limbo hides, and the lily bed ----------
function buildLimboRemnants() {
  const W = LIMBO.way, S = LIMBO.scene;
  // the dead lily: grey, bent, still holding a seed
  const dead = new THREE.Group(); dead.position.copy(W.lily.position);
  const dg = makeHerbGeo('ghostlily').clone(); const c = dg.attributes.color; for (let i = 0; i < c.count; i++) { const L = (c.getX(i) + c.getY(i) + c.getZ(i)) / 3 * 0.45; c.setXYZ(i, L, L * 0.95, L * 0.9); }
  const dm = new THREE.Mesh(dg, natureMat); dm.rotation.z = 0.5; dm.scale.set(1, 0.6, 1); dead.add(dm);
  dead.visible = false; S.add(dead); LIMBO.deadLily = dead;
  LIMBO.interact.push({ pos: W.seedPos, r: 2.2, icon: 'seedhusk', ok: () => save.limbo.lilyDead && !save.limbo.huskTaken && !save.limbo.bed, act: () => { save.limbo.huskTaken = true; save.inv.seedhusk++; UI.toast('seedhusk', '+1'); AUDIO.harvest(); dead.visible = false; writeSave(); } });
  // the lily bed: plant, water, light
  const bed = new THREE.Group(); bed.position.copy(W.seedPos); S.add(bed);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8, 0, TAU, 0, Math.PI / 2), M(0x3a1a10)); mound.scale.y = 0.4; bed.add(mound);
  const sprout = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.6, 5), M(0xffe08a, { glow: 1.6 })); sprout.position.y = 0.5; bed.add(sprout);
  const lamp = makeRelicMesh('aegis'); lamp.scale.setScalar(0.4); lamp.position.set(0.9, 1.5, 0); bed.add(lamp);
  LIMBO.bed = { g: bed, mound, sprout, lamp };
  const need = ['pottedseed', 'tearcan', 'sunlamp'];
  LIMBO.interact.push({ pos: W.seedPos.clone().add(new V3(0.01, 0, 0)), r: 2.4, icon: () => need[save.limbo.bed] || 'hourglass', ok: () => save.limbo.lilyDead && (save.limbo.huskTaken || save.limbo.bed > 0) && save.limbo.bed < 3, act: tendBed });
  // the remnants, which appear only once the storm has passed over a dead lily
  const ruins = LIMBO.ruins || [];
  const pick = (k, pos, icon) => { const m = new THREE.Group(); const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), M(ITEMS[k].color, { glow: 2.5 })); m.add(glow); m.position.copy(pos).add(new V3(0, 0.8, 0)); S.add(m); const p = { k, m, pos, taken: false }; STORM.picks.push(p); LIMBO.interact.push({ pos, r: 2.4, icon: icon || k, ok: () => save.limbo.remnants && !p.taken && !(k === 'trowel' && save.inv.trowel > 0), act: () => { p.taken = true; save.inv[k]++; UI.toast(k, '+1'); AUDIO.harvest(); sparks.burst(m.position.clone(), 30, new THREE.Color(ITEMS[k].color).multiplyScalar(3), 3, 0.3, 1, -1); writeSave(); } }); return p; };
  if (ruins[0]) pick('trowel', ruins[0]);
  for (let i = 1; i < Math.min(4, ruins.length); i++) pick('sunshard', ruins[i]);
  // ember vents: dig with the trowel
  LIMBO.vents = [];
  for (const [a, d] of [[0.9, 70], [3.4, 95], [5.1, 55]]) {
    const x = Math.cos(a) * d, z = Math.sin(a) * d, y = limboHeightAt(x, z);
    const v = new THREE.Mesh(new THREE.CircleGeometry(1.6, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.5, 0.15) })); v.rotation.x = -Math.PI / 2; v.position.set(x, y + 0.06, z); S.add(v);
    const vent = { pos: new V3(x, y, z), m: v };
    LIMBO.vents.push(vent);
    LIMBO.interact.push({ pos: vent.pos, r: 2.6, icon: 'embersoil', hold: () => true, holdTime: 1.2, holdColor: new THREE.Color(2.4, 0.6, 0.2), ok: () => save.limbo.remnants, act: () => {
      if (!save.inv.trowel) { AUDIO.fizzle(); UI.toast('trowel', '?'); return; }
      save.inv.embersoil++; UI.toast('embersoil', '+1'); AUDIO.harvest(); sparks.burst(vent.pos.clone().add(new V3(0, 0.5, 0)), 30, new THREE.Color(3, 0.8, 0.2), 4, 0.3, 1, -2); writeSave();
    } });
  }
  // the weeping spring
  const sx = Math.cos(4.2) * 82, sz = Math.sin(4.2) * 82, sy = limboHeightAt(sx, sz);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.0, 0.4), transparent: true, opacity: 0.85 })); pool.rotation.x = -Math.PI / 2; pool.position.set(sx, sy + 0.08, sz); S.add(pool);
  const SB = new Batch(); const SF = new Frame(SB, sx, sy - 0.3, sz); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; SF.box(0.9, 0.7, 0.9, Math.cos(a) * 3.4, 0.2, Math.sin(a) * 3.4, col(0x2a0a08), { ry: a }); } SF.cone(1.2, 7, 5, -3.8, 3.5, -1.5, col(0x120808)); for (const m of SB.build(true)) { m.removeFromParent(); S.add(m); }
  LIMBO.spring = new V3(sx, sy, sz);
  LIMBO.interact.push({ pos: LIMBO.spring, r: 3.6, icon: 'suntear', hold: () => true, holdTime: 1.0, holdColor: new THREE.Color(2.6, 1.8, 0.6), ok: () => save.limbo.remnants, act: () => { save.inv.suntear++; UI.toast('suntear', '+1'); AUDIO.wisp(3); writeSave(); } });
  // one of the lost has been keeping a rusty can all this time
  const keeper = LIMBO.lost[4];
  if (keeper) LIMBO.interact.unshift({ pos: keeper.pos, r: 2.8, icon: 'rustycan', ok: () => save.limbo.remnants && !save.inv.rustycan && !save.inv.tearcan, act: () => { keeper.look = 3; save.inv.rustycan++; UI.toast('rustycan', '+1'); UI.emote(keeper.pos.clone().add(new V3(0, 2.6, 0)), 'heartE'); AUDIO.gift(); writeSave(); } });
  updateBedLook();
}
function tendBed() {
  const L = save.limbo, need = ['pottedseed', 'tearcan', 'sunlamp'][L.bed];
  if (!save.inv[need]) { AUDIO.fizzle(); UI.toast(need, '?'); return; }
  save.inv[need]--; UI.toast(need, '-1');
  if (need === 'tearcan') { save.inv.rustycan++; }   // the can is kept, empty
  L.bed++; AUDIO.bloom();
  sparks.burst(LIMBO.way.seedPos.clone().add(new V3(0, 0.6, 0)), 40, new THREE.Color(2.6, 2.0, 0.8), 4, 0.4, 1.2, -1);
  if (L.bed === 3) L.grow = 0;
  updateBedLook(); writeSave();
}
function updateBedLook() {
  const B = LIMBO.bed; if (!B) return; const s = save.limbo.bed || 0;
  B.g.visible = !!save.limbo.lilyDead && s > 0;
  B.sprout.visible = s >= 2; B.lamp.visible = s >= 3;
  B.mound.material.color.set(s >= 2 ? 0x5a2a14 : 0x3a1a10);
}
function updateLilyBed(dt, t) {
  const L = save.limbo; if (!L.lilyDead || L.bed < 3) return;
  L.grow = (L.grow || 0) + dt;
  const k = clamp(L.grow / 40);
  LIMBO.bed.sprout.scale.setScalar(1 + k * 3); LIMBO.bed.sprout.position.y = 0.5 + k * 0.6;
  if (Math.random() < dt * (6 + k * 20)) sparks.spawn(LIMBO.way.seedPos.x + rr(-0.6, 0.6), LIMBO.way.seedPos.y + rr(0.3, 1.5), LIMBO.way.seedPos.z + rr(-0.6, 0.6), 0, rr(0.3, 1), 0, new THREE.Color(2.8, 2.2, 0.9), 0.2, 1.4);
  if (k >= 1) { restoreLily(); L.regrown = true; AUDIO.relic(2); UI.toast('ghostlily', '+1'); sparks.burst(LIMBO.way.seedPos.clone().add(new V3(0, 1, 0)), 160, new THREE.Color(3, 2.5, 1.1), 8, 0.6, 2, -1, 2); writeSave(); }
  updateBedLook();
}
function updateRemnants(dt, t) {
  const on = !!save.limbo.remnants;
  for (const p of STORM.picks) { p.m.visible = on && !p.taken && !(p.k === 'trowel' && save.inv.trowel > 0); if (p.m.visible) { p.m.rotation.y += dt * 2; p.m.position.y = p.pos.y + 0.8 + Math.sin(t * 2 + p.pos.x) * 0.15; } }
  for (const v of LIMBO.vents) v.m.material.color.setRGB(on ? 2.4 + Math.sin(t * 3 + v.pos.x) * 0.6 : 0.6, on ? 0.5 : 0.12, on ? 0.15 : 0.05);
  updateLilyBed(dt, t);
}
