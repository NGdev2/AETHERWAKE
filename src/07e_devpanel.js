/* =========================================================================
   Tester control panel: local only. It exists only when the game is opened
   from file://, localhost, 127.0.0.1 or [::1]; on any hosted address it is
   never built and its key does nothing. Toggle it with ` (backquote) or F8.
   ========================================================================= */
const DEV_LOCAL = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname) || location.hostname.endsWith('.localhost');
const DEV = { el: null, info: null, on: false };

function setupDevPanel() {
  if (!DEV_LOCAL || DEV.el) return;
  const css = document.createElement('style');
  css.textContent = `
#devp{position:fixed;left:12px;top:12px;bottom:12px;width:300px;z-index:9999;display:none;flex-direction:column;gap:8px;overflow:auto;padding:12px;
  background:#0a0e1cee;border:1px solid #f6dfa455;border-radius:10px;color:#efe3c4;font:12px/1.35 system-ui,sans-serif;box-shadow:0 8px 40px #000a}
#devp.on{display:flex}
#devp h4{margin:6px 0 2px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#f6dfa4;opacity:.8}
#devp .row{display:flex;flex-wrap:wrap;gap:4px}
#devp button{background:#1c2340;color:#efe3c4;border:1px solid #f6dfa433;border-radius:6px;padding:4px 7px;font:inherit;cursor:pointer}
#devp button:hover{background:#2b3560;border-color:#f6dfa4aa}
#devp button.b{background:#33264a}
#devp .hd{display:flex;justify-content:space-between;align-items:center;font-weight:600;color:#f6dfa4}
#devp .info{font:11px/1.4 ui-monospace,monospace;opacity:.8;white-space:pre}
#devtag{position:fixed;left:8px;bottom:8px;z-index:9998;font:10px ui-monospace,monospace;color:#f6dfa4aa;background:#0a0e1c99;padding:2px 6px;border-radius:4px;pointer-events:none}`;
  document.head.appendChild(css);
  const tag = document.createElement('div'); tag.id = 'devtag'; tag.textContent = 'DEV · ` panel'; document.body.appendChild(tag);
  const el = document.createElement('div'); el.id = 'devp'; document.body.appendChild(el); DEV.el = el;
  el.addEventListener('mousedown', (e) => e.stopPropagation());
  el.addEventListener('keydown', (e) => e.stopPropagation());
  buildDevPanel();
}
function toggleDevPanel(force) {
  if (!DEV_LOCAL) return;
  if (!DEV.el) setupDevPanel();
  DEV.on = force ?? !DEV.on; DEV.el.classList.toggle('on', DEV.on);
  if (DEV.on) { buildDevPanel(); if (document.pointerLockElement) document.exitPointerLock(); }
}
function devSection(title, buttons) {
  return `<h4>${title}</h4><div class="row">${buttons.map(([label, fn, cls]) => { const id = 'dv' + (DEV._n = (DEV._n || 0) + 1); DEV.fns[id] = fn; return `<button type="button" data-dv="${id}"${cls ? ` class="${cls}"` : ''}>${label}</button>`; }).join('')}</div>`;
}
function buildDevPanel() {
  if (!DEV.el) return;
  DEV.fns = {}; DEV._n = 0;
  const ov = (label, p, dx = 0, dz = 0) => [label, () => p && devTp('over', p.x + dx, p.z + dz)];
  const bl = (label, x, z) => [label, () => devTp('bliss', x, z)];
  const biomes = [['Verdant Reach', 'meadow'], ['Emberwood', 'autumn'], ['Gloamfen', 'marsh'], ['Frostspire', 'frost'], ['Sunken Shore', 'coast'], ['Azure Lagoon', 'lagoon'], ['Sunscorch', 'desert'], ['Cinderreach', 'volcanic'], ['Petalfall', 'bloom']];
  const lim = (p) => p && new V3(p.x, 0, p.z);
  const heartBtns = BLISS.hearts.map(h => [`${h.awake ? '●' : '○'}${h.id + 1}`, () => devTp('bliss', h.pos.x + 5, h.pos.z + 5)]);
  DEV.el.innerHTML = `
    <div class="hd"><span>Tester panel</span><button type="button" data-close="1">✕</button></div>
    <div class="info" id="devinfo"></div>
    ${devSection('Overworld', [
      ov('Guild', guild.door, 0, 7), ov('Pale Wanderer', GUIDE.home, 2, 2), ov('Wren (herbs)', HERBALISTS.hearth && HERBALISTS.hearth.pos, 2, 0),
      ov('Portal of Despair', BLISS.overExit), ov('Hermit', HERBALISTS.hermit && HERBALISTS.hermit.pos, 2, 0),
      ...biomes.map(([n, b]) => [n, () => { const c = biomeCenter(b); const p = findLand(c.x, c.z, 1.5, 150, 0.85); devTp('over', p.x, p.z); }]),
    ])}
    ${devSection('Blissless', [bl('Arrival', BLISS.spawn.x, BLISS.spawn.z), bl('Withered Heart', BHEART.x + 20, BHEART.y + 20), bl('Ribs of the Whale', BRIBS.x + 22, BRIBS.y - 10), bl('Pale Grove', BGROVE.x, BGROVE.y + 30), ['Nearest dormant heart', devNearestHeart]])}
    <h4>Dormant hearts (○ asleep · ● awake)</h4><div class="row">${heartBtns.map(([l, fn]) => { const id = 'dv' + (++DEV._n); DEV.fns[id] = fn; return `<button type="button" data-dv="${id}">${l}</button>`; }).join('')}</div>
    ${devSection('Animals (Blissless)', [['Adopt hare', () => devAdopt('hare')], ['Adopt fox', () => devAdopt('fox')], ['Adopt puff', () => devAdopt('puff')], ['Adopt one of each', () => ['hare', 'fox', 'puff'].forEach(devAdopt)], ['Release companions', devRelease, 'b']])}
    ${devSection('Materials & goods', [
      ['+10 materials', () => devGive(k => !ITEMS[k].herb && !ITEMS[k].crafted && !ITEMS[k].limbo, 10)], ['+10 herbs', () => devGive(k => ITEMS[k].herb, 10)],
      ['+5 merged goods', () => devGive(k => ITEMS[k].crafted, 5)], ['+10 treats', () => devGive(k => k === 'treat', 10)], ['+3 Bliss Beacons', () => devGive(k => k === 'blissbeacon', 3)],
      ['+500 gold', () => { save.gold += 500; UI.toast('coin', '+500'); devDone(); }], ['+5 draughts', () => { save.draught += 5; UI.toast('draught', '+5'); devDone(); }],
      ['Learn all recipes', () => { save.recipes = RECIPES.map((_, i) => i); devDone(); }], ['Empty bag', () => { for (const k in save.inv) save.inv[k] = 0; devDone(); }, 'b'],
    ])}
    ${devSection('Dimensional Limbo', [
      ['Rift strain +1', () => { riftStrain(); save.limbo.strain += 1; writeSave(); }], ['Rift strain → 5', () => { riftStrain(); save.limbo.strain = LIMBO_AT - 1; writeSave(); }],
      ['Clear strain', () => { save.limbo.strain = 0; save.limbo.at = Date.now(); writeSave(); }],
      ['Fall into Limbo', () => { if (player.mount) dismount(true); fallIntoLimbo(false); }, 'b'], ['Free from Limbo', () => leaveLimbo()], ['Go to hidden lily', () => { if (DIM !== 'limbo') fallIntoLimbo(false); const p = LIMBO.way.seedPos; player.pos.set(p.x + 3, getHeight(p.x + 3, p.z + 3) + 0.5, p.z + 3); }],
    ])}
    ${devSection('Limbo storm & lily', [
      ['Tornado now', () => { if (DIM !== 'limbo') fallIntoLimbo(false); const S = stormState(); S.phase = 'wait'; S.t = 0.01; }],
      ['Storm ends', () => { const S = stormState(); if (S.phase === 'storm') S.t = 0.01; }],
      ['Kill the lily', () => { if (DIM !== 'limbo') fallIntoLimbo(false); killLily(false); }, 'b'],
      ['Reveal remnants', () => { save.limbo.remnants = true; const S = stormState(); if (S.phase === 'calm') { S.phase = 'wait'; S.t = STORM_IN; } writeSave(); }],
      ['+ regrow kit', () => devGive(k => ['seedhusk', 'embersoil', 'trowel', 'rustycan', 'suntear', 'sunshard'].includes(k), 2)],
      ['Go to lily bed', () => { if (DIM !== 'limbo') fallIntoLimbo(false); const p = LIMBO.way.seedPos; player.pos.set(p.x + 3, getHeight(p.x + 3, p.z + 3) + 0.5, p.z + 3); }],
      ['Go to spring', () => { if (DIM !== 'limbo') fallIntoLimbo(false); const p = LIMBO.spring; player.pos.set(p.x + 4, getHeight(p.x + 4, p.z) + 0.5, p.z); }],
      ['Unlock Blissless skin', () => { if (!save.skins.includes('blissless')) save.skins.push('blissless'); writeSave(); }], ['Wear Blissless', () => { if (!save.skins.includes('blissless')) save.skins.push('blissless'); wearSkin('blissless'); }], ['Wear default', () => wearSkin('default')],
      ['Grow lily now', () => { if (save.limbo.lilyDead) { save.limbo.bed = 3; save.limbo.grow = 39; updateBedLook(); } }],
    ])}
    ${devSection('First Makers (secret)', [
      ['Rune 1 (tree roots)', () => { const p = ANC.runes[0].pos; devTp('over', p.x + 2, p.z + 2); }],
      ['Rune 2 (island)', () => { const p = ANC.runes[1].pos; devTp('over', p.x + 2, p.z + 2); player.pos.y = p.y + 1; }],
      ['Rune 3 (Pale Grove)', () => { const p = ANC.runes[2].pos; devTp('bliss', p.x + 2, p.z + 2); }],
      ['Vault door', () => { const p = ANC.doorF.world(0, 0, 5); devTp('over', p.x, p.z); }],
      ['Wake all runes', () => ANC.runes.forEach(r => wakeRune(r, true))], ['Solve the dials', () => { ANC.dials.forEach((d, i) => { d.val = GLYPH_SOL[i]; save.ancient.dials[i] = d.val; }); openDoor(); }],
      ['Enter the vault', () => { if (!save.ancient.open) openDoor(true); if (DIM !== 'over') devTp('over', ANC.doorPos.x, ANC.doorPos.z + 4); enterVault(); }],
      ['Go to the Keeper', () => { if (DIM !== 'vault') { if (!save.ancient.open) openDoor(true); enterVault(); } setTimeout(() => { player.pos.set(-8, vaultFloorAt(-8, 6) + 0.5, 6); }, 800); }],
      ['Pass the Keeper test', () => { if (!save.ancient.trial) keeperPass(); }], ['Reset the Keeper test', () => { save.ancient.trial = false; KEEPER.state = 'sleep'; writeSave(); }, 'b'],
      ['Use the Makers gate', () => { if (save.ancient.relics.length < 3) { save.ancient.relics = ['aegis', 'skyfin', 'anchor']; restoreAncient(); } if (DIM === 'vault') makersGate('bliss'); else if (DIM === 'bliss') makersGate('vault'); }],
      ['Grant all relics', () => { save.ancient.relics = ['aegis', 'skyfin', 'anchor']; restoreAncient(); writeSave(); }],
      ['Reset Makers secret (reload)', () => { save.ancient = { runes: [], dials: [0, 0, 0], open: false, entered: false, relics: [] }; writeSave(); location.reload(); }, 'b'],
    ])}
    ${devSection('World', [
      ['Wake next heart', () => { const h = BLISS.hearts.find(h => !h.awake); if (h) devWake(h); }], ['Wake all hearts', () => BLISS.hearts.forEach(h => !h.awake && devWake(h))],
      ['Reset Blissless (reload)', () => { save.bliss = { hearts: [], pets: [], wisps: 0, visited: false }; writeSave(); location.reload(); }, 'b'],
      ['Start guide walk', () => { if (GUIDE.state !== 'home') { GUIDE.f.pos.copy(GUIDE.home); GUIDE.state = 'home'; } devTp('over', GUIDE.home.x + 2, GUIDE.home.z + 2); talkGuide(); }],
      ['Morning', () => devTime(0.3)], ['Noon', () => devTime(0.45)], ['Sunset', () => devTime(0.72)], ['Night', () => devTime(0.95)],
      ['Heal & refill', () => { const P = player; P.hp = P.maxHp; P.ap = P.maxAp; P.st = P.maxSt; }], ['Prism sight 120s', () => { BUFF.prism = 120; }],
      ['Reveal whole map', devRevealFog],
    ])}`;
  DEV.el.querySelectorAll('[data-dv]').forEach(b => b.addEventListener('click', () => { DEV.fns[b.dataset.dv](); AUDIO.ui && AUDIO.ui(); setTimeout(buildDevPanel, 50); }));
  DEV.el.querySelector('[data-close]').addEventListener('click', () => toggleDevPanel(false));
  DEV.info = DEV.el.querySelector('#devinfo'); updateDevPanel();
}
function updateDevPanel() {
  if (!DEV.on || !DEV.info) return;
  const p = player.pos, friends = BLISS.animals.filter(a => a.friend > 0).length;
  DEV.info.textContent = `${DIM === 'bliss' ? 'Blissless' : 'Overworld'} · ${REGIONS[regionAt(p.x, p.z)] || ''}\nx ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}  z ${p.z.toFixed(1)}\nhearts ${BLISS.hearts.filter(h => h.awake).length}/12 · companions ${friends} · wisps ${save.bliss.wisps}\nguide: ${GUIDE.state} · gold ${save.gold}\nrift strain ${riftStrain().toFixed(2)}/${LIMBO_AT} · storm ${stormState().phase} ${Math.ceil(stormState().t)}s${save.limbo.lilyDead ? ' · lily DEAD bed ' + save.limbo.bed : ''}${save.limbo.remnants ? ' · remnants' : ''}\nmakers: runes ${save.ancient.runes.length}/3 · door ${save.ancient.open ? 'open' : 'shut'} · relics ${save.ancient.relics.join(',') || '-'}${save.limbo.stuck ? ' · STUCK IN LIMBO' : ''}${LIMBO.way && LIMBO.way.carry ? ' · carrying lily' : ''} · escapes ${save.limbo.escaped || 0}`;
}
function devTp(dim, x, z) {
  if (player.mount) dismount(true);
  if (DIM !== dim) setDimension(dim);
  const P = player;
  P.pos.set(x, 0, z); P.pos.y = groundAt(x, z, getHeight(x, z) + 2.5); resolveCollisions(P.pos, 0.45, P.pos.y);
  P.vel.set(0, 0, 0); P.gliding = false; P.swimming = false; P.state = 'normal'; P.dead = false; resetPose();
  P.R.root.position.copy(P.pos); cam.target.set(P.pos.x, P.pos.y + 1.6, P.pos.z);
  if (dim === 'over') revealFog(x, z, 90);
}
function devNearestHeart() {
  const from = DIM === 'bliss' ? player.pos : BLISS.spawn;
  const h = BLISS.hearts.filter(h => !h.awake).sort((a, b) => a.pos.distanceTo(from) - b.pos.distanceTo(from))[0];
  if (h) devTp('bliss', h.pos.x + 5, h.pos.z + 5);
}
function devAdopt(kind) {
  if (DIM !== 'bliss') devTp('bliss', BLISS.spawn.x, BLISS.spawn.z);
  const a = spawnBlissAnimal(kind, player.pos.clone().add(new V3(rr(-3, 3), 0, rr(-3, 3))));
  a.friend = Infinity; a.flee = 0;
  if (!save.bliss.pets.includes(kind)) save.bliss.pets.push(kind);
  UI.emote(a.pos.clone().add(new V3(0, 1.4, 0)), 'heartE'); AUDIO.chirp(kind); writeSave();
}
function devRelease() { for (const a of BLISS.animals) if (a.friend > 0) { a.friend = 0; a.home.copy(a.pos); } }
function devGive(filter, n) {
  for (const k of Object.keys(ITEMS)) if (filter(k)) save.inv[k] = (save.inv[k] || 0) + n;
  devDone();
}
function devDone() {
  writeSave();
  if (UI.el.craft.classList.contains('on')) UI.renderCraft();
  if (UI.el.inv.classList.contains('on')) UI.renderInventory();
}
function devWake(h) {
  if (DIM !== 'bliss') { awakenHeart(h, true); if (!save.bliss.hearts.includes(h.id)) save.bliss.hearts.push(h.id); blissUpload(); refreshBlissEnv(); writeSave(); }
  else awakenHeart(h);
}
function devTime(t) { DAY.t = t; if (DIM === 'over') refreshEnv(); }
function devRevealFog() { for (let z = -HALF; z <= HALF; z += 80) for (let x = -HALF; x <= HALF; x += 80) revealFog(x, z, 90); writeSave(); }
