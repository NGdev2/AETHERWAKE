/* =========================================================================
   Trailer director (dev tool). Open the game with ?trailer to get a panel
   that records the soundtrack in real time and renders a scripted 1080p
   cinematic frame by frame to tools/capture_server.py.
   ========================================================================= */
window.TRAILER_TM = () => TM;
window.TRAILER_RENDER = (from, only) => renderTrailer(from, only);
const TRAILER = { on: new URLSearchParams(location.search).has('trailer'), W: 1920, H: 1080, FPS: 30 };
if (TRAILER.on) {
  const wait = setInterval(() => { if (gameState === 'title') { clearInterval(wait); trailerSetup(); } }, 200);
}
const tv = (x, y, z) => new V3(x, y, z);
const easeIO = (k) => k * k * (3 - 2 * k);
function above(p, m = 2) { const g = Math.max(getHeight(p.x, p.z), SEA); if (p.y < g + m) p.y = g + m; return p; }
function tPlace(x, z) { const P = player; P.pos.set(x, groundAt(x, z, getHeight(x, z) + 1.5), z); P.vel.set(0, 0, 0); cam.target.copy(P.pos); }
function tHero(visible) { player.R.root.visible = visible; }
function tReset() {
  const P = player, R = P.R;
  input.keys.clear(); input.shiftDown = 0;
  if (P.mount) dismount(true);
  P.state = 'normal'; P.swimming = false; P.gliding = false; P.vel.set(0, 0, 0); P.combatT = 0;
  resetPose(); R.body.rotation.set(0, 0, 0); R.body.position.y = R.center; holdStaff(R, false); tHero(true);
}
function headingYaw(dx, dz) { return Math.atan2(-dx, -dz); } // cam.yaw whose forward points along (dx, dz)

const SHOTS = [
  { name: 'dawn', d: 6.5, day: 0.285, enter() { tHero(false); tPlace(30, 150); },
    cam(k) { const e = easeIO(k); const p = above(tv(lerp(70, 26, e), lerp(34, 64, e), lerp(250, 165, e)), 14); tPlace(p.x, p.z); return { pos: p, look: tv(0, lerp(48, 84, e), -95), fov: 50 }; },
    text: [{ t: 'AETHERWAKE', sub: 'THE GUILD OF EXPLORERS', from: 0.2, to: 0.95, big: true }], fadeIn: 1.2 },
  { name: 'hearthmere', d: 5, day: 0.42, enter() { tHero(false); },
    cam(k) { const x = lerp(20, 9, k), z = lerp(124, 100, k); tPlace(x, z); return { pos: tv(x, getHeight(x, z) + 1.8, z), look: tv(0, 15, 30), fov: 52 }; },
    text: [{ t: 'A world told without words', from: 0.12, to: 0.92 }] },
  { name: 'explorer', d: 5, day: 0.67, enter() { const b = guild.board; tPlace(b.x - 3, b.z + 3.5); player.yaw = 0.4; },
    cam(k) { const P = player; const head = P.pos.clone().add(tv(0, 1.6, 0)); const a = P.yaw + lerp(-0.7, 0.25, easeIO(k)); return { pos: head.clone().add(tv(Math.sin(a) * 2.3, -0.08 + k * 0.12, Math.cos(a) * 2.3)), look: head.clone().add(tv(0, -0.12, 0)), fov: 32 }; } },
  { name: 'emberwood', d: 6, day: 0.68, enter() { tPlace(338, 21); cam.yaw = headingYaw(190, 20); input.keys.add('KeyW'); input.shiftDown = 1; },
    cam(k) { const P = player; const dir = tv(0.995, 0, 0.105), side = tv(-0.105, 0, 0.995); return { pos: P.pos.clone().addScaledVector(dir, 6.5 - k * 2).addScaledVector(side, 3.4).add(tv(0, 1.25, 0)), look: P.pos.clone().add(tv(0, 1.0, 0)), fov: 46 }; } },
  { name: 'stag', d: 6, day: 0.72, enter() { const m = MOUNTS.find(m => m.type === 'stag'); m.pos.set(-96, getHeight(-96, 90), 90); m.yaw = Math.PI * 1.5; tPlace(-95, 91); mountUp(m); cam.yaw = headingYaw(-1, 0); input.keys.add('KeyW'); input.shiftDown = 1; },
    cam(k) { const m = player.mount; return { pos: above(m.pos.clone().add(tv(lerp(-5, 1, k), 1.5, 7.5)), 1.2), look: m.pos.clone().add(tv(-3.5, 1.3, 0)), fov: 44 }; },
    text: [{ t: 'Tame the wild', from: 0.15, to: 0.88 }] },
  { name: 'skyray', d: 7, day: 0.7, enter() { const isl = SITES.islands[0]; const m = MOUNTS.find(m => m.type === 'ray'); const s = tv(isl.x + 180, isl.y - 3, isl.z + 34); m.pos.copy(s); m.yaw = -Math.PI / 2; player.pos.copy(s); mountUp(m); m.vel.set(-24, 0, -3); input.keys.add('KeyW'); },
    cam(k) { const m = player.mount; return { pos: m.pos.clone().add(tv(lerp(13, 8, k), lerp(3.2, 1.8, k), lerp(8, 5, k))), look: m.pos.clone().add(tv(-30, 2.6, -3)), fov: 52 }; } },
  { name: 'seawyrm', d: 5.5, day: 0.6, enter() { const w = MOUNTS.find(m => m.type === 'wyrm' && m.home.z > 950) || MOUNTS.find(m => m.type === 'wyrm'); player.pos.set(w.pos.x, SEA, w.pos.z); mountUp(w); w.yaw = -Math.PI / 2; cam.yaw = headingYaw(1, 0); input.keys.add('KeyW'); input.shiftDown = 1; TRAILER.leapAt = 0.42; TRAILER.leapt = false; },
    cam(k) { const m = player.mount; if (!TRAILER.leapt && k > TRAILER.leapAt) { TRAILER.leapt = true; mountJump(); } return { pos: m.pos.clone().add(tv(lerp(-9, -4, k), 1.8, 6.5)), look: m.pos.clone().add(tv(4, 0.6, 0)), fov: 46 }; } },
  { name: 'combat', d: 7, day: 0.55, enter() {
      const c = SITES.camps[0];
      for (const e of c.enemies) { e.dead = false; e.hp = e.R.maxHp * 0.42; e.state = 'idle'; e.pos.copy(e.home); e.R.g.visible = true; e.R.g.scale.setScalar(1); }
      tPlace(c.pos.x + 12, c.pos.z); player.yaw = -Math.PI / 2; TRAILER.acts = [[0.8, 'cast'], [1.6, 'atk'], [1.95, 'atk'], [2.3, 'atk'], [3.0, 'dodge'], [3.6, 'cast'], [4.2, 'atk'], [4.55, 'atk'], [4.9, 'atk'], [5.7, 'cast'], [6.2, 'atk'], [6.55, 'atk']];
    },
    input(k, s) {
      const P = player; const foes = ENEMIES.filter(e => !e.dead && e.camp === SITES.camps[0]);
      const e = foes.sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0];
      if (e) { cam.yaw = headingYaw(e.pos.x - P.pos.x, e.pos.z - P.pos.z); if (P.state === 'normal' && e.pos.distanceTo(P.pos) > 3.2) input.keys.add('KeyW'); else input.keys.delete('KeyW'); }
      while (TRAILER.acts.length && TRAILER.acts[0][0] <= s) { const a = TRAILER.acts.shift()[1]; input.keys.delete('KeyW'); if (a === 'atk') onAttack(); else if (a === 'cast') onCast(); else onDodge(); }
    },
    cam(k) { const P = player; const c = SITES.camps[0].pos; const mid = P.pos.clone().lerp(tv(c.x, P.pos.y, c.z), 0.35).add(tv(0, 1.3, 0)); const a = 0.6 + k * 0.9; return { pos: above(mid.clone().add(tv(Math.sin(a) * 8.5, 2.2, Math.cos(a) * 8.5)), 1.5), look: mid, fov: 48 }; },
    text: [{ t: 'Face the Hollow', from: 0.08, to: 0.55 }] },
  { name: 'cinderreach', d: 5, day: 0.77, enter() { tHero(false); },
    cam(k) { const x = lerp(590, 650, k), z = lerp(-500, -575, k); tPlace(x, z); return { pos: above(tv(x, getHeight(x, z) + 16, z), 8), look: tv(880, lerp(170, 210, k), -830), fov: 50 }; } },
  { name: 'night', d: 5.5, day: 0.97, enter() { tHero(false); },
    cam(k) { const x = lerp(-790, -805, k), z = lerp(100, 82, k); tPlace(x, z); const g = Math.max(getHeight(x, z), 0); return { pos: tv(x, g + 2.6, z), look: tv(-840, g + 9 + k * 4, 30), fov: 58 }; },
    text: [{ t: 'Nine lands to explore', from: 0.12, to: 0.9 }] },
  { name: 'finale', d: 7, day: 0.915, enter() { tHero(false); tPlace(0, 120); },
    cam(k) { const e = easeIO(k); const p = above(tv(lerp(40, 10, e), lerp(42, 60, e), lerp(280, 190, e)), 14); tPlace(p.x, p.z); return { pos: p, look: tv(0, lerp(70, 88, e), -95), fov: 48 }; },
    text: [{ t: 'AETHERWAKE', sub: 'PLAY FREE IN YOUR BROWSER', foot: 'github.com/NGdev2/AETHERWAKE', from: 0.25, to: 1.2, big: true }], fadeOut: 1.0 },
];
const TRAILER_LEN = SHOTS.reduce((s, x) => s + x.d, 0);
function shotAtTime(T) { let acc = 0; for (const s of SHOTS) { if (T < acc + s.d) return [s, acc]; acc += s.d; } return [SHOTS[SHOTS.length - 1], acc - SHOTS[SHOTS.length - 1].d]; }

// ---------- overlay typography drawn into the frame ----------
function drawTrailerText(g, shot, k) {
  const W = TRAILER.W, H = TRAILER.H;
  for (const tx of shot.text || []) {
    const a = clamp((k - tx.from) / 0.1) * clamp((tx.to - k) / 0.1);
    if (a <= 0) continue;
    g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (tx.big) {
      g.font = '400 150px Cinzel'; g.letterSpacing = '42px';
      g.shadowColor = 'rgba(246,223,164,.55)'; g.shadowBlur = 50;
      const grd = g.createLinearGradient(0, H * 0.4, 0, H * 0.52); grd.addColorStop(0, '#fff3cf'); grd.addColorStop(1, '#d8b46a');
      g.fillStyle = grd; g.fillText(tx.t, W / 2 + 21, H * 0.45);
      g.shadowBlur = 0; g.strokeStyle = 'rgba(216,180,106,.85)'; g.lineWidth = 2;
      const y = H * 0.545; g.beginPath(); g.moveTo(W / 2 - 330, y); g.lineTo(W / 2 - 30, y); g.moveTo(W / 2 + 30, y); g.lineTo(W / 2 + 330, y); g.stroke();
      g.save(); g.translate(W / 2, y); g.rotate(Math.PI / 4); g.fillStyle = '#f6dfa4'; g.fillRect(-7, -7, 14, 14); g.restore();
      g.font = '600 28px Cinzel'; g.letterSpacing = '16px'; g.fillStyle = '#f2e6c8'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 12;
      g.fillText(tx.sub, W / 2 + 8, H * 0.6);
      if (tx.foot) { g.font = '500 30px "Cormorant Garamond"'; g.letterSpacing = '4px'; g.fillStyle = '#d8b46a'; g.fillText(tx.foot, W / 2, H * 0.68); }
    } else {
      g.font = '400 54px Cinzel'; g.letterSpacing = '14px'; g.fillStyle = '#fff4dc'; g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 24;
      g.fillText(tx.t.toUpperCase(), W / 2 + 7, H * 0.8);
      g.shadowBlur = 0; g.strokeStyle = 'rgba(216,180,106,.8)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(W / 2 - 220, H * 0.85); g.lineTo(W / 2 + 220, H * 0.85); g.stroke();
    }
    g.restore();
  }
}

// ---------- recording ----------
function trailerSetup() {
  VIEW = { w: TRAILER.W, h: TRAILER.H };
  setQuality(2);
  startGame();
  $('hud').style.display = 'none';
  player.maxHp = player.hp = 1e9;
  DAY.speed = 0;
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:12px;top:12px;z-index:200;display:flex;flex-direction:column;gap:8px;font:16px Cinzel,serif;color:#f6dfa4;background:#0a0e1ce6;padding:14px;border:1px solid #d8b46a';
  panel.innerHTML = `<div>Trailer ${TRAILER_LEN.toFixed(1)}s</div><button id="trA" type="button">1 · Record audio</button><button id="trV" type="button">2 · Render video</button><div id="trS">ready</div>`;
  document.body.appendChild(panel);
  $('trA').onclick = () => recordTrailerAudio();
  $('trV').onclick = () => renderTrailer();
}
const trStatus = (s) => { const el = $('trS'); if (el) el.textContent = s; };
const TM = { sim: 0, render: 0, draw: 0, enc: 0, post: 0, n: 0 };
async function renderTrailer(fromShot, onlyOne) {
  RUN.external = true;
  await document.fonts.load('400 150px Cinzel'); await document.fonts.load('500 30px "Cormorant Garamond"');
  const comp = document.createElement('canvas'); comp.width = TRAILER.W; comp.height = TRAILER.H; const g = comp.getContext('2d');
  const dt = 1 / TRAILER.FPS; let frameNo = 0;
  const post = async (url, body) => { for (let a = 0; ; a++) { try { const r = await fetch(url, { method: 'POST', body }); if (r.ok) return r; } catch (e) { if (a > 20) throw e; } await new Promise(r => setTimeout(r, 300)); } };
  const toBlob = (q) => comp.toDataURL('image/jpeg', q); // synchronous: not throttled in background tabs
  let skipping = !!fromShot;
  for (const shot of SHOTS) {
    if (skipping && shot.name !== fromShot) { frameNo += Math.round(shot.d * TRAILER.FPS); continue; }
    if (onlyOne && !skipping && shot.name !== fromShot) break;
    skipping = false;
    tReset(); DAY.t = shot.day; updateDay(0); refreshEnv(); shot.enter();
    const n = Math.round(shot.d * TRAILER.FPS), stillAt = Math.floor(n * 0.55);
    for (let i = -15; i < n; i++) {
      const k = Math.max(0, i) / n, s = Math.max(0, i) * dt;
      if (shot.input) shot.input(k, s);
      const c = shot.cam(k, s); cam.manual = { pos: c.pos, look: c.look, fov: c.fov };
      DAY.t = shot.day;
      let q0 = performance.now(); simStep(dt); TM.sim += performance.now() - q0;
      if (i < 0) continue;
      q0 = performance.now(); renderFrame(); TM.render += performance.now() - q0;
      q0 = performance.now(); g.drawImage(canvas, 0, 0, TRAILER.W, TRAILER.H); TM.draw += performance.now() - q0;
      if (i === stillAt) await post('/still?name=' + shot.name, await toBlob(0.92));
      drawTrailerText(g, shot, k);
      const fin = (shot.fadeIn || 0.18) * TRAILER.FPS, fout = (shot.fadeOut || 0.18) * TRAILER.FPS;
      const black = Math.max(1 - i / fin, 1 - (n - 1 - i) / fout, 0);
      if (black > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, black)})`; g.fillRect(0, 0, TRAILER.W, TRAILER.H); }
      q0 = performance.now(); const jb = await toBlob(0.9); TM.enc += performance.now() - q0;
      q0 = performance.now(); await post('/frame?i=' + frameNo, jb); TM.post += performance.now() - q0;
      frameNo++; TM.n = frameNo;
      if (frameNo % 15 === 0) trStatus(`${shot.name} · frame ${frameNo}/${Math.round(TRAILER_LEN * TRAILER.FPS)}`);
    }
  }
  tReset();
  await fetch('/log', { method: 'POST', body: 'frames done ' + frameNo });
  trStatus('video frames done: ' + frameNo);
  TRAILER.done = frameNo;
}
async function recordTrailerAudio() {
  AUDIO.start();
  const rec = new MediaRecorder(AUDIO.captureStream(), { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 });
  const chunks = []; rec.ondataavailable = (e) => chunks.push(e.data);
  // a cue sheet that follows the picture
  const cues = []; const at = (T, f) => cues.push([T, f]);
  let acc = 0;
  for (const s of SHOTS) {
    const S = acc;
    if (S > 0) at(S - 0.05, () => AUDIO.whoosh(0.7));
    if (s.name === 'dawn') { at(0.2, () => AUDIO.riser(1.4)); at(1.45, () => { AUDIO.boom(1); AUDIO.rankUp(); }); }
    if (s.name === 'emberwood') for (let t = 0.2; t < s.d; t += 0.3) at(S + t, () => AUDIO.step(true));
    if (s.name === 'stag') { at(S + 0.1, () => AUDIO.mount('stag')); for (let t = 0.3; t < s.d; t += 0.27) at(S + t, () => AUDIO.hoof()); }
    if (s.name === 'skyray') at(S + 0.2, () => AUDIO.mount('ray'));
    if (s.name === 'seawyrm') { at(S + 0.1, () => AUDIO.mount('wyrm')); at(S + s.d * 0.42, () => AUDIO.splash(1.2)); at(S + s.d * 0.42 + 1.1, () => AUDIO.splash(1.4)); }
    if (s.name === 'combat') for (const [t, a] of [[0.8, 'c'], [1.6, 0], [1.95, 1], [2.3, 2], [3.0, 'd'], [3.6, 'c'], [4.2, 0], [4.55, 1], [4.9, 2], [5.7, 'c'], [6.2, 0], [6.55, 1]]) {
      if (a === 'c') at(S + t, () => AUDIO.cast()); else if (a === 'd') at(S + t, () => AUDIO.whoosh(0.8)); else { at(S + t, () => AUDIO.swing(a)); at(S + t + 0.17, () => AUDIO.hit(a === 2)); }
    }
    if (s.name === 'combat') at(S + 5.0, () => AUDIO.kill(false));
    if (s.name === 'cinderreach') { at(S + 0.3, () => AUDIO.slam()); }
    if (s.name === 'night') at(S + 0.4, () => AUDIO.whale(0.9));
    if (s.name === 'finale') { at(S + 1.6, () => { AUDIO.boom(0.9); AUDIO.bell(); }); at(S + 2.1, () => AUDIO.rankUp()); }
    acc += s.d;
  }
  cues.sort((a, b) => a[0] - b[0]);
  rec.start(); const t0 = performance.now(); trStatus('recording audio…');
  await new Promise((res) => {
    let last = t0;
    const iv = setInterval(() => {
      const now = performance.now(), T = (now - t0) / 1000, dt = (now - last) / 1000; last = now;
      while (cues.length && cues[0][0] <= T) cues.shift()[1]();
      const [s] = shotAtTime(T);
      const night = s.day > 0.85 || s.day < 0.2 ? 1 : 0;
      const speed = { emberwood: 10, stag: 20, skyray: 24, seawyrm: 16 }[s.name] || 0;
      AUDIO.tick(dt, night, speed, s.name === 'skyray' ? 120 : 2, s.name === 'combat');
      if (T > TRAILER_LEN + 1.5) { clearInterval(iv); res(); }
    }, 25);
  });
  rec.stop(); await new Promise(r => rec.onstop = r);
  await fetch('/audio', { method: 'POST', body: new Blob(chunks, { type: 'audio/webm' }) });
  trStatus('audio saved'); TRAILER.audioDone = true;
}
