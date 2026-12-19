/* =========================================================================
   The Dimensional Limbo: the red place between the worlds.
   Every trip through a portal strains the rift, and the strain fades only
   slowly. Cross too often and the rift tears: you fall into the Limbo
   instead, and you stay there forever and ever. There is no way out. The
   portals you see hang always out of reach, mirages fall apart when you
   touch them, and the land loops back on itself. Almost no way out...
   The secret: somewhere near the edge, behind the spires, one golden lily
   still grows. Pick it, plant it at the heart of the stone circle, and a
   true portal opens home. Nothing points to it, except one lost traveller
   who looks up toward it when you speak to them.
   ========================================================================= */
const LIMBO = {
  scene: new THREE.Scene(), interact: [], dyn: [], lost: [], frags: [], spawn: new V3(0, 0, 0),
  sunDir: new V3(-0.25, 0.22, -0.94).normalize(), mirage: null, mirageT: 20, wrapR: 125, hud: null,
};
const LHALF = 180, LSEG = 144, LCELL = LHALF * 2 / LSEG, LNV = LSEG + 1;
const L_HEIGHTS = new Float32Array(LNV * LNV);
const COLL_LIMBO = new Map();
// the rift: each crossing adds 1; it fades by 1 every RIFT_DECAY seconds; at LIMBO_AT you fall in
const LIMBO_AT = 6, RIFT_DECAY = 120;
const RIFT_U = { value: 0 };

function limboHeightAt(x, z) {
  const gx = clamp((x + LHALF) / LCELL, 0, LSEG - 0.0001), gz = clamp((z + LHALF) / LCELL, 0, LSEG - 0.0001);
  const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, i = iz * LNV + ix;
  return lerp(lerp(L_HEIGHTS[i], L_HEIGHTS[i + 1], fx), lerp(L_HEIGHTS[i + LNV], L_HEIGHTS[i + LNV + 1], fx), fz);
}
function limboComputeHeight(x, z) {
  let h = 6 + fbm(x * 0.012 + 11, z * 0.012 - 4, 3) * 9;
  h += Math.sin(x * 0.07 + Math.sin(z * 0.03) * 2) * 1.2 + Math.cos(z * 0.05 + x * 0.01) * 0.9; // slow red dunes
  h += Math.max(0, ridged(x * 0.02 + 3, z * 0.02, 2) - 0.55) * 14;
  const d = Math.hypot(x, z); h = lerp(h, 6, 1 - sstep(12, 40, d));
  return Math.max(1, h);
}
function withLimbo(fn) { const pd = DIM, pc = COLL; DIM = 'limbo'; COLL = COLL_LIMBO; try { return fn(); } finally { DIM = pd; COLL = pc; } }

// ---------- the rift strain ----------
function riftStrain() {
  const L = save.limbo, now = Date.now();
  if (L.at) L.strain = Math.max(0, L.strain - (now - L.at) / 1000 / RIFT_DECAY);
  L.at = now; return L.strain;
}
// called from crossPortal: returns the dimension you really arrive in
function strainRift(to) {
  const s = riftStrain() + (hasRelic('anchor') ? 0.5 : 1); save.limbo.strain = s;  // the Makers' Rift Anchor halves the strain
  if (s >= LIMBO_AT - 0.5) return 'limbo';
  const lvl = Math.round(s);
  if (lvl >= 3) {
    // the warnings get louder: the flash turns red, the world shudders
    setTimeout(() => { UI.toast('portal', '!'.repeat(lvl - 2)); AUDIO.riftWarn(lvl - 2); cam.shake = 0.3 + (lvl - 2) * 0.25; UI.flash(0.35 + (lvl - 3) * 0.2, 0.2, '#c0180c'); setTimeout(() => UI.flash(0, 1.4), 220); }, 1300);
  }
  return to;
}
function updateRift() { RIFT_U.value += (clamp(riftStrain() / LIMBO_AT) - RIFT_U.value) * 0.05; }

// ---------- falling in, and (dev only) climbing out ----------
function fallIntoLimbo(fromLoad) {
  const L = save.limbo;
  if (!L.stuck) { L.stuck = true; L.since = Date.now(); }
  setDimension('limbo');
  if (!fromLoad) resetStorm();
  LIMBO.wear = 0; syncLimboState();
  const s = LIMBO.spawn;
  player.pos.set(s.x, groundAt(s.x, s.z, s.y + 3), s.z); player.vel.set(0, 0, 0);
  player.gliding = false; player.swimming = false; player.state = 'normal'; resetPose();
  player.yaw = Math.PI; cam.yaw = 0; player.R.root.position.copy(player.pos);
  cam.target.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
  lastRegion = 'limbo'; pendingRegion = '';
  setTimeout(() => UI.region(REGIONS.limbo), fromLoad ? 1400 : 900);
  if (!fromLoad) { AUDIO.limboFall(); cam.shake = 1.2; UI.flash(1, 0.01, '#a00c06'); setTimeout(() => UI.flash(0, 3.5), 120); setTimeout(() => UI.seal('infinity'), 2600); }
  writeSave();
}
function leaveLimbo() { // tester panel only
  LIMBO.beaconT = 0;
  const W = LIMBO.way; W.carry = false; W.taken = false; W.lily.visible = true; if (W.portal) { W.portal.removeFromParent(); W.portal = null; } W.open = false;
  const L = save.limbo; L.stuck = false; L.strain = 0; L.at = Date.now();
  L.remnants = false; resetStorm(); if (L.lilyDead) restoreLily();
  setDimension('over');
  const s = guild.door.clone().add(new V3(0, 0, 7));
  player.pos.set(s.x, getHeight(s.x, s.z), s.z); player.vel.set(0, 0, 0); resetPose();
  player.R.root.position.copy(player.pos); cam.target.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
  lastRegion = 'village'; UI.region(REGIONS.village); writeSave();
}

// ---------- building the red place ----------
const _lc = new THREE.Color(), _lc2 = new THREE.Color();
function buildLimbo() {
  withLimbo(() => {
    const S = LIMBO.scene, N = LNV * LNV;
    for (let iz = 0; iz < LNV; iz++) for (let ix = 0; ix < LNV; ix++) L_HEIGHTS[iz * LNV + ix] = limboComputeHeight(-LHALF + ix * LCELL, -LHALF + iz * LCELL);
    const pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), colr = new Float32Array(N * 3), grass = new Uint8Array(N * 4), n = new V3();
    const lNormal = (x, z) => n.set(limboHeightAt(x - LCELL, z) - limboHeightAt(x + LCELL, z), 2 * LCELL, limboHeightAt(x, z - LCELL) - limboHeightAt(x, z + LCELL)).normalize();
    const deep = col(0x4a0a0a), mid = col(0x8e1c14), pale = col(0xc8483a), crack = col(0x140404);
    for (let iz = 0; iz < LNV; iz++) for (let ix = 0; ix < LNV; ix++) {
      const i = iz * LNV + ix, x = -LHALF + ix * LCELL, z = -LHALF + iz * LCELL;
      pos[i * 3] = x; pos[i * 3 + 1] = L_HEIGHTS[i]; pos[i * 3 + 2] = z;
      lNormal(x, z); nrm[i * 3] = n.x; nrm[i * 3 + 1] = n.y; nrm[i * 3 + 2] = n.z;
      const n1 = noise(x * 0.03, z * 0.03) * 0.5 + 0.5, n2 = noise(x * 0.13 + 4, z * 0.13) * 0.5 + 0.5;
      _lc.copy(deep).lerp(mid, n1).lerp(pale, sstep(0.6, 0.95, n2) * 0.5);
      const vein = 1 - sstep(0.0, 0.03, Math.abs(noise(x * 0.025 - 7, z * 0.025 + 2)));
      _lc.lerp(crack, vein * 0.7).lerp(_lc2.setRGB(1, 0.16, 0.06), vein * vein * 0.6);
      colr[i * 3] = _lc.r; colr[i * 3 + 1] = _lc.g; colr[i * 3 + 2] = _lc.b;
      _lc.setRGB(0.62, 0.07, 0.05).lerp(_lc2.setRGB(0.95, 0.3, 0.2), n2 * 0.7);
      grass[i * 4] = Math.sqrt(_lc.r) * 255; grass[i * 4 + 1] = Math.sqrt(_lc.g) * 255; grass[i * 4 + 2] = Math.sqrt(_lc.b) * 255;
      grass[i * 4 + 3] = clamp((n.y - 0.75) * 5) * (1 - vein) * (0.55 + 0.45 * n1) * 255;
    }
    const geo = new THREE.BufferGeometry();
    const idx = new Uint32Array(LSEG * LSEG * 6); let k = 0;
    for (let iz = 0; iz < LSEG; iz++) for (let ix = 0; ix < LSEG; ix++) { const a = iz * LNV + ix, b = a + 1, c = a + LNV, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colr, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
    const tmat = atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }), {
      fColor: `float tn = aw_noise(vWPos.xz*0.5)*0.5 + aw_noise(vWPos.xz*2.3)*0.3; diffuseColor.rgb *= 0.8 + 0.35*tn; /*limbo*/`,
    });
    const terr = new THREE.Mesh(geo, tmat); terr.receiveShadow = true; S.add(terr);
    const hTex = new THREE.DataTexture(L_HEIGHTS, LNV, LNV, THREE.RedFormat, THREE.FloatType); hTex.magFilter = hTex.minFilter = THREE.NearestFilter; hTex.needsUpdate = true;
    const gTex = new THREE.DataTexture(grass, LNV, LNV, THREE.RGBAFormat, THREE.UnsignedByteType); gTex.magFilter = gTex.minFilter = THREE.LinearFilter; gTex.needsUpdate = true;
    const zero = new THREE.DataTexture(new Uint8Array(16), 2, 2, THREE.RGBAFormat); zero.needsUpdate = true;
    LIMBO.glsl = terrainGLSL(LHALF, LCELL, LSEG, LHALF * 2); LIMBO.heightTex = hTex;
    LIMBO.grass = makeGrass(90000, false, { heightTex: hTex, grassTex: gTex, biomeTex: zero, biomeTex2: zero, glsl: LIMBO.glsl, target: S });
    // sky, light, particles
    LIMBO.sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), makeLimboSkyMat(1.0)); LIMBO.sky.frustumCulled = false; LIMBO.sky.renderOrder = -10; S.add(LIMBO.sky);
    const env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), makeLimboSkyMat(0.55)));
    LIMBO.scene.environment = pmrem.fromScene(env, 0.04, 0.1, 200).texture;
    const s = new THREE.DirectionalLight(0xff6a50, 1.7); s.castShadow = true; s.shadow.mapSize.set(Q.shadow, Q.shadow);
    Object.assign(s.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 700 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.06;
    S.add(s, s.target); LIMBO.sun = s;
    S.add(new THREE.HemisphereLight(0xff8a70, 0x2a0606, 0.75));
    LIMBO.sparks = new Particles(3000, true); LIMBO.smoke = new Particles(1000, false);
    for (const m of [LIMBO.sparks.points, LIMBO.smoke.points]) { m.removeFromParent(); S.add(m); }
    LIMBO.spawn.set(0, limboHeightAt(0, 0), 0);
    buildLimboMotes(); buildLimboScenery(); buildLimboLost(); buildLimboMirage(); buildLimboWayOut(); buildTornado(); buildLimboRemnants();
  });
}
function makeLimboSkyMat(scale) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uSunDir: { value: LIMBO.sunDir }, uScale: { value: scale } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSunDir; uniform float uScale; varying vec3 vDir; ${GLSL_NOISE}
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(vec3(0.75,0.16,0.08), vec3(0.18,0.02,0.03), pow(clamp(h,0.,1.), 0.55));
        if (h < 0.0) col = vec3(0.6,0.12,0.07);
        float sd = dot(d, uSunDir);
        col += vec3(1.6,0.35,0.15) * pow(max(sd,0.), 18.) * 0.6;
        col = mix(col, vec3(0.02,0.0,0.0), smoothstep(0.9965, 0.9975, sd));           // the black eclipse
        col += vec3(2.2,0.4,0.15) * smoothstep(0.993, 0.9965, sd) * (1.0 - smoothstep(0.9965, 0.9975, sd)); // its burning rim
        vec2 sp = d.xz/(h+0.3); float a = atan(sp.y, sp.x), r = length(sp);
        float swirl = aw_fbm(vec2(a*2.0 + r*1.5 - uTime*0.02, r*2.0 - uTime*0.01));
        col = mix(col, col*0.45, smoothstep(0.45, 0.75, swirl) * smoothstep(-0.05, 0.3, h));
        float cr = 1.0 - smoothstep(0.0, 0.012, abs(aw_noise(sp*1.3 + 7.0)));            // cracks in the sky
        col += vec3(1.4,0.3,0.12) * cr * smoothstep(0.1, 0.6, h) * (0.6 + 0.4*sin(uTime*0.7 + r*3.0));
        gl_FragColor = vec4(col * uScale, 1.);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
}
function limboAtmos() {
  U.uFogCol.value.setRGB(0.5, 0.07, 0.05); U.uFogSun.value.setRGB(1.0, 0.32, 0.14);
  U.uFogParams.value.x = 0.0065; U.uSunDir.value.copy(LIMBO.sunDir); U.uSunCol.value.setRGB(1.0, 0.4, 0.28);
  U.uNight.value = 0; U.uGlow.value = 1.6; DAY.exposure = 0.95;
}
function placeLimboSun(focus) {
  const ld = LIMBO.sunDir, s = LIMBO.sun;
  const lz = ld.clone().negate(), lx = new V3().crossVectors(new V3(0, 1, 0), lz).normalize(), ly = new V3().crossVectors(lz, lx);
  const texel = (2 * SH) / s.shadow.mapSize.x;
  const c = new V3().addScaledVector(lx, Math.round(focus.dot(lx) / texel) * texel).addScaledVector(ly, Math.round(focus.dot(ly) / texel) * texel).addScaledVector(lz, focus.dot(lz));
  s.target.position.copy(c); s.position.copy(c).addScaledVector(ld, 320);
  LIMBO.sky.position.copy(camera.position);
}
function buildLimboMotes() {
  const N = 1200, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), r = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { p[i * 3] = (Math.random() - 0.5) * 100; p[i * 3 + 2] = (Math.random() - 0.5) * 100; r.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aRand', new THREE.BufferAttribute(r, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uPlayer: U.uPlayer, uHeightTex: { value: LIMBO.heightTex }, uScale: { value: innerHeight } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform vec3 uPlayer; uniform float uScale; attribute vec4 aRand; varying float vA; varying float vG;
      ${GLSL_NOISE} ${LIMBO.glsl}
      void main(){
        float P = 100.;
        vec2 rel = mod(position.xz - uPlayer.xz + P*0.5 + vec2(sin(uTime*0.1 + aRand.x*6.)*3., cos(uTime*0.13 + aRand.y*6.)*3.), P) - P*0.5;
        vec2 xz = uPlayer.xz + rel;
        float y = terrainH(xz) + mod(aRand.z*20. + uTime*(0.4 + aRand.y*0.8), 20.);   // embers rise, never fall
        vec4 mv = viewMatrix*vec4(xz.x, y, xz.y, 1.); gl_Position = projectionMatrix*mv;
        vG = aRand.w; vA = (1.0 - smoothstep(28., 50., length(rel))) * (0.4 + 0.6*sin(uTime*2. + aRand.x*40.)*0.5 + 0.3);
        gl_PointSize = mix(1.5, 3.4, aRand.y) * uScale / max(-mv.z, 1.0) * 0.06;
      }`,
    fragmentShader: `varying float vA; varying float vG; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(vec3(1.6,0.25,0.08), vec3(2.0,0.9,0.4), step(0.92, vG)) * smoothstep(0.5, 0.0, d) * vA, 1.); }`,
  });
  LIMBO.motes = new THREE.Points(g, mat); LIMBO.motes.frustumCulled = false; LIMBO.motes.renderOrder = 8; LIMBO.scene.add(LIMBO.motes);
}
function buildLimboScenery() {
  const B = new Batch(), R = mulberry32(6666), r = (a, b) => a + (b - a) * R();
  const black = col(0x120808), red = col(0x6a1410);
  // obsidian spires with burning tips
  for (let i = 0; i < 46; i++) {
    const a = r(0, TAU), d = r(30, 165), x = Math.cos(a) * d, z = Math.sin(a) * d, y = limboHeightAt(x, z), h = r(6, 22), w = r(0.8, 2.2);
    const F = new Frame(B, x, y - 0.5, z, r(0, TAU));
    F.cone(w, h, 5, 0, h / 2, 0, i % 4 ? black : red, { rz: r(-0.15, 0.15), solid: true });
    F.sphere(w * 0.3, 0, h - 0.3, 0, col(0xff3a1a), { glow: 3, detail: 0 });
    addCollider({ x, z, r: w * 0.8, tall: true });
  }
  // half-buried pieces of broken portal rings: the ruins of others who crossed too often
  LIMBO.ruins = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + r(0, 0.5), d = r(40, 118), x = Math.cos(a) * d, z = Math.sin(a) * d, y = limboHeightAt(x, z);
    { const px = x - Math.cos(a) * 4.2, pz = z - Math.sin(a) * 4.2; LIMBO.ruins.push(new V3(px, limboHeightAt(px, pz), pz)); }
    const F = new Frame(B, x, y - r(1, 3), z, r(0, TAU));
    surfCollider(F.put(new THREE.TorusGeometry(5.4, 0.7, 8, 24, r(1.6, 3.4)), black, 0, 0, 0, { rx: r(-0.3, 0.3) }));
    for (let k = 0; k < 5; k++) F.cone(0.3, 1.6, 5, Math.cos(k * 0.6) * 6.2, Math.sin(k * 0.6) * 6.2, 0, red, { rz: k * 0.6 - Math.PI / 2 });
  }
  // a stone circle at the centre where the lost arrive
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, x = Math.cos(a) * 15, z = Math.sin(a) * 15, h = r(2.5, 5), F = new Frame(B, x, limboHeightAt(x, z) - 0.3, z, -a); F.box(1.3, h, 0.9, 0, h / 2, 0, black, { rz: r(-0.2, 0.2), solid: true }); addCollider({ x, z, r: 0.85, tall: true }); }
  for (const m of B.build(true)) { m.removeFromParent(); LIMBO.scene.add(m); }
  // floating pieces of both worlds, torn loose and turning slowly overhead
  const mk = (geo, tint) => { const gg = geo.clone(); if (tint) whiten(gg, tint); return new THREE.Mesh(gg, natureMat); };
  const memories = [[makeTree('sakura', 0, 41), null], [makeTree('dead', 0, 154), col(0xf0eee6)], [makeTree('mushroom', 0, 161), null], [makeTree('pine', 0, 12), null], [makeTree('dead', 0, 155), col(0xf0eee6)], [makeTree('amber', 0, 33), null]];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group(); const a = i / 12 * TAU, d = r(50, 140);
    const rock = new THREE.Mesh(makeRock(0, 300 + i), natureMat); rock.scale.set(r(4, 7), r(2.5, 4), r(4, 7)); rock.rotation.x = Math.PI; g.add(rock);
    const [tg, tint] = memories[i % memories.length]; const tree = mk(tg, tint); tree.position.y = 0.4; tree.scale.setScalar(r(0.8, 1.3)); g.add(tree);
    g.position.set(Math.cos(a) * d, r(28, 80), Math.sin(a) * d); g.rotation.set(r(-0.4, 0.4), r(0, TAU), r(-0.4, 0.4));
    LIMBO.scene.add(g); LIMBO.frags.push({ g, base: g.position.y, spin: r(-0.05, 0.05), ph: r(0, 10) });
  }
  // the two real portals: always on the horizon, always out of reach
  LIMBO.far = [];
  for (const [inv, ang] of [[false, 0.6], [true, 0.6 + Math.PI]]) {
    const grp = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.75, 8, 40), M(0x0a0606));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(4.75, 48), portalMat(inv)); disc.renderOrder = 4;
    grp.add(ring, disc); grp.scale.setScalar(3); LIMBO.scene.add(grp); LIMBO.far.push({ grp, ang });
  }
}
function buildLimboLost() {
  const R = mulberry32(999);
  const coats = [0x2a0808, 0x3a0c10, 0x1a0606, 0x4a1a14];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU + R(), d = i < 3 ? 8 + R() * 4 : 25 + R() * 90;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const Rg = makeHumanoid({ race: 'human', ...randomLook(R, { coat: coats[i % 4], coat2: 0x120404, trim: 0x8a2a1a, hair: [0x2a0a0a, 0xd8d0c8, 0x4a1a10][i % 3], eye: 0xff2a1a, hat: i % 3 === 0 ? 'brim' : null, hatC: 0x1a0606 }) });
    Rg.root.position.set(x, limboHeightAt(x, z), z); LIMBO.scene.add(Rg.root);
    const lost = { R: Rg, pos: Rg.root.position, yaw: R() * TAU, sit: i % 2 === 0, ph: R() * 10, look: 0 };
    Rg.root.rotation.y = lost.yaw; LIMBO.lost.push(lost);
    addCollider({ x, z, r: 0.45, top: lost.pos.y + 1.6 });
    const clue = i === 0;
    LIMBO.interact.push({ pos: lost.pos, r: 2.8, icon: 'hand', ok: () => true, act: () => {
      lost.look = clue ? 5 : 3; AUDIO.lostSigh();
      // this one still remembers: they turn toward the lily and show it to you
      if (clue && !LIMBO.way.carry && !LIMBO.way.open) { lost.lookAt = LIMBO.way.seedPos; UI.emote(lost.pos.clone().add(new V3(0, lost.sit ? 1.8 : 2.6, 0)), 'heartseed'); }
      else UI.emote(lost.pos.clone().add(new V3(0, lost.sit ? 1.8 : 2.6, 0)), 'infinity');
    } });
  }
}
function buildLimboMirage() {
  const grp = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.35, 8, 32), M(0x1a0808));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40), portalMat(Math.random() < 0.5)); disc.renderOrder = 4;
  grp.add(ring, disc); grp.visible = false; LIMBO.scene.add(grp); LIMBO.mirage = { grp, disc, life: 0 };
}

// ---------- the endless days ----------
function updateLimbo(dt, t) {
  const P = player, L = save.limbo;
  L.time = (L.time || 0) + dt;
  // walk too far and the land folds: you come back in from the other side
  const d = Math.hypot(P.pos.x, P.pos.z);
  if (d > LIMBO.wrapR) {
    const k = -(LIMBO.wrapR - 6) / d; P.pos.x *= k; P.pos.z *= k; P.pos.y = groundAt(P.pos.x, P.pos.z, getHeight(P.pos.x, P.pos.z) + 3);
    if (P.mount) dismount(true);
    UI.flash(0.6, 0.05, '#7a0a04'); setTimeout(() => UI.flash(0, 1.2), 80); AUDIO.limboWrap(); cam.target.set(P.pos.x, P.pos.y + 1.6, P.pos.z);
  }
  // the real portals recede as you walk
  for (const f of LIMBO.far) { f.grp.position.set(P.pos.x + Math.cos(f.ang) * 260, 70 + Math.sin(t * 0.2 + f.ang) * 4, P.pos.z + Math.sin(f.ang) * 260); f.grp.lookAt(P.pos.x, 40, P.pos.z); }
  for (const f of LIMBO.frags) { f.g.rotation.y += f.spin * dt; f.g.position.y = f.base + Math.sin(t * 0.25 + f.ph) * 2; }
  for (const l of LIMBO.lost) {
    const R = l.R; l.ph += dt; l.look = Math.max(0, l.look - dt);
    if (l.sit) {
      R.hips.position.y = R.hips.userData.baseY - 0.48;
      R.legL.rotation.x = R.legR.rotation.x = -1.45; R.shinL.rotation.x = R.shinR.rotation.x = 1.45;
      R.armL.rotation.x = R.armR.rotation.x = -0.9; R.foreL.rotation.x = R.foreR.rotation.x = -1.3;
      R.torso.rotation.x = 0.45 + Math.sin(l.ph * 0.8) * 0.03;
    } else { animateRig(R, dt, 0, t); R.torso.rotation.x = 0.25; R.root.rotation.z = Math.sin(l.ph * 0.5) * 0.03; }
    R.head.rotation.x = l.look > 0 ? 0 : 0.55;
    const lt = l.lookAt && l.look > 0 ? l.lookAt : P.pos;
    if (l.look > 0) { R.head.rotation.y = clamp(angDiff(l.yaw, Math.atan2(lt.x - l.pos.x, lt.z - l.pos.z)), -1.2, 1.2); if (l.lookAt) { R.armR.rotation.x = -1.5; R.armR.rotation.y = R.head.rotation.y; R.torso.rotation.x = 0.05; } }
    else { R.head.rotation.y *= 0.95; if (l.lookAt) { l.lookAt = null; R.armR.rotation.y = 0; } }
  }
  updateLimboWayOut(dt, t); updateBeacon(dt, t); limboWear(dt); updateStorm(dt, t); updateRemnants(dt, t);
  // a way out appears... it is never real
  const m = LIMBO.mirage;
  if (!m.grp.visible && !LIMBO.way.open) {
    LIMBO.mirageT -= dt;
    if (LIMBO.mirageT <= 0) {
      const a = Math.atan2(-Math.sin(cam.yaw), -Math.cos(cam.yaw)) + rr(-0.6, 0.6), dd = rr(28, 45), x = P.pos.x + Math.sin(a) * dd, z = P.pos.z + Math.cos(a) * dd;
      m.grp.position.set(x, getHeight(x, z) + 3.2, z); m.grp.lookAt(P.pos.x, m.grp.position.y, P.pos.z); m.grp.visible = true; m.life = 30; m.grp.scale.setScalar(0.01);
    }
  } else {
    m.life -= dt; const s = Math.min(1, (30 - m.life) / 1.5) * Math.min(1, m.life / 1.5); m.grp.scale.setScalar(Math.max(0.01, s));
    if (Math.random() < dt * 12) sparks.spawn(m.grp.position.x + rr(-2, 2), m.grp.position.y + rr(-2, 2), m.grp.position.z + rr(-2, 2), 0, rr(0.2, 1), 0, new THREE.Color(2.4, 0.5, 0.2), 0.25, 1.2);
    if (m.grp.position.distanceTo(P.pos.clone().add(new V3(0, 1.5, 0))) < 3.2) {
      // it shatters the moment you touch it
      m.grp.visible = false; LIMBO.mirageT = rr(35, 70);
      sparks.burst(m.grp.position.clone(), 140, new THREE.Color(3, 0.5, 0.2), 10, 0.5, 1.5, 0, 2);
      AUDIO.limboWrap(); AUDIO.lostSigh(); cam.shake = 0.5; UI.flash(0.5, 0.05, '#a00c06'); setTimeout(() => UI.flash(0, 1.4), 80);
      UI.toast('infinity', '');
    } else if (m.life <= 0) { m.grp.visible = false; LIMBO.mirageT = rr(25, 50); }
  }
  if (Math.random() < dt * 3) { const a = rr(0, TAU), r = rr(5, 40); smoke.spawn(P.pos.x + Math.cos(a) * r, getHeight(P.pos.x + Math.cos(a) * r, P.pos.z + Math.sin(a) * r) + 0.3, P.pos.z + Math.sin(a) * r, rr(-0.3, 0.3), rr(0.3, 0.8), rr(-0.3, 0.3), new THREE.Color(0.35, 0.05, 0.04), rr(2, 4), rr(3, 6)); }
  updateLimboHud();
}
function updateLimboHud() {
  if (!LIMBO.hud) { const el = document.createElement('div'); el.id = 'limboHud'; el.innerHTML = `<div class="lrow"><div class="ic">${ICONS.infinity}</div><b class="el"></b></div><div class="lrow storm"><div class="ic si"></div><b class="cd"></b></div>`; document.getElementById('hud').appendChild(el); LIMBO.hud = el; }
  LIMBO.hud.style.display = '';
  const fmt = (v) => { const s = Math.max(0, Math.floor(v)); return `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  LIMBO.hud.querySelector('.el').textContent = fmt(save.limbo.time || 0);
  const S = stormState(), row = LIMBO.hud.querySelector('.storm'), si = row.querySelector('.si');
  const icon = S.phase === 'calm' ? 'hourglass' : 'tornado';
  if (si._i !== icon) { si._i = icon; si.innerHTML = ICONS[icon]; }
  row.style.display = LIMBO.way.open ? 'none' : '';
  row.className = 'lrow storm ' + S.phase + (S.phase === 'wait' && S.t < 30 ? ' soon' : '');
  row.querySelector('.cd').textContent = fmt(S.t);
}
function limboCompassMarks() {
  const m = [];
  for (const f of LIMBO.far) m.push({ p: f.grp.position, icon: 'portal', c: '#ff6a50', dim: true });
  const bt = beaconTarget(); if (bt) m.push({ p: bt, icon: 'blissbeacon', c: '#ffe9a8' });
  if (LIMBO.mirage.grp.visible) m.push({ p: LIMBO.mirage.grp.position, icon: 'portal', c: '#ffb0a0' });
  return m;
}

// ---------- the hidden way out ----------
function buildLimboWayOut() {
  const W = LIMBO.way = { carry: false, open: false, taken: false, portal: null };
  // behind a knot of spires, near the edge, where nobody walks
  const a = 2.35, d = 104, x = Math.cos(a) * d, z = Math.sin(a) * d, y = limboHeightAt(x, z);
  W.seedPos = new V3(x, y, z);
  const B = new Batch(), F = new Frame(B, x, y - 0.4, z, a);
  for (const [ox, oz, h] of [[-3, 1.5, 14], [2.5, 2, 18], [0, -3, 11], [-1, 3.5, 9]]) { F.cone(1.4, h, 5, ox, h / 2, oz, col(0x120808), { solid: true }); const w = F.world(ox, 0, oz); addCollider({ x: w.x, z: w.z, r: 1.1, tall: true }); }
  for (const m of B.build(true)) { m.removeFromParent(); LIMBO.scene.add(m); }
  const lily = new THREE.Group(); lily.position.set(x + 0.5, y, z + 0.5);
  const geo = makeHerbGeo('ghostlily'); const c = geo.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 1.1, c.getY(i) * 0.95, c.getZ(i) * 0.55);
  lily.add(new THREE.Mesh(geo, natureMat));
  const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.0, 0.8) })); glow.position.y = 0.75; lily.add(glow);
  LIMBO.scene.add(lily); W.lily = lily;
  LIMBO.interact.push({ pos: lily.position, r: 2.2, icon: 'sickle', hold: () => true, holdTime: 1.4, holdSpread: 0.5, holdColor: new THREE.Color(2.6, 2.0, 0.8), ok: () => !W.taken, act: () => {
    W.taken = true; W.carry = true; lily.visible = false;
    UI.toast('heartseed', '+1'); AUDIO.bloom(); sparks.burst(lily.position.clone().add(new V3(0, 0.7, 0)), 60, new THREE.Color(3, 2.4, 1), 4, 0.4, 1.4, -1, 2);
  } });
  // the heart of the stone circle, where it must be planted
  W.heart = new V3(0, limboHeightAt(0, 0), 0);
  LIMBO.interact.push({ pos: W.heart, r: 3.6, icon: 'heartseed', ok: () => W.carry && !W.open, act: openTruePortal });
}
function openTruePortal() {
  const W = LIMBO.way; W.carry = false; W.open = true;
  save.limbo.strain = 0; save.limbo.at = Date.now(); RIFT_U.value = 0;
  LIMBO.mirage.grp.visible = false;
  const grp = new THREE.Group(); grp.position.copy(W.heart).add(new V3(0, 4.4, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.5, 10, 48), M(0xffd27a, { glow: 2.2 }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.8, 48), portalMat(true)); disc.renderOrder = 4;
  grp.add(ring, disc); grp.lookAt(player.pos.x, grp.position.y, player.pos.z); grp.scale.setScalar(0.01); LIMBO.scene.add(grp); W.portal = grp; W.grow = 0;
  AUDIO.bloom(); AUDIO.portal(); cam.shake = 0.6;
  UI.flash(0.7, 0.05, '#fff2c8'); setTimeout(() => UI.flash(0, 2), 100);
  sparks.burst(grp.position.clone(), 300, new THREE.Color(3, 2.6, 1.4), 16, 0.7, 2.5, 0, 2);
}
function updateLimboWayOut(dt, t) {
  const W = LIMBO.way, P = player;
  if (!W.taken) { W.lily.children[1].scale.setScalar(1 + Math.sin(t * 2.2) * 0.3); if (P.pos.distanceTo(W.lily.position) < 30 && Math.random() < dt * 3) sparks.spawn(W.lily.position.x + rr(-0.3, 0.3), W.lily.position.y + 0.8, W.lily.position.z + rr(-0.3, 0.3), 0, rr(0.3, 0.8), 0, new THREE.Color(2.6, 2.0, 0.8), 0.15, 1.6, -0.2); }
  if (W.carry && Math.random() < dt * 14) sparks.spawn(P.pos.x + rr(-0.3, 0.3), P.pos.y + rr(0.6, 1.4), P.pos.z + rr(-0.3, 0.3), rr(-0.3, 0.3), rr(0.2, 0.8), rr(-0.3, 0.3), new THREE.Color(3, 2.3, 0.9), 0.18, 1.1);
  if (W.open && W.portal) {
    W.grow = Math.min(1, W.grow + dt * 0.6); W.portal.scale.setScalar(Math.max(0.01, sstep(0, 1, W.grow)));
    W.portal.rotation.z += dt * 0.2;
    if (Math.random() < dt * 20) sparks.spawn(W.portal.position.x + rr(-4, 4), W.portal.position.y + rr(-4, 4), W.portal.position.z + rr(-4, 4), 0, rr(0.2, 1.2), 0, new THREE.Color().setHSL(Math.random(), 0.8, 0.6).multiplyScalar(3), 0.3, 1.4);
    if (W.grow >= 1 && Math.hypot(P.pos.x - W.portal.position.x, P.pos.z - W.portal.position.z) < 2.0 && Math.abs(P.pos.y + 1 - W.portal.position.y) < 5) escapeLimbo();
  }
}
function escapeLimbo() {
  LIMBO.beaconT = 0;
  const W = LIMBO.way, L = save.limbo;
  W.open = false; W.taken = false; W.lily.visible = true; W.portal.removeFromParent(); W.portal = null;
  L.stuck = false; L.strain = 0; L.at = Date.now(); L.escaped = (L.escaped || 0) + 1;
  const grewIt = !!L.regrown; L.regrown = false;
  for (const k in ITEMS) if (ITEMS[k].limbo) save.inv[k] = 0;   // what the Limbo gave stays in the Limbo
  L.remnants = false; resetStorm(); if (L.lilyDead) restoreLily();
  UI.flash(1, 0.4, '#fff6e0'); AUDIO.portal();
  setTimeout(() => {
    setDimension('over');
    const at = BLISS.overExit;
    player.pos.set(at.x, groundAt(at.x, at.z, at.y + 3), at.z); player.vel.set(0, 0, 0); resetPose();
    player.yaw = BLISS.portalYaw; cam.yaw = player.yaw + Math.PI; player.R.root.position.copy(player.pos);
    cam.target.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
    UI.flash(0, 2.4); lastRegion = 'portal'; pendingRegion = ''; setTimeout(() => UI.region(REGIONS.portal), 900);
    if (L.escaped === 1) { save.renown += 5; setTimeout(() => { UI.seal('infinity'); UI.toast('renown', '+5'); AUDIO.rankUp(); }, 2200); }
    // walked out on a lily you grew yourself: the Blissless remembers you
    if (grewIt && !save.skins.includes('blissless')) { save.skins.push('blissless'); writeSave(); setTimeout(() => { UI.seal('skinBliss'); UI.toast('skinBliss', '✓'); AUDIO.relic(2); }, L.escaped === 1 ? 5200 : 2200); }
    writeSave();
  }, 500);
}

// ---------- the Bliss Beacon ----------
// Merged from a ghost-lily and sun-amber (and given for waking every Dormant Heart).
// Outside the Limbo it calms the rift: your portal strain drops to nothing.
// Inside the Limbo it remembers the way: a golden pillar of light, and a mark on the
// compass, shows where the hidden lily grows and then where it must be planted.
const beaconMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ float s = 0.6 + 0.4*sin(vUv.y*60. - uTime*4.); float a = (1.0 - vUv.y) * smoothstep(0.0, 0.02, vUv.y) * s; gl_FragColor = vec4(vec3(1.6,1.25,0.6) * a * 0.7, 1.); }`,
});
function beaconTarget() {
  const W = LIMBO.way; if (!W || !(LIMBO.beaconT > 0) || W.open) return null;
  if (save.limbo.lilyDead) return W.seedPos;
  return W.carry ? W.heart : W.taken ? null : W.seedPos;
}
function useBlissBeacon() {
  const P = player;
  if (DIM === 'limbo') {
    if (LIMBO.way.open) return false;
    LIMBO.beaconT = 180;
    if (!LIMBO.beam) { LIMBO.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 260, 12, 1, true), beaconMat); LIMBO.beam.geometry.translate(0, 130, 0); LIMBO.scene.add(LIMBO.beam); }
    AUDIO.bloom(); cam.shake = 0.3;
  } else {
    if (riftStrain() < 0.5) return false; // the rift is already quiet
    save.limbo.strain = 0; save.limbo.at = Date.now();
    AUDIO.bloom(); UI.flash(0.5, 0.05, '#fff2c8'); setTimeout(() => UI.flash(0, 1.6), 80);
  }
  sparks.burst(P.pos.clone().add(new V3(0, 1.4, 0)), 90, new THREE.Color(3, 2.5, 1.2), 7, 0.5, 1.6, -1, 2);
  if (!save.beaconSeen) { save.beaconSeen = true; UI.seal('blissbeacon'); }
  return true;
}
function updateBeacon(dt) {
  LIMBO.beaconT = Math.max(0, (LIMBO.beaconT || 0) - dt);
  const tgt = beaconTarget();
  if (LIMBO.beam) { LIMBO.beam.visible = !!tgt; if (tgt) LIMBO.beam.position.set(tgt.x, tgt.y, tgt.z); }
}
