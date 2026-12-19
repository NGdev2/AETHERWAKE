import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

/* =========================================================================
   AETHERWAKE — core: math, noise, world generation, shared shader plumbing
   ========================================================================= */
const V3 = THREE.Vector3, V2 = THREE.Vector2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rand = mulberry32(33);
const rr = (a, b) => a + (b - a) * rand();
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const col = (hex) => new THREE.Color(hex);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// ---------- simplex noise ----------
const SIMPLEX = (() => {
  const r = mulberry32(1337);
  const p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const perm = new Uint8Array(512); for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const g = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  return function (xin, yin) {
    const s = (xin + yin) * F2; const i = Math.floor(xin + s), j = Math.floor(yin + s);
    const t = (i + j) * G2; const x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n = 0, tt;
    tt = 0.5 - x0 * x0 - y0 * y0; if (tt > 0) { const q = g[perm[ii + perm[jj]] & 7]; tt *= tt; n += tt * tt * (q[0] * x0 + q[1] * y0); }
    tt = 0.5 - x1 * x1 - y1 * y1; if (tt > 0) { const q = g[perm[ii + i1 + perm[jj + j1]] & 7]; tt *= tt; n += tt * tt * (q[0] * x1 + q[1] * y1); }
    tt = 0.5 - x2 * x2 - y2 * y2; if (tt > 0) { const q = g[perm[ii + 1 + perm[jj + 1]] & 7]; tt *= tt; n += tt * tt * (q[0] * x2 + q[1] * y2); }
    return 70 * n;
  };
})();
const noise = SIMPLEX;
function fbm(x, y, oct = 4) { let a = 0.5, f = 1, s = 0; for (let i = 0; i < oct; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
function ridged(x, y, oct = 5) { let a = 0.5, f = 1, s = 0, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise(x * f, y * f)); n *= n; n *= w; w = clamp(n * 1.6); s += n * a; f *= 2.1; a *= 0.5; } return s; }

// ---------- world layout ----------
const WORLD = 2400, HALF = WORLD / 2, SEG = 768, CELL = WORLD / SEG, NV = SEG + 1;
const VILLAGE = new V2(0, 70);
const TREE_POS = new V2(0, -95);
const VOLCANO = new V2(880, -830);
const SEA = 0;
// dimensions: 'over' is the overworld, 'bliss' is the Blissless (its own heightfield, scene and physics)
let DIM = 'over';
const BHALF = 380, BSEG = 304, BCELL = BHALF * 2 / BSEG, BNV = BSEG + 1;
const B_HEIGHTS = new Float32Array(BNV * BNV);
let PORTAL_POS = null; // the Portal of Despair, placed after the heightfield exists
function blissHeightAt(x, z) {
  const gx = clamp((x + BHALF) / BCELL, 0, BSEG - 0.0001), gz = clamp((z + BHALF) / BCELL, 0, BSEG - 0.0001);
  const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, i = iz * BNV + ix;
  return lerp(lerp(B_HEIGHTS[i], B_HEIGHTS[i + 1], fx), lerp(B_HEIGHTS[i + BNV], B_HEIGHTS[i + BNV + 1], fx), fz);
}

// biome centers & spreads — north is -z
const BIOMES = [
  ['meadow', 0, 60, 470], ['frost', -40, -930, 420], ['volcanic', 860, -800, 380], ['autumn', 830, 20, 360],
  ['desert', 790, 800, 400], ['coast', 30, 1000, 380], ['marsh', -840, 170, 370], ['bloom', -800, -740, 390], ['lagoon', -860, 900, 330],
];
const BIOME_KEYS = BIOMES.map(b => b[0]);
const _bd = new Float64Array(BIOMES.length);
function biome(x, z, out = {}) {
  const wx = x + 120 * noise(x * 0.0022 + 9, z * 0.0022), wz = z + 120 * noise(x * 0.0022, z * 0.0022 + 31);
  let mn = 1e9;
  for (let i = 0; i < BIOMES.length; i++) { const b = BIOMES[i]; const d = ((wx - b[1]) ** 2 + (wz - b[2]) ** 2) / (b[3] * b[3]); _bd[i] = d; if (d < mn) mn = d; }
  let s = 0;
  for (let i = 0; i < BIOMES.length; i++) { const w = Math.exp(-(_bd[i] - mn) * 5); _bd[i] = w; s += w; }
  for (let i = 0; i < BIOMES.length; i++) out[BIOME_KEYS[i]] = _bd[i] / s;
  return out;
}
const BCACHE = new Float32Array(NV * NV * BIOMES.length);
function biomeCached(i, out) { const o = i * BIOMES.length; for (let k = 0; k < BIOMES.length; k++) out[BIOME_KEYS[k]] = BCACHE[o + k]; return out; }
function riverX(z) { return 250 + 80 * Math.sin(z * 0.0045) + 30 * Math.sin(z * 0.013 + 1.3); }

const HB = { // per-biome height functions
  meadow: (x, z) => 7 + fbm(x * 0.0024, z * 0.0024, 5) * 20 + fbm(x * 0.013, z * 0.013, 3) * 2.6 + Math.max(0, fbm(x * 0.0042 + 10, z * 0.0042 - 5, 4)) * 46,
  frost: (x, z) => { const r = ridged(x * 0.0021 + 3, z * 0.0021 + 7, 5); return 30 + Math.max(0, fbm(x * 0.0016 + 40, z * 0.0016, 3)) * 100 + r * r * 190 + fbm(x * 0.02, z * 0.02, 2) * 5; },
  volcanic: (x, z) => {
    let h = 18 + ridged(x * 0.003 + 11, z * 0.003, 4) * 55 + fbm(x * 0.012, z * 0.012, 3) * 4;
    const d = Math.hypot(x - VOLCANO.x, z - VOLCANO.y);
    h += 250 * Math.pow(Math.max(0, 1 - d / 300), 1.7);
    h -= 75 * Math.pow(Math.max(0, 1 - d / 55), 1.4);
    const ch = Math.abs(noise(x * 0.0035 + 5, z * 0.0035 - 9));
    if (d > 70 && d < 520) h -= (1 - sstep(0.0, 0.045, ch)) * 7;
    return h;
  },
  autumn: (x, z) => { let ah = 18 + fbm(x * 0.0048 + 3, z * 0.0048, 4) * 50; const tf = ah / 11, tb = Math.floor(tf); ah = (tb + sstep(0.72, 1.0, tf - tb)) * 11; return ah + HB.meadow(x, z) * 0.25; },
  desert: (x, z) => {
    const dune = 12 + 9 * Math.sin(x * 0.017 + 2.5 * noise(x * 0.003, z * 0.003)) * Math.cos(z * 0.009) + 11 * Math.pow(1 - Math.abs(noise(x * 0.007, z * 0.0035)), 2);
    const m = fbm(x * 0.003 + 77, z * 0.003, 3);
    return dune + sstep(0.22, 0.27, m) * 42 + sstep(0.36, 0.4, m) * 22;
  },
  coast: (x, z) => {
    const wz = z + 50 * noise(x * 0.005, 77);
    let h = lerp(HB.meadow(x, z) * 0.7, -26, sstep(840, 1040, wz));
    h += Math.pow(Math.max(0, noise(x * 0.016 + 4, z * 0.016 - 2) - 0.45), 1.5) * 150 * sstep(900, 980, wz) * (1 - sstep(1080, 1120, wz));
    return h;
  },
  marsh: (x, z) => 1.0 + fbm(x * 0.011, z * 0.011, 4) * 5.0 + Math.max(0, fbm(x * 0.004, z * 0.004 + 50, 3)) * 14,
  bloom: (x, z) => 26 + fbm(x * 0.0019 + 20, z * 0.0019, 4) * 44 + Math.max(0, fbm(x * 0.005, z * 0.005 + 3, 3)) * 38 + fbm(x * 0.015, z * 0.015, 2) * 2,
  lagoon: (x, z) => -3.6 + fbm(x * 0.01, z * 0.01, 3) * 2.2 + Math.pow(Math.max(0, noise(x * 0.011 + 3, z * 0.011 - 8) - 0.42), 1.1) * 17,
};

const _hb = {};
function computeHeight(x, z, idx = -1) {
  const B = biome(x, z, _hb);
  if (idx >= 0) for (let k = 0; k < BIOMES.length; k++) BCACHE[idx * BIOMES.length + k] = B[BIOME_KEYS[k]];
  let h = 0;
  for (const k of BIOME_KEYS) if (B[k] > 0.002) h += B[k] * HB[k](x, z);
  // ocean ring east/west/south, mountain wall north
  const ex = Math.max(Math.abs(x), z) + 40 * noise(z * 0.004 + x * 0.004, 3);
  h = lerp(h, -32, sstep(1020, 1150, ex) * (1 - sstep(-800, -1000, z)));
  h += sstep(-950, -1180, z) * 120;
  // river gorge
  const rm = (1 - sstep(8, 32, Math.abs(x - riverX(z)))) * sstep(-700, -600, z) * (1 - B.volcanic) * (1 - B.desert * 0.6);
  h = lerp(h, -3.5, rm * 0.96);
  // Lumen Tree hill
  const dt = Math.hypot(x - TREE_POS.x, z - TREE_POS.y);
  h += 34 * Math.exp(-((dt / 85) ** 2));
  h = lerp(h, 40, (1 - sstep(16, 42, dt)) * 0.7);
  // Hearthmere village shelf
  const dv = Math.hypot(x - VILLAGE.x, z - VILLAGE.y);
  h = lerp(h, 9 + fbm(x * 0.02, z * 0.02, 2) * 0.6, 1 - sstep(70, 125, dv));
  return h;
}

// roads radiating from Hearthmere help orientation without words
const PATHS = [
  [[0, 70], [0, 20], [-8, -40], [0, -60]],
  [[0, 70], [80, 60], [200, 30], [330, 20], [520, 40], [760, 40]],
  [[0, 70], [-90, 90], [-260, 90], [-450, 110], [-720, 150]],
  [[0, 70], [30, 160], [70, 330], [60, 520], [40, 760]],
  [[-8, -40], [-50, -170], [-60, -360], [-30, -560]],
  [[0, -60], [160, -200], [360, -360], [560, -520], [700, -620]],
  [[-8, -40], [-200, -200], [-420, -400], [-640, -580]],
  [[60, 330], [260, 420], [480, 560], [680, 700]],
];
function distSeg(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az; const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
function pathDist(x, z) {
  let d = 1e9; const wx = x + 7 * noise(x * 0.03, z * 0.03), wz = z + 7 * noise(x * 0.03 + 5, z * 0.03);
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, distSeg(wx, wz, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]));
  return d;
}

// generated data
const HEIGHTS = new Float32Array(NV * NV);
const GRASSDATA = new Uint8Array(NV * NV * 4);
const BIOMEDATA = new Uint8Array(NV * NV * 4);   // meadow, autumn, marsh, frost
const BIOMEDATA2 = new Uint8Array(NV * NV * 4);  // desert, volcanic, bloom, coast+lagoon
let terrainColors, terrainGlow;

function getHeight(x, z) {
  if (DIM === 'bliss') return blissHeightAt(x, z);
  if (DIM === 'limbo') return limboHeightAt(x, z);
  if (DIM === 'vault') return vaultFloorAt(x, z);
  const gx = clamp((x + HALF) / CELL, 0, SEG - 0.0001), gz = clamp((z + HALF) / CELL, 0, SEG - 0.0001);
  const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
  const i = iz * NV + ix;
  return lerp(lerp(HEIGHTS[i], HEIGHTS[i + 1], fx), lerp(HEIGHTS[i + NV], HEIGHTS[i + NV + 1], fx), fz);
}
function lavaAt(x, z) {
  if (!terrainGlow || DIM !== 'over') return 0;
  const ix = Math.round(clamp((x + HALF) / CELL, 0, SEG)), iz = Math.round(clamp((z + HALF) / CELL, 0, SEG));
  return terrainGlow[iz * NV + ix];
}
function getNormal(x, z, out = new V3()) {
  const e = CELL;
  return out.set(getHeight(x - e, z) - getHeight(x + e, z), 2 * e, getHeight(x, z - e) - getHeight(x, z + e)).normalize();
}
function generateHeights(onProgress) {
  for (let iz = 0; iz < NV; iz++) {
    const z = -HALF + iz * CELL;
    for (let ix = 0; ix < NV; ix++) HEIGHTS[iz * NV + ix] = computeHeight(-HALF + ix * CELL, z, iz * NV + ix);
    if (onProgress && iz % 64 === 0) onProgress(iz / NV);
  }
}

const PAL = {
  meadow: [col(0x5f8f2c), col(0x86a53a)], autumn: [col(0xb87a2a), col(0xd39a3a)], marsh: [col(0x31523f), col(0x4a3f62)],
  frost: [col(0x6f8f7a), col(0x8aa49a)], coast: [col(0x7d9a40), col(0x9aa955)], desert: [col(0xd8a868), col(0xe8c48a)],
  volcanic: [col(0x3a3230), col(0x5a4a42)], bloom: [col(0x7aa848), col(0xa8c060)], lagoon: [col(0xe8dcb0), col(0xf4ead0)],
  sand: col(0xd8c08a), wetsand: col(0x8f7d5c), blacksand: col(0x2a2628), whitesand: col(0xf2e6c4),
  rock: col(0x6e655a), frostrock: col(0x5f6878), snow: col(0xf4f8ff), path: col(0x8a7a62), under: col(0x6b6047), marshrock: col(0x3d3a48),
  strata: [col(0xb8683a), col(0xd8945a), col(0xa85a34), col(0xe0b07a)], basalt: col(0x26201f), lava: col(0xff6a10),
};
const GRASS_DENS = { meadow: 1, autumn: 0.9, marsh: 0.75, frost: 0.55, coast: 0.8, desert: 0.07, volcanic: 0.12, bloom: 1, lagoon: 0.55 };
const _c = new THREE.Color(), _c2 = new THREE.Color();
function groundColor(x, z, h, ny, B, out) {
  const n1 = noise(x * 0.02, z * 0.02) * 0.5 + 0.5, n2 = noise(x * 0.11, z * 0.11) * 0.5 + 0.5;
  out.setRGB(0, 0, 0); let grass = 0;
  for (const k of BIOME_KEYS) { const w = B[k]; if (w <= 0.001) continue; _c.copy(PAL[k][0]).lerp(PAL[k][1], n1); out.r += _c.r * w; out.g += _c.g * w; out.b += _c.b * w; grass += GRASS_DENS[k] * w; }
  // shoreline sands
  const beach = (1 - sstep(1.2, 4.5 + n2 * 2, h)) * (1 - B.marsh * 0.85);
  if (beach > 0) { out.lerp(B.volcanic > 0.5 ? PAL.blacksand : B.lagoon > 0.4 ? PAL.whitesand : h < 0.6 ? PAL.wetsand : PAL.sand, beach); grass *= 1 - beach; }
  if (h < 0) { out.lerp(B.lagoon > 0.4 ? col(0xe0d4a8) : PAL.under, clamp(-h / 3)); grass = 0; }
  const snow = sstep(95 + n1 * 40, 130 + n1 * 40, h) * sstep(0.62, 0.8, ny) * (1 - B.desert) * (1 - B.lagoon);
  const rock = 1 - sstep(0.7, 0.86, ny + n2 * 0.06);
  if (rock > 0) {
    if (B.desert > 0.5) _c2.copy(PAL.strata[Math.floor(Math.abs(h + noise(x * 0.01, z * 0.01) * 3) / 3.2) % 4]);
    else if (B.volcanic > 0.5) _c2.copy(PAL.basalt);
    else _c2.copy(B.frost > 0.5 ? PAL.frostrock : B.marsh > 0.5 ? PAL.marshrock : PAL.rock).multiplyScalar(0.8 + n2 * 0.4);
    out.lerp(_c2, rock); grass *= 1 - rock;
  }
  if (snow > 0) { out.lerp(PAL.snow, snow * (B.volcanic > 0.5 ? 0.5 : 1)); grass *= 1 - snow; }
  const pd = pathDist(x, z);
  const path = (1 - sstep(1.6, 3.4, pd)) * (h > 0.5 ? 1 : 0);
  if (path > 0) { out.lerp(PAL.path, path * 0.92); grass *= 1 - path; }
  const dv = Math.hypot(x - VILLAGE.x, z - VILLAGE.y);
  if (dv < 34) { const pl = 1 - sstep(20, 34, dv); out.lerp(PAL.path, pl * 0.55); grass *= 1 - pl * 0.85; }
  if (B.frost > 0.5 && h > 70) grass *= 0.6;
  return grass;
}
function lavaAmount(x, z, h, B) {
  if (B.volcanic < 0.35) return 0;
  const d = Math.hypot(x - VOLCANO.x, z - VOLCANO.y);
  let g = 0;
  if (d < 46) g = Math.max(g, sstep(46, 30, d));
  const ch = Math.abs(noise(x * 0.0035 + 5, z * 0.0035 - 9));
  if (d > 70 && d < 520) g = Math.max(g, (1 - sstep(0.012, 0.03, ch)) * sstep(0.5, 0.8, B.volcanic));
  return g;
}
function generateColors(onProgress) {
  terrainColors = new Float32Array(NV * NV * 3);
  terrainGlow = new Float32Array(NV * NV);
  const n = new V3(), c = new THREE.Color(), B = {};
  for (let iz = 0; iz < NV; iz++) {
    const z = -HALF + iz * CELL;
    for (let ix = 0; ix < NV; ix++) {
      const x = -HALF + ix * CELL, i = iz * NV + ix, h = HEIGHTS[i];
      getNormal(x, z, n);
      biomeCached(i, B);
      let g = groundColor(x, z, h, n.y, B, c);
      const lava = lavaAmount(x, z, h, B);
      if (lava > 0) { c.lerp(PAL.lava, lava); g *= 1 - lava; terrainGlow[i] = lava; }
      terrainColors[i * 3] = c.r; terrainColors[i * 3 + 1] = c.g; terrainColors[i * 3 + 2] = c.b;
      const k = i * 4;
      const bl = B.bloom;
      GRASSDATA[k] = Math.sqrt(clamp(c.r * 1.08 + bl * 0.05)) * 255; GRASSDATA[k + 1] = Math.sqrt(clamp(c.g * 1.12)) * 255; GRASSDATA[k + 2] = Math.sqrt(clamp(c.b * 1.0 + bl * 0.03)) * 255;
      GRASSDATA[k + 3] = clamp(g * (h > 0.4 ? 1 : 0)) * 255;
      BIOMEDATA[k] = B.meadow * 255; BIOMEDATA[k + 1] = B.autumn * 255; BIOMEDATA[k + 2] = B.marsh * 255; BIOMEDATA[k + 3] = B.frost * 255;
      BIOMEDATA2[k] = B.desert * 255; BIOMEDATA2[k + 1] = B.volcanic * 255; BIOMEDATA2[k + 2] = B.bloom * 255; BIOMEDATA2[k + 3] = clamp(B.coast + B.lagoon) * 255;
    }
    if (onProgress && iz % 64 === 0) onProgress(iz / NV);
  }
}

const REGIONS = {
  village: 'Hearthmere', tree: 'The Lumen Tree', meadow: 'The Verdant Reach', autumn: 'Emberwood', marsh: 'Gloamfen',
  frost: 'Frostspire Heights', coast: 'The Sunken Shore', desert: 'Sunscorch Dunes', volcanic: 'Cinderreach', bloom: 'Petalfall Vale', lagoon: 'The Azure Lagoon',
  portal: 'The Portal of Despair', bliss: 'The Blissless', blissHeart: 'The Withered Heart', blissRibs: 'The Ribs of the Old Whale', blissGrove: 'The Pale Grove', limbo: 'The Dimensional Limbo', vault: 'The Vault of the First Makers',
};
function regionAt(x, z) {
  if (DIM === 'bliss') return blissRegionAt(x, z);
  if (DIM === 'limbo') return 'limbo';
  if (DIM === 'vault') return 'vault';
  if (PORTAL_POS && Math.hypot(x - PORTAL_POS.x, z - PORTAL_POS.z) < 80) return 'portal';
  if (Math.hypot(x - VILLAGE.x, z - VILLAGE.y) < 120) return 'village';
  if (Math.hypot(x - TREE_POS.x, z - TREE_POS.y) < 95) return 'tree';
  const B = biome(x, z); let best = 'meadow', bv = 0;
  for (const k of BIOME_KEYS) if (B[k] > bv) { bv = B[k]; best = k; }
  return best;
}
function findLand(x, z, minH = 2, maxH = 80, maxSlope = 0.85) {
  const n = new V3();
  for (let r = 0; r < 300; r += 6) {
    const steps = Math.max(1, Math.floor(r / 3));
    for (let s = 0; s < steps; s++) {
      const a = s / steps * TAU + r * 0.37;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (Math.abs(px) > HALF - 60 || Math.abs(pz) > HALF - 60) continue;
      const h = getHeight(px, pz);
      if (h < minH || h > maxH) continue;
      if (getNormal(px, pz, n).y < maxSlope) continue;
      if (lavaAt(px, pz) > 0.05) continue;
      return new V3(px, h, pz);
    }
  }
  return new V3(x, getHeight(x, z), z);
}
function findWater(x, z, minDepth = 3) {
  for (let r = 0; r < 400; r += 8) for (let s = 0; s < Math.max(1, r / 4); s++) {
    const a = s / Math.max(1, r / 4) * TAU; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (Math.abs(px) > HALF - 40 || Math.abs(pz) > HALF - 40) continue;
    if (getHeight(px, pz) < -minDepth) return new V3(px, SEA, pz);
  }
  return new V3(x, SEA, z);
}

/* ---------- shared shader plumbing ---------- */
const U = {
  uTime: { value: 0 },
  uSunDir: { value: new V3(0.3, 0.5, 0.2).normalize() },
  uSunCol: { value: new THREE.Color(1, 0.9, 0.7) },
  uFogCol: { value: new THREE.Color(0.6, 0.65, 0.75) },
  uFogSun: { value: new THREE.Color(1, 0.8, 0.5) },
  uFogParams: { value: new V3(0.0035, 0.011, 0.00003) },
  uGlow: { value: 1 },
  uNight: { value: 0 },
  uPlayer: { value: new V3() },
  uWind: { value: 1 },
};
const GLSL_NOISE = /* glsl */`
float aw_hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float aw_noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(aw_hash(i),aw_hash(i+vec2(1,0)),f.x), mix(aw_hash(i+vec2(0,1)),aw_hash(i+vec2(1,1)),f.x), f.y); }
float aw_fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*aw_noise(p); p=p*2.03+17.1; a*=.5; } return s; }
float aw_caustic(vec2 p, float t){ vec2 i=floor(p), f=fract(p); float m1=1., m2=1.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(aw_hash(i+g), aw_hash(i+g+7.31)); o = 0.5+0.45*sin(t + 6.2831*o);
    float d = length(g+o-f); if(d<m1){ m2=m1; m1=d; } else if(d<m2) m2=d; }
  return 1.0 - smoothstep(0.0, 0.16, m2-m1); }
`;
const FOG_UNIFORMS = `uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uFogCol; uniform vec3 uFogSun; uniform vec3 uFogParams; uniform float uTime; uniform float uGlow; uniform float uNight;`;
const FOG_GLSL = /* glsl */`
{
  vec3 fd = vWPos - cameraPosition; float fdist = length(fd); vec3 fdir = fd / max(fdist, 1e-4);
  float k = uFogParams.y; float tt = fdir.y * fdist * k;
  float gg = abs(tt) > 1e-3 ? (1.0 - exp(-tt)) / tt : 1.0;
  float famt = uFogParams.x * exp(-max(cameraPosition.y, 0.0) * k) * fdist * gg + fdist * uFogParams.z;
  if (cameraPosition.y < 0.0) famt = fdist * 0.06;
  famt = 1.0 - exp(-famt);
  float sunA = pow(max(dot(fdir, uSunDir), 0.0), 6.0);
  vec3 fcol = cameraPosition.y < 0.0 ? vec3(0.02,0.12,0.16) : mix(uFogCol, uFogSun, sunA);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fcol, famt);
}
`;
function _hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function atmos(mat, o = {}) {
  const key = 'aw' + mat.type + _hash(JSON.stringify(Object.keys(o).filter(k => k !== 'uniforms').map(k => [k, o[k]])) + Object.keys(o.uniforms || {}).join(','));
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, o.uniforms || {});
    sh.vertexShader = `varying vec3 vWPos;\nuniform float uTime; uniform vec3 uPlayer; uniform float uWind;\n${GLSL_NOISE}\n${o.vHead || ''}\n` + sh.vertexShader;
    if (o.vNormal) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', o.vNormal);
    if (o.vBegin) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vBegin);
    sh.vertexShader = sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      #ifdef USE_INSTANCING
        vWPos = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
      #else
        vWPos = (modelMatrix * vec4(transformed,1.0)).xyz;
      #endif
      ${o.vEnd || ''}`);
    sh.fragmentShader = `varying vec3 vWPos;\n${FOG_UNIFORMS}\n${GLSL_NOISE}\n${o.fHead || ''}\n` + sh.fragmentShader;
    if (o.fColor) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.fColor);
    if (o.fNormal) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.fNormal);
    if (o.fEmissive) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.fEmissive);
    if (o.fEnd) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + o.fEnd);
    sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', FOG_GLSL);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// Geometry merge: everything static ends up as position/normal/color/aGlow/aWind
function prepGeo(geo, color = null, glow = 0, wind = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.color) { const c = new Float32Array(n * 3); const cc = color || new THREE.Color(1, 1, 1); for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  if (!g.attributes.aGlow) g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  if (!g.attributes.aWind) g.setAttribute('aWind', new THREE.BufferAttribute(new Float32Array(n).fill(wind), 1));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aGlow', 'aWind'].includes(k)) g.deleteAttribute(k);
  return g;
}
function mergeGeos(list) {
  let total = 0; for (const g of list) total += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  const spec = { position: 3, normal: 3, color: 3, aGlow: 1, aWind: 1 };
  for (const [k, s] of Object.entries(spec)) {
    const arr = new Float32Array(total * s); let o = 0;
    for (const g of list) { arr.set(g.attributes[k].array, o); o += g.attributes[k].count * s; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, s));
  }
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s3 = new V3(), _e = new THREE.Euler();
function paintGeo(geo, fn) {
  const p = geo.attributes.position, nrm = geo.attributes.normal, c = geo.attributes.color;
  for (let i = 0; i < p.count; i++) { const r = fn(p.getX(i), p.getY(i), p.getZ(i), nrm.getX(i), nrm.getY(i), nrm.getZ(i), i); c.setXYZ(i, r.r, r.g, r.b); }
  return geo;
}
function displace(geo, amt, freq, seed = 0) {
  const p = geo.attributes.position; const v = new V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = 1 + amt * noise(v.x * freq + seed, v.y * freq + v.z * freq * 0.7 - seed); p.setXYZ(i, v.x * d, v.y * d, v.z * d); }
  geo.computeVertexNormals(); return geo;
}
