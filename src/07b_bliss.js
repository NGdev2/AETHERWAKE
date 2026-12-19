/* =========================================================================
   The Blissless — a second dimension, reached through the Portal of Despair.
   It has its own heightfield, scene, sky, light, colliders and creatures.
   Everything is dead and the grass is white... until you wake the Dormant
   Hearts, each of which blooms a circle of colour back into the world.
   ========================================================================= */
const BLISS = {
  scene: new THREE.Scene(), interact: [], updrafts: [], dyn: [], animals: [], hearts: [], wisps: [], herbs: [], jellies: [], moths: [], whales: [],
  blooms: [], clear: [], spawn: new V3(), spawnYaw: Math.PI, sunDir: new V3(0.35, 0.42, -0.62).normalize(),
  transit: false, cool: 0, bloom: 0, portalYaw: 0.9,
};
const BHEART = new V2(0, -70), BSPAWN = new V2(0, 220), BRIBS = new V2(-200, 60), BGROVE = new V2(190, -110);
const N_HEARTS = 12;
function activeScene() { return DIM === 'bliss' ? BLISS.scene : DIM === 'limbo' ? LIMBO.scene : DIM === 'vault' ? VAULT.scene : scene; }
function blissRegionAt(x, z) {
  if (Math.hypot(x - BHEART.x, z - BHEART.y) < 90) return 'blissHeart';
  if (Math.hypot(x - BRIBS.x, z - BRIBS.y) < 75) return 'blissRibs';
  if (Math.hypot(x - BGROVE.x, z - BGROVE.y) < 85) return 'blissGrove';
  return 'bliss';
}
// run world-building code as if we were standing in the Blissless (heights + colliders)
function withBliss(fn) {
  const pd = DIM, pc = COLL; DIM = 'bliss'; COLL = COLL_BLISS;
  try { return fn(); } finally { DIM = pd; COLL = pc; }
}
function toBliss(meshes) { for (const m of meshes) { m.removeFromParent(); BLISS.scene.add(m); } return meshes; }

// ---------- heightfield ----------
function blissComputeHeight(x, z) {
  let h = 9 + fbm(x * 0.0042 + 50, z * 0.0042 - 20, 4) * 24 + Math.max(0, fbm(x * 0.0031 - 9, z * 0.0031 + 4, 3)) * 50 + fbm(x * 0.02, z * 0.02, 2) * 1.4;
  h += Math.sin(x * 0.04 + noise(x * 0.01, z * 0.01) * 3) * Math.cos(z * 0.027) * 1.5; // ash dunes
  const e = Math.max(Math.abs(x), Math.abs(z)) + 22 * noise(x * 0.012 + 3, z * 0.012);
  h += sstep(BHALF - 115, BHALF - 20, e) * (80 + 60 * ridged(x * 0.012, z * 0.012, 3)); // the rim of pale cliffs
  const dh = Math.hypot(x - BHEART.x, z - BHEART.y);
  h = lerp(h, 20, 1 - sstep(34, 100, dh)); h += 9 * Math.exp(-((dh / 38) ** 2));
  const ds = Math.hypot(x - BSPAWN.x, z - BSPAWN.y); h = lerp(h, 12, 1 - sstep(22, 60, ds));
  const dg = Math.hypot(x - BGROVE.x, z - BGROVE.y); h = lerp(h, 14 + fbm(x * 0.03, z * 0.03, 2) * 2, (1 - sstep(40, 95, dg)) * 0.85);
  const dr = Math.hypot(x - BRIBS.x, z - BRIBS.y); h = lerp(h, 11, (1 - sstep(40, 90, dr)) * 0.8);
  return Math.max(3, h);
}
function bNormal(x, z, out = new V3()) {
  const e = BCELL;
  return out.set(blissHeightAt(x - e, z) - blissHeightAt(x + e, z), 2 * e, blissHeightAt(x, z - e) - blissHeightAt(x, z + e)).normalize();
}
function blissFindLand(x, z, maxSlope = 0.85) {
  const n = new V3();
  for (let r = 0; r < 120; r += 4) for (let s = 0; s < Math.max(1, r / 3); s++) {
    const a = s / Math.max(1, r / 3) * TAU + r; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (Math.max(Math.abs(px), Math.abs(pz)) > BHALF - 70) continue;
    if (bNormal(px, pz, n).y < maxSlope) continue;
    return new V3(px, blissHeightAt(px, pz), pz);
  }
  return new V3(x, blissHeightAt(x, z), z);
}

// ---------- colour: dead by default, alive where a heart has bloomed ----------
const NB = BNV * BNV;
const B_DEAD = new Float32Array(NB * 3), B_GDEAD = new Float32Array(NB * 3), B_TCOL = new Float32Array(NB * 3);
const B_ROCK = new Float32Array(NB), B_REST = new Float32Array(NB);
const B_GRASS = new Uint8Array(NB * 4), B_FLOWER = new Uint8Array(NB * 4);
const BP = { ash: col(0xcac7bf), bone: col(0xf1efe8), crack: col(0x6f6c66), rock: col(0x8f8c86), gA: col(0xdedcd6), gB: col(0xffffff),
  aliveA: col(0x5f8f2c), aliveB: col(0x9ab83a), warmRock: col(0x9a8a74), gAliveA: col(0x5aa82a), gAliveB: col(0xb8d84a), gold: col(0xe0b840) };
const _bc = new THREE.Color(), _bc2 = new THREE.Color();
function blissGenerate() {
  for (let iz = 0; iz < BNV; iz++) for (let ix = 0; ix < BNV; ix++) B_HEIGHTS[iz * BNV + ix] = blissComputeHeight(-BHALF + ix * BCELL, -BHALF + iz * BCELL);
  const n = new V3();
  for (let iz = 0; iz < BNV; iz++) for (let ix = 0; ix < BNV; ix++) {
    const i = iz * BNV + ix, x = -BHALF + ix * BCELL, z = -BHALF + iz * BCELL, h = B_HEIGHTS[i];
    bNormal(x, z, n);
    const n1 = noise(x * 0.02, z * 0.02) * 0.5 + 0.5, n2 = noise(x * 0.11 + 5, z * 0.11) * 0.5 + 0.5;
    _bc.copy(BP.ash).lerp(BP.bone, n1);
    const crack = 1 - sstep(0.0, 0.035, Math.abs(noise(x * 0.03 + 7, z * 0.03 - 3)));
    _bc.lerp(BP.crack, crack * 0.55);
    const rock = 1 - sstep(0.68, 0.84, n.y + n2 * 0.06);
    _bc2.copy(BP.rock).multiplyScalar(0.8 + 0.4 * n2); _bc.lerp(_bc2, rock);
    B_ROCK[i] = rock;
    B_DEAD[i * 3] = _bc.r; B_DEAD[i * 3 + 1] = _bc.g; B_DEAD[i * 3 + 2] = _bc.b;
    _bc.copy(BP.gA).lerp(BP.gB, n2);
    B_GDEAD[i * 3] = _bc.r; B_GDEAD[i * 3 + 1] = _bc.g; B_GDEAD[i * 3 + 2] = _bc.b;
    const g = (1 - rock) * (1 - crack * 0.6) * (h < 110 ? 1 : 0.25) * (0.75 + 0.25 * n1);
    B_GRASS[i * 4 + 3] = clamp(g) * 255;
    blissPaint(i);
  }
}
function blissPaint(i) {
  const r = B_REST[i], k3 = i * 3, k4 = i * 4;
  const x = -BHALF + (i % BNV) * BCELL, z = -BHALF + Math.floor(i / BNV) * BCELL;
  const n1 = noise(x * 0.02, z * 0.02) * 0.5 + 0.5, n2 = noise(x * 0.11 + 5, z * 0.11) * 0.5 + 0.5;
  _bc.setRGB(B_DEAD[k3], B_DEAD[k3 + 1], B_DEAD[k3 + 2]);
  if (r > 0) { _bc2.copy(BP.aliveA).lerp(BP.aliveB, n1).lerp(BP.warmRock, B_ROCK[i]); _bc.lerp(_bc2, r); }
  B_TCOL[k3] = _bc.r; B_TCOL[k3 + 1] = _bc.g; B_TCOL[k3 + 2] = _bc.b;
  _bc.setRGB(B_GDEAD[k3], B_GDEAD[k3 + 1], B_GDEAD[k3 + 2]);
  if (r > 0) { _bc2.copy(BP.gAliveA).lerp(BP.gAliveB, n2).lerp(BP.gold, sstep(0.55, 0.85, noise(x * 0.03 + 9, z * 0.03)) * 0.5); _bc.lerp(_bc2, r); }
  const gr = Math.sqrt(clamp(_bc.r)) * 255, gg = Math.sqrt(clamp(_bc.g)) * 255, gb = Math.sqrt(clamp(_bc.b)) * 255;
  B_GRASS[k4] = gr; B_GRASS[k4 + 1] = gg; B_GRASS[k4 + 2] = gb;
  B_FLOWER[k4] = gr; B_FLOWER[k4 + 1] = gg; B_FLOWER[k4 + 2] = gb;
  B_FLOWER[k4 + 3] = r * 235 * (1 - B_ROCK[i]) * (B_GRASS[k4 + 3] > 20 ? 1 : 0);
}
// a growing circle of returning life
function blissBloomStep(bx, bz, cur) {
  if (cur <= 0) return false;
  const i0 = Math.max(0, Math.floor((bx - cur + BHALF) / BCELL)), i1 = Math.min(BSEG, Math.ceil((bx + cur + BHALF) / BCELL));
  const j0 = Math.max(0, Math.floor((bz - cur + BHALF) / BCELL)), j1 = Math.min(BSEG, Math.ceil((bz + cur + BHALF) / BCELL));
  let dirty = false;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = -BHALF + i * BCELL, z = -BHALF + j * BCELL, k = j * BNV + i;
    const d = Math.hypot(x - bx, z - bz) + noise(x * 0.05, z * 0.05) * cur * 0.14;
    const v = 1 - sstep(cur * 0.68, cur, d);
    if (v > B_REST[k] + 0.01) { B_REST[k] = v; blissPaint(k); dirty = true; }
  }
  return dirty;
}
function blissUpload() {
  BLISS.terrain.geometry.attributes.color.needsUpdate = true;
  BLISS.grassTex.needsUpdate = true; BLISS.flowerTex.needsUpdate = true;
}

// recolour a generated geometry to bone-white, keeping its glowing bits as the last colour left
function whiten(geo, tint = col(0xf0eee6), keepGlow = true) {
  const c = geo.attributes.color, gl = geo.attributes.aGlow;
  for (let i = 0; i < c.count; i++) {
    if (keepGlow && gl && gl.getX(i) > 0.3) continue;
    const L = c.getX(i) * 0.3 + c.getY(i) * 0.59 + c.getZ(i) * 0.11;
    const k = 0.62 + 0.5 * clamp(L * 2.2);
    c.setXYZ(i, tint.r * k, tint.g * k, tint.b * k);
  }
  return geo;
}

// ---------- the sky of a dead world: pale, hollow-sunned, quietly drifting ----------
const BSKY_U = { uTime: U.uTime, uSunDir: { value: BLISS.sunDir }, uBloom: { value: 0 } };
function makeBlissSkyMat(scale) {
  return new THREE.ShaderMaterial({
    uniforms: { ...BSKY_U, uScale: scale },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSunDir; uniform float uBloom; uniform float uScale; varying vec3 vDir; ${GLSL_NOISE}
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 zen = mix(vec3(0.55,0.55,0.61), vec3(0.42,0.5,0.7), uBloom*0.5), hor = vec3(0.86,0.85,0.84);
        vec3 col = mix(hor, zen, pow(clamp(h,0.,1.), 0.6));
        if (h < 0.0) col = hor*0.93;
        float sd = dot(d, uSunDir);
        col += vec3(1.05) * smoothstep(0.9989, 0.9993, sd) * (1.0 - smoothstep(0.99955, 0.99968, sd)) * 0.9; // the hollow sun: a ring, no warmth
        col += vec3(0.9,0.92,1.0) * pow(max(sd,0.), 30.) * 0.18;
        vec2 cp = d.xz/(h+0.25);
        float c = aw_fbm(cp*0.7 + vec2(uTime*0.005, uTime*0.002));
        col = mix(col, vec3(0.95,0.95,0.96), smoothstep(0.5, 0.82, c) * 0.55 * smoothstep(-0.02, 0.2, h));
        vec2 ap = d.xz/(h+0.3);
        float a1 = aw_fbm(vec2(ap.x*1.1 + uTime*0.03, ap.y*0.5));
        float band = exp(-pow((ap.y*0.8 + 0.5 + (a1-0.5)*2.0)*2.0, 2.));
        vec3 hue = 0.5 + 0.5*cos(6.2831*(vec3(0.,0.33,0.67) + ap.x*0.15 + uTime*0.02));
        col += hue * band * (0.04 + uBloom*0.6) * smoothstep(0.05, 0.45, h);
        gl_FragColor = vec4(col * uScale, 1.);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
}
function blissAtmos() {
  const b = BLISS.bloom;
  U.uFogCol.value.setRGB(0.74, 0.74, 0.77).lerp(_bc.setRGB(0.8, 0.79, 0.86), b * 0.6);
  U.uFogSun.value.setRGB(0.95, 0.94, 0.92);
  U.uFogParams.value.x = 0.0024 - b * 0.0008;
  U.uSunDir.value.copy(BLISS.sunDir);
  U.uSunCol.value.setRGB(0.95, 0.95, 1.0);
  U.uNight.value = 0; U.uGlow.value = 1.4;
  DAY.exposure = 0.9;
}
function placeBlissSun(focus) {
  const ld = BLISS.sunDir, s = BLISS.sun;
  const lz = ld.clone().negate(), lx = new V3().crossVectors(new V3(0, 1, 0), lz).normalize(), ly = new V3().crossVectors(lz, lx);
  const texel = (2 * SH) / s.shadow.mapSize.x;
  const c = new V3().addScaledVector(lx, Math.round(focus.dot(lx) / texel) * texel).addScaledVector(ly, Math.round(focus.dot(ly) / texel) * texel).addScaledVector(lz, focus.dot(lz));
  s.target.position.copy(c); s.position.copy(c).addScaledVector(ld, 320);
  BLISS.sky.position.copy(camera.position);
}
function refreshBlissEnv() {
  BSKY_U.uBloom.value = BLISS.bloom;
  const rt = pmrem.fromScene(BLISS.envScene, 0.04, 0.1, 200);
  if (BLISS.envRT) BLISS.envRT.dispose();
  BLISS.envRT = rt; BLISS.scene.environment = rt.texture;
}

// ---------- portals (shared by both worlds) ----------
function portalMat(inverse) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uInv: { value: inverse ? 1 : 0 }, uStrain: RIFT_U }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime; uniform float uInv; uniform float uStrain; varying vec2 vUv; ${GLSL_NOISE}
      void main(){
        vec2 c = vUv - 0.5; float r = length(c)*2.; float a = atan(c.y, c.x);
        float sw = aw_fbm(vec2(a*1.5 + r*4. - uTime*0.9, r*3. - uTime*0.4));
        float bands = sin(a*3. + r*12. - uTime*2.5 + sw*5.)*0.5 + 0.5;
        vec3 hue = 0.5 + 0.5*cos(6.2831*(vec3(0.,0.33,0.67) + a*0.159 + uTime*0.1 + r*0.5));
        vec3 dead = mix(vec3(0.03,0.03,0.05), vec3(1.7,1.7,1.8), smoothstep(0.15, 1.0, r)*bands + sw*0.35);
        dead += hue * smoothstep(0.78, 0.98, r) * bands * 1.2;
        vec3 alive = hue*2.0*(0.45 + bands) + vec3(0.8)*(1.0 - r);
        vec3 col = mix(dead, alive, uInv);
        float rs = smoothstep(0.35, 0.95, uStrain);                     // the rift is straining: the vortex bleeds red
        vec3 blood = vec3(1.8, 0.18, 0.08) * (0.4 + bands + sw*0.5) + vec3(0.4,0.,0.)*(1.0 - r);
        col = mix(col, blood, rs * (0.5 + 0.5*sin(uTime*(2.0 + rs*6.0) + r*8.0)) * 0.85);
        float alpha = smoothstep(1.0, 0.9, r) * (0.78 + 0.22*bands);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}
const despairBeamMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ float s = 0.5 + 0.5*sin(vUv.y*40. + uTime*3.); float a = (1.0 - vUv.y) * smoothstep(0.0, 0.03, vUv.y) * (0.45 + 0.55*s); gl_FragColor = vec4(vec3(1.0,1.0,1.08) * a * 0.3, 1.); }`,
});
const heartBeamMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ vec3 hue = 0.5 + 0.5*cos(6.2831*(vec3(0.,0.33,0.67) + vUv.y*3. - uTime*0.15)); float s = 0.6 + 0.4*sin(vUv.y*80. - uTime*5.); float a = (1.0 - vUv.y) * smoothstep(0.0, 0.02, vUv.y) * s; gl_FragColor = vec4(hue * a * 0.55, 1.); }`,
});
// builds a ring of black stone around a vortex; returns where its surface is
function buildPortal(target, pos, yaw, inverse) {
  const B = new Batch();
  const F = new Frame(B, pos.x, pos.y - 0.4, pos.z, yaw);
  const dark = col(0x24222a), pale = col(0xe8e6e0);
  const veins = (base) => { const c = new THREE.Color(); return (x, y, z) => c.copy(base).lerp(pale, (1 - sstep(0.0, 0.05, Math.abs(noise(x * 0.9 + z * 0.4, y * 0.9)))) * 0.8).multiplyScalar(0.8 + 0.3 * (noise(x * 2, y * 2 + z) * 0.5 + 0.5)); };
  F.cyl(9, 10, 1.4, 18, 0, 0, 0, dark, { solid: true, paint: veins(dark) });
  F.cyl(7, 7.2, 0.4, 18, 0, 0.85, 0, pale, { paint: stonePaint(pale) });
  F.put(new THREE.TorusGeometry(5.4, 0.75, 8, 40), dark, 0, 6.6, 0, { paint: veins(dark) });
  for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; F.cone(0.35, 1.8 + (k % 2) * 0.9, 5, Math.cos(a) * 6.5, 6.6 + Math.sin(a) * 6.5, 0, k % 3 ? dark : pale, { rz: a - Math.PI / 2 }); }
  for (const sx of [-1, 1]) F.box(1.6, 2.2, 1.6, sx * 5.6, 1.8, 0, dark, { solid: true, paint: veins(dark) });
  const R = mulberry32(inverse ? 71 : 70);
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU + 0.2, h = 4 + R() * 5, lean = (R() - 0.5) * 0.4;
    F.box(1.5, h, 1.1, Math.cos(a) * 13.5, h / 2 - 0.4, Math.sin(a) * 13.5, k % 2 ? dark : pale, { ry: -a, rz: lean, paint: veins(k % 2 ? dark : pale) });
    const w = F.world(Math.cos(a) * 13.5, 0, Math.sin(a) * 13.5); addCollider({ x: w.x, z: w.z, r: 0.95, tall: true });
  }
  for (const sx of [-1, 1]) { const w = F.world(sx * 5.4, 0, 0); addCollider({ x: w.x, z: w.z, r: 0.85, bottom: pos.y + 0.6, top: pos.y + 12.5, tall: true }); }
  const meshes = B.build(true);
  if (target !== scene) toBliss(meshes);
  const center = F.world(0, 6.6, 0);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4.75, 56), portalMat(inverse));
  disc.position.copy(center); disc.rotation.y = yaw; disc.renderOrder = 4; target.add(disc);
  const shards = new THREE.Group(); shards.position.copy(center); target.add(shards);
  for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 + R() * 0.4, 0), M(k % 2 ? 0x1c1a22 : 0xeeeef4)); m.userData = { a: k / 10 * TAU, r: 7 + R() * 2.5, y: (R() - 0.5) * 6, s: 0.2 + R() * 0.3 }; shards.add(m); }
  const normal = new V3(Math.sin(yaw), 0, Math.cos(yaw));
  const P = { center, normal, yaw, ground: new V3(pos.x, pos.y + 1, pos.z), disc, shards, inverse };
  const tick = (dt, t) => {
    for (const m of shards.children) { const u = m.userData; u.a += dt * u.s; m.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t * 0.7 + u.a * 3) * 0.6, Math.sin(u.a) * u.r * 0.6); m.rotation.x += dt; m.rotation.y += dt * 1.3; }
    if (Math.random() < dt * 14) { const a = Math.random() * TAU, r = Math.random() * 4.5; const p = center.clone().addScaledVector(new V3(Math.cos(a) * r * normal.z, Math.sin(a) * r, -Math.cos(a) * r * normal.x), 1); smoke.spawn(p.x, p.y, p.z, rr(-0.3, 0.3), rr(0.4, 1.2), rr(-0.3, 0.3), inverse ? new THREE.Color().setHSL(Math.random(), 0.7, 0.7) : new THREE.Color(0.9, 0.9, 0.92), rr(1, 2), rr(1.5, 3)); }
    if (Math.random() < dt * 10) { const a = Math.random() * TAU; sparks.spawn(center.x + Math.cos(a) * 5.2 * normal.z, center.y + Math.sin(a) * 5.2, center.z - Math.cos(a) * 5.2 * normal.x, 0, rr(0.2, 1), 0, new THREE.Color().setHSL(Math.random(), 0.9, 0.6).multiplyScalar(3), 0.3, 1.4); }
  };
  return { P, tick };
}
// walking through the vortex (or pressing E beside it) carries you across
function checkPortalCross(P, to) {
  if (BLISS.cool > 0 || BLISS.transit || player.dead || player.mount) return;
  const dx = player.pos.x - P.center.x, dz = player.pos.z - P.center.z;
  const dn = dx * P.normal.x + dz * P.normal.z, lat = Math.abs(dx * P.normal.z - dz * P.normal.x), dy = player.pos.y + 1 - P.center.y;
  if (Math.abs(dn) < 0.9 && lat < 3.6 && dy > -6.2 && dy < 4.5) crossPortal(to);
}
function crossPortal(to) {
  if (BLISS.transit || player.dead || DIM === 'limbo' || DIM === 'vault') return;
  BLISS.transit = true;
  if (player.mount) dismount(true);
  to = strainRift(to);
  UI.closeModals(true); AUDIO.portal(); cam.shake = 0.35; cam.fovKick = 14;
  if (to === 'limbo') { UI.flash(1, 0.5, '#a00c06'); cam.shake = 1; setTimeout(() => { fallIntoLimbo(false); BLISS.transit = false; }, 560); return; }
  UI.flash(1, 0.5);
  setTimeout(() => {
    setDimension(to);
    const at = to === 'bliss' ? BLISS.spawn : BLISS.overExit;
    player.pos.set(at.x, groundAt(at.x, at.z, at.y + 3), at.z); player.vel.set(0, 0, 0);
    player.gliding = false; player.swimming = false; player.state = 'normal'; resetPose();
    player.yaw = to === 'bliss' ? BLISS.spawnYaw : BLISS.portalYaw; cam.yaw = player.yaw + Math.PI;
    player.R.root.position.copy(player.pos);
    cam.target.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
    UI.flash(0, 1.6);
    lastRegion = to === 'bliss' ? 'bliss' : 'portal'; pendingRegion = '';
    setTimeout(() => UI.region(REGIONS[lastRegion]), 600);
    if (to === 'bliss' && !save.bliss.visited) { save.bliss.visited = true; save.renown += 1; setTimeout(() => { UI.seal('portal'); UI.toast('renown', '+1'); }, 1500); writeSave(); }
    BLISS.transit = false; BLISS.cool = 2.5;
  }, 560);
}
function setDimension(to) {
  if (DIM === to) return;
  sparks.n = 0; smoke.n = 0; sparks.update(0); smoke.update(0);
  const from = DIM;
  DIM = to; COLL = to === 'bliss' ? COLL_BLISS : to === 'limbo' ? COLL_LIMBO : to === 'vault' ? COLL_VAULT : COLL_OVER;
  const S = activeScene(); S.add(player.R.root); S.add(camera);
  for (const b of BOLTS) b.m.removeFromParent(); BOLTS.length = 0;
  if (to === 'bliss') { sparks = BLISS.sparks; smoke = BLISS.smoke; } else if (to === 'limbo') { sparks = LIMBO.sparks; smoke = LIMBO.smoke; } else if (to === 'vault') { sparks = VAULT.sparks; smoke = VAULT.smoke; } else { sparks = BLISS.oSparks; smoke = BLISS.oSmoke; }
  if (LIMBO.hud && to !== 'limbo') LIMBO.hud.style.display = 'none';
  for (const e of ENEMIES) UI.enemyBar(e, false);
  currentInteract = null;
  AUDIO.setMood(to);
  if (to === 'over') refreshEnv();
  if (from === 'bliss') for (const a of BLISS.animals) if (a.friend > 0) { a.friend = 0; a.pos.copy(a.home); } // companions stay home
}

// ---------- the overworld side: the Portal of Despair ----------
function planPortal() {
  const p = findLand(-520, 470, 2.5, 120, 0.86);
  PORTAL_POS = p; EXCL.push({ x: p.x, z: p.z, r: 46 });
  // the Blissless bleeds through: the land around the portal is drained to ash and the grass turns white
  const r = 125;
  for (let iz = Math.max(0, Math.floor((p.z - r + HALF) / CELL)); iz <= Math.min(SEG, Math.ceil((p.z + r + HALF) / CELL)); iz++)
    for (let ix = Math.max(0, Math.floor((p.x - r + HALF) / CELL)); ix <= Math.min(SEG, Math.ceil((p.x + r + HALF) / CELL)); ix++) {
      const x = -HALF + ix * CELL, z = -HALF + iz * CELL;
      const w = 1 - sstep(42, 118, Math.hypot(x - p.x, z - p.z) + noise(x * 0.05, z * 0.05) * 20);
      if (w <= 0) continue;
      const i = iz * NV + ix, k = i * 3;
      if (HEIGHTS[i] < 0.3) continue;
      const L = terrainColors[k] * 0.3 + terrainColors[k + 1] * 0.59 + terrainColors[k + 2] * 0.11;
      const t = clamp(0.32 + L * 1.4, 0, 0.85);
      for (let c = 0; c < 3; c++) terrainColors[k + c] = lerp(terrainColors[k + c], t * (c === 2 ? 1.03 : 1), w * 0.92);
      const g = i * 4;
      for (let c = 0; c < 3; c++) GRASSDATA[g + c] = lerp(GRASSDATA[g + c], 244, w);
      GRASSDATA[g + 3] = Math.max(GRASSDATA[g + 3], 180 * w);
    }
}
function buildPortalOfDespair() {
  const p = PORTAL_POS, yaw = BLISS.portalYaw;
  const { P, tick } = buildPortal(scene, p, yaw, false);
  BLISS.overPortal = P;
  BLISS.overExit = p.clone().addScaledVector(P.normal, 10);
  DYN.push(tick);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 420, 12, 1, true), despairBeamMat);
  beam.geometry.translate(0, 210, 0); beam.position.copy(P.center); scene.add(beam);
  // dead white trees stand guard around the circle
  const B = new Batch(); const R = mulberry32(606);
  const geos = [whiten(makeTree('dead', 0, 54)), whiten(makeTree('dead', 0, 55)), whiten(makeTree('gloom', 0, 51))];
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * TAU + R() * 0.3, d = 22 + R() * 30, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    const s = 0.9 + R() * 0.7, g = geos[k % 3].clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, getHeight(x, z), z), new THREE.Quaternion().setFromAxisAngle(_up, R() * TAU), new V3(s, s, s)));
    B.matte.push(g); addCollider({ x, z, r: 0.55 * s, tall: true });
  }
  B.build(true);
  INTERACT.push({ pos: P.ground, r: 7.5, icon: 'portal', ok: () => !BLISS.transit, act: () => crossPortal('bliss') });
}
function updatePortal(dt) {
  BLISS.cool -= dt;
  if (BLISS.overPortal) checkPortalCross(BLISS.overPortal, 'bliss');
}

// ---------- build the whole Blissless ----------
function buildBliss(progress) {
  withBliss(() => {
    blissGenerate(); progress && progress(0.3);
    const S = BLISS.scene;
    // terrain
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(NB * 3), nrm = new Float32Array(NB * 3), n = new V3();
    for (let iz = 0; iz < BNV; iz++) for (let ix = 0; ix < BNV; ix++) {
      const i = iz * BNV + ix, x = -BHALF + ix * BCELL, z = -BHALF + iz * BCELL;
      pos[i * 3] = x; pos[i * 3 + 1] = B_HEIGHTS[i]; pos[i * 3 + 2] = z;
      bNormal(x, z, n); nrm[i * 3] = n.x; nrm[i * 3 + 1] = n.y; nrm[i * 3 + 2] = n.z;
    }
    const idx = new Uint32Array(BSEG * BSEG * 6); let k = 0;
    for (let iz = 0; iz < BSEG; iz++) for (let ix = 0; ix < BSEG; ix++) { const a = iz * BNV + ix, b = a + 1, c = a + BNV, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(B_TCOL, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
    const tmat = atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }), {
      fColor: `float tn = aw_noise(vWPos.xz*0.45)*0.55 + aw_noise(vWPos.xz*1.9)*0.3 + aw_noise(vWPos.xz*7.0)*0.15; diffuseColor.rgb *= 0.84 + 0.3*tn; /*bliss*/`,
    });
    BLISS.terrain = new THREE.Mesh(geo, tmat); BLISS.terrain.receiveShadow = true; S.add(BLISS.terrain);
    // data textures for the grass shader
    const hTex = new THREE.DataTexture(B_HEIGHTS, BNV, BNV, THREE.RedFormat, THREE.FloatType); hTex.magFilter = hTex.minFilter = THREE.NearestFilter; hTex.needsUpdate = true;
    const mk = (d) => { const t = new THREE.DataTexture(d, BNV, BNV, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    BLISS.grassTex = mk(B_GRASS); BLISS.flowerTex = mk(B_FLOWER);
    const zero = new THREE.DataTexture(new Uint8Array(16), 2, 2, THREE.RGBAFormat); zero.needsUpdate = true;
    const glsl = terrainGLSL(BHALF, BCELL, BSEG, BHALF * 2);
    BLISS.glsl = glsl; BLISS.heightTex = hTex;
    BLISS.grass = makeGrass(150000, false, { heightTex: hTex, grassTex: BLISS.grassTex, biomeTex: zero, biomeTex2: zero, glsl, target: S });
    BLISS.flowers = makeGrass(12000, true, { heightTex: hTex, grassTex: BLISS.flowerTex, biomeTex: zero, biomeTex2: zero, glsl, target: S });
    buildBlissMotes(); progress && progress(0.5);
    // sky, light, environment
    BLISS.sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), makeBlissSkyMat({ value: 1.12 }));
    BLISS.sky.frustumCulled = false; BLISS.sky.renderOrder = -10; S.add(BLISS.sky);
    BLISS.envScene = new THREE.Scene(); BLISS.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), makeBlissSkyMat({ value: 0.62 })));
    refreshBlissEnv();
    const s = new THREE.DirectionalLight(0xf2f0ff, 2.1); s.castShadow = true; s.shadow.mapSize.set(Q.shadow, Q.shadow);
    Object.assign(s.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 700 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.06;
    S.add(s, s.target); BLISS.sun = s;
    S.add(new THREE.HemisphereLight(0xecebf4, 0xa8a49a, 0.8));
    // particles live in each world's own scene
    BLISS.oSparks = sparks; BLISS.oSmoke = smoke;
    BLISS.sparks = new Particles(5000, true); BLISS.smoke = new Particles(1400, false);
    toBliss([BLISS.sparks.points, BLISS.smoke.points]);
    // the way home
    const pp = new V3(BSPAWN.x, blissHeightAt(BSPAWN.x, BSPAWN.y + 28), BSPAWN.y + 28);
    const { P, tick } = buildPortal(S, pp, 0, true);
    BLISS.returnPortal = P; BLISS.dyn.push(tick);
    BLISS.spawn.set(BSPAWN.x, blissHeightAt(BSPAWN.x, BSPAWN.y), BSPAWN.y);
    BLISS.interact.push({ pos: P.ground, r: 7.5, icon: 'portal', ok: () => !BLISS.transit, act: () => crossPortal('over') });
    BLISS.clear.push({ x: pp.x, z: pp.z, r: 26 }, { x: BSPAWN.x, z: BSPAWN.y, r: 14 });
    buildWitheredHeart(); buildRibs(); buildHearts(); buildBlissUpdrafts(); progress && progress(0.75);
    scatterBliss(); progress && progress(1);
  });
}

function buildBlissMotes() {
  const N = 1500, g = new THREE.BufferGeometry();
  const p = new Float32Array(N * 3), r = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { p[i * 3] = (Math.random() - 0.5) * 110; p[i * 3 + 2] = (Math.random() - 0.5) * 110; r.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aRand', new THREE.BufferAttribute(r, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uPlayer: U.uPlayer, uHeightTex: { value: BLISS.heightTex }, uScale: { value: innerHeight } },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; uniform vec3 uPlayer; uniform float uScale; attribute vec4 aRand; varying vec3 vCol; varying float vA;
      ${GLSL_NOISE} ${BLISS.glsl}
      void main(){
        float P = 110.;
        vec2 rel = mod(position.xz - uPlayer.xz + P*0.5 + vec2(uTime*0.6 + sin(uTime*0.2 + aRand.x*6.)*2., uTime*0.25), P) - P*0.5;
        vec2 xz = uPlayer.xz + rel;
        float y = terrainH(xz) + mod(aRand.z*14. - uTime*(0.3 + aRand.y*0.5), 14.) + 0.2;
        vec3 wp = vec3(xz.x + sin(uTime*0.8 + aRand.y*30.)*0.5, y, xz.y + cos(uTime*0.7 + aRand.w*30.)*0.5);
        vec4 mv = viewMatrix*vec4(wp, 1.); gl_Position = projectionMatrix*mv;
        bool glint = aRand.w > 0.94;
        vec3 hue = 0.5 + 0.5*cos(6.2831*(vec3(0.,0.33,0.67) + aRand.x));
        vCol = glint ? hue*2.6 : vec3(0.97,0.97,1.0);
        vA = (1.0 - smoothstep(30., 54., length(rel))) * (glint ? 1.0 : 0.6);
        gl_PointSize = (glint ? 3.4 : mix(1.4, 2.8, aRand.y)) * uScale / max(-mv.z, 1.0) * 0.06;
      }`,
    fragmentShader: `varying vec3 vCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d); gl_FragColor = vec4(vCol, a*vA); }`,
  });
  BLISS.motes = new THREE.Points(g, mat); BLISS.motes.frustumCulled = false; BLISS.motes.renderOrder = 8; BLISS.scene.add(BLISS.motes);
}

// ---------- the Withered Heart: a petrified giant that blossoms when every heart wakes ----------
function buildWitheredHeart() {
  const B = new Batch();
  const bx = BHEART.x, bz = BHEART.y, by = blissHeightAt(bx, bz) - 2;
  const bark = col(0xcfcac0), barkL = col(0xf6f4ee);
  const bp = (g) => paintGeo(g, (x, y, z) => new THREE.Color().copy(bark).lerp(barkL, clamp((noise(x * 0.25, y * 0.08 + z * 0.25) * 0.5 + 0.5) * 0.9)));
  for (let k = 0; k < 4; k++) {
    let prev = null;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, a = k / 4 * TAU + t * 2.8, rad = lerp(5.5, 1.4, t);
      const p = new V3(bx + Math.cos(a) * rad, by + t * 54, bz + Math.sin(a) * rad);
      if (prev) { const g = tube(prev, p, lerp(3.8, 1.2, (i - 1) / 8), lerp(3.8, 1.2, t), 8); bp(g); B.matte.push(g); }
      prev = p;
    }
  }
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * TAU + 0.4; let prev = new V3(bx + Math.cos(a) * 4, by + 6, bz + Math.sin(a) * 4);
    for (let i = 1; i <= 3; i++) {
      const d = 4 + i * 6, p = new V3(bx + Math.cos(a + i * 0.1) * d, 0, bz + Math.sin(a + i * 0.1) * d);
      p.y = blissHeightAt(p.x, p.z) - i * 0.5 + (i === 1 ? 2 : 0);
      const g = tube(prev, p, lerp(2.6, 0.7, (i - 1) / 3), lerp(2.6, 0.7, i / 3), 7); bp(g); B.matte.push(g);
      const mid = prev.clone().lerp(p, 0.5); addCollider({ x: mid.x, z: mid.z, r: lerp(2.2, 0.8, i / 3), top: mid.y + lerp(2, 0.5, i / 3) });
      prev = p;
    }
  }
  addCollider({ x: bx, z: bz, r: 7.5, tall: true });
  const crownC = new V3(bx, by + 66, bz);
  const tips = [];
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU + 0.15;
    const s = new V3(bx + Math.cos(a) * 1.5, by + 40 + (k % 3) * 5, bz + Math.sin(a) * 1.5);
    const mid = new V3(bx + Math.cos(a) * 14, s.y + 10, bz + Math.sin(a) * 14);
    const end = new V3(bx + Math.cos(a + 0.25) * 27, mid.y + 6 + (k % 2) * 5, bz + Math.sin(a + 0.25) * 27);
    for (const [p0, p1, r0, r1] of [[s, mid, 1.8, 1.0], [mid, end, 1.0, 0.3]]) { const g = tube(p0, p1, r0, r1, 6); bp(g); B.matte.push(g); }
    for (let j = 0; j < 3; j++) { const tw = end.clone().add(new V3(Math.cos(a + j) * 4, 3 + j, Math.sin(a + j) * 4)); const g = tube(mid.clone().lerp(end, 0.6), tw, 0.4, 0.08, 4); bp(g); B.matte.push(g); tips.push(tw); }
    for (let j = 0; j < 4; j++) {
      const lp = mid.clone().lerp(end, 0.25 + j * 0.2).add(new V3(0, -3 - j, 0));
      const g = prepGeo(new THREE.OctahedronGeometry(0.55, 0), col(0xe8eeff), 2.0, 0); g.scale(1, 1.6, 1); g.translate(lp.x, lp.y, lp.z); B.matte.push(g);
      B.matte.push(tube(new V3(lp.x, lp.y + 0.8, lp.z), new V3(lp.x, lp.y + 3 + j, lp.z), 0.03, 0.03, 3, col(0xc8c4ba)));
    }
  }
  toBliss(B.build(true));
  // the dormant crown: hidden until the world is whole again
  const CB = new Batch(); const R = mulberry32(4040);
  const hues = [col(0xff8ac0), col(0xffd27a), col(0x8ae8ff), col(0xb89aff), col(0x9affb0)];
  for (const tp of tips) { const l = tp.clone().sub(crownC); const c1 = hues[Math.floor(R() * 5)], c2 = hues[Math.floor(R() * 5)]; CB.matte.push(blob(l.x, l.y, l.z, 5 + R() * 4, 1, c1, c2, { center: new V3(), glow: 0.35, wind: 0.2, seed: R() * 100, squash: 0.7, dark: 0.6 })); }
  for (let j = 0; j < 6; j++) { const a = j / 6 * TAU; CB.matte.push(blob(Math.cos(a) * 10, 2 + R() * 6, Math.sin(a) * 10, 9 + R() * 3, 1, hues[j % 5], hues[(j + 2) % 5], { center: new V3(), glow: 0.3, wind: 0.15, seed: j * 7, squash: 0.65, dark: 0.6 })); }
  const crown = new THREE.Group(); crown.position.copy(crownC);
  for (const m of CB.build(true)) { m.removeFromParent(); crown.add(m); }
  crown.visible = false; crown.scale.setScalar(0.01); BLISS.scene.add(crown);
  BLISS.crown = crown; BLISS.heartPos = new V3(bx, by + 2, bz);
  BLISS.clear.push({ x: bx, z: bz, r: 34 });
  BLISS.dyn.push((dt) => { if (Math.random() < dt * (BLISS.complete ? 40 : 8)) { const a = Math.random() * TAU, r = Math.random() * 28; sparks.spawn(bx + Math.cos(a) * r, by + 50 + Math.random() * 20, bz + Math.sin(a) * r, rr(-0.6, 0.6), rr(-1.2, -0.3), rr(-0.6, 0.6), BLISS.complete ? new THREE.Color().setHSL(Math.random(), 0.8, 0.65).multiplyScalar(2.5) : new THREE.Color(1.5, 1.5, 1.6), rr(0.4, 0.8), 12, 0, 0.05); } });
}

// ---------- the Ribs of the Old Whale: a bone cage you can glide onto and run along ----------
function buildRibs() {
  const B = new Batch();
  const ang = 0.5, dir = new V3(Math.sin(ang), 0, Math.cos(ang));
  const bone = col(0xeeeae0); const bpaint = stonePaint(bone);
  const NR = 9, len = 84;
  for (let k = 0; k < NR; k++) {
    const sOff = -len / 2 + k / (NR - 1) * len;
    const cx = BRIBS.x + dir.x * sOff, cz = BRIBS.y + dir.z * sOff, gy = blissHeightAt(cx, cz);
    const Rr = 6 + 13 * Math.sin(Math.PI * (k + 0.8) / (NR + 0.6));
    const F = new Frame(B, cx, gy - 2.5, cz, ang);
    F.put(new THREE.TorusGeometry(Rr, 0.9 + Rr * 0.03, 7, 22, Math.PI), bone, 0, 0, 0, { paint: bpaint });
    for (let j = 0; j <= 14; j++) {
      const th = j / 14 * Math.PI, w = F.world(Math.cos(th) * Rr, Math.sin(th) * Rr, 0);
      addCollider({ x: w.x, z: w.z, r: 1.3, top: w.y + 1.0, bottom: w.y - 1.6, tall: true });
    }
    const vb = new Frame(B, cx, gy, cz, ang);
    vb.put(new THREE.IcosahedronGeometry(2.0, 1), bone, 0, 0.4, 0, { paint: bpaint });
    addCollider({ x: cx, z: cz, r: 1.9, top: gy + 2.2 });
  }
  // skull
  const sx = BRIBS.x + dir.x * (len / 2 + 14), sz = BRIBS.y + dir.z * (len / 2 + 14), sy = blissHeightAt(sx, sz);
  const F = new Frame(B, sx, sy, sz, ang);
  const skull = new THREE.SphereGeometry(9, 18, 12); skull.scale(1, 0.55, 1.6); displace(skull, 0.08, 0.2, 3);
  F.put(skull, bone, 0, 2.5, 0, { paint: bpaint });
  const jaw = new THREE.BoxGeometry(10, 1.6, 20); F.put(jaw, bone, 0, -0.2, 3, { paint: bpaint, rx: 0.12 });
  for (const ex of [-4.5, 4.5]) F.put(new THREE.SphereGeometry(1.8, 10, 8), col(0x34323a), ex, 4.2, 9.5);
  addCollider({ x: sx, z: sz, r: 9, top: sy + 7.4 });
  toBliss(B.build(true));
  BLISS.clear.push({ x: BRIBS.x, z: BRIBS.y, r: 52 }, { x: sx, z: sz, r: 16 });
  BLISS.ribsDir = dir;
}

// ---------- the Dormant Hearts ----------
const HEART_SPOTS = [[-130, 150], [130, 165], [-250, -10], [245, 40], [-215, -215], [25, -225], [215, -235], [-60, 45], [190, -110], [null, null], [-110, -125], [60, 90]];
function buildHearts() {
  const B = new Batch(); const bone = col(0xe6e2d8);
  HEART_SPOTS.forEach(([hx, hz], id) => {
    let p;
    if (hx === null) { const perp = new V3(0.878, 0, -0.479); p = new V3(BRIBS.x + perp.x * 10, 0, BRIBS.y + perp.z * 10); p.y = blissHeightAt(p.x, p.z); }
    else p = blissFindLand(hx, hz, 0.88);
    const F = new Frame(B, p.x, p.y - 0.3, p.z, id);
    F.cyl(3.6, 4.0, 0.7, 12, 0, 0, 0, bone, { solid: true, paint: stonePaint(bone) });
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, h = 1.2 + ((k * 7 + id) % 4) * 0.7; F.cyl(0.35, 0.45, h, 6, Math.cos(a) * 3.1, h / 2 + 0.3, Math.sin(a) * 3.1, bone, { solid: true, paint: stonePaint(bone) }); }
    F.cyl(0.5, 0.9, 1.2, 8, 0, 0.9, 0, col(0x5a5860));
    const orbMat = new THREE.MeshStandardMaterial({ color: 0x55535c, roughness: 0.5, emissive: new THREE.Color(0.25, 0.25, 0.3), emissiveIntensity: 0.4 });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), orbMat); orb.position.set(p.x, p.y + 2.9, p.z); orb.castShadow = true; BLISS.scene.add(orb);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 300, 10, 1, true), heartBeamMat);
    beam.geometry.translate(0, 150, 0); beam.position.set(p.x, p.y + 3, p.z); beam.visible = false; BLISS.scene.add(beam);
    const h = { id, pos: p, orb, beam, awake: false, base: p.y + 2.9, hue: id / N_HEARTS };
    BLISS.hearts.push(h); BLISS.clear.push({ x: p.x, z: p.z, r: 9 });
    BLISS.interact.push({ pos: new V3(p.x, p.y + 0.6, p.z), r: 4.6, icon: 'heartseed', hold: () => true, holdTime: 1.8, holdSpread: 2, holdColor: new THREE.Color().setHSL(h.hue, 0.9, 0.6).multiplyScalar(3), ok: () => !h.awake && !player.mount, act: () => awakenHeart(h) });
  });
  toBliss(B.build(true));
  BLISS.dyn.push((dt, t) => {
    for (const h of BLISS.hearts) {
      h.orb.rotation.y += dt * (h.awake ? 1.2 : 0.15);
      h.orb.position.y = h.base + (h.awake ? Math.sin(t * 1.6 + h.id) * 0.35 : 0);
      if (h.awake) {
        h.orb.material.color.setHSL((h.hue + t * 0.06) % 1, 0.9, 0.55).multiplyScalar(1.5);
        if (Math.random() < dt * 6) sparks.spawn(h.orb.position.x + rr(-0.6, 0.6), h.orb.position.y, h.orb.position.z + rr(-0.6, 0.6), rr(-0.5, 0.5), rr(1, 2.5), rr(-0.5, 0.5), new THREE.Color().setHSL(Math.random(), 0.9, 0.6).multiplyScalar(3), 0.3, 1.6, -0.3);
      }
    }
  });
}
function awakenHeart(h, instant) {
  if (h.awake) return;
  h.awake = true; h.beam.visible = true;
  h.orb.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) }); h.orb.scale.setScalar(1.15);
  if (instant) blissBloomStep(h.pos.x, h.pos.z, 48);
  else {
    BLISS.blooms.push({ x: h.pos.x, z: h.pos.z, R: 48, t: 0, acc: 0 });
    save.bliss.hearts.push(h.id);
    save.gold += 40; save.renown += 1;
    UI.toast('coin', '+40'); UI.toast('renown', '+1'); UI.seal('heartseed');
    AUDIO.bloom(); cam.shake = 0.4;
    sparks.burst(h.orb.position.clone(), 160, new THREE.Color().setHSL(h.hue, 0.9, 0.6).multiplyScalar(4), 14, 0.6, 2, 2, 3);
    for (let k = 0; k < 2; k++) spawnBlissAnimal('hare', h.pos.clone().add(new V3(rr(-8, 8), 0, rr(-8, 8))));
    writeSave();
  }
  const n = BLISS.hearts.filter(x => x.awake).length;
  BLISS.bloom = n / N_HEARTS;
  if (!instant) refreshBlissEnv();
  if (n === N_HEARTS && !BLISS.complete) completeBliss(instant);
}
function completeBliss(instant) {
  BLISS.complete = true;
  const c = BLISS.crown; c.visible = true;
  if (instant) { c.scale.setScalar(1); blissBloomStep(BHEART.x, BHEART.y, 75); return; }
  BLISS.blooms.push({ x: BHEART.x, z: BHEART.y, R: 75, t: 0, acc: 0 });
  let t = 0; DYN_ONCE.push((dt) => { t += dt; c.scale.setScalar(Math.max(0.01, sstep(0, 1, t / 4))); return t < 4; });
  setTimeout(() => { save.gold += 300; save.renown += 5; save.inv.blissbeacon += 3; UI.toast('coin', '+300'); UI.toast('renown', '+5'); UI.toast('blissbeacon', '+3'); UI.seal('rank'); AUDIO.rankUp(); writeSave(); }, 2500);
  sparks.burst(BLISS.heartPos.clone().add(new V3(0, 60, 0)), 400, new THREE.Color(3, 2.6, 3.2), 30, 0.9, 4, 1, 2);
}

// ---------- rising vents of ash: glide up and look out over the pale land ----------
function buildBlissUpdrafts() {
  const B = new Batch();
  for (const [x0, z0] of [[-95, -40], [150, -20], [-40, 150], [100, -190]]) {
    const p = blissFindLand(x0, z0, 0.86), top = p.y + 75;
    BLISS.updrafts.push({ x: p.x, z: p.z, r: 4.5, bottom: p.y, top });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, top - p.y, 16, 1, true), draftMat); c.position.set(p.x, (top + p.y) / 2, p.z); BLISS.scene.add(c);
    const RF = new Frame(B, p.x, p.y, p.z);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; RF.box(0.8, 2.4, 0.8, Math.cos(a) * 5.5, 1, Math.sin(a) * 5.5, col(0xe8e4da), { paint: stonePaint(col(0xe8e4da)), solid: true }); RF.sphere(0.3, Math.cos(a) * 5.5, 2.6, Math.sin(a) * 5.5, col(0xd8f0ff), { glow: 3, detail: 0 }); }
    BLISS.clear.push({ x: p.x, z: p.z, r: 9 });
    BLISS.dyn.push((dt) => { if (Math.random() < dt * 22) smoke.spawn(p.x + rr(-3.5, 3.5), p.y + rr(0, 8), p.z + rr(-3.5, 3.5), 0, rr(6, 12), 0, new THREE.Color(0.92, 0.92, 0.94), rr(1.5, 2.5), rr(2, 4)); });
  }
  toBliss(B.build(true));
}

// ---------- dead trees, pale stones, bone crystals, bouncing bone-mushrooms ----------
function scatterBliss() {
  const R = mulberry32(8080), rnd = () => R();
  const T = {
    dead0: whiten(makeTree('dead', 0, 154)), dead1: whiten(makeTree('dead', 0, 155)), gloom: whiten(makeTree('gloom', 0, 151)),
    rock: whiten(makeRock(0, 181), col(0xd8d6d0)), crystal: whiten(makeCrystal(0, 191, 'blue'), col(0xf4f8ff), false),
    mush0: whiten(makeTree('mushroom', 0, 161)), mush1: whiten(makeTree('mushroom', 0, 162)),
  };
  const L = Object.fromEntries(Object.keys(T).map(k => [k, []]));
  const pv = new V3(), sv = new V3(), q = new THREE.Quaternion(), n = new V3();
  const put = (key, x, y, z, s, tilt) => { q.setFromEuler(_e.set((rnd() - 0.5) * 2 * tilt, rnd() * TAU, (rnd() - 0.5) * 2 * tilt)); const m = new THREE.Matrix4().compose(pv.set(x, y, z), q, sv.set(s, s, s)); L[key].push(m); return m; };
  const tramps = [];
  const clear = (x, z) => BLISS.clear.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);
  for (let gz = -BHALF + 30; gz < BHALF - 30; gz += 8) for (let gx = -BHALF + 30; gx < BHALF - 30; gx += 8) {
    const x = gx + rnd() * 8, z = gz + rnd() * 8;
    if (clear(x, z)) continue;
    const h = blissHeightAt(x, z); bNormal(x, z, n);
    const grove = 1 - sstep(55, 105, Math.hypot(x - BGROVE.x, z - BGROVE.y));
    const forest = fbm(x * 0.008 + 3, z * 0.008 - 7, 3);
    const u = rnd(), flat = n.y > 0.8;
    if (flat && h < 95) {
      if (u < 0.035 + (forest > 0.15 ? 0.1 : 0) + grove * 0.12) { const key = rnd() < 0.12 ? 'gloom' : rnd() < 0.5 ? 'dead0' : 'dead1'; const s = 0.9 + rnd() * 0.8; put(key, x, h, z, s, 0.12); addCollider({ x, z, r: 0.55 * s, tall: true }); continue; }
      if (u < 0.05 + grove * 0.08) { const key = rnd() < 0.5 ? 'mush0' : 'mush1'; const s = 0.8 + rnd() * 0.6; tramps.push({ key, m: put(key, x, h, z, s, 0.05), x, z, y: h, s }); continue; }
    }
    const u2 = rnd();
    if (u2 < (flat ? 0.035 : 0.13)) { const s = (0.6 + rnd() * 2) * (flat ? 1 : 1.5); put('rock', x, h - 0.3, z, s, 0.4); if (s > 0.9) addCollider({ x, z, r: s * 0.85, top: h - 0.3 + s }); }
    else if (u2 < 0.048 && h > 6) { const s = 0.7 + rnd() * 0.8; put('crystal', x, h - 0.2, z, s, 0.3); if (s > 0.9) addCollider({ x, z, r: s * 0.6, top: h - 0.2 + s * 2.4 }); }
  }
  // a few bone-mushrooms right by the arrival portal, so bouncing is found at once
  for (const [dx, dz] of [[-16, -6], [-22, 4], [17, -8]]) { const x = BSPAWN.x + dx, z = BSPAWN.y + dz, h = blissHeightAt(x, z); tramps.push({ key: 'mush0', m: put('mush0', x, h, z, 1.1, 0.02), x, z, y: h, s: 1.1 }); }
  const meshes = {};
  const tint = new THREE.Color();
  for (const [key, list] of Object.entries(L)) {
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(T[key], natureMat, list.length);
    list.forEach((m, i) => { im.setMatrixAt(i, m); tint.setScalar(0.9 + rnd() * 0.15); im.setColorAt(i, tint); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); BLISS.scene.add(im); meshes[key] = im;
  }
  for (const tp of tramps) {
    const meta = T[tp.key].userData.meta, im = meshes[tp.key];
    const cp = new V3(meta.capX, meta.capTop, meta.capZ).applyMatrix4(tp.m);
    addCollider({ x: tp.x, z: tp.z, r: 0.8 * tp.s, tall: true, top: cp.y - 1.2 });
    const c = addCollider({ x: cp.x, z: cp.z, r: meta.capR * tp.s * 0.95, top: cp.y, bottom: tp.y + (meta.capBottom - 0.4) * tp.s, bounce: 1 });
    c.inst = { hi: im, lo: im, i: L[tp.key].indexOf(tp.m), m: tp.m };
  }
  // ghost-lilies: the only herb that grows here
  const lily = makeHerbGeo('ghostlily');
  let placed = 0, tries = 0;
  while (placed < 40 && tries++ < 6000) {
    const x = (rnd() - 0.5) * (BHALF * 2 - 160), z = (rnd() - 0.5) * (BHALF * 2 - 160);
    if (clear(x, z) || bNormal(x, z, n).y < 0.85) continue;
    if (BLISS.herbs.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 22)) continue;
    addHerb(BLISS.herbs, BLISS.interact, BLISS.scene, 'ghostlily', lily, x, blissHeightAt(x, z), z); placed++;
  }
}

// ---------- creatures: the only bright colours left ----------
const PASTEL = [0xffa6c9, 0x9ff0c8, 0xffd98a, 0x9fd4ff, 0xc9a6ff, 0xffb89a];
function makeHare(color) {
  const g = new THREE.Group(); const R = { outlines: [] };
  const body = pivot(g, 0, 0.32, 0);
  new Part(body, R).add(new THREE.SphereGeometry(0.3, 12, 10), color, 0, 0, 0, { s: [1, 0.9, 1.25], grad: [0xffffff, 0.1, -0.3] }).add(new THREE.SphereGeometry(0.13, 8, 6), 0xffffff, 0, 0.08, -0.37).build();
  const head = pivot(body, 0, 0.2, 0.3);
  new Part(head, R).add(new THREE.SphereGeometry(0.2, 12, 10), color, 0, 0, 0.02, { s: [1, 0.95, 1.05] }).add(new THREE.SphereGeometry(0.035, 6, 4), 0xff7a9a, 0, -0.03, 0.22).build();
  for (const sx of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.038, 8, 6), M(0x14121c), sx * 0.1, 0.05, 0.15, head); e.castShadow = false; }
  const ears = [];
  for (const sx of [-1, 1]) {
    const ear = pivot(head, sx * 0.08, 0.14, -0.02); ear.rotation.z = -sx * 0.15; ear.rotation.x = -0.25;
    new Part(ear, R).add(capsule(0.055, 0.3), color, 0, 0.2, 0, { s: [1, 1, 0.55] }).build();
    const tip = mesh(new THREE.SphereGeometry(0.045, 6, 4), M(color, { glow: 2.6 }), 0, 0.42, 0, ear); tip.castShadow = false;
    ears.push(ear);
  }
  return { g, body, head, ears, rig: R };
}
function makeFox(color, tip) {
  const g = new THREE.Group(); const R = { outlines: [] };
  const body = pivot(g, 0, 0.55, 0);
  new Part(body, R).add(capsule(0.19, 0.5, 10), color, 0, 0, 0, { rx: Math.PI / 2, grad: [0xfff6ee, -0.05, -0.15] }).build();
  const head = pivot(body, 0, 0.18, 0.42);
  new Part(head, R).add(new THREE.SphereGeometry(0.18, 12, 10), color, 0, 0, 0, { s: [1, 0.9, 1.05] })
    .add(new THREE.ConeGeometry(0.085, 0.26, 7), 0xfff6ee, 0, -0.04, 0.2, { rx: Math.PI / 2 })
    .add(new THREE.SphereGeometry(0.03, 6, 4), 0x14121c, 0, -0.03, 0.34)
    .add(new THREE.ConeGeometry(0.07, 0.2, 4), color, -0.1, 0.18, -0.02).add(new THREE.ConeGeometry(0.07, 0.2, 4), color, 0.1, 0.18, -0.02).build();
  for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0x14121c), sx * 0.085, 0.05, 0.13, head).castShadow = false;
  const legs = [];
  for (const [lx, lz] of [[-0.11, 0.26], [0.11, 0.26], [-0.11, -0.26], [0.11, -0.26]]) { const l = pivot(body, lx, -0.08, lz); new Part(l, R).add(capsule(0.045, 0.34), color, 0, -0.22, 0, { grad: [0x2a2228, -0.25, -0.15] }).build(); legs.push(l); }
  const tails = [];
  for (const sx of [-1, 1]) {
    const segs = []; let parent = pivot(body, sx * 0.07, 0.06, -0.36); parent.rotation.x = 0.6; parent.rotation.y = sx * 0.35;
    for (let i = 0; i < 4; i++) {
      const s = pivot(parent, 0, 0, i === 0 ? 0 : -0.2);
      new Part(s, R).add(capsule(0.085 - i * 0.008, 0.14), i === 3 ? 0xffffff : color, 0, 0, -0.1, { rx: Math.PI / 2 }).build();
      segs.push(s); parent = s;
    }
    const glow = mesh(new THREE.SphereGeometry(0.1, 8, 6), M(tip, { glow: 3 }), 0, 0, -0.24, parent); glow.castShadow = false;
    tails.push(segs);
  }
  return { g, body, head, legs, tails, rig: R };
}
function makePuff(color) {
  const g = new THREE.Group(); const R = { outlines: [] };
  const body = pivot(g, 0, 0.78, 0);
  const P = new Part(body, R);
  for (const [x, y, z, r] of [[0, 0, 0, 0.42], [0.22, 0.1, 0.2, 0.3], [-0.22, 0.1, 0.2, 0.3], [0.24, 0.05, -0.22, 0.3], [-0.24, 0.05, -0.22, 0.3], [0, 0.28, 0, 0.32], [0, 0.12, -0.36, 0.28], [0, 0.1, 0.34, 0.27]])
    P.add(new THREE.IcosahedronGeometry(r, 1), color, x, y, z, { grad: [0xffffff, 0.35, 0.3] });
  P.build();
  const head = pivot(body, 0, 0.04, 0.55);
  new Part(head, R).add(capsule(0.15, 0.16, 10), 0x3a3442, 0, 0, 0.06, { rx: Math.PI / 2 - 0.35 })
    .add(new THREE.TorusGeometry(0.09, 0.035, 6, 10, Math.PI * 1.3), 0xf0e0c0, -0.15, 0.1, -0.02, { ry: Math.PI / 2 })
    .add(new THREE.TorusGeometry(0.09, 0.035, 6, 10, Math.PI * 1.3), 0xf0e0c0, 0.15, 0.1, -0.02, { ry: -Math.PI / 2 }).build();
  for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.035, 6, 4), M(0xffffff, { glow: 1.6 }), sx * 0.08, 0.06, 0.19, head).castShadow = false;
  const legs = [];
  for (const [lx, lz] of [[-0.2, 0.22], [0.2, 0.22], [-0.2, -0.22], [0.2, -0.22]]) { const l = pivot(body, lx, -0.32, lz); new Part(l, R).add(capsule(0.065, 0.3), 0x3a3442, 0, -0.2, 0).build(); legs.push(l); }
  return { g, body, head, legs, rig: R };
}
function spawnBlissAnimal(kind, at) {
  const p = withBliss(() => blissFindLand(at.x, at.z, 0.8));
  const color = pick(PASTEL);
  const m = kind === 'hare' ? makeHare(color) : kind === 'fox' ? makeFox(pick([0xff9a5a, 0x8ad0ff, 0xc08aff, 0xffe08a]), pick(PASTEL)) : makePuff(pick([0xffd0e4, 0xe0d0ff, 0xffe0c8, 0xfff2b0, 0xd0f4e4]));
  m.g.position.copy(p); m.g.scale.setScalar(kind === 'puff' ? rr(0.9, 1.15) : rr(0.9, 1.1)); BLISS.scene.add(m.g);
  const a = { kind, ...m, pos: m.g.position, home: p.clone(), yaw: rr(0, TAU), speed: 0, target: null, wait: rr(0, 4), phase: rr(0, 10), hop: 0, flee: 0, friend: 0, fidx: 0, spin: 0, jy: 0, vy: 0, dig: rr(25, 45), bleat: rr(5, 20) };
  BLISS.animals.push(a);
  BLISS.interact.push({ pos: a.pos, r: kind === 'puff' ? 2.8 : 2.3, icon: () => save.inv.treat > 0 && a.friend !== Infinity ? 'treat' : 'hand', ok: () => !player.mount && a.g.visible, act: () => petAnimal(a, false) });
  return a;
}
function befriend(a, time) {
  const n = BLISS.animals.filter(o => o.friend > 0 && o !== a).length;
  if (n >= 8 && a.friend <= 0) return false;
  a.friend = Math.max(a.friend, time); a.flee = 0; return true;
}
function petAnimal(a, viaItem) {
  a.spin = 0.8; a.vy = 4.5;
  UI.emote(a.pos.clone().add(new V3(0, a.kind === 'puff' ? 1.8 : 1.2, 0)), 'heartE'); AUDIO.chirp(a.kind);
  sparks.burst(a.pos.clone().add(new V3(0, 0.8, 0)), 18, new THREE.Color(3, 1.4, 2), 3, 0.3, 0.8, -1);
  if (viaItem || (save.inv.treat > 0 && a.friend !== Infinity)) {
    if (!viaItem) { save.inv.treat--; UI.toast('treat', '-1'); }
    befriend(a, Infinity);
    if (Math.random() < 0.6) { save.inv.ghostlily++; UI.toast('ghostlily', '+1'); contractEvent('gather', { item: 'ghostlily' }); } else { save.gold += 12; UI.toast('coin', '+12'); }
  } else if (a.friend <= 0) befriend(a, 50);
  if (!save.bliss.pets.includes(a.kind)) { save.bliss.pets.push(a.kind); save.renown += 1; UI.seal(a.kind); setTimeout(() => UI.toast('renown', '+1'), 400); }
  writeSave();
}
function blissFeedNearest() {
  let best = null, bd = 6;
  for (const a of BLISS.animals) { if (a.friend === Infinity || !a.g.visible) continue; const d = a.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = a; } }
  if (!best) return false;
  petAnimal(best, true); return true;
}
function makeWisp(hue) {
  const g = new THREE.Group(); const c = new THREE.Color().setHSL(hue, 0.9, 0.6);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(4) })); g.add(core);
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.4), transparent: true, opacity: 0.3, depthWrite: false })); g.add(halo);
  return { g, c, halo };
}
function makeMoth(hue) {
  const g = new THREE.Group(); const c = new THREE.Color().setHSL(hue, 0.8, 0.7);
  const wm = new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.8), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  const wings = [];
  for (const sx of [-1, 1]) { const w = new THREE.Group(); const m = new THREE.Mesh(new THREE.CircleGeometry(0.32, 10), wm); m.scale.set(1.2, 0.8, 1); m.position.x = sx * 0.3; m.rotation.x = -Math.PI / 2; w.add(m); g.add(w); wings.push({ w, sx }); }
  const bodyM = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.25, 3, 6), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(2.5) })); bodyM.rotation.x = Math.PI / 2; g.add(bodyM);
  return { g, wings };
}
function populateBliss() {
  withBliss(() => {
    for (const [x, z] of [[-40, 170], [60, 180], [-170, 90], [140, 60], [-90, -70], [80, -130], [-200, -150], [200, 150]]) for (let i = 0; i < 4; i++) spawnBlissAnimal('hare', new V3(x + rr(-10, 10), 0, z + rr(-10, 10)));
    for (const [x, z] of [[190, -110], [-150, -40], [40, 30], [-240, 120], [220, -200], [-30, -170]]) for (let i = 0; i < 2; i++) spawnBlissAnimal('fox', new V3(x + rr(-6, 6), 0, z + rr(-6, 6)));
    for (const [x, z] of [[-110, 200], [120, 110], [-200, -90], [60, -260]]) for (let i = 0; i < 4; i++) spawnBlissAnimal('puff', new V3(x + rr(-8, 8), 0, z + rr(-8, 8)));
    for (let i = 0; i < 16; i++) {
      const w = makeWisp(i / 16); const p = blissFindLand(rr(-240, 240), rr(-240, 240), 0.7);
      w.g.position.set(p.x, p.y + 1.6, p.z); BLISS.scene.add(w.g);
      BLISS.wisps.push({ ...w, pos: w.g.position, home: p.clone(), alive: true, respawn: 0, phase: rr(0, 10), vel: new V3(), i });
    }
    for (let i = 0; i < 14; i++) {
      const j = makeJelly(); const p = new V3(rr(-260, 260), 0, rr(-260, 260)); p.y = blissHeightAt(p.x, p.z) + rr(6, 18);
      j.g.position.copy(p); j.g.scale.setScalar(rr(0.8, 1.8)); BLISS.scene.add(j.g);
      BLISS.jellies.push({ ...j, pos: j.g.position, home: p.clone(), phase: rr(0, 10), drift: new V3(rr(-1, 1), 0, rr(-1, 1)).normalize() });
    }
    for (let i = 0; i < 26; i++) {
      const m = makeMoth(Math.random()); const near = i < 12 ? new V3(BGROVE.x + rr(-60, 60), 0, BGROVE.y + rr(-60, 60)) : new V3(rr(-250, 250), 0, rr(-250, 250));
      near.y = blissHeightAt(near.x, near.z) + rr(2, 6); m.g.position.copy(near); BLISS.scene.add(m.g);
      BLISS.moths.push({ ...m, pos: m.g.position, home: near.clone(), phase: rr(0, 10), sp: rr(0.4, 0.9), r: rr(3, 9) });
    }
    const w = makeWhale();
    w.g.traverse(o => { if (!o.isMesh) return; if (o.material === natureMat) whiten(o.geometry, col(0xdcdfe8)); else o.material = M(0xd4d8e4, { side: THREE.DoubleSide }); });
    w.g.scale.setScalar(1.2); BLISS.scene.add(w.g);
    BLISS.whales.push({ ...w, pos: w.g.position, phase: rr(0, 10), sang: 5 });
    for (const id of save.bliss.hearts) { const h = BLISS.hearts[id]; if (h) awakenHeart(h, true); }
    blissUpload(); refreshBlissEnv();
  });
}

// ---------- per-frame life of the Blissless ----------
let _blissPaintT = 0;
function updateBliss(dt, t) {
  BLISS.cool -= dt;
  checkPortalCross(BLISS.returnPortal, 'over');
  const P = player;
  // blooms spreading out from freshly woken hearts
  if (BLISS.blooms.length) {
    _blissPaintT -= dt; let dirty = false;
    for (let i = BLISS.blooms.length - 1; i >= 0; i--) { const b = BLISS.blooms[i]; b.t += dt; if (_blissPaintT <= 0 || b.t > 2.8) dirty = blissBloomStep(b.x, b.z, b.R * sstep(0, 1, b.t / 2.8)) || dirty; if (b.t > 2.8) BLISS.blooms.splice(i, 1); }
    if (_blissPaintT <= 0) _blissPaintT = 0.08;
    if (dirty) blissUpload();
  }
  // companions in order behind you
  const friends = BLISS.animals.filter(a => a.friend > 0);
  friends.forEach((a, i) => a.fidx = i);
  for (const a of BLISS.animals) updateBlissAnimal(a, dt, t, P, friends.length);
  // wisps: catch them by sprinting, gliding, jumping
  for (const w of BLISS.wisps) {
    if (!w.alive) { w.respawn -= dt; if (w.respawn <= 0) { const p = blissFindLand(rr(-240, 240), rr(-240, 240), 0.7); w.home.copy(p); w.pos.set(p.x, p.y + 1.6, p.z); w.alive = true; w.g.visible = true; } continue; }
    const dx = w.pos.x - P.pos.x, dz = w.pos.z - P.pos.z, d = Math.hypot(dx, dz);
    w.g.visible = d < 260; if (!w.g.visible) continue;
    w.phase += dt;
    const want = new V3();
    if (d < 9) want.set(dx / (d || 1), 0, dz / (d || 1)).multiplyScalar(7.6).add(new V3(Math.sin(w.phase * 3) * 3, 0, Math.cos(w.phase * 2.3) * 3));
    else want.set(Math.sin(w.phase * 0.4 + w.i) * 2, 0, Math.cos(w.phase * 0.33 + w.i * 2) * 2).add(new V3(w.home.x - w.pos.x, 0, w.home.z - w.pos.z).multiplyScalar(0.05));
    w.vel.lerp(want, Math.min(1, dt * 2.5));
    w.pos.x = clamp(w.pos.x + w.vel.x * dt, -BHALF + 70, BHALF - 70); w.pos.z = clamp(w.pos.z + w.vel.z * dt, -BHALF + 70, BHALF - 70);
    const gy = blissHeightAt(w.pos.x, w.pos.z) + 1.5 + Math.sin(w.phase * 2) * 0.5 + (d < 9 ? 1.4 : 0);
    w.pos.y += (gy - w.pos.y) * Math.min(1, dt * 3);
    w.halo.scale.setScalar(1 + Math.sin(w.phase * 5) * 0.15);
    if (Math.random() < dt * 20) sparks.spawn(w.pos.x, w.pos.y, w.pos.z, rr(-0.3, 0.3), rr(-0.2, 0.4), rr(-0.3, 0.3), w.c.clone().multiplyScalar(3), 0.28, 0.9);
    if (w.pos.distanceTo(P.pos.clone().add(new V3(0, 1, 0))) < 1.7 && !P.dead) {
      w.alive = false; w.g.visible = false; w.respawn = 25;
      save.bliss.wisps++; save.gold += 6; UI.toast('wisp', '+1'); UI.toast('coin', '+6'); AUDIO.wisp(save.bliss.wisps);
      sparks.burst(w.pos.clone(), 50, w.c.clone().multiplyScalar(4), 6, 0.45, 1.2, -1, 2);
      if (save.bliss.wisps === 1) UI.seal('wisp');
      if (save.bliss.wisps % 10 === 0) { save.renown += 1; setTimeout(() => UI.toast('renown', '+1'), 300); }
      writeSave();
    }
  }
  // drifting jellies, fluttering moths, the pale whale
  for (const c of BLISS.jellies) {
    if (c.pos.distanceToSquared(P.pos) > 280 * 280) { c.g.visible = false; continue; } c.g.visible = true;
    c.phase += dt; const pulse = Math.sin(c.phase * 2.2);
    c.bell.scale.set(1 + pulse * 0.08, 1 - pulse * 0.12, 1 + pulse * 0.08);
    c.pos.x += c.drift.x * dt * 0.4; c.pos.z += c.drift.z * dt * 0.4;
    if (c.pos.distanceTo(c.home) > 14) c.drift.set(c.home.x - c.pos.x, 0, c.home.z - c.pos.z).normalize();
    c.pos.y = c.home.y + Math.sin(c.phase * 0.5) * 1.2 + Math.max(0, pulse) * 0.2;
    c.tent.forEach((tt, i) => { tt.rotation.x = Math.sin(c.phase * 1.7 + i) * 0.25; tt.rotation.z = Math.cos(c.phase * 1.3 + i) * 0.25; });
  }
  for (const m of BLISS.moths) {
    const d2 = m.pos.distanceToSquared(P.pos); if (d2 > 160 * 160) { m.g.visible = false; continue; } m.g.visible = true;
    m.phase += dt * m.sp;
    const nx = m.home.x + Math.sin(m.phase) * m.r, nz = m.home.z + Math.sin(m.phase * 1.3 + 1) * m.r, ny = m.home.y + Math.sin(m.phase * 2.1) * 1.2;
    m.g.rotation.y = Math.atan2(nx - m.pos.x, nz - m.pos.z) || m.g.rotation.y;
    m.pos.set(nx, ny, nz);
    for (const { w, sx } of m.wings) w.rotation.z = sx * Math.sin(t * 14 + m.phase * 3) * 0.9;
    if (d2 < 40 * 40 && Math.random() < dt * 3) sparks.spawn(m.pos.x, m.pos.y, m.pos.z, 0, -0.3, 0, m.wings[0].w.children[0].material.color.clone(), 0.2, 1.2, 0.2);
  }
  for (const c of BLISS.whales) {
    c.phase += dt; const a = c.phase * 0.012;
    const nx = Math.cos(a) * 230, nz = Math.sin(a) * 200, ny = 150 + Math.sin(c.phase * 0.2) * 14;
    const dir = new V3(nx - c.pos.x, ny - c.pos.y, nz - c.pos.z); c.pos.set(nx, ny, nz);
    if (dir.lengthSq() > 1e-6) { c.g.rotation.y = Math.atan2(dir.x, dir.z); c.g.rotation.x = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.6; c.g.rotation.z = -0.12; }
    c.tail.rotation.x = Math.sin(c.phase * 0.9) * 0.22; c.fins.forEach((f, i) => f.rotation.z = Math.sin(c.phase * 0.9 + 1) * 0.25 * (i ? 1 : -1));
    const d = c.pos.distanceTo(P.pos); c.sang -= dt; if (d < 330 && c.sang < 0) { c.sang = rr(20, 40); AUDIO.whale(clamp(1 - d / 330) * 0.8); }
  }
}
function updateBlissAnimal(a, dt, t, P, nFriends) {
  const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z, d = Math.hypot(dx, dz);
  a.g.visible = d < 230 || a.friend > 0; if (!a.g.visible) return;
  setOutlines(a.rig, d < Q.outlines);
  const run = a.kind === 'hare' ? 8.5 : a.kind === 'fox' ? 9.5 : 5;
  let sp = 0, tx = null, tz = null;
  if (a.friend > 0) {
    a.friend -= dt;
    const ang = P.yaw + Math.PI + (a.fidx - (nFriends - 1) / 2) * 0.45, dist = 2.6 + (a.fidx % 3) * 1.2;
    tx = P.pos.x + Math.sin(ang) * dist; tz = P.pos.z + Math.cos(ang) * dist;
    const dd = Math.hypot(tx - a.pos.x, tz - a.pos.z);
    if (dd > 45) { a.pos.set(tx, blissHeightAt(tx, tz), tz); a.home.copy(a.pos); }
    sp = dd > 1 ? Math.min(run * 1.3, dd * 1.8) : 0; if (dd <= 1) tx = null;
    if (a.friend <= 0) { a.home.copy(a.pos); UI.emote(a.pos.clone().add(new V3(0, 1.2, 0)), 'note'); }
    // fox companions sniff out ghost-lilies; puffs make you feel better
    if (a.kind === 'fox') { a.dig -= dt; if (a.dig <= 0) { a.dig = rr(35, 55); save.inv.ghostlily++; UI.toast('ghostlily', '+1'); UI.emote(a.pos.clone().add(new V3(0, 1.2, 0)), 'ghostlily'); AUDIO.chirp('fox'); sparks.burst(a.pos.clone(), 24, new THREE.Color(2.4, 2.4, 2.8), 3, 0.3, 0.8, -1, 2); contractEvent('gather', { item: 'ghostlily' }); writeSave(); } }
    if (a.kind === 'puff' && d < 7 && clock.elapsed - P.lastHurt > 2) P.hp = Math.min(P.maxHp, P.hp + dt * 3);
    if (a.kind === 'hare' && P.vel.y > 8 && a.jy <= 0.01 && a.vy <= 0) a.vy = 5.5; // they jump when you jump
  } else if (a.flee > 0) { a.flee -= dt; tx = a.pos.x + dx; tz = a.pos.z + dz; sp = run; }
  else {
    if (d < 7 && P.speed > 7 && a.kind !== 'puff') a.flee = 2.2;
    else if (a.kind === 'fox' && d < 14 && d > 2.6 && P.speed < 1) { tx = P.pos.x; tz = P.pos.z; sp = 1.6; } // curious
    else if (a.target) { tx = a.target.x; tz = a.target.z; if (Math.hypot(tx - a.pos.x, tz - a.pos.z) < 1) { a.target = null; a.wait = rr(2, 7); tx = null; } else sp = a.kind === 'puff' ? 1.1 : 2.2; }
    else if ((a.wait -= dt) < 0) a.target = new V3(a.home.x + rr(-16, 16), 0, a.home.z + rr(-16, 16));
  }
  if (tx !== null) a.yaw += angDiff(a.yaw, Math.atan2(tx - a.pos.x, tz - a.pos.z)) * Math.min(1, dt * 6);
  a.speed += (sp - a.speed) * Math.min(1, dt * 4);
  a.pos.x += Math.sin(a.yaw) * a.speed * dt; a.pos.z += Math.cos(a.yaw) * a.speed * dt;
  const LIM = BHALF - 50; a.pos.x = clamp(a.pos.x, -LIM, LIM); a.pos.z = clamp(a.pos.z, -LIM, LIM);
  resolveCollisions(a.pos, 0.4, a.pos.y);
  a.vy -= 20 * dt; a.jy = Math.max(0, a.jy + a.vy * dt); if (a.jy <= 0) a.vy = Math.max(a.vy, 0);
  a.pos.y = groundAt(a.pos.x, a.pos.z, a.pos.y + 0.5) + a.jy;
  if (a.spin > 0) { a.spin -= dt; a.g.rotation.y = a.yaw + (1 - a.spin / 0.8) * TAU; } else a.g.rotation.y = a.yaw;
  const mv = clamp(a.speed / 3);
  if (a.kind === 'hare') {
    a.hop += dt * (a.speed > 4 ? 10 : 7) * (a.speed > 0.3 ? 1 : 0);
    a.body.position.y = 0.32 + Math.abs(Math.sin(a.hop)) * 0.35 * mv;
    a.body.rotation.x = -Math.cos(a.hop) * 0.25 * mv;
    a.ears.forEach((e, i) => { e.rotation.x = -0.25 - mv * 0.5 + Math.sin(t * 3 + i + a.phase) * 0.08; });
    a.head.rotation.x = a.speed < 0.3 ? Math.max(0, Math.sin(t * 2 + a.phase)) * 0.4 + Math.sin(t * 18) * 0.02 : 0;
  } else {
    a.phase += dt * (a.speed > 4 ? 11 : 6) * (a.speed > 0.3 ? 1 : 0);
    a.legs.forEach((l, i) => l.rotation.x = Math.sin(a.phase + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * 0.6 * mv);
    if (a.kind === 'fox') {
      a.body.position.y = 0.55 + (a.speed > 4 ? Math.abs(Math.sin(a.phase)) * 0.1 : 0);
      a.tails.forEach((segs, s) => segs.forEach((seg, i) => { seg.rotation.y = Math.sin(t * 3 + i * 0.7 + s * 1.7) * (0.25 + mv * 0.1); seg.rotation.x = i === 0 ? 0.6 - mv * 0.5 : -0.12; }));
      a.head.rotation.z = a.speed < 0.3 ? Math.sin(t * 1.3 + a.phase) * 0.25 : 0;
    } else {
      a.body.position.y = 0.78 + Math.abs(Math.sin(a.phase)) * 0.06 * mv + Math.sin(t * 2 + a.phase) * 0.015;
      a.head.rotation.x = a.speed < 0.3 && Math.sin(t * 0.4 + a.phase) > 0.3 ? 0.7 : 0.1;
      a.bleat -= dt; if (a.bleat < 0) { a.bleat = rr(10, 30); if (d < 18) AUDIO.chirp('puff'); }
    }
  }
}
function blissCompassMarks() {
  const m = [{ p: BLISS.returnPortal.center, icon: 'portal', c: '#ffd27a' }, { p: BLISS.heartPos, icon: 'renown', c: BLISS.complete ? '#ff9ad0' : '#e8e8f0', dim: !BLISS.complete }];
  for (const h of BLISS.hearts) if (!h.awake && (BUFF.prism > 0 || h.pos.distanceTo(player.pos) < 190)) m.push({ p: h.pos, icon: 'heartseed', c: '#f4f4ff', dim: BUFF.prism <= 0 });
  if (BUFF.prism > 0) for (const w of BLISS.wisps) if (w.alive) m.push({ p: w.pos, icon: 'wisp', c: '#' + w.c.getHexString(), dim: true });
  for (const c of save.contracts) if (!c.done && c.item === 'ghostlily') { const p = herbTarget('ghostlily'); if (p) m.push({ p, icon: 'ghostlily', c: '#efe3c4' }); }
  return m;
}
