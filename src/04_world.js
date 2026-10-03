/* =========================================================================
   World layout & architecture: Hearthmere, the Guild, the Lumen Tree,
   ruins, waystones, floating isles, race camps, landmarks — all solid
   ========================================================================= */
const metalMat = atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 1 }), {
  vHead: 'attribute float aGlow; varying float vGlow;', vBegin: 'vGlow = aGlow;', fHead: 'varying float vGlow;',
  fEmissive: 'totalEmissiveRadiance += vColor.rgb * vGlow * uGlow;',
});
const DYN = [];
const INTERACT = [];
const UPDRAFTS = [];
const SITES = { waystones: [], camps: [], races: [], ruins: [], islands: [], chests: [], mounts: [] };

class Batch {
  constructor() { this.matte = []; this.metal = []; }
  add(geo, color, o = {}) { const g = prepGeo(geo, color, o.glow || 0, o.wind || 0); (o.metal ? this.metal : this.matte).push(g); return g; }
  build(shadow = true) {
    const out = [];
    if (this.matte.length) { const m = new THREE.Mesh(mergeGeos(this.matte), natureMat); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); out.push(m); }
    if (this.metal.length) { const m = new THREE.Mesh(mergeGeos(this.metal), metalMat); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); out.push(m); }
    return out;
  }
}
// local frame: pieces are placed relative to an origin with a Y rotation; {solid:true} makes them physical
class Frame {
  constructor(batch, x, y, z, rot = 0, s = 1) { this.b = batch; this.m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(_up, rot), new V3(s, s, s)); this.x = x; this.y = y; this.z = z; this.rot = rot; this.s = s; }
  put(geo, color, x, y, z, o = {}) {
    if (o.rx || o.ry || o.rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)));
    geo.translate(x, y, z); geo.applyMatrix4(this.m);
    const g = this.b.add(geo, color, o);
    if (o.paint) paintGeo(g, o.paint);
    return g;
  }
  putRaw(geo, color, o = {}) { geo.applyMatrix4(this.m); const g = this.b.add(geo, color, o); if (o.paint) paintGeo(g, o.paint); return g; }
  box(w, h, d, x, y, z, color, o = {}) {
    const g = this.put(new THREE.BoxGeometry(w, h, d), color, x, y, z, o);
    if (o.solid && !o.rx && !o.rz) { const c = this.world(x, y, z); addCollider({ x: c.x, z: c.z, hw: w / 2 * this.s, hd: d / 2 * this.s, rot: this.rot + (o.ry || 0), top: c.y + h / 2 * this.s, bottom: c.y - h / 2 * this.s, tall: h > 2.5 }); }
    return g;
  }
  cyl(rt, rb, h, seg, x, y, z, color, o = {}) {
    const g = this.put(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, o);
    if (o.solid && !o.rx && !o.rz) { const c = this.world(x, y, z); addCollider({ x: c.x, z: c.z, r: Math.max(rt, rb) * this.s, top: c.y + h / 2 * this.s, bottom: c.y - h / 2 * this.s, tall: h > 2.5 }); }
    return g;
  }
  cone(r, h, seg, x, y, z, color, o = {}) {
    const g = this.put(new THREE.ConeGeometry(r, h, seg), color, x, y, z, o);
    if (o.solid) { const c = this.world(x, y, z); addCollider({ x: c.x, z: c.z, r: r * 0.75 * this.s, bottom: c.y - h / 2 * this.s, top: c.y + h * 0.1 * this.s, tall: true }); }
    return g;
  }
  sphere(r, x, y, z, color, o = {}) { return this.put(new THREE.IcosahedronGeometry(r, o.detail ?? 1), color, x, y, z, o); }
  // a proper roof: two thick slabs with overhang and an underside, plus gable infill. Ridge runs along local X (or Z with ry=π/2)
  roof(w, d, h, x, y, z, color, o = {}) {
    const oh = o.overhang ?? 0.5, th = o.thick ?? 0.28, ry = o.ry || 0;
    const half = d / 2, len = Math.hypot(half, h), Ls = len + oh * 1.15;
    const theta = Math.atan2(h, half);
    const local = (geo) => { geo.rotateY(ry); geo.translate(x, y, z); return geo; };
    const paint = o.paint || (() => { const c = new THREE.Color(); return (px, py, pz) => c.copy(color).multiplyScalar(0.72 + 0.3 * (Math.floor((py + pz * 0.2) * 2.4) % 2)); })();
    for (const side of [1, -1]) {
      const g = new THREE.BoxGeometry(w + oh * 2, th, Ls);
      g.rotateX(side * theta);
      const sz = side * half / len, sy = -h / len, nz = side * h / len, ny = half / len;
      g.translate(0 + 0, h + sy * (Ls / 2 - 0.12) + ny * th / 2, sz * (Ls / 2 - 0.12) + nz * th / 2);
      this.putRaw(local(g), color, { paint });
    }
    const fill = prismGeo(w - 0.1, d - 0.1, h - 0.1); this.putRaw(local(fill), o.gable || C.plaster);
    const ridge = new THREE.CylinderGeometry(0.16, 0.16, w + oh * 2, 6); ridge.rotateZ(Math.PI / 2); ridge.translate(0, h + th * 0.9, 0); this.putRaw(local(ridge), o.ridgeC || col(0x2a2018));
    if (o.solid !== false) {
      const c = this.world(x, y, z);
      addCollider({ x: c.x, z: c.z, hw: (w / 2 + oh) * this.s, hd: (half + oh) * this.s, rot: this.rot + ry, base: c.y - oh * Math.tan(theta) * this.s, peak: c.y + (h + th) * this.s });
    }
  }
  world(lx, ly, lz) { return new V3(lx, ly, lz).applyMatrix4(this.m); }
  collideBox(hw, hd, lx = 0, lz = 0, top, bottom) { const p = this.world(lx, 0, lz); addCollider({ x: p.x, z: p.z, hw: hw * this.s, hd: hd * this.s, rot: this.rot, top, bottom, tall: true }); }
}
function prismGeo(w, d, h) {
  const x = w / 2, z = d / 2;
  const v = [-x, 0, z, x, 0, z, x, h, 0, -x, 0, z, x, h, 0, -x, h, 0, x, 0, -z, -x, 0, -z, -x, h, 0, x, 0, -z, -x, h, 0, x, h, 0,
    -x, 0, -z, -x, 0, z, -x, h, 0, x, 0, z, x, 0, -z, x, h, 0, -x, 0, -z, x, 0, -z, x, 0, z, -x, 0, -z, x, 0, z, -x, 0, z];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g;
}
const C = {
  stone: col(0x9a9080), stoneD: col(0x6a6258), plaster: col(0xeadfc6), wood: col(0x4a3222), woodL: col(0x7a5636),
  slate: col(0x2c3a66), slateR: col(0x8a3a2a), slateG: col(0x3a5a4a), gold: col(0xffc870), window: col(0xffb860), aether: col(0x8ae8ff),
  marble: col(0xe2dccd), cloth: col(0x8a1e2a), clothB: col(0x1e2c5a), moss: col(0x4a7a2a), sandstone: col(0xd8a870), basalt: col(0x2e2a2c),
};
const stonePaint = (base) => { const c = new THREE.Color(); return (x, y, z, nx, ny) => c.copy(base).multiplyScalar(0.8 + 0.35 * (noise(x * 0.9, y * 0.9 + z * 0.7) * 0.5 + 0.5)).lerp(C.moss, sstep(0.75, 0.95, ny) * sstep(-0.2, 0.4, noise(x * 0.5, z * 0.5)) * 0.7); };

// ---------- layout ----------
function planLayout() {
  const ws = [[-300, -60], [180, 320], [650, -150], [920, 200], [-650, -20], [-820, 330], [-200, -700], [260, -860], [-260, 880], [360, 830],
    [600, 650], [930, 860], [640, -640], [960, -980], [-640, -560], [-960, -820], [-700, 760]];
  ws.forEach(([x, z], i) => { const p = findLand(x, z, 2.5, 240, 0.86); SITES.waystones.push({ id: i, pos: p, active: false }); EXCL.push({ x: p.x, z: p.z, r: 12 }); });
  const campDefs = [
    [-260, 250, ['shade', 'shade', 'shade']], [330, -180, ['shade', 'shade', 'thorn']], [720, -40, ['thorn', 'thorn', 'shade']], [600, 330, ['thorn', 'shade', 'shade', 'thorn']],
    [-600, -150, ['moth', 'shade', 'moth']], [-900, 170, ['moth', 'moth', 'shade', 'moth']], [30, -860, ['sentinel', 'shade', 'shade']], [-430, -640, ['shade', 'shade', 'moth']],
    [200, 720, ['moth', 'shade', 'moth']], [760, 560, ['thorn', 'shade', 'thorn']], [980, 700, ['sentinel', 'thorn']], [760, -560, ['thorn', 'thorn', 'shade']],
    [1000, -720, ['sentinel', 'thorn', 'thorn']], [-860, -500, ['moth', 'shade', 'shade']], [-600, -860, ['shade', 'moth', 'shade']], [-960, 860, ['moth', 'moth']],
  ];
  campDefs.forEach(([x, z, kinds], i) => { const p = findLand(x, z, 2, 220, 0.85); SITES.camps.push({ id: i, pos: p, kinds }); EXCL.push({ x: p.x, z: p.z, r: 20 }); });
  [['cervari', 520, 170], ['mossborn', -120, -560], ['tidefolk', -620, 820]].forEach(([race, x, z], i) => { const p = findLand(x, z, 2.5, 140, 0.88); SITES.races.push({ id: i, race, pos: p }); EXCL.push({ x: p.x, z: p.z, r: 24 }); });
  [[-440, -330], [780, -380], [-760, 560], [300, 550], [450, -650], [-880, -60], [1000, 420], [-1000, -600], [100, -1020], [700, 900]]
    .forEach(([x, z], i) => { const p = findLand(x, z, 2, 220, 0.8); SITES.ruins.push({ id: i, pos: p, biome: regionAt(p.x, p.z) }); EXCL.push({ x: p.x, z: p.z, r: 26 }); });
  [[-190, -300, 95], [380, -90, 85], [640, 480, 105], [-480, 250, 80], [130, -580, 120], [-640, -500, 100], [500, -720, 125], [-900, -760, 110], [900, 650, 100], [-300, 650, 90]]
    .forEach(([x, z, off], i) => { let g = 0; for (let a = 0; a < 8; a++) g = Math.max(g, getHeight(x + Math.cos(a) * 22, z + Math.sin(a) * 22)); SITES.islands.push({ id: i, x, z, y: Math.max(g, 0) + off, r: 15 + (i % 3) * 4 }); });
  // wild mounts and their haunts
  [[-150, 180], [-120, 210], [-720, -640]].forEach(([x, z]) => SITES.mounts.push({ type: 'stag', pos: findLand(x, z, 2, 120, 0.85) }));
  [[60, -200], [-560, -440], [520, -600]].forEach(([x, z]) => SITES.mounts.push({ type: 'ray', pos: findLand(x, z, 2, 200, 0.8) }));
  [[-760, 880], [-640, 960], [120, 1000]].forEach(([x, z]) => SITES.mounts.push({ type: 'wyrm', pos: findWater(x, z, 3) }));
  EXCL.push({ x: -240, z: -350, r: 22 }, { x: 150, z: 980, r: 12 });
}

// ---------- village & guild ----------
const guild = {};
function house(B, x, z, rot, s, v) {
  const y = Math.min(getHeight(x - 4, z - 4), getHeight(x + 4, z + 4), getHeight(x, z));
  const F = new Frame(B, x, y, z, rot, s);
  const roofC = [C.slate, C.slateR, C.slateG][v % 3];
  F.box(8.4, 3.2, 6.4, 0, -0.6, 0, C.stone, { paint: stonePaint(C.stone), solid: true });
  F.box(7.8, 4.2, 5.8, 0, 3.1, 0, C.plaster, { solid: true });
  for (const sx of [-3.85, 0, 3.85]) for (const sz of [-2.85, 2.85]) F.box(0.3, 4.2, 0.3, sx, 3.1, sz, C.wood);
  for (const sz of [-2.95, 2.95]) { F.box(8, 0.3, 0.25, 0, 2.6, sz, C.wood); F.box(8, 0.35, 0.25, 0, 5.1, sz, C.wood); F.box(0.25, 3.4, 0.2, -1.9, 3.3, sz, C.wood, { rz: 0.5 }); }
  for (const sx of [-3.95, 3.95]) F.box(0.25, 0.3, 6, sx, 2.6, 0, C.wood);
  F.roof(7.8, 5.8, 3.6, 0, 5.2, 0, roofC, { overhang: 0.7 });
  F.box(1, 3.4, 1, 2.4, 7.6, -1.2, C.stoneD);
  F.box(1.4, 2.4, 0.15, -1, 1.9, 2.95, C.wood);
  F.box(1.2, 1.1, 0.12, 1.6, 2.2, 2.96, C.window, { glow: 1.1 }); F.box(1.4, 0.15, 0.3, 1.6, 1.6, 3.0, C.wood);
  F.box(1.1, 1, 0.12, -1.6, 4.0, -2.96, C.window, { glow: 1.1 }); F.box(1.1, 1, 0.12, 1.6, 4.0, -2.96, C.window, { glow: 1.1 });
  F.box(0.12, 1, 1.1, 3.96, 4.0, 0, C.window, { glow: 1.1 }); F.box(0.12, 1, 1.1, -3.96, 4.0, 0, C.window, { glow: 1.1 });
  F.box(1.1, 1, 0.12, -1.6, 4.0, 2.96, C.window, { glow: 1.1 });
  F.sphere(0.22, -2.4, 2.9, 3.2, C.window, { glow: 3, detail: 0 }); F.box(0.06, 0.6, 0.06, -2.4, 3.3, 3.1, C.wood);
  F.box(1.4, 0.3, 0.4, 1.6, 1.55, 3.15, C.woodL);
  for (let i = 0; i < 4; i++) F.sphere(0.18, 1.1 + i * 0.32, 1.8, 3.2, [col(0xff6080), col(0xffd040), col(0xffffff), col(0x8a60ff)][i], { detail: 0 });
  F.box(2.4, 0.4, 1.2, -1, 0.95, 3.6, C.stone, { solid: true }); // doorstep
}
function lampPost(B, x, z) {
  const y = getHeight(x, z); const F = new Frame(B, x, y, z);
  F.cyl(0.12, 0.16, 4, 6, 0, 2, 0, C.wood, { solid: true }); F.box(0.9, 0.12, 0.12, 0.35, 3.9, 0, C.wood);
  F.box(0.5, 0.6, 0.5, 0.7, 3.4, 0, C.wood); F.sphere(0.24, 0.7, 3.4, 0, C.window, { glow: 3.5, detail: 0 });
}
function buildVillage() {
  const B = new Batch();
  const vy = getHeight(VILLAGE.x, VILLAGE.y);
  // ---- the Guild Hall ----
  const gx = 0, gz = 30, gy = getHeight(gx, gz);
  const G = new Frame(B, gx, gy, gz, 0, 1);
  G.box(26, 4, 20, 0, -1, 0, C.stone, { paint: stonePaint(C.stone), solid: true });
  for (let i = 0; i < 3; i++) G.box(10 - i, 0.5 + i * 0.0, 2 + 0.01 * i, 0, 0.75 - i * 0.5, 10.6 + i * 1.6, C.stone, { paint: stonePaint(C.stone), solid: true });
  G.box(23, 10, 16, 0, 6, 0, C.plaster, { solid: true });
  for (let i = -5; i <= 5; i++) { G.box(0.45, 10, 0.4, i * 2.25, 6, 8.05, C.wood); G.box(0.45, 10, 0.4, i * 2.25, 6, -8.05, C.wood); }
  for (const yy of [1.3, 6, 10.8]) { G.box(23.4, 0.5, 0.45, 0, yy, 8.1, C.wood); G.box(23.4, 0.5, 0.45, 0, yy, -8.1, C.wood); G.box(0.45, 0.5, 16.4, 11.6, yy, 0, C.wood); G.box(0.45, 0.5, 16.4, -11.6, yy, 0, C.wood); }
  for (let i = -4; i <= 4; i++) if (i !== 0) { G.box(1.3, 2.4, 0.15, i * 2.25, 8.4, 8.12, C.window, { glow: 1.2 }); G.box(1.3, 2.0, 0.15, i * 2.25, 3.4, 8.12, C.window, { glow: 1.0 }); }
  G.roof(23, 16, 8.5, 0, 11, 0, C.slate, { overhang: 1.2, thick: 0.4 });
  G.cyl(0.3, 0.3, 26, 8, 0, 19.9, 0, C.gold, { metal: true, rz: Math.PI / 2 });
  // entrance gable
  G.roof(7, 6.5, 4.5, 0, 11, 8.2, C.slate, { ry: Math.PI / 2, overhang: 0.6, solid: false });
  G.box(7, 5, 0.4, 0, 8.5, 9.1, C.plaster);
  G.cyl(2.2, 2.2, 0.3, 24, 0, 13, 9.4, C.gold, { metal: true, rx: Math.PI / 2 });
  G.cone(1.6, 0.4, 4, 0, 13, 9.65, col(0x1a2448), { rx: Math.PI / 2 });
  G.box(4.4, 6, 0.3, 0, 3, 8.15, col(0xb86a2a), { glow: 1.0 });
  G.put(new THREE.CircleGeometry(2.2, 16, 0, Math.PI), col(0xb86a2a), 0, 6, 8.32, { glow: 1.0 });
  for (const sx of [-2.7, 2.7]) G.box(0.8, 7, 0.8, sx, 3.5, 8.4, C.stone, { solid: true });
  // tower
  const tx = -12, tz = -6;
  G.cyl(4.6, 5.2, 30, 14, tx, 13, tz, C.stone, { paint: stonePaint(C.stone), solid: true });
  G.cyl(5.6, 5.6, 1, 14, tx, 28.5, tz, C.wood, { solid: true });
  G.cone(6.4, 11, 14, tx, 34.5, tz, C.slate);
  G.cone(0.4, 6, 6, tx, 42.5, tz, C.gold, { metal: true });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; G.box(1, 2.2, 0.3, tx + Math.cos(a) * 4.75, 22, tz + Math.sin(a) * 4.75, C.window, { glow: 1.4, ry: -a + Math.PI / 2 }); }
  // quest board
  const bx = 9.5, bz = 13;
  G.box(0.35, 4.4, 0.35, bx - 2.3, 2.2, bz, C.wood, { solid: true }); G.box(0.35, 4.4, 0.35, bx + 2.3, 2.2, bz, C.wood, { solid: true });
  G.box(4.6, 2.6, 0.25, bx, 2.7, bz, C.woodL, { solid: true });
  G.roof(4.8, 1.2, 0.6, bx, 4.3, bz, C.slate, { overhang: 0.25, thick: 0.12, solid: false });
  [[-1.5, 3.3, 0], [-0.4, 2.6, 0.1], [0.8, 3.2, -0.08], [1.7, 2.3, 0.05], [-1.2, 1.9, -0.1], [0.4, 1.8, 0.12]].forEach(([px, py, rz]) => G.box(0.85, 1.0, 0.05, bx + px, py + 0.2, bz + 0.15, C.plaster, { rz, glow: 0.15 }));
  G.sphere(0.25, bx + 2.7, 3.6, bz + 0.2, C.window, { glow: 3.2, detail: 0 });
  guild.board = G.world(bx, 0, bz + 1.6);
  // bell
  const lx = -9.5, lz = 13;
  G.box(0.4, 5.5, 0.4, lx - 1.6, 2.75, lz, C.wood, { solid: true }); G.box(0.4, 5.5, 0.4, lx + 1.6, 2.75, lz, C.wood, { solid: true }); G.box(4, 0.45, 0.5, lx, 5.4, lz, C.wood, { solid: true });
  guild.bellPos = G.world(lx, 5.2, lz); guild.bellSpot = G.world(lx, 0, lz + 1.8);
  guild.door = G.world(0, 0, 11);
  // ---- forge ----
  const F = new Frame(B, 27, getHeight(27, 60), 60, -0.6, 1);
  F.box(5, 1, 4, 0, 0.2, 0, C.stoneD, { solid: true }); F.box(3, 2.4, 2.4, -0.6, 1.6, -0.6, C.stone, { paint: stonePaint(C.stone), solid: true });
  F.box(2.2, 0.6, 1.6, -0.6, 2.9, 0.1, col(0xff6a1a), { glow: 2.5 });
  F.box(1.2, 5, 1.2, -1.4, 5, -1.2, C.stoneD);
  F.box(1.2, 0.5, 0.6, 1.4, 1.35, 0.9, col(0x3a3a40), { metal: true, solid: true }); F.box(0.5, 1, 0.5, 1.4, 0.7, 0.9, col(0x2a2a30), { metal: true });
  for (const [sx, sz] of [[-2.4, -1.9], [2.4, -1.9], [-2.4, 1.9], [2.4, 1.9]]) F.box(0.25, 4, 0.25, sx, 2.2, sz, C.wood, { solid: true });
  F.roof(5.2, 4.2, 1.3, 0, 4.2, 0, C.slateR, { overhang: 0.35, thick: 0.2 });
  guild.forge = F.world(1.5, 0, 3);
  // ---- houses ----
  const ring = [[-0.2, 54], [0.35, 60], [0.75, 52], [1.1, 64], [1.95, 56], [2.35, 62], [2.75, 52], [-2.6, 58], [-2.25, 66], [-1.9, 54], [1.45, 88], [2.15, 92], [0.4, 92], [2.6, 86]];
  ring.forEach(([a, r], i) => {
    const x = VILLAGE.x + Math.cos(a) * r, z = VILLAGE.y + Math.sin(a) * r;
    if (Math.hypot(x - gx, z - gz) < 22 || pathDist(x, z) < 7 || Math.hypot(x - 27, z - 60) < 10) return;
    house(B, x, z, -a + Math.PI / 2 + Math.PI, rr(0.95, 1.2), i);
  });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.2; lampPost(B, VILLAGE.x + Math.cos(a) * 31, VILLAGE.y + Math.sin(a) * 31); }
  // ---- fountain ----
  const W = new Frame(B, VILLAGE.x, vy, VILLAGE.y);
  W.cyl(6, 6.4, 1.2, 24, 0, 0.3, 0, C.marble, { paint: stonePaint(C.marble), solid: true });
  W.cyl(5.3, 5.3, 0.3, 24, 0, 0.8, 0, col(0x2a8aa8), { glow: 0.35 });
  W.cyl(0.8, 1.2, 3.5, 10, 0, 2.2, 0, C.marble, { solid: true });
  W.cyl(2.2, 1.4, 0.6, 16, 0, 3.8, 0, C.marble, { solid: true });
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 5, 6) }));
  orb.position.set(VILLAGE.x, vy + 6, VILLAGE.y); scene.add(orb);
  DYN.push((dt, t) => { orb.position.y = vy + 6 + Math.sin(t * 1.2) * 0.35; orb.rotation.y += dt; if (Math.random() < 0.5) sparks.spawn(orb.position.x + rr(-0.5, 0.5), orb.position.y, orb.position.z + rr(-0.5, 0.5), rr(-1, 1), rr(0.5, 2.5), rr(-1, 1), col(0x8ae8ff).multiplyScalar(2), 0.25, 1.6, 1.5); });
  // ---- campfire ----
  const cfx = -22, cfz = 58, cfy = getHeight(cfx, cfz);
  const CF = new Frame(B, cfx, cfy, cfz);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; CF.box(0.6, 0.45, 0.6, Math.cos(a) * 1.4, 0.15, Math.sin(a) * 1.4, C.stoneD); }
  for (let i = 0; i < 4; i++) CF.cyl(0.14, 0.18, 1.8, 6, 0, 0.3, 0, C.wood, { rz: Math.PI / 2, ry: i * 0.8 });
  CF.sphere(0.6, 0, 0.25, 0, col(0xff5a10), { glow: 2.5, detail: 0 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; CF.box(2.4, 0.4, 0.6, Math.cos(a) * 3.6, 0.3, Math.sin(a) * 3.6, C.woodL, { ry: -a + Math.PI / 2, solid: true }); }
  guild.campfire = new V3(cfx, cfy, cfz);
  addFire(guild.campfire, true);
  // ---- market stalls (one belongs to the merchant) ----
  [[-20, 92, 0.4, C.cloth], [18, 96, -0.3, C.clothB], [-34, 74, 1.2, col(0x2a6a3a)]].forEach(([x, z, r, c], i) => {
    const S = new Frame(B, x, getHeight(x, z), z, r);
    for (const [sx, sz] of [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2], [1.8, 1.2]]) S.box(0.18, 3, 0.18, sx, 1.5, sz, C.wood, { solid: true });
    S.box(3.8, 1, 2.2, 0, 0.5, 0, C.woodL, { solid: true });
    S.roof(4, 2.6, 0.8, 0, 3, 0, c, { overhang: 0.3, thick: 0.12, gable: c });
    for (let k = 0; k < 6; k++) S.sphere(0.25, -1.4 + k * 0.55, 1.2, rr(-0.5, 0.5), [col(0xff4030), col(0xffc030), col(0x60c040)][k % 3], { detail: 0 });
    if (i === 0) guild.merchant = S.world(0, 0, -2.2);
  });
  // ---- windmill ----
  const wx = -52, wz = 128, wy = getHeight(wx, wz);
  const M = new Frame(B, wx, wy, wz, 0.4);
  M.cyl(3, 4.2, 12, 10, 0, 5.5, 0, C.plaster, { solid: true }); M.cone(4.4, 4.5, 10, 0, 13.6, 0, C.slateR);
  M.box(1.4, 2.4, 0.2, 0, 1.2, 4.0, C.wood);
  const blades = new THREE.Group(); const bladeB = new Batch(); const BF = new Frame(bladeB, 0, 0, 0);
  BF.cyl(0.5, 0.5, 1.2, 8, 0, 0, 0, C.wood, { rx: Math.PI / 2 });
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; BF.box(0.25, 9, 0.12, Math.cos(a) * 4.5, Math.sin(a) * 4.5, 0, C.wood, { rz: a - Math.PI / 2 }); BF.box(1.6, 7, 0.06, Math.cos(a) * 5 + Math.cos(a + Math.PI / 2) * 0.9, Math.sin(a) * 5 + Math.sin(a + Math.PI / 2) * 0.9, 0.05, C.plaster, { rz: a - Math.PI / 2 }); }
  bladeB.build().forEach(m => { scene.remove(m); blades.add(m); });
  blades.position.copy(M.world(0, 11, 4.4)); blades.rotation.y = 0.4; scene.add(blades);
  DYN.push((dt) => { blades.children.forEach(m => m.rotation.z += dt * 0.5); });
  // ---- fences along the south road ----
  for (let i = 0; i < 18; i++) {
    const t = i / 18; const x = lerp(18, 50, t) + 6, z = lerp(110, 230, t);
    const F2 = new Frame(B, x, getHeight(x, z), z, -0.25);
    F2.box(0.2, 1.4, 0.2, 0, 0.6, 0, C.wood); F2.box(0.1, 0.15, 6.8, 0, 1.0, 3.4, C.woodL); F2.box(0.1, 0.15, 6.8, 0, 0.55, 3.4, C.woodL);
    F2.collideBox(0.15, 3.4, 0, 3.4, F2.y + 1.15);
  }
  B.build();
  // ---- banners ----
  const bannerTex = new THREE.CanvasTexture(makeEmblemCanvas()); bannerTex.colorSpace = THREE.SRGBColorSpace;
  const bannerMat = atmos(new THREE.MeshStandardMaterial({ map: bannerTex, side: THREE.DoubleSide, roughness: 0.9 }), {
    vBegin: `float bw = (1.0 - uv.y); transformed.z += sin(uTime*2.4 + position.y*1.3 + position.x*0.8)*0.25*bw + sin(uTime*4.1+position.y*3.)*0.06*bw;`,
  });
  for (const sx of [-6.5, 6.5]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5.5, 4, 12), bannerMat); b.geometry.translate(0, -2.75, 0); b.position.copy(G.world(sx, 10.2, 8.5)); b.castShadow = true; scene.add(b); }
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 6, 8) }));
  beacon.position.copy(G.world(tx, 47.5, tz)); beacon.scale.y = 1.7; scene.add(beacon);
  DYN.push((dt, t) => { beacon.rotation.y += dt * 0.8; beacon.position.y = gy + 47.5 + Math.sin(t) * 0.5; });
  const bellGeo = new THREE.LatheGeometry([new V2(0.05, 0), new V2(0.5, -0.1), new V2(0.75, -0.6), new V2(0.9, -1.3), new V2(1.15, -1.6), new V2(1.1, -1.7)], 16);
  const bell = new THREE.Mesh(bellGeo, new THREE.MeshStandardMaterial({ color: 0xffc860, metalness: 1, roughness: 0.3 }));
  bell.position.copy(guild.bellPos); bell.castShadow = true; scene.add(bell);
  guild.bell = bell; guild.bellSwing = 0;
  DYN.push((dt, t) => { guild.bellSwing *= Math.exp(-dt * 0.9); bell.rotation.x = Math.sin(t * 6) * guild.bellSwing; });
  const doorLight = new THREE.PointLight(0xffa050, 30, 26, 2); doorLight.position.copy(G.world(0, 4, 12)); scene.add(doorLight);
}
function makeEmblemCanvas() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 320; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, '#1b2350'); g.addColorStop(1, '#0d1230');
  x.fillStyle = g; x.fillRect(0, 0, 128, 320);
  x.strokeStyle = '#d8b46a'; x.lineWidth = 4; x.strokeRect(8, 8, 112, 304);
  x.beginPath(); x.moveTo(8, 290); x.lineTo(64, 316); x.lineTo(120, 290); x.stroke();
  x.save(); x.translate(64, 130); x.fillStyle = '#e8c878';
  for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); x.beginPath(); x.moveTo(0, 0); x.lineTo(i % 2 ? 6 : 9, 0); x.lineTo(0, i % 2 ? -28 : -46); x.lineTo(i % 2 ? -6 : -9, 0); x.fill(); }
  x.beginPath(); x.arc(0, 0, 12, 0, TAU); x.fillStyle = '#1b2350'; x.fill(); x.lineWidth = 3; x.stroke();
  x.beginPath(); x.arc(0, 0, 5, 0, TAU); x.fillStyle = '#8ae8ff'; x.fill();
  x.restore();
  return c;
}

// ---------- fire ----------
const FIRES = [];
function addFire(p, light) {
  const f = { p: p.clone(), acc: 0 };
  if (light) { f.light = new THREE.PointLight(0xff7a30, 40, 22, 2); f.light.position.copy(p).add(new V3(0, 1.5, 0)); scene.add(f.light); }
  FIRES.push(f);
}
function updateFires(dt, t, playerPos) {
  for (const f of FIRES) {
    if (f.p.distanceToSquared(playerPos) > 160 * 160) continue;
    f.acc += dt * 40;
    while (f.acc > 1) { f.acc--; sparks.spawn(f.p.x + rr(-0.4, 0.4), f.p.y + 0.3, f.p.z + rr(-0.4, 0.4), rr(-0.3, 0.3), rr(1.5, 3), rr(-0.3, 0.3), new THREE.Color(rr(3, 5), rr(1, 1.8), 0.25), rr(0.5, 0.9), rr(0.4, 0.9), -1, 1.2); }
    if (Math.random() < dt * 8) sparks.spawn(f.p.x, f.p.y + 0.5, f.p.z, rr(-0.6, 0.6), rr(2, 4), rr(-0.6, 0.6), new THREE.Color(5, 2.5, 0.6), 0.08, rr(1.5, 3), -0.2, 0.3);
    if (f.light) f.light.intensity = 36 + Math.sin(t * 17) * 4 + Math.sin(t * 7.3) * 5;
  }
}

// ---------- the Lumen Tree ----------
function buildLumenTree() {
  const B = new Batch();
  const bx = TREE_POS.x, bz = TREE_POS.y, by = getHeight(bx, bz) - 2;
  const bark = col(0x5a4a3a), barkL = col(0x9a8a70);
  const bp = (g) => paintGeo(g, (x, y, z) => new THREE.Color().copy(bark).lerp(barkL, clamp((noise(x * 0.25, y * 0.08 + z * 0.25) * 0.5 + 0.5) * 0.8 + (y - by) / 400)));
  for (let k = 0; k < 5; k++) {
    let prev = null;
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, a = k / 5 * TAU + t * 2.4, rad = lerp(7.5, 2.0, t);
      const p = new V3(bx + Math.cos(a) * rad, by + t * 92, bz + Math.sin(a) * rad);
      if (prev) { const g = tube(prev, p, lerp(5.2, 1.8, (i - 1) / 10), lerp(5.2, 1.8, t), 9); bp(g); B.matte.push(g); }
      prev = p;
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * TAU + 0.3; let prev = new V3(bx + Math.cos(a) * 6, by + 8, bz + Math.sin(a) * 6);
    for (let i = 1; i <= 4; i++) {
      const d = 6 + i * 7, p = new V3(bx + Math.cos(a + i * 0.08) * d, 0, bz + Math.sin(a + i * 0.08) * d);
      p.y = getHeight(p.x, p.z) - i * 0.6 + (i === 1 ? 3 : 0);
      const g = tube(prev, p, lerp(3.6, 0.8, (i - 1) / 4), lerp(3.6, 0.8, i / 4), 7); bp(g); B.matte.push(g);
      const mid = prev.clone().lerp(p, 0.5);
      addCollider({ x: mid.x, z: mid.z, r: lerp(3.0, 0.9, i / 4), top: mid.y + lerp(2.6, 0.6, i / 4) });
      prev = p;
    }
  }
  addCollider({ x: bx, z: bz, r: 12.5, tall: true });
  const leafA = col(0xd88a2a), leafB = col(0xffe08a);
  const canopyCenter = new V3(bx, by + 118, bz);
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU + 0.2, up = rr(0.4, 0.8);
    const s = new V3(bx + Math.cos(a) * 2, by + rr(68, 88), bz + Math.sin(a) * 2);
    const mid = new V3(bx + Math.cos(a) * 22, s.y + 18 * up + 6, bz + Math.sin(a) * 22);
    const end = new V3(bx + Math.cos(a + 0.2) * 42, mid.y + rr(4, 14), bz + Math.sin(a + 0.2) * 42);
    for (const [p0, p1, r0, r1] of [[s, mid, 2.6, 1.6], [mid, end, 1.6, 0.6]]) { const g = tube(p0, p1, r0, r1, 7); bp(g); B.matte.push(g); }
    for (let j = 0; j < 3; j++) { const cc = new V3().lerpVectors(mid, end, 0.4 + j * 0.3).add(new V3(rr(-6, 6), rr(2, 8), rr(-6, 6))); B.matte.push(blob(cc.x, cc.y, cc.z, rr(11, 16), 2, leafA, leafB, { center: canopyCenter, glow: 0.12, wind: 0.25, seed: k * 10 + j, squash: 0.62, dark: 0.55 })); }
    for (let j = 0; j < 7; j++) {
      const lp = new V3().lerpVectors(mid, end, Math.random()).add(new V3(rr(-8, 8), rr(-9, -4), rr(-8, 8)));
      const g = prepGeo(new THREE.OctahedronGeometry(0.7, 0), col(0x9af0ff), 3.5, 0); g.translate(lp.x, lp.y, lp.z); B.matte.push(g);
      B.matte.push(tube(new V3(lp.x, lp.y + 0.6, lp.z), new V3(lp.x, lp.y + 6, lp.z), 0.04, 0.04, 3, col(0x8a7a5a)));
    }
  }
  for (let j = 0; j < 7; j++) { const a = j / 7 * TAU; B.matte.push(blob(bx + Math.cos(a) * 14, by + 112 + rr(0, 14), bz + Math.sin(a) * 14, rr(14, 19), 2, leafA, leafB, { center: canopyCenter, glow: 0.12, wind: 0.2, seed: 100 + j, squash: 0.6, dark: 0.55 })); }
  B.matte.push(blob(bx, by + 132, bz, 17, 2, leafA, leafB, { center: canopyCenter, glow: 0.15, wind: 0.15, seed: 999, squash: 0.6, dark: 0.6 }));
  const S = new Frame(B, bx, getHeight(bx, bz + 22), bz + 22);
  S.cyl(4, 4.5, 0.8, 8, 0, 0.2, 0, C.marble, { paint: stonePaint(C.marble), solid: true });
  S.box(1.4, 3, 1.4, 0, 2, 0, C.marble, { solid: true }); S.sphere(0.8, 0, 4.2, 0, col(0xffe0a0), { glow: 4, detail: 1 });
  B.build(true);
  DYN.push((dt) => {
    if (Math.random() < dt * 30) { const a = Math.random() * TAU, r = Math.random() * 45; sparks.spawn(bx + Math.cos(a) * r, by + 100 + Math.random() * 20, bz + Math.sin(a) * r, rr(-1, 1), rr(-1.8, -0.6), rr(-1, 1), new THREE.Color(3, 2.4, 1.2), rr(0.4, 0.8), 14, 0, 0.05); }
  });
}

// ---------- ruins & landmarks ----------
function column(F, x, z, h, broken, r, stone) {
  F.cyl(r * 1.3, r * 1.4, 0.8, 8, x, 0.4, z, stone, { paint: stonePaint(stone), solid: true });
  F.put(new THREE.CylinderGeometry(r, r * 1.08, h, 12, 3), stone, x, h / 2 + 0.8, z, { paint: stonePaint(stone) });
  const w = F.world(x, 0, z); addCollider({ x: w.x, z: w.z, r: r * 1.1, top: w.y + h + 0.8 + (broken ? 0 : 1.5), tall: true });
  if (!broken) F.box(r * 2.8, 0.7, r * 2.8, x, h + 1.15, z, stone, { paint: stonePaint(stone), solid: true });
}
function buildRuins() {
  const B = new Batch();
  for (const site of SITES.ruins) {
    const p = site.pos, R = mulberry32(500 + site.id); const r = (a, b) => a + (b - a) * R();
    const stone = { desert: C.sandstone, volcanic: C.basalt, frost: col(0xb8c4d8), bloom: col(0xf4e8ec) }[site.biome] || C.marble;
    const F = new Frame(B, p.x, p.y - 0.4, p.z, r(0, TAU));
    F.box(22, 1.4, 16, 0, -0.2, 0, stone, { paint: stonePaint(stone), solid: true });
    F.box(14, 0.6, 9, 0, 0.8, 0, stone, { paint: stonePaint(stone), solid: true });
    for (let i = 0; i < 5; i++) for (const sz of [-6, 6]) { const broken = R() < 0.5; column(F, -8 + i * 4, sz, broken ? r(2, 7) : 10, broken, 1, stone); }
    for (let i = 0; i < 4; i++) {
      const fx = r(-12, 12), fz = r(-10, 10), ry = r(0, 3);
      F.cyl(1, 1, 2.2, 12, fx, 1, fz, stone, { rz: Math.PI / 2, ry, paint: stonePaint(stone) });
      const w = F.world(fx, 0, fz); addCollider({ x: w.x, z: w.z, r: 1.2, top: w.y + 2 });
    }
    F.box(1.6, 12, 1.6, -3, 6, -9, stone, { solid: true }); F.box(1.6, 12, 1.6, 3, 6, -9, stone, { solid: true });
    F.box(8.4, 1.6, 2, 0, 12.6, -9, stone, { paint: stonePaint(stone), solid: true });
    F.box(5, 6, 0.4, 0, 6, -9.1, col(0x8ae8ff), { glow: 0.8 });
    SITES.chests.push({ id: 'r' + site.id, pos: F.world(0, 1.1, -3), rot: F.rot });
  }
  // the Fallen Blade
  {
    const x = -240, z = -350, y = getHeight(x, z);
    const F = new Frame(B, x, y - 18, z, 0.6);
    F.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.08, 0, 0.22)));
    const blade = new THREE.BoxGeometry(7, 80, 1.4, 1, 8, 1); const bp = blade.attributes.position;
    for (let i = 0; i < bp.count; i++) { const yy = bp.getY(i) + 40; const t = yy / 80; bp.setX(i, bp.getX(i) * (1 - t * 0.35) * (t > 0.96 ? 0.2 : 1)); bp.setZ(i, bp.getZ(i) * (Math.abs(bp.getX(i)) > 2.5 ? 0.3 : 1)); }
    blade.computeVertexNormals();
    F.put(blade, col(0xb8c0cc), 0, 40, 0, { metal: true });
    F.put(new THREE.BoxGeometry(0.5, 70, 0.3), col(0x8ae8ff), 0, 42, 0.75, { glow: 1.4 });
    F.put(new THREE.BoxGeometry(28, 3.2, 3.2), C.gold, 0, 81.5, 0, { metal: true });
    F.put(new THREE.CylinderGeometry(1.4, 1.4, 14, 10), col(0x3a2418), 0, 90, 0);
    F.put(new THREE.IcosahedronGeometry(3, 1), col(0x8ae8ff), 0, 98.5, 0, { glow: 2.2 });
    for (const sx of [-14, 14]) F.put(new THREE.IcosahedronGeometry(1.6, 0), C.gold, sx, 81.5, 0, { metal: true });
    for (let k = 0; k < 8; k++) { const w = F.world(0, 18 + k * 8, 0); addCollider({ x: w.x, z: w.z, r: lerp(3.6, 2.6, k / 8), bottom: w.y - 5, top: w.y + 4, tall: true }); }
  }
  // the Sea Arch — walk across its crest
  {
    const x = 150, z = 980, F = new Frame(B, x, -6, z, 0.3);
    const arch = new THREE.TorusGeometry(34, 6, 8, 28, Math.PI); displace(arch, 0.12, 0.08, 4);
    F.put(arch, col(0x8a8070), 0, 0, 0, { paint: stonePaint(col(0x9a8a78)) });
    for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI; const w = F.world(Math.cos(a) * 34, Math.sin(a) * 34, 0); addCollider({ x: w.x, z: w.z, r: 6, top: w.y + 5.6, bottom: w.y - 6, tall: true }); }
  }
  // a pier into the Azure Lagoon
  {
    const rc = SITES.races.find(r => r.race === 'tidefolk'); const water = findWater(rc.pos.x, rc.pos.z, 2.5);
    const dir = Math.atan2(water.x - rc.pos.x, water.z - rc.pos.z);
    const F = new Frame(B, rc.pos.x, 1.1, rc.pos.z, dir);
    for (let i = 0; i < 14; i++) {
      F.box(3.2, 0.25, 2.1, 0, 0.4, 13 + i * 2.2, C.woodL, { solid: true });
      if (i % 2 === 0) for (const sx of [-1.5, 1.5]) F.cyl(0.16, 0.16, 5, 6, sx, -1.6, 13 + i * 2.2, C.wood, { solid: true });
    }
    for (let i = 0; i < 2; i++) { const g = new THREE.SphereGeometry(1.4, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2); g.scale(1, 0.5, 2.4); F.put(g, col(0x8a5a3a), 3.6 + i * 3, -1.0, 26 + i * 6); }
  }
  B.build(true);
}

// ---------- waystones ----------
const beamMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uCol: { value: new THREE.Color(4, 3, 1.4) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
    void main(){ float s = 0.55 + 0.45*sin(vUv.y*80. - uTime*6.); float a = (1.0 - vUv.y) * smoothstep(0.0, 0.02, vUv.y) * (0.6 + 0.4*s); gl_FragColor = vec4(uCol * a * 0.35, 1.); }`,
});
function buildWaystones() {
  const B = new Batch();
  for (const w of SITES.waystones) {
    const p = w.pos; const F = new Frame(B, p.x, p.y - 0.6, p.z, w.id * 0.7);
    F.cyl(5, 5.6, 1.6, 6, 0, 0, 0, C.stoneD, { paint: stonePaint(C.stoneD), solid: true });
    F.cyl(3.6, 4, 1, 6, 0, 1.2, 0, C.marble, { paint: stonePaint(C.marble), solid: true });
    F.put(new THREE.CylinderGeometry(0.7, 1.3, 10, 4), col(0x2a2a34), 0, 6.6, 0, { ry: Math.PI / 4 });
    F.cone(0.75, 1.6, 4, 0, 12.4, 0, col(0x2a2a34), { ry: Math.PI / 4 });
    addCollider({ x: p.x, z: p.z, r: 1.3, top: p.y + 13, tall: true });
    const runeMat = atmos(new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(0.3, 0.6, 1.0), emissiveIntensity: 0.6 }));
    const runes = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5, 0.1), runeMat);
      const a = k / 4 * TAU - w.id * 0.7;
      m.position.set(p.x + Math.cos(a) * 0.76, p.y + 6.4, p.z + Math.sin(a) * 0.76); m.rotation.y = -a + Math.PI / 2;
      runes.add(m);
    }
    scene.add(runes);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 6, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.2, 2) }));
    ring.position.set(p.x, p.y + 9, p.z); scene.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 600, 12, 1, true), beamMat);
    beam.geometry.translate(0, 300, 0); beam.position.set(p.x, p.y + 10, p.z); beam.visible = false; scene.add(beam);
    w.setActive = (on) => {
      w.active = on; beam.visible = on;
      runeMat.emissive.set(on ? new THREE.Color(5, 3.2, 1.2) : new THREE.Color(0.3, 0.6, 1.0));
      ring.material.color.set(on ? new THREE.Color(5, 3.4, 1.4) : new THREE.Color(0.6, 1.2, 2));
    };
    DYN.push((dt, t) => { ring.rotation.x = Math.PI / 2 + Math.sin(t * 0.7 + w.id) * 0.3; ring.rotation.z += dt * (w.active ? 1.2 : 0.3); ring.position.y = p.y + 9 + Math.sin(t + w.id) * 0.3; });
  }
  B.build(true);
}

// ---------- floating isles, waterfalls, updrafts ----------
const fallMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uSunCol: U.uSunCol, uFogCol: U.uFogCol }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; uniform vec3 uSunCol; uniform vec3 uFogCol; varying vec2 vUv; ${GLSL_NOISE}
    void main(){ float n = aw_noise(vec2(vUv.x*14., vUv.y*6. + uTime*2.2)) * aw_noise(vec2(vUv.x*31., vUv.y*14. + uTime*3.1));
      float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
      float a = edge * smoothstep(0.0, 0.5, vUv.y) * (0.35 + n*0.9);
      vec3 c = mix(vec3(0.6,0.8,0.95), vec3(1.0), n) * (uSunCol*0.5 + uFogCol*0.6 + 0.15);
      gl_FragColor = vec4(c, a*0.85); }`,
});
const draftMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; varying vec2 vUv; ${GLSL_NOISE}
    void main(){ float s = aw_noise(vec2(vUv.x*8. + vUv.y*3., vUv.y*4. - uTime*1.5));
      float a = smoothstep(0.55, 0.9, s) * (1.0 - vUv.y) * smoothstep(0.0, 0.05, vUv.y);
      gl_FragColor = vec4(vec3(0.5,1.0,1.4) * a * 0.35, 1.); }`,
});
function buildIslands() {
  const B = new Batch();
  const trees = [makeTree('blossom', 0, 2001), makeTree('oak', 0, 2002), makeTree('amber', 0, 2003)];
  for (const isl of SITES.islands) {
    const { x, z, y, r } = isl; const R = mulberry32(900 + isl.id); const rnd = (a, b) => a + (b - a) * R();
    const rock = new THREE.ConeGeometry(r, r * 2.6, 14, 6); rock.rotateX(Math.PI); rock.translate(0, -r * 1.3, 0);
    const rp = rock.attributes.position;
    for (let i = 0; i < rp.count; i++) { const vx = rp.getX(i), vy = rp.getY(i), vz = rp.getZ(i); const d = 1 + 0.25 * noise(vx * 0.15 + isl.id, vy * 0.15 + vz * 0.1); rp.setXYZ(i, vx * d, vy, vz * d); }
    rock.computeVertexNormals();
    const F = new Frame(B, x, y, z, rnd(0, TAU));
    F.put(rock, col(0x6a6258), 0, 0, 0, { paint: (() => { const c = new THREE.Color(); return (px, py, pz) => c.copy(col(0x7a6a58)).multiplyScalar(0.7 + 0.4 * (noise(px * 0.2, py * 0.3 + pz * 0.2) * 0.5 + 0.5)).lerp(col(0x3a3a48), clamp((y - py) / (r * 2.6))); })() });
    F.put(new THREE.CylinderGeometry(r * 1.02, r * 0.98, 1.2, 18, 1), col(0x5a8a2a), 0, 0, 0, { paint: (() => { const c = new THREE.Color(); return (px, py, pz) => c.copy(col(0x3f6e22)).lerp(col(0x7a8a30), noise(px * 0.2, pz * 0.2) * 0.5 + 0.5).multiplyScalar(py > y + 0.3 ? 1 : 0.55); })() });
    for (let k = 0; k < 9; k++) { const a = rnd(0, TAU), d = rnd(1, r * 0.85); const g = makeBush(0, 6000 + k + isl.id * 20, [col(0x2f5a1a), col(0x7aa02a)]); g.scale(1.3, 1.3, 1.3); g.translate(Math.cos(a) * d, 0.4, Math.sin(a) * d); g.applyMatrix4(F.m); B.matte.push(g); }
    for (let k = 0; k < 5; k++) { const g = makeCrystal(0, 3000 + isl.id * 10 + k, k % 2 ? 'violet' : 'blue'); g.rotateX(Math.PI); g.scale(1.4, 1.4, 1.4); const a = rnd(0, TAU), rr2 = rnd(2, r * 0.6); g.translate(Math.cos(a) * rr2, -rnd(r * 0.8, r * 1.8), Math.sin(a) * rr2); g.applyMatrix4(F.m); B.matte.push(g); }
    for (let k = 0; k < 3 + isl.id % 3; k++) {
      const a = rnd(0, TAU), d = rnd(3, r * 0.7); const g = trees[k % 3].clone(); g.scale(1.2, 1.2, 1.2); g.translate(Math.cos(a) * d, 0.5, Math.sin(a) * d); g.applyMatrix4(F.m); B.matte.push(g);
      const w = F.world(Math.cos(a) * d, 0, Math.sin(a) * d); addCollider({ x: w.x, z: w.z, r: 0.7, bottom: y - 1, tall: true });
    }
    for (let k = 0; k < 4; k++) { const a = rnd(0, TAU), d = rnd(r * 0.4, r * 0.85); const g = makeRock(0, 4000 + k + isl.id * 10); g.scale(1.6, 1.6, 1.6); g.translate(Math.cos(a) * d, 0.3, Math.sin(a) * d); g.applyMatrix4(F.m); B.matte.push(g); const w = F.world(Math.cos(a) * d, 0, Math.sin(a) * d); addCollider({ x: w.x, z: w.z, r: 1.3, top: y + 1.9, bottom: y - 1 }); }
    addCollider({ x, z, r: r * 0.98, top: y + 0.6, bottom: y - r * 2.2, tall: true });
    SITES.chests.push({ id: 'i' + isl.id, pos: F.world(r * 0.3, 0.6, -r * 0.2), rot: rnd(0, TAU), island: true });
    const fa = rnd(0, TAU), fl = 70;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(4, fl, 1, 1), fallMat);
    fall.position.set(x + Math.cos(fa) * r * 0.98, y - fl / 2 + 0.5, z + Math.sin(fa) * r * 0.98); fall.rotation.y = -fa + Math.PI / 2; scene.add(fall);
    DYN.push(() => { if (Math.random() < 0.4) sparks.spawn(fall.position.x + rr(-1.5, 1.5), y - fl * 0.55 + rr(-5, 5), fall.position.z + rr(-1.5, 1.5), rr(-1, 1), rr(-2, 0), rr(-1, 1), new THREE.Color(0.7, 0.8, 0.9), 2.2, 2.5, 0, 0.5); });
    const ua = fa + Math.PI * 0.8; let ux = x + Math.cos(ua) * (r + 9), uz = z + Math.sin(ua) * (r + 9);
    const gl = findLand(ux, uz, 1.5, 220, 0.7); ux = gl.x; uz = gl.z;
    const bottom = gl.y, top = y + 18;
    UPDRAFTS.push({ x: ux, z: uz, r: 4.5, bottom, top });
    const col2 = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, top - bottom, 16, 1, true), draftMat);
    col2.position.set(ux, (top + bottom) / 2, uz); scene.add(col2);
    const ringB = new Batch(); const RF = new Frame(ringB, ux, bottom, uz);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; RF.box(0.8, 2.4, 0.8, Math.cos(a) * 5.5, 1, Math.sin(a) * 5.5, C.marble, { paint: stonePaint(C.marble), solid: true }); RF.sphere(0.3, Math.cos(a) * 5.5, 2.6, Math.sin(a) * 5.5, col(0x8ae8ff), { glow: 3, detail: 0 }); }
    ringB.build();
    DYN.push((dt) => { if (Math.random() < dt * 25) sparks.spawn(ux + rr(-3.5, 3.5), bottom + rr(0, 10), uz + rr(-3.5, 3.5), 0, rr(8, 16), 0, new THREE.Color(1, 2.2, 2.8), 0.35, rr(2, 5), -1, 0.1); });
  }
  B.build(true);
}

// ---------- race camps ----------
function buildRaceCamps() {
  const B = new Batch();
  for (const rc of SITES.races) {
    const p = rc.pos; const F = new Frame(B, p.x, p.y - 0.2, p.z, rc.id);
    if (rc.race === 'cervari') {
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; F.cone(3.4, 7, 7, Math.cos(a) * 11, 3.4, Math.sin(a) * 11, i % 2 ? col(0x8a2a2a) : col(0xd8a040), { solid: true }); F.cyl(0.08, 0.08, 9, 4, Math.cos(a) * 11, 4.5, Math.sin(a) * 11, C.wood); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; F.cyl(0.12, 0.16, 4.5, 5, Math.cos(a) * 7, 2.2, Math.sin(a) * 7, C.woodL, { solid: true }); F.sphere(0.3, Math.cos(a) * 7, 4.7, Math.sin(a) * 7, col(0x8af0ff), { glow: 3, detail: 0 }); }
      F.cyl(0.4, 0.5, 6, 6, 0, 3, -4, C.woodL, { solid: true });
      for (let k = 0; k < 6; k++) F.put(new THREE.CylinderGeometry(0.06, 0.12, 2.4, 4), col(0xbfefff), Math.cos(k) * 0.9, 6.8 + (k % 3) * 0.4, -4 + Math.sin(k) * 0.6, { rz: (k - 2.5) * 0.35, glow: 1.2 });
    } else if (rc.race === 'mossborn') {
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; const g = new THREE.SphereGeometry(3.2, 12, 6, 0, TAU, 0, Math.PI / 2); F.put(g, col(0x7a7468), Math.cos(a) * 10, 0, Math.sin(a) * 10, { paint: stonePaint(col(0x8a8478)) }); F.box(1.2, 1.6, 0.4, Math.cos(a) * 7.2, 0.8, Math.sin(a) * 7.2, col(0xffa050), { glow: 1.2, ry: -a + Math.PI / 2 }); const w = F.world(Math.cos(a) * 10, 0, Math.sin(a) * 10); addCollider({ x: w.x, z: w.z, r: 3.1, top: w.y + 3.1, tall: true }); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; F.box(1, 3.5, 0.8, Math.cos(a) * 16, 1.5, Math.sin(a) * 16, C.stoneD, { paint: stonePaint(C.stoneD), ry: a, solid: true }); }
      const g = makeCrystal(0, 7001, 'blue'); g.scale(2, 2, 2); g.applyMatrix4(F.m); B.matte.push(g); addCollider({ x: p.x, z: p.z, r: 1.4, tall: true });
    } else {
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU + 0.8; const hx = Math.cos(a) * 10, hz = Math.sin(a) * 10;
        const shell = new THREE.ConeGeometry(3, 6, 12, 6); const sp = shell.attributes.position;
        for (let k = 0; k < sp.count; k++) { const yy = sp.getY(k); const tw = (yy + 3) * 0.4; const vx = sp.getX(k), vz = sp.getZ(k); sp.setXYZ(k, vx * Math.cos(tw) - vz * Math.sin(tw), yy, vx * Math.sin(tw) + vz * Math.cos(tw)); }
        shell.computeVertexNormals();
        F.put(shell, col(0xf0d8c8), hx, 3, hz, { paint: (() => { const c = new THREE.Color(); return (px, py) => c.copy(col(0xf4e0d0)).lerp(col(0xe08a7a), (Math.sin(py * 4) * 0.5 + 0.5) * 0.6); })() });
        F.box(1.0, 1.6, 0.15, hx * 0.75, 0.8, hz * 0.75, col(0x2a8a80), { glow: 0.8, ry: -a + Math.PI / 2 });
        const w = F.world(hx, 0, hz); addCollider({ x: w.x, z: w.z, r: 2.8, tall: true });
      }
      for (let i = 0; i < 2; i++) F.box(0.15, 3, 0.15, -3 + i * 6, 1.5, 6, C.woodL, { solid: true });
      F.box(6, 2.2, 0.05, 0, 1.8, 6, col(0x6a8a8a));
    }
    addFire(F.world(0, 0.2, 0), false);
    const CF = new Frame(B, ...F.world(0, 0, 0).toArray(), 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; CF.box(0.5, 0.4, 0.5, Math.cos(a) * 1.2, 0.1, Math.sin(a) * 1.2, C.stoneD); }
    CF.sphere(0.5, 0, 0.2, 0, col(0xff5a10), { glow: 2.5, detail: 0 });
  }
  B.build(true);
}

// ---------- corruption at enemy camps ----------
function buildCampDecor() {
  const B = new Batch();
  const decalMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; ${GLSL_NOISE}
      void main(){ vec2 c = vUv - 0.5; float d = length(c)*2.; float n = aw_fbm(c*6. + uTime*0.05);
        float a = smoothstep(1.0, 0.3, d + n*0.4); float vein = smoothstep(0.04, 0.0, abs(aw_noise(c*14. + n*2.) - 0.5)) * a;
        gl_FragColor = vec4(vec3(0.03,0.0,0.05)*(1.-vein) + vec3(1.2,0.25,0.7)*vein*(0.6+0.4*sin(uTime*2.)), a*0.85); }`,
  });
  for (const camp of SITES.camps) {
    const p = camp.pos;
    const g = new THREE.PlaneGeometry(40, 40, 20, 20); g.rotateX(-Math.PI / 2);
    const gp = g.attributes.position;
    for (let i = 0; i < gp.count; i++) gp.setY(i, getHeight(p.x + gp.getX(i), p.z + gp.getZ(i)) + 0.12);
    const m = new THREE.Mesh(g, decalMat); m.position.set(p.x, 0, p.z); m.renderOrder = 2; scene.add(m);
    const F = new Frame(B, p.x, p.y, p.z, camp.id);
    for (let i = 0; i < 14; i++) {
      const a = rr(0, TAU), d = rr(9, 18); const h = rr(2, 6);
      const sx = Math.cos(a) * d, sz = Math.sin(a) * d;
      F.put(new THREE.ConeGeometry(rr(0.3, 0.7), h, 5), col(0x120a18), sx, getHeight(p.x + sx, p.z + sz) - p.y + h / 2 - 0.3, sz, { rx: rr(-0.5, 0.5), rz: rr(-0.5, 0.5) });
      const w = F.world(sx, 0, sz); addCollider({ x: w.x, z: w.z, r: 0.45, tall: true });
    }
    F.put(new THREE.OctahedronGeometry(1.2, 0), col(0xff3a8a), 0, 2.5, 0, { glow: 2 });
  }
  B.build(true);
}
