/* =========================================================================
   The First Makers: an ancient civilization that built the portals long
   before the guild, and hid what was left of their craft beneath the
   Lumen Tree.

   The trail, which nothing on the HUD gives away:
     1. A worn rune stone half-buried in the Lumen Tree's roots, on the
        village side, glimmering faintly. Touching it shows a glyph and
        points to the next stone.
     2. A rune stone on top of the nearest floating island.
     3. A rune stone in the heart of the Pale Grove, in the Blissless.
     4. A sealed door in the hill on the far side of the Lumen Tree, which
        looks like rock. It has three stone dials: turn each to the glyph
        its stone showed and the door sinks into the ground.
   Inside, the Vault of the First Makers holds their oldest technology:
   an orrery, a guardian automaton, gears, a star map, the first portal,
   murals of their story, and three relics:
     Aegis Sun   - a warding light: you can survive the Limbo, which now
                   wears down anyone without it.
     Skyfin      - ether fins: hold Space to soar freely in the Blissless.
     Rift Anchor - halves the strain every portal crossing puts on the rift.
   ========================================================================= */
const ANC = { runes: [], door: null, dials: [], doorSlab: null, doorPos: null, doorYaw: 0, inside: null };
const VAULT = { scene: new THREE.Scene(), interact: [], dyn: [], spawn: new V3(0, 0, 46), exitPos: null, R: 58, relics: [], guardian: null, lights: [] };
const COLL_VAULT = new Map();
const GLYPH_SOL = [1, 3, 5]; // moon, eye, tree
const RELICS = { aegis: { color: 0xffd060 }, skyfin: { color: 0x6ae8ff }, anchor: { color: 0xc88aff } };
const hasRelic = (k) => save.ancient.relics.includes(k);

// ---------- glyphs, drawn on canvas in the Makers' gold ----------
function drawGlyph(c, i, x, y, r, color = '#ffd27a') {
  c.save(); c.translate(x, y); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = r * 0.12; c.lineCap = 'round'; c.lineJoin = 'round';
  c.shadowColor = color; c.shadowBlur = r * 0.4; c.beginPath();
  if (i === 0) { c.arc(0, 0, r * 0.38, 0, TAU); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); } c.stroke(); }
  else if (i === 1) { c.arc(0, 0, r * 0.7, 0.3 * Math.PI, 1.7 * Math.PI, false); c.arc(r * 0.28, 0, r * 0.55, 1.62 * Math.PI, 0.38 * Math.PI, true); c.closePath(); c.fill(); }
  else if (i === 2) { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k / 10 * TAU, rr2 = k % 2 ? r * 0.32 : r * 0.8; k ? c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : c.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } c.closePath(); c.fill(); }
  else if (i === 3) { c.moveTo(-r * 0.85, 0); c.quadraticCurveTo(0, -r * 0.8, r * 0.85, 0); c.quadraticCurveTo(0, r * 0.8, -r * 0.85, 0); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.22, 0, TAU); c.fill(); }
  else if (i === 4) { for (let k = -1; k <= 1; k++) { c.moveTo(-r * 0.8, k * r * 0.4); for (let s = 0; s <= 16; s++) { const xx = -r * 0.8 + s / 16 * r * 1.6; c.lineTo(xx, k * r * 0.4 + Math.sin(s / 16 * TAU) * r * 0.14); } } c.stroke(); }
  else { c.moveTo(0, r * 0.85); c.lineTo(0, -r * 0.1); c.moveTo(0, r * 0.3); c.lineTo(-r * 0.3, 0); c.moveTo(0, r * 0.2); c.lineTo(r * 0.32, -0.05 * r); c.stroke(); c.beginPath(); for (const [ox, oy, rr2] of [[0, -0.42, 0.34], [-0.36, -0.18, 0.26], [0.36, -0.2, 0.26]]) { c.moveTo(ox * r + rr2 * r, oy * r); c.arc(ox * r, oy * r, rr2 * r, 0, TAU); } c.fill(); }
  c.restore();
}
function glyphTexture(i, dots) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  drawGlyph(c, i, 128, 112, 90);
  for (let k = 0; k < dots; k++) { c.fillStyle = '#ffd27a'; c.beginPath(); c.arc(128 + (k - (dots - 1) / 2) * 26, 228, 8, 0, TAU); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function dialTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#3a3630'; c.beginPath(); c.arc(256, 256, 256, 0, TAU); c.fill();
  c.strokeStyle = '#5a544a'; c.lineWidth = 10; c.beginPath(); c.arc(256, 256, 236, 0, TAU); c.stroke(); c.beginPath(); c.arc(256, 256, 70, 0, TAU); c.stroke();
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; drawGlyph(c, i, 256 + Math.cos(a) * 160, 256 + Math.sin(a) * 160, 58, '#c8a860'); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- the rune stones ----------
function makeRuneStone(target, pos, idx) {
  const B = new Batch(); const F = new Frame(B, pos.x, pos.y - 0.6, pos.z, idx * 1.7);
  const stone = col(0x6a645a);
  F.box(1.1, 2.2, 0.55, 0, 1.0, 0, stone, { rz: 0.12, rx: -0.08, paint: stonePaint(stone) });
  F.box(0.7, 0.5, 0.6, 0.5, 0.2, 0.4, col(0x5a544a), { ry: 0.5, paint: stonePaint(col(0x5a544a)) });
  F.put(new THREE.TorusGeometry(0.32, 0.05, 6, 20), col(0xc8a860), 0, 1.4, 0.29, { glow: 0.6 });
  const meshes = B.build(true); if (target !== scene) for (const m of meshes) { m.removeFromParent(); target.add(m); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: glyphTexture(GLYPH_SOL[idx], idx + 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: new THREE.Color(2.2, 2.0, 1.6) }));
  sign.position.set(pos.x, pos.y + 3.3, pos.z); sign.visible = false; target.add(sign);
  const R = { idx, pos, sign, lit: false, target };
  ANC.runes[idx] = R;
  return R;
}
function wakeRune(R, silent) {
  if (R.lit) return; R.lit = true; R.sign.visible = true;
  if (!save.ancient.runes.includes(R.idx)) save.ancient.runes.push(R.idx);
  if (silent) return;
  AUDIO.relic(0); cam.shake = 0.3;
  sparks.burst(R.pos.clone().add(new V3(0, 2, 0)), 80, new THREE.Color(3, 2.4, 1.2), 6, 0.5, 1.6, -1, 2);
  UI.seal('rune'); save.renown += 1; setTimeout(() => UI.toast('renown', '+1'), 500);
  if (save.ancient.runes.length === 3) setTimeout(() => { UI.emote(player.pos.clone().add(new V3(0, 2.6, 0)), 'vault'); AUDIO.relic(1); }, 1600);
  writeSave();
}
function updateRunes(dt, t) {
  for (const R of ANC.runes) {
    if (!R || R.target !== activeScene()) continue;
    if (R.lit) { R.sign.lookAt(camera.position); R.sign.position.y = R.pos.y + 3.3 + Math.sin(t * 1.4 + R.idx) * 0.12; }
    const d = R.pos.distanceTo(player.pos);
    if (d < 45 && Math.random() < dt * (R.lit ? 4 : 1.6)) sparks.spawn(R.pos.x + rr(-0.5, 0.5), R.pos.y + rr(0.5, 1.8), R.pos.z + rr(-0.5, 0.5), 0, rr(0.2, 0.6), 0, new THREE.Color(2.6, 2.0, 0.9), 0.16, 1.6, -0.2);
  }
}

// ---------- the sealed door in the Lumen Tree's hill ----------
function buildAncientOverworld() {
  // rune 1: in the roots, on the village side
  // the Lumen Tree's roots fan out at nine angles (0.3 + k*TAU/9); the stone hides in the gap facing the village
  const g1 = 0.3 + TAU / 18 + 1 * TAU / 9, p1 = new V3(TREE_POS.x + Math.cos(g1) * 21, 0, TREE_POS.y + Math.sin(g1) * 21); p1.y = getHeight(p1.x, p1.z);
  const r1 = makeRuneStone(scene, p1, 0);
  INTERACT.push({ pos: p1, r: 2.4, icon: 'eye', ok: () => !r1.lit, act: () => wakeRune(r1) });
  addCollider({ x: p1.x, z: p1.z, r: 0.7, top: p1.y + 1.6 });
  // rune 2: on the nearest floating island
  const isl = SITES.islands[0], p2 = new V3(isl.x + isl.r * 0.35, isl.y + 0.6, isl.z - isl.r * 0.2);
  const r2 = makeRuneStone(scene, p2, 1);
  INTERACT.push({ pos: p2, r: 2.4, icon: 'eye', ok: () => !r2.lit && r1.lit, act: () => wakeRune(r2) });
  // the door: on the far (north) side of the tree, facing away from the village
  const gd = 0.3 + TAU / 18 + 6 * TAU / 9, dp = new V3(TREE_POS.x + Math.cos(gd) * 23, 0, TREE_POS.y + Math.sin(gd) * 23); dp.y = getHeight(dp.x, dp.z);
  const yaw = Math.atan2(dp.x - TREE_POS.x, dp.z - TREE_POS.y);
  ANC.doorPos = dp; ANC.doorYaw = yaw;
  const B = new Batch(), F = new Frame(B, dp.x, dp.y - 0.5, dp.z, yaw);
  const rock = col(0x6e665a), moss = col(0x4a6a2a);
  const rp = (() => { const c = new THREE.Color(); return (x, y, z) => c.copy(rock).multiplyScalar(0.75 + 0.35 * (noise(x * 0.5, y * 0.5 + z * 0.3) * 0.5 + 0.5)).lerp(moss, clamp((y - dp.y - 3) * 0.3) * 0.7); })();
  const hill = new THREE.SphereGeometry(6, 14, 10); hill.scale(1.5, 0.9, 1.1); displace(hill, 0.2, 0.3, 7);
  // the mound sits wholly behind the frame (its front is at z -0.4): further forward it swallowed the slab and the dials
  surfCollider(F.put(hill, rock, 0, 1.5, -7.0, { paint: rp }), null, { tall: true });
  F.box(5.2, 5.4, 1.4, 0, 2.7, 0.2, rock, { paint: rp });                     // the lintel and frame, worn to look like rock
  for (const sx of [-1, 1]) { const w = F.world(sx * 2.2, 0, 0.6); addCollider({ x: w.x, z: w.z, r: 0.8, tall: true }); }
  B.build(true);
  // the slab that sinks
  const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.8, 0.5), atmos(new THREE.MeshStandardMaterial({ color: 0x5e584e, roughness: 0.95 })));
  slab.position.copy(F.world(0, 2.1, 1.0)); slab.rotation.y = yaw; slab.castShadow = true; slab.receiveShadow = true; scene.add(slab); ANC.doorSlab = slab; ANC.slabY = slab.position.y;
  const slabC = addCollider({ x: slab.position.x, z: slab.position.z, hw: 1.7, hd: 0.45, rot: yaw, top: dp.y + 4.2, tall: true }); ANC.slabColl = slabC;
  // three dials, carved into the face
  const tex = dialTexture();
  for (let i = 0; i < 3; i++) {
    const dm = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffd27a, emissiveIntensity: 0, emissiveMap: tex }));
    const lp = F.world((i - 1) * 1.0, 2.9, 1.27); dm.position.copy(lp); dm.rotation.y = yaw;
    const holder = new THREE.Group(); holder.position.copy(lp); holder.rotation.y = yaw; scene.add(holder); dm.position.set(0, 0, 0); dm.rotation.set(0, 0, 0); holder.add(dm);
    const D = { i, mesh: dm, val: save.ancient.dials[i] || 0, rot: 0 };
    D.rot = D.val * Math.PI / 3; dm.rotation.z = D.rot; ANC.dials.push(D);
  }
  // the dials are turned from one spot in front of the door: E turns the dial you face, so stand at its side
  for (let i = 0; i < 3; i++) {
    const p = F.world((i - 1) * 1.6, 0, 2.6); p.y = getHeight(p.x, p.z);
    INTERACT.push({ pos: p, r: 0.95, icon: 'gear', ok: () => save.ancient.runes.length > 0 && !save.ancient.open, act: () => turnDial(i) });
  }
  ANC.enterPos = F.world(0, 0, 2.2); ANC.enterPos.y = getHeight(ANC.enterPos.x, ANC.enterPos.z);
  INTERACT.push({ pos: ANC.enterPos, r: 2.2, icon: 'vault', ok: () => save.ancient.open && ANC.slabDown >= 1, act: enterVault });
  ANC.doorF = F;
}
function turnDial(i) {
  const D = ANC.dials[i]; D.val = (D.val + 1) % 6; save.ancient.dials[i] = D.val;
  AUDIO.grind(); cam.shake = 0.08;
  sparks.burst(D.mesh.getWorldPosition(new V3()), 10, new THREE.Color(1.2, 1.1, 0.9), 2, 0.2, 0.6, -2);
  if (ANC.dials.every((d, k) => d.val === GLYPH_SOL[k]) && save.ancient.runes.length === 3) setTimeout(openDoor, 700);
  writeSave();
}
function openDoor(silent) {
  if (save.ancient.open && !silent) return;
  save.ancient.open = true; ANC.slabColl.top = -999; ANC.slabColl.bottom = -1000;
  if (silent) { ANC.slabDown = 1; ANC.doorSlab.position.y = ANC.slabY - 4; return; }
  ANC.slabDown = 0; AUDIO.doorOpen(); cam.shake = 0.6;
  save.gold += 200; save.renown += 3; setTimeout(() => { UI.toast('coin', '+200'); UI.toast('renown', '+3'); UI.seal('vault'); }, 2600);
  writeSave();
}
function updateAncientOver(dt, t) {
  updateRunes(dt, t);
  const lit = save.ancient.runes.length;
  for (const D of ANC.dials) {
    D.mesh.rotation.z += (D.val * Math.PI / 3 - D.mesh.rotation.z) * Math.min(1, dt * 6);
    D.mesh.material.emissiveIntensity += ((lit === 3 ? (save.ancient.open ? 0.9 : 0.35 + 0.2 * Math.sin(t * 2 + D.i)) : 0) - D.mesh.material.emissiveIntensity) * Math.min(1, dt * 3);
  }
  if (save.ancient.open && ANC.slabDown < 1) {
    ANC.slabDown = Math.min(1, ANC.slabDown + dt / 3.2); ANC.doorSlab.position.y = ANC.slabY - 4 * sstep(0, 1, ANC.slabDown);
    if (Math.random() < dt * 30) { const w = ANC.doorF.world(rr(-1.6, 1.6), 0.2, 1.4); smoke.spawn(w.x, ANC.doorPos.y + 0.2, w.z, rr(-1, 1), rr(0.5, 1.5), rr(-1, 1), new THREE.Color(0.6, 0.55, 0.5), rr(1, 2), rr(2, 3.5)); }
  }
  if (save.ancient.open && Math.random() < dt * 5) { const w = ANC.doorF.world(rr(-1.2, 1.2), rr(0.5, 3.5), 0.9); sparks.spawn(w.x, w.y, w.z, 0, rr(0.1, 0.4), 0, new THREE.Color(0.8, 1.8, 2.4), 0.15, 1.6); }
}
// rune 3 lives in the Blissless, in the heart of the Pale Grove
function buildAncientBliss() {
  withBliss(() => {
    const p3 = blissFindLand(BGROVE.x + 6, BGROVE.y + 4, 0.86);
    const r3 = makeRuneStone(BLISS.scene, p3, 2);
    BLISS.interact.push({ pos: p3, r: 2.4, icon: 'eye', ok: () => !r3.lit && ANC.runes[1] && ANC.runes[1].lit, act: () => wakeRune(r3) });
    addCollider({ x: p3.x, z: p3.z, r: 0.7, top: p3.y + 1.6 });
    // once the Makers' gate is open, this stone is the way back to the vault
    BLISS.interact.push({ pos: p3.clone().add(new V3(0.01, 0, 0)), r: 2.4, icon: 'vault', ok: () => r3.lit && save.ancient.relics.length === 3, act: () => makersGate('vault') });
  });
}
// once the first stone speaks, the compass follows the trail
function ancientCompassMarks() {
  const A = save.ancient, m = [];
  if (!A.runes.includes(0) || A.entered) return m;
  const g = { icon: 'rune', c: '#ffd27a' };
  if (!A.runes.includes(1)) { if (DIM === 'over') m.push({ p: ANC.runes[1].pos, ...g }); }
  else if (!A.runes.includes(2)) { if (DIM === 'over') m.push({ p: PORTAL_POS, ...g, dim: true }); else if (DIM === 'bliss') m.push({ p: ANC.runes[2].pos, ...g }); }
  else if (DIM === 'over') m.push({ p: ANC.doorPos, icon: 'vault', c: '#ffd27a' });
  return m;
}

// ---------- the Vault of the First Makers ----------
function vaultFloorAt(x, z) {
  const d = Math.hypot(x, z + 8);
  return 1.2 * (1 - sstep(12, 17, d)) + 0.25 * noise(x * 0.15, z * 0.15);
}
function withVault(fn) { const pd = DIM, pc = COLL; DIM = 'vault'; COLL = COLL_VAULT; try { return fn(); } finally { DIM = pd; COLL = pc; } }
function buildVault() {
  withVault(() => {
    const S = VAULT.scene;
    S.background = new THREE.Color(0x05060a);
    // floor
    const fg = new THREE.PlaneGeometry(130, 130, 90, 90); fg.rotateX(-Math.PI / 2);
    const fp = fg.attributes.position, fc = new Float32Array(fp.count * 3), c = new THREE.Color();
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), z = fp.getZ(i); fp.setY(i, vaultFloorAt(x, z));
      const tile = (Math.abs(Math.sin(x * 0.5)) < 0.06 || Math.abs(Math.sin(z * 0.5)) < 0.06) ? 0.6 : 1;
      c.setRGB(0.24, 0.22, 0.2).multiplyScalar((0.8 + 0.3 * (noise(x * 0.2, z * 0.2) * 0.5 + 0.5)) * tile);
      fc.set([c.r, c.g, c.b], i * 3);
    }
    fg.setAttribute('color', new THREE.BufferAttribute(fc, 3)); fg.computeVertexNormals();
    const floor = new THREE.Mesh(fg, atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.1 }))); floor.receiveShadow = true; S.add(floor);
    // the cavern
    const dome = new THREE.SphereGeometry(62, 48, 28, 0, TAU, 0, Math.PI * 0.55); dome.scale(1, 0.55, 1); displace(dome, 0.06, 0.15, 4);
    const dmat = atmos(new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 1, side: THREE.BackSide }));
    S.add(new THREE.Mesh(dome, dmat));
    const B = new Batch(), R = mulberry32(1111), r = (a, b) => a + (b - a) * R();
    const bronze = col(0x9a6a2a), brass = col(0xc89a40), stone = col(0x4a4438), stoneL = col(0x6a6252);
    // stalactites and glowing crystals
    for (let i = 0; i < 70; i++) { const a = r(0, TAU), d = r(10, 58), h = r(2, 9); const F = new Frame(B, Math.cos(a) * d, 34 * Math.sqrt(Math.max(0, 1 - (d / 62) ** 2)) - 0.5, Math.sin(a) * d); F.cone(r(0.5, 1.6), h, 5, 0, -h / 2, 0, stone, { rx: Math.PI }); }
    for (let i = 0; i < 26; i++) { const a = r(0, TAU), d = r(40, 57), x = Math.cos(a) * d, z = Math.sin(a) * d; const g = makeCrystal(0, 7000 + i, i % 3 ? 'blue' : 'violet'); g.scale(r(1.5, 3), r(1.5, 3.5), r(1.5, 3)); g.rotateY(r(0, TAU)); g.translate(x, vaultFloorAt(x, z) - 0.3, z); B.matte.push(g); }
    // the long hall of pillars from the entrance
    for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) {
      const x = sx * 9, z = 40 - k * 11, F = new Frame(B, x, vaultFloorAt(x, z), z);
      F.cyl(1.1, 1.3, 14, 10, 0, 7, 0, stoneL, { solid: true, paint: stonePaint(stoneL) });
      F.cyl(1.7, 1.7, 1, 10, 0, 0.5, 0, stone); F.cyl(1.7, 1.4, 1, 10, 0, 13.5, 0, stone);
      F.box(0.3, 2, 0.3, -sx * 1.2, 6, 0, brass, { glow: 0 }); F.sphere(0.35, -sx * 1.3, 7.3, 0, col(0x8ae8ff), { glow: 3, detail: 0 });
    }
    // the way back out: stairs and an arch
    const EF = new Frame(B, 0, 0, 54);
    EF.box(10, 12, 2, 0, 6, 1.5, stone, { paint: stonePaint(stone) }); for (let k = 0; k < 5; k++) EF.box(6, 0.4, 1.2, 0, 0.2 + k * 0.4, -k * 1.1 + 0.6, stoneL);
    EF.put(new THREE.TorusGeometry(3.6, 0.5, 8, 24, Math.PI), brass, 0, 4, 0.2, { glow: 0.3 });
    VAULT.exitPos = new V3(0, vaultFloorAt(0, 50), 50);
    // the great orrery on the dais
    const OF = new Frame(B, 0, vaultFloorAt(0, -8), -8);
    OF.cyl(5, 6, 1.4, 20, 0, 0.7, 0, bronze, { solid: true }); OF.cyl(0.6, 0.9, 7, 10, 0, 4.5, 0, brass);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; OF.box(0.4, 0.3, 1.6, Math.cos(a) * 5.8, 1.45, Math.sin(a) * 5.8, brass, { ry: -a }); }
    // conduits along the floor, from the dais to each wall
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.26; const p0 = new V3(Math.cos(a) * 7, 0, -8 + Math.sin(a) * 7), p1 = new V3(Math.cos(a) * 50, 0, -8 + Math.sin(a) * 50); p0.y = vaultFloorAt(p0.x, p0.z) + 0.15; p1.y = vaultFloorAt(p1.x, p1.z) + 0.15; B.matte.push(tube(p0, p1, 0.35, 0.35, 6, bronze)); VAULT.conduits = VAULT.conduits || []; VAULT.conduits.push([p0, p1]); }
    // gears in the walls
    VAULT.gears = [];
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.42, d = 52, x = Math.cos(a) * d, z = Math.sin(a) * d - 4, rad = r(3, 6);
      const g = new THREE.Group(); g.position.set(x, rad + 2, z); g.lookAt(0, rad + 2, -8);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(rad, rad * 0.14, 6, 28), M(0x8a5a22)));
      for (let t = 0; t < 14; t++) { const tt = t / 14 * TAU; const tooth = new THREE.Mesh(new THREE.BoxGeometry(rad * 0.25, rad * 0.25, rad * 0.2), M(0x8a5a22)); tooth.position.set(Math.cos(tt) * rad * 1.12, Math.sin(tt) * rad * 1.12, 0); tooth.rotation.z = tt; g.add(tooth); }
      for (let t = 0; t < 4; t++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(rad * 2, rad * 0.12, rad * 0.1), M(0x6a4418)); sp.rotation.z = t / 4 * Math.PI; g.add(sp); }
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.22, rad * 0.22, rad * 0.3, 12).rotateX(Math.PI / 2), M(0xffd27a, { glow: 1.5 })));
      S.add(g); VAULT.gears.push({ g, s: (k % 2 ? 1 : -1) * r(0.1, 0.3) });
    }
    // the first portal: a small, cracked, ancient ring at the back
    const PF = new Frame(B, 0, vaultFloorAt(0, -44), -44);
    PF.cyl(4, 4.6, 0.8, 16, 0, 0.4, 0, stone, { solid: true });
    PF.put(new THREE.TorusGeometry(3.3, 0.45, 8, 32, Math.PI * 1.7), brass, 0, 4.2, 0, { rz: 0.4, glow: 0.2 });
    addCollider({ x: 0, z: -44, r: 3.8, top: vaultFloorAt(0, -44) + 0.8 });
    // the guardian automaton, kneeling by the hall
    const GF = new Frame(B, -17, vaultFloorAt(-17, 6), 6, Math.PI / 2);
    GF.box(3.6, 1.6, 2.6, 0, 0.8, 0, bronze); GF.box(1.4, 3.2, 1.6, -1.2, 1.2, 1.4, bronze, { rx: -0.6 }); GF.box(1.4, 1.4, 3.2, 1.2, 0.7, 0.8, bronze);
    GF.box(4.2, 4.6, 2.8, 0, 4.6, -0.2, brass, { rx: 0.25 }); GF.sphere(1.0, 0, 4.8, 1.3, col(0x5ae8ff), { glow: 2.4, detail: 1 });
    for (const sx of [-1, 1]) { GF.box(1.2, 4.2, 1.2, sx * 2.8, 4, 0.8, bronze, { rx: -0.9 }); GF.box(1.6, 1.2, 1.6, sx * 2.9, 1.8, 2.6, brass); }
    addCollider({ x: -17, z: 6, r: 3.2, top: vaultFloorAt(-17, 6) + 7, tall: true });
    // a pedestal for the star map
    const SF = new Frame(B, 17, vaultFloorAt(17, 2), 2);
    SF.cyl(1.2, 1.6, 2.2, 12, 0, 1.1, 0, stoneL, { solid: true }); SF.put(new THREE.TorusGeometry(1.2, 0.12, 6, 24), brass, 0, 2.3, 0, { rx: Math.PI / 2, glow: 0.6 });
    // three relic pedestals in an arc behind the orrery
    VAULT.pedestals = [];
    ['aegis', 'skyfin', 'anchor'].forEach((k, i) => {
      const a = Math.PI + 0.5 + i * ((Math.PI - 1) / 2), x = Math.cos(a) * 22, z = -8 + Math.sin(a) * 22;
      const P = new Frame(B, x, vaultFloorAt(x, z), z);
      P.cyl(1.4, 1.8, 1.8, 10, 0, 0.9, 0, stone, { solid: true, paint: stonePaint(stone) }); P.cyl(1.1, 1.1, 0.3, 10, 0, 1.95, 0, brass, { glow: 0.4 });
      VAULT.pedestals.push({ k, pos: new V3(x, vaultFloorAt(x, z) + 2.1, z) });
    });
    for (const m of B.build(true)) { m.removeFromParent(); S.add(m); }
    // light
    S.add(new THREE.HemisphereLight(0x6a8ab8, 0x2a1a0a, 0.65));
    const sun = new THREE.DirectionalLight(0xffd8a0, 0.5); sun.position.set(10, 40, 10); S.add(sun, sun.target);
    for (const [x, y, z, c, i] of [[0, 9, -8, 0xffc060, 60], [0, 6, 30, 0x6ae8ff, 30], [-17, 8, 6, 0x5ae8ff, 25]]) { const L = new THREE.PointLight(c, i, 45, 1.6); L.position.set(x, y, z); S.add(L); }
    const env = new THREE.Scene(); env.background = new THREE.Color(0x14141c); S.environment = pmrem.fromScene(env, 0.04).texture;
    VAULT.sparks = new Particles(2000, true); VAULT.smoke = new Particles(500, false);
    for (const m of [VAULT.sparks.points, VAULT.smoke.points]) { m.removeFromParent(); S.add(m); }
    buildVaultOrrery(); buildVaultStarMap(); buildVaultMurals(); buildVaultRelics(); buildVaultDust();
    VAULT.interact.push({ pos: VAULT.exitPos, r: 3, icon: 'vault', ok: () => true, act: leaveVault });
    buildKeeper(); buildMakersGate();
    VAULT.spawn.set(0, vaultFloorAt(0, 46), 46);
  });
}
function buildVaultOrrery() {
  const g = new THREE.Group(); g.position.set(0, vaultFloorAt(0, -8) + 9, -8); VAULT.scene.add(g);
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 0.8) })));
  VAULT.rings = [];
  [[3.2, 0.3, 0x5ae8ff], [4.6, -0.5, 0xff9a5a], [6.0, 0.8, 0xc8a0ff], [7.4, -0.2, 0x9affb0]].forEach(([rad, tilt, pc], i) => {
    const ring = new THREE.Group(); ring.rotation.x = tilt; ring.rotation.z = tilt * 0.6; g.add(ring);
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(rad, 0.06, 6, 64).rotateX(Math.PI / 2), M(0xc89a40, { glow: 0.5 })));
    const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35 + i * 0.08, 1), M(pc, { glow: 1.6 })); pl.position.x = rad; ring.add(pl);
    VAULT.rings.push({ ring, s: 0.15 + (3 - i) * 0.08 });
  });
  VAULT.orrery = g;
}
function buildVaultStarMap() {
  const N = 900, p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const u = Math.random() * 2 - 1, a = Math.random() * TAU, rr2 = 2.2 * Math.cbrt(Math.random()); p.set([Math.sqrt(1 - u * u) * Math.cos(a) * rr2, u * rr2 * 0.6, Math.sqrt(1 - u * u) * Math.sin(a) * rr2], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(1.2, 2.4, 3), size: 0.09, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.position.set(17, vaultFloorAt(17, 2) + 4.4, 2); VAULT.scene.add(pts); VAULT.starMap = pts;
}
// three wordless murals: the Makers raise the great tree; they build the rings between worlds; some fall into the red, and a golden flower brings them home
function buildVaultMurals() {
  const scenes = [
    (c) => { c.fillStyle = '#ffd27a'; drawGlyph(c, 0, 420, 70, 50); drawGlyph(c, 5, 256, 150, 110); for (let k = 0; k < 4; k++) maker(c, 70 + k * 40, 200); },
    (c) => { c.strokeStyle = '#ffd27a'; c.lineWidth = 8; c.beginPath(); c.arc(256, 128, 70, 0, TAU); c.stroke(); c.fillStyle = '#9aff9a'; c.beginPath(); c.arc(90, 120, 40, 0, TAU); c.fill(); c.fillStyle = '#f4f4f4'; c.beginPath(); c.arc(422, 120, 40, 0, TAU); c.fill(); maker(c, 200, 215); maker(c, 312, 215); c.beginPath(); c.moveTo(135, 120); c.lineTo(180, 120); c.moveTo(332, 120); c.lineTo(377, 120); c.stroke(); },
    (c) => { c.fillStyle = '#c0281a'; c.fillRect(30, 150, 452, 80); c.strokeStyle = '#ffd27a'; c.lineWidth = 6; drawGlyph(c, 0, 130, 70, 40, '#c0281a'); c.beginPath(); c.moveTo(150, 100); c.bezierCurveTo(200, 130, 260, 40, 300, 100); c.stroke(); maker(c, 120, 210, '#ffd27a'); c.beginPath(); c.arc(330, 195, 26, 0, TAU); c.stroke(); drawGlyph(c, 5, 330, 195, 22, '#ffe9a8'); c.strokeStyle = '#ffd27a'; c.beginPath(); c.arc(430, 120, 34, 0, TAU); c.stroke(); },
  ];
  function maker(c, x, y, colr = '#ffd27a') { c.save(); c.strokeStyle = colr; c.fillStyle = colr; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - 52, 11, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x, y - 40); c.lineTo(x, y - 12); c.moveTo(x, y - 34); c.lineTo(x - 14, y - 20); c.moveTo(x, y - 34); c.lineTo(x + 14, y - 46); c.moveTo(x, y - 12); c.lineTo(x - 10, y + 6); c.moveTo(x, y - 12); c.lineTo(x + 10, y + 6); c.stroke(); c.restore(); }
  scenes.forEach((draw, i) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#2a2620'; c.fillRect(0, 0, 512, 256); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; c.fillRect(Math.random() * 512, Math.random() * 256, 3, 3); }
    c.strokeStyle = '#6a5a3a'; c.lineWidth = 10; c.strokeRect(8, 8, 496, 240);
    draw(c);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }));
    const a = Math.PI / 2 + (i - 1) * 0.55 + Math.PI, d = 47;
    m.position.set(Math.cos(a) * d * -1, 7, -8 + Math.sin(a) * d * -1); m.lookAt(0, 7, -8); VAULT.scene.add(m);
  });
}
function makeRelicMesh(k) {
  const g = new THREE.Group(), c = RELICS[k].color;
  if (k === 'aegis') { g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 24).rotateX(Math.PI / 2), M(c, { glow: 2 }))); for (let i = 0; i < 12; i++) { const ray = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 4), M(c, { glow: 2.5 })); const a = i / 12 * TAU; ray.position.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0); ray.rotation.z = a - Math.PI / 2; g.add(ray); } }
  else if (k === 'skyfin') { for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s * 1.4, 0.5); sh.lineTo(s * 1.1, -0.1); sh.lineTo(s * 0.5, -0.5); sh.lineTo(0, 0); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); g.add(m); } g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), M(0xffffff, { glow: 3 }))); }
  else { g.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 8, 28), M(0x6a5a8a))); const d = new THREE.Mesh(new THREE.CircleGeometry(0.46, 28), portalMat(true)); g.add(d); for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 4), M(c, { glow: 2 })); f.position.set(s * 0.6, -0.55, 0); f.rotation.z = s * 0.7; g.add(f); } }
  return g;
}
function buildVaultRelics() {
  for (const P of VAULT.pedestals) {
    const m = makeRelicMesh(P.k); m.position.copy(P.pos).add(new V3(0, 1.2, 0)); VAULT.scene.add(m);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 30, 10, 1, true), beaconMat); beam.geometry.translate(0, 15, 0); beam.position.copy(P.pos); VAULT.scene.add(beam);
    const R = { ...P, m, beam };
    VAULT.relics.push(R);
    // until the Keeper's test is passed, each relic is held in a turning brass seal
    const seal = new THREE.Group(); seal.position.copy(P.pos).add(new V3(0, 1.2, 0));
    for (let k = 0; k < 3; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95 + k * 0.08, 0.035, 6, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.1, 0.35) })); ring.rotation.set(k * 1.05, k * 0.7, 0); seal.add(ring); }
    VAULT.scene.add(seal); R.seal = seal;
    VAULT.interact.push({ pos: P.pos.clone().setY(P.pos.y - 2), r: 3, icon: () => relicsSealed() ? 'lock' : P.k, ok: () => !hasRelic(P.k), act: () => {
      if (relicsSealed()) { AUDIO.fizzle(); cam.shake = 0.15; UI.emote(new V3(-17, vaultFloorAt(-17, 6) + 10, 6), 'eye'); return; }
      takeRelic(R);
    } });
    if (hasRelic(P.k)) { m.visible = false; beam.visible = false; }
  }
}
function buildVaultDust() {
  const N = 700, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) p.set([rr(-50, 50), rr(0, 25), rr(-55, 55)], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  VAULT.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.4, 1.0), size: 0.08, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  VAULT.scene.add(VAULT.dust);
}
function takeRelic(R) {
  if (hasRelic(R.k)) return;
  save.ancient.relics.push(R.k); R.m.visible = false; R.beam.visible = false; if (R.seal) R.seal.visible = false;
  sparks.burst(R.pos.clone().add(new V3(0, 1.2, 0)), 120, new THREE.Color(RELICS[R.k].color).multiplyScalar(3), 8, 0.6, 2, -1, 2);
  AUDIO.relic(2); cam.shake = 0.4; UI.seal(R.k); save.renown += 2; setTimeout(() => UI.toast('renown', '+2'), 500);
  if (save.ancient.relics.length === 3) setTimeout(() => { save.gold += 500; UI.toast('coin', '+500'); AUDIO.rankUp(); setTimeout(() => { AUDIO.doorOpen(); cam.shake = 0.5; UI.emote(VAULT.gatePos.clone().add(new V3(0, 7, 0)), 'portal'); }, 1600); }, 1800);
  writeSave();
}
function vaultAtmos() {
  U.uFogCol.value.setRGB(0.05, 0.055, 0.08); U.uFogSun.value.setRGB(0.4, 0.3, 0.15);
  U.uFogParams.value.x = 0.012; U.uSunDir.value.set(0.2, 0.9, 0.3).normalize(); U.uSunCol.value.setRGB(0.6, 0.5, 0.35);
  U.uNight.value = 0.4; U.uGlow.value = 1.5; DAY.exposure = 1.15;
}
function enterVault() {
  if (player.mount) dismount(true);
  UI.flash(1, 0.6, '#000'); AUDIO.grind();
  setTimeout(() => {
    setDimension('vault');
    const s = VAULT.spawn; player.pos.set(s.x, groundAt(s.x, s.z, s.y + 2), s.z); player.vel.set(0, 0, 0); resetPose();
    player.yaw = Math.PI; cam.yaw = 0; player.R.root.position.copy(player.pos); cam.target.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
    lastRegion = 'vault'; pendingRegion = ''; setTimeout(() => UI.region(REGIONS.vault), 700);
    UI.flash(0, 2.2);
    if (!save.ancient.entered) { save.ancient.entered = true; save.renown += 3; setTimeout(() => { UI.toast('renown', '+3'); AUDIO.relic(1); }, 2400); writeSave(); }
    VAULT.wake = 0;
  }, 650);
}
function leaveVault() {
  UI.flash(1, 0.5, '#000');
  setTimeout(() => {
    setDimension('over');
    const p = ANC.doorF.world(0, 0, 6); player.pos.set(p.x, groundAt(p.x, p.z, getHeight(p.x, p.z) + 2), p.z); player.vel.set(0, 0, 0); resetPose();
    player.yaw = ANC.doorYaw; cam.yaw = player.yaw + Math.PI; player.R.root.position.copy(player.pos); cam.target.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
    lastRegion = regionAt(p.x, p.z); UI.flash(0, 1.6);
  }, 550);
}
function updateVault(dt, t) {
  const P = player;
  const d = Math.hypot(P.pos.x, P.pos.z); if (d > VAULT.R) { P.pos.x *= VAULT.R / d; P.pos.z *= VAULT.R / d; }
  VAULT.wake = Math.min(1, (VAULT.wake || 0) + dt * 0.25);
  for (const r of VAULT.rings) r.ring.rotation.y += dt * r.s * (0.3 + VAULT.wake);
  VAULT.orrery.rotation.y += dt * 0.05;
  for (const g of VAULT.gears) g.g.rotateZ(dt * g.s);
  VAULT.starMap.rotation.y += dt * 0.12;
  for (const R of VAULT.relics) { R.m.position.y = R.pos.y + 1.2 + Math.sin(t * 1.5 + R.pos.x) * 0.18; R.m.rotation.y += dt * 0.8; }
  VAULT.dust.position.y = Math.sin(t * 0.1) * 0.5;
  updateKeeper(dt, t); updateMakersGate(dt, t);
  for (const R of VAULT.relics) if (R.seal) { R.seal.visible = relicsSealed() && !hasRelic(R.k); if (R.seal.visible) { R.seal.rotation.y += dt * 0.9; R.seal.rotation.x = Math.sin(t * 0.7) * 0.3; } }
  if (Math.random() < dt * 12 && VAULT.conduits) { const [a, b] = pick(VAULT.conduits); const k = (t * 0.4 + Math.random()) % 1; sparks.spawn(lerp(a.x, b.x, k), lerp(a.y, b.y, k) + 0.3, lerp(a.z, b.z, k), 0, 0.3, 0, new THREE.Color(0.8, 2.2, 3), 0.2, 0.8); }
  if (Math.random() < dt * 6) sparks.spawn(rr(-1, 1), vaultFloorAt(0, -8) + 9 + rr(-1, 1), -8 + rr(-1, 1), rr(-1, 1), rr(-1, 1), rr(-1, 1), new THREE.Color(3, 2.2, 0.8), 0.2, 1.2);
}
function vaultCompassMarks() {
  const m = [{ p: VAULT.exitPos, icon: 'vault', c: '#e8e8f0', dim: true }];
  if (relicsSealed()) m.push({ p: KEEPER.pos, icon: 'eye', c: '#5ae8ff' });
  else for (const R of VAULT.relics) if (!hasRelic(R.k)) m.push({ p: R.pos, icon: R.k, c: '#' + new THREE.Color(RELICS[R.k].color).getHexString() });
  if (save.ancient.relics.length === 3) m.push({ p: VAULT.gatePos, icon: 'portal', c: '#c8a8ff' });
  return m;
}

// ---------- what the relics do ----------
function updateRelics(dt, t) {
  const P = player;
  // Skyfin: in the Blissless, hold Space in the air and you soar instead of gliding down
  const soar = DIM === 'bliss' && hasRelic('skyfin') && P.gliding;
  if (soar) {
    const ground = getHeight(P.pos.x, P.pos.z);
    const up = P.pos.y < ground + 140 ? 7.5 : 0;
    P.vel.y += (up - P.vel.y) * Math.min(1, dt * 1.8);
    const hs = Math.hypot(P.vel.x, P.vel.z); if (hs < 19) { P.vel.x += Math.sin(P.yaw) * 10 * dt; P.vel.z += Math.cos(P.yaw) * 10 * dt; }
    P.st = P.maxSt; P.stamLock = 0;
    if (Math.random() < dt * 40) { const w = new V3(Math.sin(P.yaw + Math.PI / 2), 0, Math.cos(P.yaw + Math.PI / 2)); const s = Math.random() < 0.5 ? -1 : 1; sparks.spawn(P.pos.x + w.x * s * 1.2, P.pos.y + 1.3, P.pos.z + w.z * s * 1.2, 0, 0, 0, new THREE.Color(0.8, 2.4, 3.2), 0.25, 0.8); }
  }
  if (!ANC.fins) {
    ANC.fins = new THREE.Group(); const m = makeRelicMesh('skyfin'); m.scale.setScalar(1.1); m.rotation.x = 0.2; ANC.fins.add(m); ANC.fins.position.set(0, 0.25, -0.3);
    player.R.torso.add(ANC.fins);
  }
  ANC.fins.visible = soar; if (soar) ANC.fins.children[0].children.forEach((c, i) => { if (i < 2) c.rotation.y = Math.sin(t * 6) * 0.25 * (i ? 1 : -1); });
  // Aegis Sun: a warm ward that keeps the Limbo from wearing you down
  if (!ANC.ward) { ANC.ward = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.35, 0.1), transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide })); }
  const ward = DIM === 'limbo' && hasRelic('aegis');
  if (ward && ANC.ward.parent !== LIMBO.scene) LIMBO.scene.add(ANC.ward);
  ANC.ward.visible = ward; if (ward) { ANC.ward.position.copy(P.pos).add(new V3(0, 1.1, 0)); ANC.ward.scale.setScalar(1 + Math.sin(t * 2) * 0.04); }
}
// the Limbo wears you down: without the Aegis, your strength drains away after a while
function limboWear(dt) {
  const P = player;
  if (hasRelic('aegis') || P.dead) { LIMBO.wear = 0; return; }
  LIMBO.wear = (LIMBO.wear || 0) + dt;
  if (LIMBO.wear < 30) return;
  P.hp -= dt * 1.4; P.lastHurt = clock.elapsed; P.ap = Math.max(0, P.ap - dt * 3);
  LIMBO.wearFx = (LIMBO.wearFx || 0) - dt; if (LIMBO.wearFx <= 0) { LIMBO.wearFx = 2.5; UI.hurt(0.45); setTimeout(() => UI.hurt(0.15), 300); AUDIO.lostSigh(); }
  if (P.hp <= 1) { P.hp = 1; LIMBO.wear = 0; hurtPlayer(5, null, true); }
}

// put the world back the way the save remembers it
function restoreAncient() {
  const A = save.ancient;
  for (const i of A.runes) if (ANC.runes[i]) wakeRune(ANC.runes[i], true);
  ANC.dials.forEach((D, i) => { D.val = A.dials[i] || 0; D.mesh.rotation.z = D.val * Math.PI / 3; });
  if (A.open) openDoor(true);
  for (const R of VAULT.relics) if (hasRelic(R.k)) { R.m.visible = false; R.beam.visible = false; }
}

/* ---------- the Keeper's test ----------
   The kneeling automaton is the vault's Keeper. Touch it and it wakes: it shows a run of the Makers'
   glyphs on the six plates before it, and you answer by stepping on them in the same order. Three
   rounds, three then four then five glyphs. A wrong step and it strikes you, then shows the run again.
   Pass, and it bows, and the seals on the relics fall away. */
const KEEPER = { state: 'sleep', round: 0, seq: [], i: 0, t: 0, k: 0, lit: [], on: -1, head: null, eye: null, plates: [], pos: null, wake: 0, bow: 0 };
const relicsSealed = () => !save.ancient.trial && save.ancient.relics.length === 0;
function buildKeeper() {
  const fy = vaultFloorAt(-17, 6);
  KEEPER.pos = new V3(-17, fy, 6);
  // its head, separate from the body so it can lift, look and bow
  const head = new THREE.Group(); head.position.set(-16.7, fy + 7.3, 6); head.rotation.y = Math.PI / 2;
  const bronze = M(0x6a4a22), brass = M(0xc8963a);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.7, 2.1), brass); head.add(skull);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.35, 0.5), bronze); brow.position.set(0, 0.55, 1.0); head.add(brow);
  for (const sx of [-1, 1]) { const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10).rotateZ(Math.PI / 2), bronze); ear.position.set(sx * 1.25, 0, 0); head.add(ear); }
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.15, 0.4, 0.5) });
  const eye = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.12), eyeMat); eye.position.set(0, 0.1, 1.07); head.add(eye);
  head.traverse(o => { if (o.isMesh) o.castShadow = true; });
  VAULT.scene.add(head); KEEPER.head = head; KEEPER.eye = eyeMat;
  // six glyph plates in an arc before it
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * 0.19, x = -17 + Math.cos(a) * 11, z = 6 + Math.sin(a) * 11, y = vaultFloorAt(x, z);   // out on the hall floor, clear of the pillars
    const g = new THREE.Group(); g.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.18, 20), M(0x3a3430)); base.position.y = 0.09; g.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.06, 6, 28).rotateX(Math.PI / 2), brass); rim.position.y = 0.19; g.add(rim);
    const mat = new THREE.MeshBasicMaterial({ map: glyphTexture(i, 0), transparent: true, depthWrite: false, color: new THREE.Color(0.35, 0.3, 0.25) });
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.82, 28).rotateX(-Math.PI / 2), mat); face.position.y = 0.2; face.rotation.y = -a - Math.PI / 2; g.add(face);
    VAULT.scene.add(g);
    KEEPER.plates.push({ i, pos: new V3(x, y, z), mat, glow: 0 });
  }
  VAULT.interact.push({ pos: new V3(-14, fy, 6), r: 4, icon: () => save.ancient.trial ? 'heartE' : 'eye', ok: () => KEEPER.state === 'sleep' || KEEPER.state === 'done', act: () => {
    if (save.ancient.trial) { KEEPER.bowT = 1.6; AUDIO.relic(0); UI.emote(KEEPER.head.position.clone().add(new V3(0, 2, 0)), 'heartE'); return; }
    keeperWake();
  } });
  if (save.ancient.trial) { KEEPER.state = 'done'; KEEPER.wake = 1; KEEPER.bow = 1; }
}
function keeperSeq(n) { const s = []; while (s.length < n) { const g = Math.floor(Math.random() * 6); if (g !== s[s.length - 1]) s.push(g); } return s; }
function keeperWake() {
  KEEPER.state = 'wake'; KEEPER.t = 2.2; KEEPER.round = 0; KEEPER.seq = keeperSeq(3);
  AUDIO.grind(); setTimeout(() => AUDIO.relic(0), 600); cam.shake = 0.3;
  sparks.burst(KEEPER.head.position.clone(), 50, new THREE.Color(0.6, 2.2, 3), 4, 0.4, 1, -1);
}
function keeperShow() { KEEPER.state = 'show'; KEEPER.k = -1; KEEPER.t = 0.6; }
function lightPlate(i, v = 1) { const p = KEEPER.plates[i]; p.glow = v; AUDIO.glyph(i); }
function keeperStrike() {
  const P = player, from = KEEPER.head.position.clone().add(new V3(1.2, 0, 0)), to = P.pos.clone().add(new V3(0, 1.2, 0));
  for (let k = 0; k <= 24; k++) { const q = from.clone().lerp(to, k / 24); sparks.spawn(q.x + rr(-0.3, 0.3), q.y + rr(-0.3, 0.3), q.z + rr(-0.3, 0.3), 0, 0, 0, new THREE.Color(0.8, 2.6, 3.4), 0.35, 0.35); }
  hurtPlayer(10, KEEPER.pos.clone()); AUDIO.zap(); cam.shake = 0.5;
  KEEPER.eye.color.setRGB(3, 0.6, 0.4);
  KEEPER.state = 'wait'; KEEPER.t = 1.8; KEEPER.next = 'show';
}
function keeperPass() {
  save.ancient.trial = true; KEEPER.state = 'done'; writeSave();
  AUDIO.doorOpen(); cam.shake = 0.4; save.renown += 3;
  setTimeout(() => { UI.seal('eye'); UI.toast('renown', '+3'); }, 1400);
  for (const R of VAULT.relics) if (R.seal && R.seal.visible) sparks.burst(R.pos.clone().add(new V3(0, 1.2, 0)), 60, new THREE.Color(2.4, 1.4, 0.5), 5, 0.4, 1.2, -1);
  KEEPER.plates.forEach((p, i) => setTimeout(() => lightPlate(i), i * 110));
}
function updateKeeper(dt, t) {
  const K = KEEPER, P = player; if (!K.head) return;
  // the plates fade after lighting
  for (const p of K.plates) { p.glow = Math.max(0, p.glow - dt * 1.6); const v = 0.35 + p.glow * 2.6; p.mat.color.setRGB(v, v * 0.85, v * 0.6); }
  // waking, looking, bowing
  const awake = K.state !== 'sleep';
  K.wake += ((awake ? 1 : 0) - K.wake) * Math.min(1, dt * 2);
  K.bowT = Math.max(0, (K.bowT || 0) - dt);
  const bow = K.state === 'done' ? (K.bowT > 0 ? 0.6 : 0.25) : 0;
  K.head.rotation.x = lerp(0.55, -0.05, K.wake) + bow;
  K.head.position.y = vaultFloorAt(-17, 6) + lerp(6.9, 7.4, K.wake) + Math.sin(t * 1.3) * 0.04 * K.wake;
  const look = awake && K.state !== 'done' ? clamp(Math.atan2(P.pos.z - K.head.position.z, P.pos.x - K.head.position.x) * -1, -0.6, 0.6) : 0;
  K.head.rotation.y += (Math.PI / 2 + look - K.head.rotation.y) * Math.min(1, dt * 3);
  if (K.state !== 'wait' || K.next !== 'show') { const e = lerp(0.15, 2.4, K.wake) * (K.state === 'show' ? 1.25 : 1); K.eye.color.lerp(new THREE.Color(e * 0.3, e, e * 1.25), Math.min(1, dt * 4)); }
  if (K.state === 'sleep' || K.state === 'done') return;
  // walking away puts it back to sleep
  if (Math.hypot(P.pos.x - K.pos.x, P.pos.z - K.pos.z) > 30 || DIM !== 'vault') { K.state = 'sleep'; return; }
  K.t -= dt;
  if (K.state === 'wake' && K.t <= 0) keeperShow();
  else if (K.state === 'show' && K.t <= 0) {
    K.k++;
    if (K.k < K.seq.length) { lightPlate(K.seq[K.k]); K.t = Math.max(0.5, 0.85 - K.round * 0.1); }
    else { K.state = 'input'; K.i = 0; K.on = plateUnder(); }
  } else if (K.state === 'wait' && K.t <= 0) { if (K.next === 'show') keeperShow(); }
  else if (K.state === 'input') {
    const on = plateUnder();
    if (on !== K.on) {
      K.on = on;
      if (on >= 0) {
        lightPlate(on, 0.8);
        if (on === K.seq[K.i]) {
          K.i++;
          if (K.i === K.seq.length) {
            K.round++;
            if (K.round === 3) keeperPass();
            else { K.seq = keeperSeq(3 + K.round); K.state = 'wait'; K.t = 1.3; K.next = 'show'; AUDIO.relic(1); }
          }
        } else keeperStrike();
      }
    }
  }
}
function plateUnder() { const P = player; for (const p of KEEPER.plates) if (Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z) < 0.95 && P.pos.y < p.pos.y + 1) return p.i; return -1; }

/* ---------- the Makers' gate ----------
   The cracked ring at the back of the vault is the Makers' first portal. It sleeps until all three
   relics are carried together; then it opens on the Pale Grove in the Blissless, where the third
   rune stone answers back. This crossing does not strain the rift. */
function buildMakersGate() {
  const fy = vaultFloorAt(0, -44);
  VAULT.gatePos = new V3(0, fy, -44);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.95, 40), portalMat(false));
  disc.position.set(0, fy + 4.2, -44); disc.visible = false; VAULT.scene.add(disc); VAULT.gateDisc = disc;
  VAULT.interact.push({ pos: new V3(0, fy, -40), r: 3.4, icon: 'portal', ok: () => save.ancient.relics.length === 3, act: () => makersGate('bliss') });
}
function updateMakersGate(dt, t) {
  const on = save.ancient.relics.length === 3;
  VAULT.gateDisc.visible = on;
  if (on) {
    VAULT.gateDisc.rotation.z += dt * 0.4;
    if (Math.random() < dt * 20) { const a = rr(0, TAU), r = rr(2.6, 3.4); sparks.spawn(Math.cos(a) * r, VAULT.gatePos.y + 4.2 + Math.sin(a) * r, -44 + 0.3, 0, 0, rr(0.3, 1.2), new THREE.Color(2.2, 1.6, 3), 0.25, 1.2); }
  }
}
function makersGate(to) {
  if (BLISS.transit || player.dead) return;
  BLISS.transit = true;
  if (player.mount) dismount(true);
  UI.closeModals(true); AUDIO.portal(); cam.shake = 0.3; cam.fovKick = 12;
  UI.flash(1, 0.5, '#e8dcff');
  setTimeout(() => {
    setDimension(to);
    let at, yaw;
    if (to === 'bliss') { const r3 = ANC.runes[2].pos; at = new V3(r3.x + 3, 0, r3.z + 3); yaw = Math.atan2(r3.x - at.x, r3.z - at.z) + Math.PI; }
    else { at = new V3(0, 0, -38); yaw = 0; }
    player.pos.set(at.x, groundAt(at.x, at.z, getHeight(at.x, at.z) + 3), at.z); player.vel.set(0, 0, 0);
    player.gliding = false; player.swimming = false; player.state = 'normal'; resetPose();
    player.yaw = yaw; cam.yaw = yaw + Math.PI; player.R.root.position.copy(player.pos);
    cam.target.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
    UI.flash(0, 1.6);
    lastRegion = to === 'bliss' ? 'bliss' : 'vault'; pendingRegion = '';
    setTimeout(() => UI.region(REGIONS[lastRegion]), 600);
    if (!save.ancient.gate) { save.ancient.gate = true; save.renown += 2; setTimeout(() => { UI.seal('portal'); UI.toast('renown', '+2'); }, 1500); writeSave(); }
    BLISS.transit = false; BLISS.cool = 2.5;
  }, 560);
}
