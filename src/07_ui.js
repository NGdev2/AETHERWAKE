/* =========================================================================
   Wordless UI: pictograms, compass, contracts, board, forge, map, toasts
   ========================================================================= */
const S = (body, extra = '') => `<svg class="svgi" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;
const ICONS = {
  starbloom: S(`<path d="M24 24 L24 44"/><path d="M24 30c-4-1-7-4-8-7"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="24" cy="12" rx="4.5" ry="8" transform="rotate(${a} 24 20)" fill="currentColor" fill-opacity=".18"/>`).join('')}<circle cx="24" cy="20" r="3" fill="currentColor"/>`),
  amber: S(`<path d="M24 6 C30 16 35 22 35 29 a11 11 0 0 1-22 0 C13 22 18 16 24 6Z" fill="currentColor" fill-opacity=".2"/><path d="M19 30a5 5 0 0 0 5 5"/><path d="M10 44h28"/>`),
  glowcap: S(`<path d="M8 22 C8 10 40 10 40 22 Z" fill="currentColor" fill-opacity=".2"/><path d="M20 22 L18 42 h12 l-2-20"/><circle cx="17" cy="16" r="1.6" fill="currentColor"/><circle cx="27" cy="14" r="2" fill="currentColor"/><circle cx="33" cy="18" r="1.3" fill="currentColor"/>`),
  frostshard: S(`<path d="M24 4 L31 18 L24 44 L17 18 Z" fill="currentColor" fill-opacity=".2"/><path d="M17 18 H31"/><path d="M12 22 L16 34 L10 42 L7 30Z"/><path d="M36 22 L41 30 L38 42 L32 34Z"/>`),
  pearl: S(`<path d="M6 30 C6 18 42 18 42 30 C38 40 10 40 6 30Z" fill="currentColor" fill-opacity=".15"/><path d="M12 24 L16 34 M24 21 V36 M36 24 L32 34"/><circle cx="24" cy="14" r="5" fill="currentColor" fill-opacity=".5"/>`),
  shade: S(`<path d="M24 4 C14 4 11 14 11 22 C11 30 8 38 6 44 L14 40 L19 44 L24 40 L29 44 L34 40 L42 44 C40 38 37 30 37 22 C37 14 34 4 24 4Z" fill="currentColor" fill-opacity=".2"/><path d="M18 21 l4 2 M30 21 l-4 2" stroke-width="3"/>`),
  thorn: S(`<path d="M8 30 C8 20 18 14 28 16 L40 22 C42 26 40 30 36 30 L30 34 L30 42 M14 34 V42 M22 34 V42"/><path d="M14 18 L12 8 L18 16 M22 15 L22 5 L26 15 M30 16 L34 7 L33 18" fill="currentColor" fill-opacity=".25"/><circle cx="36" cy="24" r="1.8" fill="currentColor"/>`),
  moth: S(`<path d="M24 14 V36"/><path d="M24 18 C16 6 4 8 6 18 C8 26 18 26 24 22 Z M24 18 C32 6 44 8 42 18 C40 26 30 26 24 22Z" fill="currentColor" fill-opacity=".2"/><path d="M24 26 C18 28 12 34 16 40 C20 42 24 34 24 30 M24 26 C30 28 36 34 32 40 C28 42 24 34 24 30"/><path d="M22 13 L18 6 M26 13 L30 6"/>`),
  sentinel: S(`<path d="M16 10 H32 L36 22 L32 30 H16 L12 22 Z" fill="currentColor" fill-opacity=".2"/><path d="M12 22 L4 30 L6 40 M36 22 L44 30 L42 40 M18 30 L16 44 M30 30 L32 44"/><path d="M19 18 H29" stroke-width="3"/><path d="M20 10 L22 2 L25 10 M28 10 L31 4 L32 10"/>`),
  waystone: S(`<path d="M20 44 L21 14 L24 8 L27 14 L28 44Z" fill="currentColor" fill-opacity=".2"/><path d="M12 44 H36"/><path d="M24 18 V34" stroke-width="3"/><path d="M8 8 L14 12 M40 8 L34 12 M24 2 V4"/>`),
  travel: S(`<path d="M20 44 L21 14 L24 8 L27 14 L28 44Z"/><path d="M12 44 H36"/><path d="M34 22 a10 10 0 1 1-4-8"/><path d="M30 8 l0 6 6 0"/>`),
  parcel: S(`<path d="M8 16 L24 8 L40 16 V34 L24 42 L8 34 Z" fill="currentColor" fill-opacity=".15"/><path d="M8 16 L24 24 L40 16 M24 24 V42 M16 12 L32 20"/>`),
  coin: S(`<circle cx="24" cy="24" r="17" fill="currentColor" fill-opacity=".2"/><circle cx="24" cy="24" r="12"/><path d="M24 15 L26.5 21.5 L33 24 L26.5 26.5 L24 33 L21.5 26.5 L15 24 L21.5 21.5Z" fill="currentColor"/>`),
  renown: S(`<path d="M24 4 L29 19 L44 24 L29 29 L24 44 L19 29 L4 24 L19 19Z" fill="currentColor" fill-opacity=".35"/>`),
  heart: S(`<path d="M24 41 C10 31 5 23 5 16 a9 9 0 0 1 19-4 a9 9 0 0 1 19 4 c0 7-5 15-19 25Z" fill="currentColor" fill-opacity=".25"/>`),
  blade: S(`<path d="M24 3 L28 10 L26 32 H22 L20 10Z" fill="currentColor" fill-opacity=".25"/><path d="M14 32 H34 M24 32 V42 M21 44 H27"/>`),
  wing: S(`<path d="M4 30 C10 16 24 10 44 8 C40 14 36 16 30 18 C36 18 38 20 40 22 C34 24 30 26 24 26 C28 28 30 30 30 32 C20 34 10 34 4 30Z" fill="currentColor" fill-opacity=".2"/>`),
  aether: S(`<path d="M24 4 L34 20 L24 44 L14 20Z" fill="currentColor" fill-opacity=".25"/><path d="M14 20 H34 M24 4 V44"/><circle cx="24" cy="24" r="21" stroke-dasharray="3 5"/>`),
  hand: S(`<path d="M16 26 V12 a3 3 0 0 1 6 0 V24 M22 22 V8 a3 3 0 0 1 6 0 V22 M28 22 V10 a3 3 0 0 1 6 0 V26 M34 18 a3 3 0 0 1 6 0 V30 C40 38 34 44 26 44 C20 44 16 40 12 34 L8 26 a3 3 0 0 1 5-3 L16 28"/>`),
  bell: S(`<path d="M12 36 C14 30 14 22 16 16 C18 10 30 10 32 16 C34 22 34 30 36 36Z" fill="currentColor" fill-opacity=".2"/><path d="M8 36 H40 M24 6 V10"/><circle cx="24" cy="40" r="3"/><path d="M4 18 l4 2 M44 18 l-4 2"/>`),
  anvil: S(`<path d="M6 14 H34 C38 14 42 16 44 20 H32 V26 C32 30 28 32 26 32 V38 H34 V42 H12 V38 H20 V32 C14 32 12 26 12 22 C8 22 6 18 6 14Z" fill="currentColor" fill-opacity=".2"/><path d="M26 4 L30 10 M34 4 L32 10 M18 4 L22 10"/>`),
  chest: S(`<path d="M6 22 H42 V40 H6Z" fill="currentColor" fill-opacity=".15"/><path d="M6 22 C6 12 42 12 42 22"/><path d="M6 28 H42 M21 26 h6 v6 h-6z"/>`),
  board: S(`<path d="M8 8 H40 V34 H8Z"/><path d="M12 44 L14 34 M36 44 L34 34"/><path d="M13 13 h8 v9 h-8z M25 12 h9 v11 h-9z M15 25 h10 v6 h-10z" fill="currentColor" fill-opacity=".3"/>`),
  gift: S(`<path d="M8 20 H40 V28 H8Z M11 28 V42 H37 V28 M24 20 V42"/><path d="M24 20 C20 10 12 12 14 18 C16 20 24 20 24 20 C28 10 36 12 34 18 C32 20 24 20 24 20"/>`),
  eye: S(`<path d="M4 24 C12 12 36 12 44 24 C36 36 12 36 4 24Z"/><circle cx="24" cy="24" r="6" fill="currentColor" fill-opacity=".4"/>`),
  map: S(`<path d="M6 10 L18 6 L30 10 L42 6 V38 L30 42 L18 38 L6 42Z"/><path d="M18 6 V38 M30 10 V42"/><path d="M22 22 l4 4 m0-4 l-4 4" stroke-width="2.6"/>`),
  walk: S(`<circle cx="26" cy="8" r="4"/><path d="M24 14 L20 28 L26 34 L24 44 M20 28 L14 42 M22 18 L14 24 M24 18 L32 24"/>`),
  dash: S(`<circle cx="30" cy="10" r="4"/><path d="M28 16 L20 30 L28 36 L26 44 M20 30 L12 40"/><path d="M4 18 H14 M2 26 H12 M6 34 H14" stroke-dasharray="3 3"/>`),
  heartE: S(`<path d="M24 41 C10 31 5 23 5 16 a9 9 0 0 1 19-4 a9 9 0 0 1 19 4 c0 7-5 15-19 25Z" fill="currentColor"/>`),
  star: S(`<path d="M24 4 L29 19 L44 24 L29 29 L24 44 L19 29 L4 24 L19 19Z" fill="currentColor"/>`),
  note: S(`<path d="M18 36 V10 L38 6 V30"/><circle cx="14" cy="36" r="5" fill="currentColor"/><circle cx="34" cy="30" r="5" fill="currentColor"/>`),
  gather: S(`<path d="M24 44 C24 30 26 20 40 6 C40 24 32 32 24 34 M24 44 C24 34 20 28 8 24 C8 34 16 38 24 38"/>`),
  hunt: S(`<path d="M8 8 L36 36 M40 8 L12 36 M30 38 L38 30 M10 30 L18 38 M6 42 L10 38 M42 42 L38 38"/>`),
  discover: S(`<circle cx="24" cy="24" r="18"/><path d="M24 10 L28 24 L24 38 L20 24Z" fill="currentColor" fill-opacity=".4"/><path d="M24 2 V6 M24 42 V46 M2 24 H6 M42 24 H46"/>`),
  deliver: S(`<path d="M8 16 L24 8 L40 16 V34 L24 42 L8 34 Z"/><path d="M8 16 L24 24 L40 16 M24 24 V42"/>`),
  guild: S(`${[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<path d="M24 24 L${i % 2 ? 26.5 : 27.5} 24 L24 ${i % 2 ? 12 : 3} L${i % 2 ? 21.5 : 20.5} 24Z" transform="rotate(${a} 24 24)" fill="currentColor" fill-opacity="${i % 2 ? .4 : .9}" stroke="none"/>`).join('')}<circle cx="24" cy="24" r="5" fill="#0a0e1c"/><circle cx="24" cy="24" r="5"/>`),
  check: S(`<path d="M10 25 L20 35 L40 12" stroke-width="4"/>`),
  infinity: S(`<path d="M24 24 C18 15 8 15 8 24 C8 33 18 33 24 24 C30 15 40 15 40 24 C40 33 30 33 24 24Z" stroke-width="3"/>`),
  skinBliss: S(`<path d="M24 4 C14 4 10 12 10 20 C10 30 16 34 16 44 H32 C32 34 38 30 38 20 C38 12 34 4 24 4Z" fill="currentColor" fill-opacity=".18"/><path d="M18 20 C18 17 21 17 21 20 M27 20 C27 17 30 17 30 20 M20 28 C22 30 26 30 28 28 M16 44 L13 38 M32 44 L35 38"/>`),
  skinDefault: S(`<path d="M24 4 C14 4 10 12 10 20 C10 30 16 34 16 44 H32 C32 34 38 30 38 20 C38 12 34 4 24 4Z" fill="currentColor" fill-opacity=".3"/><path d="M18 21 a2 2 0 1 0 3 0 M27 21 a2 2 0 1 0 3 0 M20 28 C22 30 26 30 28 28"/>`),
  tornado: S(`<path d="M6 8 H42 M10 16 H38 M14 24 H32 M17 32 H29 M20 40 H25"/><path d="M42 8 C40 12 36 14 38 16 M32 24 C30 28 26 30 29 32" />`),
  hourglass: S(`<path d="M12 4 H36 M12 44 H36 M15 4 C15 16 24 20 24 24 C24 28 15 32 15 44 M33 4 C33 16 24 20 24 24 C24 28 33 32 33 44"/><path d="M18 40 L24 34 L30 40Z" fill="currentColor"/>`),
  trowel: S(`<path d="M22 6 L26 6 L26 18 L24 20 L22 18Z" fill="currentColor" fill-opacity=".3"/><path d="M14 22 H34 L30 38 L24 44 L18 38Z" fill="currentColor" fill-opacity=".25"/><path d="M24 22 V40"/>`),
  rustycan: S(`<path d="M12 18 H32 V40 H12Z" fill="currentColor" fill-opacity=".2"/><path d="M32 22 L42 14 M32 34 C40 34 40 22 32 22 M16 18 V12 H28 V18"/>`),
  tearcan: S(`<path d="M12 18 H32 V40 H12Z" fill="currentColor" fill-opacity=".45"/><path d="M32 22 L42 14 M16 18 V12 H28 V18"/><path d="M42 20 C40 24 44 26 42 30" />`),
  seedhusk: S(`<path d="M24 6 C34 16 34 32 24 42 C14 32 14 16 24 6Z" fill="currentColor" fill-opacity=".25"/><path d="M24 12 V36"/>`),
  embersoil: S(`<path d="M6 36 C12 26 36 26 42 36Z" fill="currentColor" fill-opacity=".35"/><path d="M18 22 L20 16 M26 20 L27 12 M32 23 L35 17"/>`),
  suntear: S(`<path d="M24 6 C30 18 36 24 36 31 a12 12 0 0 1-24 0 C12 24 18 18 24 6Z" fill="currentColor" fill-opacity=".35"/>`),
  sunshard: S(`<path d="M24 4 L34 20 L28 44 L16 30 Z" fill="currentColor" fill-opacity=".3"/><path d="M24 4 L28 44 M16 30 L34 20"/>`),
  pottedseed: S(`<path d="M12 26 H36 L32 44 H16Z" fill="currentColor" fill-opacity=".3"/><path d="M24 26 V14 M24 18 C18 12 14 14 14 14 M24 16 C30 10 34 12 34 12"/>`),
  sunlamp: S(`<circle cx="24" cy="20" r="8" fill="currentColor" fill-opacity=".4"/><path d="M24 4 V8 M24 32 V36 M8 20 H12 M36 20 H40 M13 9 L16 12 M35 9 L32 12 M18 36 H30 L28 44 H20Z"/>`),
  rune: S(`<path d="M14 44 V10 L24 4 L34 10 V44Z" fill="currentColor" fill-opacity=".2"/><path d="M19 18 L24 14 L29 18 M24 14 V34 M19 30 L24 34 L29 30"/>`),
  vault: S(`<path d="M6 44 V22 C6 10 42 10 42 22 V44" /><path d="M14 44 V24 C14 16 34 16 34 24 V44" fill="currentColor" fill-opacity=".25"/><path d="M4 44 H44"/>`),
  gear: S(`<circle cx="24" cy="24" r="10" fill="currentColor" fill-opacity=".2"/><circle cx="24" cy="24" r="4"/><path d="M24 6 V12 M24 36 V42 M6 24 H12 M36 24 H42 M11 11 L15 15 M33 33 L37 37 M37 11 L33 15 M15 33 L11 37"/>`),
  aegis: S(`<circle cx="24" cy="24" r="9" fill="currentColor" fill-opacity=".4"/><path d="M24 4 V10 M24 38 V44 M4 24 H10 M38 24 H44 M10 10 L14 14 M38 38 L34 34 M38 10 L34 14 M10 38 L14 34"/>`),
  skyfin: S(`<path d="M24 26 L6 14 L10 28 L20 32Z M24 26 L42 14 L38 28 L28 32Z" fill="currentColor" fill-opacity=".35"/><path d="M24 20 V38"/>`),
  anchor: S(`<circle cx="24" cy="12" r="5"/><path d="M24 17 V42 M14 24 H34 M8 30 C10 40 18 42 24 42 C30 42 38 40 40 30"/>`),
  lock: S(`<rect x="10" y="22" width="28" height="22" rx="2" fill="currentColor" fill-opacity=".2"/><path d="M16 22 V14 a8 8 0 0 1 16 0 V22"/><circle cx="24" cy="32" r="3" fill="currentColor"/>`),
  cervari: S(`<path d="M18 22 C18 30 21 40 24 42 C27 40 30 30 30 22 C30 16 18 16 18 22Z" fill="currentColor" fill-opacity=".2"/><path d="M19 18 L14 4 M14 10 L8 8 M16 12 L10 14 M29 18 L34 4 M34 10 L40 8 M32 12 L38 14"/><path d="M18 22 L10 20 M30 22 L38 20"/>`),
  mossborn: S(`<path d="M10 28 L14 14 L28 10 L38 18 L40 32 L30 42 L16 40Z" fill="currentColor" fill-opacity=".2"/><circle cx="25" cy="27" r="4" fill="currentColor"/><path d="M14 14 C18 8 30 6 38 18"/>`),
  tidefolk: S(`<circle cx="24" cy="26" r="14" fill="currentColor" fill-opacity=".15"/><circle cx="19" cy="25" r="3.5"/><circle cx="29" cy="25" r="3.5"/><path d="M10 22 L2 16 L8 28 M38 22 L46 16 L40 28 M20 12 L24 2 L28 12"/>`),
  sunstone: S(`<path d="M24 6 L34 18 L30 38 L18 38 L14 18Z" fill="currentColor" fill-opacity=".25"/><path d="M14 18 H34 M24 6 L20 18 L24 38 L28 18Z"/><path d="M6 10 L10 12 M42 10 L38 12 M24 2 V4"/>`),
  emberglass: S(`<path d="M24 4 L30 20 L26 44 L20 44 L16 22Z" fill="currentColor" fill-opacity=".3"/><path d="M12 30 L16 22 M36 28 L30 20"/><path d="M18 44 C22 36 28 36 30 44" stroke-dasharray="2 3"/>`),
  petalight: S(`${[0, 72, 144, 216, 288].map(a => `<path d="M24 24 C18 16 20 6 24 4 C28 6 30 16 24 24Z" transform="rotate(${a} 24 24)" fill="currentColor" fill-opacity=".25"/>`).join('')}<circle cx="24" cy="24" r="3.5" fill="currentColor"/>`),
  draught: S(`<path d="M19 6 H29 V14 C36 17 39 23 39 30 a15 15 0 0 1-30 0 C9 23 12 17 19 14Z" fill="currentColor" fill-opacity=".2"/><path d="M12 30 C18 26 30 34 36 28" /><path d="M18 6 H30"/><circle cx="20" cy="34" r="2" fill="currentColor"/><circle cx="28" cy="38" r="1.5" fill="currentColor"/>`),
  stag: S(`<path d="M10 30 C10 24 16 22 22 22 H32 L36 16 C38 14 41 15 41 18 L38 24 C38 28 36 30 34 30 V42 M14 30 V42 M20 30 V42 M30 30 V42"/><path d="M36 16 L32 6 M34 10 L28 8 M38 15 L44 6 M41 10 L46 10"/><path d="M8 26 L5 24"/>`),
  ray: S(`<path d="M24 12 C30 12 42 18 46 26 C38 26 32 28 28 32 L24 42 L20 32 C16 28 10 26 2 26 C6 18 18 12 24 12Z" fill="currentColor" fill-opacity=".2"/><path d="M24 42 L24 47"/><circle cx="20" cy="18" r="1.4" fill="currentColor"/><circle cx="28" cy="18" r="1.4" fill="currentColor"/>`),
  wyrm: S(`<path d="M4 34 C10 26 16 38 22 30 C28 22 32 34 38 26 C40 23 42 20 42 16"/><path d="M42 16 C42 12 38 10 36 12 L40 18"/><path d="M40 12 L44 6 M38 11 L38 5"/><path d="M2 40 C10 44 18 42 24 40 C30 38 36 40 44 42" stroke-dasharray="3 4"/>`),
  merchant: S(`<path d="M24 6 V42 M14 42 H34"/><path d="M8 14 H40"/><path d="M8 14 L4 26 H12Z M40 14 L36 26 H44Z" fill="currentColor" fill-opacity=".25"/><circle cx="24" cy="6" r="2" fill="currentColor"/>`),
  dismount: S(`<path d="M10 30 C10 24 16 22 22 22 H32 L36 16 C38 14 41 15 41 18 L38 24 C38 28 36 30 34 30 V42 M14 30 V42" opacity=".5"/><path d="M24 4 V18 M18 12 L24 18 L30 12" stroke-width="3"/>`),
  bag: S(`<path d="M10 18 H38 L36 42 H12Z" fill="currentColor" fill-opacity=".2"/><path d="M18 18 C18 8 30 8 30 18"/><path d="M10 26 H38"/><rect x="21" y="23" width="6" height="6"/>`),
  sell: S(`<circle cx="24" cy="24" r="17" fill="currentColor" fill-opacity=".2"/><path d="M24 14 V34 M16 26 L24 34 L32 26" stroke-width="3"/>`),
  buy: S(`<circle cx="24" cy="24" r="17" fill="currentColor" fill-opacity=".2"/><path d="M24 14 V34 M16 22 L24 14 L32 22" stroke-width="3"/>`),
  rank: S(`<circle cx="24" cy="24" r="20" fill="currentColor" fill-opacity=".15"/><path d="M24 8 L28 20 L40 24 L28 28 L24 40 L20 28 L8 24 L20 20Z" fill="currentColor"/>`),
  dot: S(`<circle cx="24" cy="24" r="6" fill="currentColor"/>`),
  // ---- herbs ----
  sunleaf: S(`<path d="M24 44 V22"/><path d="M24 26 C12 24 8 14 10 6 C20 8 26 16 24 26Z" fill="currentColor" fill-opacity=".25"/><path d="M24 32 C34 30 40 22 38 14 C30 16 25 22 24 32Z" fill="currentColor" fill-opacity=".25"/><circle cx="38" cy="6" r="3"/>`),
  emberroot: S(`<path d="M18 6 C14 10 16 14 20 14 H28 C32 14 34 10 30 6"/><path d="M20 14 C18 24 22 30 24 44 C26 30 30 24 28 14Z" fill="currentColor" fill-opacity=".25"/><path d="M22 24 L16 28 M26 30 L32 33 M23 36 L18 40"/>`),
  mistmoss: S(`<path d="M6 38 C8 28 16 24 24 26 C32 24 40 28 42 38 Z" fill="currentColor" fill-opacity=".25"/><circle cx="16" cy="32" r="2" fill="currentColor"/><circle cx="30" cy="31" r="2.4" fill="currentColor"/><path d="M8 16 H22 M18 10 H36 M26 18 H40" stroke-dasharray="3 3"/>`),
  frostmint: S(`<path d="M22 44 V20"/><path d="M22 22 C14 22 10 14 12 8 C18 8 22 14 22 22Z M22 22 C30 22 34 14 32 8 C26 8 22 14 22 22Z M22 32 C16 34 10 30 10 26 C14 24 20 26 22 32Z" fill="currentColor" fill-opacity=".25"/><path d="M38 28 V40 M33 31 L43 37 M43 31 L33 37"/>`),
  saltkelp: S(`<path d="M16 44 C10 34 22 28 16 18 C12 12 18 6 18 4 M28 44 C34 34 24 28 30 18 C34 12 28 8 30 4"/><path d="M18 30 C24 26 22 20 18 18 M28 26 C22 22 24 16 30 14" fill="currentColor" fill-opacity=".25"/><circle cx="38" cy="14" r="2"/><circle cx="40" cy="24" r="1.4"/><path d="M6 44 H42"/>`),
  duneberry: S(`<circle cx="18" cy="30" r="7" fill="currentColor" fill-opacity=".25"/><circle cx="30" cy="32" r="7" fill="currentColor" fill-opacity=".25"/><circle cx="24" cy="21" r="6" fill="currentColor" fill-opacity=".25"/><path d="M24 15 C24 10 28 6 34 6 C32 10 28 12 24 15Z"/><circle cx="16" cy="28" r="1.4" fill="currentColor"/>`),
  pinkthistle: S(`<path d="M24 44 V26"/><path d="M16 26 C16 20 32 20 32 26 C32 30 16 30 16 26Z" fill="currentColor" fill-opacity=".25"/><path d="M18 20 L14 8 M22 18 L20 5 M26 18 L28 5 M30 20 L34 8 M24 18 V4"/><path d="M24 36 C18 36 14 32 12 30 M24 38 C30 38 34 34 36 32"/>`),
  ghostlily: S(`<path d="M14 44 V24 C14 14 22 8 30 10"/><path d="M30 10 C24 12 22 22 28 30 C30 26 36 24 42 26 C40 18 36 12 30 10Z" fill="currentColor" fill-opacity=".25"/><path d="M28 30 L27 36 M33 28 L35 34 M38 27 L42 32"/><path d="M14 30 C8 28 6 24 6 20 C10 20 14 24 14 30Z"/>`),
  // ---- merged goods ----
  tonic: S(`<path d="M19 4 H29 V12 C34 14 37 19 37 26 V40 a4 4 0 0 1-4 4 H15 a4 4 0 0 1-4-4 V26 C11 19 14 14 19 12Z" fill="currentColor" fill-opacity=".25"/><path d="M26 20 L20 30 H27 L22 40" stroke-width="2.6"/>`),
  emberbrew: S(`<path d="M18 4 H30 M20 4 V16 L8 40 a3 3 0 0 0 3 4 H37 a3 3 0 0 0 3-4 L28 16 V4" fill="currentColor" fill-opacity=".25"/><path d="M24 38 C18 36 18 30 22 26 C22 30 26 30 26 26 C30 30 30 36 24 38Z" fill="currentColor"/>`),
  aetherdust: S(`<path d="M14 18 C10 26 10 38 16 42 H32 C38 38 38 26 34 18Z" fill="currentColor" fill-opacity=".25"/><path d="M14 18 C18 14 30 14 34 18 M18 12 L24 16 L30 12"/><path d="M38 6 l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z M8 8 l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5Z" fill="currentColor"/>`),
  treat: S(`<circle cx="24" cy="26" r="15" fill="currentColor" fill-opacity=".25"/><circle cx="18" cy="22" r="2.2" fill="currentColor"/><circle cx="29" cy="20" r="2" fill="currentColor"/><circle cx="26" cy="31" r="2.4" fill="currentColor"/><circle cx="17" cy="32" r="1.6" fill="currentColor"/><path d="M24 4 V9 M14 6 L16 10 M34 6 L32 10"/>`),
  windcharm: S(`<path d="M24 4 V14"/><circle cx="24" cy="18" r="4"/><path d="M24 22 C14 26 10 36 14 44 C22 40 26 32 24 22Z" fill="currentColor" fill-opacity=".25"/><path d="M24 22 C34 26 38 34 36 42 C30 40 26 32 24 22Z" fill="currentColor" fill-opacity=".25"/><path d="M18 36 L22 30 M30 34 L27 29"/>`),
  prism: S(`<path d="M24 6 L40 36 H8 Z" fill="currentColor" fill-opacity=".25"/><path d="M2 22 L18 26"/><path d="M30 24 L46 18 M31 27 L46 26 M32 30 L46 34" stroke-width="1.8"/>`),
  sunamber: S(`<path d="M24 4 L38 18 L24 44 L10 18 Z" fill="currentColor" fill-opacity=".25"/><path d="M10 18 H38 M18 18 L24 4 L30 18 L24 44 L18 18"/><path d="M4 6 L8 9 M44 6 L40 9"/>`),
  blissbeacon: S(`<path d="M18 10 H30 L32 14 H16 Z M17 14 H31 V36 H17 Z" fill="currentColor" fill-opacity=".25"/><path d="M24 4 V10 M14 38 H34 M20 36 L18 44 M28 36 L30 44 M18 44 H30"/><path d="M24 18 C28 22 28 27 24 31 C20 27 20 22 24 18Z" fill="currentColor"/><path d="M8 24 H12 M36 24 H40 M10 14 L13 16 M38 14 L35 16"/>`),
  heroelixir: S(`<path d="M19 4 H29 V12 C35 15 39 21 39 28 a15 15 0 0 1-30 0 C9 21 13 15 19 12Z" fill="currentColor" fill-opacity=".25"/><path d="M24 18 L26.5 24.5 L33 27 L26.5 29.5 L24 36 L21.5 29.5 L15 27 L21.5 24.5Z" fill="currentColor"/>`),
  // ---- systems ----
  sickle: S(`<path d="M10 42 L20 32"/><path d="M8 40 L12 44"/><path d="M20 32 C34 32 42 20 36 6 C36 18 30 26 18 28Z" fill="currentColor" fill-opacity=".25"/>`),
  merge: S(`<circle cx="14" cy="14" r="8" fill="currentColor" fill-opacity=".25"/><circle cx="34" cy="14" r="8" fill="currentColor" fill-opacity=".25"/><path d="M14 22 C14 30 24 30 24 36 M34 22 C34 30 24 30 24 36"/><path d="M24 36 L28.5 40.5 L24 45 L19.5 40.5Z" fill="currentColor"/>`),
  mortar: S(`<path d="M8 24 H40 C40 34 34 40 24 40 C14 40 8 34 8 24Z" fill="currentColor" fill-opacity=".25"/><path d="M16 44 H32 M30 22 L40 6"/><path d="M14 24 C14 18 18 16 22 18 M26 18 C28 14 32 14 34 18"/>`),
  portal: S(`<ellipse cx="24" cy="22" rx="13" ry="18" fill="currentColor" fill-opacity=".25"/><path d="M24 22 m-5 0 a5 5 0 1 0 5-5 a9 9 0 1 1-9 9"/><path d="M6 44 H42 M10 44 L13 34 M38 44 L35 34"/>`),
  hare: S(`<path d="M12 36 C8 28 14 20 24 22 C32 22 38 26 38 32 C38 38 30 42 22 42 C16 42 13 40 12 36Z" fill="currentColor" fill-opacity=".25"/><path d="M30 24 C28 14 26 6 30 4 C34 6 33 16 32 23 M34 25 C36 16 38 8 42 8 C44 12 40 20 36 26"/><circle cx="34" cy="30" r="1.6" fill="currentColor"/><circle cx="10" cy="34" r="3"/>`),
  fox: S(`<path d="M8 10 L16 20 L32 20 L40 10 L38 26 C36 34 30 40 24 42 C18 40 12 34 10 26Z" fill="currentColor" fill-opacity=".25"/><circle cx="18" cy="28" r="1.8" fill="currentColor"/><circle cx="30" cy="28" r="1.8" fill="currentColor"/><path d="M22 35 L24 37 L26 35"/>`),
  puff: S(`<path d="M10 30 a6 6 0 0 1 4-10 a7 7 0 0 1 12-4 a7 7 0 0 1 11 4 a6 6 0 0 1 2 11 a6 6 0 0 1-7 5 H16 a6 6 0 0 1-6-6Z" fill="currentColor" fill-opacity=".25"/><path d="M16 36 V44 M32 36 V44"/><path d="M36 22 C42 22 44 28 40 30 C38 32 34 30 34 28"/><circle cx="39" cy="25" r="1.3" fill="currentColor"/>`),
  heartseed: S(`<circle cx="24" cy="28" r="13" fill="currentColor" fill-opacity=".25"/><path d="M18 20 L22 26 L19 31 M28 18 L26 25 L31 30"/><path d="M24 15 C24 8 30 4 36 4 C34 10 30 12 24 15Z M24 15 C22 9 16 7 12 8 C14 12 18 14 24 15Z"/><path d="M14 44 H34"/>`),
  wisp: S(`<path d="M24 8 C32 16 36 22 36 30 a12 12 0 0 1-24 0 C12 22 18 18 20 12 C22 18 26 18 24 8Z" fill="currentColor" fill-opacity=".25"/><circle cx="24" cy="31" r="5" fill="currentColor"/>`),
};
const TYPE_ICON = { gather: 'gather', hunt: 'hunt', discover: 'discover', deliver: 'deliver' };
const typeIcon = (c) => c.craft ? 'merge' : ITEMS[c.item] && ITEMS[c.item].herb ? 'sickle' : TYPE_ICON[c.type];
const ornCorner = `<svg viewBox="0 0 22 22" class="svgi"><path d="M1 21 V6 Q1 1 6 1 H21" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 17 V9 Q5 5 9 5 H17" fill="none" stroke="currentColor" stroke-width=".8"/><circle cx="3" cy="3" r="1.6" fill="currentColor"/></svg>`;

const UI = {
  el: {},
  init() {
    const q = (id) => (this.el[id] = $(id));
    ['hud', 'compassInner', 'hpbar', 'apbar', 'goldv', 'renv', 'medal', 'stam', 'stamArc', 'contracts', 'prompt', 'promptIc', 'region', 'regionName', 'regionOrn', 'toasts', 'seal', 'hints', 'fx', 'hurt', 'flash', 'perfect', 'board', 'cards', 'forge', 'forgeRow', 'mapM', 'mapCv', 'mapWrap', 'mapLegend', 'pause', 'qrow', 'inv', 'invBody', 'shop', 'shopBody', 'hotbar', 'craft', 'craftBody', 'buffs'].forEach(q);
    $('craftEmb').innerHTML = ICONS.merge;
    $('invEmb').innerHTML = ICONS.bag; $('shopEmb').innerHTML = ICONS.merchant;
    this.buildHotbar();
    $('boardEmb').innerHTML = ICONS.guild; $('forgeEmb').innerHTML = ICONS.anvil;
    $('regionOrn').innerHTML = ICONS.renown; $('titleRule').innerHTML = ICONS.guild;
    document.querySelectorAll('#hints .g').forEach(g => g.innerHTML = ICONS[g.dataset.i]);
    document.querySelectorAll('.frame').forEach(f => { for (let i = 1; i <= 4; i++) f.insertAdjacentHTML('afterbegin', `<div class="corner c${i}">${ornCorner}</div>`); });
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { this.closeModals(); requestLock(); }));
    $('resume').addEventListener('click', () => { this.closeModals(); requestLock(); });
    document.querySelectorAll('.qbtn').forEach(b => b.addEventListener('click', () => { setQuality(+b.dataset.q); this.syncQuality(); }));
    this.syncQuality();
    this.el.mapLegend.innerHTML = [['guild', 'Hearthmere'], ['waystone', ''], ['dot', '']].map(([i]) => `<span style="color:${i === 'guild' ? '#f6dfa4' : i === 'waystone' ? '#ffd27a' : '#ff6a8a'}">${ICONS[i]}</span>`).join('');
    this.el.mapLegend.innerHTML = `<span style="color:#f6dfa4">${ICONS.guild}</span><span style="color:#ffd27a">${ICONS.waystone}</span><span style="color:#8ae8ff">${ICONS.travel}</span><span style="color:#ff7a5a">${ICONS.hunt}</span><span style="color:#c9ffb8">${ICONS.gather}</span>`;
    this.el.mapCv.addEventListener('click', (ev) => this.mapClick(ev));
    this.el.mapCv.addEventListener('mousemove', (ev) => this.mapHover(ev));
    // compass skeleton
    let html = '';
    for (let d = 0; d < 360; d += 15) html += `<div class="${d % 90 === 0 ? 'cd' : 'tick'}" data-h="${d}">${d % 90 === 0 ? 'NESW'[d / 90] : ''}</div>`;
    this.el.compassInner.innerHTML = html;
    this.compassEls = [...this.el.compassInner.children];
    this.markerEls = [];
    this.hintTimer = 18;
  },
  syncQuality() { document.querySelectorAll('.qbtn').forEach(b => b.classList.toggle('on', +b.dataset.q === qLevel)); },
  modalOpen() { return ['board', 'forge', 'mapM', 'pause', 'inv', 'shop', 'craft'].some(k => this.el[k].classList.contains('on')); },
  open(id) { this.closeModals(true); this.el[id].classList.add('on'); if (document.pointerLockElement) document.exitPointerLock(); AUDIO.ui(); },
  closeModals(silent) { let any = false; ['board', 'forge', 'mapM', 'pause', 'inv', 'shop', 'craft'].forEach(k => { if (this.el[k].classList.contains('on')) any = true; this.el[k].classList.remove('on'); }); this.mapTravel = false; if (any && !silent) AUDIO.ui(); },
  // ---------- per-frame HUD ----------
  update(dt) {
    const P = player;
    this.el.hpbar.querySelector('i').style.width = (P.hp / P.maxHp * 100) + '%';
    this.el.hpbar.querySelector('b').style.width = (P.hp / P.maxHp * 100) + '%';
    this.el.apbar.querySelector('i').style.width = (P.ap / P.maxAp * 100) + '%';
    this.el.hpbar.style.width = (100 + save.up.vit * 10) + '%';
    this.el.hpbar.style.maxWidth = '100%';
    const st = P.st / P.maxSt;
    this.el.stam.classList.toggle('on', st < 0.995);
    this.el.stamArc.style.strokeDashoffset = (119.4 * (1 - st)).toFixed(1);
    this.el.stamArc.style.stroke = P.stamLock > 0 ? '#ff6b7d' : '#f6dfa4';
    if (this._gold !== save.gold) { this._gold = save.gold; this.el.goldv.innerHTML = ICONS.coin + save.gold; }
    const ri = rankIdx();
    if (this._ren !== save.renown) { this._ren = save.renown; this.el.renv.innerHTML = ICONS.renown + save.renown; this.drawMedal(ri); }
    this.updateCompass();
    this.updateContracts();
    this.updateHotbar();
    this.updateBuffs();
    if (this.hintTimer > 0) { this.hintTimer -= dt; if (this.hintTimer <= 0) this.el.hints.classList.add('off'); }
  },
  drawMedal(ri) {
    const c = RANKS[ri].c;
    const pips = RANKS.map((r, i) => { const a = -Math.PI / 2 + (i - 2) * 0.42; return `<rect x="${37 + Math.cos(a) * 33 - 3}" y="${37 + Math.sin(a) * 33 - 3}" width="6" height="6" transform="rotate(45 ${37 + Math.cos(a) * 33} ${37 + Math.sin(a) * 33})" fill="${i <= ri ? c : 'none'}" stroke="${c}" stroke-width="1"/>`; }).join('');
    this.el.medal.innerHTML = `<svg viewBox="0 0 74 74"><circle cx="37" cy="40" r="25" fill="#0a0e1ccc" stroke="${c}" stroke-width="1.5"/><circle cx="37" cy="40" r="21" fill="none" stroke="${c}" stroke-opacity=".4"/>${pips}
      <g transform="translate(19 22) scale(.75)" style="color:${c}">${ICONS.guild.replace('class="svgi"', 'width="48" height="48"')}</g></svg>`;
  },
  updateCompass() {
    const W = this.el.compassInner.parentElement.clientWidth;
    const heading = -cam.yaw;
    const place = (h) => { const off = angDiff(heading, h); return Math.abs(off) > Math.PI * 0.55 ? null : W / 2 + off / (Math.PI / 2) * (W / 2); };
    for (const e of this.compassEls) { const x = place(+e.dataset.h * Math.PI / 180); if (x === null) e.style.display = 'none'; else { e.style.display = ''; e.style.left = x + 'px'; } }
    // markers
    const marks = [];
    if (DIM === 'bliss') marks.push(...blissCompassMarks());
    else if (DIM === 'limbo') marks.push(...limboCompassMarks());
    else if (DIM === 'vault') marks.push(...vaultCompassMarks());
    else {
    marks.push({ p: guild.board, icon: 'guild', c: '#f6dfa4' });
    if (GUIDE.f && (GUIDE.state === 'lead' || !save.bliss.visited)) marks.push({ p: GUIDE.f.pos, icon: GUIDE.state === 'lead' ? 'hand' : 'portal', c: '#ffffff', dim: GUIDE.state !== 'lead' });
    if (PORTAL_POS && fogAt(PORTAL_POS.x, PORTAL_POS.z) > 60) marks.push({ p: PORTAL_POS, icon: 'portal', c: '#e8e8f4', dim: true });
    for (const k in HERBALISTS) if (save.contracts.some(c => c.giver === k)) marks.push({ p: HERBALISTS[k].pos, icon: 'mortar', c: '#c9ffb8', dim: true });
    }
    marks.push(...ancientCompassMarks());
    if (DIM === 'over') for (const c of save.contracts) { const p = contractTarget(c); if (p) marks.push({ p, icon: c.done ? 'check' : contractIcon(c), c: c.done ? '#c9ffb8' : '#efe3c4' }); }
    if (DIM === 'over') for (const w of SITES.waystones) if (!w.active && save.hints.includes(w.id)) marks.push({ p: w.pos, icon: 'waystone', c: '#ffd27a', dim: true });
    while (this.markerEls.length < marks.length) { const d = document.createElement('div'); d.className = 'mk'; this.el.compassInner.appendChild(d); this.markerEls.push(d); }
    this.markerEls.forEach((el, i) => {
      const m = marks[i]; if (!m) { el.style.display = 'none'; return; }
      const h = Math.atan2(m.p.x - player.pos.x, -(m.p.z - player.pos.z));
      const x = place(h);
      if (x === null) { el.style.display = 'none'; return; }
      el.style.display = ''; el.style.left = x + 'px'; el.style.color = m.c;
      if (el._icon !== m.icon) { el._icon = m.icon; el.innerHTML = ICONS[m.icon] || ICONS.dot; }
      const d = m.p.distanceTo(player.pos); el.style.opacity = d < 12 ? 0.35 : m.dim ? 0.6 : 1;
    });
  },
  updateContracts() {
    const key = JSON.stringify(save.contracts.map(c => [c.id, c.progress, c.done, c.type === 'gather' ? save.inv[c.item] : 0]));
    if (key === this._ckey) return; this._ckey = key;
    this.el.contracts.innerHTML = save.contracts.map(c => {
      const prog = c.type === 'gather' ? Math.min(save.inv[c.item], c.count) : c.progress;
      const done = c.done || prog >= c.count;
      return `<div class="ct ${done ? 'done' : ''}"><div class="ty">${ICONS[typeIcon(c)]}</div><div class="ic">${ICONS[contractIcon(c)]}</div><span>${done ? '' : prog + '/' + c.count}</span>${done ? `<div class="ic" style="color:#c9ffb8">${ICONS.check}</div>` : ''}</div>`;
    }).join('');
  },
  prompt(icon, hold) {
    const on = !!icon && !this.modalOpen();
    this.el.prompt.classList.toggle('on', on);
    if (on && this._pIcon !== icon) { this._pIcon = icon; this.el.promptIc.innerHTML = ICONS[icon] || ''; }
    let ring = this.el.prompt.querySelector('.hold');
    if (hold >= 0) {
      if (!ring) { this.el.prompt.querySelector('.key').insertAdjacentHTML('afterend', '<svg class="hold" viewBox="0 0 46 46"><circle cx="23" cy="23" r="21" fill="none" stroke="#f6dfa4" stroke-width="2.5" stroke-dasharray="132" stroke-dashoffset="132" transform="rotate(-90 23 23)"/></svg>'); ring = this.el.prompt.querySelector('.hold'); }
      ring.querySelector('circle').style.strokeDashoffset = 132 * (1 - hold);
    } else if (ring) ring.remove();
  },
  region(name) {
    this.el.regionName.textContent = name;
    this.el.region.classList.add('on'); clearTimeout(this._rt);
    this._rt = setTimeout(() => this.el.region.classList.remove('on'), 4200);
  },
  toast(icon, text) {
    const d = document.createElement('div'); d.className = 'toast';
    d.innerHTML = `<div class="ic" style="color:${icon === 'coin' || icon === 'renown' ? '#f6dfa4' : '#efe3c4'}">${ICONS[icon] || ''}</div><span>${text}</span>`;
    this.el.toasts.appendChild(d); setTimeout(() => d.remove(), 3300);
    while (this.el.toasts.children.length > 6) this.el.toasts.firstChild.remove();
  },
  seal(icon) {
    const s = this.el.seal;
    const c = icon === 'rank' ? RANKS[rankIdx()].c : '#f6dfa4';
    s.innerHTML = `<svg viewBox="0 0 180 180" width="180" height="180"><circle cx="90" cy="90" r="80" fill="#0a0e1cdd" stroke="${c}" stroke-width="2"/><circle cx="90" cy="90" r="72" fill="none" stroke="${c}" stroke-opacity=".4" stroke-dasharray="2 6"/>
      <g transform="translate(42 42)" style="color:${c}">${(ICONS[icon] || ICONS.check).replace('class="svgi"', 'width="96" height="96"')}</g></svg>`;
    s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
  },
  hurt(v) { this.el.hurt.style.opacity = v; },
  flash(v, dur = 0.6, color) { if (color) this.el.flash.style.background = color; else if (v > 0) this.el.flash.style.background = '#fff'; this.el.flash.style.transition = `opacity ${dur}s`; this.el.flash.style.opacity = v; },
  perfect() { this.el.perfect.style.opacity = 1; setTimeout(() => this.el.perfect.style.opacity = 0, 450); this.toast('aether', '✦'); },
  _proj: new V3(),
  toScreen(p) { const v = this._proj.copy(p).project(camera); if (v.z > 1) return null; return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; },
  damageNumber(p, n, cls) {
    const s = this.toScreen(p); if (!s) return;
    const d = document.createElement('div'); d.className = 'dmg ' + cls; d.textContent = n;
    d.style.left = (s[0] + rr(-20, 20)) + 'px'; d.style.top = s[1] + 'px';
    this.el.fx.appendChild(d); setTimeout(() => d.remove(), 950);
  },
  emote(p, icon) {
    const s = this.toScreen(p); if (!s) return;
    const d = document.createElement('div'); d.className = 'emote'; d.innerHTML = ICONS[icon];
    d.style.left = s[0] + 'px'; d.style.top = s[1] + 'px';
    if (icon === 'heart') d.style.color = '#ff7a9a';
    this.el.fx.appendChild(d); setTimeout(() => d.remove(), 2400);
  },
  enemyBar(e, show) {
    if (!show) { if (e.bar) e.bar.style.display = 'none'; return; }
    if (!e.bar) { e.bar = document.createElement('div'); e.bar.className = 'ebar' + (e.R.elite ? ' elite' : ''); e.bar.innerHTML = '<i></i>'; this.el.fx.appendChild(e.bar); }
    const s = this.toScreen(e.pos.clone().add(new V3(0, e.R.height + 0.5, 0)));
    if (!s) { e.bar.style.display = 'none'; return; }
    e.bar.style.display = ''; e.bar.style.left = s[0] + 'px'; e.bar.style.top = s[1] + 'px';
    e.bar.firstChild.style.width = Math.max(0, e.hp / e.R.maxHp * 100) + '%';
  },
  shakeCards() { this.el.cards.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(10px)' }, { transform: 'translateX(0)' }], { duration: 300 }); },
  // ---------- board ----------
  openBoard(giver) { this.giver = giver || null; $('boardEmb').innerHTML = giver ? ICONS.mortar : ICONS.guild; this.renderBoard(); this.open('board'); },
  renderBoard() {
    const ri = rankIdx(); const giver = this.giver;
    const offers = giver ? save.hoffers[giver] : save.offers;
    const dirSvg = (target) => {
      const h = Math.atan2(target.x - guild.board.x, -(target.z - guild.board.z)) * 180 / Math.PI;
      return `<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="20" fill="none" stroke="#2a1f12" stroke-width="1.2"/><text x="23" y="9" text-anchor="middle" font-family="Cinzel" font-size="8" fill="#2a1f12">N</text>
        <g transform="rotate(${h.toFixed(0)} 23 23)"><path d="M23 8 L27 25 L23 22 L19 25Z" fill="#8a2a1a"/></g><circle cx="23" cy="23" r="2.4" fill="#2a1f12"/></svg>`;
    };
    const pips = (target) => { const d = target.distanceTo(guild.board); const n = d < 250 ? 1 : d < 450 ? 2 : 3; return `<div class="pips">${[0, 1, 2].map(i => `<i class="${i < n ? '' : 'o'}"></i>`).join('')}</div>`; };
    const card = (o, i, active) => {
      const tgt = o.type === 'gather' ? itemRegion(o.item) : contractTarget({ ...o, done: false });
      const locked = o.minRank && ri < o.minRank;
      return `<button class="card ${active ? 'taken' : ''} ${locked ? 'locked' : ''}" type="button" data-i="${i}" ${active || locked ? 'tabindex="-1"' : ''}>
        <div class="pin"></div><div class="ty">${ICONS[typeIcon(o)]}</div><div class="subj">${ICONS[contractIcon(o)]}</div>
        ${locked ? `<div class="lockic">${ICONS.lock}</div>` : ''}
        <div class="cnt">×${o.count}</div>
        <div class="dir">${tgt ? dirSvg(tgt) + pips(tgt) : o.craft ? `<div style="width:46px;height:46px;color:#7a4a1a">${ICONS.merge}</div>` : ''}</div>
        <div class="rew"><span>${ICONS.coin}${o.gold}</span><span>${ICONS.renown}${o.renown}</span>${locked ? `<span style="color:${RANKS[o.minRank].c}">${ICONS.rank}</span>` : ''}</div></button>`;
    };
    this.el.cards.innerHTML = offers.map((o, i) => card(o, i, false)).join('') + save.contracts.map((o, i) => card(o, 'a' + i, true)).join('');
    this.el.cards.querySelectorAll('.card:not(.taken):not(.locked)').forEach(b => b.addEventListener('click', () => { if (acceptOffer(+b.dataset.i, giver)) this.renderBoard(); }));
  },
  // ---------- forge ----------
  openForge() { this.renderForge(); this.open('forge'); },
  renderForge() {
    this.el.forgeRow.innerHTML = UPGRADES.map(u => {
      const lv = save.up[u.id], max = lv >= 5, cost = UP_COST[lv] ?? 0;
      return `<button class="up ${max ? 'max' : ''} ${!max && save.gold < cost ? 'poor' : ''}" type="button" data-u="${u.id}"><div class="ic">${ICONS[u.icon]}</div>
        <div class="lv">${[0, 1, 2, 3, 4].map(i => `<i class="${i < lv ? 'f' : ''}"></i>`).join('')}</div>
        <div class="cost">${max ? ICONS.check : ICONS.coin + cost}</div></button>`;
    }).join('');
    this.el.forgeRow.querySelectorAll('.up').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.u, lv = save.up[id]; if (lv >= 5) return;
      const cost = UP_COST[lv];
      if (save.gold < cost) { AUDIO.fizzle(); b.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 250 }); return; }
      save.gold -= cost; save.up[id]++; applyUpgrades(); player.hp = player.maxHp; player.st = player.maxSt; player.ap = player.maxAp;
      AUDIO.forge(); writeSave(); this.renderForge();
    }));
  },
  // ---------- map ----------
  buildMapBase() {
    const N = 900, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d');
    const img = x.createImageData(N, N); const d = img.data;
    const c = new THREE.Color(), n = new V3();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const wx = -HALF + (i + 0.5) / N * WORLD, wz = -HALF + (j + 0.5) / N * WORLD;
      const h = getHeight(wx, wz);
      getNormal(wx, wz, n);
      const shade = clamp(0.55 + (n.x * -0.6 + n.z * -0.5) * 1.6 + n.y * 0.25, 0.35, 1.25);
      let r, g, b;
      if (h < 0) { const dd = clamp(-h / 25); r = lerp(120, 70, dd); g = lerp(170, 110, dd); b = lerp(170, 130, dd); }
      else {
        const gi = (Math.floor((wz + HALF) / CELL) * NV + Math.floor((wx + HALF) / CELL)) * 3;
        c.setRGB(terrainColors[gi], terrainColors[gi + 1], terrainColors[gi + 2]);
        c.convertLinearToSRGB();
        r = c.r * 255 * shade; g = c.g * 255 * shade; b = c.b * 255 * shade;
        // contour lines
        if (Math.abs((h % 20) - 10) > 9.4 && h > 4) { r *= 0.8; g *= 0.78; b *= 0.75; }
      }
      // tint toward parchment
      const k = (j * N + i) * 4;
      d[k] = lerp(r, 226, 0.28); d[k + 1] = lerp(g, 208, 0.28); d[k + 2] = lerp(b, 166, 0.32); d[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    // paths
    x.strokeStyle = 'rgba(90,60,30,.6)'; x.lineWidth = 2; x.setLineDash([5, 4]);
    for (const p of PATHS) { x.beginPath(); p.forEach(([px, pz], i) => { const sx = (px + HALF) / WORLD * N, sy = (pz + HALF) / WORLD * N; i ? x.lineTo(sx, sy) : x.moveTo(sx, sy); }); x.stroke(); }
    x.setLineDash([]);
    this.mapBase = cv;
  },
  openMap(travel) {
    this.open('mapM');
    this.mapTravel = !!travel;
    this.el.mapWrap.classList.toggle('travel', !!travel);
    this.drawMap();
  },
  mapToWorld(ev) { const r = this.el.mapCv.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * WORLD - HALF, ((ev.clientY - r.top) / r.height) * WORLD - HALF]; },
  travelTargets() { const t = [{ p: guild.door, icon: 'guild' }]; for (const w of SITES.waystones) if (w.active) t.push({ p: w.pos, icon: 'waystone' }); return t; },
  mapClick(ev) {
    if (!this.mapTravel) return;
    const [wx, wz] = this.mapToWorld(ev);
    let best = null, bd = 40;
    for (const t of this.travelTargets()) { const d = Math.hypot(t.p.x - wx, t.p.z - wz); if (d < bd) { bd = d; best = t; } }
    if (best) travelTo(best.p);
  },
  mapHover(ev) { if (!this.mapTravel) return; const [wx, wz] = this.mapToWorld(ev); this._hover = [wx, wz]; this.drawMap(); },
  drawMap() {
    const cv = this.el.mapCv, x = cv.getContext('2d'), N = cv.width;
    x.drawImage(this.mapBase, 0, 0);
    // fog of war
    const fog = document.createElement('canvas'); fog.width = fog.height = FOG_N; const fx = fog.getContext('2d'); const fi = fx.createImageData(FOG_N, FOG_N);
    for (let i = 0; i < FOG.length; i++) { fi.data[i * 4] = 214; fi.data[i * 4 + 1] = 196; fi.data[i * 4 + 2] = 156; fi.data[i * 4 + 3] = 255 - FOG[i]; }
    fx.putImageData(fi, 0, 0);
    x.imageSmoothingEnabled = true; x.drawImage(fog, 0, 0, N, N);
    // grain & frame
    x.strokeStyle = '#6a4a2a'; x.lineWidth = 6; x.strokeRect(3, 3, N - 6, N - 6);
    x.strokeStyle = '#d8b46a'; x.lineWidth = 1.5; x.strokeRect(14, 14, N - 28, N - 28);
    const W2S = (p) => [(p.x + HALF) / WORLD * N, (p.z + HALF) / WORLD * N];
    const icon = (name, p, color, size = 34, glow) => {
      const [sx, sy] = W2S(p);
      const svg = (ICONS[name] || ICONS.dot).replace('class="svgi"', `width="${size}" height="${size}"`).replace(/currentColor/g, color);
      const im = this._iconCache[name + color + size] || (this._iconCache[name + color + size] = Object.assign(new Image(), { src: 'data:image/svg+xml;utf8,' + encodeURIComponent(svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')) }));
      if (glow) { x.beginPath(); x.arc(sx, sy, size * 0.62, 0, TAU); x.fillStyle = glow; x.fill(); }
      if (im.complete) x.drawImage(im, sx - size / 2, sy - size / 2); else im.onload = () => this.drawMap();
    };
    // compass rose
    x.save(); x.translate(N - 80, 80); x.strokeStyle = '#5a3a1a'; x.fillStyle = '#5a3a1a'; x.lineWidth = 1.5;
    x.beginPath(); x.arc(0, 0, 40, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(0, -48); x.lineTo(7, 0); x.lineTo(0, 48); x.lineTo(-7, 0); x.closePath(); x.fill();
    x.font = '600 16px Cinzel, serif'; x.textAlign = 'center'; x.fillText('N', 0, -54); x.restore();
    // region names where explored
    x.font = 'italic 600 20px "Cormorant Garamond", serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(60,36,16,.75)';
    for (const [k, cx, cz] of [['meadow', -250, -40], ['autumn', 830, 20], ['marsh', -840, 170], ['frost', -40, -900], ['coast', 30, 960], ['desert', 790, 780], ['volcanic', 860, -700], ['bloom', -800, -740], ['lagoon', -860, 960], ['village', 0, 115], ['tree', 0, -170], ...(PORTAL_POS ? [['portal', PORTAL_POS.x, PORTAL_POS.z + 60]] : [])]) if (fogAt(cx, cz) > 60) x.fillText(REGIONS[k], ...W2S({ x: cx, z: cz }));
    icon('guild', guild.door, '#3a2410', 40);
    for (const w of SITES.waystones) {
      if (w.active) icon(this.mapTravel ? 'travel' : 'waystone', w.pos, this.mapTravel ? '#0a6a8a' : '#8a5a10', 34, this.mapTravel ? 'rgba(138,232,255,.45)' : 'rgba(255,210,120,.5)');
      else if (save.hints.includes(w.id) || fogAt(w.pos.x, w.pos.z) > 120) icon('waystone', w.pos, '#5a4a3a', 28);
    }
    for (const rc of SITES.races) if (fogAt(rc.pos.x, rc.pos.z) > 120) icon(RACE_ICON[rc.race], rc.pos, '#2a4a5a', 30);
    for (const c of SITES.camps) if (fogAt(c.pos.x, c.pos.z) > 120) icon(ENEMY_ICON[c.kinds[0]], c.pos, '#7a1a2a', 26);
    if (PORTAL_POS && fogAt(PORTAL_POS.x, PORTAL_POS.z) > 60) icon('portal', PORTAL_POS, '#3a3a4a', 38, 'rgba(240,240,250,.55)');
    for (const k in HERBALISTS) icon('mortar', HERBALISTS[k].pos, '#2a5a2a', 28);
    for (const c of save.contracts) {
      const t = c.type === 'gather' ? null : contractTarget({ ...c, done: false });
      if (t) { const [sx, sy] = W2S(t); x.beginPath(); x.arc(sx, sy, 26, 0, TAU); x.strokeStyle = '#8a1a1a'; x.lineWidth = 2.5; x.setLineDash([6, 5]); x.stroke(); x.setLineDash([]); }
      if (c.type === 'gather') { const bc = itemRegion(c.item); if (!bc) continue; const [sx, sy] = W2S(bc); x.beginPath(); x.arc(sx, sy, 60, 0, TAU); x.strokeStyle = '#2a6a2a'; x.lineWidth = 2; x.setLineDash([4, 6]); x.stroke(); x.setLineDash([]); icon(c.item, bc, '#2a5a2a', 30); }
    }
    // player arrow
    const [px, py] = W2S(player.pos);
    x.save(); x.translate(px, py); x.rotate(Math.PI - player.yaw);
    x.beginPath(); x.moveTo(0, -14); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.fillStyle = '#b8202e'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); x.restore();
    if (this.mapTravel && this._hover) {
      for (const t of this.travelTargets()) { if (Math.hypot(t.p.x - this._hover[0], t.p.z - this._hover[1]) < 40) { const [sx, sy] = W2S(t.p); x.beginPath(); x.arc(sx, sy, 24, 0, TAU); x.strokeStyle = '#0a6a8a'; x.lineWidth = 3; x.stroke(); } }
    }
  },
  _iconCache: {},
  buildHotbar() {
    this.el.hotbar.innerHTML = MOUNT_KEYS.map((k, i) => `<div class="slot" data-m="${k}"><div class="ic">${ICONS[k]}</div><kbd>${i + 1}</kbd></div>`).join('') + `<div class="slot draught"><div class="ic">${ICONS.draught}</div><kbd>Q</kbd><b id="drCount"></b></div>`;
  },
  updateHotbar() {
    const key = JSON.stringify([save.mounts, save.draught, player.mount && player.mount.type]);
    if (key === this._hk) return; this._hk = key;
    this.el.hotbar.querySelectorAll('[data-m]').forEach(s => { s.classList.toggle('locked', !save.mounts[s.dataset.m]); s.classList.toggle('active', !!(player.mount && player.mount.type === s.dataset.m)); });
    $('drCount').textContent = save.draught;
    this.el.hotbar.querySelector('.draught').classList.toggle('locked', save.draught <= 0);
  },
  openInventory() { this.renderInventory(); this.open('inv'); },
  renderInventory() {
    const cell = (k) => `<div class="cell ${save.inv[k] ? '' : 'empty'}"><div class="ic" style="color:#${new THREE.Color(ITEMS[k].color).getHexString()}">${ICONS[k]}</div><b>${save.inv[k]}</b></div>`;
    const keys = Object.keys(ITEMS);
    const items = keys.filter(k => !ITEMS[k].herb && !ITEMS[k].crafted && !ITEMS[k].limbo).map(cell).join('');
    const lim = keys.filter(k => ITEMS[k].limbo && save.inv[k] > 0).map(cell).join('');
    const rel = save.ancient.relics.map(k => `<div class="cell"><div class="ic" style="color:#${new THREE.Color(RELICS[k].color).getHexString()}">${ICONS[k]}</div></div>`).join('');
    const herbs = keys.filter(k => ITEMS[k].herb).map(cell).join('');
    const goods = keys.filter(k => ITEMS[k].crafted).map(k => `<button class="cell use ${save.inv[k] ? '' : 'empty'}" type="button" data-use="${k}"><div class="ic" style="color:#${new THREE.Color(ITEMS[k].color).getHexString()}">${ICONS[k]}</div><b>${save.inv[k]}</b>${ITEMS[k].use ? '<kbd>▸</kbd>' : ''}</button>`).join('');
    const mounts = MOUNT_KEYS.map((k, i) => `<div class="cell mount ${save.mounts[k] ? '' : 'empty'}"><div class="ic">${save.mounts[k] ? ICONS[k] : ICONS.lock}</div><kbd>${i + 1}</kbd></div>`).join('');
    const ups = UPGRADES.map(u => `<div class="cell up2"><div class="ic">${ICONS[u.icon]}</div><div class="lv">${[0, 1, 2, 3, 4].map(i => `<i class="${i < save.up[u.id] ? 'f' : ''}"></i>`).join('')}</div></div>`).join('');
    this.el.invBody.innerHTML = `
      <div class="invsec"><div class="sech">${ICONS.gather}</div><div class="grid g8">${items}</div></div>
      <div class="invsec"><div class="sech">${ICONS.sickle}</div><div class="grid g8">${herbs}</div></div>
      <div class="invsec"><div class="sech">${ICONS.merge}</div><div class="grid g8">${goods}</div></div>
      ${lim ? `<div class="invsec"><div class="sech">${ICONS.infinity}</div><div class="grid g8">${lim}</div></div>` : ''}
      ${rel ? `<div class="invsec"><div class="sech">${ICONS.vault}</div><div class="grid g8">${rel}</div></div>` : ''}
      ${save.skins.length > 1 ? `<div class="invsec"><div class="sech">${ICONS.skinDefault}</div><div class="grid g8">${['default', 'blissless'].map(k => save.skins.includes(k) ? `<button class="cell use ${save.skin === k ? 'worn' : ''}" type="button" data-skin="${k}" style="${save.skin === k ? 'outline:2px solid #ffe08a;outline-offset:-2px' : ''}"><div class="ic" style="color:${k === 'blissless' ? '#eef2ff' : '#ffc860'}">${ICONS[k === 'blissless' ? 'skinBliss' : 'skinDefault']}</div></button>` : `<div class="cell empty"><div class="ic">${ICONS.lock}</div></div>`).join('')}</div></div>` : ''}
      <div class="invrow">
        <div class="invsec"><div class="sech">${ICONS.draught}</div><div class="grid"><button class="cell use" type="button" id="useDr"><div class="ic">${ICONS.draught}</div><b>${save.draught}</b><kbd>Q</kbd></button></div></div>
        <div class="invsec"><div class="sech">${ICONS.stag}</div><div class="grid">${mounts}</div></div>
        <div class="invsec"><div class="sech">${ICONS.anvil}</div><div class="grid">${ups}</div></div>
      </div>
      <div class="invfoot"><span>${ICONS.coin}${save.gold}</span><span>${ICONS.renown}${save.renown}</span><span style="color:${RANKS[rankIdx()].c}">${ICONS.rank}</span></div>`;
    $('useDr').addEventListener('click', () => { useDraught(); this.renderInventory(); });
    this.el.invBody.querySelectorAll('[data-use]').forEach(b => b.addEventListener('click', () => { if (useItem(b.dataset.use)) this.renderInventory(); }));
    this.el.invBody.querySelectorAll('[data-skin]').forEach(b => b.addEventListener('click', () => { wearSkin(b.dataset.skin); this.renderInventory(); }));
  },
  updateBuffs() {
    const on = Object.entries(BUFF).filter(([, v]) => v > 0);
    const key = on.map(([k, v]) => k + Math.ceil(v)).join();
    if (key === this._bk) return; this._bk = key;
    const ic = { stam: 'tonic', power: 'emberbrew', aether: 'aetherdust', wind: 'windcharm', prism: 'prism' };
    this.el.buffs.innerHTML = on.map(([k, v]) => `<div class="bf" style="color:#${new THREE.Color(ITEMS[ic[k]].color).getHexString()}">${ICONS[ic[k]]}<span>${Math.ceil(v)}</span></div>`).join('');
  },
  openCraft() { this.mslots = this.mslots || [null, null]; this.renderCraft(); this.open('craft'); },
  renderCraft() { renderCraftPanel(this); },
  openShop() { this.renderShop(); this.open('shop'); },
  renderShop() {
    const sell = Object.keys(ITEMS).filter(k => !ITEMS[k].limbo).map(k => `<button class="cell sellc ${save.inv[k] ? '' : 'empty'}" type="button" data-k="${k}"><div class="ic" style="color:#${new THREE.Color(ITEMS[k].color).getHexString()}">${ICONS[k]}</div><b>${save.inv[k]}</b><span class="price">${ICONS.coin}${ITEMS[k].value}</span></button>`).join('');
    this.el.shopBody.innerHTML = `
      <div class="invsec"><div class="sech">${ICONS.sell}</div><div class="grid g8">${sell}</div></div>
      <div class="invsec"><div class="sech">${ICONS.buy}</div><div class="grid"><button class="cell buyc ${save.gold < DRAUGHT_COST ? 'empty' : ''}" type="button" id="buyDr"><div class="ic">${ICONS.draught}</div><b>${save.draught}</b><span class="price">${ICONS.coin}${DRAUGHT_COST}</span></button></div></div>
      <div class="invfoot"><span>${ICONS.coin}${save.gold}</span></div>`;
    this.el.shopBody.querySelectorAll('.sellc').forEach(b => b.addEventListener('click', () => { if (sellItem(b.dataset.k)) this.renderShop(); }));
    $('buyDr').addEventListener('click', () => { if (buyDraught()) this.renderShop(); });
  },
};
function itemRegion(item) { const b = ITEMS[item] && ITEMS[item].biome; if (b === 'bliss') return PORTAL_POS; return b ? biomeCenter(b) : null; }
function biomeCenter(b) { return { meadow: new V3(-150, 0, 120), autumn: new V3(830, 0, 20), marsh: new V3(-840, 0, 170), frost: new V3(-40, 0, -860), coast: new V3(30, 0, 900), lagoon: new V3(-800, 0, 860), desert: new V3(790, 0, 780), volcanic: new V3(820, 0, -720), bloom: new V3(-800, 0, -720) }[b]; }

/* =========================================================================
   Audio: generative score + synthesized foley (WebAudio, no assets)
   ========================================================================= */
const AUDIO = (() => {
  let vt = null; const now = () => vt ?? ctx.currentTime;
  let outNode, ctx, master, music, sfx, verb, windG, windF, started = false, combat = 0, chordT = 0, noteT = 0, chordI = 0, drumT = 0, mood = 'over';
  // the Blissless: a hushed, dreamy lydian music box instead of the overworld's dorian pads
  const BCHORDS = [[48, 55, 59, 64, 66], [45, 52, 57, 60, 64], [50, 57, 62, 66, 69], [47, 54, 59, 62, 66]];
  const LCHORDS = [[36, 43, 46, 51], [34, 41, 46, 49], [37, 44, 47, 52], [35, 42, 45, 50]];
  const BSCALE = [72, 74, 76, 78, 79, 81, 83, 84, 86, 88];
  const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  let NB;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // D dorian-ish progression with a lifted IV and a suspended close
  const CHORDS = [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [43, 50, 55, 59, 62], [46, 53, 57, 62, 64]];
  const SCALE = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81];
  function init(offlineSeconds) {
    if (started) return; started = true;
    ctx = offlineSeconds ? new OfflineAudioContext(2, Math.ceil(48000 * offlineSeconds), 48000) : new (window.AudioContext || window.webkitAudioContext)();
    NB = noiseBuf();
    master = ctx.createGain(); master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination); outNode = comp;
    music = ctx.createGain(); music.gain.value = 0.32; music.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.7; sfx.connect(master);
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.55; verb.connect(vg).connect(master);
    // wind bed
    const wn = ctx.createBufferSource(); wn.buffer = NB; wn.loop = true;
    windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 400; windF.Q.value = 0.6;
    windG = ctx.createGain(); windG.gain.value = 0.02;
    wn.connect(windF).connect(windG).connect(master); wn.start();
  }
  function env(g, t, a, peak, d, sustain = 0) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + a + d); }
  function tone(f, type, t, a, peak, d, dest = sfx, send = 0.2, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune;
    const g = ctx.createGain(); env(g, t, a, peak, d);
    o.connect(g).connect(dest); if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(verb); }
    o.start(t); o.stop(t + a + d + 0.1); return o;
  }
  function noise(t, dur, f0, f1, peak, type = 'bandpass', q = 1, send = 0.1) {
    const n = ctx.createBufferSource(); n.buffer = NB; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, 0.01, peak, dur);
    n.connect(f).connect(g).connect(sfx); if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(verb); }
    n.start(t, Math.random()); n.stop(t + dur + 0.1);
  }
  function pad(chord, t, dur, night) {
    for (const m of chord.slice(0, 4)) {
      for (const det of [-7, 6]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m - (night ? 12 : 0)); o.detune.value = det;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = night ? 500 : 900; f.Q.value = 0.4;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.018, t + 2.5); g.gain.linearRampToValueAtTime(0.0001, t + dur + 2.5);
        o.connect(f).connect(g).connect(music); const s = ctx.createGain(); s.gain.value = 0.6; g.connect(s).connect(verb);
        o.start(t); o.stop(t + dur + 3);
      }
    }
  }
  function pluck(m, t, vel = 1) { // a soft piano-like voice
    const f = mtof(m);
    tone(f, 'triangle', t, 0.005, 0.07 * vel, 2.2, music, 0.5);
    tone(f * 2, 'sine', t, 0.005, 0.025 * vel, 1.2, music, 0.5);
    tone(f * 3.01, 'sine', t, 0.003, 0.008 * vel, 0.6, music, 0.4);
  }
  return {
    start() { init(); if (ctx.state === 'suspended') ctx.resume(); },
    // offline rendering for trailers: schedule everything against a virtual clock, then render faster than real time
    startOffline(seconds) { if (ctx && ctx.close) ctx.close(); started = false; init(seconds); vt = 0; },
    setTime(t) { vt = t; },
    renderOffline() { return ctx.startRendering(); },
    tick(dt, night, speed, height, inCombat) {
      if (!started) return;
      const t = now();
      combat += ((inCombat ? 1 : 0) - combat) * Math.min(1, dt * 0.8);
      windG.gain.setTargetAtTime(0.012 + clamp(speed / 14) * 0.05 + clamp(height / 200) * 0.05, t, 0.3);
      windF.frequency.setTargetAtTime(300 + speed * 40 + height * 2, t, 0.3);
      chordT -= dt; noteT -= dt;
      const bl = mood === 'bliss', lm = mood === 'limbo';
      if (chordT <= 0) { const CH = lm ? LCHORDS : bl ? BCHORDS : CHORDS; chordT = lm ? 16 : bl ? 12 : 9; pad(CH[chordI % CH.length], t, chordT, bl || lm || night > 0.5); chordI++; }
      if (lm && noteT <= 0) { noteT = rr(1.5, 1.8); [0, 0.28].forEach(d => { const o = tone(58, 'sine', t + d, 0.01, 0.18, 0.35, music, 0); o.frequency.exponentialRampToValueAtTime(38, t + d + 0.3); }); if (Math.random() < 0.3) { const m = pick([63, 66, 70, 73]); const o = tone(mtof(m), 'sine', t + 0.5, 1.2, 0.025, 3.5, music, 0.9); o.frequency.exponentialRampToValueAtTime(mtof(m - 1), t + 4); } }
      if (bl && noteT <= 0) { noteT = rr(0.9, 2.6); if (Math.random() < 0.8) { const m = pick(BSCALE); tone(mtof(m), 'sine', t, 0.004, 0.05, 2.6, music, 0.9); tone(mtof(m) * 2.01, 'sine', t, 0.004, 0.012, 1.2, music, 0.9); } }
      if (noteT <= 0) {
        noteT = combat > 0.5 ? rr(0.18, 0.4) : rr(0.6, 2.2) * (night > 0.5 ? 1.5 : 1);
        if (Math.random() < 0.75) { const ch = CHORDS[(chordI + 5) % CHORDS.length]; const pool = SCALE.filter(n => ch.some(c => (n - c) % 12 === 0) || Math.random() < 0.3); pluck(pick(pool) + (night > 0.5 ? -12 : 0), t, combat > 0.5 ? 0.6 : 1); }
      }
      if (combat > 0.3) { drumT -= dt; if (drumT <= 0) { drumT = 0.48; const o = ctx.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25); const g = ctx.createGain(); env(g, t, 0.005, 0.25 * combat, 0.3); o.connect(g).connect(music); o.start(t); o.stop(t + 0.4); if (Math.random() < 0.4) noise(t + 0.24, 0.08, 4000, 2000, 0.05 * combat, 'highpass'); } }
    },
    step(sprint) { if (!started) return; noise(now(), 0.07, sprint ? 900 : 600, 200, sprint ? 0.07 : 0.045, 'lowpass', 1, 0); },
    whoosh(v = 0.5) { if (!started) return; noise(now(), 0.28, 400, 2400, 0.12 * v, 'bandpass', 1.4, 0.1); },
    swing(c) { if (!started) return; const t = now(); noise(t, 0.22, 600 + c * 300, 3500, 0.14, 'bandpass', 2, 0.15); tone(880 + c * 220, 'sine', t + 0.05, 0.01, 0.03, 0.3); },
    hit(crit) { if (!started) return; const t = now(); tone(crit ? 90 : 120, 'sine', t, 0.002, 0.4, 0.18, sfx, 0); noise(t, 0.12, 2500, 400, 0.2, 'bandpass', 1, 0.2); if (crit) tone(1760, 'triangle', t, 0.002, 0.08, 0.5); },
    cast() { if (!started) return; const t = now(); const o = tone(400, 'sine', t, 0.01, 0.12, 0.45); o.frequency.exponentialRampToValueAtTime(1400, t + 0.3); [1320, 1760, 2200].forEach((f, i) => tone(f, 'sine', t + i * 0.04, 0.005, 0.03, 0.5, sfx, 0.5)); },
    fizzle() { if (!started) return; noise(now(), 0.15, 300, 200, 0.06, 'lowpass'); },
    hurt() { if (!started) return; const t = now(); tone(70, 'sine', t, 0.003, 0.45, 0.3, sfx, 0); noise(t, 0.2, 800, 200, 0.15, 'lowpass'); },
    kill(elite) { if (!started) return; const t = now(); noise(t, elite ? 1.2 : 0.6, 1500, 100, 0.12, 'bandpass', 1, 0.4); [0, 7, 12].forEach((s, i) => tone(mtof(74 + s), 'sine', t + i * 0.06, 0.005, 0.04, 0.6, sfx, 0.5)); },
    collect() { if (!started) return; const t = now(); [76, 81, 86, 88].forEach((m, i) => tone(mtof(m), 'triangle', t + i * 0.06, 0.005, 0.06, 0.5, sfx, 0.5)); },
    chest() { if (!started) return; const t = now(); noise(t, 0.3, 300, 900, 0.1, 'lowpass'); [62, 69, 74, 78, 81, 86].forEach((m, i) => tone(mtof(m), 'triangle', t + 0.2 + i * 0.07, 0.005, 0.06, 0.9, sfx, 0.6)); },
    waystone() { if (!started) return; const t = now(); [38, 45, 50, 57, 62, 66, 69].forEach((m, i) => { const o = ctx.createOscillator(); o.type = i < 2 ? 'sawtooth' : 'sine'; o.frequency.value = mtof(m); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.8 + i * 0.15); g.gain.linearRampToValueAtTime(0.0001, t + 5); const f = ctx.createBiquadFilter(); f.frequency.value = 2000; o.connect(f).connect(g).connect(sfx); const s = ctx.createGain(); s.gain.value = 0.8; g.connect(s).connect(verb); o.start(t); o.stop(t + 5.2); }); },
    travel() { if (!started) return; const t = now(); noise(t, 1.2, 200, 6000, 0.12, 'bandpass', 2, 0.6); },
    complete() { if (!started) return; const t = now(); [62, 66, 69, 74].forEach((m, i) => tone(mtof(m), 'triangle', t + i * 0.12, 0.01, 0.07, 1.2, sfx, 0.6)); },
    accept() { if (!started) return; const t = now(); noise(t, 0.12, 1500, 800, 0.08, 'bandpass'); tone(mtof(74), 'triangle', t + 0.05, 0.005, 0.05, 0.4); },
    bell() { if (!started) return; const t = now(); [1, 2.76, 5.4, 8.93].forEach((h, i) => tone(196 * h, 'sine', t, 0.002, 0.12 / (i + 1), 3.5 - i * 0.6, sfx, 0.7)); },
    rankUp() { if (!started) return; const t = now(); [50, 57, 62, 66, 69, 74, 78].forEach((m, i) => tone(mtof(m), 'triangle', t + i * 0.09, 0.01, 0.06, 1.6, sfx, 0.7)); },
    forge() { if (!started) return; const t = now(); [0, 0.25, 0.5].forEach(d => { tone(1800, 'triangle', t + d, 0.001, 0.12, 0.6, sfx, 0.4); noise(t + d, 0.1, 5000, 2000, 0.1, 'highpass'); }); },
    perfect() { if (!started) return; const t = now(); const o = tone(2400, 'sine', t, 0.005, 0.1, 1.2, sfx, 0.8); o.frequency.exponentialRampToValueAtTime(600, t + 1); noise(t, 0.5, 8000, 1000, 0.05, 'highpass', 1, 0.6); },
    death() { if (!started) return; const t = now(); [62, 58, 55, 50].forEach((m, i) => tone(mtof(m), 'triangle', t + i * 0.35, 0.02, 0.06, 1.8, sfx, 0.7)); },
    gift() { this.collect(); },
    greet(race) { if (!started) return; const t = now(); const base = { human: 72, cervari: 79, mossborn: 55, tidefolk: 84 }[race] || 72; [0, 4, 2].forEach((s, i) => tone(mtof(base + s), race === 'mossborn' ? 'square' : 'sine', t + i * 0.11, 0.01, 0.03, 0.25, sfx, 0.3)); },
    aggro() { if (!started) return; const t = now(); noise(t, 0.5, 200, 80, 0.08, 'lowpass', 1, 0.3); },
    windup(elite) { if (!started) return; const t = now(); const o = tone(elite ? 60 : 180, 'sawtooth', t, 0.3, 0.05, 0.4, sfx, 0.2); o.frequency.linearRampToValueAtTime(elite ? 120 : 360, t + 0.6); },
    slam() { if (!started) return; const t = now(); tone(45, 'sine', t, 0.002, 0.7, 0.8, sfx, 0.3); noise(t, 0.8, 600, 60, 0.3, 'lowpass', 1, 0.4); },
    roar() { if (!started) return; noise(now(), 0.6, 300, 120, 0.15, 'bandpass', 3, 0.3); },
    orb() { if (!started) return; const t = now(); const o = tone(900, 'sine', t, 0.01, 0.05, 0.4); o.frequency.exponentialRampToValueAtTime(300, t + 0.4); },
    whale(v) { if (!started || v <= 0) return; const t = now(); for (const [m, d] of [[38, 0], [45, 1.6]]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(mtof(m), t + d); o.frequency.linearRampToValueAtTime(mtof(m + 5), t + d + 1.2); o.frequency.linearRampToValueAtTime(mtof(m + 2), t + d + 2.6); const lfo = ctx.createOscillator(); lfo.frequency.value = 5; const lg = ctx.createGain(); lg.gain.value = 3; lfo.connect(lg).connect(o.frequency); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + d); g.gain.linearRampToValueAtTime(0.09 * v, t + d + 0.6); g.gain.linearRampToValueAtTime(0.0001, t + d + 2.8); o.connect(g).connect(music); const s = ctx.createGain(); s.gain.value = 1.2; g.connect(s).connect(verb); o.start(t + d); lfo.start(t + d); o.stop(t + d + 3); lfo.stop(t + d + 3); } },
    boing() { if (!started) return; const t = now(); const o = tone(180, 'sine', t, 0.005, 0.25, 0.45, sfx, 0.3); o.frequency.exponentialRampToValueAtTime(520, t + 0.25); },
    splash(s = 1) { if (!started) return; const t = now(); noise(t, 0.5 * s + 0.2, 1800, 300, 0.18 * Math.min(1.5, s), 'lowpass', 0.8, 0.3); noise(t + 0.05, 0.3, 4000, 1500, 0.06, 'highpass'); },
    drink() { if (!started) return; const t = now(); for (let i = 0; i < 4; i++) { const o = tone(300 + i * 60, 'sine', t + i * 0.12, 0.01, 0.06, 0.12); o.frequency.exponentialRampToValueAtTime(600 + i * 80, t + i * 0.12 + 0.1); } [72, 79, 84].forEach((m, i) => tone(mtof(m), 'triangle', t + 0.5 + i * 0.08, 0.005, 0.05, 0.6, sfx, 0.5)); },
    mount(type) { if (!started) return; const t = now(); if (type === 'stag') noise(t, 0.4, 600, 200, 0.1, 'bandpass', 2, 0.2); else if (type === 'ray') { const o = tone(500, 'sine', t, 0.05, 0.06, 0.8, sfx, 0.6); o.frequency.linearRampToValueAtTime(800, t + 0.6); } else { const o = tone(150, 'sine', t, 0.05, 0.1, 1.0, sfx, 0.6); o.frequency.linearRampToValueAtTime(260, t + 0.8); } },
    whistle() { if (!started) return; const t = now(); const o = tone(1400, 'sine', t, 0.02, 0.07, 0.6, sfx, 0.4); o.frequency.setValueAtTime(1400, t); o.frequency.linearRampToValueAtTime(2100, t + 0.15); o.frequency.linearRampToValueAtTime(1600, t + 0.4); },
    hoof() { if (!started) return; noise(now(), 0.06, 500, 150, 0.08, 'lowpass', 1, 0); },
    coin() { if (!started) return; const t = now(); tone(2200, 'triangle', t, 0.002, 0.06, 0.25); tone(2900, 'triangle', t + 0.07, 0.002, 0.05, 0.3); },
    captureStream() { const d = ctx.createMediaStreamDestination(); outNode.connect(d); return d.stream; },
    boom(v = 1) { if (!started) return; const t = now(); const o = tone(70, 'sine', t, 0.005, 0.6 * v, 1.6, sfx, 0.5); o.frequency.exponentialRampToValueAtTime(32, t + 1.2); noise(t, 1.2, 900, 60, 0.22 * v, 'lowpass', 0.7, 0.6); },
    riser(d = 2) { if (!started) return; const t = now(); noise(t, d, 200, 7000, 0.07, 'bandpass', 3, 0.5); const o = tone(220, 'sawtooth', t, d * 0.9, 0.025, 0.3, sfx, 0.6); o.frequency.exponentialRampToValueAtTime(880, t + d); },
    ui() { if (!started) return; noise(now(), 0.08, 2000, 1200, 0.04, 'bandpass'); },
    setMood(m) { mood = m; chordT = 0; },
    glyph(i) { if (!started) return; const t = now(); const m = [60, 62, 64, 67, 69, 72][i] || 64; tone(mtof(m), 'triangle', t, 0.005, 0.07, 0.7, sfx, 0.8); tone(mtof(m + 12), 'sine', t, 0.005, 0.03, 0.9, sfx, 0.6); },
    zap() { if (!started) return; const t = now(); noise(t, 0.35, 4000, 600, 0.16, 'bandpass', 2, 0.05); tone(110, 'sawtooth', t, 0.005, 0.05, 0.3, sfx, 0.4); },
    gust(v) { if (!started || v <= 0) return; noise(now(), 0.7, 300 + v * 500, 120, 0.12 * v, 'lowpass', 1, 0.3); },
    tornadoHorn() { if (!started) return; const t = now(); [36, 37, 43].forEach((m, i) => { const o = tone(mtof(m), 'sawtooth', t + i * 0.15, 1.2, 0.09, 4, sfx, 0.7); o.frequency.exponentialRampToValueAtTime(mtof(m - 5), t + 4); }); noise(t, 4, 400, 100, 0.2, 'lowpass', 1, 1.5); },
    grind() { if (!started) return; const t = now(); noise(t, 0.45, 180, 900, 0.12, 'bandpass', 3, 0.2); tone(55, 'square', t, 0.02, 0.03, 0.4, sfx, 0.2); },
    doorOpen() { if (!started) return; const t = now(); noise(t, 3.4, 120, 300, 0.22, 'lowpass', 1, 1.2); [48, 55, 60, 64, 67, 72].forEach((m, i) => tone(mtof(m), 'triangle', t + 1 + i * 0.25, 0.02, 0.05, 2.5, sfx, 0.9)); },
    relic(i) { if (!started) return; const t = now(); const base = [62, 67, 72][i] || 67; [0, 4, 7, 11, 14].forEach((s, k) => tone(mtof(base + s), 'sine', t + k * 0.12, 0.005, 0.06, 2.2, sfx, 0.9)); tone(mtof(base - 12), 'triangle', t, 0.05, 0.05, 2.5, sfx, 0.6); },
    riftWarn(l) { if (!started) return; const t = now(); [0, 6].forEach((s, i) => tone(mtof(50 + s - l), 'sawtooth', t + i * 0.02, 0.05, 0.05 + l * 0.02, 1.6, sfx, 0.6)); noise(t, 1.2, 200, 80, 0.08 * l, 'lowpass', 1, 0.5); },
    limboFall() { if (!started) return; const t = now(); const o = tone(220, 'sawtooth', t, 0.05, 0.12, 4, sfx, 0.8); o.frequency.exponentialRampToValueAtTime(25, t + 4); noise(t, 4, 2000, 60, 0.25, 'lowpass', 1, 1.5); [69, 68, 66, 63, 61, 58].forEach((m, i) => tone(mtof(m), 'sine', t + 0.6 + i * 0.35, 0.02, 0.05, 2.2, sfx, 0.9)); },
    limboWrap() { if (!started) return; const t = now(); noise(t, 0.9, 3000, 200, 0.1, 'bandpass', 1.2, 0.6); const o = tone(300, 'sine', t, 0.01, 0.06, 0.9, sfx, 0.8); o.frequency.exponentialRampToValueAtTime(60, t + 0.9); },
    lostSigh() { if (!started) return; const t = now(); noise(t, 1.6, 500, 300, 0.05, 'bandpass', 2, 0.8); [63, 62].forEach((m, i) => tone(mtof(m), 'triangle', t + i * 0.5, 0.2, 0.03, 1.4, sfx, 0.7)); },
    portal() { if (!started) return; const t = now(); noise(t, 1.6, 120, 3000, 0.16, 'bandpass', 1.5, 0.8); const o = tone(90, 'sawtooth', t, 0.4, 0.06, 1.4, sfx, 0.7); o.frequency.exponentialRampToValueAtTime(30, t + 1.6); [88, 84, 81, 76, 72, 69].forEach((m, i) => tone(mtof(m), 'sine', t + 0.2 + i * 0.09, 0.005, 0.05, 1.4, sfx, 0.9)); },
    bloom() { if (!started) return; const t = now(); noise(t, 2.4, 200, 5000, 0.08, 'bandpass', 1, 0.8); [60, 64, 67, 71, 74, 78, 79, 83, 86].forEach((m, i) => tone(mtof(m), 'triangle', t + i * 0.1, 0.01, 0.06, 2.2, sfx, 0.9)); },
    chirp(kind) { if (!started) return; const t = now();
      if (kind === 'hare') [96, 100].forEach((m, i) => { const o = tone(mtof(m), 'sine', t + i * 0.07, 0.003, 0.05, 0.08, sfx, 0.2); o.frequency.exponentialRampToValueAtTime(mtof(m + 5), t + i * 0.07 + 0.06); });
      else if (kind === 'fox') [84, 91].forEach((m, i) => { const o = tone(mtof(m), 'triangle', t + i * 0.12, 0.005, 0.06, 0.14, sfx, 0.3); o.frequency.exponentialRampToValueAtTime(mtof(m - 4), t + i * 0.12 + 0.12); });
      else { const o = tone(mtof(57), 'sawtooth', t, 0.04, 0.035, 0.5, sfx, 0.3); const l = ctx.createOscillator(); l.frequency.value = 9; const lg = ctx.createGain(); lg.gain.value = 9; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + 0.6); } },
    harvest() { if (!started) return; const t = now(); noise(t, 0.22, 2500, 700, 0.07, 'bandpass', 1.2, 0.1); [79, 83].forEach((m, i) => tone(mtof(m), 'triangle', t + 0.12 + i * 0.07, 0.005, 0.04, 0.4, sfx, 0.4)); },
    merge(ok) { if (!started) return; const t = now(); for (let i = 0; i < 5; i++) { const o = tone(200 + i * 70, 'sine', t + i * 0.06, 0.01, 0.04, 0.1); o.frequency.exponentialRampToValueAtTime(500 + i * 90, t + i * 0.06 + 0.08); } if (ok) [74, 81, 86, 90].forEach((m, i) => tone(mtof(m), 'triangle', t + 0.35 + i * 0.08, 0.005, 0.06, 1.0, sfx, 0.6)); },
    wisp(i) { if (!started) return; const t = now(); const m = BSCALE[i % BSCALE.length]; tone(mtof(m), 'sine', t, 0.003, 0.07, 1.4, sfx, 0.9); tone(mtof(m + 7), 'sine', t + 0.06, 0.003, 0.03, 1.0, sfx, 0.9); },
  };
})();
