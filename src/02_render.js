/* =========================================================================
   Renderer, sky, terrain, water, light, day cycle, HDR post-processing
   ========================================================================= */
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
let VIEW = null; // fixed render size (trailer capture); null = follow the window
const viewW = () => VIEW ? VIEW.w : innerWidth, viewH = () => VIEW ? VIEW.h : innerHeight;
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.15, 6500);
scene.add(camera);

const QUALITY = [
  { scale: 0.6, grass: 45000, flowers: 4000, shadow: 1024, samples: 0, treeFar: 600, outlines: 25 },
  { scale: 0.8, grass: 90000, flowers: 8000, shadow: 2048, samples: 4, treeFar: 900, outlines: 45 },
  { scale: 1.0, grass: 150000, flowers: 12000, shadow: 2048, samples: 4, treeFar: 1300, outlines: 70 },
];
let qLevel = 1;
try { const q = localStorage.getItem('aetherwake.q'); if (q !== null) qLevel = +q; } catch (e) { }
let Q = QUALITY[qLevel];

// ---------- lights ----------
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(Q.shadow, Q.shadow);
const SH = 75;
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 700 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0x9ab8ff, 0x3a2a18, 0.35);
scene.add(hemi);

// ---------- sky ----------
const SKY_FUNC = /* glsl */`
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uMoonDir;
vec3 skyColor(vec3 d, float clouds){
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h,0.,1.), 0.45));
  float sd = max(dot(d, uSunDir), 0.);
  vec3 hz = mix(uFogCol, uFogSun, pow(sd, 5.));
  col = mix(hz, col, smoothstep(-0.02, 0.28, h));
  if(h < 0.0) col = mix(hz, uFogCol*0.7, clamp(-h*3.,0.,1.));
  float sunUp = smoothstep(-0.12, 0.05, uSunDir.y);
  col += uSunCol * (pow(sd, 1400.)*60. + pow(sd, 90.)*1.2 + pow(sd, 10.)*0.35) * sunUp;
  float md = max(dot(d, uMoonDir), 0.);
  col += vec3(0.8,0.9,1.2) * (smoothstep(0.9993,0.9996,md)*6. + pow(md,60.)*0.25) * uNight;
  if(uNight > 0.01 && h > 0.0){
    vec3 sp = d*240.; vec3 ip = floor(sp); float r = fract(sin(dot(ip, vec3(12.9898,78.233,37.719)))*43758.5453);
    float star = step(0.9965, r) * smoothstep(0.5, 0.05, length(fract(sp)-0.5));
    col += vec3(0.9,0.95,1.2) * star * (0.6 + 0.4*sin(uTime*3. + r*80.)) * 3.0 * uNight * smoothstep(0.0, 0.25, h);
    vec2 ap = d.xz / (h + 0.25);
    float a1 = aw_fbm(vec2(ap.x*1.2 + uTime*0.02, ap.y*0.4));
    float band = exp(-pow((ap.y + 0.9 + (a1-0.5)*1.6)*2.2, 2.));
    float curtain = pow(aw_noise(vec2(ap.x*9. + uTime*0.15, 0.)), 2.);
    col += mix(vec3(0.1,1.0,0.6), vec3(0.6,0.3,1.0), clamp(h*2.,0.,1.)) * band * (0.4+curtain) * 0.55 * uNight * smoothstep(0.05,0.4,h);
  }
  if(h > -0.05 && clouds > 0.0){
    vec2 cp = d.xz / (h + 0.18) * 0.9 + vec2(uTime*0.004, uTime*0.0015);
    float c = aw_fbm(cp*1.2);
    float c2 = aw_fbm(cp*2.6 + 4.);
    float cov = smoothstep(0.48, 0.78, c*0.8 + c2*0.35);
    float lit = clamp(dot(normalize(vec3(d.x, 0.2, d.z)), normalize(vec3(uSunDir.x, 0.2, uSunDir.z)))*0.5+0.5, 0., 1.);
    vec3 cShadow = mix(uZenith*0.9, uFogCol*0.75, 0.5);
    vec3 cLit = mix(uFogCol*1.1, uSunCol*1.3, 0.55 + 0.45*lit) + uFogSun*pow(sd,8.)*1.5;
    vec3 cc = mix(cShadow, cLit, smoothstep(0.2, 0.95, c2 + lit*0.35));
    cc += uFogSun * smoothstep(0.3, 0.0, abs(cov-0.5)) * pow(sd, 4.) * 2.5;
    col = mix(col, cc, cov * smoothstep(-0.05, 0.12, h) * 0.92 * clouds);
  }
  return col;
}`;
const skyUniforms = {
  uSunDir: U.uSunDir, uSunCol: U.uSunCol, uFogCol: U.uFogCol, uFogSun: U.uFogSun, uTime: U.uTime, uNight: U.uNight,
  uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uScale: { value: 1 }, uMoonDir: { value: new V3() },
};
function makeSkyMat(scaleUniform) {
  return new THREE.ShaderMaterial({
    uniforms: { ...skyUniforms, uScale: scaleUniform },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `${FOG_UNIFORMS} uniform float uScale; varying vec3 vDir; ${GLSL_NOISE} ${SKY_FUNC}
      void main(){ gl_FragColor = vec4(skyColor(normalize(vDir), 1.0) * uScale, 1.); }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true,
  });
}
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), makeSkyMat(skyUniforms.uScale));
sky.frustumCulled = false; sky.renderOrder = -10;
scene.add(sky);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envScale = { value: 0.55 };
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), makeSkyMat(envScale)));
let envRT = null;
function refreshEnv() {
  const rt = pmrem.fromScene(envScene, 0.04, 0.1, 200);
  scene.environment = rt.texture;
  if (envRT) envRT.dispose();
  envRT = rt;
}

// ---------- terrain ----------
let terrain, heightTex, grassTex, biomeTex, biomeTex2;
function buildTerrain() {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(NV * NV * 3), nrm = new Float32Array(NV * NV * 3);
  const n = new V3();
  for (let iz = 0; iz < NV; iz++) for (let ix = 0; ix < NV; ix++) {
    const i = iz * NV + ix, x = -HALF + ix * CELL, z = -HALF + iz * CELL;
    pos[i * 3] = x; pos[i * 3 + 1] = HEIGHTS[i]; pos[i * 3 + 2] = z;
    getNormal(x, z, n); nrm[i * 3] = n.x; nrm[i * 3 + 1] = n.y; nrm[i * 3 + 2] = n.z;
  }
  const idx = new Uint32Array(SEG * SEG * 6); let k = 0;
  for (let iz = 0; iz < SEG; iz++) for (let ix = 0; ix < SEG; ix++) {
    const a = iz * NV + ix, b = a + 1, c = a + NV, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(terrainColors, 3));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(terrainGlow, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  const mat = atmos(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }), {
    vHead: 'attribute float aGlow; varying float vGlow;', vBegin: 'vGlow = aGlow;',
    fHead: 'varying float vGlow;',
    fColor: `
      float tn = aw_noise(vWPos.xz*0.45)*0.55 + aw_noise(vWPos.xz*1.9)*0.3 + aw_noise(vWPos.xz*7.0)*0.15;
      diffuseColor.rgb *= 0.78 + 0.42*tn;
      diffuseColor.rgb *= mix(0.65, 1.0, smoothstep(-0.2, 1.2, vWPos.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.55,0.85,0.9), smoothstep(0.0, -2.5, vWPos.y));`,
    fEmissive: `
      if (vGlow > 0.01) {
        float flow = aw_noise(vWPos.xz*0.12 + vec2(uTime*0.15, -uTime*0.1)) * 0.6 + aw_noise(vWPos.xz*0.5 - uTime*0.2)*0.4;
        float crust = smoothstep(0.42, 0.68, aw_noise(vWPos.xz*0.32 + uTime*0.04)) * smoothstep(0.3, 0.9, vGlow);
        vec3 lava = mix(vec3(1.5,0.22,0.02), vec3(3.0,1.2,0.2), smoothstep(0.35, 0.8, flow)) * (1.0 - crust*0.88);
        totalEmissiveRadiance += lava * vGlow * vGlow * (0.8 + 0.2*sin(uTime*1.7 + vWPos.x*0.07));
        diffuseColor.rgb *= 1.0 - vGlow*0.8;
      }
      if (vWPos.y < 0.3) {
        float ca = aw_caustic(vWPos.xz*0.32, uTime*1.3) * 0.7 + aw_caustic(vWPos.xz*0.55 + 3.1, -uTime*1.1) * 0.5;
        float att = smoothstep(0.3, -0.4, vWPos.y) * exp(vWPos.y*0.12);
        totalEmissiveRadiance += uSunCol * ca * att * 0.32 * (1.0 - uNight*0.85) * max(uSunDir.y, 0.15);
      }`,
  });
  terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  scene.add(terrain);
  heightTex = new THREE.DataTexture(HEIGHTS, NV, NV, THREE.RedFormat, THREE.FloatType);
  heightTex.magFilter = heightTex.minFilter = THREE.NearestFilter; heightTex.needsUpdate = true;
  const mk = (d) => { const t = new THREE.DataTexture(d, NV, NV, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  grassTex = mk(GRASSDATA); biomeTex = mk(BIOMEDATA); biomeTex2 = mk(BIOMEDATA2);
}
const terrainGLSL = (HALF, CELL, SEG, WORLD) => /* glsl */`
uniform sampler2D uHeightTex;
float terrainH(vec2 xz){
  vec2 g = clamp((xz + ${HALF.toFixed(1)}) / ${CELL.toFixed(5)}, vec2(0.), vec2(${(SEG - 0.001).toFixed(3)}));
  ivec2 i = ivec2(floor(g)); vec2 f = fract(g);
  float a = texelFetch(uHeightTex, i, 0).r, b = texelFetch(uHeightTex, i+ivec2(1,0), 0).r;
  float c = texelFetch(uHeightTex, i+ivec2(0,1), 0).r, d = texelFetch(uHeightTex, i+ivec2(1,1), 0).r;
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
vec2 worldUV(vec2 xz){ return (xz + ${HALF.toFixed(1)}) / ${WORLD.toFixed(1)}; }
float terrainHSafe(vec2 xz){ return (abs(xz.x) < ${HALF.toFixed(1)} && abs(xz.y) < ${HALF.toFixed(1)}) ? terrainH(xz) : -40.0; }
`;
const TERRAIN_GLSL = terrainGLSL(HALF, CELL, SEG, WORLD);

// ---------- water: Gerstner swell near the camera, calm far plane beyond ----------
const WAVES = [ // dirX, dirZ, wavelength, amplitude, steepness
  [1.0, 0.35, 42, 0.42, 0.55], [0.6, -0.8, 23, 0.24, 0.6], [-0.4, 1.0, 13, 0.12, 0.5], [0.9, 0.9, 7.5, 0.05, 0.4],
];
const WATER_NEAR = 700;
const GERSTNER_GLSL = `
vec3 gerstner(vec2 p, float t, float amp, out vec3 nrm, out float crest){
  vec3 o = vec3(0.); vec3 n = vec3(0.,1.,0.); crest = 0.;
  ${WAVES.map(([dx, dz, L, A, Qs]) => {
    const l = Math.hypot(dx, dz), x = (dx / l).toFixed(4), z = (dz / l).toFixed(4), k = (TAU / L).toFixed(5), c = Math.sqrt(9.8 / (TAU / L)).toFixed(4);
    return `{ vec2 d = vec2(${x}, ${z}); float k = ${k}; float a = ${A.toFixed(3)}*amp; float f = k*(dot(d,p) - ${c}*t); float cf = cos(f), sf = sin(f);
      o.xz += ${Qs.toFixed(2)}*a*d*cf; o.y += a*sf; n.xz -= d*k*a*cf; n.y -= ${Qs.toFixed(2)}*k*a*sf; crest += a*sf; }`;
  }).join('\n  ')}
  nrm = normalize(n); return o;
}`;
let water, waterFar;
function buildWater() {
  const uniforms = { ...U, uHeightTex: { value: heightTex }, uZenith: skyUniforms.uZenith, uHorizon: skyUniforms.uHorizon, uMoonDir: skyUniforms.uMoonDir, uNearC: { value: new V2() } };
  const vert = `
    uniform float uTime; uniform float uFar; uniform vec2 uNearC; varying vec3 vWPos; varying vec3 vN; varying float vCrest;
    ${TERRAIN_GLSL} ${GERSTNER_GLSL}
    void main(){
      vec4 w = modelMatrix*vec4(position,1.);
      float th = terrainHSafe(w.xz);
      float depth = max(-th, 0.0);
      float edge = 1.0 - smoothstep(${(WATER_NEAR * 0.36).toFixed(1)}, ${(WATER_NEAR * 0.49).toFixed(1)}, max(abs(w.x-uNearC.x), abs(w.z-uNearC.y)));
      float amp = (1.0 - uFar) * smoothstep(0.2, 7.0, depth) * edge;
      vec3 n; float crest;
      vec3 off = gerstner(w.xz, uTime, amp, n, crest);
      w.xyz += off;
      vWPos = w.xyz; vN = n; vCrest = crest;
      gl_Position = projectionMatrix*viewMatrix*w;
    }`;
  const frag = `
    varying vec3 vWPos; varying vec3 vN; varying float vCrest; uniform float uFar; uniform vec2 uNearC;
    ${FOG_UNIFORMS} ${GLSL_NOISE} ${TERRAIN_GLSL} ${SKY_FUNC}
    vec2 wgrad(vec2 p, float t){ float e = 0.15; float a = aw_noise(p + t); return vec2(aw_noise(p + vec2(e,0.) + t) - a, aw_noise(p + vec2(0.,e) + t) - a) / e; }
    void main(){
      vec2 p = vWPos.xz;
      if (uFar > 0.5 && max(abs(p.x-uNearC.x), abs(p.y-uNearC.y)) < ${(WATER_NEAR * 0.5 - 4).toFixed(1)}) discard;
      float th = terrainHSafe(p);
      float depth = max(vWPos.y - th, 0.0);
      vec2 g = wgrad(p*0.35, uTime*0.25)*0.5 + wgrad(p*1.1 + 3.0, -uTime*0.4)*0.25 + wgrad(p*3.1, uTime*0.7)*0.1;
      vec3 n = normalize(vN + vec3(-g.x*0.22, 0.0, -g.y*0.22));
      vec3 V = normalize(cameraPosition - vWPos);
      bool under = !gl_FrontFacing;
      if (under) n = -n;
      float ndv = max(dot(n, V), 0.0);
      float fres = 0.02 + 0.98*pow(1.0 - ndv, 5.0);
      vec3 R = reflect(-V, n); R.y = abs(R.y);
      float sd = max(dot(R, uSunDir), 0.0);
      vec3 refl = skyColor(R, 0.8);
      float lightAmt = clamp(uSunDir.y*2.0 + 0.25, 0.08, 1.0) * (1.0 - uNight*0.6);
      vec3 shallow = vec3(0.06, 0.55, 0.52), deep = vec3(0.004, 0.05, 0.11);
      vec3 body = mix(shallow, deep, 1.0 - exp(-depth*0.14)) * (lightAmt*0.9 + 0.12) * (uSunCol*0.5 + 0.5);
      float sss = pow(max(dot(V, -uSunDir) * 0.5 + 0.5, 0.0), 4.0) * smoothstep(-0.1, 0.5, vCrest) * lightAmt;
      body += vec3(0.1, 0.6, 0.5) * sss * 0.9;
      vec3 c = mix(body, refl, fres * 0.72);
      c += uSunCol * pow(sd, 600.0) * 30.0 * smoothstep(-0.05, 0.1, uSunDir.y);
      c += uSunCol * pow(sd, 50.0) * 0.3;
      float fn = aw_noise(p*0.9 + uTime*0.35) * aw_noise(p*2.3 - uTime*0.3);
      float band = sin(depth*4.0 - uTime*2.0 + fn*5.0)*0.5 + 0.5;
      float foam = (1.0 - smoothstep(0.0, 1.6, depth)) * smoothstep(0.35, 0.8, band*0.6 + fn*0.9);
      foam += (1.0 - smoothstep(0.0, 0.3, depth)) * 0.85;
      foam += smoothstep(0.42, 0.75, vCrest + fn*0.25) * 0.55;
      c = mix(c, vec3(0.95,0.98,1.0)*(lightAmt*0.85 + 0.15), clamp(foam, 0., 1.)*0.85);
      c += vec3(0.1,0.6,0.9) * pow(aw_noise(p*0.6 + uTime*0.2), 8.0) * uNight * 1.5;
      float alpha = mix(0.1, 0.93, smoothstep(0.0, 5.5, depth));
      alpha = max(alpha, clamp(foam,0.,1.)*0.9);
      alpha = max(alpha, fres * 0.8);
      if (under) { c = mix(vec3(0.03,0.2,0.25), refl*0.6, pow(ndv, 3.0)); alpha = 0.9; }
      gl_FragColor = vec4(c, alpha);
      ${FOG_GLSL}
    }`;
  const mk = (far) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, uFar: { value: far } }, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  water = new THREE.Mesh(new THREE.PlaneGeometry(WATER_NEAR, WATER_NEAR, 200, 200).rotateX(-Math.PI / 2), mk(0));
  water.renderOrder = 6; water.frustumCulled = false; scene.add(water);
  waterFar = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000, 1, 1).rotateX(-Math.PI / 2), mk(1));
  waterFar.renderOrder = 5; waterFar.frustumCulled = false; scene.add(waterFar);
}
function placeWater() {
  const sx = Math.round(camera.position.x / 4) * 4, sz = Math.round(camera.position.z / 4) * 4;
  water.position.set(sx, 0, sz);
  water.material.uniforms.uNearC.value.set(sx, sz);
}
// CPU mirror of the swell, for swimmers and mounts
function waveHeight(x, z, t) {
  const depth = Math.max(-getHeight(x, z), 0); const amp = sstep(0.2, 7, depth);
  if (amp <= 0) return 0;
  let y = 0; for (const [dx, dz, L, A] of WAVES) { const l = Math.hypot(dx, dz); const k = TAU / L, c = Math.sqrt(9.8 / k); y += A * amp * Math.sin(k * ((dx / l) * x + (dz / l) * z - c * t)); }
  return y;
}

// ---------- day cycle ----------
const DAY_KEYS = [
  { t: 0.00, zen: 0x050a1c, hor: 0x16244a, fog: 0x0d1630, fogSun: 0x1a2550, sun: 0x8aa8ff, sunI: 0.55, hemiS: 0x3a5aa0, hemiG: 0x0a0a14, hemiI: 0.35, exp: 1.25, dens: 0.0015, env: 0.35 },
  { t: 0.20, zen: 0x0a1230, hor: 0x2a2a5a, fog: 0x1a2040, fogSun: 0x40305a, sun: 0x8aa8ff, sunI: 0.35, hemiS: 0x3a5aa0, hemiG: 0x0a0a14, hemiI: 0.3, exp: 1.2, dens: 0.0017, env: 0.35 },
  { t: 0.26, zen: 0x2a4a8a, hor: 0xf09a6a, fog: 0xa88a9a, fogSun: 0xffa060, sun: 0xff9a50, sunI: 2.2, hemiS: 0x8aa0d0, hemiG: 0x3a2a20, hemiI: 0.45, exp: 1.0, dens: 0.0021, env: 0.5 },
  { t: 0.36, zen: 0x2a6ad8, hor: 0xaad0f0, fog: 0x9ab8d8, fogSun: 0xfff0d0, sun: 0xfff0d8, sunI: 3.4, hemiS: 0xa8c8ff, hemiG: 0x4a3a28, hemiI: 0.5, exp: 0.95, dens: 0.0014, env: 0.6 },
  { t: 0.55, zen: 0x2060d0, hor: 0xb0d4f4, fog: 0xa0c0e0, fogSun: 0xfff4e0, sun: 0xfff6e8, sunI: 3.6, hemiS: 0xa8c8ff, hemiG: 0x4a3a28, hemiI: 0.5, exp: 0.92, dens: 0.0013, env: 0.6 },
  { t: 0.66, zen: 0x3a5ab0, hor: 0xf4c890, fog: 0xd0b8a0, fogSun: 0xffc070, sun: 0xffcc80, sunI: 3.3, hemiS: 0x9ab0e0, hemiG: 0x4a3020, hemiI: 0.5, exp: 0.95, dens: 0.0016, env: 0.6 },
  { t: 0.73, zen: 0x3a3a80, hor: 0xff8a4a, fog: 0xc08070, fogSun: 0xff7a30, sun: 0xff8a40, sunI: 2.6, hemiS: 0x8a7ab0, hemiG: 0x3a2018, hemiI: 0.45, exp: 1.0, dens: 0.0020, env: 0.5 },
  { t: 0.78, zen: 0x1a1a50, hor: 0xb04a5a, fog: 0x503050, fogSun: 0xc04a40, sun: 0xff5a40, sunI: 0.8, hemiS: 0x5a5aa0, hemiG: 0x1a1018, hemiI: 0.38, exp: 1.15, dens: 0.0019, env: 0.4 },
  { t: 0.84, zen: 0x070c22, hor: 0x1a2048, fog: 0x101830, fogSun: 0x202a50, sun: 0x8aa8ff, sunI: 0.5, hemiS: 0x3a5aa0, hemiG: 0x0a0a14, hemiI: 0.35, exp: 1.25, dens: 0.0015, env: 0.35 },
  { t: 1.00, zen: 0x050a1c, hor: 0x16244a, fog: 0x0d1630, fogSun: 0x1a2550, sun: 0x8aa8ff, sunI: 0.55, hemiS: 0x3a5aa0, hemiG: 0x0a0a14, hemiI: 0.35, exp: 1.25, dens: 0.0015, env: 0.35 },
];
for (const k of DAY_KEYS) for (const f of ['zen', 'hor', 'fog', 'fogSun', 'sun', 'hemiS', 'hemiG']) k[f] = col(k[f]);
const DAY = { t: 0.66, speed: 1 / 1500, exposure: 1 };
const _tmpC = new THREE.Color();
function updateDay(dt) {
  DAY.t = (DAY.t + dt * DAY.speed) % 1;
  const t = DAY.t;
  let a = DAY_KEYS[0], b = DAY_KEYS[1];
  for (let i = 0; i < DAY_KEYS.length - 1; i++) if (t >= DAY_KEYS[i].t && t <= DAY_KEYS[i + 1].t) { a = DAY_KEYS[i]; b = DAY_KEYS[i + 1]; break; }
  const f = sstep(0, 1, (t - a.t) / (b.t - a.t));
  const L = (k) => _tmpC.copy(a[k]).lerp(b[k], f);
  skyUniforms.uZenith.value.copy(L('zen')).multiplyScalar(1.25);
  skyUniforms.uHorizon.value.copy(L('hor')).multiplyScalar(1.3);
  U.uFogCol.value.copy(L('fog'));
  U.uFogSun.value.copy(L('fogSun')).multiplyScalar(1.4);
  const sunI = lerp(a.sunI, b.sunI, f);
  hemi.color.copy(L('hemiS')); hemi.groundColor.copy(L('hemiG')); hemi.intensity = lerp(a.hemiI, b.hemiI, f);
  DAY.exposure = lerp(a.exp, b.exp, f);
  U.uFogParams.value.x = lerp(a.dens, b.dens, f);
  envScale.value = lerp(a.env, b.env, f);
  const ang = (t - 0.25) * TAU;
  const sunDir = new V3(Math.cos(ang), Math.sin(ang), 0.42).normalize();
  const night = sstep(0.02, -0.12, sunDir.y);
  U.uNight.value = night;
  skyUniforms.uMoonDir.value.set(-sunDir.x, -sunDir.y, 0.3).normalize();
  const lightDir = night > 0.5 ? skyUniforms.uMoonDir.value.clone() : sunDir.clone();
  if (lightDir.y < 0.12) lightDir.y = 0.12;
  lightDir.normalize();
  U.uSunDir.value.copy(sunDir.y > -0.05 ? sunDir : skyUniforms.uMoonDir.value);
  U.uSunCol.value.copy(L('sun'));
  sun.color.copy(U.uSunCol.value);
  const fade = night > 0.5 ? sstep(0.5, 1, night) : sstep(0.5, 0, night);
  sun.intensity = sunI * (0.25 + 0.75 * fade);
  sun.userData.dir = lightDir;
  U.uGlow.value = lerp(0.55, 3.2, night);
  return night;
}

// ---------- post-processing ----------
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsMesh = new THREE.Mesh(fsGeo); fsMesh.frustumCulled = false;
const fsScene = new THREE.Scene(); fsScene.add(fsMesh);
const FS_VERT = `varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0., 1.); }`;
const RTO = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
let rtScene, mips = [], ups = [];
const MIPS = 6;
function makeRTs() {
  const w = Math.max(2, Math.floor(viewW() * Q.scale)), h = Math.max(2, Math.floor(viewH() * Q.scale));
  if (rtScene) { rtScene.dispose(); mips.forEach(m => m.dispose()); ups.forEach(m => m.dispose()); }
  rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Q.samples, depthBuffer: true });
  mips = []; ups = [];
  let mw = w >> 1, mh = h >> 1;
  for (let i = 0; i < MIPS; i++) { mips.push(new THREE.WebGLRenderTarget(Math.max(1, mw), Math.max(1, mh), RTO)); ups.push(new THREE.WebGLRenderTarget(Math.max(1, mw), Math.max(1, mh), RTO)); mw >>= 1; mh >>= 1; }
}
const prefilterMat = new THREE.ShaderMaterial({
  uniforms: { tSrc: { value: null }, uTexel: { value: new V2() }, uThresh: { value: 1.25 } }, vertexShader: FS_VERT, depthTest: false, depthWrite: false,
  fragmentShader: `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh; varying vec2 vUv;
    vec3 s(vec2 o){ vec3 c = texture2D(tSrc, vUv + o*uTexel).rgb; return min(c, vec3(60.)); }
    void main(){ vec3 c = (s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*0.25;
      float l = max(c.r, max(c.g, c.b)); float k = 0.6; float soft = clamp(l - uThresh + k, 0., 2.*k); soft = soft*soft/(4.*k+1e-4);
      float w = max(soft, l - uThresh) / max(l, 1e-4); gl_FragColor = vec4(c*w, 1.); }`,
});
const downMat = new THREE.ShaderMaterial({
  uniforms: { tSrc: { value: null }, uTexel: { value: new V2() } }, vertexShader: FS_VERT, depthTest: false, depthWrite: false,
  fragmentShader: `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tSrc, vUv).rgb*4.;
      c += texture2D(tSrc, vUv+uTexel*vec2(-1,-1)).rgb + texture2D(tSrc, vUv+uTexel*vec2(1,-1)).rgb + texture2D(tSrc, vUv+uTexel*vec2(-1,1)).rgb + texture2D(tSrc, vUv+uTexel*vec2(1,1)).rgb;
      gl_FragColor = vec4(c/8., 1.); }`,
});
const upMat = new THREE.ShaderMaterial({
  uniforms: { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new V2() } }, vertexShader: FS_VERT, depthTest: false, depthWrite: false,
  fragmentShader: `uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uTexel; varying vec2 vUv;
    void main(){ vec2 t = uTexel; vec3 c = vec3(0.);
      c += texture2D(tSrc, vUv+vec2(-2.*t.x,0.)).rgb + texture2D(tSrc, vUv+vec2(2.*t.x,0.)).rgb + texture2D(tSrc, vUv+vec2(0.,-2.*t.y)).rgb + texture2D(tSrc, vUv+vec2(0.,2.*t.y)).rgb;
      c += (texture2D(tSrc, vUv+vec2(-t.x,t.y)).rgb + texture2D(tSrc, vUv+vec2(t.x,t.y)).rgb + texture2D(tSrc, vUv+vec2(-t.x,-t.y)).rgb + texture2D(tSrc, vUv+vec2(t.x,-t.y)).rgb)*2.;
      gl_FragColor = vec4(c/12. + texture2D(tBase, vUv).rgb, 1.); }`,
});
const compMat = new THREE.ShaderMaterial({
  uniforms: {
    tScene: { value: null }, tBloom: { value: null }, tBright: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0.38 },
    uSunScreen: { value: new V2(0.5, 0.5) }, uRays: { value: 0 }, uTime: U.uTime, uVignette: { value: 1 }, uHurt: { value: 0 }, uSat: { value: 1.2 }, uAspect: { value: 1 }, uUnder: { value: 0 },
  },
  vertexShader: FS_VERT, depthTest: false, depthWrite: false,
  fragmentShader: `
    uniform sampler2D tScene, tBloom, tBright; uniform float uExposure, uBloom, uRays, uTime, uVignette, uHurt, uSat, uAspect, uUnder; uniform vec2 uSunScreen; varying vec2 vUv;
    vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*7.13)*43758.5453); }
    void main(){
      vec2 uv = vUv;
      if (uUnder > 0.5) uv += vec2(sin(uv.y*24. + uTime*2.), cos(uv.x*20. + uTime*1.7)) * 0.003;
      vec2 cc = uv - 0.5;
      float ca = dot(cc,cc)*0.004;
      vec3 col;
      col.r = texture2D(tScene, uv - cc*ca).r; col.g = texture2D(tScene, uv).g; col.b = texture2D(tScene, uv + cc*ca).b;
      col += texture2D(tBloom, uv).rgb * uBloom;
      if(uRays > 0.001){
        vec2 d = (uSunScreen - uv); float dl = length(d*vec2(uAspect,1.));
        vec2 stp = d / 28. * 0.95; vec2 p = uv + stp*hash(uv); vec3 acc = vec3(0.); float w = 1.;
        for(int i=0;i<28;i++){ acc += texture2D(tBright, p).rgb * w; w *= 0.955; p += stp; }
        col += acc / 28. * uRays * smoothstep(1.3, 0.0, dl);
      }
      col *= uExposure;
      if (uUnder > 0.5) col = col*vec3(0.35,0.8,0.85) + vec3(0.0,0.04,0.06);
      col = aces(col);
      float l = dot(col, vec3(0.299,0.587,0.114));
      col = mix(vec3(l), col, uSat);
      col += vec3(0.025,0.012,-0.02) * smoothstep(0.4,1.0,l) + vec3(-0.012,0.0,0.03) * (1.0-smoothstep(0.0,0.35,l));
      col = pow(max(col,0.), vec3(1.0/2.2));
      float vig = smoothstep(0.95, 0.25, length(cc*vec2(1.0, 0.85))*uVignette);
      col *= mix(0.62, 1.0, vig);
      col = mix(col, col*vec3(1.2,0.35,0.35), uHurt*(1.0-vig)*0.8);
      col += (hash(uv*vec2(913.,577.)) - 0.5) * 0.028;
      gl_FragColor = vec4(col, 1.);
    }`,
});
function fsPass(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
const _sunW = new V3(), _sunP = new V3();
function renderFrame() {
  renderer.setRenderTarget(rtScene);
  renderer.render(activeScene(), camera);
  prefilterMat.uniforms.tSrc.value = rtScene.texture;
  prefilterMat.uniforms.uTexel.value.set(1 / rtScene.width, 1 / rtScene.height);
  fsPass(prefilterMat, mips[0]);
  for (let i = 1; i < MIPS; i++) { downMat.uniforms.tSrc.value = mips[i - 1].texture; downMat.uniforms.uTexel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); fsPass(downMat, mips[i]); }
  let src = mips[MIPS - 1];
  for (let i = MIPS - 2; i >= 0; i--) {
    upMat.uniforms.tSrc.value = src.texture; upMat.uniforms.tBase.value = mips[i].texture; upMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
    fsPass(upMat, ups[i]); src = ups[i];
  }
  _sunW.copy(U.uSunDir.value).multiplyScalar(3000).add(camera.position);
  _sunP.copy(_sunW).project(camera);
  const facing = U.uSunDir.value.dot(camera.getWorldDirection(new V3()));
  const cp = camera.position;
  const under = cp.y < waveHeight(cp.x, cp.z, U.uTime.value) - 0.05 && getHeight(cp.x, cp.z) < cp.y;
  const raysOn = clamp(facing * 2) * sstep(-0.05, 0.1, U.uSunDir.value.y) * (1 - U.uNight.value) * (under ? 0 : 1);
  compMat.uniforms.uSunScreen.value.set(_sunP.x * 0.5 + 0.5, _sunP.y * 0.5 + 0.5);
  compMat.uniforms.uRays.value = raysOn * 0.55;
  compMat.uniforms.uUnder.value = under ? 1 : 0;
  compMat.uniforms.tScene.value = rtScene.texture; compMat.uniforms.tBloom.value = ups[0].texture; compMat.uniforms.tBright.value = mips[1].texture;
  compMat.uniforms.uExposure.value = DAY.exposure * 0.95;
  compMat.uniforms.uSat.value = DIM === 'bliss' ? 0.78 : DIM === 'limbo' ? 1.05 : DIM === 'vault' ? 1.1 : 1.2;
  compMat.uniforms.uAspect.value = viewW() / viewH();
  fsPass(compMat, null);
}
function onResize() {
  renderer.setSize(viewW(), viewH(), false);
  camera.aspect = viewW() / viewH(); camera.updateProjectionMatrix();
  makeRTs();
}
function setQuality(l) {
  qLevel = l; Q = QUALITY[l];
  try { localStorage.setItem('aetherwake.q', l); } catch (e) { }
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  onResize();
  if (typeof applyGrassQuality === 'function') applyGrassQuality();
}
