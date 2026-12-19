/* =========================================================================
   Gameplay: player controller, swimming, riding, camera, combat, Hollows,
   gathering, inventory, shop, waystones, chests, contracts, persistence
   ========================================================================= */
const TIME = { scale: 1, slowT: 0, stopT: 0 };
let RIDE_DIR = null; // scripted sky-ray heading (trailer); null = fly where the camera looks
const input = { keys: new Set(), lmb: false, rmb: false, mdx: 0, mdy: 0, shiftDown: 0, locked: false, lockFailed: false };
const cam = { yaw: Math.PI, pitch: 0.22, dist: 6.5, distT: 6.5, cd: 6.5, shake: 0, fovKick: 0, target: new V3() };

const RANKS = [
  { at: 0, name: 'Copper', c: '#c07a4a' }, { at: 3, name: 'Bronze', c: '#d89a5a' }, { at: 8, name: 'Silver', c: '#d8e0f0' },
  { at: 15, name: 'Gold', c: '#f6d47a' }, { at: 25, name: 'Aether', c: '#8ae8ff' },
];
const UPGRADES = [{ id: 'vit', icon: 'heart' }, { id: 'might', icon: 'blade' }, { id: 'end', icon: 'wing' }, { id: 'arc', icon: 'aether' }];
const UP_COST = [60, 120, 200, 320, 480];
const ITEMS = {
  starbloom: { biome: 'meadow', color: 0xfff0b0, value: 6 }, amber: { biome: 'autumn', color: 0xffa020, value: 8 }, glowcap: { biome: 'marsh', color: 0x5af0ff, value: 8 },
  frostshard: { biome: 'frost', color: 0xa0e0ff, value: 10 }, pearl: { biome: 'lagoon', color: 0xffe0f0, value: 12 }, sunstone: { biome: 'desert', color: 0xffc040, value: 12 },
  emberglass: { biome: 'volcanic', color: 0xff5a20, value: 14 }, petalight: { biome: 'bloom', color: 0xffa8d8, value: 10 },
  // herbs: harvested by hand (hold E) — see 07c_craft.js
  sunleaf: { biome: 'meadow', color: 0x9ae04a, value: 5, herb: true }, emberroot: { biome: 'autumn', color: 0xff7a3a, value: 6, herb: true },
  mistmoss: { biome: 'marsh', color: 0x6ad8c0, value: 6, herb: true }, frostmint: { biome: 'frost', color: 0xb8f0ff, value: 7, herb: true },
  saltkelp: { biome: 'coast', color: 0x3ab89a, value: 6, herb: true }, duneberry: { biome: 'desert', color: 0xe04a6a, value: 7, herb: true },
  pinkthistle: { biome: 'bloom', color: 0xff8ad0, value: 6, herb: true }, ghostlily: { biome: 'bliss', color: 0xf4f6ff, value: 14, herb: true },
  // merged (crafted) goods
  tonic: { color: 0x8affc8, value: 22, crafted: true, use: true }, emberbrew: { color: 0xff6a2a, value: 26, crafted: true, use: true },
  aetherdust: { color: 0x8ae8ff, value: 24, crafted: true, use: true }, treat: { color: 0xffc070, value: 16, crafted: true, use: true },
  windcharm: { color: 0xd8f0ff, value: 28, crafted: true, use: true }, prism: { color: 0xffffff, value: 90, crafted: true, use: true },
  sunamber: { color: 0xffb030, value: 45, crafted: true }, heroelixir: { color: 0xffe070, value: 70, crafted: true, use: true },
  blissbeacon: { color: 0xffe9a8, value: 120, crafted: true, use: true },
  // found only in the Limbo, after the tornado has killed the golden lily
  seedhusk: { color: 0xb8a070, value: 0, limbo: true }, embersoil: { color: 0xff5a2a, value: 0, limbo: true }, suntear: { color: 0xffd060, value: 0, limbo: true },
  sunshard: { color: 0xffe08a, value: 0, limbo: true }, trowel: { color: 0xe8e0cc, value: 0, limbo: true }, rustycan: { color: 0xb86a3a, value: 0, limbo: true },
  tearcan: { color: 0xffc860, value: 0, limbo: true }, pottedseed: { color: 0xc8783a, value: 0, limbo: true }, sunlamp: { color: 0xfff0a0, value: 0, limbo: true },
};
const BUFF = { stam: 0, power: 0, aether: 0, wind: 0, prism: 0 };
const DRAUGHT_COST = 30;
const MOUNT_KEYS = ['stag', 'ray', 'wyrm'];
const ENEMY_ICON = { shade: 'shade', thorn: 'thorn', moth: 'moth', sentinel: 'sentinel' };

const save = {
  gold: 40, renown: 0, up: { vit: 0, might: 0, end: 0, arc: 0 }, inv: Object.fromEntries(Object.keys(ITEMS).map(k => [k, 0])), draught: 2,
  mounts: {}, ws: [], chests: [], gifts: [], hints: [], contracts: [], offers: [], fog: null, day: 0.66, nextId: 1,
  hoffers: {}, recipes: [], bliss: { hearts: [], pets: [], wisps: 0, visited: false }, limbo: { stuck: false, strain: 0, at: 0, time: 0, since: 0 }, ancient: { runes: [], dials: [0, 0, 0], open: false, entered: false, relics: [] }, skins: ['default'], skin: 'default',
};
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem('aetherwake.v2') || 'null'); if (s) Object.assign(save, s, { up: { ...save.up, ...s.up }, inv: { ...save.inv, ...s.inv } }); } catch (e) { }
}
function writeSave() { save.day = DAY.t; save.fog = fogToString(); try { localStorage.setItem('aetherwake.v2', JSON.stringify(save)); } catch (e) { } }
const rankIdx = () => { let r = 0; RANKS.forEach((k, i) => { if (save.renown >= k.at) r = i; }); return r; };

// ---------- player ----------
const player = {
  pos: new V3(), vel: new V3(), yaw: 0, R: null, onGround: true, speed: 0, moveAmt: 0,
  hp: 100, maxHp: 100, ap: 100, maxAp: 100, st: 100, maxSt: 100, lastHurt: -10,
  state: 'normal', t: 0, combo: 0, comboOpen: 0, hitDone: false, iframe: 0, dodgeStart: -10, dodgeDir: new V3(),
  gliding: false, swimming: false, dead: false, stamLock: 0, combatT: 0, mount: null, rippleT: 0, perfectAt: -10, lavaT: 0,
};
function applyUpgrades() { player.maxHp = 100 + save.up.vit * 25; player.maxSt = 100 + save.up.end * 25; player.maxAp = 100 + save.up.arc * 20; player.hp = Math.min(player.hp, player.maxHp); }
const dmgMul = () => (1 + save.up.might * 0.18) * (BUFF.power > 0 ? 1.5 : 1);
const boltMul = () => (1 + save.up.arc * 0.15 + save.up.might * 0.08) * (BUFF.power > 0 ? 1.5 : 1);

function spawnPlayer() {
  player.R = makeExplorer(save.skins.includes(save.skin) ? save.skin : 'default'); scene.add(player.R.root);
  const s = guild.door.clone().add(new V3(0, 0, 8));
  player.pos.set(s.x, getHeight(s.x, s.z), s.z); player.yaw = 0; cam.yaw = Math.PI;
  player.R.root.position.copy(player.pos);
}
// put on another look: the rig is rebuilt in place, wherever the explorer stands
function wearSkin(key) {
  if (!save.skins.includes(key) || (player.R && player.R.skin === key)) return false;
  const old = player.R, parent = old.root.parent, held = old.staffInHand;
  const R = makeExplorer(key);
  R.root.position.copy(old.root.position); R.root.quaternion.copy(old.root.quaternion);
  if (parent) { parent.remove(old.root); parent.add(R.root); }
  player.R = R; holdStaff(R, held); resetPose();
  if (typeof ANC !== 'undefined' && ANC.fins) { ANC.fins.removeFromParent(); ANC.fins = null; }
  save.skin = key; writeSave();
  sparks.burst(player.pos.clone().add(new V3(0, 1.2, 0)), 60, key === 'blissless' ? new THREE.Color(2.6, 2.6, 2.8) : new THREE.Color(2.4, 1.8, 0.8), 3, 0.4, 1.2, -1);
  AUDIO.bloom();
  return true;
}
// the Blissless look sheds a few pale motes as you go
function updateSkinFx(dt) {
  const R = player.R; if (!R || !R.motes || player.dead) return;
  if (Math.random() < dt * (player.gliding ? 26 : 9)) sparks.spawn(player.pos.x + rr(-0.35, 0.35), player.pos.y + rr(0.3, 1.8), player.pos.z + rr(-0.35, 0.35), rr(-0.3, 0.3), rr(-0.4, 0.6), rr(-0.3, 0.3), new THREE.Color(1.9, 1.9, 2.1), rr(0.1, 0.18), rr(1, 2), -0.3);
}
function respawnPlayer() {
  if (player.mount) dismount(true);
  const s = DIM === 'vault' ? VAULT.spawn.clone() : DIM === 'limbo' ? LIMBO.spawn.clone().add(new V3(rr(-2, 2), 0, 0)) : DIM === 'bliss' ? BLISS.spawn.clone().add(new V3(rr(-2, 2), 0, 0)) : guild.door.clone().add(new V3(rr(-2, 2), 0, 7));
  player.pos.set(s.x, getHeight(s.x, s.z), s.z); player.vel.set(0, 0, 0);
  player.hp = player.maxHp; player.ap = player.maxAp; player.st = player.maxSt; player.dead = false; player.state = 'normal';
  player.R.body.rotation.set(0, 0, 0); player.R.body.position.y = player.R.center;
  UI.flash(0); UI.hurt(0);
}
function camForward(out = new V3()) { return out.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)); }
function camRight(out = new V3()) { return out.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)); }
function inUpdraft(p) { for (const u of (DIM === 'bliss' ? BLISS.updrafts : DIM !== 'over' ? [] : UPDRAFTS)) if (Math.hypot(p.x - u.x, p.z - u.z) < u.r + 1.5 && p.y < u.top + 4 && p.y > u.bottom - 2) return u; return null; }
function moveInput() {
  const mv = new V3(); if (UI.modalOpen()) return mv;
  const k = input.keys, f = camForward(), r = camRight();
  if (k.has('KeyW')) mv.add(f); if (k.has('KeyS')) mv.sub(f); if (k.has('KeyD')) mv.add(r); if (k.has('KeyA')) mv.sub(r);
  if (mv.lengthSq() > 0.01) mv.normalize();
  return mv;
}
const surfaceAt = (x, z, t) => SEA + waveHeight(x, z, t);

function updatePlayer(dt, t) {
  const P = player, R = P.R;
  if (P.dead) { R.body.rotation.x += (-1.4 - R.body.rotation.x) * Math.min(1, dt * 3); R.body.position.y += (0.25 - R.body.position.y) * Math.min(1, dt * 3); return; }
  if (P.mount) { updateRiding(dt, t); return; }
  const mv = moveInput(); const moving = mv.lengthSq() > 0.01;
  const ground = groundAt(P.pos.x, P.pos.z, P.pos.y);
  const surf = surfaceAt(P.pos.x, P.pos.z, t);
  const wasSwimming = P.swimming;
  P.swimming = surf - ground > 1.3 && P.pos.y < surf - 0.45;
  if (P.swimming && !wasSwimming) { splash(P.pos.x, surf, P.pos.z, Math.min(1.5, Math.abs(P.vel.y) / 8 + 0.4)); P.gliding = false; if (P.state !== 'normal') resetPose(); holdStaff(R, false); }
  const sprintHeld = input.shiftDown && (performance.now() - input.shiftDown) > 220;
  const sprint = sprintHeld && moving && P.st > 1 && P.stamLock <= 0 && P.state === 'normal';
  P.iframe -= dt; P.comboOpen -= dt; P.stamLock -= dt; P.combatT -= dt;
  if (P.state !== 'normal') P.t += dt;
  if (R.staffInHand && P.combatT <= 0 && P.state === 'normal') { holdStaff(R, false); sparks.burst(P.pos.clone().add(new V3(0, 1.3, 0)), 10, new THREE.Color(1, 2.4, 3), 2, 0.25, 0.5); }
  // --- states ---
  if (P.state === 'dodge') {
    const k2 = Math.max(0, 1 - P.t / 0.5);
    P.vel.x = P.dodgeDir.x * 15 * k2; P.vel.z = P.dodgeDir.z * 15 * k2;
    const pr = Math.min(P.t / 0.45, 1);
    R.body.rotation.x = sstep(0, 1, pr) * TAU;
    R.body.position.y = R.center - Math.sin(pr * Math.PI) * 0.42;
    R.legL.rotation.x = R.legR.rotation.x = -1.5 * Math.sin(pr * Math.PI); R.shinL.rotation.x = R.shinR.rotation.x = 2.1 * Math.sin(pr * Math.PI);
    R.armL.rotation.x = R.armR.rotation.x = -1.2 * Math.sin(pr * Math.PI);
    if (P.t > 0.5) { P.state = 'normal'; R.body.rotation.x = 0; R.body.position.y = R.center; }
  } else if (P.state === 'attack') {
    const dur = P.combo === 2 ? 0.62 : 0.44, ph = P.t / dur;
    const lunge = ph < 0.5 ? (P.combo === 2 ? 7 : 4) * (1 - ph * 2) : 0;
    P.vel.x = Math.sin(P.yaw) * lunge; P.vel.z = Math.cos(P.yaw) * lunge;
    const side = P.combo === 1 ? -1 : 1, sw = sstep(0.1, 0.55, ph);
    if (P.combo < 2) { R.armR.rotation.x = -1.55; R.armR.rotation.z = side * lerp(1.1, -0.9, sw); R.foreR.rotation.x = -0.35; R.staff.rotation.x = Math.PI - 0.25; R.torso.rotation.y = side * lerp(0.6, -0.7, sw); R.armL.rotation.x = -0.4; }
    else { R.armR.rotation.x = lerp(-3.0, -0.6, sw); R.armR.rotation.z = 0.2; R.foreR.rotation.x = -0.2; R.staff.rotation.x = Math.PI - 0.2; R.body.position.y = R.center + Math.sin(sw * Math.PI) * 0.4; }
    R.trail.material.opacity = Math.sin(clamp((ph - 0.15) / 0.45) * Math.PI) * 0.75;
    R.trail.rotation.set(P.combo === 2 ? 0 : -Math.PI / 2, P.combo === 2 ? Math.PI / 2 : 0, P.combo === 1 ? Math.PI * 0.95 : P.combo === 2 ? -Math.PI * 0.55 : 0);
    R.trail.position.set(0, P.combo === 2 ? 1.1 : 1.0, P.combo === 2 ? 1.0 : 0);
    if (!P.hitDone && ph > 0.38) { P.hitDone = true; meleeHit(P.combo); }
    if (P.t > dur) { P.state = 'normal'; P.comboOpen = 0.35; resetPose(); }
  } else if (P.state === 'cast') {
    R.armR.rotation.x = -1.5; R.foreR.rotation.x = -0.1; R.staff.rotation.x = Math.PI * 0.72;
    if (P.t > 0.32) { P.state = 'normal'; resetPose(); }
    P.vel.x *= 0.85; P.vel.z *= 0.85;
  } else if (P.state === 'channel') {
    R.armR.rotation.x = -2.6; R.armL.rotation.x = -2.4; P.vel.x = P.vel.z = 0;
  }
  if (P.state === 'normal') {
    const speedT = P.swimming ? (sprint ? 6.2 : 3.6) : sprint ? 10 : P.gliding ? 13 : 5.6;
    const tv = moving ? mv.clone().multiplyScalar(speedT) : new V3();
    // a strong wind (the Limbo tornado) takes your footing away; a glider keeps its own control
    const accel = (P.onGround || P.swimming ? 12 : P.gliding ? 2.2 : 3) * (P.gliding ? 1 : 1 - (P.slip || 0)); P.slip = 0;
    P.vel.x += (tv.x - P.vel.x) * Math.min(1, dt * accel); P.vel.z += (tv.z - P.vel.z) * Math.min(1, dt * accel);
    if (P.gliding && !moving) { P.vel.x += Math.sin(P.yaw) * 6 * dt; P.vel.z += Math.cos(P.yaw) * 6 * dt; }
    if (moving) P.yaw += angDiff(P.yaw, Math.atan2(mv.x, mv.z)) * Math.min(1, dt * (P.gliding ? 3 : P.swimming ? 5 : 12));
    if (sprint) { P.st -= dt * (P.swimming ? 12 : 16); if (P.st <= 0) P.stamLock = 1.5; }
  }
  const n = getNormal(P.pos.x, P.pos.z);
  if (P.onGround && !GROUND.c && n.y < 0.72) { const dn = n.x * P.vel.x + n.z * P.vel.z; if (dn < 0) { P.vel.x -= n.x * dn * 0.85; P.vel.z -= n.z * dn * 0.85; } P.vel.x += n.x * 6 * dt; P.vel.z += n.z * 6 * dt; }
  // --- vertical ---
  const draft = P.gliding ? inUpdraft(P.pos) : null;
  if (P.swimming) {
    const targetY = surf - (moving ? 1.1 : 1.47);
    P.vel.y += (targetY - P.pos.y) * dt * 10 - P.vel.y * dt * 4;
    P.onGround = false;
    P.rippleT -= dt;
    if (P.rippleT < 0) { P.rippleT = moving ? 0.3 : 0.9; ripple(P.pos.x - Math.sin(P.yaw) * 0.4, P.pos.z - Math.cos(P.yaw) * 0.4, moving ? 1.2 : 0.8); }
    if (moving && Math.random() < dt * 14) sparks.spawn(P.pos.x + rr(-0.4, 0.4), surf + 0.05, P.pos.z + rr(-0.4, 0.4), rr(-0.6, 0.6), rr(0.8, 1.8), rr(-0.6, 0.6), new THREE.Color(0.9, 1, 1.1), 0.22, 0.5, 5);
  } else if (P.gliding) {
    if (draft) { P.vel.y = Math.min(P.vel.y + 42 * dt, 15); if (Math.random() < dt * 30) sparks.spawn(P.pos.x, P.pos.y - 1, P.pos.z, 0, -2, 0, new THREE.Color(1, 2, 2.5), 0.3, 0.5); }
    else P.vel.y += (-2.6 - P.vel.y) * Math.min(1, dt * 2.5);
    P.st -= dt * (draft ? 0 : 7);
    if (P.st <= 0 || !input.keys.has('Space')) { P.gliding = false; if (P.st <= 0) P.stamLock = 1.2; }
    if (P.R.face) P.R.face.joy = Math.min(1, (P.R.face.joy || 0) + dt * 2);
  } else P.vel.y -= 26 * dt;
  if (!P.gliding && P.R.face && P.R.face.joy) P.R.face.joy = Math.max(0, P.R.face.joy - dt * 2);
  P.pos.addScaledVector(P.vel, dt);
  const LIM = DIM === 'bliss' ? BHALF - 24 : DIM === 'limbo' ? LHALF - 10 : DIM === 'vault' ? 62 : HALF - 30;
  P.pos.x = clamp(P.pos.x, -LIM, LIM); P.pos.z = clamp(P.pos.z, -LIM, LIM);
  resolveCollisions(P.pos, 0.42, P.pos.y);
  const g2 = groundAt(P.pos.x, P.pos.z, P.pos.y);
  const landedOn = GROUND.c;
  if (P.pos.y <= g2 + 0.02 && !P.swimming) {
    if (landedOn && landedOn.bounce && P.vel.y < -1) { // giant mushroom trampoline
      P.vel.y = Math.min(26, Math.max(17, -P.vel.y * 1.05)); P.pos.y = g2 + 0.05; P.onGround = false; P.gliding = false;
      squashTrampoline(landedOn); AUDIO.boing(); sparks.burst(P.pos.clone().add(new V3(0, 0.2, 0)), 30, new THREE.Color(1.6, 1, 3), 6, 0.4, 0.8, 4);
    } else {
      if (!P.onGround && P.vel.y < -24 && !(landedOn && landedOn.bounce)) { const fall = Math.round((-P.vel.y - 24) * 4); if (fall > 0) hurtPlayer(fall, null, true); }
      P.pos.y = g2; if (P.vel.y < 0) P.vel.y = 0; P.onGround = true; P.gliding = false;
    }
  } else if (P.pos.y > g2 + 0.25) P.onGround = false;
  if (P.pos.y < g2 - 0.5) P.pos.y = g2;
  // lava burns
  if (P.onGround && lavaAt(P.pos.x, P.pos.z) > 0.4) { P.lavaT -= dt; if (P.lavaT < 0) { P.lavaT = 0.4; hurtPlayer(10, null, true); P.vel.y = 7; P.onGround = false; } sparks.burst(P.pos.clone(), 3, new THREE.Color(5, 1.5, 0.2), 3, 0.3, 0.5, -2); }
  // regen
  const sinceHurt = t - P.lastHurt;
  if (!P.gliding && !sprint && P.state !== 'dodge') P.st = Math.min(P.maxSt, P.st + dt * (P.onGround ? 30 : P.swimming ? 10 : 8));
  P.ap = Math.min(P.maxAp, P.ap + dt * 4);
  if (sinceHurt > 6) P.hp = Math.min(P.maxHp, P.hp + dt * (nearGuild() ? 25 : 3.5));
  P.st = Math.max(0, P.st);
  // --- animation ---
  const hs = Math.hypot(P.vel.x, P.vel.z); P.speed = hs;
  P.moveAmt += ((P.onGround ? hs / 5.6 : 0.2) - P.moveAmt) * Math.min(1, dt * 10);
  if (P.swimming) animateSwim(R, dt, moving, t);
  else {
    if (P.state === 'normal') {
      R.body.rotation.x += (0 - R.body.rotation.x) * Math.min(1, dt * 10);
      R.body.position.y += (R.center - R.body.position.y) * Math.min(1, dt * 10);
      animateRig(R, dt, P.moveAmt, t, { lean: P.gliding ? 0.9 : 0, armsBusy: P.gliding, armR: R.staffInHand ? -0.2 : 0 });
      if (R.staffInHand) { R.foreR.rotation.x = -0.9; R.staff.rotation.x += (Math.PI / 2 - R.staff.rotation.x) * Math.min(1, dt * 10); }
    }
    if (P.gliding) { R.armL.rotation.z = -1.3; R.armR.rotation.z = 1.3; R.armL.rotation.x = R.armR.rotation.x = -0.2; R.legL.rotation.x = 0.3; R.legR.rotation.x = 0.1; }
    else if (!P.onGround && P.state === 'normal') { R.legL.rotation.x = -0.6; R.shinL.rotation.x = 0.9; R.legR.rotation.x = 0.3; R.shinR.rotation.x = 0.4; R.armL.rotation.z = -0.5; R.armR.rotation.z = 0.5; }
  }
  R.sail.visible = R.sail.scale.x > 0.02 || P.gliding;
  R.sail.scale.setScalar(lerp(R.sail.scale.x, P.gliding ? 1 : 0, Math.min(1, dt * 8)) + 0.001);
  const flow = clamp(hs / 10 + (P.gliding ? 0.8 : 0) + (P.vel.y < -3 ? 0.4 : 0));
  R.scarf.forEach((s, i) => { s.rotation.x = (i === 0 ? -0.6 : 0) - flow * 0.35 + Math.sin(t * 8 - i * 0.9) * (0.15 + flow * 0.25); s.rotation.y = Math.sin(t * 5 - i) * 0.12 * (1 + flow); });
  R.crystal.rotation.y += dt * 2;
  R.light.intensity = 1.5 + U.uNight.value * 4.5 + (P.state === 'cast' ? 12 : 0);
  R.root.position.copy(P.pos);
  R.root.quaternion.setFromAxisAngle(_up, P.yaw);
  if (P.gliding) R.root.rotateZ(clamp(angDiff(P.yaw, Math.atan2(P.vel.x, P.vel.z)) * 0.8, -0.5, 0.5));
  if (P.onGround && hs > 1 && P.state === 'normal') { const ph = Math.floor(R.phase / Math.PI); if (ph !== P._step) { P._step = ph; AUDIO.step(sprint); } }
  if (P.gliding && Math.random() < 0.6) { const w = new V3(Math.sin(P.yaw + Math.PI / 2), 0, Math.cos(P.yaw + Math.PI / 2)); for (const s of [-1, 1]) sparks.spawn(P.pos.x + w.x * s * 1.6, P.pos.y + 1.5, P.pos.z + w.z * s * 1.6, 0, 0, 0, new THREE.Color(2, 1.5, 0.6), 0.22, 0.6); }
}
function resetPose() {
  const R = player.R;
  R.trail.material.opacity = 0; R.armR.rotation.z = 0.08; R.torso.rotation.y = 0; R.body.position.y = R.center; R.body.rotation.x = 0;
}
function animateSwim(R, dt, moving, t) {
  R.phase += dt * (moving ? 4.5 : 2.2);
  const p = R.phase, k = Math.min(1, dt * 6);
  R.body.position.y = R.center;
  R.body.rotation.x += ((moving ? 1.3 : 0.12) - R.body.rotation.x) * k;
  R.hips.position.y = R.hips.userData.baseY;
  if (moving) {
    R.armL.rotation.x = -(p % TAU); R.armR.rotation.x = -((p + Math.PI) % TAU);
    R.armL.rotation.z = -0.25; R.armR.rotation.z = 0.25; R.foreL.rotation.x = R.foreR.rotation.x = -0.25;
    R.legL.rotation.x = Math.sin(p * 2.4) * 0.35; R.legR.rotation.x = -Math.sin(p * 2.4) * 0.35; R.shinL.rotation.x = R.shinR.rotation.x = 0.25;
    R.head.rotation.x = -0.7; R.head.rotation.y = Math.sin(p) * 0.35;
    R.torso.rotation.y = Math.sin(p) * 0.25;
  } else {
    R.armL.rotation.x = -0.35; R.armR.rotation.x = -0.35;
    R.armL.rotation.z = -1.0 + Math.sin(p * 2) * 0.35; R.armR.rotation.z = 1.0 - Math.sin(p * 2) * 0.35; R.foreL.rotation.x = R.foreR.rotation.x = -0.5;
    R.legL.rotation.x = Math.sin(p) * 0.5; R.legR.rotation.x = -Math.sin(p) * 0.5; R.shinL.rotation.x = 0.6 + Math.sin(p) * 0.3; R.shinR.rotation.x = 0.6 - Math.sin(p) * 0.3;
    R.head.rotation.x *= 0.9; R.torso.rotation.y *= 0.9;
  }
  animateHair(R, dt, moving ? 0.8 : 0.1, t); blink(R, dt);
}
function splash(x, y, z, s = 1) {
  for (let i = 0; i < 26 * s; i++) sparks.spawn(x + rr(-0.6, 0.6), y + 0.1, z + rr(-0.6, 0.6), rr(-2, 2) * s, rr(2, 6) * s, rr(-2, 2) * s, new THREE.Color(0.9, 1, 1.1), 0.35, rr(0.5, 1), 12, 0.5);
  ripple(x, z, 1.6 * s, 1.6); ripple(x, z, 2.4 * s, 2.2);
  AUDIO.splash(s);
}
function nearGuild() { return DIM === 'over' && Math.hypot(player.pos.x - VILLAGE.x, player.pos.z - VILLAGE.y) < 70; }

function onJump() {
  const P = player; if (P.dead || UI.modalOpen()) return;
  if (P.mount) { mountJump(); return; }
  if (P.onGround && P.state === 'normal') { P.vel.y = 9.6; P.onGround = false; AUDIO.whoosh(0.3); }
  else if (P.swimming) { if (P.st > 10) { P.vel.y = 6; P.st -= 10; splash(P.pos.x, SEA, P.pos.z, 0.5); } }
  else if (!P.onGround && !P.gliding && P.st > 5 && P.stamLock <= 0) { P.gliding = true; P.vel.y = Math.max(P.vel.y, -1); AUDIO.whoosh(0.6); }
}
function onDodge() {
  const P = player; if (P.dead || P.swimming || UI.modalOpen() || P.mount) return;
  if (P.state !== 'normal' && !(P.state === 'attack' && P.t > 0.2)) return;
  if (P.st < 18 || !P.onGround) return;
  const mv = moveInput(); if (mv.lengthSq() < 0.01) mv.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
  resetPose();
  P.dodgeDir.copy(mv); P.state = 'dodge'; P.t = 0; P.iframe = 0.36; P.dodgeStart = clock.elapsed; P.st -= 18;
  P.yaw = Math.atan2(mv.x, mv.z);
  AUDIO.whoosh(0.8);
  for (let i = 0; i < 10; i++) sparks.spawn(P.pos.x + rr(-0.4, 0.4), P.pos.y + rr(0.2, 1.6), P.pos.z + rr(-0.4, 0.4), -mv.x * 3, rr(0, 1), -mv.z * 3, new THREE.Color(1.2, 2.4, 3), 0.25, 0.4);
}
function drawStaff() { const R = player.R; if (!R.staffInHand) { holdStaff(R, true); sparks.burst(R.handR.getWorldPosition(new V3()), 12, new THREE.Color(1, 2.4, 3), 2, 0.25, 0.4); } player.combatT = 6; }
function onAttack() {
  const P = player; if (P.dead || P.swimming || UI.modalOpen() || P.gliding || P.mount) return;
  if (P.R.face) P.R.face.fierce = 0.9;
  if (P.state === 'attack' && P.t > (P.combo === 2 ? 0.5 : 0.3) && P.combo < 2) P.combo++;
  else if (P.state === 'normal') P.combo = P.comboOpen > 0 ? (P.combo + 1) % 3 : 0;
  else return;
  drawStaff();
  P.state = 'attack'; P.t = 0; P.hitDone = false;
  let best = null, bd = 7;
  for (const e of ENEMIES) { if (e.dead) continue; const d = e.pos.distanceTo(P.pos) - e.R.radius; if (d < bd) { const a = Math.abs(angDiff(P.yaw, Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z))); if (a < 1.4 || d < 2.5) { bd = d; best = e; } } }
  if (best) P.yaw = Math.atan2(best.pos.x - P.pos.x, best.pos.z - P.pos.z);
  else { const f = camForward(); if (input.keys.has('KeyW') || !(input.keys.has('KeyA') || input.keys.has('KeyD') || input.keys.has('KeyS'))) P.yaw = Math.atan2(f.x, f.z); }
  AUDIO.swing(P.combo);
}
function onCast() {
  const P = player; if (P.dead || P.swimming || UI.modalOpen() || P.mount) return;
  if (P.state !== 'normal' || P.ap < 18) { if (P.ap < 18) AUDIO.fizzle(); return; }
  if (P.R.face) P.R.face.fierce = 0.7;
  drawStaff();
  P.ap -= 18; P.state = 'cast'; P.t = 0;
  const f = camForward(); P.yaw = Math.atan2(f.x, f.z);
  const origin = P.pos.clone().add(new V3(Math.sin(P.yaw) * 0.6, 1.7, Math.cos(P.yaw) * 0.6));
  const dir = new V3(); camera.getWorldDirection(dir);
  let best = null, ba = 0.3;
  for (const e of ENEMIES) { if (e.dead) continue; const to = e.pos.clone().add(new V3(0, e.R.height * 0.5, 0)).sub(origin); if (to.length() > 45) continue; const a = to.normalize().angleTo(dir); if (a < ba) { ba = a; best = e; } }
  spawnBolt(origin, dir, best);
  AUDIO.cast();
}
function useDraught() {
  if (player.dead || save.draught <= 0 || player.hp >= player.maxHp) { AUDIO.fizzle(); return; }
  save.draught--; player.hp = Math.min(player.maxHp, player.hp + 60);
  sparks.burst(player.pos.clone().add(new V3(0, 1.2, 0)), 30, new THREE.Color(1, 3, 1.4), 3, 0.35, 1, -2);
  AUDIO.drink(); UI.toast('draught', '-1'); writeSave();
}

// ---------- mounts ----------
function mountUp(mt) {
  const P = player; if (P.mount || P.dead) return;
  P.mount = mt; mt.ridden = true; mt.wild = false; mt.vel.set(0, 0, 0);
  if (!save.mounts[mt.type]) { save.mounts[mt.type] = true; UI.seal(mt.type); AUDIO.rankUp(); writeSave(); } else AUDIO.mount(mt.type);
  for (const o of MOUNTS) if (o.type === mt.type) o.bonded = o === mt;
  P.gliding = false; P.swimming = false; P.state = 'normal'; resetPose(); holdStaff(P.R, false);
  P.R.sail.visible = false; P.R.sail.scale.setScalar(0.01);
  sparks.burst(mt.pos.clone().add(new V3(0, 1.5, 0)), 30, new THREE.Color(2, 2.6, 3), 4, 0.4, 0.8);
}
function dismount(silent) {
  const P = player, mt = P.mount; if (!mt) return;
  mt.ridden = false; mt.home.copy(mt.pos); P.mount = null;
  const side = new V3(Math.cos(mt.yaw), 0, -Math.sin(mt.yaw)).multiplyScalar(mt.type === 'ray' ? 0 : 1.6);
  P.pos.copy(mt.pos).add(side); if (mt.type === 'ray') P.pos.y += 0.6;
  P.vel.set(0, mt.type === 'ray' ? 0 : 3, 0); P.onGround = false;
  P.R.root.quaternion.setFromAxisAngle(_up, P.yaw);
  P.R.body.rotation.set(0, 0, 0); P.R.legL.rotation.z = P.R.legR.rotation.z = 0;
  if (!silent) AUDIO.whoosh(0.5);
}
function summonMount(i) {
  const type = MOUNT_KEYS[i]; const P = player;
  if (!save.mounts[type] || P.dead || UI.modalOpen()) { AUDIO.fizzle(); return; }
  if (DIM !== 'over') { AUDIO.fizzle(); UI.toast(type, '✕'); return; } // mounts will not follow you through the portal
  if (P.mount) { if (P.mount.type === type) return; dismount(true); }
  let mt = MOUNTS.find(m => m.type === type && m.bonded) || MOUNTS.find(m => m.type === type);
  let at;
  if (type === 'wyrm') { at = findWater(P.pos.x, P.pos.z, 2.5); if (at.distanceTo(new V3(P.pos.x, SEA, P.pos.z)) > 25) { AUDIO.fizzle(); UI.toast('wyrm', '✕'); return; } }
  else if (type === 'stag') { if (P.swimming) { AUDIO.fizzle(); return; } at = P.pos.clone().add(new V3(Math.sin(P.yaw + 1.5) * 2, 0, Math.cos(P.yaw + 1.5) * 2)); at.y = groundAt(at.x, at.z, P.pos.y + 1); }
  else at = P.pos.clone().add(new V3(0, 1.5, 0));
  mt.pos.copy(at); mt.yaw = P.yaw;
  if (type === 'wyrm') { mt.R.trail.length = 0; for (let k = 0; k < 40; k++) mt.R.trail.push(at.clone().add(new V3(-Math.sin(mt.yaw) * k * 0.12, 0, -Math.cos(mt.yaw) * k * 0.12))); }
  sparks.burst(at.clone().add(new V3(0, 1, 0)), 50, new THREE.Color(2, 2.8, 3.4), 6, 0.5, 1);
  AUDIO.whistle();
  if (type === 'wyrm' && !P.swimming) { P.pos.set(at.x, SEA, at.z); }
  mountUp(mt);
}
function mountJump() {
  const mt = player.mount;
  if (mt.type === 'stag' && mt.onGround) { mt.vel.y = 12.5; mt.onGround = false; AUDIO.whoosh(0.5); }
  if (mt.type === 'wyrm' && !mt.leaping) { mt.vel.y = 10; mt.leaping = true; splash(mt.pos.x, SEA, mt.pos.z, 1); }
}
const _seatQ = new THREE.Quaternion(), _seatP = new V3();
function updateRiding(dt, t) {
  const P = player, R = P.R, mt = P.mount;
  const mv = moveInput(); const moving = mv.lengthSq() > 0.01;
  const sprintHeld = input.shiftDown && (performance.now() - input.shiftDown) > 150;
  const boost = sprintHeld && P.st > 1 && P.stamLock <= 0;
  if (mt.type === 'stag') {
    const target = moving ? (boost ? 20 : 12) : 0;
    mt.speed += (target - mt.speed) * Math.min(1, dt * (moving ? 2.2 : 4));
    if (moving) mt.yaw += angDiff(mt.yaw, Math.atan2(mv.x, mv.z)) * Math.min(1, dt * 4.5);
    if (boost && moving) { P.st -= dt * 10; if (P.st <= 0) P.stamLock = 1.5; }
    const vx = Math.sin(mt.yaw) * mt.speed, vz = Math.cos(mt.yaw) * mt.speed;
    const nx = mt.pos.x + vx * dt, nz = mt.pos.z + vz * dt;
    if (getHeight(nx, nz) > -0.9) { mt.pos.x = nx; mt.pos.z = nz; } else mt.speed *= 0.5;
    resolveCollisions(mt.pos, 0.9, mt.pos.y, 2.4);
    mt.vel.y -= 30 * dt; mt.pos.y += mt.vel.y * dt;
    const g = groundAt(mt.pos.x, mt.pos.z, mt.pos.y);
    if (mt.pos.y <= g) {
      if (GROUND.c && GROUND.c.bounce && mt.vel.y < -1) { mt.vel.y = 20; squashTrampoline(GROUND.c); AUDIO.boing(); }
      else { mt.pos.y = g; mt.vel.y = 0; mt.onGround = true; }
    } else if (mt.pos.y > g + 0.3) mt.onGround = false;
    if (lavaAt(mt.pos.x, mt.pos.z) > 0.4 && mt.onGround) { mt.vel.y = 9; hurtPlayer(8, null, true); }
    mt.R.g.rotation.y = mt.yaw;
    if (mt.speed > 3 && mt.onGround && Math.random() < dt * mt.speed) smoke.spawn(mt.pos.x + rr(-0.5, 0.5), mt.pos.y + 0.1, mt.pos.z + rr(-0.5, 0.5), rr(-0.5, 0.5), 0.6, rr(-0.5, 0.5), new THREE.Color(0.55, 0.5, 0.42), 1.2, 0.8);
    if (mt.speed > 4 && mt.onGround) { const ph = Math.floor((mt.gait || 0) / Math.PI); if (ph !== mt._step) { mt._step = ph; AUDIO.hoof(); } }
  } else if (mt.type === 'ray') {
    const dir = new V3(); if (RIDE_DIR) dir.copy(RIDE_DIR); else camera.getWorldDirection(dir);
    const thrust = input.keys.has('KeyW') ? (boost ? 38 : 24) : input.keys.has('KeyS') ? -6 : 0;
    if (boost && thrust > 0) { P.st -= dt * 8; if (P.st <= 0) P.stamLock = 1.5; }
    const tv = dir.clone().multiplyScalar(Math.max(thrust, 0));
    if (thrust < 0) tv.copy(mt.vel).multiplyScalar(0.3);
    const side = (input.keys.has('KeyD') ? 1 : 0) - (input.keys.has('KeyA') ? 1 : 0);
    if (side) tv.add(camRight().multiplyScalar(side * 10));
    if (input.keys.has('Space')) tv.y += 12;
    if (input.keys.has('KeyC') || input.keys.has('ControlLeft')) tv.y -= 12;
    mt.vel.lerp(tv, Math.min(1, dt * 1.6));
    mt.pos.addScaledVector(mt.vel, dt);
    const gmin = Math.max(groundAt(mt.pos.x, mt.pos.z), SEA) + 1.6;
    if (mt.pos.y < gmin) { mt.pos.y = gmin; mt.vel.y = Math.max(0, mt.vel.y); }
    mt.pos.y = Math.min(mt.pos.y, 650);
    mt.pos.x = clamp(mt.pos.x, -HALF + 30, HALF - 30); mt.pos.z = clamp(mt.pos.z, -HALF + 30, HALF - 30);
    const hs = Math.hypot(mt.vel.x, mt.vel.z);
    if (hs > 1.5) { const ny = Math.atan2(mt.vel.x, mt.vel.z); mt.roll += (clamp(angDiff(mt.yaw, ny) * 3, -0.7, 0.7) - mt.roll) * Math.min(1, dt * 3); mt.yaw += angDiff(mt.yaw, ny) * Math.min(1, dt * 3); }
    else mt.roll *= 0.95;
    mt.pitch += (clamp(-Math.atan2(mt.vel.y, Math.max(hs, 1)) * 0.8, -0.6, 0.6) - mt.pitch) * Math.min(1, dt * 3);
    mt.flapAmt = lerp(mt.flapAmt ?? 0.4, mt.vel.y > 1 || hs < 8 ? 0.55 : 0.12, Math.min(1, dt * 2));
    mt.speed = hs;
    if (Math.random() < dt * 20 * clamp(hs / 20)) for (const s of [-1, 1]) sparks.spawn(mt.pos.x + Math.cos(mt.yaw) * s * 3, mt.pos.y, mt.pos.z - Math.sin(mt.yaw) * s * 3, 0, 0, 0, new THREE.Color(1, 2.4, 3), 0.25, 0.7);
  } else if (mt.type === 'wyrm') {
    const target = moving ? (boost ? 26 : 16) : 0;
    mt.speed += (target - mt.speed) * Math.min(1, dt * 2);
    if (moving) mt.yaw += angDiff(mt.yaw, Math.atan2(mv.x, mv.z)) * Math.min(1, dt * 3.5);
    if (boost && moving) { P.st -= dt * 8; if (P.st <= 0) P.stamLock = 1.5; }
    const nx = mt.pos.x + Math.sin(mt.yaw) * mt.speed * dt, nz = mt.pos.z + Math.cos(mt.yaw) * mt.speed * dt;
    if (getHeight(nx, nz) < -1.2) { mt.pos.x = nx; mt.pos.z = nz; } else { mt.speed *= 0.3; }
    const surf = surfaceAt(mt.pos.x, mt.pos.z, t) + 0.05;
    if (mt.leaping) { mt.vel.y -= 22 * dt; mt.pos.y += mt.vel.y * dt; if (mt.pos.y < surf && mt.vel.y < 0) { mt.leaping = false; splash(mt.pos.x, SEA, mt.pos.z, 1.2); } mt.pitch = clamp(Math.atan2(mt.vel.y, mt.speed + 1) * 0.8, -0.8, 0.8); }
    else { mt.pos.y += (surf - mt.pos.y) * Math.min(1, dt * 6); mt.pitch *= 0.9; }
    if (mt.speed > 2 && !mt.leaping) { if (Math.random() < dt * 30) sparks.spawn(mt.pos.x + rr(-0.6, 0.6), SEA + 0.1, mt.pos.z + rr(-0.6, 0.6), rr(-1, 1), rr(1, 3), rr(-1, 1), new THREE.Color(0.9, 1, 1.1), 0.3, 0.6, 8); P.rippleT -= dt; if (P.rippleT < 0) { P.rippleT = 0.2; ripple(mt.pos.x, mt.pos.z, 1.6, 1.4); } }
  }
  animateMount(mt, dt, t);
  // the rider follows the saddle
  const seat = mt.R.seatObj || (mt.R.seatObj = mt.type === 'stag' ? pivot(mt.R.body, 0, 0.58, 0.0) : mt.type === 'ray' ? pivot(mt.R.body, 0, 0.36, -0.1) : pivot(mt.R.segs[1], 0, 0.43, 0));
  mt.R.g.updateMatrixWorld(true);
  seat.getWorldPosition(_seatP); seat.getWorldQuaternion(_seatQ);
  if (mt.type === 'wyrm') _seatQ.setFromEuler(_e.set(-mt.pitch * 0.5, mt.yaw, 0, 'YXZ'));
  P.pos.copy(_seatP); P.yaw = mt.yaw; P.vel.set(0, 0, 0); P.speed = mt.speed; P.onGround = true; P.swimming = false;
  R.root.quaternion.copy(_seatQ);
  R.root.position.copy(_seatP).sub(new V3(0, R.hips.userData.baseY + R.center - 0.06, 0).applyQuaternion(_seatQ));
  R.body.rotation.set(0, 0, 0); R.body.position.y = R.center;
  R.hips.position.y = R.hips.userData.baseY;
  R.legL.rotation.set(-1.25, 0, -0.5); R.legR.rotation.set(-1.25, 0, 0.5); R.shinL.rotation.x = R.shinR.rotation.x = 1.4;
  const lean = mt.type === 'ray' ? 0.35 : clamp(mt.speed / 20, 0, 0.5);
  R.torso.rotation.x += (lean - R.torso.rotation.x) * Math.min(1, dt * 5); R.torso.rotation.y *= 0.9;
  R.armL.rotation.set(-0.9, 0, -0.15); R.armR.rotation.set(-0.9, 0, 0.15); R.foreL.rotation.x = R.foreR.rotation.x = -0.6;
  if (R.skirt) R.skirt.rotation.x = -0.9;
  R.scarf.forEach((s, i) => { s.rotation.x = -0.6 * (i === 0) - clamp(mt.speed / 15) * 0.6 + Math.sin(t * 10 - i * 0.9) * 0.3; });
  animateHair(R, dt, clamp(mt.speed / 10), t); blink(R, dt);
  P.st = Math.min(P.maxSt, P.st + dt * (boost ? 0 : 20));
}

// ---------- camera ----------
function updateCamera(dt) {
  const P = player;
  if (cam.manual) { camera.position.copy(cam.manual.pos); camera.lookAt(cam.manual.look); camera.fov = cam.manual.fov || 40; camera.updateProjectionMatrix(); return; }
  if (input.keys.has('ArrowLeft')) cam.yaw += dt * 2.2; if (input.keys.has('ArrowRight')) cam.yaw -= dt * 2.2;
  if (input.keys.has('ArrowUp')) cam.pitch -= dt * 1.2; if (input.keys.has('ArrowDown')) cam.pitch += dt * 1.2;
  cam.yaw -= input.mdx * 0.0024; cam.pitch += input.mdy * 0.0022; input.mdx = input.mdy = 0;
  cam.pitch = clamp(cam.pitch, -0.6, 1.3);
  cam.distT = clamp(cam.distT, 3, 16);
  const mt = P.mount;
  const want = cam.distT + (P.gliding ? 3 : 0) + (P.speed > 8 ? 0.8 : 0) + (mt ? (mt.type === 'ray' ? 6 : mt.type === 'wyrm' ? 3 : 2.5) : 0);
  cam.dist += (want - cam.dist) * Math.min(1, dt * 3);
  const ty = (P.swimming ? SEA - 0.6 : P.pos.y) + (mt ? (mt.type === 'stag' ? 1.0 : 1.2) : 1.65);
  const tgt = cam.target.lerp(new V3(P.pos.x, ty, P.pos.z), Math.min(1, dt * (mt ? 10 : 14)));
  const off = new V3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  const right = camRight();
  // smoothed collision distance: pull in fast, ease back out slowly (no jitter)
  let hit = cam.dist; const pt = new V3();
  for (let i = 1; i <= 12; i++) { const s = cam.dist * i / 12; pt.copy(tgt).addScaledVector(off, s); if (getHeight(pt.x, pt.z) + 0.45 > pt.y || solidAtPoint(pt)) { hit = Math.max(1.0, s - 0.6); break; } }
  cam.cd += (hit - cam.cd) * Math.min(1, dt * (hit < cam.cd ? 16 : 2.2));
  const pos = tgt.clone().addScaledVector(off, cam.cd).addScaledVector(right, 0.45 * clamp(cam.cd / 4));
  const gh = getHeight(pos.x, pos.z) + 0.4; if (pos.y < gh) pos.y = gh;
  cam.shake *= Math.exp(-dt * 7);
  const sh = cam.shake;
  camera.position.copy(pos).add(new V3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
  camera.lookAt(tgt.clone().addScaledVector(right, 0.45 * clamp(cam.cd / 4)).add(new V3(0, 0.2, 0)));
  const sp = mt ? mt.speed : P.speed;
  const fov = 58 + (sp > 8.5 ? Math.min(10, (sp - 8.5) * 0.5) : 0) + (P.gliding ? 8 : 0) + cam.fovKick;
  cam.fovKick *= Math.exp(-dt * 6);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
}

// ---------- projectiles ----------
const BOLTS = [];
const boltGeo = new THREE.IcosahedronGeometry(0.22, 1);
function spawnBolt(origin, dir, homing) {
  const m = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 6, 8) })); m.position.copy(origin); activeScene().add(m);
  BOLTS.push({ m, pos: m.position, vel: dir.clone().multiplyScalar(40), life: 1.6, owner: 'player', dmg: 26 * boltMul(), homing });
}
function spawnOrb(origin, target) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 1.2, 4) })); m.position.copy(origin); scene.add(m);
  const lead = target.clone().add(player.vel.clone().multiplyScalar(0.35));
  BOLTS.push({ m, pos: m.position, vel: lead.sub(origin).normalize().multiplyScalar(17), life: 3, owner: 'enemy', dmg: 12 });
}
function updateBolts(dt) {
  for (let i = BOLTS.length - 1; i >= 0; i--) {
    const b = BOLTS[i]; b.life -= dt;
    if (b.homing && !b.homing.dead) { const to = b.homing.pos.clone().add(new V3(0, b.homing.R.height * 0.5, 0)).sub(b.pos).normalize().multiplyScalar(b.vel.length()); b.vel.lerp(to, Math.min(1, dt * 6)); }
    b.pos.addScaledVector(b.vel, dt);
    const c = b.owner === 'player' ? new THREE.Color(1, 2.6, 3.4) : new THREE.Color(3, 0.6, 2);
    for (let k = 0; k < 2; k++) sparks.spawn(b.pos.x + rr(-0.1, 0.1), b.pos.y + rr(-0.1, 0.1), b.pos.z + rr(-0.1, 0.1), rr(-0.5, 0.5), rr(-0.5, 0.5), rr(-0.5, 0.5), c, 0.35, 0.35);
    let hit = false;
    if (b.owner === 'player') {
      for (const e of ENEMIES) { if (e.dead) continue; const cy = e.pos.y + e.R.height * 0.5; if (Math.hypot(b.pos.x - e.pos.x, b.pos.z - e.pos.z) < e.R.radius + 0.5 && Math.abs(b.pos.y - cy) < e.R.height * 0.6) { damageEnemy(e, b.dmg, b.vel, Math.random() < 0.15); hit = true; break; } }
    } else if (Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z) < 0.8 && b.pos.y > player.pos.y - 0.2 && b.pos.y < player.pos.y + 2.2) {
      if (player.iframe > 0) tryPerfect(); else { hurtPlayer(b.dmg, b.pos); hit = true; }
    }
    if (b.pos.y < getHeight(b.pos.x, b.pos.z) + 0.1 || solidAtPoint(b.pos)) hit = true;
    if (hit || b.life <= 0) { sparks.burst(b.pos, 18, c, 6, 0.5, 0.5, 4); b.m.removeFromParent(); BOLTS.splice(i, 1); }
  }
}

// ---------- Hollows ----------
const ENEMIES = [];
const teleRingGeo = new THREE.RingGeometry(0.85, 1, 48);
function spawnEnemy(kind, camp, pos) {
  const R = makeHollow(kind); R.g.position.copy(pos); scene.add(R.g);
  const ring = new THREE.Mesh(kind === 'sentinel' ? new THREE.CircleGeometry(1, 48) : teleRingGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1, 0.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; scene.add(ring);
  const e = { R, kind, camp, pos: R.g.position, home: pos.clone(), yaw: rr(0, TAU), state: 'idle', t: rr(0, 3), hp: R.hp, flash: 0, vel: new V3(), dead: false, deadT: 0, ring, target: null, phase: rr(0, 10), hitThisStrike: false, bar: null };
  ENEMIES.push(e); return e;
}
function spawnCamps() {
  for (const c of SITES.camps) {
    c.enemies = [];
    c.kinds.forEach((k, i) => { const a = i / c.kinds.length * TAU; const p = new V3(c.pos.x + Math.cos(a) * 6, 0, c.pos.z + Math.sin(a) * 6); p.y = getHeight(p.x, p.z); c.enemies.push(spawnEnemy(k, c, p)); });
    c.clearedAt = -1;
  }
}
function damageEnemy(e, dmg, dirVec, crit) {
  if (e.dead) return;
  const d = Math.round(dmg * (crit ? 1.7 : 1) * rr(0.92, 1.08));
  e.hp -= d; e.flash = 0.15;
  UI.damageNumber(e.pos.clone().add(new V3(0, e.R.height + 0.3, 0)), d, crit ? 'crit' : '');
  sparks.burst(e.pos.clone().add(new V3(0, e.R.height * 0.5, 0)), crit ? 30 : 16, new THREE.Color(4, 1.4, 0.6), 7, 0.45, 0.5, 6);
  smoke.burst(e.pos.clone().add(new V3(0, e.R.height * 0.5, 0)), 6, new THREE.Color(0.05, 0.02, 0.08), 2, 1.4, 1.2, -0.5);
  if (!e.R.elite && dirVec) e.vel.add(dirVec.clone().setY(0).normalize().multiplyScalar(e.kind === 'thorn' ? 3 : 6));
  if (e.state === 'idle' || e.state === 'return') e.state = 'chase';
  TIME.stopT = crit ? 0.09 : 0.05; cam.shake = Math.max(cam.shake, crit ? 0.25 : 0.12);
  AUDIO.hit(crit);
  if (e.kind === 'shade' && e.state === 'windup' && dmg > 20) { e.state = 'recover'; e.t = 0.6; }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; e.deadT = 0; e.ring.material.opacity = 0;
  const c = e.pos.clone().add(new V3(0, e.R.height * 0.5, 0));
  smoke.burst(c, 30, new THREE.Color(0.04, 0.01, 0.06), 4, 2.5, 2, -0.8);
  sparks.burst(c, 40, new THREE.Color(2.5, 1.2, 4), 8, 0.6, 1.2, 2);
  const gold = { shade: 6, thorn: 12, moth: 7, sentinel: 45 }[e.kind];
  save.gold += gold; UI.toast('coin', '+' + gold);
  for (let i = 0; i < 6; i++) ESSENCE.push({ p: c.clone().add(new V3(rr(-1, 1), rr(0, 1), rr(-1, 1))), v: new V3(rr(-4, 4), rr(3, 7), rr(-4, 4)), t: 0 });
  AUDIO.kill(e.R.elite);
  if (e.bar) { e.bar.remove(); e.bar = null; }
  contractEvent('kill', { kind: e.kind, camp: e.camp.id });
  if (e.camp.enemies.every(x => x.dead)) e.camp.clearedAt = clock.elapsed;
}
const ESSENCE = [];
function updateEssence(dt) {
  for (let i = ESSENCE.length - 1; i >= 0; i--) {
    const s = ESSENCE[i]; s.t += dt;
    const to = player.pos.clone().add(new V3(0, 1.2, 0)).sub(s.p);
    if (s.t > 0.45) s.v.lerp(to.normalize().multiplyScalar(18), Math.min(1, dt * 6)); else s.v.y -= 9 * dt;
    s.p.addScaledVector(s.v, dt);
    sparks.spawn(s.p.x, s.p.y, s.p.z, 0, 0, 0, new THREE.Color(1.5, 3, 4), 0.4, 0.25);
    if (s.p.distanceTo(player.pos.clone().add(new V3(0, 1.2, 0))) < 0.7 || s.t > 4) { ESSENCE.splice(i, 1); player.ap = Math.min(player.maxAp, player.ap + 4); }
  }
}
function meleeHit(combo) {
  const P = player; const base = [15, 17, 30][combo] * dmgMul(); const reach = combo === 2 ? 3.4 : 3.0;
  let any = false;
  for (const e of ENEMIES) {
    if (e.dead) continue;
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) - e.R.radius;
    if (d > reach) continue;
    if (Math.abs(angDiff(P.yaw, Math.atan2(dx, dz))) < 1.25 || d < 0.6) { damageEnemy(e, base, new V3(dx, 0, dz), Math.random() < 0.15 || (clock.elapsed - P.perfectAt < 2.5)); any = true; }
  }
  if (any && combo === 2) cam.shake = 0.3;
}
function tryPerfect() {
  const P = player;
  if (clock.elapsed - P.dodgeStart < 0.4 && !P.perfectLock) {
    P.perfectLock = true; setTimeout(() => P.perfectLock = false, 600);
    P.perfectAt = clock.elapsed; TIME.slowT = 0.9; P.ap = Math.min(P.maxAp, P.ap + 35); P.st = P.maxSt;
    UI.perfect(); AUDIO.perfect();
    sparks.burst(P.pos.clone().add(new V3(0, 1, 0)), 50, new THREE.Color(1.5, 3, 4), 9, 0.4, 0.8, 0);
  }
}
function hurtPlayer(dmg, src, fall) {
  const P = player; if (P.dead) return;
  if (!fall && P.iframe > 0) { tryPerfect(); return; }
  P.hp -= dmg; P.lastHurt = clock.elapsed; if (P.R.face) P.R.face.hurt = 0.7;
  UI.damageNumber(P.pos.clone().add(new V3(0, 2.2, 0)), dmg, 'me');
  UI.hurt(1); setTimeout(() => UI.hurt(Math.max(0, 1 - P.hp / P.maxHp) * 0.6), 220);
  cam.shake = 0.35; AUDIO.hurt();
  if (src && !P.mount) { const k = P.pos.clone().sub(src).setY(0).normalize().multiplyScalar(7); P.vel.x += k.x; P.vel.z += k.z; }
  if (P.state === 'attack' || P.state === 'cast' || P.state === 'channel') { P.state = 'normal'; resetPose(); }
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.gliding = false; if (P.mount) dismount(true); AUDIO.death(); UI.flash(1, 2.5); setTimeout(() => respawnPlayer(), 3200); }
}
function updateEnemies(dt, t) {
  const P = player;
  for (const c of SITES.camps) if (c.clearedAt > 0 && clock.elapsed - c.clearedAt > 150 && c.pos.distanceTo(P.pos) > 140) {
    c.clearedAt = -1;
    for (const e of c.enemies) { e.dead = false; e.hp = e.R.maxHp; e.state = 'idle'; e.pos.copy(e.home); e.R.g.visible = true; e.R.g.scale.setScalar(1); }
  }
  const active = [];
  for (const e of ENEMIES) {
    const R = e.R;
    if (e.dead) { e.deadT += dt; R.g.scale.setScalar(Math.max(0.001, 1 - e.deadT * 1.6)); R.g.position.y += dt * 0.6; if (e.deadT > 0.7) R.g.visible = false; continue; }
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz);
    if (d > 240) { R.g.visible = false; continue; } R.g.visible = true; active.push(e);
    const toYaw = Math.atan2(dx, dz);
    const homeD = Math.hypot(e.pos.x - e.home.x, e.pos.z - e.home.z);
    e.t -= dt; e.phase += dt;
    let speed = 0;
    const flying = P.mount && P.mount.type === 'ray' && P.pos.y - e.pos.y > 8;
    switch (e.state) {
      case 'idle':
        if (!P.dead && d < (R.elite ? 20 : 22) && !flying) { e.state = 'chase'; AUDIO.aggro(); break; }
        if (!e.target || e.t < 0) { e.target = new V3(e.home.x + rr(-7, 7), 0, e.home.z + rr(-7, 7)); e.t = rr(2, 5); }
        { const tx = e.target.x - e.pos.x, tz = e.target.z - e.pos.z; if (Math.hypot(tx, tz) > 0.6) { e.yaw += angDiff(e.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 3); speed = R.speed * 0.3; } }
        break;
      case 'return':
        { const tx = e.home.x - e.pos.x, tz = e.home.z - e.pos.z; e.yaw += angDiff(e.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 5); speed = R.speed; if (Math.hypot(tx, tz) < 2) { e.state = 'idle'; e.hp = R.maxHp; } }
        break;
      case 'chase':
        if (P.dead || homeD > 55 || d > 40 || flying) { e.state = 'return'; break; }
        e.yaw += angDiff(e.yaw, toYaw) * Math.min(1, dt * 6);
        if (R.ranged) { speed = d > 15 ? R.speed : d < 9 ? -R.speed * 0.7 : 0; if (d < 18 && e.t < 0) { e.state = 'windup'; e.t = R.windup; } }
        else { speed = R.speed; if (d < R.reach + R.radius * 0.5 && e.t < 0) { e.state = 'windup'; e.t = R.windup; AUDIO.windup(R.elite); } }
        break;
      case 'windup':
        e.yaw += angDiff(e.yaw, toYaw) * Math.min(1, dt * (e.kind === 'thorn' ? 4 : 8));
        if (e.t <= 0) { e.state = 'strike'; e.t = { shade: 0.28, thorn: 0.6, moth: 0.1, sentinel: 0.2 }[e.kind]; e.hitThisStrike = false; strikeStart(e); }
        break;
      case 'strike': {
        const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
        if (e.kind === 'shade') { e.pos.x += fx * 11 * dt; e.pos.z += fz * 11 * dt; }
        if (e.kind === 'thorn') { e.pos.x += fx * 17 * dt; e.pos.z += fz * 17 * dt; if (Math.random() < 0.6) smoke.spawn(e.pos.x, e.pos.y + 0.3, e.pos.z, rr(-1, 1), 1, rr(-1, 1), new THREE.Color(0.3, 0.25, 0.2), 2, 1); }
        if (!e.hitThisStrike && (e.kind === 'shade' || e.kind === 'thorn') && d < R.radius + 1.3 && Math.abs(P.pos.y - e.pos.y) < 2.5) { e.hitThisStrike = true; hurtPlayer(R.dmg, e.pos); }
        if (e.t <= 0) { e.state = 'recover'; e.t = { shade: 0.8, thorn: 1.3, moth: 0.9, sentinel: 1.4 }[e.kind]; }
        break;
      }
      case 'recover': if (e.t <= 0) { e.state = 'chase'; e.t = rr(0.3, 1.2); } break;
    }
    const tele = e.state === 'windup' ? 1 - e.t / R.windup : 0;
    if (tele > 0) {
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
      if (e.kind === 'sentinel') { e.ring.position.set(e.pos.x + fx * 3, 0, e.pos.z + fz * 3); e.ring.scale.setScalar(4.6 * tele + 0.2); }
      else if (e.kind === 'thorn') { e.ring.position.set(e.pos.x + fx * 5, 0, e.pos.z + fz * 5); e.ring.scale.set(1.6, 6, 1); e.ring.rotation.z = -e.yaw; }
      else if (e.kind === 'moth') { e.ring.position.set(P.pos.x, 0, P.pos.z); e.ring.scale.setScalar(1.6 - tele); }
      else { e.ring.position.set(e.pos.x + fx * 1.5, 0, e.pos.z + fz * 1.5); e.ring.scale.setScalar(2.4 * (1.3 - tele * 0.3)); }
      e.ring.position.y = groundAt(e.ring.position.x, e.ring.position.z, e.pos.y + 1) + 0.15;
      e.ring.material.opacity = 0.25 + tele * 0.75;
      e.ring.material.color.setRGB(4 * (0.6 + tele), 1 * (1 - tele) + 0.3, 0.3 + (e.kind === 'sentinel' ? 2 : 0));
    } else e.ring.material.opacity *= 0.8;
    e.vel.multiplyScalar(Math.exp(-dt * 6));
    const sx = Math.sin(e.yaw) * speed + e.vel.x, sz = Math.cos(e.yaw) * speed + e.vel.z;
    const nx = e.pos.x + sx * dt, nz = e.pos.z + sz * dt;
    if (getHeight(nx, nz) > -0.5 && lavaAt(nx, nz) < 0.3) { e.pos.x = nx; e.pos.z = nz; }
    if (d < R.radius + 0.5 && d > 0.01 && !P.mount) { e.pos.x -= dx / d * (R.radius + 0.5 - d); e.pos.z -= dz / d * (R.radius + 0.5 - d); }
    R.g.rotation.y = e.yaw;
    const mvA = Math.abs(speed) / R.speed;
    e.flash -= dt;
    if (e.kind === 'shade') {
      R.body.position.y = 1.3 + Math.sin(e.phase * 2.2) * 0.15 + (e.state === 'windup' ? -0.25 * tele : 0);
      R.body.rotation.x = e.state === 'strike' ? 0.6 : e.state === 'windup' ? -0.35 * tele : mvA * 0.25;
      R.arms.forEach((a, i) => { a.rotation.x = e.state === 'windup' ? -2.4 * tele : e.state === 'strike' ? -0.6 : Math.sin(e.phase * 2 + i) * 0.3; a.rotation.z = (i ? 1 : -1) * (0.3 + (e.state === 'windup' ? 0.4 : 0)); });
      if (Math.random() < 0.3) smoke.spawn(e.pos.x + rr(-0.3, 0.3), e.pos.y + 0.4, e.pos.z + rr(-0.3, 0.3), rr(-0.3, 0.3), rr(0.3, 1), rr(-0.3, 0.3), new THREE.Color(0.06, 0.02, 0.1), 1.6, 1.4, -0.3);
    } else if (e.kind === 'thorn') {
      const ph = e.phase * (e.state === 'strike' ? 16 : 7);
      R.legs.forEach((l, i) => l.rotation.x = Math.sin(ph + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)) * 0.6 * Math.min(1, mvA + (e.state === 'strike' ? 1 : 0)));
      R.head.rotation.x = e.state === 'windup' ? 0.5 * tele : 0; R.body.position.y = 1.2 + (e.state === 'windup' ? -0.2 * tele : 0);
    } else if (e.kind === 'moth') {
      R.body.position.y = 3.2 + Math.sin(e.phase * 1.5) * 0.4;
      R.wings.forEach(({ w, sx }) => { w.rotation.z = sx * Math.sin(e.phase * 14) * 0.7; });
      R.body.rotation.x = e.state === 'windup' ? -0.4 * tele : 0;
    } else if (e.kind === 'sentinel') {
      const ph = e.phase * 3.2;
      R.legs.forEach((l, i) => l.rotation.x = Math.sin(ph + i * Math.PI) * 0.35 * mvA);
      R.arms.forEach((a, i) => { a.rotation.x = e.state === 'windup' ? -2.8 * tele : e.state === 'strike' || e.state === 'recover' ? 0.3 : Math.sin(ph + i * Math.PI) * 0.3 * mvA; });
      R.core.scale.setScalar(1 + Math.sin(e.phase * 4) * 0.1 + tele * 0.5);
      R.body.position.y = 2.3 + Math.abs(Math.sin(ph)) * 0.08 * mvA;
    }
    R.g.scale.setScalar(e.flash > 0 ? 1.08 : 1);
    UI.enemyBar(e, (e.hp < R.maxHp || ['chase', 'windup', 'strike'].includes(e.state)) && d < 45);
  }
  // keep the Hollow from stacking on one another or sinking into rocks and trees
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j]; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = (a.R.radius + b.R.radius) * 0.85;
      if (d < m && d > 1e-4) { const k = (m - d) / d * 0.5; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; }
      else if (d <= 1e-4) { a.pos.x += 0.3; }
    }
    resolveCollisions(a.pos, a.R.radius * 0.85, a.pos.y, a.R.height);
    a.pos.y = groundAt(a.pos.x, a.pos.z, a.pos.y + 0.6);
  }
}
function strikeStart(e) {
  const P = player, R = e.R, fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
  if (e.kind === 'moth') { spawnOrb(e.pos.clone().add(new V3(0, 3.2, 0)), P.pos.clone().add(new V3(0, 1.1, 0))); AUDIO.orb(); }
  if (e.kind === 'sentinel') {
    const c = new V3(e.pos.x + fx * 3, 0, e.pos.z + fz * 3); c.y = getHeight(c.x, c.z);
    cam.shake = Math.max(cam.shake, 0.6 * clamp(1 - c.distanceTo(P.pos) / 40)); AUDIO.slam();
    for (let i = 0; i < 40; i++) { const a = rr(0, TAU); smoke.spawn(c.x + Math.cos(a) * 2, c.y + 0.3, c.z + Math.sin(a) * 2, Math.cos(a) * rr(4, 9), rr(0.5, 2), Math.sin(a) * rr(4, 9), new THREE.Color(0.35, 0.3, 0.35), 2.5, 1.4, 0.5, 2); }
    sparks.burst(c.clone().setY(c.y + 0.5), 40, new THREE.Color(2.5, 1.2, 4), 10, 0.5, 0.8, 8);
    if (Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 4.8 && P.pos.y - c.y < 2.5) hurtPlayer(R.dmg, c);
  }
  if (e.kind === 'shade') AUDIO.whoosh(0.5);
  if (e.kind === 'thorn') AUDIO.roar();
}

// ---------- gatherables ----------
const NODES = [];
function makeNodeGeo(type) {
  const B = []; const c = col(ITEMS[type].color);
  if (type === 'starbloom' || type === 'petalight') { for (let i = 0; i < 6; i++) { const g = prepGeo(new THREE.ConeGeometry(0.12, 0.5, 4), c, 2.2); g.rotateZ(Math.PI / 2.3); g.rotateY(i / 6 * TAU); g.translate(0, 0.55, 0); B.push(g); } const s = prepGeo(new THREE.CylinderGeometry(0.02, 0.03, 0.55, 4), col(0x3a6a2a)); s.translate(0, 0.27, 0); B.push(s); const cc = prepGeo(new THREE.IcosahedronGeometry(0.1, 0), col(type === 'petalight' ? 0xffffff : 0xffd060), 4); cc.translate(0, 0.58, 0); B.push(cc); }
  else if (type === 'amber' || type === 'sunstone') { const g = prepGeo(new THREE.IcosahedronGeometry(0.28, type === 'sunstone' ? 0 : 1), c, 1.6); g.scale(1, 1.4, 1); g.translate(0, 0.45, 0); B.push(g); const st = prepGeo(new THREE.CylinderGeometry(0.4, 0.5, 0.3, 7), col(type === 'sunstone' ? 0xc8885a : 0x4a3020)); st.translate(0, 0.1, 0); B.push(st); }
  else if (type === 'glowcap') { for (let i = 0; i < 3; i++) { const h = 0.3 + i * 0.12; const s = prepGeo(new THREE.CylinderGeometry(0.04, 0.05, h, 5), col(0xe0e8f0)); s.translate(i * 0.16 - 0.16, h / 2, (i % 2) * 0.12); B.push(s); const cap = prepGeo(new THREE.SphereGeometry(0.16 - i * 0.02, 8, 4, 0, TAU, 0, Math.PI / 2), c, 2.4); cap.scale(1, 0.6, 1); cap.translate(i * 0.16 - 0.16, h, (i % 2) * 0.12); B.push(cap); } }
  else if (type === 'frostshard' || type === 'emberglass') { const g = makeCrystal(0, 5555, type === 'emberglass' ? 'ember' : 'blue'); g.scale(0.35, 0.35, 0.35); B.push(g); const g2 = prepGeo(new THREE.OctahedronGeometry(0.16, 0), col(type === 'emberglass' ? 0xff8a3a : 0xffffff), 3); g2.scale(1, 2, 1); g2.translate(0, 0.9, 0); B.push(g2); }
  else if (type === 'pearl') { const sh = prepGeo(new THREE.SphereGeometry(0.35, 10, 6, 0, TAU, 0, Math.PI / 2), col(0xf0c8b8)); sh.scale(1, 0.4, 1); B.push(sh); const top = prepGeo(new THREE.SphereGeometry(0.35, 10, 6, 0, TAU, 0, Math.PI / 2), col(0xf0c8b8)); top.scale(1, 0.4, 1); top.rotateX(-1.0); top.translate(0, 0.05, -0.32); B.push(top); const p = prepGeo(new THREE.IcosahedronGeometry(0.12, 1), c, 2.4); p.translate(0, 0.12, 0); B.push(p); }
  return mergeGeos(B);
}
function spawnNodes() {
  const R = mulberry32(4242); const n = new V3();
  for (const [type, def] of Object.entries(ITEMS)) {
    if (def.herb || def.crafted || def.limbo) continue;
    const geo = makeNodeGeo(type); let placed = 0, tries = 0;
    while (placed < 28 && tries++ < 9000) {
      const x = (R() - 0.5) * (WORLD - 160), z = (R() - 0.5) * (WORLD - 160);
      const B = biome(x, z); if (B[def.biome] < (type === 'pearl' ? 0.35 : 0.6)) continue;
      const h = getHeight(x, z);
      if (type === 'pearl') { if (h < 0.3 || h > 2.5) continue; } else if (h < 1.5 || h > 200) continue;
      if (getNormal(x, z, n).y < 0.8 || excluded(x, z) || lavaAt(x, z) > 0.05) continue;
      if (NODES.some(o => o.type === type && Math.hypot(o.pos.x - x, o.pos.z - z) < 30)) continue;
      const m = new THREE.Mesh(geo, natureMat); m.position.set(x, h, z); m.rotation.y = R() * TAU; m.scale.setScalar(1.3); m.castShadow = true; scene.add(m);
      NODES.push({ type, pos: m.position, m, taken: false, respawn: 0 }); placed++;
    }
  }
}
function updateNodes(dt) {
  const P = player;
  for (const nd of NODES) {
    if (nd.taken) { nd.respawn -= dt; if (nd.respawn <= 0 && nd.pos.distanceTo(P.pos) > 80) { nd.taken = false; nd.m.visible = true; } continue; }
    const d = nd.pos.distanceTo(P.pos);
    nd.m.visible = d < 400;
    if (d < 60 && Math.random() < dt * 4) sparks.spawn(nd.pos.x + rr(-0.4, 0.4), nd.pos.y + rr(0.3, 1), nd.pos.z + rr(-0.4, 0.4), 0, rr(0.6, 1.4), 0, col(ITEMS[nd.type].color).multiplyScalar(3), 0.22, 1.4, -0.2);
    if (d < (P.mount ? 3.2 : 2.0) && !P.dead) {
      nd.taken = true; nd.m.visible = false; nd.respawn = 240;
      save.inv[nd.type]++;
      sparks.burst(nd.pos.clone().add(new V3(0, 0.6, 0)), 28, col(ITEMS[nd.type].color).multiplyScalar(3), 5, 0.4, 0.9, -1, 2);
      UI.toast(nd.type, '+1'); AUDIO.collect();
      contractEvent('gather', { item: nd.type });
    }
  }
}

// ---------- chests ----------
const CHESTS = [];
function spawnChests() {
  for (const c of SITES.chests) {
    const g = new THREE.Group();
    mesh(new THREE.BoxGeometry(1.2, 0.6, 0.8), M(0x5a3a22), 0, 0.3, 0, g);
    mesh(new THREE.BoxGeometry(1.24, 0.08, 0.84), M(0xe0b860, { metal: 0.9, rough: 0.35 }), 0, 0.5, 0, g);
    const lid = pivot(g, 0, 0.6, -0.4);
    mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 10, 1, false, 0, Math.PI), M(0x6a4428), 0, 0, 0.4, lid).rotation.z = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.16, 0.2, 0.06), M(0xe0b860, { metal: 0.9, rough: 0.35 }), 0, 0.05, 0.82, lid);
    const glow = mesh(new THREE.BoxGeometry(1.0, 0.05, 0.6), M(0xffd080, { glow: 4 }), 0, 0.58, 0, g); glow.visible = false;
    g.position.copy(c.pos); g.position.y = groundAt(c.pos.x, c.pos.z, c.pos.y + 1); g.rotation.y = c.rot || 0;
    scene.add(g);
    addCollider({ x: g.position.x, z: g.position.z, r: 0.6, top: g.position.y + 0.9 });
    const ch = { ...c, g, lid, glow, open: save.chests.includes(c.id), t: 0 };
    if (ch.open) ch.lid.rotation.x = -1.9;
    CHESTS.push(ch);
    INTERACT.push({ pos: g.position, r: 2.4, icon: 'chest', ok: () => !ch.open, act: () => openChest(ch) });
  }
}
function openChest(ch) {
  ch.open = true; save.chests.push(ch.id); ch.glow.visible = true;
  const gold = ch.island ? 120 : 60;
  save.gold += gold; UI.toast('coin', '+' + gold);
  if (ch.island) { save.renown += 1; UI.toast('renown', '+1'); }
  if (ch.island || Math.random() < 0.5) { save.draught++; setTimeout(() => UI.toast('draught', '+1'), 300); }
  AUDIO.chest();
  sparks.burst(ch.g.position.clone().add(new V3(0, 0.8, 0)), 60, new THREE.Color(4, 3, 1.2), 6, 0.5, 1.4, -2, 4);
  DYN.push((dt) => { ch.t += dt; ch.lid.rotation.x = -1.9 * sstep(0, 0.6, ch.t); if (ch.t > 3) ch.glow.visible = false; });
  writeSave();
}

// ---------- waystones ----------
function setupWaystones() {
  for (const w of SITES.waystones) {
    if (save.ws.includes(w.id)) w.setActive(true);
    INTERACT.push({ pos: w.pos, r: 6, icon: () => w.active ? 'travel' : 'waystone', hold: () => !w.active, ok: () => !player.mount, act: () => { if (w.active) UI.openMap(true); else activateWaystone(w); } });
  }
}
function activateWaystone(w) {
  w.setActive(true); save.ws.push(w.id);
  revealFog(w.pos.x, w.pos.z, 260);
  AUDIO.waystone(); cam.shake = 0.3;
  sparks.burst(w.pos.clone().add(new V3(0, 9, 0)), 120, new THREE.Color(5, 3.4, 1.4), 14, 0.7, 2, 2);
  UI.seal('waystone'); contractEvent('discover', { ws: w.id }); writeSave();
}
function travelTo(target) {
  UI.closeModals(); UI.flash(1, 0.35); AUDIO.travel();
  if (player.mount) dismount(true);
  setTimeout(() => {
    const p = target.clone().add(new V3(rr(-1, 1) + 4, 0, rr(-1, 1) + 4));
    player.pos.set(p.x, groundAt(p.x, p.z, p.y + 3), p.z); player.vel.set(0, 0, 0); player.gliding = false;
    cam.target.copy(player.pos); UI.flash(0);
  }, 700);
}

// ---------- contracts ----------
function genOffer() {
  const ri = rankIdx(); const R = Math.random;
  const opts = ['gather', 'gather', 'hunt', 'hunt', 'discover', 'deliver'];
  for (let tries = 0; tries < 30; tries++) {
    const type = opts[Math.floor(R() * opts.length)]; const id = save.nextId++;
    if (type === 'gather') {
      const keys = Object.keys(ITEMS).filter(k => !ITEMS[k].herb && !ITEMS[k].crafted && !ITEMS[k].limbo); const item = keys[Math.floor(R() * keys.length)]; const count = 3 + Math.floor(R() * (3 + ri));
      if (save.offers.some(o => o.type === 'gather' && o.item === item)) continue;
      return { id, type, item, count, progress: 0, gold: 30 + count * 14, renown: 1 };
    }
    if (type === 'hunt') {
      const camp = SITES.camps[Math.floor(R() * SITES.camps.length)]; const kind = camp.kinds[Math.floor(R() * camp.kinds.length)];
      if (save.offers.some(o => o.type === 'hunt' && o.camp === camp.id) || save.contracts.some(o => o.type === 'hunt' && o.camp === camp.id)) continue;
      const elite = kind === 'sentinel';
      const count = elite ? 1 : Math.min(camp.kinds.filter(k => k === kind).length + Math.floor(R() * 2), 4);
      return { id, type, kind, camp: camp.id, count, progress: 0, gold: elite ? 180 : 40 + count * 18 + (kind === 'thorn' ? 20 : 0), renown: elite ? 3 : 2, minRank: elite ? 2 : 0 };
    }
    if (type === 'discover') {
      const cands = SITES.waystones.filter(w => !w.active && !save.offers.some(o => o.ws === w.id) && !save.contracts.some(o => o.ws === w.id));
      if (!cands.length) continue;
      return { id, type, ws: cands[Math.floor(R() * cands.length)].id, count: 1, progress: 0, gold: 55, renown: 1 };
    }
    if (type === 'deliver') {
      const rc = SITES.races[Math.floor(R() * SITES.races.length)];
      if (save.offers.some(o => o.type === 'deliver' && o.race === rc.id) || save.contracts.some(o => o.type === 'deliver' && o.race === rc.id)) continue;
      return { id, type, race: rc.id, count: 1, progress: 0, gold: 75, renown: 1 };
    }
  }
  return { id: save.nextId++, type: 'gather', item: 'starbloom', count: 3, progress: 0, gold: 72, renown: 1 };
}
function ensureOffers() { while (save.offers.length < 3) save.offers.push(genOffer()); }
const MAX_CONTRACTS = 4;
function acceptOffer(i, giver) {
  const list = giver ? save.hoffers[giver] : save.offers;
  const o = list && list[i]; if (!o) return false;
  if (save.contracts.length >= MAX_CONTRACTS) { UI.shakeCards(); AUDIO.fizzle(); return false; }
  if (o.minRank && rankIdx() < o.minRank) { AUDIO.fizzle(); return false; }
  save.contracts.push(o); list.splice(i, 1); list.push(giver ? genHerbOffer(giver) : genOffer());
  if (o.type === 'gather') o.progress = Math.min(o.count, save.inv[o.item]);
  AUDIO.accept(); writeSave(); return true;
}
function contractEvent(kind, data) {
  let changed = false;
  for (const c of save.contracts) {
    if (c.done) continue;
    if (kind === 'kill' && c.type === 'hunt' && c.kind === data.kind && c.camp === data.camp) { c.progress++; changed = true; }
    if (kind === 'gather' && c.type === 'gather' && c.item === data.item) { c.progress = Math.min(c.count, save.inv[c.item]); changed = true; }
    if (kind === 'discover' && c.type === 'discover' && c.ws === data.ws) { c.progress = 1; changed = true; }
    if (kind === 'deliver' && c.type === 'deliver' && c.race === data.race) { c.progress = 1; changed = true; }
    if (c.progress >= c.count && !c.done) { c.done = true; UI.seal(contractIcon(c)); AUDIO.complete(); }
  }
  if (changed) writeSave();
}
function claimContracts(giver = 'guild') {
  let n = 0;
  for (let i = save.contracts.length - 1; i >= 0; i--) {
    const c = save.contracts[i];
    if ((c.giver || 'guild') !== giver) continue;
    if (c.type === 'gather') { c.progress = Math.min(c.count, save.inv[c.item]); if (c.progress < c.count) c.done = false; }
    if (c.progress >= c.count) {
      if (c.type === 'gather') save.inv[c.item] -= c.count;
      const before = rankIdx();
      save.gold += c.gold; save.renown += c.renown; n++;
      save.contracts.splice(i, 1);
      setTimeout(() => { UI.toast('coin', '+' + c.gold); UI.toast('renown', '+' + c.renown); }, n * 300);
      if (rankIdx() > before) setTimeout(() => { UI.seal('rank'); AUDIO.rankUp(); }, 900);
    }
  }
  if (n) { if (giver === 'guild') { guild.bellSwing = 0.5; AUDIO.bell(); } else AUDIO.complete(); writeSave(); }
  return n;
}
const RACE_ICON = { cervari: 'cervari', mossborn: 'mossborn', tidefolk: 'tidefolk' };
function contractIcon(c) { return c.type === 'gather' || c.type === 'craft' ? c.item : c.type === 'hunt' ? ENEMY_ICON[c.kind] : c.type === 'discover' ? 'waystone' : RACE_ICON[SITES.races[c.race].race]; }
function contractTarget(c) {
  if (c.done || (c.type === 'gather' && c.progress >= c.count)) return c.giver ? HERBALISTS[c.giver].pos : guild.board;
  if (c.type === 'gather' && (ITEMS[c.item].herb || ITEMS[c.item].crafted)) return herbTarget(c.item);
  if (c.type === 'gather') { let best = null, bd = 1e9; for (const n of NODES) if (n.type === c.item && !n.taken) { const d = n.pos.distanceToSquared(player.pos); if (d < bd) { bd = d; best = n.pos; } } return best; }
  if (c.type === 'hunt') return SITES.camps[c.camp].pos;
  if (c.type === 'discover') return SITES.waystones[c.ws].pos;
  if (c.type === 'deliver') return SITES.races[c.race].pos;
}

// ---------- shop ----------
function sellItem(k) { if (save.inv[k] <= 0) { AUDIO.fizzle(); return false; } const reserved = save.contracts.filter(c => c.type === 'gather' && c.item === k).reduce((s, c) => s + c.count, 0); if (save.inv[k] <= reserved) { AUDIO.fizzle(); return false; } save.inv[k]--; save.gold += ITEMS[k].value; AUDIO.coin(); writeSave(); return true; }
function buyDraught() { if (save.gold < DRAUGHT_COST) { AUDIO.fizzle(); return false; } save.gold -= DRAUGHT_COST; save.draught++; AUDIO.coin(); writeSave(); return true; }

// ---------- interactions ----------
function setupGuildInteractions() {
  INTERACT.push({ pos: guild.board, r: 3.2, icon: 'board', ok: () => !player.mount, act: () => { claimContracts(); ensureOffers(); UI.openBoard(); } });
  INTERACT.push({ pos: guild.forge, r: 3.2, icon: 'anvil', ok: () => !player.mount, act: () => UI.openForge() });
  INTERACT.push({ pos: guild.bellSpot, r: 2.6, icon: 'bell', ok: () => !player.mount, act: () => { if (!claimContracts()) { guild.bellSwing = 0.35; AUDIO.bell(); } } });
  INTERACT.push({ pos: guild.merchant, r: 3.0, icon: 'merchant', ok: () => !player.mount, act: () => UI.openShop() });
}
function setupMountInteractions() {
  for (const mt of MOUNTS) INTERACT.push({ pos: mt.pos, r: mt.type === 'wyrm' ? 7 : mt.type === 'ray' ? 4.5 : 3.4, icon: mt.type, ok: () => !player.mount && !mt.ridden, act: () => mountUp(mt) });
}
function setupFolkInteractions() {
  for (const f of FOLK) {
    INTERACT.push({
      pos: f.pos, r: 2.6, icon: () => f.elder && !save.gifts.includes(f.elder.id) ? 'gift' : 'hand', ok: () => !player.mount,
      act: () => {
        f.gesture = 2.2; if (f.R.face) f.R.face.talk = 2;
        const deliver = f.elder ? save.contracts.find(c => c.type === 'deliver' && c.race === f.elder.race && !c.done) : null;
        if (deliver) { f.gestureKind = 2; contractEvent('deliver', { race: f.elder.race }); UI.emote(f.pos.clone().add(new V3(0, 3, 0)), 'parcel'); AUDIO.accept(); return; }
        if (f.elder && !save.gifts.includes(f.elder.id)) {
          const ws = SITES.waystones.filter(w => !w.active && !save.hints.includes(w.id)).sort((a, b) => a.pos.distanceTo(f.pos) - b.pos.distanceTo(f.pos))[0];
          f.gestureKind = 1;
          if (ws) { save.hints.push(ws.id); f.yaw = Math.atan2(ws.pos.x - f.pos.x, ws.pos.z - f.pos.z); UI.emote(f.pos.clone().add(new V3(0, 3, 0)), 'waystone'); }
          save.gifts.push(f.elder.id); save.gold += 25; save.draught++; UI.toast('coin', '+25'); UI.toast('draught', '+1'); AUDIO.gift(); writeSave();
        } else { f.gestureKind = Math.random() < 0.5 ? 0 : 2; UI.emote(f.pos.clone().add(new V3(0, f.race === 'cervari' ? 3.3 : 2.6, 0)), pick(['heartE', 'star', 'note'])); AUDIO.greet(f.race); }
      },
    });
  }
}
function populateFolk() {
  const cf = guild.campfire;
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 1.0; const p = new V3(cf.x + Math.cos(a) * 3.6, 0, cf.z + Math.sin(a) * 3.6); p.y = getHeight(p.x, p.z) + 0.05; spawnFolk('human', p, null, { sit: true, yaw: Math.atan2(cf.x - p.x, cf.z - p.z), wander: 0 }); }
  for (let i = 0; i < 6; i++) { const p = new V3(VILLAGE.x + rr(-20, 20), 0, VILLAGE.y + rr(-15, 20)); p.y = getHeight(p.x, p.z); spawnFolk('human', p, null, { wander: 14 }); }
  const gm = guild.board.clone().add(new V3(-1.5, 0, 0.5)); gm.y = getHeight(gm.x, gm.z);
  spawnFolk('human', gm, randomLook(mulberry32(5), { gender: 'f', hair: 0xeef0f8, hairStyle: 'long', eye: 0x9a5aff, coat: 0x4a1a2a, coat2: 0x3a1420, trim: 0xe8c068, hat: 'brim', hatC: 0x1a1220, long: true }), { wander: 0, yaw: 0 });
  const sm = guild.forge.clone(); sm.y = getHeight(sm.x, sm.z);
  spawnFolk('human', sm, randomLook(mulberry32(9), { gender: 'm', hair: 0xd84a3a, hairStyle: 'spiky', coat: 0x3a2a1a, coat2: 0x2a1e12, trim: 0xd8a040 }), { wander: 1.5 });
  const mc = guild.merchant.clone(); mc.y = getHeight(mc.x, mc.z);
  spawnFolk('human', mc, randomLook(mulberry32(17), { gender: 'f', hair: 0xffb050, hairStyle: 'twin', coat: 0x2a6a3a, trim: 0xffe08a, hat: 'beret', hatC: 0x2a6a3a }), { wander: 0, yaw: Math.atan2(VILLAGE.x - mc.x, VILLAGE.y - mc.z) });
  for (const rc of SITES.races) for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + 0.3; const p = new V3(rc.pos.x + Math.cos(a) * 4.2, 0, rc.pos.z + Math.sin(a) * 4.2); p.y = getHeight(p.x, p.z);
    const f = spawnFolk(rc.race, p, null, { wander: i === 0 ? 0 : 7, yaw: Math.atan2(rc.pos.x - p.x, rc.pos.z - p.z) });
    if (i === 0) f.elder = { id: rc.id, race: rc.id };
  }
}
function populateWild() {
  const R = mulberry32(99);
  for (const [x, z] of [[-120, 140], [150, -200], [620, 60], [-260, -120], [400, 360], [-60, 300], [720, -150], [-700, -650], [-560, -820]]) { const p = findLand(x, z, 2, 120, 0.85); spawnDeerHerd(p, 3 + Math.floor(R() * 3)); }
  spawnJellies(new V3(-820, 0, 60), 12, 90); spawnJellies(new V3(-880, 0, 280), 8, 70); spawnJellies(new V3(TREE_POS.x, 30, TREE_POS.y), 7, 50); spawnJellies(new V3(-860, 0, 900), 10, 120);
  spawnWhales(); spawnBirds();
}

// ---------- fog of war ----------
const FOG_N = 192; const FOG = new Uint8Array(FOG_N * FOG_N);
function revealFog(x, z, r) {
  const cx = (x + HALF) / WORLD * FOG_N, cz = (z + HALF) / WORLD * FOG_N, rr2 = r / WORLD * FOG_N;
  for (let j = Math.max(0, Math.floor(cz - rr2)); j <= Math.min(FOG_N - 1, Math.ceil(cz + rr2)); j++)
    for (let i = Math.max(0, Math.floor(cx - rr2)); i <= Math.min(FOG_N - 1, Math.ceil(cx + rr2)); i++) {
      const d = Math.hypot(i - cx, j - cz) / rr2; if (d < 1) FOG[j * FOG_N + i] = Math.max(FOG[j * FOG_N + i], Math.round(255 * clamp((1 - d) * 2.5)));
    }
}
function fogToString() { let s = ''; for (let i = 0; i < FOG.length; i += 2) s += String.fromCharCode((FOG[i] >> 4) << 4 | (FOG[i + 1] >> 4)); return btoa(s); }
function fogFromString(str) { try { const s = atob(str); for (let i = 0; i < s.length && i * 2 + 1 < FOG.length; i++) { const v = s.charCodeAt(i); FOG[i * 2] = (v >> 4) * 17; FOG[i * 2 + 1] = (v & 15) * 17; } } catch (e) { } }
function fogAt(x, z) { const i = Math.floor((x + HALF) / WORLD * FOG_N), j = Math.floor((z + HALF) / WORLD * FOG_N); if (i < 0 || j < 0 || i >= FOG_N || j >= FOG_N) return 0; return FOG[j * FOG_N + i]; }

// ---------- interaction scan ----------
let currentInteract = null, holdT = 0;
function updateInteract(dt) {
  let best = null, bd = 1e9;
  if (!player.dead && player.state !== 'dodge') for (const it of (DIM === 'bliss' ? BLISS.interact : DIM === 'limbo' ? LIMBO.interact : DIM === 'vault' ? VAULT.interact : INTERACT)) { if (!it.ok()) continue; const d = it.pos.distanceTo(player.pos); if (d < it.r && d < bd) { bd = d; best = it; } }
  currentInteract = best;
  let icon = best ? (typeof best.icon === 'function' ? best.icon() : best.icon) : null;
  if (!best && player.mount) icon = 'dismount';
  const hold = best && best.hold && best.hold();
  if (best && hold && input.keys.has('KeyE') && !UI.modalOpen()) {
    holdT += dt; player.state = 'channel'; player.t = 0;
    const spread = best.holdSpread ?? 3;
    if (Math.random() < 0.8) sparks.spawn(best.pos.x + rr(-spread, spread), best.pos.y + rr(0, 1), best.pos.z + rr(-spread, spread), 0, rr(2, 5), 0, best.holdColor || new THREE.Color(4, 3, 1.4), 0.3, 1.2, -1);
    if (holdT > (best.holdTime || 1.4)) { holdT = 0; player.state = 'normal'; best.act(); }
  } else { if (player.state === 'channel') player.state = 'normal'; holdT = 0; }
  UI.prompt(icon, hold ? holdT / (best.holdTime || 1.4) : -1);
}
function onInteract() {
  if (UI.modalOpen()) { UI.closeModals(); return; }
  const it = currentInteract;
  if (!it) { if (player.mount) dismount(); return; }
  if (it.hold && it.hold()) return;
  it.act();
}
