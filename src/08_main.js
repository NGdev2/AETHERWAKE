/* =========================================================================
   Boot, title sequence, input, main loop
   ========================================================================= */
const clock = { elapsed: 0 };
let gameState = 'loading';
let everLocked = false;
// yield to the browser between boot stages; falls back to a timer when the tab is hidden (no rAF)
const frame = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); });
function setLoad(p) { $('loadfill').style.width = (p * 100).toFixed(1) + '%'; }

const _T0 = performance.now(); const lap = (n) => console.log('[boot]', n, Math.round(performance.now() - _T0) + 'ms');
async function boot() {
  $('loadSigil').innerHTML = ICONS.guild;
  loadSave();
  DAY.t = save.day ?? 0.66;
  if (save.fog) fogFromString(save.fog);
  onResize();
  await frame();
  generateHeights((p) => setLoad(p * 0.25)); setLoad(0.25); await frame();
  generateColors((p) => setLoad(0.25 + p * 0.15)); setLoad(0.4); await frame();
  lap('heights+colors'); planLayout(); planPortal(); lap('layout');
  buildTerrain(); buildWater(); setLoad(0.45); await frame();
  sparks = new Particles(7000, true); smoke = new Particles(1800, false);
  lap('terrain+water'); scatterNature((p) => setLoad(0.45 + p * 0.2)); setLoad(0.65); lap('scatter'); await frame();
  buildVillage(); buildLumenTree(); setLoad(0.7); await frame();
  buildRaceCamps(); buildRuins(); buildWaystones(); buildIslands(); buildCampDecor(); buildPortalOfDespair(); setLoad(0.76); await frame();
  buildBliss((p) => setLoad(0.76 + p * 0.04)); setLoad(0.8); lap('blissless'); await frame();
  buildLimbo(); buildVault(); lap('limbo+vault');
  buildGrass(); buildMotes(); setLoad(0.82); await frame();
  lap('structures+grass'); UI.init();
  spawnPlayer(); applyUpgrades(); player.hp = player.maxHp; player.st = player.maxSt; player.ap = player.maxAp;
  populateFolk(); setupFolkInteractions(); populateWild(); spawnMounts(); setupMountInteractions();
  spawnCamps(); spawnNodes(); spawnChests(); setupWaystones(); setupGuildInteractions();
  spawnHerbs(); setupHerbalists(); setupGuide(); populateBliss(); buildAncientOverworld(); buildAncientBliss(); restoreAncient(); setupDevPanel();
  for (const t of MOUNT_KEYS) if (save.mounts[t]) { const m = MOUNTS.find(m => m.type === t); if (m) m.bonded = true; }
  ensureOffers();
  for (const c of save.contracts) if (c.type === 'gather') c.progress = Math.min(c.count, save.inv[c.item]);
  revealFog(VILLAGE.x, VILLAGE.y, 160); revealFog(TREE_POS.x, TREE_POS.y, 130);
  buildGuideLure();
  lap('actors'); setLoad(0.88); await frame();
  updateDay(0); refreshEnv();
  UI.buildMapBase(); setLoad(0.94); await frame();
  camera.position.set(60, 80, 160); camera.lookAt(0, 40, -40);
  placeWater();
  lap('env+map'); try { renderer.compile(scene, camera); renderer.compile(BLISS.scene, camera); renderer.compile(LIMBO.scene, camera); renderer.compile(VAULT.scene, camera); } catch (e) { }
  renderFrame(); lap('compile+first frame');
  setLoad(1); await frame();
  $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 1300);
  gameState = 'title';
  const t = $('title'); t.style.opacity = 1; t.style.pointerEvents = 'auto';
  $('begin').focus();
  requestAnimationFrame(loop);
}

let lure;
function buildGuideLure() {
  lure = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 1.4) }));
  lure.scale.y = 1.6; lure.position.copy(guild.board).add(new V3(0, 5.2, -1.4)); scene.add(lure);
}
function startGame() {
  AUDIO.start();
  const t = $('title'); t.style.opacity = 0; t.style.pointerEvents = 'none'; setTimeout(() => t.remove(), 1700);
  $('hud').classList.add('on');
  gameState = 'play';
  cam.target.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
  requestLock();
  if (save.limbo.stuck) { fallIntoLimbo(true); return; } // once lost, always lost
  setTimeout(() => UI.region(REGIONS.village), 1200);
  lastRegion = 'village';
}
function requestLock() {
  if (gameState !== 'play' || input.lockFailed) return;
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { if (!everLocked) input.lockFailed = true; }); } catch (e) { input.lockFailed = true; }
}

// ---------- input ----------
addEventListener('keydown', (e) => {
  if (gameState !== 'play') { if (gameState === 'title' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); startGame(); } return; }
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  input.keys.add(e.code);
  switch (e.code) {
    case 'Space': onJump(); break;
    case 'ShiftLeft': case 'ShiftRight': input.shiftDown = performance.now(); break;
    case 'KeyE': { const wasOpen = UI.modalOpen(); onInteract(); if (wasOpen) requestLock(); break; }
    case 'KeyF': onCast(); break;
    case 'KeyQ': if (!UI.modalOpen()) useDraught(); break;
    case 'Digit1': case 'Digit2': case 'Digit3': summonMount(+e.code.slice(5) - 1); break;
    case 'KeyI': case 'Tab': if (UI.el.inv.classList.contains('on')) { UI.closeModals(); requestLock(); } else if (!UI.modalOpen()) UI.openInventory(); break;
    case 'KeyM': if (UI.el.mapM.classList.contains('on')) { UI.closeModals(); requestLock(); } else if (DIM !== 'over') { AUDIO.fizzle(); UI.toast('map', '✕'); } else if (!UI.modalOpen()) UI.openMap(false); break;
    case 'KeyR': if (UI.el.craft.classList.contains('on')) { UI.closeModals(); requestLock(); } else if (!UI.modalOpen()) UI.openCraft(); break;
    case 'Backquote': case 'F8': if (DEV_LOCAL) { e.preventDefault(); toggleDevPanel(); } break;
    case 'KeyH': UI.el.hints.classList.toggle('off'); UI.hintTimer = 0; break;
    case 'Escape': if (UI.modalOpen()) UI.closeModals(); else if (!input.locked) UI.open('pause'); break;
  }
});
addEventListener('keyup', (e) => {
  input.keys.delete(e.code);
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && input.shiftDown) { if (performance.now() - input.shiftDown < 220) onDodge(); input.shiftDown = 0; }
});
addEventListener('blur', () => { input.keys.clear(); input.shiftDown = 0; input.rmb = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  if (gameState !== 'play' || UI.modalOpen()) return;
  canvas.focus();
  if (!input.locked) { const wasFailed = input.lockFailed; input.lockFailed = false; requestLock(); if (!wasFailed) return; input.lockFailed = true; }
  if (e.button === 0) onAttack();
  if (e.button === 2) { if (input.locked) onCast(); else input.rmb = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 2) input.rmb = false; });
addEventListener('mousemove', (e) => { if (gameState !== 'play' || UI.modalOpen()) return; if (input.locked || input.rmb) { input.mdx += e.movementX; input.mdy += e.movementY; } });
canvas.addEventListener('wheel', (e) => { cam.distT += e.deltaY * 0.005; e.preventDefault(); }, { passive: false });
document.addEventListener('pointerlockchange', () => {
  input.locked = document.pointerLockElement === canvas;
  if (input.locked) { everLocked = true; input.lockFailed = false; }
  else if (gameState === 'play' && !UI.modalOpen()) UI.open('pause');
});
document.addEventListener('pointerlockerror', () => { if (!everLocked) input.lockFailed = true; });
$('begin').addEventListener('click', startGame);
addEventListener('resize', onResize);
addEventListener('beforeunload', () => { if (gameState === 'play') writeSave(); });

// ---------- main loop ----------
let last = performance.now(), envT = 0, saveT = 0, regionT = 0, lastRegion = '', pendingRegion = '', pendingT = 0, chunkT = 0;
const RUN = { external: false }; // the trailer recorder drives frames itself
function loop(now) {
  requestAnimationFrame(loop);
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  if (RUN.external) return;
  simStep(rdt);
  renderFrame();
}
function simStep(rdt) {
  let scale = 1;
  if (TIME.stopT > 0) { TIME.stopT -= rdt; scale = 0.04; } else if (TIME.slowT > 0) { TIME.slowT -= rdt; scale = 0.3; }
  const paused = gameState !== 'play' || UI.modalOpen();
  const dt = rdt * scale, gdt = paused ? 0 : dt;
  U.uTime.value += dt;
  const t = U.uTime.value;
  clock.elapsed += gdt;
  updateDay(gameState === 'title' ? rdt * 0.4 : gdt);
  const inBliss = DIM === 'bliss', inLimbo = DIM === 'limbo', inOver = DIM === 'over', inVault = DIM === 'vault';
  if (inBliss) blissAtmos(); else if (inLimbo) limboAtmos(); else if (inVault) vaultAtmos();
  envT -= rdt; if (envT <= 0) { envT = 3; if (inOver) refreshEnv(); }
  updateRift();
  if (gameState === 'title') {
    const a = t * 0.045 + 0.9;
    camera.position.set(Math.cos(a) * 150, 62 + Math.sin(t * 0.1) * 6, Math.sin(a) * 150 + 10);
    camera.lookAt(0, 58, -60);
    U.uPlayer.value.set(camera.position.x * 0.5, 0, camera.position.z * 0.5);
  } else {
    if (!paused) updatePlayer(gdt, t);
    updateCamera(rdt);
    U.uPlayer.value.copy(player.pos);
    if (!paused) {
      if (inBliss) { updateBliss(gdt, t); updateRunes(gdt, t); updateBolts(gdt); updateInteract(gdt); }
      else if (inVault) { updateVault(gdt, t); updateBolts(gdt); updateInteract(gdt); }
      else if (inLimbo) { updateLimbo(gdt, t); updateBolts(gdt); updateInteract(gdt); }
      else {
        updateEnemies(gdt, t); updateBolts(gdt); updateEssence(gdt); updateNodes(gdt); updateInteract(gdt);
        updateFolk(gdt, t, player); updateWildMounts(gdt, t, player); updatePortal(gdt, t); updateGuide(gdt, t); updateAncientOver(gdt, t);
        revealFog(player.pos.x, player.pos.z, player.mount && player.mount.type === 'ray' ? 140 : 75);
      }
      updateHerbs(gdt, t); updateBuffs(gdt); updateRelics(gdt, t); updateSkinFx(gdt);
    }
    regionT -= rdt;
    if (regionT <= 0) {
      regionT = 0.5;
      const r = regionAt(player.pos.x, player.pos.z);
      if (r !== lastRegion) { if (r !== pendingRegion) { pendingRegion = r; pendingT = 0; } pendingT += 0.5; if (pendingT >= 1.5) { lastRegion = r; UI.region(REGIONS[r]); } }
      else pendingRegion = '';
    }
    saveT += gdt; if (saveT > 15) { saveT = 0; writeSave(); }
    if (lure) { lure.visible = save.contracts.length === 0 && save.renown === 0; lure.rotation.y += rdt * 1.5; lure.position.y = guild.board.y + 5.2 + Math.sin(t * 2) * 0.25; }
    UI.update(rdt); updateDevPanel();
    const inCombat = inOver && ENEMIES.some(e => !e.dead && (e.state === 'chase' || e.state === 'windup' || e.state === 'strike') && e.pos.distanceTo(player.pos) < 40);
    AUDIO.tick(rdt, U.uNight.value, player.mount ? player.mount.speed : player.speed, player.pos.y - getHeight(player.pos.x, player.pos.z) + Math.max(0, player.pos.y - 60) * 0.5, inCombat);
  }
  if (inOver) {
    updateCritters(gameState === 'title' ? dt : gdt, t, gameState === 'title' ? { pos: camera.position, speed: 0 } : player);
    for (const f of DYN) f(paused && gameState === 'play' ? 0 : dt, t);
    updateFires(dt, t, gameState === 'title' ? camera.position : player.pos);
    chunkT -= rdt; if (chunkT <= 0) { chunkT = 0.25; updateChunks(camera.position); }
  } else for (const f of (inBliss ? BLISS.dyn : inLimbo ? LIMBO.dyn : VAULT.dyn)) f(paused ? 0 : dt, t);
  for (let i = DYN_ONCE.length - 1; i >= 0; i--) if (!DYN_ONCE[i](dt)) DYN_ONCE.splice(i, 1);
  sparks.update(dt); smoke.update(dt); updateRipples(dt);
  const focus = gameState === 'title' ? new V3(0, 40, -40) : player.pos;
  const ld = sun.userData.dir || new V3(0, 1, 0);
  const lz = ld.clone().negate(), lx = new V3().crossVectors(new V3(0, 1, 0), lz).normalize(), ly = new V3().crossVectors(lz, lx);
  const texel = (2 * SH) / Q.shadow;
  const c = new V3().addScaledVector(lx, Math.round(focus.dot(lx) / texel) * texel).addScaledVector(ly, Math.round(focus.dot(ly) / texel) * texel).addScaledVector(lz, focus.dot(lz));
  sun.target.position.copy(c); sun.position.copy(c).addScaledVector(ld, 320);
  sky.position.copy(camera.position);
  if (inBliss) placeBlissSun(focus); else if (inLimbo) placeLimboSun(focus);
  placeWater();
  motes.material.uniforms.uScale.value = viewH() * Q.scale;
  if (LIMBO.motes) LIMBO.motes.material.uniforms.uScale.value = viewH() * Q.scale;
  if (BLISS.motes) BLISS.motes.material.uniforms.uScale.value = viewH() * Q.scale;
  sparks.mat.uniforms.uScale.value = smoke.mat.uniforms.uScale.value = viewH() * Q.scale * 0.5;
}

window.AW = { renderFrame, setQuality, refreshEnv, updateDay, setView: (w, h) => { VIEW = w ? { w, h } : null; dispatchEvent(new Event('resize')); }, KEEPER, keeperWake, keeperPass, makersGate, plateUnder, wearSkin, SKINS, THREE, scene, COLL_OVER, surfTop, resolveCollisions, chunkMeshes, topAt, insideFoot, collidersNear, BLISS, LIMBO, VAULT, ANC, STORM, simStep, updateGuide, updateFolk, guideRoute, guideClear, guideBlocked, PORTAL_POS, enterVault, leaveVault, turnDial, stormState, tendBed, wakeRune, openDoor, startTornado, killLily, fallIntoLimbo, leaveLimbo, riftStrain, GUIDE, talkGuide, crossPortal, setDimension, BUFF, HERBS, RECIPES, useItem, player, cam, DAY, input, UI, save, SITES, ENEMIES, MOUNTS, FOLK, guild, startGame, onAttack, onCast, onJump, onDodge, mountUp, dismount, summonMount, getHeight, groundAt, TIME, renderer, TRAMPOLINES };
boot().catch(err => { console.error(err); const l = $('loading'); if (l) l.insertAdjacentHTML('beforeend', `<div style="color:#ff8a8a;font-family:var(--body);font-size:18px;max-width:80vw;text-align:center">${String(err && err.message || err)}</div>`); });
