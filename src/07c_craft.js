/* =========================================================================
   Harvesting, herbalists and merging.
   Herbs grow in every land (and one only in the Blissless); hold E to pick
   them. Herbalists post harvest contracts like the guild board does. Any
   two goods can be put together in the merge pouch (R): some pairs become
   something new. Recipes are found by trying, and are kept as pictograms.
   ========================================================================= */
const HERBS = [];
const HERBALISTS = {};

// ---------- herb plants ----------
function makeHerbGeo(type) {
  const c = col(ITEMS[type].color), parts = [];
  const R = mulberry32(type.length * 977 + type.charCodeAt(0)); const r = (a, b) => a + (b - a) * R();
  const leaf = { frostmint: col(0x7ac0b0), saltkelp: col(0x2a7a5a), ghostlily: col(0xdedcd4), mistmoss: col(0x2a5a4a), emberroot: col(0x7a6a2a), duneberry: col(0x6a7a3a), pinkthistle: col(0x5a8a4a), sunleaf: col(0x4a8a2a) }[type];
  const nLeaf = type === 'saltkelp' ? 0 : 7;
  for (let i = 0; i < nLeaf; i++) { const g = prepGeo(new THREE.ConeGeometry(0.1, 0.7, 4), type === 'sunleaf' ? c : leaf, type === 'sunleaf' ? 0.25 : 0, 1); g.scale(1.6, 1, 0.5); g.translate(0, 0.35, 0); g.rotateZ(0.9 + r(0, 0.4)); g.rotateY(i / nLeaf * TAU + r(0, 0.3)); parts.push(g); }
  const stalk = (x, z, h, color = leaf) => { const g = tube(new V3(x * 0.3, 0, z * 0.3), new V3(x, h, z), 0.03, 0.02, 4, color); g.attributes.aWind.array.fill(1); parts.push(g); return new V3(x, h, z); };
  if (type === 'mistmoss') { parts.push(blob(0, 0.15, 0, 0.45, 1, leaf, c, { squash: 0.45, glow: 0.5, wind: 0, seed: 3 })); for (let i = 0; i < 6; i++) { const g = prepGeo(new THREE.IcosahedronGeometry(0.06, 0), c, 2); g.translate(r(-0.35, 0.35), 0.3, r(-0.35, 0.35)); parts.push(g); } }
  else if (type === 'saltkelp') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; let prev = new V3(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15); for (let s = 1; s <= 4; s++) { const p = new V3(Math.cos(a) * 0.15 + Math.sin(s * 1.7 + i) * 0.12, s * 0.28, Math.sin(a) * 0.15 + Math.cos(s * 1.3 + i) * 0.12); const g = tube(prev, p, 0.07, 0.05, 4, s === 4 ? c : leaf); g.attributes.aWind.array.fill(1); g.attributes.aGlow.array.fill(s === 4 ? 1.2 : 0.15); parts.push(g); prev = p; } } }
  else if (type === 'emberroot') { const g = prepGeo(new THREE.SphereGeometry(0.26, 10, 8), c, 0.9); g.scale(1, 0.8, 1); g.translate(0, 0.08, 0); parts.push(g); for (let i = 0; i < 4; i++) stalk(r(-0.2, 0.2), r(-0.2, 0.2), r(0.6, 0.9)); }
  else if (type === 'duneberry') { for (let i = 0; i < 4; i++) { const tip = stalk(r(-0.3, 0.3), r(-0.3, 0.3), r(0.45, 0.75)); for (let k = 0; k < 3; k++) { const g = prepGeo(new THREE.IcosahedronGeometry(0.075, 1), c, 1.1); g.translate(tip.x + r(-0.07, 0.07), tip.y - k * 0.05, tip.z + r(-0.07, 0.07)); parts.push(g); } } }
  else if (type === 'pinkthistle') { for (let i = 0; i < 3; i++) { const tip = stalk(r(-0.25, 0.25), r(-0.25, 0.25), r(0.7, 1.0)); const g = prepGeo(new THREE.OctahedronGeometry(0.14, 1), c, 1.3); g.translate(tip.x, tip.y, tip.z); parts.push(g); for (let k = 0; k < 6; k++) { const sp = prepGeo(new THREE.ConeGeometry(0.02, 0.18, 3), c, 1.6); sp.translate(0, 0.12, 0); sp.rotateZ(r(-0.8, 0.8)); sp.rotateY(k); sp.translate(tip.x, tip.y, tip.z); parts.push(sp); } } }
  else if (type === 'ghostlily') { for (let i = 0; i < 3; i++) { const tip = stalk(r(-0.2, 0.2), r(-0.2, 0.2), r(0.8, 1.1), col(0xcfcdc4)); const g = prepGeo(new THREE.ConeGeometry(0.16, 0.28, 7, 1, true), c, 1.4); g.rotateX(Math.PI); g.translate(tip.x + 0.06, tip.y - 0.12, tip.z); parts.push(g); const s = prepGeo(new THREE.IcosahedronGeometry(0.05, 0), col(0xc8f0ff), 3); s.translate(tip.x + 0.06, tip.y - 0.28, tip.z); parts.push(s); } }
  else { for (let i = 0; i < 4; i++) { const tip = stalk(r(-0.25, 0.25), r(-0.25, 0.25), r(0.55, 0.85)); const g = prepGeo(new THREE.IcosahedronGeometry(type === 'frostmint' ? 0.08 : 0.1, 0), type === 'frostmint' ? col(0xffffff) : c, 1.5); g.translate(tip.x, tip.y, tip.z); parts.push(g); } }
  return mergeGeos(parts);
}
function addHerb(list, interactList, target, type, geo, x, y, z) {
  const m = new THREE.Mesh(geo, natureMat); m.position.set(x, y, z); m.rotation.y = rand() * TAU; m.scale.setScalar(rr(1.0, 1.35)); m.castShadow = true; target.add(m);
  const h = { type, pos: m.position, m, taken: false, respawn: 0 };
  list.push(h);
  interactList.push({ pos: h.pos, r: 2.3, icon: 'sickle', hold: () => true, holdTime: 0.75, holdSpread: 0.6, holdColor: col(ITEMS[type].color).multiplyScalar(2.5), ok: () => !h.taken && !player.mount, act: () => harvestHerb(h) });
  return h;
}
function spawnHerbs() {
  const R = mulberry32(5150); const n = new V3();
  for (const [type, def] of Object.entries(ITEMS)) {
    if (!def.herb || def.biome === 'bliss') continue;
    const geo = makeHerbGeo(type); let placed = 0, tries = 0;
    // a handful of sunleaf by Hearthmere, so picking is found on the first walk
    if (type === 'sunleaf') for (const [x0, z0] of [[-46, 150], [52, 150], [-120, 40], [110, 20], [70, 190]]) { const p = findLand(x0, z0, 2, 60, 0.85); addHerb(HERBS, INTERACT, scene, type, geo, p.x, p.y, p.z); }
    while (placed < 30 && tries++ < 14000) {
      const x = (R() - 0.5) * (WORLD - 160), z = (R() - 0.5) * (WORLD - 160);
      const B = biome(x, z); const w = type === 'saltkelp' ? B.coast + B.lagoon : B[def.biome];
      if (w < 0.55) continue;
      const h = getHeight(x, z);
      if (type === 'saltkelp') { if (h < 0.4 || h > 4.5) continue; } else if (h < 1.5 || h > 190) continue;
      if (getNormal(x, z, n).y < 0.8 || excluded(x, z) || lavaAt(x, z) > 0.05 || pathDist(x, z) < 3) continue;
      if (Math.hypot(x - VILLAGE.x, z - VILLAGE.y) < 70) continue;
      if (HERBS.some(o => o.type === type && Math.hypot(o.pos.x - x, o.pos.z - z) < 26)) continue;
      addHerb(HERBS, INTERACT, scene, type, geo, x, h, z); placed++;
    }
  }
}
function harvestHerb(h) {
  if (h.taken) return;
  const q = 1 + (Math.random() < 0.45 ? 1 : 0) + (Math.random() < 0.12 ? 1 : 0);
  save.inv[h.type] += q; h.taken = true; h.m.visible = false; h.respawn = 180;
  sparks.burst(h.pos.clone().add(new V3(0, 0.6, 0)), 26, col(ITEMS[h.type].color).multiplyScalar(3), 4, 0.35, 0.9, -1, 2);
  for (let i = 0; i < 10; i++) smoke.spawn(h.pos.x + rr(-0.4, 0.4), h.pos.y + rr(0.2, 0.7), h.pos.z + rr(-0.4, 0.4), rr(-1, 1), rr(0.5, 1.5), rr(-1, 1), col(h.type === 'ghostlily' ? 0xffffff : 0x6aa040), 0.25, 1.2, 1.5);
  UI.toast(h.type, '+' + q); AUDIO.harvest();
  if (!save.herbSeen) { save.herbSeen = true; UI.seal('sickle'); }
  contractEvent('gather', { item: h.type });
  writeSave();
}
function updateHerbs(dt) {
  const P = player, list = DIM === 'over' ? HERBS : DIM === 'bliss' ? BLISS.herbs : [];
  for (const h of list) {
    if (h.taken) { h.respawn -= dt; if (h.respawn <= 0 && h.pos.distanceTo(P.pos) > 60) { h.taken = false; h.m.visible = true; } continue; }
    const d = h.pos.distanceTo(P.pos);
    h.m.visible = d < 320;
    if (d < 45 && Math.random() < dt * 2) sparks.spawn(h.pos.x + rr(-0.4, 0.4), h.pos.y + rr(0.4, 1.0), h.pos.z + rr(-0.4, 0.4), 0, rr(0.3, 0.9), 0, col(ITEMS[h.type].color).multiplyScalar(2.4), 0.18, 1.4, -0.2);
  }
}
function herbTarget(item) {
  const def = ITEMS[item]; if (!def || def.crafted || (DIM !== 'over' && DIM !== 'bliss')) return null;
  if (def.biome === 'bliss' && DIM !== 'bliss') return PORTAL_POS;
  if (def.biome !== 'bliss' && DIM === 'bliss') return null;
  let best = null, bd = 1e9;
  for (const h of (DIM === 'bliss' ? BLISS.herbs : HERBS)) if (h.type === item && !h.taken) { const d = h.pos.distanceToSquared(player.pos); if (d < bd) { bd = d; best = h.pos; } }
  return best;
}

// ---------- herbalists: they post harvest and merge contracts ----------
function setupHerbalists() {
  // Wren, at a herb cart in Hearthmere's square
  const hp = new V3(-14, 0, 86); hp.y = getHeight(hp.x, hp.z);
  const B = new Batch(); const F = new Frame(B, hp.x - 1.4, hp.y, hp.z + 1.6, 0.5);
  F.box(2.6, 0.9, 1.3, 0, 0.45, 0, C.woodL, { solid: true });
  for (const sx of [-1.15, 1.15]) F.cyl(0.4, 0.4, 0.2, 10, sx, -0.3, 0.75, C.wood, { rx: Math.PI / 2 });
  for (let k = 0; k < 4; k++) { F.cyl(0.32, 0.24, 0.28, 8, -0.9 + k * 0.6, 1.04, 0, col(0x9a7a4a)); F.sphere(0.24, -0.9 + k * 0.6, 1.2, 0, col([0x9ae04a, 0xff7a3a, 0x6ad8c0, 0xff8ad0][k]), { glow: 0.35, detail: 0 }); }
  F.box(0.1, 2.4, 0.1, -1.2, 1.2, -0.55, C.wood); F.box(0.1, 2.4, 0.1, 1.2, 1.2, -0.55, C.wood); F.box(2.6, 0.08, 0.08, 0, 2.3, -0.55, C.wood);
  for (let k = 0; k < 6; k++) F.put(new THREE.ConeGeometry(0.12, 0.5, 4), col([0x6a9a3a, 0xb8f0ff, 0x9ae04a][k % 3]), -1 + k * 0.4, 1.95, -0.55, { rx: Math.PI });
  B.build(true);
  const wren = spawnFolk('human', hp, randomLook(mulberry32(31), { gender: 'f', hair: 0x5ad8c8, hairStyle: 'twin', coat: 0x3a6a2a, coat2: 0x2a5a1e, trim: 0xd8e07a, hat: 'brim', hatC: 0x3a5a2a, eye: 0x2ab87a }), { wander: 0, yaw: Math.atan2(VILLAGE.x - hp.x, VILLAGE.y - hp.z) });
  HERBALISTS.hearth = { pos: wren.pos, folk: wren };
  // the Hermit, who camps beside the Portal of Despair and wants what grows on the other side
  const a = BLISS.portalYaw + 2.1;
  const mp = findLand(PORTAL_POS.x + Math.sin(a) * 24, PORTAL_POS.z + Math.cos(a) * 24, 1, 140, 0.85);
  const B2 = new Batch(); const T = new Frame(B2, mp.x, mp.y, mp.z, a);
  T.cone(2.6, 4.2, 7, 2.6, 2.0, -3.2, col(0x5a5a68), { solid: true });
  for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; T.box(0.45, 0.35, 0.45, Math.cos(q) * 1.1, 0.1, Math.sin(q) * 1.1 + 2.6, C.stoneD); }
  T.box(1.6, 0.45, 0.5, -2.2, 0.25, 1.8, C.woodL, { solid: true, ry: 0.6 });
  B2.build(true);
  addFire(T.world(0, 0.2, 2.6), true);
  const hermit = spawnFolk('cervari', mp, null, { wander: 0, yaw: a + Math.PI });
  HERBALISTS.hermit = { pos: hermit.pos, folk: hermit };
  for (const [k, h] of Object.entries(HERBALISTS)) INTERACT.push({ pos: h.pos, r: 2.8, icon: 'mortar', ok: () => !player.mount, act: () => talkHerbalist(k) });
}
function talkHerbalist(k) {
  const h = HERBALISTS[k]; h.folk.gesture = 1.8; h.folk.gestureKind = 2;
  const n = claimContracts(k);
  if (n) UI.emote(h.pos.clone().add(new V3(0, 2.8, 0)), 'heartE');
  ensureHerbOffers(k); UI.openBoard(k);
}
function genHerbOffer(giver) {
  const herbs = Object.keys(ITEMS).filter(k => ITEMS[k].herb && k !== 'ghostlily');
  const crafts = ['tonic', 'aetherdust', 'treat', 'emberbrew', 'windcharm'];
  const busy = (it) => (save.hoffers[giver] || []).some(o => o.item === it) || save.contracts.some(o => o.item === it && o.giver === giver);
  for (let tries = 0; tries < 40; tries++) {
    const r = Math.random(); let item;
    if (giver === 'hermit') item = r < 0.4 ? 'ghostlily' : r < 0.52 ? 'prism' : r < 0.72 ? 'treat' : pick(herbs);
    else item = r < 0.7 ? pick(herbs) : pick(crafts);
    if (busy(item)) continue;
    const craft = !!ITEMS[item].crafted;
    const count = craft ? (item === 'prism' ? 1 : 1 + Math.floor(Math.random() * 2)) : 3 + Math.floor(Math.random() * 4);
    const gold = craft ? (item === 'prism' ? 220 : 50 + count * (ITEMS[item].value + 20)) : 18 + count * (ITEMS[item].value + 7);
    return { id: save.nextId++, type: 'gather', item, count, progress: 0, gold, renown: craft ? 2 : 1, giver, craft };
  }
  return { id: save.nextId++, type: 'gather', item: 'sunleaf', count: 3, progress: 0, gold: 50, renown: 1, giver };
}
function ensureHerbOffers(k) { const l = (save.hoffers[k] ||= []); while (l.length < 3) l.push(genHerbOffer(k)); }

// ---------- merging ----------
const RECIPES = [ // a + b = out ×n (order does not matter)
  ['sunleaf', 'starbloom', 'draught', 1], ['frostmint', 'sunleaf', 'tonic', 1], ['emberroot', 'emberglass', 'emberbrew', 1],
  ['mistmoss', 'glowcap', 'aetherdust', 1], ['duneberry', 'saltkelp', 'treat', 2], ['ghostlily', 'duneberry', 'treat', 3],
  ['pinkthistle', 'petalight', 'windcharm', 1], ['ghostlily', 'pearl', 'prism', 1], ['amber', 'sunstone', 'sunamber', 1],
  ['frostshard', 'mistmoss', 'aetherdust', 1], ['emberroot', 'pinkthistle', 'emberbrew', 1], ['tonic', 'emberbrew', 'heroelixir', 1],
  ['ghostlily', 'sunamber', 'blissbeacon', 1], // a light that remembers the way between worlds
  ['seedhusk', 'embersoil', 'pottedseed', 1], ['rustycan', 'suntear', 'tearcan', 1], ['sunshard', 'sunshard', 'sunlamp', 1], // only the Limbo teaches these
];
const findRecipe = (a, b) => RECIPES.findIndex(r => (r[0] === a && r[1] === b) || (r[0] === b && r[1] === a));
const itemColor = (k) => k === 'draught' ? '#9affc0' : '#' + new THREE.Color(ITEMS[k].color).getHexString();
function renderCraftPanel(ui) {
  const s = ui.mslots;
  if (s[0] && save.inv[s[0]] < 1) s[0] = null;
  if (s[1] && save.inv[s[1]] < (s[0] === s[1] ? 2 : 1)) s[1] = null;
  const ri = s[0] && s[1] ? findRecipe(s[0], s[1]) : -1, known = ri >= 0 && save.recipes.includes(ri);
  const ic = (k, size = '') => `<div class="ic"${size} style="color:${itemColor(k)}">${ICONS[k]}</div>`;
  const slot = (i) => `<button class="mslot" type="button" data-slot="${i}">${s[i] ? ic(s[i]) : ''}</button>`;
  const res = !s[0] || !s[1] ? '<div class="mslot res"></div>' : ri < 0 ? `<div class="mslot res bad"><span class="q">✕</span></div>` : known ? `<div class="mslot res">${ic(RECIPES[ri][2])}${RECIPES[ri][3] > 1 ? `<b style="position:absolute;margin:58px 0 0 52px;color:var(--gilt-hi)">×${RECIPES[ri][3]}</b>` : ''}</div>` : `<div class="mslot res"><span class="q">?</span></div>`;
  const owned = Object.keys(ITEMS).filter(k => save.inv[k] > 0).map(k => `<button class="cell" type="button" data-k="${k}">${ic(k)}<b>${save.inv[k]}</b></button>`).join('');
  const codex = RECIPES.map((r, i) => (ITEMS[r[2]] && ITEMS[r[2]].limbo && !save.recipes.includes(i)) ? '' : save.recipes.includes(i)
    ? `<div class="rcp">${ic(r[0])}+${ic(r[1])}=${ic(r[2])}</div>`
    : `<div class="rcp unk"><div class="ic">${ICONS.dot}</div>+<div class="ic">${ICONS.dot}</div>=<div class="ic">${ICONS.lock}</div></div>`).join('');
  ui.el.craftBody.innerHTML = `
    <div class="mergeRow">${slot(0)}<span class="mop">+</span>${slot(1)}<span class="mop">=</span>${res}<button id="mergeBtn" type="button"><div class="ic">${ICONS.merge}</div></button></div>
    <div class="invsec"><div class="sech">${ICONS.bag}</div><div class="grid g8">${owned || `<div class="cell empty"><div class="ic">${ICONS.sickle}</div></div>`}</div></div>
    <div class="codex">${codex}</div>`;
  ui.el.craftBody.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.k;
    if (s[0] && s[1]) { s[0] = s[1] = null; }
    const i = !s[0] ? 0 : 1;
    if (i === 1 && s[0] === k && save.inv[k] < 2) { AUDIO.fizzle(); return; }
    s[i] = k; AUDIO.ui(); renderCraftPanel(ui);
  }));
  ui.el.craftBody.querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => { s[+b.dataset.slot] = null; renderCraftPanel(ui); }));
  $('mergeBtn').addEventListener('click', () => doMerge(ui));
}
function doMerge(ui) {
  const s = ui.mslots; const btn = $('mergeBtn');
  const ri = s[0] && s[1] ? findRecipe(s[0], s[1]) : -1;
  if (ri < 0) { AUDIO.merge(false); AUDIO.fizzle(); btn.animate([{ transform: 'rotate(45deg) translateX(-6px)' }, { transform: 'rotate(45deg) translateX(6px)' }, { transform: 'rotate(45deg)' }], { duration: 250 }); return; }
  const [a, b, out, qty] = RECIPES[ri];
  save.inv[a]--; save.inv[b]--;
  if (out === 'draught') save.draught += qty; else save.inv[out] += qty;
  if (!save.recipes.includes(ri)) { save.recipes.push(ri); save.renown += 1; UI.seal(out); setTimeout(() => UI.toast('renown', '+1'), 500); }
  UI.toast(out, '+' + qty); AUDIO.merge(true);
  btn.classList.remove('go'); void btn.offsetWidth; btn.classList.add('go');
  sparks.burst(player.pos.clone().add(new V3(0, 1.3, 0)), 40, (out === 'draught' ? new THREE.Color(0.6, 1, 0.75) : col(ITEMS[out].color)).multiplyScalar(3), 4, 0.35, 1, -1);
  if (out !== 'draught') contractEvent('gather', { item: out });
  writeSave(); renderCraftPanel(ui);
}

// ---------- using merged goods ----------
function useItem(k) {
  const P = player;
  if (!save.inv[k] || P.dead) { AUDIO.fizzle(); return false; }
  let ok = true;
  switch (k) {
    case 'tonic': BUFF.stam = 60; P.st = P.maxSt; P.stamLock = 0; break;
    case 'emberbrew': BUFF.power = 45; break;
    case 'aetherdust': P.ap = P.maxAp; BUFF.aether = 40; break;
    case 'windcharm': BUFF.wind = 60; break;
    case 'heroelixir': BUFF.stam = BUFF.power = BUFF.aether = BUFF.wind = 60; P.hp = P.maxHp; break;
    case 'prism': if (DIM !== 'bliss') ok = false; else BUFF.prism = 120; break;
    case 'blissbeacon': ok = useBlissBeacon(); break;
    case 'treat': ok = DIM === 'bliss' ? blissFeedNearest() : DIM === 'over' ? feedDeer() : false; break;
    default: ok = false;
  }
  if (!ok) { AUDIO.fizzle(); UI.toast(k, '✕'); return false; }
  save.inv[k]--; UI.toast(k, '-1');
  if (k !== 'treat' && k !== 'blissbeacon') { AUDIO.drink(); sparks.burst(P.pos.clone().add(new V3(0, 1.2, 0)), 34, col(ITEMS[k].color).multiplyScalar(3), 3, 0.35, 1, -2); }
  writeSave(); return true;
}
function feedDeer() {
  let best = null, bd = 7;
  for (const c of CRITTERS) if (c.kind === 'deer' && c.g.visible) { const d = c.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = c; } }
  if (!best) return false;
  best.flee = 0; best.target = player.pos.clone(); best.wait = 8;
  UI.emote(best.pos.clone().add(new V3(0, 2.2, 0)), 'heartE');
  save.gold += 8; UI.toast('coin', '+8'); return true;
}
function updateBuffs(dt) {
  const P = player;
  for (const k in BUFF) BUFF[k] = Math.max(0, BUFF[k] - dt);
  if (BUFF.stam > 0) { P.st = P.maxSt; P.stamLock = 0; }
  if (BUFF.aether > 0) P.ap = Math.min(P.maxAp, P.ap + dt * 22);
  if (BUFF.wind > 0 && P.gliding) { P.vel.y = Math.max(P.vel.y, -0.35); P.st = P.maxSt; }
  if (BUFF.power > 0 && Math.random() < dt * 6) sparks.spawn(P.pos.x + rr(-0.4, 0.4), P.pos.y + rr(0.3, 1.6), P.pos.z + rr(-0.4, 0.4), 0, rr(0.5, 1.5), 0, new THREE.Color(4, 1.4, 0.4), 0.2, 0.7);
}
