/* =========================================================================
   Nature: collision, trees, rocks, crystals, mushrooms, grass, flowers,
   motes, particles
   ========================================================================= */
const natureMat = atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }), {
  vHead: 'attribute float aGlow; attribute float aWind; varying float vGlow;',
  vBegin: `vGlow = aGlow;
    #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz;
    #else
      vec3 ip = modelMatrix[3].xyz;
    #endif
    float wph = uTime*1.5 + ip.x*0.07 + ip.z*0.05;
    float sw = aWind * (sin(wph)*0.6 + sin(wph*2.3 + position.y*0.4)*0.25) * uWind;
    transformed.x += sw * 0.045 * max(position.y, 0.);
    transformed.z += sw * 0.03 * max(position.y, 0.);
    transformed += aWind * 0.05 * vec3(sin(uTime*4.2 + position.y*2.7 + position.x*1.9), 0., cos(uTime*3.7 + position.z*2.9));`,
  fHead: 'varying float vGlow;',
  fEmissive: 'totalEmissiveRadiance += vColor.rgb * vGlow * uGlow;',
});

// ---------- shape helpers ----------
const _up = new V3(0, 1, 0);
function tube(a, b, r0, r1, seg = 6, color = null) {
  const d = new V3().subVectors(b, a); const len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 2, false);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, d.normalize()));
  g.translate(a.x, a.y, a.z);
  return prepGeo(g, color);
}
function blob(cx, cy, cz, r, detail, colA, colB, opts = {}) {
  const g = prepGeo(new THREE.IcosahedronGeometry(r, detail), null, opts.glow || 0, opts.wind ?? 1);
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  const center = opts.center || new V3(cx, cy, cz);
  const seed = opts.seed || 0;
  const v = new V3(), nn = new V3(), cc = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + (opts.jag ?? 0.22) * noise(v.x * 1.3 + seed, v.y * 1.3 + v.z * 0.9 + seed * 2));
    if (opts.squash) v.y *= opts.squash;
    const wx = v.x + cx, wy = v.y + cy, wz = v.z + cz;
    p.setXYZ(i, wx, wy, wz);
    nn.set(v.x, v.y / (opts.squash || 1), v.z).normalize().multiplyScalar(0.55).add(new V3(wx - center.x, wy - center.y, wz - center.z).normalize().multiplyScalar(0.45)).normalize();
    n.setXYZ(i, nn.x, nn.y, nn.z);
    const t = clamp((v.y / r) * 0.5 + 0.5);
    cc.copy(colA).lerp(colB, clamp(noise(wx * 0.6 + seed, wz * 0.6) * 0.5 + 0.5 + (t - 0.5) * 0.4));
    cc.multiplyScalar(lerp(opts.dark ?? 0.45, 1.12, t));
    c.setXYZ(i, cc.r, cc.g, cc.b);
  }
  return g;
}
function barkPaint(g, base, top, h) {
  const cc = new THREE.Color();
  return paintGeo(g, (x, y, z) => cc.copy(base).lerp(top, clamp(y / h)).multiplyScalar(0.8 + 0.3 * (noise(x * 3, y * 3 + z) * 0.5 + 0.5)));
}

// ---------- tree archetypes ----------
function makeTree(kind, lod, seed) {
  const R = mulberry32(seed); const r = (a, b) => a + (b - a) * R();
  const parts = []; const hi = lod === 0; const det = hi ? 1 : 0; const seg = hi ? 7 : 4;
  let meta = null;
  if (['oak', 'blossom', 'amber', 'birch', 'sakura'].includes(kind)) {
    const H = { amber: 6.5, birch: 7, sakura: 5.2 }[kind] || 4.6;
    const bark = kind === 'birch' ? [col(0xd8d4c8), col(0xf0ece0)] : kind === 'blossom' || kind === 'sakura' ? [col(0x3a2420), col(0x5a3a30)] : [col(0x3a2a1c), col(0x5c4430)];
    const pal = { oak: [col(0x3f7a22), col(0x8ab63a)], blossom: [col(0xf090b4), col(0xffe0ec)], sakura: [col(0xff7ab0), col(0xffeaf4)], amber: [col(0xd8641a), col(0xffc24a)], birch: [col(0x9ab84a), col(0xd8e07a)] }[kind];
    const lean = new V3(r(-0.4, 0.4), 0, r(-0.4, 0.4));
    const top = new V3(lean.x, H, lean.z);
    const trunk = tube(new V3(0, -0.5, 0), top, kind === 'birch' ? 0.32 : kind === 'sakura' ? 0.7 : 0.55, 0.28, seg);
    barkPaint(trunk, bark[0], bark[1], H); parts.push(trunk);
    const crown = new V3(top.x, H + (kind === 'amber' ? 2.6 : kind === 'birch' ? 2.2 : 2.0), top.z);
    const nb = hi ? (kind === 'sakura' ? 6 : 4) : 0;
    const spreadB = kind === 'sakura' ? 3.6 : 2.3;
    for (let i = 0; i < nb; i++) {
      const a = i / nb * TAU + r(0, 1);
      const end = new V3(crown.x + Math.cos(a) * spreadB, crown.y + r(-0.6, 0.8), crown.z + Math.sin(a) * spreadB);
      const br = tube(new V3(top.x * 0.8, H * r(0.7, 0.92), top.z * 0.8), end, 0.22, 0.08, 4); barkPaint(br, bark[0], bark[1], 9); parts.push(br);
    }
    const nc = { birch: 5, amber: 8, sakura: 11 }[kind] || 7;
    const spread = { birch: 1.6, amber: 2.6, sakura: 4.2 }[kind] || 2.9;
    for (let i = 0; i < nc; i++) {
      const a = i / nc * TAU + r(0, 0.8);
      const rad = i === 0 ? 0 : spread * r(0.55, 1.0);
      const y = crown.y + (i === 0 ? 0.9 : r(-1.0, 1.3)) + (kind === 'birch' ? (i - nc / 2) * 0.7 : 0);
      const cr = (kind === 'birch' ? 1.5 : kind === 'sakura' ? 2.3 : 2.1) * r(0.8, 1.15);
      parts.push(blob(crown.x + Math.cos(a) * rad, y, crown.z + Math.sin(a) * rad, cr, det, pal[0], pal[1], { center: crown, seed: seed + i, glow: kind === 'blossom' || kind === 'sakura' ? 0.06 : kind === 'amber' ? 0.04 : 0, squash: kind === 'birch' ? 1.3 : kind === 'sakura' ? 0.7 : 0.85 }));
    }
  } else if (kind === 'pine') {
    const H = r(9, 13);
    const trunk = tube(new V3(0, -0.5, 0), new V3(0, H * 0.5, 0), 0.5, 0.25, seg); barkPaint(trunk, col(0x2a1c14), col(0x4a3424), H); parts.push(trunk);
    const tiers = hi ? 5 : 3; const cc = new THREE.Color();
    const dark = col(0x1c3a2c), lite = col(0x3a6248), snow = col(0xeef4ff);
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers; const rad = lerp(3.4, 1.0, t) * r(0.9, 1.1); const ch = H * 0.42;
      const g = prepGeo(new THREE.ConeGeometry(rad, ch, hi ? 9 : 6, 1, false), null, 0, 0.5);
      g.translate(0, lerp(2.2, H, t) + ch * 0.3, 0);
      const baseY = lerp(2.2, H, t) + ch * 0.3 - ch / 2;
      paintGeo(g, (x, y, z) => { cc.copy(dark).lerp(lite, clamp((y - baseY) / ch)); const up = clamp((y - baseY) / ch); if (up > 0.45 + 0.25 * noise(x * 1.7 + seed, z * 1.7)) cc.lerp(snow, 0.8 * sstep(0.45, 0.8, up)); return cc; });
      parts.push(g);
    }
  } else if (kind === 'gloom' || kind === 'charred' || kind === 'dead') {
    const H = r(5, 7.5);
    const pts = [new V3(0, -0.5, 0)];
    for (let i = 1; i <= 4; i++) pts.push(new V3(Math.sin(i * 1.7 + seed) * 0.9, H * i / 4, Math.cos(i * 1.3 + seed) * 0.9));
    const barkC = kind === 'gloom' ? [col(0x1a1420), col(0x2e2436)] : kind === 'charred' ? [col(0x0e0b0b), col(0x241c1a)] : [col(0x8a8070), col(0xc8c0b0)];
    for (let i = 0; i < 4; i++) { const t = tube(pts[i], pts[i + 1], lerp(0.6, 0.2, i / 4), lerp(0.6, 0.2, (i + 1) / 4), seg); barkPaint(t, barkC[0], barkC[1], H); parts.push(t); }
    const tip = pts[4];
    if (kind === 'gloom') {
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * TAU + r(0, 1);
        parts.push(blob(tip.x + Math.cos(a) * 1.9, tip.y + r(-0.5, 0.8), tip.z + Math.sin(a) * 1.9, r(1.3, 1.9), det, col(0x1e3a40), col(0x3a2a5a), { center: tip, seed: seed + i, squash: 0.7 }));
        if (hi) for (let k = 0; k < 2; k++) { const fruit = prepGeo(new THREE.IcosahedronGeometry(0.22, 0), col(0x6affe8), 1.6, 1); fruit.translate(tip.x + Math.cos(a + k) * r(1.5, 2.8), tip.y - r(1.2, 2.2), tip.z + Math.sin(a + k) * r(1.5, 2.8)); parts.push(fruit); }
      }
    } else {
      for (let i = 0; i < (hi ? 6 : 3); i++) {
        const from = pts[2 + (i % 3)]; const a = i * 2.1 + seed; const len = r(1.6, 3.2);
        const end = new V3(from.x + Math.cos(a) * len, from.y + r(0.5, 1.8), from.z + Math.sin(a) * len);
        const b = tube(from, end, 0.18, 0.05, 4); barkPaint(b, barkC[0], barkC[1], H); parts.push(b);
        if (kind === 'charred' && hi) { const ember = tube(from.clone().lerp(end, 0.2), from.clone().lerp(end, 0.6), 0.07, 0.04, 3, col(0xff5a10)); ember.attributes.aGlow.array.fill(1.5); parts.push(ember); }
      }
    }
  } else if (kind === 'mushroom') {
    const H = r(4, 9); const bend = r(-1.2, 1.2);
    const p0 = new V3(0, -0.5, 0), p1 = new V3(bend * 0.4, H * 0.55, 0), p2 = new V3(bend, H, bend * 0.3);
    const s1 = tube(p0, p1, 0.75, 0.55, seg), s2 = tube(p1, p2, 0.55, 0.42, seg);
    barkPaint(s1, col(0xbab0c8), col(0xe8e0f0), H); barkPaint(s2, col(0xbab0c8), col(0xe8e0f0), H); parts.push(s1, s2);
    const capR = H * 0.48 + 1.2;
    const cap = prepGeo(new THREE.SphereGeometry(capR, hi ? 18 : 9, hi ? 8 : 4, 0, TAU, 0, Math.PI / 2), null, 0, 0);
    cap.scale(1, 0.42, 1); cap.translate(p2.x, p2.y - 0.2, p2.z);
    const capA = R() < 0.5 ? col(0x6a2a9a) : col(0x1a6a8a), capB = col(0xd070ff);
    const cc = new THREE.Color();
    paintGeo(cap, (x, y, z) => cc.copy(capA).lerp(capB, clamp(noise(x * 0.7, z * 0.7) * 0.5 + 0.4)));
    const ga = cap.attributes.aGlow, pp = cap.attributes.position;
    for (let i = 0; i < pp.count; i++) ga.setX(i, noise(pp.getX(i) * 1.4 + seed, pp.getZ(i) * 1.4) > 0.45 ? 0.9 : 0.06);
    parts.push(cap);
    const under = prepGeo(new THREE.CircleGeometry(capR * 0.95, hi ? 18 : 9), col(0x7af0ff), 1.1, 0);
    under.rotateX(Math.PI / 2); under.translate(p2.x, p2.y - 0.25, p2.z); parts.push(under);
    meta = { capX: p2.x, capZ: p2.z, capTop: p2.y - 0.2 + capR * 0.42, capBottom: p2.y - 0.3, capR };
  } else if (kind === 'cactus') {
    const H = r(2.6, 4.2); const green = col(0x3a8a5a), lite = col(0x7ac08a);
    const rib = (g) => paintGeo(g, (x, y, z) => { const a = Math.atan2(z, x); return new THREE.Color().copy(green).lerp(lite, 0.5 + 0.5 * Math.cos(a * 8)); });
    const body = prepGeo(new THREE.CapsuleGeometry(0.38, H, 4, hi ? 12 : 6)); body.translate(0, H / 2, 0); rib(body); parts.push(body);
    for (const sx of [-1, 1]) {
      if (R() < 0.25) continue;
      const ay = H * r(0.35, 0.6), len = r(0.6, 0.9), up = r(0.8, 1.4);
      const h1 = prepGeo(new THREE.CapsuleGeometry(0.24, len, 3, hi ? 10 : 5)); h1.rotateZ(Math.PI / 2); h1.translate(sx * (0.38 + len / 2), ay, 0); rib(h1); parts.push(h1);
      const v1 = prepGeo(new THREE.CapsuleGeometry(0.24, up, 3, hi ? 10 : 5)); v1.translate(sx * (0.38 + len), ay + up / 2, 0); rib(v1); parts.push(v1);
    }
    const fl = prepGeo(new THREE.IcosahedronGeometry(0.2, 0), col(0xff70b0), 0.6); fl.translate(0, H + 0.4, 0); parts.push(fl);
  } else if (kind === 'palm') {
    const H = r(6, 9); const bendX = r(1.2, 2.4);
    let prev = new V3(0, -0.5, 0); const ringA = col(0x8a6a48), ringB = col(0xb89a70);
    for (let i = 1; i <= (hi ? 7 : 4); i++) {
      const t = i / (hi ? 7 : 4); const p = new V3(bendX * t * t, H * t, 0);
      const g = tube(prev, p, lerp(0.42, 0.24, t - 0.1), lerp(0.42, 0.24, t), seg);
      paintGeo(g, (x, y) => (Math.floor(y * 2.2) % 2 ? ringA : ringB)); parts.push(g); prev = p;
    }
    const top = prev; const lc = col(0x3a8a2a), lc2 = col(0x8ac83a);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU + r(0, 0.3); const len = r(3.4, 4.6);
      for (let s = 0; s < 3; s++) {
        const t0 = s / 3, t1 = (s + 1) / 3;
        const droop = (t) => -t * t * 2.4 + t * 0.9;
        const pa = new V3(top.x + Math.cos(a) * len * t0, top.y + droop(t0) * len * 0.5, top.z + Math.sin(a) * len * t0);
        const pb = new V3(top.x + Math.cos(a) * len * t1, top.y + droop(t1) * len * 0.5, top.z + Math.sin(a) * len * t1);
        const w = lerp(0.6, 0.15, t1);
        const leaf = new THREE.BoxGeometry(w * 2, 0.04, pa.distanceTo(pb) + 0.05);
        leaf.translate(0, 0, pa.distanceTo(pb) / 2);
        const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), pb.clone().sub(pa).normalize());
        leaf.applyQuaternion(q); leaf.translate(pa.x, pa.y, pa.z);
        const lg = prepGeo(leaf, null, 0, 1); paintGeo(lg, () => new THREE.Color().copy(lc).lerp(lc2, t0 + 0.2)); parts.push(lg);
      }
    }
    for (let k = 0; k < 3; k++) { const c = prepGeo(new THREE.IcosahedronGeometry(0.22, 0), col(0x5a3a1a)); c.translate(top.x + Math.cos(k * 2) * 0.3, top.y - 0.4, top.z + Math.sin(k * 2) * 0.3); parts.push(c); }
  } else if (kind === 'coral') {
    const hues = [col(0xff6a8a), col(0xff9a3a), col(0xb06aff), col(0x3ae0d0)];
    for (let k = 0; k < (hi ? 6 : 3); k++) {
      const c = hues[(seed + k) % 4]; const a = r(0, TAU), d = r(0, 0.9);
      let prev = new V3(Math.cos(a) * d, 0, Math.sin(a) * d);
      for (let s = 0; s < 3; s++) { const p = prev.clone().add(new V3(r(-0.4, 0.4), r(0.4, 0.8), r(-0.4, 0.4))); const g = tube(prev, p, 0.13 - s * 0.03, 0.09 - s * 0.025, 5, c); g.attributes.aGlow.array.fill(0.35); parts.push(g); prev = p; }
      const tipG = prepGeo(new THREE.IcosahedronGeometry(0.12, 0), c, 0.9); tipG.translate(prev.x, prev.y, prev.z); parts.push(tipG);
    }
  }
  const geo = mergeGeos(parts); geo.userData.meta = meta;
  return geo;
}
function makeRock(lod, seed, kind = 'rock') {
  const g = prepGeo(new THREE.IcosahedronGeometry(1, lod === 0 ? 1 : 0), null, 0, 0);
  const p = g.attributes.position; const v = new V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.28 * noise(v.x * 1.6 + seed, v.y * 1.6 + v.z * 1.1)); v.y = v.y * 0.7 + 0.15; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  const base = { frost: col(0x7a8496), marsh: col(0x4a4458), sand: col(0xc8885a), ash: col(0x2a2424) }[kind] || col(0x8a8274);
  const moss = { frost: col(0xf0f6ff), marsh: col(0x2a5a4a), sand: col(0xe8b880), ash: col(0x5a4a44) }[kind] || col(0x4a7a2a);
  const cc = new THREE.Color();
  paintGeo(g, (x, y, z, nx, ny) => {
    cc.copy(base).multiplyScalar(0.75 + 0.4 * (noise(x * 2 + seed, z * 2 + y) * 0.5 + 0.5));
    if (kind === 'sand') cc.lerp(PAL.strata[Math.floor((y + 2) * 3) % 4], 0.5);
    return cc.lerp(moss, sstep(0.55, 0.85, ny + noise(x * 3, z * 3) * 0.15));
  });
  return g;
}
function makeCrystal(lod, seed, hue) {
  const R = mulberry32(seed); const r = (a, b) => a + (b - a) * R();
  const parts = []; const n = lod === 0 ? 5 : 3;
  const pals = { violet: [0xb070ff, 0xffb0ff], blue: [0x70d8ff, 0xd8fbff], ember: [0x2a0c10, 0xff4a20], sun: [0xffa030, 0xfff0a0] };
  const [c1, c2] = (pals[hue] || pals.blue).map(col);
  for (let i = 0; i < n; i++) {
    const g = prepGeo(new THREE.OctahedronGeometry(1, 0), null, hue === 'ember' ? 1.4 : 0.9, 0);
    const h = i === 0 ? r(2.2, 3.2) : r(0.9, 2.0);
    g.scale(0.35 * h * 0.4 + 0.2, h, 0.35 * h * 0.4 + 0.2);
    g.rotateZ(i === 0 ? r(-0.1, 0.1) : r(-0.7, 0.7)); g.rotateY(r(0, TAU));
    g.translate(i === 0 ? 0 : r(-0.8, 0.8), h * 0.6 - 0.3, i === 0 ? 0 : r(-0.8, 0.8));
    const cc = new THREE.Color();
    paintGeo(g, (x, y) => cc.copy(c1).lerp(c2, hue === 'ember' ? clamp(1 - y / 1.5) : clamp(y / 3)));
    parts.push(g);
  }
  return mergeGeos(parts);
}
function makeBush(lod, seed, pal) {
  const R = mulberry32(seed); const r = (a, b) => a + (b - a) * R();
  const parts = []; const c = new V3(0, 0.6, 0);
  for (let i = 0; i < (lod === 0 ? 4 : 2); i++) parts.push(blob(r(-0.8, 0.8), r(0.4, 0.9), r(-0.8, 0.8), r(0.7, 1.1), lod === 0 ? 1 : 0, pal[0], pal[1], { center: c, seed: seed + i, squash: 0.8, dark: 0.35 }));
  return mergeGeos(parts);
}

/* ---------- collision: walls you bump into, tops you can stand on ----------
   circle {x,z,r} | box {x,z,hw,hd,rot} | ridge roof {..box, base, peak}
   optional: top (standable height), bottom, bounce (trampoline)          */
const COLL_CELL = 20; const COLL_OVER = new Map(), COLL_BLISS = new Map(); let COLL = COLL_OVER; const STEP_UP = 0.6;
function addCollider(c) {
  const r = (c.r ?? Math.hypot(c.hw, c.hd)) + 1.5;
  for (let cx = Math.floor((c.x - r) / COLL_CELL); cx <= Math.floor((c.x + r) / COLL_CELL); cx++)
    for (let cz = Math.floor((c.z - r) / COLL_CELL); cz <= Math.floor((c.z + r) / COLL_CELL); cz++) {
      const k = cx * 10007 + cz; let arr = COLL.get(k); if (!arr) COLL.set(k, arr = []); arr.push(c);
    }
  return c;
}
// ---------- surface colliders ----------
// A collider that follows the real top of a mesh (a rock's dome, a crystal's spikes, a sloping root),
// instead of a flat disc at its highest point. The top surface is rasterised into a small heightmap
// the first time anything asks for it, from the mesh's own triangles in world space.
const _sv = new V3(), _sb = new THREE.Box3();
function surfCollider(geo, m = null, o = {}) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  _sb.copy(geo.boundingBox); if (m) _sb.applyMatrix4(m);
  const x = (_sb.min.x + _sb.max.x) / 2, z = (_sb.min.z + _sb.max.z) / 2;
  const r = Math.hypot(_sb.max.x - _sb.min.x, _sb.max.z - _sb.min.z) / 2;
  return addCollider({ x, z, r, surf: { geo, m, hf: null }, peakY: _sb.max.y, bottom: o.bottom ?? _sb.min.y, tall: o.tall, bounce: o.bounce });
}
function buildSurf(c) {
  const S = c.surf, cell = clamp(c.r / 14, 0.12, 0.35), n = Math.ceil(c.r * 2 / cell) + 1;
  const hf = new Float32Array(n * n).fill(-Infinity), x0 = c.x - c.r, z0 = c.z - c.r;
  const P = S.geo.attributes.position, idx = S.geo.index, tri = idx ? idx.count : P.count;
  const vx = [0, 0, 0], vy = [0, 0, 0], vz = [0, 0, 0];
  for (let t = 0; t < tri; t += 3) {
    for (let k = 0; k < 3; k++) { _sv.fromBufferAttribute(P, idx ? idx.getX(t + k) : t + k); if (S.m) _sv.applyMatrix4(S.m); vx[k] = _sv.x; vy[k] = _sv.y; vz[k] = _sv.z; }
    const den = (vz[1] - vz[2]) * (vx[0] - vx[2]) + (vx[2] - vx[1]) * (vz[0] - vz[2]); if (Math.abs(den) < 1e-9) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(vx[0], vx[1], vx[2]) - x0) / cell)), i1 = Math.min(n - 1, Math.floor((Math.max(vx[0], vx[1], vx[2]) - x0) / cell));
    const j0 = Math.max(0, Math.ceil((Math.min(vz[0], vz[1], vz[2]) - z0) / cell)), j1 = Math.min(n - 1, Math.floor((Math.max(vz[0], vz[1], vz[2]) - z0) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + i * cell, pz = z0 + j * cell;
      const a = ((vz[1] - vz[2]) * (px - vx[2]) + (vx[2] - vx[1]) * (pz - vz[2])) / den, b = ((vz[2] - vz[0]) * (px - vx[2]) + (vx[0] - vx[2]) * (pz - vz[2])) / den, g = 1 - a - b;
      if (a < -1e-4 || b < -1e-4 || g < -1e-4) continue;
      const y = a * vy[0] + b * vy[1] + g * vy[2]; if (y > hf[j * n + i]) hf[j * n + i] = y;
    }
  }
  S.hf = hf; S.n = n; S.cell = cell; S.x0 = x0; S.z0 = z0;
}
function surfTop(c, x, z) {
  const S = c.surf; if (!S.hf) buildSurf(c);
  const fx = (x - S.x0) / S.cell, fz = (z - S.z0) / S.cell, i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= S.n - 1 || j >= S.n - 1) return -Infinity;
  // only where all four samples round the point lie under the mesh: never a ledge of air past its edge
  const n = S.n, a = S.hf[j * n + i], b = S.hf[j * n + i + 1], c2 = S.hf[(j + 1) * n + i], d = S.hf[(j + 1) * n + i + 1];
  if (a === -Infinity || b === -Infinity || c2 === -Infinity || d === -Infinity) return -Infinity;
  const u = fx - i, v = fz - j;
  return (a * (1 - u) + b * u) * (1 - v) + (c2 * (1 - u) + d * u) * v;
}
// Settle a placed object into the ground: if its whole base hangs above the terrain (a tilted rock on a
// steep slope), lower it until the base sits in the ground. `heightAt` is the world's own heightfield.
function settleMatrix(geo, m, heightAt = getHeight) {
  if (!geo.userData.base) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox, P = geo.attributes.position, lim = bb.min.y + Math.max(0.12, (bb.max.y - bb.min.y) * 0.06), arr = [];
    for (let i = 0; i < P.count; i++) if (P.getY(i) <= lim) arr.push(P.getX(i), P.getY(i), P.getZ(i));
    geo.userData.base = arr;
  }
  const b = geo.userData.base; let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < b.length; i += 3) { _sv.set(b[i], b[i + 1], b[i + 2]).applyMatrix4(m); const g = _sv.y - heightAt(_sv.x, _sv.z); if (g < lo) lo = g; if (g > hi) hi = g; }
  if (lo > 0.05) { const e = m.elements; e[13] -= Math.min(hi, lo + (hi - lo) * 0.7) + 0.05; }
  return m;
}
function collidersNear(x, z) { return COLL.get(Math.floor(x / COLL_CELL) * 10007 + Math.floor(z / COLL_CELL)) || []; }
function localOf(c, x, z) { const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0); const dx = x - c.x, dz = z - c.z; return [dx * cs - dz * sn, dx * sn + dz * cs]; }
function topAt(c, x, z) {
  if (c.surf) return surfTop(c, x, z);
  if (c.peak !== undefined) { const [, lz] = localOf(c, x, z); return c.peak - (c.peak - c.base) * clamp(Math.abs(lz) / c.hd); }
  return c.top;
}
function insideFoot(c, x, z, pad = 0) {
  if (c.surf) return Math.hypot(x - c.x, z - c.z) < c.r + pad && surfTop(c, x, z) > -Infinity;
  if (c.r !== undefined) return Math.hypot(x - c.x, z - c.z) < c.r + pad;
  const [lx, lz] = localOf(c, x, z); return Math.abs(lx) < c.hw + pad && Math.abs(lz) < c.hd + pad;
}
function resolveCollisions(pos, radius, y, height = 1.7) {
  const list = collidersNear(pos.x, pos.z);
  for (const c of list) {
    if (c.surf) { resolveSurf(c, pos, radius, y, height); continue; }
    const top = topAt(c, pos.x, pos.z);
    if (top !== undefined && y >= top - STEP_UP) continue;
    const bottom = c.peak !== undefined ? c.base : c.bottom;
    if (bottom !== undefined && y + height < bottom) continue;
    if (c.r !== undefined) {
      const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + radius;
      if (d < m && d > 1e-5) { pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; }
    } else {
      const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0);
      const [lx, lz] = localOf(c, pos.x, pos.z);
      const ex = c.hw + radius, ez = c.hd + radius;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        let nx = lx, nz = lz;
        if (ex - Math.abs(lx) < ez - Math.abs(lz)) nx = Math.sign(lx) * ex; else nz = Math.sign(lz) * ez;
        pos.x = c.x + nx * cs + nz * sn; pos.z = c.z - nx * sn + nz * cs;
      }
    }
  }
}
// push out along the way from the middle until the body (centre and four points round it) no longer
// stands against a wall of the surface higher than a step
function resolveSurf(c, pos, radius, y, height) {
  if (Math.hypot(pos.x - c.x, pos.z - c.z) > c.r + radius || y > c.peakY - STEP_UP + 0.01) return;
  if (c.bottom !== undefined && y + height < c.bottom) return;
  const blocked = (x, z) => { const lim = y + STEP_UP; const R = radius * 0.8; return surfTop(c, x, z) > lim || surfTop(c, x + R, z) > lim || surfTop(c, x - R, z) > lim || surfTop(c, x, z + R) > lim || surfTop(c, x, z - R) > lim; };
  if (!blocked(pos.x, pos.z)) return;
  let dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz);
  if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
  dx /= d; dz /= d;
  for (let s = 0.05; s <= c.r * 2 + radius; s += 0.05) { const x = pos.x + dx * s, z = pos.z + dz * s; if (!blocked(x, z)) { pos.x = x; pos.z = z; return; } }
}
const GROUND = { c: null };
function groundAt(x, z, y = 1e9) {
  let h = getHeight(x, z); GROUND.c = null;
  for (const c of collidersNear(x, z)) {
    const top = topAt(c, x, z); if (top === undefined) continue;
    if (top > h && y >= top - STEP_UP && insideFoot(c, x, z, -0.02)) { h = top; GROUND.c = c; }
  }
  return h;
}
// does a segment from a to b hit a solid? (camera)
function solidAtPoint(p) {
  for (const c of collidersNear(p.x, p.z)) {
    const top = topAt(c, p.x, p.z); if (top !== undefined && p.y > top) continue;
    const bottom = c.peak !== undefined ? c.base : c.bottom; if (bottom !== undefined && p.y < bottom) continue;
    if (top === undefined && !c.tall) continue;
    if (insideFoot(c, p.x, p.z, 0.25)) return true;
  }
  return false;
}

const EXCL = [];
function excluded(x, z) { for (const e of EXCL) if ((x - e.x) ** 2 + (z - e.z) ** 2 < e.r * e.r) return true; return false; }

// ---------- scatter vegetation into chunked instanced meshes ----------
const CH = 200, NCH = WORLD / CH;
const chunkMeshes = [];
const TRAMPOLINES = [];
function scatterNature(progress) {
  const R = mulberry32(777); const r = () => R();
  const two = (k, s, extra) => [makeTree(k, 0, s), makeTree(k, 1, s)];
  const types = {
    oak: { geos: two('oak', 11), alt: two('oak', 12), col: 0.6 },
    blossom: { geos: two('blossom', 21), col: 0.55 },
    sakura: { geos: two('sakura', 23), alt: two('sakura', 24), col: 0.75 },
    amber: { geos: two('amber', 31), alt: two('amber', 32), col: 0.6 },
    pine: { geos: two('pine', 41), col: 0.55 },
    gloom: { geos: two('gloom', 51), col: 0.6 },
    charred: { geos: two('charred', 53), col: 0.6 },
    dead: { geos: two('dead', 54), col: 0.55 },
    mushroom: { geos: two('mushroom', 61), alt: two('mushroom', 62), col: 0 },
    birch: { geos: two('birch', 71), col: 0.4 },
    cactus: { geos: two('cactus', 75), alt: two('cactus', 76), col: 0.45 },
    palm: { geos: two('palm', 77), alt: two('palm', 78), col: 0.45 },
    coral: { geos: two('coral', 79), alt: two('coral', 80), col: 0 },
    rock: { geos: [makeRock(0, 81), makeRock(1, 81)], col: 0 },
    frostrock: { geos: [makeRock(0, 82, 'frost'), makeRock(1, 82, 'frost')], col: 0 },
    marshrock: { geos: [makeRock(0, 83, 'marsh'), makeRock(1, 83, 'marsh')], col: 0 },
    sandrock: { geos: [makeRock(0, 84, 'sand'), makeRock(1, 84, 'sand')], col: 0 },
    ashrock: { geos: [makeRock(0, 85, 'ash'), makeRock(1, 85, 'ash')], col: 0 },
    crystal: { geos: [makeCrystal(0, 91, 'blue'), makeCrystal(1, 91, 'blue')], col: 0 },
    vcrystal: { geos: [makeCrystal(0, 92, 'violet'), makeCrystal(1, 92, 'violet')], col: 0 },
    ecrystal: { geos: [makeCrystal(0, 93, 'ember'), makeCrystal(1, 93, 'ember')], col: 0 },
    scrystal: { geos: [makeCrystal(0, 94, 'sun'), makeCrystal(1, 94, 'sun')], col: 0 },
    bushG: { geos: [makeBush(0, 101, [col(0x2f5a1a), col(0x6a9a2a)]), makeBush(1, 101, [col(0x2f5a1a), col(0x6a9a2a)])], col: 0 },
    bushA: { geos: [makeBush(0, 102, [col(0xa04a14), col(0xe0902a)]), makeBush(1, 102, [col(0xa04a14), col(0xe0902a)])], col: 0 },
    bushM: { geos: [makeBush(0, 103, [col(0x1a3a3a), col(0x4a3a6a)]), makeBush(1, 103, [col(0x1a3a3a), col(0x4a3a6a)])], col: 0 },
    bushP: { geos: [makeBush(0, 104, [col(0xd86a9a), col(0xffc0dc)]), makeBush(1, 104, [col(0xd86a9a), col(0xffc0dc)])], col: 0 },
  };
  const buckets = {};
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), p = new V3(), n = new V3();
  const put = (type, x, y, z, scale, tilt = 0.05, variant = 0) => {
    const ci = Math.floor((x + HALF) / CH), cj = Math.floor((z + HALF) / CH);
    if (ci < 0 || cj < 0 || ci >= NCH || cj >= NCH) return;
    const T = types[type];
    const key = type + '|' + variant; (buckets[key] ||= {});
    const ck = ci * NCH + cj; (buckets[key][ck] ||= []);
    q.setFromEuler(_e.set(rr(-tilt, tilt), rand() * TAU, rr(-tilt, tilt)));
    m.compose(p.set(x, y, z), q, s.set(scale, scale, scale));
    if (type !== 'coral') settleMatrix(((variant === 1 && T.alt) ? T.alt : T.geos)[0], m);
    const entry = { m: m.clone(), coll: null };
    buckets[key][ck].push(entry);
    if (T.col > 0) entry.coll = addCollider({ x, z, r: T.col * scale, tall: true });
    else if ((type.includes('rock') || type.includes('crystal')) && scale > 0.7) entry.coll = surfCollider(((variant === 1 && T.alt) ? T.alt : T.geos)[0], entry.m);
    else if (type === 'mushroom') {
      const meta = ((variant === 1 && T.alt) ? T.alt : T.geos)[0].userData.meta;
      const cp = new V3(meta.capX, meta.capTop, meta.capZ).applyMatrix4(entry.m);
      addCollider({ x, z, r: 0.8 * scale, tall: true, top: cp.y - 1.2 });
      entry.coll = surfCollider(((variant === 1 && T.alt) ? T.alt : T.geos)[0], entry.m, { bottom: y + (meta.capBottom - 0.4) * scale, bounce: 1 });
      TRAMPOLINES.push(entry.coll);
    }
  };
  const STEP = 7;
  let rowCount = 0;
  for (let gz = -HALF + 10; gz < HALF - 10; gz += STEP) {
    for (let gx = -HALF + 10; gx < HALF - 10; gx += STEP) {
      const x = gx + rr(0, STEP), z = gz + rr(0, STEP);
      const h = getHeight(x, z);
      if (excluded(x, z)) continue;
      const B = biome(x, z);
      if (h < 1.0) { // under water: coral gardens in the lagoon and shallows
        if (h < -0.8 && h > -7 && (B.lagoon > 0.4 || B.coast > 0.5) && r() < 0.16) put('coral', x, h - 0.1, z, rr(0.8, 1.8), 0.2, r() < 0.5 ? 0 : 1);
        continue;
      }
      if (lavaAt(x, z) > 0.05) continue;
      getNormal(x, z, n);
      if (pathDist(x, z) < 5) continue;
      const dv = Math.hypot(x - VILLAGE.x, z - VILLAGE.y), dt = Math.hypot(x - TREE_POS.x, z - TREE_POS.y);
      if (dv < 62 || dt < 45) continue;
      const forest = fbm(x * 0.006 + 20, z * 0.006 - 13, 3);
      const u = r(); const flat = n.y > 0.8;
      if (flat && h < 170) {
        let placed = true;
        if (B.meadow > 0.5) { const dens = forest > 0.12 ? 0.32 : 0.025; if (u < dens) put(dv < 150 || dt < 140 ? (r() < 0.6 ? 'blossom' : 'oak') : (r() < 0.12 ? 'blossom' : 'oak'), x, h, z, rr(0.85, 1.35), 0.05, r() < 0.5 ? 0 : 1); else placed = false; }
        else if (B.autumn > 0.5) { if (u < (forest > 0 ? 0.45 : 0.06)) put('amber', x, h, z, rr(0.9, 1.5), 0.05, r() < 0.5 ? 0 : 1); else placed = false; }
        else if (B.bloom > 0.5) { if (u < (forest > -0.05 ? 0.3 : 0.05)) put('sakura', x, h, z, rr(0.9, 1.4), 0.05, r() < 0.5 ? 0 : 1); else placed = false; }
        else if (B.marsh > 0.5) { if (u < 0.08) put('gloom', x, h, z, rr(0.9, 1.4), 0.15); else if (u < 0.15 && h > 1.5) put('mushroom', x, h, z, rr(0.7, 1.4), 0.08, r() < 0.5 ? 0 : 1); else placed = false; }
        else if (B.frost > 0.5) { if (u < (forest > -0.1 ? 0.42 : 0.08) && h < 140) put('pine', x, h, z, rr(0.8, 1.4), 0.03); else placed = false; }
        else if (B.volcanic > 0.5) { if (u < (forest > 0 ? 0.12 : 0.03)) put('charred', x, h, z, rr(0.9, 1.4), 0.1); else placed = false; }
        else if (B.desert > 0.5) { if (u < 0.025) put('cactus', x, h, z, rr(0.8, 1.4), 0.04, r() < 0.5 ? 0 : 1); else if (u < 0.032) put('dead', x, h, z, rr(0.8, 1.2), 0.1); else placed = false; }
        else if (B.lagoon > 0.4) { if (u < 0.14 && h > 1.2) put('palm', x, h, z, rr(0.9, 1.3), 0.05, r() < 0.5 ? 0 : 1); else placed = false; }
        else if (B.coast > 0.5) { if (u < 0.05 && h > 3) put(h < 8 ? 'palm' : 'birch', x, h, z, rr(0.9, 1.3), 0.06); else placed = false; }
        else placed = false;
        if (placed) continue;
      }
      const u2 = r();
      const rockKind = B.frost > 0.5 ? 'frostrock' : B.marsh > 0.5 ? 'marshrock' : B.desert > 0.5 ? 'sandrock' : B.volcanic > 0.5 ? 'ashrock' : 'rock';
      if (u2 < (flat ? 0.06 : 0.22)) put(rockKind, x, h - 0.3, z, rr(0.6, 2.4) * (flat ? 1 : 1.6), 0.4);
      else if (u2 < 0.085 && ((B.frost > 0.5 && h > 30) || B.marsh > 0.6 || B.volcanic > 0.5 || B.desert > 0.6)) put(B.frost > 0.5 ? 'crystal' : B.volcanic > 0.5 ? 'ecrystal' : B.desert > 0.5 ? 'scrystal' : 'vcrystal', x, h - 0.2, z, rr(0.7, 1.6), 0.3);
      else if (u2 < 0.2 && flat && B.frost < 0.5 && B.coast < 0.6 && B.desert < 0.5 && B.volcanic < 0.5) put(B.autumn > 0.5 ? 'bushA' : B.marsh > 0.5 ? 'bushM' : B.bloom > 0.5 ? 'bushP' : 'bushG', x, h - 0.2, z, rr(0.7, 1.4), 0.1);
    }
    if (++rowCount % 20 === 0 && progress) progress(rowCount * STEP / WORLD);
  }
  // a few giant mushrooms just outside Hearthmere so the trampoline is found early
  for (const [x, z] of [[-78, 112], [-88, 128], [-70, 136]]) put('mushroom', x, getHeight(x, z), z, 1.1, 0.02, 0);
  const tint = new THREE.Color();
  for (const [key, chunks] of Object.entries(buckets)) {
    const [type, variant] = key.split('|');
    const T = types[type]; const geos = (+variant === 1 && T.alt) ? T.alt : T.geos;
    for (const [ck, entries] of Object.entries(chunks)) {
      const ci = Math.floor(ck / NCH), cj = ck % NCH;
      const hi = new THREE.InstancedMesh(geos[0], natureMat, entries.length);
      const lo = new THREE.InstancedMesh(geos[1], natureMat, entries.length);
      entries.forEach((e, i) => {
        hi.setMatrixAt(i, e.m); lo.setMatrixAt(i, e.m);
        tint.setRGB(1, 1, 1).multiplyScalar(rr(0.82, 1.12)); tint.r *= rr(0.94, 1.06); tint.b *= rr(0.94, 1.06);
        hi.setColorAt(i, tint); lo.setColorAt(i, tint);
        if (e.coll && e.coll.bounce) e.coll.inst = { hi, lo, i, m: e.m };
      });
      hi.castShadow = type !== 'coral'; hi.receiveShadow = true;
      hi.computeBoundingSphere(); lo.computeBoundingSphere();
      scene.add(hi, lo);
      chunkMeshes.push({ x: -HALF + (ci + 0.5) * CH, z: -HALF + (cj + 0.5) * CH, hi, lo, small: type.startsWith('bush') || type.includes('rock') || type.includes('crystal') || type === 'coral' });
    }
  }
}
function squashTrampoline(c) {
  if (!c.inst) return;
  const { hi, lo, i, m } = c.inst; let t = 0;
  const mm = new THREE.Matrix4(), pos = new V3(), q = new THREE.Quaternion(), sc = new V3();
  m.decompose(pos, q, sc);
  const step = (dt) => {
    t += dt; const k = t < 0.5 ? 1 - Math.sin(t / 0.5 * Math.PI) * 0.18 * Math.exp(-t * 3) : 1;
    mm.compose(pos, q, new V3(sc.x * (2 - k) * 0.5 + sc.x * 0.5, sc.y * k, sc.z * (2 - k) * 0.5 + sc.z * 0.5));
    hi.setMatrixAt(i, mm); lo.setMatrixAt(i, mm); hi.instanceMatrix.needsUpdate = lo.instanceMatrix.needsUpdate = true;
    return t < 0.5;
  };
  DYN_ONCE.push(step);
}
const DYN_ONCE = [];
function updateChunks(camPos) {
  for (const c of chunkMeshes) {
    const d = Math.hypot(camPos.x - c.x, camPos.z - c.z);
    const near = d < (c.small ? 230 : 290);
    c.hi.visible = near;
    c.lo.visible = !near && d < (c.small ? Q.treeFar * 0.5 : Q.treeFar);
  }
}

// ---------- grass ----------
let grass, flowers;
function bladeGeo() {
  const g = new THREE.BufferGeometry();
  const P = [-0.5, 0, 0, 0.5, 0, 0, -0.42, 0.33, 0, 0.42, 0.33, 0, -0.28, 0.66, 0, 0.28, 0.66, 0, 0, 1, 0];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 2 ? 1 : 0), 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  return g;
}
const GRASS_PATCH = 110;
function makeGrass(count, isFlower, env) {
  env = env || { heightTex, grassTex, biomeTex, biomeTex2, glsl: TERRAIN_GLSL, target: scene };
  const base = isFlower ? flowerGeo() : bladeGeo();
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.normal = base.attributes.normal;
  if (base.attributes.color) g.attributes.color = base.attributes.color;
  const off = new Float32Array(count * 2), rnd = new Float32Array(count * 4);
  const patch = isFlower ? 80 : GRASS_PATCH;
  for (let i = 0; i < count; i++) {
    off[i * 2] = (Math.random() - 0.5) * patch; off[i * 2 + 1] = (Math.random() - 0.5) * patch;
    rnd[i * 4] = Math.random(); rnd[i * 4 + 1] = Math.random(); rnd[i * 4 + 2] = Math.random(); rnd[i * 4 + 3] = Math.random();
  }
  g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 2));
  g.setAttribute('aRand', new THREE.InstancedBufferAttribute(rnd, 4));
  g.instanceCount = count;
  const mat = atmos(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: THREE.DoubleSide, vertexColors: !!isFlower }), {
    uniforms: { uHeightTex: { value: env.heightTex }, uGrassTex: { value: env.grassTex }, uBiomeTex: { value: env.biomeTex }, uBiomeTex2: { value: env.biomeTex2 }, uPatch: { value: patch } },
    vHead: `attribute vec2 aOffset; attribute vec4 aRand; uniform sampler2D uGrassTex; uniform sampler2D uBiomeTex; uniform sampler2D uBiomeTex2; uniform float uPatch;
      varying vec3 vGCol; varying float vTip; varying float vFGlow;
      ${env.glsl}`,
    vNormal: `vec3 objectNormal = vec3(0.,1.,0.);`,
    vBegin: `
      vec2 rel = mod(aOffset - uPlayer.xz + uPatch*0.5, uPatch) - uPatch*0.5;
      vec2 wxz = uPlayer.xz + rel;
      float dist = length(rel);
      vec4 gt = texture2D(uGrassTex, worldUV(wxz));
      vec4 bt = texture2D(uBiomeTex, worldUV(wxz));
      vec4 bt2 = texture2D(uBiomeTex2, worldUV(wxz));
      float dens = gt.a;
      float marshT = bt.b, frostT = bt.a, autT = bt.g, desT = bt2.r, volT = bt2.g, bloomT = bt2.b;
      float keep = step(aRand.w, dens * ${isFlower ? '0.9' : '1.05'});
      ${isFlower ? 'keep *= step(0.55 + marshT*0.25 - bloomT*0.3, aw_noise(wxz*0.045) + aRand.z*0.25) * (1.0 - step(0.5, desT + volT));' : ''}
      float fade = 1.0 - smoothstep(uPatch*0.32, uPatch*0.5, dist);
      float hs = ${isFlower ? '(0.3 + aRand.y*0.22)' : '(0.35 + aRand.y*0.6) * (0.55 + 0.45*dens) * (1.0 + marshT*0.45 - autT*0.1 - frostT*0.4 - desT*0.3)'} * keep * fade;
      float ang = aRand.x * 6.2831;
      vec3 p = position;
      ${isFlower ? 'p *= hs;' : 'p.x *= (0.11 + 0.08*aRand.z) * (0.6 + 0.4*fade); p.y *= hs;'}
      float ca = cos(ang), sa = sin(ang);
      p = vec3(p.x*ca - p.z*sa, p.y, p.x*sa + p.z*ca);
      float hy = position.y;
      float gust = aw_noise(wxz*0.035 + vec2(uTime*0.35, uTime*0.12));
      float wv = (sin(uTime*2.1 + wxz.x*0.21 + wxz.y*0.13)*0.35 + gust*1.1) * uWind;
      vec2 windDir = normalize(vec2(1.0, 0.45));
      vec2 away = wxz - uPlayer.xz; float pd = length(away);
      vec2 push = pd > 0.01 ? away/pd * (1.0 - smoothstep(0.3, 1.8, pd)) * 0.9 : vec2(0.);
      vec2 bend = windDir * wv * 0.45 + push + vec2(aRand.z-0.5, aRand.y-0.5)*0.35;
      float curve = hy*hy;
      p.xz += bend * curve * hs;
      p.y -= length(bend) * curve * hs * 0.25;
      transformed = vec3(wxz.x + p.x, terrainH(wxz) - 0.05 + p.y, wxz.y + p.z);
      vec3 gc = gt.rgb * gt.rgb;
      ${isFlower ? `
        vec3 fc = aRand.z < 0.33 ? vec3(1.0,0.95,0.85) : aRand.z < 0.6 ? vec3(1.0,0.75,0.2) : aRand.z < 0.8 ? vec3(0.45,0.55,1.0) : vec3(1.0,0.45,0.7);
        fc = mix(fc, vec3(1.0,0.45,0.1), autT*0.8);
        fc = mix(fc, vec3(0.35,1.0,0.95), marshT);
        fc = mix(fc, vec3(0.75,0.85,1.0), frostT);
        fc = mix(fc, aRand.y < 0.6 ? vec3(1.0,0.55,0.75) : vec3(1.0,0.92,0.96), bloomT);
        vGCol = mix(gc*0.6, fc, color.r);
        vFGlow = color.r * (0.03 + marshT*0.22);
      ` : `
        vGCol = gc * mix(0.38, 1.25, hy) * (0.85 + 0.3*aRand.z);
        vGCol = mix(vGCol, vGCol*vec3(1.15,1.05,0.7), smoothstep(0.6,1.0,gust)*hy*0.5);
        vGCol = mix(vGCol, vec3(0.85,0.7,0.35)*mix(0.5,1.1,hy), desT*0.8);
        vFGlow = 0.0;
      `}
      vTip = hy;`,
    fHead: `varying vec3 vGCol; varying float vTip; varying float vFGlow;`,
    fColor: `diffuseColor.rgb = vGCol;`,
    fNormal: `normal = normalize(vNormal);`,
    fEmissive: `
      vec3 vd = normalize(vWPos - cameraPosition);
      float tr = pow(max(dot(vd, uSunDir), 0.0), 3.0) * vTip;
      totalEmissiveRadiance += vGCol * uSunCol * tr * 0.55 * (1.0 - uNight) + vGCol * vFGlow * uGlow;`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.receiveShadow = true;
  env.target.add(mesh);
  return mesh;
}
function flowerGeo() {
  const P = [], C = [], I = [];
  const add = (x, y, z, c) => { P.push(x, y, z); C.push(c, 0, 0); return P.length / 3 - 1; };
  const a = add(-0.02, 0, 0, 0), b = add(0.02, 0, 0, 0), c = add(0.02, 0.8, 0, 0), d = add(-0.02, 0.8, 0, 0);
  I.push(a, b, c, a, c, d);
  for (let k = 0; k < 5; k++) { // five-petal star head
    const a0 = k / 5 * TAU, a1 = a0 + TAU / 10, a2 = a0 + TAU / 5;
    const ctr = add(0, 0.86, 0, 1);
    const p0 = add(Math.cos(a0) * 0.06, 0.86, Math.sin(a0) * 0.06, 1), p1 = add(Math.cos(a1) * 0.2, 0.9, Math.sin(a1) * 0.2, 1), p2 = add(Math.cos(a2) * 0.06, 0.86, Math.sin(a2) * 0.06, 1);
    I.push(ctr, p1, p0, ctr, p2, p1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.setIndex(I);
  return g;
}
function applyGrassQuality() {
  if (grass) grass.geometry.instanceCount = Math.min(Q.grass, grass.geometry.attributes.aOffset.count);
  if (flowers) flowers.geometry.instanceCount = Math.min(Q.flowers, flowers.geometry.attributes.aOffset.count);
  if (typeof BLISS !== 'undefined' && BLISS.grass) { BLISS.grass.geometry.instanceCount = Math.min(Q.grass, BLISS.grass.geometry.attributes.aOffset.count); BLISS.flowers.geometry.instanceCount = Math.min(Q.flowers, BLISS.flowers.geometry.attributes.aOffset.count); }
}
function buildGrass() { grass = makeGrass(150000, false); flowers = makeGrass(12000, true); applyGrassQuality(); }

// ---------- ambient motes: pollen, fireflies, embers, petals ----------
let motes;
function buildMotes() {
  const N = 1600; const g = new THREE.BufferGeometry();
  const p = new Float32Array(N * 3), r = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { p[i * 3] = (Math.random() - 0.5) * 120; p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = (Math.random() - 0.5) * 120; r.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aRand', new THREE.BufferAttribute(r, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uHeightTex: { value: heightTex }, uBiomeTex: { value: biomeTex }, uBiomeTex2: { value: biomeTex2 }, uScale: { value: innerHeight } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform vec3 uPlayer; uniform float uNight; uniform float uScale; uniform sampler2D uBiomeTex; uniform sampler2D uBiomeTex2; attribute vec4 aRand; varying vec3 vCol; varying float vA;
      ${GLSL_NOISE} ${TERRAIN_GLSL}
      void main(){
        float P = 120.;
        vec4 b2 = texture2D(uBiomeTex2, worldUV(uPlayer.xz));
        float ember = b2.g, petal = b2.b;
        float rise = uTime * (0.4 + ember*2.5) * (aRand.y - 0.2*petal);
        vec2 rel = mod(position.xz - uPlayer.xz + P*0.5 + vec2(sin(uTime*0.1+aRand.x*6.)*3. + uTime*petal*1.5, uTime*0.4*(aRand.y-0.5)), P) - P*0.5;
        vec2 xz = uPlayer.xz + rel;
        float th = max(terrainH(xz), 0.0);
        float y = th + 0.6 + mod(aRand.z * 7.0 + rise, 9.0) + sin(uTime*(0.5+aRand.w) + aRand.x*20.)*0.8;
        vec3 wp = vec3(xz.x + sin(uTime*0.7 + aRand.y*30.)*0.6, y, xz.y + cos(uTime*0.6 + aRand.z*30.)*0.6);
        vec4 bt = texture2D(uBiomeTex, worldUV(xz));
        vec4 mv = viewMatrix * vec4(wp, 1.);
        gl_Position = projectionMatrix * mv;
        float blink = uNight > 0.3 ? smoothstep(0.3, 1.0, sin(uTime*(1.2+aRand.w*2.) + aRand.x*40.)) : 1.0;
        vec3 day = mix(vec3(1.0,0.85,0.55), vec3(1.0,0.6,0.25), bt.g);
        vec3 night = mix(vec3(0.75,1.0,0.35), vec3(0.3,0.9,1.0), bt.b + bt.a);
        vCol = mix(day * 0.9, night * 3.0, uNight) * blink;
        vCol = mix(vCol, vec3(4.0,1.4,0.3), ember);
        vCol = mix(vCol, vec3(1.6,0.7,1.0), petal*0.8);
        float d = length(rel);
        vA = (1.0 - smoothstep(30., 58., d)) * mix(0.35, 1.0, max(uNight, max(ember, petal*0.8))) * step(0.0, terrainH(xz) + 0.5);
        gl_PointSize = (mix(1.6, 3.2, aRand.w) * (uNight > 0.3 ? 1.4 : 1.0) * (1.0 + petal*1.2)) * uScale / max(-mv.z, 1.0) * 0.06;
      }`,
    fragmentShader: `varying vec3 vCol; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vCol * a * vA, 1.0); }`,
  });
  motes = new THREE.Points(g, mat); motes.frustumCulled = false;
  scene.add(motes);
}

// ---------- particle FX ----------
class Particles {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.baseCol = new Float32Array(max * 3); this.baseSize = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: innerHeight } },
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 aCol; attribute float aSize; uniform float uScale; varying vec4 vCol;
        void main(){ vCol = aCol; vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / max(-mv.z, 0.5); }`,
      fragmentShader: additive
        ? `varying vec4 vCol; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d); a *= a; gl_FragColor = vec4(vCol.rgb * a * vCol.a, 1.); }`
        : `varying vec4 vCol; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.1,d); gl_FragColor = vec4(vCol.rgb, a * vCol.a); }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 8;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, c, size, life, grav = 0, drag = 0.5) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3);
    this.baseCol.set([c.r, c.g, c.b], i * 3); this.baseSize[i] = size;
    this.life[i] = life; this.maxLife[i] = life; this.grav[i] = grav; this.drag[i] = drag;
  }
  burst(p, count, c, speed, size, life, grav = 0, up = 0) {
    for (let i = 0; i < count; i++) {
      const v = new V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      this.spawn(p.x, p.y, p.z, v.x, v.y + up, v.z, c, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), grav);
    }
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const last = --this.n;
        if (i !== last) {
          for (const [arr, s] of [[this.pos, 3], [this.vel, 3], [this.baseCol, 3]]) arr.copyWithin(i * s, last * s, last * s + s);
          this.life[i] = this.life[last]; this.maxLife[i] = this.maxLife[last]; this.grav[i] = this.grav[last]; this.drag[i] = this.drag[last]; this.baseSize[i] = this.baseSize[last];
        }
        continue;
      }
      const k = i * 3, dr = Math.exp(-this.drag[i] * dt);
      this.vel[k] *= dr; this.vel[k + 1] = this.vel[k + 1] * dr - this.grav[i] * dt; this.vel[k + 2] *= dr;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      const t = this.life[i] / this.maxLife[i];
      const a = Math.min(1, t * 2.5) * Math.min(1, (1 - t) * 8 + 0.2);
      this.col[i * 4] = this.baseCol[k]; this.col[i * 4 + 1] = this.baseCol[k + 1]; this.col[i * 4 + 2] = this.baseCol[k + 2]; this.col[i * 4 + 3] = a;
      this.size[i] = this.baseSize[i] * (0.5 + 0.5 * t);
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aCol.needsUpdate = true; this.geo.attributes.aSize.needsUpdate = true;
  }
}
let sparks, smoke;

// ripple rings on the water surface
const RIPPLES = [];
const rippleGeo = new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2);
function ripple(x, z, size = 1, life = 1.2) {
  let r = RIPPLES.find(r => r.t >= r.life);
  if (!r) { if (RIPPLES.length > 40) return; r = { m: new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 })) }; r.m.renderOrder = 7; scene.add(r.m); RIPPLES.push(r); }
  r.t = 0; r.life = life; r.size = size; r.m.position.set(x, waveHeight(x, z, U.uTime.value) + 0.06, z); r.m.visible = true;
}
function updateRipples(dt) {
  for (const r of RIPPLES) { if (r.t >= r.life) { r.m.visible = false; continue; } r.t += dt; const k = r.t / r.life; r.m.scale.setScalar(0.3 + k * 1.3 * r.size); r.m.material.opacity = (1 - k) * (1 - k) * 0.32; }
}
