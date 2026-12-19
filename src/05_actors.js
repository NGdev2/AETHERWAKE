/* =========================================================================
   Actors: anime-styled explorers & folk (toon shading, ink outlines,
   painted faces, styled hair), mounts, wild creatures, the Hollow
   ========================================================================= */
const _mats = new Map();
function M(hex, o = {}) { // simple materials for non-character props, glows and Hollow ink
  const key = hex + JSON.stringify(o);
  if (_mats.has(key)) return _mats.get(key);
  let m;
  if (o.glow) m = atmos(new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(o.glow), transparent: !!o.opacity, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: !o.opacity }));
  else if (o.ink) m = atmos(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.1, side: o.side ?? THREE.FrontSide }), {
    fEmissive: `{ float rim = 1.0 - abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += vec3(${o.ink}) * pow(rim, 2.5) * 1.6; }` });
  else m = atmos(new THREE.MeshStandardMaterial({ color: hex, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide, transparent: !!o.opacity, opacity: o.opacity ?? 1 }));
  _mats.set(key, m); return m;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; if (parent) parent.add(m); return m; }
function pivot(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
const capsule = (r, l, s = 8) => new THREE.CapsuleGeometry(r, l, 4, s);

// ---------- toon look ----------
const TOON_RAMP = (() => { const t = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const RIM = `{ float rim = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0); totalEmissiveRadiance += diffuseColor.rgb * pow(rim, 3.0) * (0.25 + uSunCol*0.35) * (1.0 - uNight*0.5); }`;
const toonVC = atmos(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON_RAMP }), { fEmissive: RIM });
const toonVC2 = atmos(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON_RAMP, side: THREE.DoubleSide }), { fEmissive: RIM });
const outlineMat = atmos(new THREE.MeshBasicMaterial({ color: 0x1c1424, side: THREE.BackSide }), { vBegin: 'transformed += normal * 0.011;' });
const outlineMatThin = atmos(new THREE.MeshBasicMaterial({ color: 0x2a1c2a, side: THREE.BackSide }), { vBegin: 'transformed += normal * 0.0045;' });
const outlineMatBig = atmos(new THREE.MeshBasicMaterial({ color: 0x1c1424, side: THREE.BackSide }), { vBegin: 'transformed += normal * 0.035;' });

// Part: merges every piece attached to one bone into one vertex-coloured toon mesh (+ ink outline)
class Part {
  constructor(bone, rig) { this.bone = bone; this.rig = rig; this.a = []; this.b = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    if (o.s) geo.scale(o.s[0], o.s[1], o.s[2]);
    if (o.rx || o.ry || o.rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)));
    geo.translate(x, y, z);
    const g = prepGeo(geo, col(color));
    if (o.grad) paintGeo(g, (px, py) => new THREE.Color(color).lerp(new THREE.Color(o.grad[0]), clamp((py - o.grad[1]) / o.grad[2])));
    (o.double ? this.b : this.a).push(g);
    return this;
  }
  build(shadow = true, big = false) {
    for (const [list, mat] of [[this.a, toonVC], [this.b, toonVC2]]) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeos(list), mat); m.castShadow = shadow; this.bone.add(m);
      const o = new THREE.Mesh(m.geometry, big === 'thin' ? outlineMatThin : big ? outlineMatBig : outlineMat); o.castShadow = false; m.add(o);
      if (this.rig) (this.rig.outlines ||= []).push(o);
    }
    return this;
  }
}

// ---------- living faces ----------
// The face is drawn by a shader on a thin shell in front of the head, not painted into a texture:
// crisp at any distance, and every part of it moves. Each character has its own handful of
// numbers (lids, gaze, mouth, brows, cheeks) that blink(), talk and moods drive every frame.
// Coordinates are angles on the head: X across (radians from the nose), Y down from the eye line.
const FACE_GLSL = /* glsl */`
  uniform vec3 uEye, uInk, uBrow;
  uniform vec4 uShape;   // x: eye spacing, y: eye half-width, z: eye half-height, w: blush
  uniform vec4 uLids;    // x: blink (0 open, 1 shut), y: lower lid / squint, z: happy-closed, w: fierce brows
  uniform vec4 uMouth;   // x: open, y: smile (-1 frown .. 1 grin), z: width, w: brow raise
  uniform vec2 uGaze;
  varying vec3 vFacePos;
  float aaStep(float e, float v) { float w = fwidth(v) * 0.75; return smoothstep(e - w, e + w, v); }
  float band(float d, float hw0) { float w = fwidth(d) * 0.75 + 1e-5; return 1.0 - smoothstep(hw0 - w, hw0 + w, abs(d)); }
  // the upper lid: an arch over the open eye that sweeps down and turns into a happy curve when shut
  float lidY(float x, float blink, float happy) {
    float arch = -sqrt(max(0.0, 1.0 - x * x)) * 1.02;
    float shut = mix(0.18 - 0.05 * x * x, 0.62 - 0.62 * sqrt(max(0.0, 1.0 - x * x)) + 0.12, happy);
    return mix(arch, shut, blink);
  }
  vec4 drawFace() {
    vec3 n = normalize(vFacePos);
    vec2 P = vec2(atan(n.x, n.z), acos(clamp(n.y, -1.0, 1.0)) - 1.656);
    vec3 col = vec3(0.0); float a = 0.0;
    #define PAINT(c, m) { float _m = clamp(m, 0.0, 1.0); col = mix(col, c, _m); a = max(a, _m); }
    // cheeks
    if (uShape.w > 0.0) for (int k = 0; k < 2; k++) {
      float s = k == 0 ? -1.0 : 1.0; float d = length((P - vec2(s * (uShape.x + 0.11), 0.24)) / vec2(0.15, 0.09));
      float m = (1.0 - smoothstep(0.0, 1.0, d)) * 0.42 * uShape.w; col = mix(col, vec3(1.0, 0.47, 0.55), m / max(a + m, 1e-3)); a = max(a, m);
    }
    for (int k = 0; k < 2; k++) {
      float s = k == 0 ? -1.0 : 1.0;
      vec2 q = (P - vec2(s * uShape.x, 0.0)) / uShape.yz;
      q.x *= s;                                     // +x is always the outer corner
      float e = length(q);
      float blink = uLids.x, happy = uLids.z;
      float top = lidY(q.x, blink, happy);
      float bottom = mix(1.0, 0.55, uLids.y) * sqrt(max(0.0, 1.0 - q.x * q.x));
      float inside = (1.0 - aaStep(1.0, e)) * aaStep(top, q.y) * (1.0 - aaStep(bottom, q.y));
      if (inside > 0.0) {
        vec3 c = vec3(0.985, 0.98, 0.97);
        vec2 g = q - vec2(uGaze.x * 0.32 * s, uGaze.y * 0.22 + 0.06);
        vec2 gi = g / vec2(0.8, 0.86);
        float iris = 1.0 - aaStep(1.0, length(gi));
        vec3 ic = mix(uEye * 0.32, uEye, smoothstep(-0.9, 0.2, gi.y)); ic = mix(ic, uEye * 1.35 + 0.18, smoothstep(0.35, 0.95, gi.y));
        ic *= 0.85 + 0.15 * sin(atan(gi.y, gi.x) * 9.0) * smoothstep(0.3, 0.9, length(gi));   // fibres
        c = mix(c, ic, iris);
        c = mix(c, uEye * 0.18, 1.0 - aaStep(1.0, length(g / vec2(0.36, 0.44))));            // pupil
        c = mix(c, vec3(1.0), 1.0 - aaStep(1.0, length((g - vec2(-0.3 * s, -0.36)) / vec2(0.24, 0.26))));
        c = mix(c, vec3(1.0), 1.0 - aaStep(1.0, length((g - vec2(0.28 * s, 0.4)) / 0.1)));
        c *= 1.0 - 0.28 * smoothstep(0.35, -0.2, q.y - top);                                   // lid shadow
        PAINT(c, inside);
      }
      // upper lash line, thick in the middle, with a flick at the outer corner
      float lx = clamp(q.x, -1.0, 1.0);
      float lash = band(q.y - lidY(lx, blink, happy), mix(0.16, 0.12, blink) * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - lx * lx * 0.8)))) * (1.0 - aaStep(1.06, abs(q.x)));
      float wing = band(q.y - (-0.55 - (q.x - 1.0) * 0.55 + blink * 0.9), 0.1) * aaStep(0.92, q.x) * (1.0 - aaStep(1.42, q.x));
      PAINT(uInk, max(lash, wing * (1.0 - happy * blink)));
      // lower lash, faint
      float low = band(q.y - bottom, 0.045) * aaStep(-0.55, q.x) * (1.0 - aaStep(0.8, q.x)) * (1.0 - blink * 0.8);
      PAINT(uInk * 1.2, low * 0.55);
      // brow
      float bx = q.x;
      float by = -1.62 - uMouth.w * 0.35 + 0.22 * bx * bx - 0.12 * bx + uLids.w * (0.42 - 0.3 * bx) + uLids.y * 0.15;
      float brow = band(q.y - by, 0.11 * (1.0 - 0.35 * smoothstep(0.2, 1.1, bx))) * aaStep(-0.8, bx) * (1.0 - aaStep(1.1, bx));
      PAINT(uBrow, brow);
    }
    // nose: a soft tick
    float nose = band(P.x - 0.012 + (P.y - 0.2) * 0.25, 0.004) * aaStep(0.18, P.y) * (1.0 - aaStep(0.235, P.y));
    PAINT(vec3(0.62, 0.36, 0.36), nose * 0.55);
    // mouth
    vec2 m = P - vec2(0.0, 0.272);
    float hw = uMouth.z * (0.9 + 0.25 * max(uMouth.y, 0.0));
    float curve = uMouth.y * 0.022 * (1.0 - (m.x / hw) * (m.x / hw));   // + : the middle dips, a smile
    if (uMouth.x > 0.02) {
      vec2 mo = (m - vec2(0.0, curve * 0.5 + uMouth.x * 0.012)) / vec2(hw * (0.7 + 0.25 * uMouth.x), 0.006 + uMouth.x * 0.05);
      float open = 1.0 - aaStep(1.0, length(mo));
      vec3 mc = mix(vec3(0.42, 0.08, 0.12), vec3(0.92, 0.42, 0.45), smoothstep(0.2, 0.9, mo.y));   // tongue below
      PAINT(mc, open);
      PAINT(uInk, band(length(mo) - 1.0, 0.09) * 0.9);
    } else {
      float line = band(m.y - curve, 0.0042) * (1.0 - aaStep(hw, abs(m.x)));
      PAINT(uInk, line);
    }
    return vec4(col, a);
  }`;
function faceShell(head, r, eye, rig, opts = {}) {
  const g = new THREE.SphereGeometry(r * 1.012, 32, 20, Math.PI / 2 - 0.95, 1.9, 1.0, 1.25);
  const px = 1.9 / 256, py = 1.25 / 160;   // the old painted layout, in pixels, converted to angles
  const u = {
    uEye: { value: new THREE.Color(eye) }, uInk: { value: new THREE.Color(opts.ink || 0x2a1a24) }, uBrow: { value: new THREE.Color(opts.brow || opts.ink || 0x2a1a24) },
    uShape: { value: new THREE.Vector4((opts.sep ?? 54) * px, (opts.ew ?? 19) * px, (opts.eh ?? 25) * py, opts.blush === false ? 0 : 1) },
    uLids: { value: new THREE.Vector4(0, 0, 0, opts.fierce ? 1 : 0) },
    uMouth: { value: new THREE.Vector4(0, opts.smile === false ? 0 : 0.7, 0.062, 0) },
    uGaze: { value: new THREE.Vector2() },
  };
  const mat = atmos(new THREE.MeshToonMaterial({ gradientMap: TOON_RAMP, transparent: true, depthWrite: false, alphaTest: 0.02 }), {
    uniforms: u,
    vHead: 'varying vec3 vFacePos;', vEnd: 'vFacePos = position;',
    fHead: FACE_GLSL, fColor: 'vec4 _face = drawFace(); diffuseColor = vec4(_face.rgb, _face.a * diffuseColor.a); if (diffuseColor.a < 0.02) discard;',
  });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 3; head.add(m);
  rig.face = { mat, u, base: { smile: opts.smile === false ? 0 : 0.7, fierce: opts.fierce ? 1 : 0 },
    next: 1 + Math.random() * 4, bl: 0, blT: -1, dbl: false, gaze: new THREE.Vector2(), gazeTo: new THREE.Vector2(), gazeT: 0,
    talk: 0, hurt: 0, fierce: 0, joy: 0, cur: { open: 0, smile: opts.smile === false ? 0 : 0.7, squint: 0, happy: 0, fierce: opts.fierce ? 1 : 0, raise: 0 } };
  return m;
}
// all the face's motion: blinks (sometimes twice), small glances, talking, and moods easing in and out
function blink(R, dt) {
  const f = R.face; if (!f || dt <= 0) return;
  const L = f.u.uLids.value, Mo = f.u.uMouth.value;
  f.next -= dt;
  if (f.next < 0 && f.blT < 0) { f.blT = 0; f.next = 2 + Math.random() * 4.5; f.dbl = Math.random() < 0.15; }
  if (f.blT >= 0) {
    f.blT += dt; const k = f.blT / 0.16;
    f.bl = k < 0.45 ? k / 0.45 : k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
    if (k >= 1) { f.bl = 0; f.blT = -1; if (f.dbl) { f.dbl = false; f.next = 0.1; } }
  }
  f.gazeT -= dt;
  if (f.gazeT <= 0) { f.gazeT = 0.7 + Math.random() * 2.6; f.gazeTo.set((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.5); if (Math.random() < 0.45) f.gazeTo.set(0, 0); }
  f.gaze.lerp(f.gazeTo, Math.min(1, dt * 18));
  f.u.uGaze.value.copy(f.gaze);
  // moods
  f.talk = Math.max(0, f.talk - dt); f.hurt = Math.max(0, f.hurt - dt); f.fierce = Math.max(0, f.fierce - dt);
  const hurt = f.hurt > 0 ? 1 : 0, fierce = Math.max(f.base.fierce, f.fierce > 0 ? 1 : 0), joy = f.joy || 0;
  const talkOpen = f.talk > 0 ? Math.max(0, Math.sin(f.talk * 17) * 0.5 + Math.sin(f.talk * 7.3) * 0.35 + 0.15) : 0;
  const want = {
    open: Math.max(talkOpen, hurt * 0.55, fierce * (f.fierce > 0 ? 0.3 : 0), joy * 0.4),
    smile: hurt ? -0.9 : fierce && f.fierce > 0 ? -0.3 : f.base.smile + joy * 0.5,
    squint: hurt * 0.75 + joy * 0.3, happy: 0, fierce: hurt ? 0.6 : fierce, raise: joy * 0.5 - hurt * 0.2,
  };
  const c = f.cur, k = Math.min(1, dt * 12);
  for (const key in want) c[key] += (want[key] - c[key]) * (key === 'open' ? Math.min(1, dt * 22) : k);
  L.set(Math.max(f.bl, hurt * 0.35, c.happy * 0.85), c.squint, c.happy > 0.4 ? 1 : c.happy * 2.5, c.fierce);
  Mo.set(c.open, c.smile, 0.07, c.raise);
}
function headGeo(r, chin = 0.25) {
  const g = new THREE.SphereGeometry(r, 22, 16); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r; if (y < 0) { const k = 1 + y * chin; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (1 + y * chin * 0.4)); } p.setY(i, p.getY(i) * 1.06); }
  g.computeVertexNormals(); return g;
}

// ---------- anime hair ----------
function buildHair(R, headPart, r, style, color, accent) {
  const H = new Part(R.head, R), c = color, sc = r / 0.118;
  R._hairPart = H;
  const cap = new THREE.SphereGeometry(r * 1.1, 20, 12, 0, TAU, 0, Math.PI * 0.56); cap.rotateX(-0.52); H.add(cap, c, 0, r * 0.05, -r * 0.04);
  const back = new THREE.SphereGeometry(r * 1.08, 16, 10, Math.PI, Math.PI, Math.PI * 0.2, Math.PI * 0.55); H.add(back, c, 0, r * 0.02, -r * 0.03);
  // fringe: chunky locks lying on the forehead, tips stopping at the brows
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = lerp(-1.05, 1.05, i / (n - 1));
    const len = (0.034 + Math.abs(a) * 0.03 + (i % 2) * 0.012) * sc;
    const lock = new THREE.ConeGeometry(0.03 * sc, len, 4); lock.scale(1, 1, 0.45);
    lock.rotateX(Math.PI); lock.rotateZ(-a * 0.45); lock.rotateX(-0.42); lock.rotateY(a);
    const rootY = r * 0.66, rad = r * 1.0;
    H.add(lock, c, Math.sin(a) * rad * 0.97, rootY - len * 0.46, Math.cos(a) * rad * 0.86 + len * 0.18);
  }
  for (const s of [-1, 1]) { const side = new THREE.ConeGeometry(0.035 * sc, 0.26 * sc, 4); side.scale(1, 1, 0.5); side.rotateX(Math.PI); side.rotateZ(s * 0.12); H.add(side, c, s * r * 0.95, -r * 0.3, r * 0.05); }
  R.hairChains = R.hairChains || [];
  const chain = (root, n, len, r0, rot) => {
    let p = root; const segs = [];
    for (let i = 0; i < n; i++) {
      const q = pivot(p, 0, i === 0 ? 0 : -len, 0); const rad = lerp(r0, r0 * 0.35, i / n);
      const part = new Part(q, R); part.add(new THREE.CapsuleGeometry(rad, len, 3, 7), c, 0, -len / 2, 0, { s: [1.15, 1, 0.75] }); part.build(i < 2);
      segs.push(q); p = q;
    }
    root.userData.x0 = rot || 0;
    R.hairChains.push({ segs, phase: Math.random() * 6 });
  };
  if (style === 'spiky') {
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; const sp = new THREE.ConeGeometry(0.045 * r / 0.118, 0.2 * r / 0.118, 5); sp.rotateX(-0.9 - (i % 2) * 0.3); sp.rotateY(a + Math.PI); H.add(sp, c, Math.sin(a) * r * 0.55, r * 0.75, -Math.abs(Math.cos(a)) * r * 0.5 - r * 0.2); }
  }
  if (style === 'pony' || style === 'spiky') {
    const root = pivot(R.head, 0, r * 0.55, -r * 0.95);
    H.add(new THREE.TorusGeometry(0.03, 0.012, 6, 12), accent, 0, r * 0.55, -r * 0.95, { rx: 0.4 });
    chain(root, style === 'spiky' ? 3 : 4, 0.11, 0.045, 0.5);
  } else if (style === 'long') {
    const root = pivot(R.head, 0, 0, -r * 0.8);
    chain(root, 4, 0.13, 0.09, 0.15);
  } else if (style === 'twin') {
    for (const s of [-1, 1]) { const root = pivot(R.head, s * r * 0.85, r * 0.3, -r * 0.4); H.add(new THREE.SphereGeometry(0.035, 8, 6), accent, s * r * 0.85, r * 0.3, -r * 0.4); chain(root, 4, 0.11, 0.045, 0.2); root.userData.z0 = s * 0.3; }
  } else if (style === 'bob') {
    for (const s of [-1, 1]) H.add(new THREE.SphereGeometry(r * 0.55, 12, 8), c, s * r * 0.72, -r * 0.3, -r * 0.1, { s: [0.8, 1.2, 1.1] });
    H.add(new THREE.SphereGeometry(r * 0.75, 12, 8), c, 0, -r * 0.35, -r * 0.55, { s: [1.4, 1.0, 0.9] });
  } else if (style === 'short') {
    H.add(new THREE.SphereGeometry(r * 0.6, 12, 8), c, 0, -r * 0.25, -r * 0.7, { s: [1.4, 0.9, 0.8] });
  }
}
function animateHair(R, dt, move, t) {
  if (!R.hairChains) return;
  for (const h of R.hairChains) h.segs.forEach((s, i) => {
    if (i === 0) s.rotation.x = (s.userData.x0 ?? 0.3) + move * 0.5 + Math.sin(t * 3 + h.phase) * 0.05;
    else s.rotation.x = 0.12 + move * 0.25 + Math.sin(t * (3 + move * 4) - i * 0.8 + h.phase) * (0.05 + move * 0.08);
    s.rotation.z = (s.userData.z0 || 0) + Math.sin(t * 2.3 - i + h.phase) * 0.06;
  });
}

// ---------- the anime humanoid ----------
/* o: race, gender, skin, hair, hairStyle, eye, coat, coat2, shirt, pants, boots, trim, glove, hat, long (robe), scale */
function makeHumanoid(o) {
  const race = o.race || 'human';
  const root = new THREE.Group();
  const R = { root, race, outlines: [] };
  const female = o.gender === 'f';
  const legLen = race === 'tidefolk' ? 0.7 : race === 'mossborn' ? 0.55 : 1;
  const hipY = 0.92 * legLen;
  const center = 0.9 * legLen;
  R.center = center;
  R.body = pivot(root, 0, center, 0);
  R.hips = pivot(R.body, 0, hipY - center, 0);
  R.hips.userData.baseY = hipY - center;
  const skin = o.skin ?? 0xf2cdb0, trim = o.trim ?? 0xe0b860, pants = o.pants ?? 0x2a2430, boots = o.boots ?? 0x4a2a1c;
  // legs
  for (const side of [-1, 1]) {
    const leg = pivot(R.hips, side * (female ? 0.085 : 0.1), 0, 0);
    const lp = new Part(leg, R);
    if (race === 'mossborn') lp.add(capsule(0.14, 0.22), o.coat, 0, -0.2, 0);
    else lp.add(capsule(0.068, 0.3 * legLen), o.long || female ? (o.stock ?? skin) : pants, 0, -0.22 * legLen, 0);
    lp.build();
    const shin = pivot(leg, 0, -0.46 * legLen, 0);
    const sp = new Part(shin, R);
    if (race === 'mossborn') sp.add(capsule(0.13, 0.12), o.coat, 0, -0.1, 0);
    else {
      sp.add(capsule(0.056, 0.28 * legLen), female ? (o.sock ?? pants) : pants, 0, -0.19 * legLen, 0);
      sp.add(capsule(0.064, 0.16), boots, 0, -0.34 * legLen, 0);
      sp.add(capsule(0.06, 0.12), boots, 0, -0.42 * legLen, 0.05, { rx: Math.PI / 2 });
      sp.add(new THREE.CylinderGeometry(0.074, 0.07, 0.04, 12), trim, 0, -0.22 * legLen, 0);
    }
    sp.build();
    R[side < 0 ? 'legL' : 'legR'] = leg; R[side < 0 ? 'shinL' : 'shinR'] = shin;
  }
  // torso
  R.torso = pivot(R.hips, 0, 0, 0);
  const T = new Part(R.torso, R);
  if (race === 'mossborn') {
    T.add(new THREE.DodecahedronGeometry(0.5, 1), o.coat, 0, 0.42, 0, { s: [1.1, 1, 0.95] });
    T.add(new THREE.SphereGeometry(0.46, 12, 6, 0, TAU, 0, Math.PI / 2), 0x5a9a3a, 0, 0.62, 0, { s: [1, 0.55, 1] });
  } else {
    T.add(new THREE.SphereGeometry(0.12, 14, 10), o.long ? o.coat2 ?? o.coat : pants, 0, 0.0, 0, { s: [female ? 1.25 : 1.2, 0.8, 0.9] });
    T.add(capsule(0.095, 0.12), o.shirt ?? 0xf4f0e8, 0, 0.13, 0, { s: [female ? 1.05 : 1.15, 1, 0.85] });
    T.add(capsule(0.13, 0.13), o.shirt ?? 0xf4f0e8, 0, 0.32, 0, { s: [female ? 1.05 : 1.15, 1, 0.82] });
    // open coat over the shirt
    T.add(new THREE.CylinderGeometry(female ? 0.15 : 0.17, 0.135, 0.36, 14, 1, true, 0.5, TAU - 1.0), o.coat, 0, 0.3, 0, { double: true, s: [1.05, 1, 0.92] });
    T.add(new THREE.CylinderGeometry(0.05, female ? 0.16 : 0.175, 0.07, 14, 1, true), o.coat, 0, 0.5, 0, { double: true });
    // stand collar
    T.add(new THREE.CylinderGeometry(0.075, 0.065, 0.07, 14, 1, true, 0.6, TAU - 1.2), o.coat2 ?? o.coat, 0, 0.6, -0.005, { double: true });
    T.add(new THREE.TorusGeometry(0.17, 0.012, 5, 18, TAU - 1.0), trim, 0, 0.12, 0, { rx: Math.PI / 2, rz: Math.PI / 2 + 0.5 });
    // belt
    T.add(new THREE.TorusGeometry(0.135, 0.02, 6, 18), 0x4a2a18, 0, 0.06, 0, { rx: Math.PI / 2, s: [1.15, 1, 0.9] });
    T.add(new THREE.BoxGeometry(0.05, 0.04, 0.02), trim, 0, 0.06, 0.125);
    T.add(new THREE.BoxGeometry(0.08, 0.09, 0.05), 0x6a4428, 0.13, 0.0, 0.06, { ry: 0.6 });
    if (o.pauldron) T.add(new THREE.SphereGeometry(0.075, 10, 6, 0, TAU, 0, Math.PI / 2), trim, -0.2, 0.48, 0, { rz: 0.4 });
  }
  T.build();
  // coat tails / skirt / robe on their own pivot so they can swing
  if (race !== 'mossborn') {
    R.skirt = pivot(R.torso, 0, 0.08, 0);
    const S = new Part(R.skirt, R);
    if (o.long) S.add(new THREE.CylinderGeometry(0.15, 0.36, 0.86, 16, 3, true), o.coat2 ?? o.coat, 0, -0.43, 0, { double: true, grad: [trim, -0.75, -0.1] });
    else if (female && !o.coatTails) S.add(new THREE.CylinderGeometry(0.14, 0.27, 0.26, 16, 1, true), o.coat2 ?? o.coat, 0, -0.1, 0, { double: true });
    else S.add(new THREE.CylinderGeometry(0.15, 0.27, 0.62, 14, 2, true, Math.PI - 1.25, 2.5), o.coat, 0, -0.29, 0, { double: true });
    S.add(new THREE.CylinderGeometry(o.long ? 0.365 : 0.272, o.long ? 0.37 : 0.276, 0.03, 16, 1, true, o.long ? 0 : Math.PI - 1.25, o.long ? TAU : 2.5), trim, 0, o.long ? -0.85 : (female && !o.coatTails ? -0.22 : -0.59), 0, { double: true });
    S.build();
  }
  // neck & head
  const shoulderY = race === 'mossborn' ? 0.58 : 0.5, shoulderX = race === 'mossborn' ? 0.6 : (female ? 0.18 : 0.2);
  R.neck = pivot(R.torso, 0, race === 'mossborn' ? 0.6 : 0.6, 0);
  if (race !== 'mossborn') new Part(R.neck, R).add(capsule(0.036, 0.05), skin, 0, 0.03, 0).build(false);
  const hr = race === 'tidefolk' ? 0.16 : race === 'mossborn' ? 0.0 : 0.118;
  R.head = pivot(R.neck, 0, race === 'mossborn' ? 0 : race === 'tidefolk' ? 0.17 : 0.135, 0);
  const Hd = new Part(R.head, R);
  if (race === 'mossborn') {
    R.eyeGlow = mesh(new THREE.SphereGeometry(0.11, 12, 10), M(0xffc860, { glow: 4 }), 0, -0.18, 0.46, R.head); R.eyeGlow.castShadow = false;
    for (let k = 0; k < 4; k++) { const c = mesh(new THREE.OctahedronGeometry(0.11, 0), M(0x8ae8ff, { glow: 1.8 }), Math.cos(k * 1.7) * 0.28, 0.08 + k * 0.05, -0.2 - k * 0.06, R.head); c.scale.y = 2.4; c.rotation.z = (k - 1.5) * 0.4; c.castShadow = false; }
  } else {
    Hd.add(headGeo(hr, race === 'tidefolk' ? 0.1 : 0.28), skin, 0, 0, 0);
    if (race === 'human' || race === 'tidefolk') for (const s of [-1, 1]) Hd.add(new THREE.SphereGeometry(hr * 0.2, 8, 6), skin, s * hr * 0.98, -hr * 0.05, -hr * 0.05, { s: [0.5, 1, 0.8] });
    faceShell(R.head, hr * 1.0, o.eye ?? 0x3a8ad8, R, race === 'tidefolk' ? { eh: 30, ew: 23, sep: 52, eyeY: 82 } : { fierce: o.fierce, smile: o.smile });
    if (race === 'cervari') {
      for (const s of [-1, 1]) {
        Hd.add(new THREE.ConeGeometry(0.045, 0.2, 6), skin, s * hr * 1.1, hr * 0.35, -hr * 0.1, { s: [1, 1, 0.45], rz: -s * 1.35 });
        const antler = pivot(R.head, s * hr * 0.45, hr * 0.9, -hr * 0.1); antler.rotation.z = -s * 0.42;
        const ag = M(0x9af4ff, { glow: 2.4 });
        mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.42, 5), ag, 0, 0.2, 0, antler).castShadow = false;
        for (let k = 0; k < 3; k++) { const b = mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.18, 4), ag, s * 0.05, 0.1 + k * 0.11, 0, antler); b.rotation.z = -s * 0.95; b.castShadow = false; }
      }
    }
    if (race === 'tidefolk') for (const s of [-1, 1]) Hd.add(new THREE.ConeGeometry(0.08, 0.26, 4), o.coat2 ?? 0x2ad8c0, s * hr * 1.05, 0, -hr * 0.1, { s: [1, 1, 0.25], rz: -s * 1.2 });
    buildHair(R, Hd, hr, o.hairStyle || 'short', o.hair ?? 0x2a1a12, o.accent ?? trim);
    const HH = R._hairPart;
    if (o.hat === 'beret') Hd.add(new THREE.SphereGeometry(hr * 1.15, 14, 8, 0, TAU, 0, Math.PI * 0.4), o.hatC ?? 0x8a1a2a, hr * 0.15, hr * 0.42, -hr * 0.05, { s: [1.15, 0.55, 1.1], rz: -0.25 });
    if (o.hat === 'brim') { Hd.add(new THREE.CylinderGeometry(hr * 2.2, hr * 2.3, 0.02, 22), o.hatC ?? 0x2a1a2a, 0, hr * 0.78, -hr * 0.05, { rx: -0.12 }); Hd.add(new THREE.CylinderGeometry(hr * 0.85, hr * 1.05, hr * 1.1, 18), o.hatC ?? 0x2a1a2a, 0, hr * 1.25, -hr * 0.1, { rx: -0.12 }); Hd.add(new THREE.CylinderGeometry(hr * 1.06, hr * 1.06, 0.03, 18), trim, 0, hr * 0.85, -hr * 0.08, { rx: -0.12 }); }
    if (o.goggles) {
      for (const s of [-1, 1]) { Hd.add(new THREE.TorusGeometry(0.032, 0.011, 6, 14), trim, s * 0.045, hr * 0.78, hr * 0.62, { rx: -0.9 }); }
      Hd.add(new THREE.TorusGeometry(hr * 1.06, 0.012, 5, 22), o.strap ?? 0x3a2418, 0, hr * 0.62, -hr * 0.05, { rx: Math.PI / 2 - 0.35 });
      for (const s of [-1, 1]) { const lens = mesh(new THREE.CircleGeometry(0.03, 12), M(o.lens ?? 0x7ae8ff, { glow: 1.6 }), s * 0.045, hr * 0.78 + 0.003, hr * 0.62 + 0.004, R.head); lens.rotation.x = -0.9; lens.castShadow = false; }
    }
    if (o.earring) for (const s of [-1, 1]) { const e = mesh(new THREE.OctahedronGeometry(0.014, 0), M(o.earring, { glow: 2.5 }), s * hr, -hr * 0.4, 0, R.head); e.castShadow = false; }
  }
  Hd.build();
  if (R._hairPart) R._hairPart.build(true, 'thin');
  // arms
  for (const side of [-1, 1]) {
    const arm = pivot(R.torso, side * shoulderX, shoulderY, 0);
    const big = race === 'mossborn' ? 1.9 : 1;
    const A = new Part(arm, R);
    A.add(capsule(0.045 * big, 0.2), race === 'mossborn' ? o.coat : o.coat, 0, -0.14, 0);
    A.add(new THREE.SphereGeometry(0.052 * big, 10, 8), race === 'mossborn' ? o.coat : o.coat, 0, -0.03, 0);
    A.build();
    const fore = pivot(arm, 0, -0.28, 0);
    const Fp = new Part(fore, R);
    Fp.add(capsule(0.04 * big, 0.18), race === 'mossborn' ? o.coat : (o.sleeve ?? o.coat), 0, -0.12, 0);
    if (race !== 'mossborn') Fp.add(new THREE.CylinderGeometry(0.056, 0.05, 0.06, 12), trim, 0, -0.2, 0);
    Fp.build();
    const hand = pivot(fore, 0, -0.27, 0);
    new Part(hand, R).add(new THREE.SphereGeometry(0.043 * big, 10, 8), race === 'mossborn' ? o.coat : (o.glove ?? skin), 0, 0, 0.005, { s: [0.9, 1.1, 0.8] }).build(false);
    R[side < 0 ? 'armL' : 'armR'] = arm; R[side < 0 ? 'foreL' : 'foreR'] = fore; R[side < 0 ? 'handL' : 'handR'] = hand;
    arm.rotation.z = side * 0.12;
  }
  root.scale.setScalar(o.scale ?? 1);
  R.phase = Math.random() * 10;
  return R;
}
// locomotion. move 0..1 walk/run, >1 sprint
function animateRig(R, dt, move, t, extra = {}) {
  R.phase += dt * (3.0 + move * 4.6) * (move > 0.05 ? 1 : 0);
  const p = R.phase, a = Math.min(move, 1.7);
  const k = Math.min(1, dt * 14);
  const to = (obj, axis, v, kk = k) => { obj.rotation[axis] += (v - obj.rotation[axis]) * kk; };
  const swing = Math.sin(p) * 0.72 * a;
  to(R.legL, 'x', swing); to(R.legR, 'x', -swing);
  to(R.shinL, 'x', (Math.max(0, Math.sin(p - 1.3)) * 1.25 + 0.15) * a + 0.04);
  to(R.shinR, 'x', (Math.max(0, Math.sin(p + Math.PI - 1.3)) * 1.25 + 0.15) * a + 0.04);
  if (!extra.armsBusy) {
    const pump = 0.75 + Math.max(0, a - 1) * 0.6;
    to(R.armL, 'x', -swing * pump + (extra.armL || 0)); to(R.armR, 'x', swing * pump + (extra.armR || 0));
    to(R.foreL, 'x', -0.2 - a * 0.75 - Math.max(0, -Math.sin(p)) * 0.3 * a); to(R.foreR, 'x', -0.2 - a * 0.75 - Math.max(0, Math.sin(p)) * 0.3 * a);
    to(R.armL, 'z', -0.1 - a * 0.08); to(R.armR, 'z', 0.1 + a * 0.08);
  }
  const by = R.hips.userData.baseY;
  const bob = move > 0.05 ? (Math.abs(Math.cos(p)) - 0.6) * 0.06 * a : Math.sin(t * 1.8 + R.phase) * 0.006;
  R.hips.position.y = by + bob - a * 0.025;
  to(R.torso, 'x', a * 0.14 + (extra.lean || 0), Math.min(1, dt * 8));
  to(R.torso, 'y', -Math.sin(p) * 0.16 * a, Math.min(1, dt * 8));
  to(R.hips, 'y', Math.sin(p) * 0.1 * a, Math.min(1, dt * 8));
  if (R.head) to(R.head, 'y', Math.sin(p) * 0.12 * a + (extra.look || 0), Math.min(1, dt * 6));
  if (R.skirt) { R.skirt.rotation.x = -a * 0.35 + Math.sin(p * 2) * 0.05 * a; }
  animateHair(R, dt, a, t);
  blink(R, dt);
}
function setOutlines(R, on) { if (R._ol === on) return; R._ol = on; for (const o of R.outlines) o.visible = on; }

// ---------- the player ----------
// The explorer's looks. 'blissless' is earned only by growing the golden lily again in the Limbo and
// walking out with it: everything bleached to bone and ash, the eyes gone pale as the Blissless sky.
const SKINS = {
  default: { look: { skin: 0xf6d2b6, hair: 0xeef0f8, eye: 0xffa830, accent: 0xb8202e, coat: 0x1e2c5a, coat2: 0x16213f, shirt: 0xf2ede4, pants: 0x2a2632, boots: 0x5a321e, trim: 0xe8c068, glove: 0x2a2030, earring: 0x8ae8ff },
    scarf: 0xc0202e, bag: 0x7a4c2a, roll: 0x9a7a52, wood: 0x3a2618, metal: 0xe8c068, gem: 0x8ae8ff, sail: [1.6, 1.2, 0.6] },
  blissless: { look: { skin: 0xf2ece6, hair: 0xffffff, eye: 0xb8d8f0, accent: 0xd8d4e8, coat: 0xe6e2dc, coat2: 0xc4c0c8, shirt: 0x2a2830, pants: 0xd4d0cc, boots: 0x6a6670, trim: 0xb8c0d4, glove: 0xf4f2f0, earring: 0xffffff, strap: 0xa8a4ac, lens: 0xe8f0ff },
    scarf: 0xe8e2f2, bag: 0xb8b2aa, roll: 0xd8d2c8, wood: 0xe0dcd4, metal: 0xc8d0e0, gem: 0xf0f4ff, sail: [1.5, 1.5, 1.6], motes: true },
};
function makeExplorer(skinKey = 'default') {
  const K = SKINS[skinKey] || SKINS.default;
  const R = makeHumanoid({
    race: 'human', gender: 'm', hairStyle: 'spiky', goggles: true, pauldron: true, ...K.look,
  });
  R.skin = skinKey; R.motes = !!K.motes;
  // scarf: collar wrap and a trailing tail
  new Part(R.torso, R).add(new THREE.TorusGeometry(0.1, 0.042, 8, 18), K.scarf, 0, 0.58, 0, { rx: Math.PI / 2 }).build();
  R.scarf = []; let parent = pivot(R.torso, 0.06, 0.57, -0.1);
  for (let i = 0; i < 6; i++) {
    const seg = pivot(parent, 0, 0, i === 0 ? 0 : -0.12);
    new Part(seg, R).add(new THREE.BoxGeometry(0.09, 0.018, 0.13), K.scarf, 0, 0, -0.06, { double: true }).build(false);
    R.scarf.push(seg); parent = seg;
  }
  // satchel & bedroll
  new Part(R.torso, R).add(new THREE.BoxGeometry(0.24, 0.24, 0.1), K.bag, 0, 0.3, -0.17).add(new THREE.CylinderGeometry(0.065, 0.065, 0.32, 10), K.roll, 0, 0.47, -0.2, { rz: Math.PI / 2 }).build();
  // the aether staff — a group that can be stowed on the back or held
  R.staff = new THREE.Group();
  const SP = new Part(R.staff, null);
  SP.add(new THREE.CylinderGeometry(0.02, 0.026, 1.6, 7), K.wood, 0, 0.3, 0);
  SP.add(new THREE.TorusGeometry(0.085, 0.015, 6, 14), K.metal, 0, 1.12, 0);
  for (let k = 0; k < 3; k++) SP.add(new THREE.ConeGeometry(0.016, 0.15, 4), K.metal, Math.cos(k * 2.09) * 0.065, 1.17, Math.sin(k * 2.09) * 0.065, { rz: Math.cos(k * 2.09) * -0.4, rx: Math.sin(k * 2.09) * 0.4 });
  SP.add(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), K.metal, 0, -0.48, 0);
  SP.build();
  R.crystal = mesh(new THREE.OctahedronGeometry(0.07, 0), M(K.gem, { glow: 4 }), 0, 1.17, 0, R.staff); R.crystal.scale.y = 1.6; R.crystal.castShadow = false;
  R.light = new THREE.PointLight(K.gem, 2, 14, 2); R.light.position.set(0, 1.2, 0); R.staff.add(R.light);
  R.staffBack = pivot(R.torso, 0.02, 0.3, -0.2);
  R.staffBack.rotation.set(0, 0, 0.72);
  holdStaff(R, false);
  // the aether sail (glider)
  R.sail = pivot(R.torso, 0, 0.5, -0.15);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0.1, 0, -1.6, 0.35, -0.3, -1.1, -0.15, -0.5, 0, 0.1, 0, 1.6, 0.35, -0.3, 1.1, -0.15, -0.5, 0, 0.1, 0, -1.1, -0.15, -0.5, 0, -0.35, -0.35, 0, 0.1, 0, 0, -0.35, -0.35, 1.1, -0.15, -0.5]), 3));
  sg.computeVertexNormals();
  R.sailMesh = mesh(sg, new THREE.MeshBasicMaterial({ color: new THREE.Color(...K.sail), transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, R.sail); R.sailMesh.castShadow = false;
  R.sail.scale.setScalar(0.01); R.sail.visible = false;
  const tg = new THREE.RingGeometry(0.9, 1.75, 24, 1, -0.2, Math.PI * 0.9);
  R.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 3.2, 4), transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  R.trail.rotation.x = -Math.PI / 2; R.trail.position.y = 1.1; R.root.add(R.trail);
  return R;
}
function holdStaff(R, inHand) {
  R.staffInHand = inHand;
  if (inHand) { R.handR.add(R.staff); R.staff.position.set(0, 0, 0.02); R.staff.rotation.set(Math.PI / 2, 0, 0); }
  else { R.staffBack.add(R.staff); R.staff.position.set(0, -0.3, 0); R.staff.rotation.set(0, 0, 0); }
}

// ---------- folk ----------
const FOLK = [];
const HAIRS = [0xeef0f8, 0xff9ac8, 0x5ad8c8, 0xffb050, 0x2a2a48, 0x8a4a2a, 0xf0d070, 0x9a7aff, 0x1a1a22, 0xd84a3a];
const EYES = [0x3a8ad8, 0x2ab87a, 0xd83a6a, 0xffa830, 0x9a5aff, 0x2ad8d8, 0x8a5a3a];
const OUTFITS = [
  { coat: 0x7a2a3a, coat2: 0x5a1a2a, shirt: 0xf6efe0, pants: 0x2a2232, trim: 0xe0c070 }, { coat: 0x2a5a3a, coat2: 0x1e4a2e, shirt: 0xeae6d0, pants: 0x3a2a1a, trim: 0xd8b060 },
  { coat: 0x3a3a7a, coat2: 0x2a2a5a, shirt: 0xffffff, pants: 0x1e1e2a, trim: 0xc8d8ff }, { coat: 0xd8a040, coat2: 0xb8802a, shirt: 0x6a2a2a, pants: 0x3a2418, trim: 0xfff0c0 },
  { coat: 0xf0ece4, coat2: 0xd8d0c4, shirt: 0x3a6ab0, pants: 0x2a3a5a, trim: 0x3a6ab0 }, { coat: 0x5a2a6a, coat2: 0x3e1e4a, shirt: 0xf0e0f8, pants: 0x221a2a, trim: 0xe0b0ff },
];
function randomLook(rnd, extra = {}) {
  const g = rnd() < 0.5 ? 'f' : 'm';
  return {
    gender: g, hair: HAIRS[Math.floor(rnd() * HAIRS.length)], eye: EYES[Math.floor(rnd() * EYES.length)],
    hairStyle: g === 'f' ? ['long', 'pony', 'twin', 'bob'][Math.floor(rnd() * 4)] : ['short', 'spiky', 'pony'][Math.floor(rnd() * 3)],
    skin: [0xf6d6bc, 0xf0c8a8, 0xd8a47c, 0xa8704a][Math.floor(rnd() * 4)], ...OUTFITS[Math.floor(rnd() * OUTFITS.length)],
    hat: rnd() < 0.25 ? 'beret' : rnd() < 0.15 ? 'brim' : null, earring: rnd() < 0.3 ? 0xffd27a : null, sock: 0x2a2232, coatTails: rnd() < 0.4, ...extra,
  };
}
function spawnFolk(race, pos, look, opts = {}) {
  const rnd = mulberry32(Math.floor(pos.x * 13 + pos.z * 7));
  let R;
  if (race === 'human') R = makeHumanoid({ race, ...(look || randomLook(rnd)) });
  else if (race === 'cervari') R = makeHumanoid({ race, ...randomLook(rnd), skin: 0xf2d8c4, hair: [0xf4f0e8, 0xd8b890, 0x8a5a3a][Math.floor(rnd() * 3)], hairStyle: 'long', long: true, coat: [0x1a5a5a, 0x7a1a2a, 0x2a2a6a][Math.floor(rnd() * 3)], coat2: 0x123a3a, trim: 0xe8c068, eye: 0x6ae8c8, scale: 1.15, hat: null });
  else if (race === 'mossborn') R = makeHumanoid({ race, coat: 0x8a8478, scale: 1.05 });
  else R = makeHumanoid({ race, gender: rnd() < 0.5 ? 'f' : 'm', skin: 0x7ad8d0, hair: 0x2a7aa8, hairStyle: 'bob', eye: 0x1a6ad8, coat: 0xf0e0c8, coat2: 0x2ad8c0, shirt: 0x2a8ab0, pants: 0x1a4a6a, trim: 0xffa8c8, scale: 0.85 });
  R.root.position.copy(pos);
  scene.add(R.root);
  const f = { R, race, home: pos.clone(), pos: R.root.position, yaw: opts.yaw ?? rr(0, TAU), target: null, wait: rr(1, 5), wander: opts.wander ?? 6, gesture: 0, gestureKind: 0, sit: !!opts.sit, role: opts.role };
  if (race === 'human' && rnd() < 0.35 && !opts.sit) { const lan = mesh(new THREE.BoxGeometry(0.08, 0.12, 0.08), M(0xffb860, { glow: 3 }), 0, -0.1, 0, R.handL); lan.castShadow = false; }
  if (race === 'tidefolk') mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 5), M(0x6a4a2a), 0, 0.3, 0, R.handR);
  FOLK.push(f);
  return f;
}
function updateFolk(dt, t, player) {
  for (const f of FOLK) {
    const d2 = f.pos.distanceToSquared(player.pos);
    if (d2 > 140 * 140) { f.R.root.visible = false; continue; }
    f.R.root.visible = true;
    setOutlines(f.R, d2 < Q.outlines * Q.outlines);
    let move = 0;
    const near = d2 < 7 * 7;
    if (f.sit) {
      f.R.hips.position.y = f.R.hips.userData.baseY - 0.48;
      f.R.legL.rotation.x = f.R.legR.rotation.x = -1.45; f.R.shinL.rotation.x = f.R.shinR.rotation.x = 1.45;
      f.R.armL.rotation.x = f.R.armR.rotation.x = -0.6; f.R.foreL.rotation.x = f.R.foreR.rotation.x = -0.9;
      f.R.torso.rotation.x = 0.15 + Math.sin(t * 1.4 + f.R.phase) * 0.02;
      if (f.R.skirt) f.R.skirt.rotation.x = -1.2;
      blink(f.R, dt); animateHair(f.R, dt, 0, t);
    } else {
      if (near && !f.leading) { f.target = null; const want = Math.atan2(player.pos.x - f.pos.x, player.pos.z - f.pos.z); f.yaw += angDiff(f.yaw, want) * Math.min(1, dt * 3); }
      else if (f.target) {
        const dx = f.target.x - f.pos.x, dz = f.target.z - f.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.5) { f.target = null; f.wait = rr(2, 7); }
        else { const want = Math.atan2(dx, dz); f.yaw += angDiff(f.yaw, want) * Math.min(1, dt * 4); const sp = f.speed || 1.3; f.pos.x += Math.sin(f.yaw) * sp * dt; f.pos.z += Math.cos(f.yaw) * sp * dt; move = f.speed ? Math.min(1, f.speed / 7) : 0.5; resolveCollisions(f.pos, 0.4, f.pos.y); }
      } else if ((f.wait -= dt) < 0 && f.wander > 0) f.target = new V3(f.home.x + rr(-f.wander, f.wander), 0, f.home.z + rr(-f.wander, f.wander));
      f.pos.y = groundAt(f.pos.x, f.pos.z, f.pos.y + 0.5);
      animateRig(f.R, dt, move, t, f.gesture > 0 ? { armsBusy: true } : {});
      if (f.gesture > 0) {
        f.gesture -= dt;
        const g = f.gestureKind;
        if (g === 0) { f.R.armR.rotation.x = -2.6; f.R.armR.rotation.z = 0.3 + Math.sin(t * 12) * 0.35; f.R.foreR.rotation.x = -0.3; }
        else if (g === 1) { f.R.armR.rotation.x = -1.5; f.R.foreR.rotation.x = 0; f.R.armR.rotation.z = 0; }
        else { f.R.armL.rotation.x = f.R.armR.rotation.x = -1.1; f.R.foreL.rotation.x = f.R.foreR.rotation.x = -1.2; f.R.torso.rotation.x = 0.4; }
        if (f.gesture <= 0) f.R.armR.rotation.z = 0.08;
      }
      if (near && f.gesture <= 0 && !f.greeted && !f.leading) { f.greeted = true; f.gesture = 1.6; f.gestureKind = 0; if (f.R.face) f.R.face.talk = 1.3; }
      if (!near && d2 > 30 * 30) f.greeted = false;
    }
    f.R.root.rotation.y = f.yaw;
    if (near && !f.leading) { const want = angDiff(f.yaw, Math.atan2(player.pos.x - f.pos.x, player.pos.z - f.pos.z)); f.R.head.rotation.y = clamp(want, -0.9, 0.9); }
  }
}

// ---------- mounts ----------
const MOUNTS = [];
function makeStag() {
  const g = new THREE.Group(); const R = { g, outlines: [], kind: 'stag', seat: 1.86 };
  R.body = pivot(g, 0, 1.35, 0);
  const fur = 0xf4f0ea, furD = 0xd8d0c8, blue = 0x2a6ad8;
  new Part(R.body, R)
    .add(capsule(0.42, 1.15, 12), fur, 0, 0, 0, { rx: Math.PI / 2, grad: [furD, 0.3, -0.6] })
    .add(new THREE.SphereGeometry(0.46, 14, 10), fur, 0, 0.04, 0.55, { s: [1, 1.05, 1] })
    .add(new THREE.BoxGeometry(0.62, 0.16, 0.62), 0x8a1a2a, 0, 0.42, 0.05)
    .add(new THREE.BoxGeometry(0.66, 0.05, 0.66), 0xe8c068, 0, 0.36, 0.05)
    .add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 14), 0x5a2a1a, 0, 0.54, -0.04)
    .add(new THREE.SphereGeometry(0.17, 10, 8), 0xffffff, 0, 0.1, -0.85, { s: [1, 1.1, 1.2] })
    .build(true, true);
  for (let k = 0; k < 7; k++) { const s = mesh(new THREE.SphereGeometry(0.045, 6, 4), M(0x7ae8ff, { glow: 2.5 }), (k % 2 ? 1 : -1) * 0.38, 0.12 - (k % 3) * 0.08, -0.5 + k * 0.16, R.body); s.castShadow = false; }
  R.neck = pivot(R.body, 0, 0.25, 0.75); R.neck.rotation.x = 0.45;
  new Part(R.neck, R).add(capsule(0.17, 0.5), fur, 0, 0.3, 0).add(new THREE.ConeGeometry(0.08, 0.5, 4), blue, 0, 0.32, -0.15, { rx: -0.3, s: [1, 1, 0.4] }).build(true, true);
  R.head = pivot(R.neck, 0, 0.65, 0.02);
  new Part(R.head, R).add(capsule(0.15, 0.3), fur, 0, 0, 0.15, { rx: Math.PI / 2 - 0.35 }).add(new THREE.SphereGeometry(0.08, 8, 6), 0x2a1a1a, 0, -0.1, 0.42)
    .add(new THREE.ConeGeometry(0.06, 0.2, 5), fur, -0.15, 0.08, -0.04, { rz: 1.1, s: [1, 1, 0.5] }).add(new THREE.ConeGeometry(0.06, 0.2, 5), fur, 0.15, 0.08, -0.04, { rz: -1.1, s: [1, 1, 0.5] }).build(true, true);
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.035, 8, 6), M(0x101418), s * 0.11, 0.05, 0.24, R.head); e.castShadow = false;
    const hl = mesh(new THREE.SphereGeometry(0.012, 6, 4), M(0xffffff, { glow: 2 }), s * 0.12, 0.07, 0.27, R.head); hl.castShadow = false;
    const ant = pivot(R.head, s * 0.08, 0.13, 0.0); ant.rotation.z = -s * 0.45; ant.rotation.x = -0.35;
    const ag = M(0x9af4ff, { glow: 2.6 });
    mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.75, 5), ag, 0, 0.37, 0, ant).castShadow = false;
    for (let k = 0; k < 3; k++) { const b = mesh(new THREE.CylinderGeometry(0.01, 0.018, 0.3, 4), ag, s * 0.07, 0.25 + k * 0.17, 0.05, ant); b.rotation.z = -s * 0.9; b.castShadow = false; }
  }
  R.legs = [];
  for (const [lx, lz] of [[-0.24, 0.62], [0.24, 0.62], [-0.24, -0.55], [0.24, -0.55]]) {
    const th = pivot(R.body, lx, -0.15, lz); new Part(th, R).add(capsule(0.1, 0.42), fur, 0, -0.27, 0).build(true, true);
    const sh = pivot(th, 0, -0.55, 0); new Part(sh, R).add(capsule(0.055, 0.5), fur, 0, -0.3, 0).add(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 8), 0x3a3a48, 0, -0.62, 0).build(true, true);
    R.legs.push({ th, sh });
  }
  return R;
}
function makeRay() {
  const g = new THREE.Group(); const R = { g, outlines: [], kind: 'ray', seat: 0.55 };
  R.body = pivot(g, 0, 0, 0);
  const top = 0x1a5a7a, belly = 0xf0e6d0, gold = 0xe8c068;
  new Part(R.body, R).add(new THREE.SphereGeometry(1.0, 20, 12), top, 0, 0, 0, { s: [1.0, 0.32, 1.5], grad: [belly, 0.05, -0.3] })
    .add(new THREE.ConeGeometry(0.12, 0.6, 5), top, -0.35, 0.05, 1.45, { rx: Math.PI / 2, rz: -0.3 }).add(new THREE.ConeGeometry(0.12, 0.6, 5), top, 0.35, 0.05, 1.45, { rx: Math.PI / 2, rz: 0.3 })
    .add(new THREE.BoxGeometry(0.6, 0.12, 0.7), 0x8a1a2a, 0, 0.33, -0.1).add(new THREE.BoxGeometry(0.64, 0.04, 0.74), gold, 0, 0.27, -0.1)
    .build(true, true);
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.07, 8, 6), M(0x101418), s * 0.45, 0.12, 1.15, R.body); e.castShadow = false; }
  R.wings = [];
  for (const s of [-1, 1]) {
    const w1 = pivot(R.body, s * 0.85, 0, 0); const w2 = pivot(w1, s * 1.6, 0, -0.1);
    new Part(w1, R).add(new THREE.SphereGeometry(1, 16, 8), top, s * 0.8, 0, -0.05, { s: [0.95, 0.09, 1.0], grad: [belly, 0.0, -0.08] }).build(true, true);
    new Part(w2, R).add(new THREE.SphereGeometry(1, 14, 8), top, s * 0.75, 0, -0.25, { s: [0.85, 0.06, 0.55], grad: [belly, 0.0, -0.05] }).build(true, true);
    for (let k = 0; k < 4; k++) { const sp = mesh(new THREE.SphereGeometry(0.07, 6, 4), M(0x8af0ff, { glow: 2.6 }), s * (0.5 + k * 0.38), 0.08, 0.2 - k * 0.12, w1); sp.scale.y = 0.4; sp.castShadow = false; }
    R.wings.push({ w1, w2, s });
  }
  R.tail = []; let p = pivot(R.body, 0, 0, -1.45);
  for (let i = 0; i < 4; i++) { const q = pivot(p, 0, 0, i ? -0.55 : 0); new Part(q, R).add(capsule(0.06 - i * 0.012, 0.5), top, 0, 0, -0.28, { rx: Math.PI / 2 }).build(i < 2); R.tail.push(q); p = q; }
  mesh(new THREE.OctahedronGeometry(0.1, 0), M(0x8af0ff, { glow: 3 }), 0, 0, -0.55, R.tail[3]).castShadow = false;
  return R;
}
function makeWyrm() {
  const g = new THREE.Group(); const R = { g, outlines: [], kind: 'wyrm', seat: 0.6, segs: [] };
  const top = 0x1a6a9a, belly = 0xe0f4f0, fin = 0x5af0e0;
  R.head = pivot(g, 0, 0, 0);
  new Part(R.head, R).add(new THREE.SphereGeometry(0.5, 16, 12), top, 0, 0, 0.1, { s: [0.9, 0.8, 1.5], grad: [belly, 0.0, -0.3] })
    .add(new THREE.ConeGeometry(0.06, 0.55, 5), 0xf0e0c0, -0.2, 0.35, -0.25, { rx: -1.0, rz: 0.3 }).add(new THREE.ConeGeometry(0.06, 0.55, 5), 0xf0e0c0, 0.2, 0.35, -0.25, { rx: -1.0, rz: -0.3 })
    .add(new THREE.ConeGeometry(0.25, 0.5, 4), fin, -0.42, 0.05, -0.2, { rz: 1.4, s: [1, 1, 0.2] }).add(new THREE.ConeGeometry(0.25, 0.5, 4), fin, 0.42, 0.05, -0.2, { rz: -1.4, s: [1, 1, 0.2] })
    .build(true, true);
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.075, 8, 6), M(0xffe070, { glow: 2.2 }), s * 0.3, 0.12, 0.45, R.head); e.castShadow = false; }
  for (let i = 0; i < 8; i++) {
    const r = lerp(0.48, 0.16, i / 7); const s = new THREE.Group(); g.add(s);
    const P = new Part(s, R).add(new THREE.SphereGeometry(r, 14, 10), top, 0, 0, 0, { s: [1, 0.85, 1.4], grad: [belly, 0.0, -r * 0.7] });
    if (i % 2 === 0 && i < 7) P.add(new THREE.ConeGeometry(r * 0.5, r * 1.3, 4), fin, 0, r * 0.8, 0, { s: [0.2, 1, 1], rx: -0.4 });
    if (i === 1) P.add(new THREE.BoxGeometry(0.5, 0.12, 0.6), 0x8a1a2a, 0, r * 0.85, 0).add(new THREE.BoxGeometry(0.54, 0.04, 0.64), 0xe8c068, 0, r * 0.78, 0);
    if (i === 7) P.add(new THREE.ConeGeometry(0.4, 0.6, 4), fin, 0, 0, -0.35, { rx: -Math.PI / 2, s: [1, 1, 0.15] });
    P.build(true, true);
    if (i % 2) { const sp = mesh(new THREE.SphereGeometry(r * 0.2, 6, 4), M(0x8af0ff, { glow: 2.5 }), 0, r * 0.3, 0, s); sp.castShadow = false; }
    R.segs.push(s);
  }
  R.trail = [];
  return R;
}
function spawnMounts() {
  for (const m of SITES.mounts) {
    const R = m.type === 'stag' ? makeStag() : m.type === 'ray' ? makeRay() : makeWyrm();
    R.g.position.copy(m.pos); if (m.type === 'ray') R.g.position.y += 2.5;
    scene.add(R.g);
    const mt = { type: m.type, R, pos: R.g.position, vel: new V3(), yaw: rr(0, TAU), home: m.pos.clone(), wild: true, phase: rr(0, 10), t: 0, ridden: false, speed: 0, pitch: 0, roll: 0, onGround: true };
    if (m.type === 'wyrm') for (let i = 0; i < 40; i++) R.trail.push(mt.pos.clone());
    MOUNTS.push(mt);
  }
}
function animateMount(mt, dt, t) {
  const R = mt.R; mt.phase += dt;
  setOutlines(R, mt.pos.distanceToSquared(camera.position) < (Q.outlines * 2) ** 2);
  if (mt.type === 'stag') {
    const sp = mt.speed; const a = Math.min(sp / 8, 1.4);
    mt.gait = (mt.gait || 0) + dt * (2.5 + sp * 0.9) * (sp > 0.2 ? 1 : 0);
    const p = mt.gait;
    R.legs.forEach((l, i) => { const off = [0, 0.5, 1.6, 2.1][i] * (sp > 9 ? 1 : 0) + (sp <= 9 ? [0, Math.PI, Math.PI, 0][i] : 0); l.th.rotation.x = Math.sin(p + off) * 0.75 * a; l.sh.rotation.x = Math.max(0, -Math.sin(p + off + 0.6)) * 1.2 * a; });
    R.body.position.y = 1.35 + (sp > 9 ? Math.abs(Math.sin(p)) * 0.18 : Math.abs(Math.sin(p)) * 0.05 * a) + (mt.onGround ? 0 : 0.1);
    R.body.rotation.x = sp > 9 ? Math.sin(p) * 0.08 : 0;
    const graze = !mt.ridden && sp < 0.2 && Math.sin(t * 0.25 + mt.home.x) > 0.3;
    R.neck.rotation.x += ((graze ? 1.6 : 0.45 - a * 0.15) - R.neck.rotation.x) * Math.min(1, dt * 3);
  } else if (mt.type === 'ray') {
    const flap = mt.ridden ? (mt.flapAmt ?? 0.4) : 0.35;
    R.wings.forEach(({ w1, w2, s }) => { w1.rotation.z = s * Math.sin(mt.phase * 2.6) * flap; w2.rotation.z = s * Math.sin(mt.phase * 2.6 - 0.7) * flap * 1.3; });
    R.tail.forEach((q, i) => { q.rotation.y = Math.sin(mt.phase * 2 - i * 0.7) * 0.18; q.rotation.x = Math.sin(mt.phase * 2.6 - i) * 0.1; });
    R.g.rotation.set(mt.pitch, mt.yaw, mt.roll, 'YXZ');
  } else if (mt.type === 'wyrm') {
    // body segments follow the head along its recent path, with a swimming undulation
    const head = mt.pos;
    if (head.distanceTo(R.trail[0]) > 0.12) { R.trail.unshift(head.clone()); R.trail.length = 40; }
    R.head.position.set(0, 0, 0);
    R.g.position.copy(head); R.g.rotation.set(0, 0, 0);
    R.head.rotation.set(-mt.pitch, mt.yaw, 0, 'YXZ');
    const inv = new V3();
    R.segs.forEach((s, i) => {
      const idx = Math.min(R.trail.length - 1, (i + 1) * 4);
      const p = R.trail[idx], q = R.trail[Math.max(0, idx - 2)];
      const sway = Math.sin(mt.phase * 5 - i * 0.8) * 0.12 * clamp(mt.speed / 6) ;
      inv.copy(p).sub(head);
      s.position.set(inv.x + Math.cos(mt.yaw) * sway, inv.y + Math.sin(mt.phase * 3 - i) * 0.05, inv.z - Math.sin(mt.yaw) * sway);
      s.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    });
  }
}
function updateWildMounts(dt, t, player) {
  for (const mt of MOUNTS) {
    const d = mt.pos.distanceTo(player.pos);
    mt.R.g.visible = d < 300 || mt.ridden;
    if (!mt.R.g.visible) continue;
    if (!mt.ridden) {
      if (mt.type === 'stag') {
        mt.t -= dt;
        if (d < 8) { mt.yaw += angDiff(mt.yaw, Math.atan2(player.pos.x - mt.pos.x, player.pos.z - mt.pos.z)) * Math.min(1, dt * 2); mt.speed *= 0.9; }
        else if (mt.target) { const dx = mt.target.x - mt.pos.x, dz = mt.target.z - mt.pos.z; if (Math.hypot(dx, dz) < 1) { mt.target = null; mt.t = rr(3, 9); } else { mt.yaw += angDiff(mt.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 2); mt.speed += (1.6 - mt.speed) * dt * 2; } }
        else { mt.speed *= 0.9; if (mt.t < 0) mt.target = new V3(mt.home.x + rr(-20, 20), 0, mt.home.z + rr(-20, 20)); }
        const nx = mt.pos.x + Math.sin(mt.yaw) * mt.speed * dt, nz = mt.pos.z + Math.cos(mt.yaw) * mt.speed * dt;
        if (getHeight(nx, nz) > 0.8) { mt.pos.x = nx; mt.pos.z = nz; } else mt.target = null;
        resolveCollisions(mt.pos, 0.8, mt.pos.y);
        mt.pos.y = groundAt(mt.pos.x, mt.pos.z, mt.pos.y + 0.5);
        mt.R.g.rotation.y = mt.yaw;
      } else if (mt.type === 'ray') {
        const a = mt.phase * 0.25; const hx = mt.home.x + Math.cos(a) * 8, hz = mt.home.z + Math.sin(a) * 8;
        mt.yaw = Math.atan2(-Math.sin(a), Math.cos(a));
        mt.pos.set(hx, Math.max(groundAt(hx, hz), SEA) + 2.4 + Math.sin(mt.phase) * 0.4, hz);
        mt.roll = -0.15; mt.pitch = 0;
      } else if (mt.type === 'wyrm') {
        const a = mt.phase * 0.18; const r = 10;
        const nx = mt.home.x + Math.cos(a) * r, nz = mt.home.z + Math.sin(a) * r;
        mt.yaw = Math.atan2(nx - mt.pos.x, nz - mt.pos.z) || mt.yaw;
        mt.pos.set(nx, waveHeight(nx, nz, t) + Math.sin(mt.phase * 0.7) * 0.1, nz); mt.speed = 2; mt.pitch = 0;
      }
    }
    animateMount(mt, dt, t);
  }
}

// ---------- creatures ----------
const CRITTERS = [];
function makeDeer() {
  const g = new THREE.Group(); const R = { outlines: [] }; const body = pivot(g, 0, 1.05, 0);
  const fur = 0xf0e4d0;
  new Part(body, R).add(capsule(0.32, 0.9, 10), fur, 0, 0, 0, { rx: Math.PI / 2, grad: [0xffffff, 0.2, -0.4] }).add(new THREE.ConeGeometry(0.08, 0.25, 6), 0xffffff, 0, 0.1, -0.62, { rx: -2.2 }).build();
  for (let k = 0; k < 6; k++) { const s = mesh(new THREE.SphereGeometry(0.05, 6, 4), M(0x9af0ff, { glow: 1.8 }), (k % 2 ? 1 : -1) * 0.3, 0.12, -0.45 + k * 0.17, body); s.castShadow = false; }
  const neck = pivot(body, 0, 0.15, 0.55); new Part(neck, R).add(capsule(0.13, 0.45), fur, 0, 0.25, 0).build(); neck.rotation.x = 0.5;
  const head = pivot(neck, 0, 0.55, 0);
  new Part(head, R).add(capsule(0.12, 0.22), fur, 0, 0, 0.12, { rx: Math.PI / 2 - 0.3 }).add(new THREE.SphereGeometry(0.03, 6, 4), 0x101010, 0, -0.04, 0.33)
    .add(new THREE.ConeGeometry(0.04, 0.14, 4), fur, -0.1, 0.08, -0.05, { rz: 1.2 }).add(new THREE.ConeGeometry(0.04, 0.14, 4), fur, 0.1, 0.08, -0.05, { rz: -1.2 }).build();
  for (const sx of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.025, 6, 4), M(0x101418), sx * 0.08, 0.04, 0.16, head).castShadow = false;
    const ant = pivot(head, sx * 0.07, 0.1, 0.02); ant.rotation.z = -sx * 0.5; ant.rotation.x = -0.3;
    const ag = M(0x9af4ff, { glow: 2.2 });
    mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.5, 4), ag, 0, 0.25, 0, ant).castShadow = false;
    for (let k = 0; k < 2; k++) { const b = mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 4), ag, sx * 0.05, 0.2 + k * 0.15, 0.04, ant); b.rotation.z = -sx * 0.9; b.castShadow = false; }
  }
  const legs = [];
  for (const [lx, lz] of [[-0.17, 0.4], [0.17, 0.4], [-0.17, -0.4], [0.17, -0.4]]) { const l = pivot(body, lx, -0.1, lz); new Part(l, R).add(capsule(0.05, 0.85), fur, 0, -0.5, 0).build(); legs.push(l); }
  return { g, body, neck, head, legs, rig: R };
}
function spawnDeerHerd(center, n) {
  for (let i = 0; i < n; i++) {
    const d = makeDeer(); const p = new V3(center.x + rr(-8, 8), 0, center.z + rr(-8, 8)); p.y = getHeight(p.x, p.z);
    d.g.position.copy(p); d.g.scale.setScalar(rr(0.85, 1.1)); scene.add(d.g);
    CRITTERS.push({ kind: 'deer', ...d, pos: d.g.position, home: center.clone(), yaw: rr(0, TAU), speed: 0, target: null, wait: rr(0, 4), phase: rr(0, 10), flee: 0 });
  }
}
function makeJelly() {
  const g = new THREE.Group();
  const hue = pick([0x8ae8ff, 0xff9ae8, 0xb89aff]);
  const bell = mesh(new THREE.SphereGeometry(0.7, 16, 10, 0, TAU, 0, Math.PI * 0.55), M(hue, { glow: 0.9, opacity: 0.55, side: THREE.DoubleSide }), 0, 0, 0, g); bell.castShadow = false;
  mesh(new THREE.SphereGeometry(0.22, 10, 8), M(hue, { glow: 3 }), 0, 0.15, 0, g).castShadow = false;
  const tent = [];
  for (let k = 0; k < 7; k++) { const t = pivot(g, Math.cos(k * 0.9) * 0.35, 0, Math.sin(k * 0.9) * 0.35); mesh(new THREE.CylinderGeometry(0.015, 0.006, 2.4, 3), M(hue, { glow: 1.5, opacity: 0.6 }), 0, -1.2, 0, t).castShadow = false; tent.push(t); }
  return { g, bell, tent };
}
function spawnJellies(center, n, spread) {
  for (let i = 0; i < n; i++) {
    const j = makeJelly(); const p = new V3(center.x + rr(-spread, spread), 0, center.z + rr(-spread, spread));
    p.y = Math.max(getHeight(p.x, p.z), 0) + rr(3, 9);
    j.g.position.copy(p); j.g.scale.setScalar(rr(0.7, 1.6)); scene.add(j.g);
    CRITTERS.push({ kind: 'jelly', ...j, pos: j.g.position, home: p.clone(), phase: rr(0, 10), drift: new V3(rr(-1, 1), 0, rr(-1, 1)).normalize() });
  }
}
function makeWhale() {
  const g = new THREE.Group(); const B = new Batch(); const F = new Frame(B, 0, 0, 0);
  const body = new THREE.SphereGeometry(10, 28, 18); body.scale(1, 0.85, 3.4);
  const bp = body.attributes.position; for (let i = 0; i < bp.count; i++) { const z = bp.getZ(i); if (z > 20) bp.setY(i, bp.getY(i) * (1 + (z - 20) * 0.02)); }
  body.computeVertexNormals();
  const top = col(0x3a4a7a), belly = col(0xe8dcc8);
  F.put(body, null, 0, 0, 0, { paint: (() => { const c = new THREE.Color(); return (x, y, z) => c.copy(belly).lerp(top, sstep(-4, 3, y + Math.sin(z * 0.3) * 0.8)).multiplyScalar(0.85 + 0.2 * (noise(x * 0.2, z * 0.2) * 0.5 + 0.5)); })() });
  for (let k = 0; k < 14; k++) { const z = -24 + k * 3.6; for (const sx of [-1, 1]) F.sphere(0.7, sx * 7.5 * Math.cos(z / 36), -1 + Math.sin(k) * 0.5, z, col(0x9af0ff), { glow: 2.6, detail: 0 }); }
  for (let k = 0; k < 8; k++) F.put(new THREE.ConeGeometry(0.6, 3, 5), col(0x5a6a9a), 0, 8, -10 + k * 3.5, { rx: -0.6 });
  B.build(true).forEach(m => { scene.remove(m); g.add(m); });
  const finMat = M(0x3a4a7a, { side: THREE.DoubleSide });
  const fins = [];
  for (const sx of [-1, 1]) { const fp = pivot(g, sx * 8, -3, 10); const fm = mesh(new THREE.BoxGeometry(16, 0.6, 6), finMat, sx * 8, 0, 0, fp); fm.rotation.y = sx * 0.4; fins.push(fp); }
  const tail = pivot(g, 0, 0, -32);
  mesh(new THREE.CylinderGeometry(3, 5, 14, 12), M(0x3a4a7a), 0, 0, -6, tail).rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(26, 0.6, 7), finMat, 0, 0, -14, tail);
  g.traverse(m => { if (m.isMesh) m.castShadow = false; });
  return { g, fins, tail };
}
function spawnWhales() {
  for (const p of [{ r: 520, y: 240, s: 0.011, o: 0 }, { r: 380, y: 200, s: -0.015, o: 2 }, { r: 760, y: 280, s: 0.009, o: 4 }, { r: 650, y: 230, s: -0.01, o: 1 }]) { const w = makeWhale(); scene.add(w.g); w.g.scale.setScalar(rr(0.8, 1.2)); CRITTERS.push({ kind: 'whale', ...w, pos: w.g.position, path: p, phase: rr(0, 10), sang: 0 }); }
}
let birds;
function spawnBirds() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.3, -1, 0.1, -0.2, 0, 0, -0.1, 0, 0, 0.3, 0, 0, -0.1, 1, 0.1, -0.2]), 3));
  g.computeVertexNormals();
  const mat = atmos(new THREE.MeshStandardMaterial({ color: 0x1a1a22, side: THREE.DoubleSide }), { vBegin: `transformed.y += abs(position.x) * sin(uTime*11. + float(gl_InstanceID)*1.7) * 0.7;` });
  const N = 80; birds = new THREE.InstancedMesh(g, mat, N); birds.frustumCulled = false; scene.add(birds);
  birds.userData.flocks = [];
  for (let f = 0; f < 7; f++) birds.userData.flocks.push({ c: new V3(rr(-800, 800), rr(60, 120), rr(-800, 800)), r: rr(30, 70), s: rr(0.15, 0.3) * (rand() < 0.5 ? 1 : -1), o: [] });
  for (let i = 0; i < N; i++) birds.userData.flocks[i % 7].o.push({ i, a: rr(0, TAU), dy: rr(-5, 5), dr: rr(-8, 8) });
}
const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion();
function updateCritters(dt, t, player) {
  for (const c of CRITTERS) {
    if (c.kind === 'deer') {
      const dx = c.pos.x - player.pos.x, dz = c.pos.z - player.pos.z, d = Math.hypot(dx, dz);
      if (d > 260) { c.g.visible = false; continue; } c.g.visible = true;
      setOutlines(c.rig, d < Q.outlines);
      if (d < 13 && player.speed > 2.5) c.flee = 4;
      let sp = 0;
      if (c.flee > 0) { c.flee -= dt; c.yaw += angDiff(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 5); sp = 9; c.target = null; }
      else if (c.target) { const tx = c.target.x - c.pos.x, tz = c.target.z - c.pos.z; if (Math.hypot(tx, tz) < 1) { c.target = null; c.wait = rr(3, 9); } else { c.yaw += angDiff(c.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 2); sp = 1.6; } }
      else if ((c.wait -= dt) < 0) c.target = new V3(c.home.x + rr(-25, 25), 0, c.home.z + rr(-25, 25));
      c.speed += (sp - c.speed) * Math.min(1, dt * 3);
      const nx = c.pos.x + Math.sin(c.yaw) * c.speed * dt, nz = c.pos.z + Math.cos(c.yaw) * c.speed * dt;
      if (getHeight(nx, nz) > 0.8) { c.pos.x = nx; c.pos.z = nz; } else { c.yaw += 1.5; c.target = null; }
      resolveCollisions(c.pos, 0.5, c.pos.y);
      if (c.pos.distanceTo(c.home) > 70) c.home.copy(c.pos);
      c.pos.y = groundAt(c.pos.x, c.pos.z, c.pos.y + 0.5);
      c.g.rotation.y = c.yaw;
      c.phase += dt * (c.speed > 4 ? 11 : 6) * (c.speed > 0.3 ? 1 : 0);
      const a = Math.min(c.speed / 2, 1);
      c.legs.forEach((l, i) => l.rotation.x = Math.sin(c.phase + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * 0.6 * a);
      c.body.position.y = 1.05 + (c.speed > 4 ? Math.abs(Math.sin(c.phase)) * 0.25 : 0);
      const grazing = c.speed < 0.3 && Math.sin(t * 0.3 + c.phase) > 0.2;
      c.neck.rotation.x += ((grazing ? 1.9 : 0.5) - c.neck.rotation.x) * Math.min(1, dt * 2);
    } else if (c.kind === 'jelly') {
      if (c.pos.distanceToSquared(player.pos) > 300 * 300) { c.g.visible = false; continue; } c.g.visible = true;
      c.phase += dt;
      const pulse = Math.sin(c.phase * 2.2);
      c.bell.scale.set(1 + pulse * 0.08, 1 - pulse * 0.12, 1 + pulse * 0.08);
      c.pos.x += c.drift.x * dt * 0.4; c.pos.z += c.drift.z * dt * 0.4;
      if (c.pos.distanceTo(c.home) > 14) c.drift.set(c.home.x - c.pos.x, 0, c.home.z - c.pos.z).normalize();
      c.pos.y = c.home.y + Math.sin(c.phase * 0.5) * 1.2 + Math.max(0, pulse) * 0.2;
      c.tent.forEach((tt, i) => { tt.rotation.x = Math.sin(c.phase * 1.7 + i) * 0.25; tt.rotation.z = Math.cos(c.phase * 1.3 + i) * 0.25; });
    } else if (c.kind === 'whale') {
      c.phase += dt;
      const P = c.path; const a = c.phase * P.s + P.o;
      const nx = Math.cos(a) * P.r, nz = Math.sin(a) * P.r * 0.8, ny = P.y + Math.sin(c.phase * 0.2) * 12;
      const dir = new V3(nx - c.pos.x, ny - c.pos.y, nz - c.pos.z);
      c.pos.set(nx, ny, nz);
      if (dir.lengthSq() > 1e-6) { c.g.rotation.y = Math.atan2(dir.x, dir.z); c.g.rotation.x = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.6; c.g.rotation.z = Math.sign(P.s) * -0.12; }
      c.tail.rotation.x = Math.sin(c.phase * 0.9) * 0.22;
      c.fins.forEach((f, i) => f.rotation.z = Math.sin(c.phase * 0.9 + 1) * 0.25 * (i ? 1 : -1));
      const d = c.pos.distanceTo(player.pos); c.sang -= dt;
      if (d < 320 && c.sang < 0) { c.sang = rr(18, 40); if (typeof AUDIO !== 'undefined') AUDIO.whale(clamp(1 - d / 320) * 0.9); }
    }
  }
  if (birds) {
    for (const f of birds.userData.flocks) {
      for (const b of f.o) {
        b.a += f.s * dt;
        const r = f.r + b.dr; const x = f.c.x + Math.cos(b.a) * r, z = f.c.z + Math.sin(b.a) * r, y = f.c.y + b.dy + Math.sin(t * 0.5 + b.i) * 2;
        _bq.setFromEuler(_e.set(0, -b.a - (f.s > 0 ? 0 : Math.PI), f.s > 0 ? -0.3 : 0.3));
        _bm.compose(_s3.set(x, y, z), _bq, new V3(1.4, 1.4, 1.4));
        birds.setMatrixAt(b.i, _bm);
      }
      f.c.x += Math.sin(t * 0.05 + f.r) * dt * 3; f.c.z += Math.cos(t * 0.04 + f.r) * dt * 3;
    }
    birds.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Hollow enemy models ----------
function makeHollow(kind) {
  const g = new THREE.Group(); const R = { g, kind };
  const ink = M(0x0c0812, { ink: '0.55,0.12,0.75' });
  const eye = M(kind === 'sentinel' ? 0xb070ff : 0xff6a2a, { glow: 5 });
  if (kind === 'shade') {
    R.body = pivot(g, 0, 1.3, 0);
    const robe = new THREE.ConeGeometry(0.55, 1.8, 10, 4, true); const rp = robe.attributes.position;
    for (let i = 0; i < rp.count; i++) { const y = rp.getY(i); if (y < -0.85) rp.setY(i, y + Math.sin(i * 2.7) * 0.25); }
    robe.computeVertexNormals();
    mesh(robe, M(0x0c0812, { ink: '0.55,0.12,0.75', side: THREE.DoubleSide }), 0, -0.2, 0, R.body);
    R.head = pivot(R.body, 0, 0.85, 0);
    mesh(new THREE.SphereGeometry(0.3, 12, 10), ink, 0, 0, 0, R.head).scale.set(1, 1.1, 1);
    mesh(new THREE.ConeGeometry(0.34, 0.6, 10), ink, 0, 0.25, -0.05, R.head).rotation.x = -0.4;
    for (const sx of [-0.1, 0.1]) { const e = mesh(new THREE.SphereGeometry(0.05, 8, 6), eye, sx, 0.02, 0.26, R.head); e.scale.set(1.4, 0.7, 1); e.castShadow = false; }
    R.arms = [];
    for (const sx of [-1, 1]) { const a = pivot(R.body, sx * 0.4, 0.55, 0); mesh(new THREE.ConeGeometry(0.08, 1.1, 5), ink, 0, -0.55, 0, a).rotation.x = Math.PI; R.arms.push(a); }
    Object.assign(R, { hp: 45, speed: 5.2, reach: 2.4, dmg: 14, windup: 0.62, radius: 0.7, height: 2.4 });
  } else if (kind === 'thorn') {
    R.body = pivot(g, 0, 1.2, 0);
    const bark = M(0x1a120e, { ink: '0.9,0.35,0.08' });
    mesh(new THREE.DodecahedronGeometry(0.9, 1), bark, 0, 0, 0, R.body).scale.set(1, 0.8, 1.6);
    for (let k = 0; k < 9; k++) { const s = mesh(new THREE.ConeGeometry(0.14, rr(0.6, 1.1), 5), bark, rr(-0.4, 0.4), 0.6, -1 + k * 0.25, R.body); s.rotation.x = -0.5; s.rotation.z = rr(-0.5, 0.5); }
    for (let k = 0; k < 5; k++) { const c = mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), M(0xff6a1a, { glow: 4 }), rr(-0.6, 0.6), rr(-0.2, 0.3), rr(-1, 1), R.body); c.rotation.z = rr(-1, 1); c.castShadow = false; }
    R.head = pivot(R.body, 0, 0.1, 1.4);
    mesh(new THREE.BoxGeometry(0.7, 0.55, 0.8), bark, 0, 0, 0.1, R.head);
    for (const sx of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(0.1, 0.9, 5), bark, sx * 0.35, 0.35, 0, R.head); h.rotation.z = -sx * 0.8; h.rotation.x = 0.5; mesh(new THREE.SphereGeometry(0.06, 6, 4), eye, sx * 0.2, 0.08, 0.5, R.head).castShadow = false; }
    R.legs = [];
    for (const [lx, lz] of [[-0.55, 0.8], [0.55, 0.8], [-0.55, -0.8], [0.55, -0.8]]) { const l = pivot(R.body, lx, -0.3, lz); mesh(capsule(0.14, 0.6), bark, 0, -0.45, 0, l); R.legs.push(l); }
    Object.assign(R, { hp: 95, speed: 4.2, reach: 3, dmg: 22, windup: 0.85, radius: 1.3, height: 2.2 });
  } else if (kind === 'moth') {
    R.body = pivot(g, 0, 3.2, 0);
    mesh(capsule(0.22, 0.7), ink, 0, 0, 0, R.body).rotation.x = Math.PI / 2 - 0.4;
    for (const sx of [-0.09, 0.09]) mesh(new THREE.SphereGeometry(0.07, 8, 6), eye, sx, 0.15, 0.48, R.body).castShadow = false;
    R.wings = [];
    const wingMat = M(0x2a1236, { ink: '0.9,0.2,0.6', side: THREE.DoubleSide });
    for (const sx of [-1, 1]) for (const [wz, s] of [[0.15, 1], [-0.25, 0.7]]) {
      const w = pivot(R.body, sx * 0.15, 0.05, wz);
      const wg = new THREE.CircleGeometry(1.1 * s, 7); wg.scale(1, 0.6, 1); wg.rotateX(-Math.PI / 2); wg.translate(sx * 1.0 * s, 0, 0);
      mesh(wg, wingMat, 0, 0, 0, w);
      const sp = mesh(new THREE.SphereGeometry(0.12 * s, 8, 6), M(0xff4ab0, { glow: 3 }), sx * 1.0 * s, 0.03, 0, w); sp.scale.y = 0.3; sp.castShadow = false;
      R.wings.push({ w, sx });
    }
    Object.assign(R, { hp: 35, speed: 4.5, reach: 16, dmg: 12, windup: 0.75, radius: 0.9, height: 4, ranged: true });
  } else if (kind === 'sentinel') {
    R.body = pivot(g, 0, 2.3, 0);
    const stone = M(0x221e2a, { ink: '0.55,0.3,0.95' });
    mesh(new THREE.DodecahedronGeometry(1.4, 0), stone, 0, 0.6, 0, R.body).scale.set(1.25, 1, 0.9);
    R.core = mesh(new THREE.IcosahedronGeometry(0.42, 1), M(0xb070ff, { glow: 5 }), 0, 0.6, 1.05, R.body); R.core.castShadow = false;
    for (let k = 0; k < 7; k++) { const c = mesh(new THREE.OctahedronGeometry(0.35, 0), M(0xb070ff, { glow: 2.2 }), rr(-0.9, 0.9), 1.4 + rr(0, 0.6), -0.6 + rr(-0.3, 0.3), R.body); c.scale.y = rr(2.5, 4); c.rotation.z = rr(-0.6, 0.6); c.castShadow = false; }
    R.head = pivot(R.body, 0, 1.9, 0.3);
    mesh(new THREE.BoxGeometry(0.8, 0.6, 0.7), stone, 0, 0, 0, R.head);
    mesh(new THREE.BoxGeometry(0.5, 0.08, 0.05), eye, 0, 0.02, 0.36, R.head).castShadow = false;
    R.arms = [];
    for (const sx of [-1, 1]) { const a = pivot(R.body, sx * 1.75, 1.0, 0); mesh(new THREE.DodecahedronGeometry(0.55, 0), stone, 0, -0.4, 0, a); mesh(new THREE.BoxGeometry(0.75, 1.6, 0.75), stone, 0, -1.4, 0, a); mesh(new THREE.DodecahedronGeometry(0.65, 0), stone, 0, -2.3, 0, a); R.arms.push(a); }
    R.legs = [];
    for (const sx of [-1, 1]) { const l = pivot(R.body, sx * 0.7, -0.6, 0); mesh(new THREE.BoxGeometry(0.7, 1.6, 0.7), stone, 0, -0.8, 0, l); R.legs.push(l); }
    Object.assign(R, { hp: 340, speed: 2.6, reach: 5.2, dmg: 32, windup: 1.15, radius: 2.0, height: 5.2, elite: true });
  }
  R.maxHp = R.hp;
  return R;
}
