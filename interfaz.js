// interfaz.js - v28: PANTALLA PRINCIPAL en HTML ("TECA · TINTA VIVA").
// Lee el estado del motor (C/wasm) en cada cuadro y manda acciones que hacen lo mismo que las teclas
// y toques de antes. Los editores, menus y ventanas los sigue dibujando el motor en el canvas de encima.
'use strict';
window.D4AUI = (() => {
const $ = (id) => document.getElementById(id);
const K = { ESC: 1, BACK: 14, Y: 21, U: 22, I: 23, O: 24, ENTER: 28, F: 33, G: 34, H: 35, J: 36, L: 38, T: 20, Z: 44, B: 48, N: 49, M: 50,
  INSERT: 110, END: 107, FXR_CH: 200, TR_PLAY: 209, TR_STOP: 210, CH_DEL: 213, TR_PAUSE: 214, SG_PLAY: 215, SG_PAUSE: 216,
  PT_PLAY: 218, PT_PAUSE: 219, PT_STOP: 220, SG_PANEL: 221 };
let W = null, api = null, S = null, ready = false;
const dec = new TextDecoder(), enc = new TextEncoder();
const mem8 = () => new Uint8Array(W.memory.buffer);
const str = (i) => { const p = W.web_str(i), m = mem8(); let e = p; while (m[e]) e++; return dec.decode(m.subarray(p, e)); };
function act(op, a = 0, b = 0, c = 0) { api.wake(); W.web_act(op, a, b, c); api.step(); }
function keyDown(code, ctrl = 0) { act(1, code, 1, ctrl); }
function keyUp(code, ctrl = 0) { act(1, code, 0, ctrl); }
function tap(code, ctrl = 0) { keyDown(code, ctrl); keyUp(code, ctrl); }
// arrastre en coordenadas de la app (el telefono vertical gira la app 90 grados)
function appDelta(dx, dy) { return api.rotated() ? [dy, -dx] : [dx, dy]; }
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const setTxt = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } };
const setCls = (e, c, on) => { on = !!on; if (e['_c' + c] !== on) { e['_c' + c] = on; e.classList.toggle(c, on); } };
function hold(e, down, up) {          // boton de mantener (pads, ROLL, TAPE STOP): varios dedos a la vez
  e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); try { e.setPointerCapture(ev.pointerId); } catch (x) {} e._p = ev.pointerId; down(ev); });
  const u = (ev) => { if (e._p !== ev.pointerId) return; e._p = null; up(ev); };
  e.addEventListener('pointerup', u); e.addEventListener('pointercancel', u); e.addEventListener('lostpointercapture', u);
}
function click(e, fn) { e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); }); e.addEventListener('click', (ev) => { ev.preventDefault(); fn(ev); }); }

// ---------------------------------------------------------------- iconos
const I = {
  play: '<svg viewBox="0 0 16 16"><path d="M4 2.5v11l9.5-5.5z"/></svg>',
  pausa: '<svg viewBox="0 0 16 16"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/></svg>',
  stop: '<svg viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="1.2"/></svg>',
  rec: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.2"/></svg>',
  inicio: '<svg viewBox="0 0 16 16"><path d="M3 2.5h2v11H3zM14 2.5v11L5.5 8z"/></svg>',
  menu: '<svg viewBox="0 0 16 16"><path d="M2 3.5h12v1.8H2zM2 7.1h12v1.8H2zM2 10.7h12v1.8H2z"/></svg>',
  basura: '<svg viewBox="0 0 16 16"><path d="M3 4h10l-1 10H4zM6 2h4v1.4H6zM2 3h12v1.3H2z"/></svg>',
  fx: '<svg viewBox="0 0 16 16"><path d="M3 1v14M8 1v14M13 1v14" stroke="currentColor" stroke-width="1.6"/><rect x="1.5" y="9" width="3" height="2.4"/><rect x="6.5" y="4" width="3" height="2.4"/><rect x="11.5" y="10.5" width="3" height="2.4"/></svg>',
  gate: '<svg viewBox="0 0 16 16"><path d="M1 12h3V4h8v8h3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  loop: '<svg viewBox="0 0 16 16"><path d="M3 6.5A3.5 3.5 0 0 1 6.5 3H12M13 9.5A3.5 3.5 0 0 1 9.5 13H4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 0.8l3 2.2-3 2.2zM5 10.8l-3 2.2 3 2.2z"/></svg>',
  rev: '<svg viewBox="0 0 16 16"><path d="M13 2.5v11L4 8z"/><rect x="2" y="2.5" width="2" height="11"/></svg>',
  roll: '<svg viewBox="0 0 16 16"><rect x="1" y="4" width="2" height="9"/><rect x="5" y="6" width="2" height="7"/><rect x="9" y="8" width="2" height="5"/><rect x="13" y="10" width="2" height="3"/></svg>',
  editar: '<svg viewBox="0 0 16 16"><path d="M2 14l1-4 7.5-7.5 3 3L6 13z"/></svg>',
};
const H = {   // herramientas de abajo (trazo)
  seq: '<svg viewBox="0 0 16 16"><circle cx="3" cy="4" r=".9"/><circle cx="8" cy="4" r=".9"/><circle cx="13" cy="4" r=".9"/><circle cx="3" cy="9" r=".9"/><circle cx="8" cy="9" r=".9"/><circle cx="13" cy="9" r=".9"/><path d="M2 13.5h12"/></svg>',
  sample: '<svg viewBox="0 0 16 16"><rect x="5.5" y="1.5" width="5" height="8" rx="2.5"/><path d="M3 8a5 5 0 0 0 10 0M8 13v2"/></svg>',
  resample: '<svg viewBox="0 0 16 16"><path d="M2 8h1.5M5 4v8M8 2v12M11 5v6M13.5 8H14"/></svg>',
  canal: '<svg viewBox="0 0 16 16"><path d="M2 8h9M8 4.5 11.5 8 8 11.5M14 3v10"/></svg>',
  fx: '<svg viewBox="0 0 16 16"><path d="M3 2v12M8 2v12M13 2v12"/><path d="M1.5 9.5h3M6.5 5h3M11.5 11h3" stroke-width="2.4"/></svg>',
  mix: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2.4"/></svg>',
  undo: '<svg viewBox="0 0 16 16"><path d="M5 3 2 6l3 3"/><path d="M2.5 6H10a4 4 0 0 1 0 8H6"/></svg>',
};
// glifo segun el tipo de sonido (por el nombre)
function glyph(name, inst) {
  const n = (name || '').toUpperCase();
  if (inst && name && !/VAC/.test(n)) return '<svg class="ico" viewBox="0 0 18 18"><path d="M2 3h14v12H2zM6 3v12M10 3v12M14 3v12"/><path d="M4.6 3v6.5M8.6 3v6.5M12.2 3v6.5" stroke-width="2.6"/></svg>';
  const c = (s) => '<svg class="ico" viewBox="0 0 18 18">' + s + '</svg>';
  if (/BOMB|KICK|BD\b|BOOM/.test(n)) return c('<circle cx="9" cy="9" r="7"/><circle cx="9" cy="9" r="2" fill="#eef2f6"/>');
  if (/CAJA|SNARE|SD\b/.test(n)) return c('<circle cx="9" cy="9" r="7"/><path d="M4.5 4.5l9 9M13.5 4.5l-9 9"/>');
  if (/808|SUB|BAJO|BASS|REESE/.test(n)) return c('<path d="M1.5 10c2-6 4-6 5 0s3 6 5 0 3-6 5 0"/>');
  if (/HAT|HH|CRASH|RIDE|PLATO|CYM|OPEN/.test(n)) return c('<path d="M9 2.5l7 12.5H2z"/>');
  if (/PALM|CLAP|SNAP/.test(n)) return c('<path d="M5 2.5v13M9 2.5v13M13 2.5v13"/>');
  if (/RIM|SHAK|PERC|CONGA|BONG|COWB|CLAV|GUIR|MARAC/.test(n)) return c('<path d="M9 1.5l7.5 7.5L9 16.5 1.5 9z"/>');
  if (/TOM/.test(n)) return c('<circle cx="9" cy="9" r="7"/><circle cx="9" cy="9" r="3.5"/>');
  if (/VOX|VOZ|VOC|EY|YEAH/.test(n)) return c('<path d="M1.5 9s3-5 7.5-5 7.5 5 7.5 5-3 5-7.5 5-7.5-5-7.5-5z"/><circle cx="9" cy="9" r="2"/>');
  if (/SCRATCH|FX|VINIL|NOISE|RUIDO/.test(n)) return c('<path d="M9 9m-1.5 0a1.5 1.5 0 1 1 3 0a3.5 3.5 0 1 1-7 0a5.5 5.5 0 1 1 11 0"/>');
  if (/PIAN|KEY|PAD|STR|SYN|ORG|GUIT|NOTA|[A-G]#?\d/.test(n)) return c('<path d="M3 2v14M7.5 2v14M12 2v14M3 2h12v14H3z"/>');
  return c('<circle cx="9" cy="9" r="2.2" fill="#eef2f6"/><circle cx="9" cy="9" r="7"/>');
}

// ---------------------------------------------------------------- construccion
const PADKEY = ['Z', 'X', 'C', 'V', 'A', 'S', 'D', 'F', 'Q', 'W', 'E', 'R', '1', '2', '3', '4'];
const pads = [];
const FX_TABS = [
  { id: 'A', nom: 'MEZCLA', k: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ f: i })) },
  { id: 'B', nom: 'MASTER', k: [8, 9, 10, 11, 12, 13, 14, 15].map((i) => ({ f: i })) },
  { id: 'C', nom: 'ESTÉREO', k: [{ e: 0 }, { e: 1 }, { e: 2 }, { e: 3 }, { sw: 1 }, { e: 4 }, { stop: 1 }, { lim: 1 }] },
];
const FNAME = ['PITCH', 'FILTRO', 'DELAY', 'LO-FI', 'LOOPER', 'PISTA', 'PADS', 'BPM', 'REVERB', 'COMP', 'GRAVES', 'AGUDOS', 'FLANGER', 'VINILO', 'DRIVE', 'STUTTER'];
const FMIN = [-12, -10, 0, 0, 0, 0, 0, 60, 0, 0, -10, -10, 0, 0, 0, 0], FMAX = [12, 10, 10, 10, 4, 10, 10, 200, 10, 10, 10, 10, 10, 10, 10, 4];
const FDEF = [0, 0, 0, 0, 0, 9, 9, 95, 0, 0, 0, 0, 0, 0, 0, 0];
const ESN = ['CHORUS', 'PHASER', 'PING-PONG', 'GATER', 'TAPE STOP'];
const ROLLN = ['1/16', '1/8', '1/32', '1/16T', '1/32T'];
let fxTab = 'A', knobs = [];

function build() {
  const ui = $('ui');
  ui.innerHTML = `
  <svg width="0" height="0" style="position:absolute"><defs>
    <radialGradient id="g-cromo" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#e3e8ee"/><stop offset=".7" stop-color="#939ca8"/><stop offset="1" stop-color="#4f5762"/></radialGradient>
  </defs></svg>
  <img id="esc-tl" class="escuadra" src="img/escuadra-tl.webp" alt="">
  <img id="esc-br" class="escuadra" src="img/escuadra-br.webp" alt="">
  <div id="arriba">
    <div id="marca"><img id="titulo" src="img/titulo.webp" alt="D-BRAYE999"><button id="sesion" title="Sesiones: guardar / abrir">sesión · <b>sin nombre</b></button></div>
    <div class="esferas">
      <button class="esfera" id="t-inicio" title="Al inicio del patrón">${I.inicio}</button>
      <button class="esfera play" id="t-play" title="PLAY / PAUSA del patrón">${I.play}</button>
      <button class="esfera" id="t-stop" title="STOP">${I.stop}</button>
      <button class="esfera rec" id="t-rec" title="REC: grabar el patrón">${I.rec}</button>
    </div>
    <div class="vidrio-chico" id="reloj"><span><span class="hms">00:00:00</span><span class="ms">.000</span></span><span class="comp">COMPÁS<br><b class="c">1 · 1/4</b></span></div>
    <div class="vidrio-chico" id="bpm" title="Arrastra arriba / abajo para cambiar el tempo"><span class="n">95</span><span class="u">BPM<br><span class="sw"></span></span>
      <span class="chips"><button class="mini" id="b-metro" title="Metrónomo al grabar">METRO</button><button class="mini" id="b-tap" title="Tap tempo: toca al ritmo">TAP</button></span></div>
    <div class="vidrio-chico" id="vu" title="Salida master: pico L/R, limitador y sonoridad (LUFS de los últimos 3 s)"><span class="b"><i id="vu-l"></i></span><span class="b"><i id="vu-r"></i></span><span class="lim" id="vu-lim"></span><span id="vu-lufs"><b id="lufs">−∞</b>LUFS</span></div>
    <button class="esfera" id="b-menu" title="MENÚ">${I.menu}</button>
  </div>
  <div class="vidrio" id="monitor">
    <div class="cab"><h2>MONITOR</h2><span class="tabs" id="mon-modo"><button data-m="0" title="Lo que suena en la salida master, en vivo">VIVO</button><button data-m="1" title="La onda del pad elegido: toca la onda para oírla desde ahí">PAD</button></span><span class="info" id="mon-info"></span>
      <span class="der"><button class="redondo" id="z-menos" title="Alejar">−</button><span class="zoomx" id="z-x">x1</span><button class="redondo" id="z-mas" title="Acercar">+</button></span></div>
    <div id="onda"><canvas></canvas></div>
    <div id="vista"><canvas></canvas><div class="ventana"></div></div>
    <div id="modos">
      <button class="chip" id="m-gate" title="GATE: suena mientras lo mantienes">${I.gate}GATE</button>
      <button class="chip" id="m-loop" title="LOOP: repite el sonido">${I.loop}LOOP</button>
      <button class="chip" id="m-rev" title="REVERSA">${I.rev}REV</button>
      <button class="chip" id="m-roll" title="ROLL / NOTE REPEAT: mantén y toca un pad">${I.roll}ROLL</button>
      <button class="chip" id="m-div" title="Velocidad del ROLL">1/16</button>
      <button class="chip" id="m-edit" title="Opciones y editor del pad">${I.editar}PAD</button>
    </div>
  </div>
  <div class="vidrio" id="fx">
    <div class="cab"><h2>FX</h2><span class="tabs" id="fx-tabs"></span><span class="der"><span class="info" id="fx-info"></span></span></div>
    <div id="perillas"></div>
    <div id="canales" hidden></div>
  </div>
  <div id="bancos">
    <button class="banco" data-b="0">KIT</button><button class="banco" data-b="1">SAMPLER</button><button class="banco" data-b="2">INSTRUMENTO</button>
    <button id="cancion" class="vacia" title="Canción: tocar abre su panel"><span class="nota">♪</span><span class="nom">Sin canción · toca para elegir</span><span class="t"></span></button>
    <span class="kit" id="kit-nom"></span>
  </div>
  <div id="pads"></div>
  <div id="patron">
    <div id="pt-info"><h2>PATRÓN</h2><div id="pt-sub"></div></div>
    <div id="pt-nav"><button id="pt-izq" title="Compás anterior">‹</button><span id="pt-pag">1/2</span><button id="pt-der" title="Compás siguiente">›</button></div>
    <div id="pasos"></div>
    <div id="herr"></div>
  </div>`;
  // pads: arriba 13-16, abajo 1-4 (como el teclado y las MPC)
  const box = $('pads');
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const n = (3 - r) * 4 + c;
    const p = el('button', 'pad');
    p.innerHTML = `<span class="g"></span><span class="num">${n + 1}</span><span class="modo"></span><canvas></canvas><span class="nom"></span><span class="tecla">${PADKEY[n]}</span><span class="mas"><span>+</span>CARGAR</span>`;
    p._n = n; p._cv = p.querySelector('canvas'); p._nom = p.querySelector('.nom'); p._g = p.querySelector('.g'); p._modo = p.querySelector('.modo');
    hold(p, () => act(2, n, 1), () => act(2, n, 0));
    pads[n] = p; box.appendChild(p);
  }
  // pasos (4 grupos de 4)
  const ps = $('pasos'); pasos.length = 0;
  for (let gq = 0; gq < 4; gq++) { const gdiv = el('div', 'grupo'); for (let k = 0; k < 4; k++) { const b = el('button', 'paso'); const i = gq * 4 + k; b._i = i; click(b, () => act(7, page * 16 + i)); gdiv.appendChild(b); pasos.push(b); } ps.appendChild(gdiv); }
  // herramientas
  const tools = [
    ['seq', 'SEQ', 'Editor de secuencia (steps)', () => tap(K.BACK)],
    ['sample', 'SAMPLE', 'SAMPLE: 1 compás de la canción al pad', () => tap(K.N)],
    ['resample', 'RESAMPLE', 'RESAMPLE: graba lo que suena en el pad', () => tap(K.M)],
    ['canal', 'A CANAL', 'BOUNCE del patrón a un canal', () => tap(K.J)],
    ['fx', 'FX PATRÓN', 'Rack de FX del patrón', () => tap(K.F, 1)],
    ['mix', 'REC MIX', 'Grabar la mezcla (WAV)', () => tap(K.ENTER)],
    ['undo', 'UNDO', 'Deshacer', () => tap(K.Z, 1)],
  ];
  const hb = $('herr');
  for (const [id, nom, tit, fn] of tools) { const b = el('button', 'herr', H[id] + '<span>' + nom + '</span>'); b.id = 'h-' + id; b.title = tit; b._lab = b.querySelector('span'); click(b, fn); hb.appendChild(b); }
  // FX: pestanas
  const tabs = $('fx-tabs');
  for (const t of [...FX_TABS.map((x) => [x.id, x.nom]), ['CH', 'CANALES']]) {
    const b = el('button', '', t[1]); b.dataset.t = t[0];
    click(b, () => setTab(t[0])); tabs.appendChild(b);
  }
  buildCanales();
  setTab('A', true);
  // arriba
  click($('sesion'), () => act(14));
  click($('cancion'), (ev) => { if (S && S[19]) tap(K.SG_PANEL); else tap(K.L); });
  click($('t-inicio'), () => { const on = S && S[4]; tap(K.PT_STOP); if (on) tap(K.PT_PLAY); });
  click($('t-play'), () => { if (S && S[4]) tap(K.PT_PAUSE); else tap(K.PT_PLAY); });
  click($('t-stop'), () => tap(K.PT_STOP));
  click($('t-rec'), () => tap(K.O));
  click($('b-menu'), () => tap(K.ESC));
  click($('b-metro'), () => tap(K.I));
  click($('b-tap'), () => tap(K.U));
  dragValue($('bpm'), () => S[104 + 7], (v) => act(3, 7, v), 60, 200, 1.6);
  // monitor
  click($('m-gate'), () => tap(K.G)); click($('m-loop'), () => tap(K.T)); click($('m-rev'), () => tap(K.B));
  hold($('m-roll'), () => keyDown(K.H), () => keyUp(K.H));
  click($('m-div'), () => act(10, ((S ? S[24] : 0) + 1) % 5));
  click($('m-edit'), () => tap(K.Y));
  click($('z-mas'), () => { setMonMode(1); setZoom(zoom * 2); }); click($('z-menos'), () => { setMonMode(1); setZoom(zoom / 2); });
  const vista = $('vista');
  const vmove = (ev) => { const r = vista.getBoundingClientRect(); const rot = api.rotated(); const f = rot ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width; vs = Math.max(0, Math.min(1 - 1 / zoom, f - 0.5 / zoom)); follow = false; };
  vista.addEventListener('pointerdown', (ev) => { if (monMode === 0) return; ev.preventDefault(); vista.setPointerCapture(ev.pointerId); vista._d = 1; vmove(ev); });
  vista.addEventListener('pointermove', (ev) => { if (vista._d) vmove(ev); });
  vista.addEventListener('pointerup', () => { vista._d = 0; });
  $('onda').addEventListener('dblclick', () => { if (monMode === 1) tap(K.Y); });
  document.querySelectorAll('#mon-modo button').forEach((b) => click(b, () => setMonMode(+b.dataset.m)));
  setMonMode(+(localStorage.getItem('d4a-mon') || 0));
  // PAD: tocar / arrastrar sobre la onda = oir el pad desde ese punto
  const onda = $('onda'); let scrubT = 0;
  const scrub = (ev, force) => {
    if (monMode !== 1 || !S || !S[126]) return;
    const r = onda.getBoundingClientRect(), rot = api.rotated();
    const f = Math.max(0, Math.min(0.999, rot ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width));
    const now = performance.now(); if (!force && now - scrubT < 70) return; scrubT = now;
    act(16, S[2], Math.floor((vs + f / zoom) * 1000)); api.wake();
  };
  onda.addEventListener('pointerdown', (ev) => { if (monMode !== 1) return; ev.preventDefault(); onda.setPointerCapture(ev.pointerId); onda._d = 1; follow = false; scrub(ev, 1); });
  onda.addEventListener('pointermove', (ev) => { if (onda._d) scrub(ev, 0); });
  onda.addEventListener('pointerup', () => { onda._d = 0; follow = true; });
  // bancos (doble toque = lista para cambiar kit / instrumento)
  document.querySelectorAll('.banco').forEach((b) => {
    let last = 0;
    click(b, () => { const now = performance.now(), bb = +b.dataset.b; const dbl = now - last < 450 && S && S[1] === bb; last = now; act(4, bb, dbl ? 1 : 0); });
  });
  click($('pt-izq'), () => { page = Math.max(0, page - 1); pageHold = performance.now(); });
  click($('pt-der'), () => { page = Math.min(Math.max(0, (S ? S[7] : 16) / 16 - 1), page + 1); pageHold = performance.now(); });
}
const pasos = [];
let page = 0, pageHold = 0;

// valor que se arrastra (perillas, BPM): arriba sube. pxu = pixeles por unidad
function dragValue(e, get, set, mn, mx, pxu) {
  let y0 = 0, x0 = 0, v0 = 0, on = false, lastTap = 0;
  e.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest && ev.target.closest('.mini')) return;
    ev.preventDefault(); e.setPointerCapture(ev.pointerId); on = true; x0 = ev.clientX; y0 = ev.clientY; v0 = get();
    const now = performance.now(); if (now - lastTap < 320 && e._def != null) { set(e._def); on = false; } lastTap = now;
    if (e._sel) e._sel();
  });
  e.addEventListener('pointermove', (ev) => {
    if (!on) return;
    const sc = $('ui')._s || 1;
    const [, dy] = appDelta((ev.clientX - x0) / sc, (ev.clientY - y0) / sc);
    let v = Math.round(v0 - dy / pxu); v = Math.max(mn, Math.min(mx, v));
    if (v !== get()) set(v);
  });
  const end = () => { on = false; };
  e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
  e.addEventListener('wheel', (ev) => { ev.preventDefault(); const v = Math.max(mn, Math.min(mx, get() + (ev.deltaY < 0 ? 1 : -1))); set(v); }, { passive: false });
}

function knobSvg() {
  return '<svg viewBox="-22 -22 44 44"><path class="arco0" d=""/><path class="arco" d=""/><circle class="cap" r="13.5"/><line class="aguja" x1="0" y1="-4" x2="0" y2="-11"/></svg>';
}
const arcPt = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
function arcPath(a0, a1, r) {
  if (Math.abs(a1 - a0) < 0.001) return '';
  const [x0, y0] = arcPt(a0, r), [x1, y1] = arcPt(a1, r);
  const big = Math.abs(a1 - a0) > Math.PI ? 1 : 0, sw = a1 > a0 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${big} ${sw} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
const A0 = -2.35, A1 = 2.35;
function setTab(t, force) {
  if (t === 'CH') { if (S && !S[16]) tap(K.INSERT); }
  else if (S && S[16]) tap(K.INSERT);
  if (fxTab === t && !force) return;
  fxTab = t;
  document.querySelectorAll('#fx-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  $('perillas').hidden = t === 'CH'; $('canales').hidden = t !== 'CH';
  if (t === 'CH') return;
  const box = $('perillas'); box.innerHTML = ''; knobs = [];
  for (const d of FX_TABS.find((x) => x.id === t).k) {
    const k = el('div', 'perilla'); k._d = d;
    if (d.stop) {
      k.classList.add('boton'); k.innerHTML = '<div class="bola">STOP</div><span class="nom">TAPE</span><span class="val">mantener</span>';
      hold(k, () => act(11, 1), () => act(11, 0));
    } else if (d.lim) {
      k.innerHTML = '<svg viewBox="-22 -22 44 44"><path class="arco0" d=""/><path class="arco" d=""/><text x="0" y="4" text-anchor="middle" font-size="9" fill="#eef2f6" font-family="ui-monospace,monospace" class="gr">0.0</text></svg><span class="nom">LIMITADOR</span><span class="val">dB</span>';
      k.style.cursor = 'default';
    } else {
      k.innerHTML = knobSvg() + '<span class="nom"></span><span class="val"></span>';
      let mn, mx, get, set, def, name;
      if (d.f != null) { mn = FMIN[d.f]; mx = FMAX[d.f]; get = () => S[104 + d.f]; set = (v) => act(3, d.f, v); def = FDEF[d.f]; name = FNAME[d.f]; k._sel = () => {}; }
      else if (d.e != null) { mn = 0; mx = 10; get = () => S[120 + d.e]; set = (v) => act(8, d.e, v); def = 0; name = d.e === 4 ? 'TAPE' : ESN[d.e]; }
      else if (d.sw) { mn = 0; mx = 50; get = () => S[23]; set = (v) => act(9, v); def = 0; name = 'SWING'; }
      k._mn = mn; k._mx = mx; k._get = get; k._def = def;
      k.querySelector('.nom').textContent = name;
      dragValue(k, get, set, mn, mx, Math.max(1.2, 150 / (mx - mn)));
    }
    k._arc = k.querySelector('.arco'); k._arc0 = k.querySelector('.arco0'); k._needle = k.querySelector('.aguja'); k._val = k.querySelector('.val');
    if (k._arc0) k._arc0.setAttribute('d', arcPath(A0, A1, 18));
    knobs.push(k); box.appendChild(k);
  }
}
function knobText(k) {
  const d = k._d, v = k._get();
  if (d.f != null) return str(27 + d.f);
  if (d.sw) return v ? (50 + v / 2).toFixed(0) + ' %' : 'OFF';
  if (d.e === 4) return (0.15 * (v || 4)).toFixed(2) + ' s';
  return v ? v * 10 + ' %' : 'OFF';
}
function drawKnobs() {
  for (const k of knobs) {
    const d = k._d;
    if (d.lim) { const gr = meter ? meter[2] : 1; const db = gr < 0.9999 ? 20 * Math.log10(gr) : 0; const t = db.toFixed(1); if (k._lt !== t) { k._lt = t; k.querySelector('.gr').textContent = t; k._arc.setAttribute('d', arcPath(A0, A0 + (A1 - A0) * Math.min(1, -db / 12), 18)); } continue; }
    if (d.stop) { setCls(k, 'on', S[25]); continue; }
    const v = k._get(); const key = v + '|' + (d.f != null ? S[17] === d.f : 0);
    if (k._k === key) continue; k._k = key;
    const mn = k._mn, mx = k._mx, f = (v - mn) / (mx - mn || 1), a = A0 + (A1 - A0) * f;
    const from = mn < 0 ? 0 : A0;
    k._arc.setAttribute('d', arcPath(Math.min(from, a), Math.max(from, a), 18));
    setCls(k, 'off', v === (mn < 0 ? 0 : mn) && !(d.f === 5 || d.f === 6 || d.f === 7));
    const [x1, y1] = arcPt(a, 4), [x2, y2] = arcPt(a, 11);
    k._needle.setAttribute('x1', x1.toFixed(2)); k._needle.setAttribute('y1', y1.toFixed(2)); k._needle.setAttribute('x2', x2.toFixed(2)); k._needle.setAttribute('y2', y2.toFixed(2));
    setTxt(k._val, knobText(k));
    setCls(k, 'sel', d.f != null && S[17] === d.f);
  }
}

// ---------------------------------------------------------------- CANALES
let chRows = [], pills = [];
function buildCanales() {
  const box = $('canales');
  box.innerHTML = `<div class="ch-tr"><span class="reloj" id="ch-reloj">00:00:00.000</span>
    <button class="bt fx" id="ch-fx" title="Rack de FX del canal">${I.fx}FX</button>
    <button class="bt" id="ch-play" title="PLAY">${I.play}</button><button class="bt pausa" id="ch-pausa" title="PAUSA">${I.pausa}</button>
    <button class="bt" id="ch-stop" title="STOP">${I.stop}</button><button class="bt rec" id="ch-rec" title="Grabar en el canal elegido">${I.rec}REC</button></div>`;
  click($('ch-fx'), () => tap(K.FXR_CH)); click($('ch-play'), () => tap(K.TR_PLAY)); click($('ch-pausa'), () => tap(K.TR_PAUSE));
  click($('ch-stop'), () => tap(K.TR_STOP)); click($('ch-rec'), () => tap(K.END));
  chRows = [];
  for (let i = 0; i < 6; i++) {
    const r = el('div', 'ch-fila');
    r.innerHTML = `<span class="n">${i + 1}</span><span class="nm"></span><canvas></canvas><span class="tr"></span><span class="ms m">M</span><span class="ms s">S</span>`;
    r._nm = r.querySelector('.nm'); r._cv = r.querySelector('canvas'); r._m = r.querySelector('.m'); r._s = r.querySelector('.s'); r._tr = r.querySelector('.tr');
    r.addEventListener('click', (ev) => {
      if (ev.target === r._m) act(5, i, 1); else if (ev.target === r._s) act(5, i, 2);
      else if (ev.target.closest('.tr') && r._tr.innerHTML) tap(K.CH_DEL); else act(5, i, 0);
    });
    chRows.push(r); box.appendChild(r);
  }
  const pb = el('div', 'ch-past'); pills = [];
  ['VOL', 'FILTRO', 'DELAY', 'LO-FI'].forEach((nm, k) => {
    const p = el('div', 'past', `<i></i><span>${nm}</span><b></b>`); p._i = p.querySelector('i'); p._b = p.querySelector('b');
    const mn = k === 1 ? -10 : 0;
    const setX = (ev) => { const r = p.getBoundingClientRect(); const rot = api.rotated(); const f = rot ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width; const v = Math.round(mn + f * (10 - mn)); act(6, k, Math.max(mn, Math.min(10, v))); };
    p.addEventListener('pointerdown', (ev) => { ev.preventDefault(); p.setPointerCapture(ev.pointerId); p._d = 1; setX(ev); });
    p.addEventListener('pointermove', (ev) => { if (p._d) setX(ev); });
    p.addEventListener('pointerup', () => { p._d = 0; });
    pills.push(p); pb.appendChild(p);
  });
  box.appendChild(pb);
}
function drawCanales() {
  const playing = S[26], paused = S[27];
  setTxt($('ch-reloj'), clock(S[28]));
  setCls($('ch-reloj'), 'on', playing);
  setCls($('ch-play'), 'on', playing); setCls($('ch-pausa'), 'on', paused && !playing);
  setCls($('ch-rec'), 'on', S[30] >= 0); setCls($('ch-fx'), 'on', S[131] & (1 << S[29]));
  for (let i = 0; i < 6; i++) {
    const r = chRows[i], full = (S[129] >> i) & 1, sel = S[29] === i, rec = S[30] === i;
    setCls(r, 'sel', sel); setCls(r, 'lleno', full || rec);
    setTxt(r._nm, rec ? (S[31] ? 'esperando…' : S[32] ? 'cuenta…' : 'REC ' + (S[146] / 1000).toFixed(1) + ' s') : full ? str(21 + i) : 'vacío');
    setCls(r._m, 'on', (S[127] >> i) & 1); setCls(r._s, 'on', (S[128] >> i) & 1);
    const trash = sel && (full || rec) && !S[33];
    if (!!r._trash !== trash) { r._trash = trash; r._tr.innerHTML = trash ? I.basura : ''; }
    // mini onda (64 puntos del motor)
    const cv = r._cv, w = cv.clientWidth, h = cv.clientHeight;
    if (!w) continue;
    const pk = new Uint8Array(W.memory.buffer, W.web_ch_peaks(i), 64);
    const sig = full + '|' + rec + '|' + sel + '|' + ((S[127] >> i) & 1) + '|' + pk.reduce((a, b, j) => a + b * (j + 1), 0);
    if (r._sig === sig) continue; r._sig = sig;
    const dpr = window.devicePixelRatio || 1; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
    g.fillStyle = rec ? '#ff3148' : (S[127] >> i) & 1 ? 'rgba(255,255,255,.18)' : sel ? '#7fc0ff' : 'rgba(230,236,242,.7)';
    if (!full && !rec) { g.fillRect(0, h / 2, w, 1); continue; }
    for (let x = 0; x < 64; x++) { const v = pk[x] / 255 * (h / 2 - 1); g.fillRect(x * w / 64, h / 2 - v, Math.max(1, w / 64 - 0.6), v * 2 + 1); }
  }
  for (let k = 0; k < 4; k++) {
    const v = S[132 + k], mn = k === 1 ? -10 : 0, p = pills[k], f = (v - mn) / (10 - mn);
    const t = k === 0 ? v * 10 + '%' : k === 1 ? (v < 0 ? 'grv ' + -v : v > 0 ? 'agu ' + v : '0') : String(v);
    if (p._v !== v) { p._v = v; if (mn < 0) { const c = 0.5, e = f; p._i.style.left = Math.min(c, e) * 100 + '%'; p._i.style.width = Math.abs(e - c) * 100 + '%'; } else { p._i.style.left = '0'; p._i.style.width = f * 100 + '%'; } setTxt(p._b, t); }
  }
}



// ---------------------------------------------------------------- v28.2: SESIONES (4 ranuras con nombre)
let sesOpen = false;
function sesBuild() {
  const d = el('div', 'hoja', ''); d.id = 'sesiones'; d.hidden = true;
  d.innerHTML = '<div class="hcab"><h2>SESIONES</h2><button class="hx" id="ses-x" title="Cerrar"></button></div>' +
    '<p class="ses-ayuda">Guarda tu proyecto completo (pads, patrón, FX, kit y canales) en una de las 4 ranuras. Toca el nombre para cambiarlo.</p>' +
    '<div id="ses-filas"></div>' +
    '<div class="ses-pie"><button class="chip" id="ses-nueva">NUEVA VACÍA</button><button class="chip" id="ses-auto">AUTOGUARDADO</button><button class="chip" id="ses-otras">OTRAS / RESPALDO</button></div>';
  const capa = el('div', '', ''); capa.id = 'sesdlg'; capa.appendChild(d); $('area').appendChild(capa); capasPlace(lastRect || capRect || { left: 0, top: 0, width: 640, height: 480 }, lastCvw);
  const filas = $('ses-filas');
  for (let i = 0; i < 4; i++) {
    const f = el('div', 'ses-fila', '<span class="ses-n">' + (i + 1) + '</span><input class="ses-nom" maxlength="22" spellcheck="false" placeholder="Ranura ' + (i + 1) + '"><span class="ses-info"></span><button class="chip ses-g">GUARDAR</button><button class="chip ses-a">ABRIR</button>');
    const inp = f.querySelector('input');
    const commit = () => { if (inp.value !== inp._v) { inp._v = inp.value; sendText(inp.value); act(17, i, 2); setTimeout(sesRefresh, 120); } };
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); if (e.key === 'Escape') { inp.value = inp._v; inp.blur(); } });
    inp.addEventListener('blur', commit);
    click(f.querySelector('.ses-g'), () => {
      const sl = sesData[i];
      if (sl && sl.ex && !sl.cur && !f._ok) { f._ok = 1; f.querySelector('.ses-g').textContent = '¿REEMPLAZAR?'; setTimeout(() => { f._ok = 0; sesRefresh(); }, 2500); return; }
      f._ok = 0; sendText(inp.value); inp._v = inp.value; act(17, i, 0); setTimeout(sesRefresh, 150);
    });
    click(f.querySelector('.ses-a'), () => { if (!sesData[i] || !sesData[i].ex) return; act(17, i, 1); sesClose(); });
    filas.appendChild(f);
  }
  click($('ses-x'), sesClose);
  click($('ses-nueva'), () => { const b = $('ses-nueva'); if (!b._ok) { b._ok = 1; b.textContent = '¿SEGURO? (queda respaldo)'; setTimeout(() => { b._ok = 0; b.textContent = 'NUEVA VACÍA'; }, 2500); return; } b._ok = 0; b.textContent = 'NUEVA VACÍA'; act(18, 0); sesClose(); });
  click($('ses-auto'), () => { act(18, 1); setTimeout(sesRefresh, 120); });
  click($('ses-otras'), () => { sesClose(); act(18, 2); });
  window.addEventListener('keydown', (e) => { if (sesOpen && e.key === 'Escape' && e.target.tagName !== 'INPUT') { e.preventDefault(); sesClose(); } }, true);
}
function sendText(t) { const b = enc.encode((t || '').slice(0, 40)); const m = new Uint8Array(W.memory.buffer, W.web_text_buf(), 64); m.fill(0); m.set(b.subarray(0, 62)); }
let sesData = [];
function sesRefresh() {
  if (!sesOpen) return;
  const lines = dec.decode(new Uint8Array(W.memory.buffer, W.web_slots(), 512)).split('\0')[0].split('\n');
  sesData = lines.slice(0, 4).map((l) => { const f = l.split('\t'); return { ex: f[0] === '1', t: f[1] || '', bpm: +f[2] || 0, cur: f[3] === '1' }; });
  const g = (lines[4] || '').split('\t');
  const filas = $('ses-filas').children;
  sesData.forEach((sl, i) => {
    const f = filas[i], inp = f.querySelector('input');
    if (document.activeElement !== inp) { inp.value = sl.t; inp._v = sl.t; }
    f.classList.toggle('actual', sl.cur); f.classList.toggle('vacia', !sl.ex);
    f.querySelector('.ses-info').textContent = sl.cur ? 'ACTUAL' : sl.ex ? (sl.bpm ? sl.bpm + ' BPM' : 'guardada') : 'vacía';
    if (!f._ok) f.querySelector('.ses-g').textContent = 'GUARDAR';
    f.querySelector('.ses-a').disabled = !sl.ex;
  });
  $('ses-auto').textContent = 'AUTOGUARDADO ' + (g[0] === '1' ? 'SÍ' : 'NO');
  $('ses-auto').classList.toggle('on', g[0] === '1');
  if (g[1] === '1') setTimeout(sesRefresh, 300);
}
function sesShow() { sesOpen = true; window.d4aModal = true; $('sesiones').hidden = false; $('velo').classList.add('on'); sesRefresh(); }
function sesClose() { if (!sesOpen) return; const a = document.activeElement; if (a && a.blur) a.blur(); sesOpen = false; window.d4aModal = false; $('sesiones').hidden = true; if (lastOverlay !== 1) $('velo').classList.remove('on'); }

// ---------------------------------------------------------------- v28.1: menus y editores del motor
// El motor dice donde va cada ventana y cada texto; aqui se dibujan con el vidrio y la letra de la
// interfaz. Las zonas de toque siguen siendo las del motor (el canvas transparente queda encima).
let capHash = -1, capRect = null, capCvw = 640, capFont = false;
function capasPlace(rect, cvw) {
  capRect = rect; capCvw = cvw;
  for (const id of ['hojas', 'letras', 'sesdlg']) { const e = $(id); if (!e) continue; e.style.left = rect.left + 'px'; e.style.top = rect.top + 'px'; e.style.width = rect.width + 'px'; e.style.height = rect.height + 'px'; }
  for (const id of ['hojas', 'sesdlg']) { const h = $(id); if (h) h.style.setProperty('--k', rect.width / cvw); }
  capHash = -1;
}
function capasBuild() {
  const area = $('area'), cv = $('pantalla');
  const h = document.createElement('div'); h.id = 'hojas'; area.insertBefore(h, cv);
  const l = document.createElement('canvas'); l.id = 'letras'; area.appendChild(l);
  if (document.fonts && document.fonts.load) document.fonts.load('500 13px "JetBrains Mono"').then(() => { capFont = true; capHash = -1; }).catch(() => {});
}
function capas() {
  if (!W || !W.web_cap || !capRect) return;
  const hash = W.web_cap_hash() >>> 0, cv = $('pantalla'), cvw = cv.width;
  const l = $('letras'), dpr = window.devicePixelRatio || 1;
  const pw = Math.round(capRect.width * dpr), ph = Math.round(capRect.height * dpr);
  if (hash === capHash && l.width === pw && l.height === ph && cvw === capCvw) return;
  capHash = hash; if (cvw !== capCvw) capasPlace(capRect, cvw);
  const txt = dec.decode(new Uint8Array(W.memory.buffer, W.web_cap(), W.web_cap_len()));
  const lines = txt ? txt.split('\n') : [];
  // ventanas
  const hojas = $('hojas'); let k = 0;
  for (const ln of lines) {
    if (ln[0] !== 'P') continue;
    const f = ln.split('\t'), x = +f[1], y = +f[2], w = +f[3], hh = +f[4];
    let d = hojas.children[k];
    if (!d) { d = document.createElement('div'); d.className = 'hoja'; d.innerHTML = '<div class="hcab"><h2></h2><i class="hx"></i></div>'; hojas.appendChild(d); }
    d.hidden = false;
    d.style.left = (x / cvw * 100) + '%'; d.style.top = (y / 480 * 100) + '%'; d.style.width = (w / cvw * 100) + '%'; d.style.height = (hh / 480 * 100) + '%';
    const t = f.slice(5).join(' ').trim().toUpperCase(); const h2 = d.firstChild.firstChild; if (h2.textContent !== t) h2.textContent = t;
    k++;
  }
  for (let i = k; i < hojas.children.length; i++) hojas.children[i].hidden = true;
  // textos
  if (l.width !== pw || l.height !== ph) { l.width = pw; l.height = ph; }
  const g = l.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pw, ph);
  const sk = capRect.width / cvw * dpr; g.setTransform(sk, 0, 0, sk, 0, 0); g.textBaseline = 'alphabetic';
  let lastF = '';
  for (const ln of lines) {
    if (ln[0] !== 'T') continue;
    const a = ln.indexOf('\t'), f = ln.split('\t', 6); const x = +f[1], y = +f[2], w = +f[3], sc = +f[4], c = +f[5];
    let pos = a; for (let i = 0; i < 5; i++) pos = ln.indexOf('\t', pos + 1);
    const s = ln.slice(pos + 1); if (!s.trim()) continue;
    const fnt = (sc > 1 ? '600 ' : '500 ') + (13.2 * sc).toFixed(1) + 'px "JetBrains Mono", ' + 'ui-monospace, Consolas, monospace';
    if (fnt !== lastF) { g.font = fnt; lastF = fnt; }
    g.fillStyle = '#' + (c & 0xffffff).toString(16).padStart(6, '0');
    const mw = g.measureText(s).width;
    if (mw > w + 0.5) { g.save(); g.translate(x, 0); g.scale(w / mw, 1); g.fillText(s, 0, y + 12 * sc); g.restore(); }
    else g.fillText(s, x + (w - mw) / 2 * 0, y + 12 * sc);
  }
}

// ---------------------------------------------------------------- MONITOR (onda del pad elegido)
let zoom = 1, vs = 0, follow = true, meter = null;
function setZoom(z) { const c = vs + 0.5 / zoom; zoom = Math.max(1, Math.min(32, z)); vs = Math.max(0, Math.min(1 - 1 / zoom, c - 0.5 / zoom)); follow = true; }
function waveColor(b) {   // brillo espectral: graves azul profundo -> agudos turquesa claro
  const t = Math.min(1, b / 170);
  const a = [38, 96, 255], m = [46, 200, 230], z = [170, 255, 240];
  const c = t < 0.5 ? a.map((x, i) => x + (m[i] - x) * t * 2) : m.map((x, i) => x + (z[i] - x) * (t - 0.5) * 2);
  return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
}
function fitCanvas(cv) { const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); } return [w, h, dpr]; }
function drawWave(g, w, h, data, n, alpha) {
  const mid = h / 2;
  for (let x = 0; x < n; x++) {
    const v = data[2 * x] / 255 * (mid - 2); if (v < 0.5) continue;
    g.fillStyle = waveColor(data[2 * x + 1]); g.globalAlpha = alpha;
    g.fillRect(x * w / n, mid - v, Math.max(1, w / n - (n < w / 2 ? 1 : 0.3)), v * 2);
  }
  g.globalAlpha = 1;
}
let monSig = '', vistaSig = '', monMode = 0, specPk = null, specBuf = null;
function setMonMode(m) {
  monMode = m ? 1 : 0; try { localStorage.setItem('d4a-mon', monMode); } catch (e) {}
  document.querySelectorAll('#mon-modo button').forEach((b) => b.classList.toggle('on', +b.dataset.m === monMode));
  $('monitor').classList.toggle('vivo', monMode === 0); monSig = ''; vistaSig = '';
}
// VIVO: onda de la salida master barriendo 2 compases (o el loop de los canales) + espectro
function drawLive(cv, w, h, dpr, g, recording) {
  const n = 512, buf = new Uint8Array(W.memory.buffer, W.web_live(), n * 3), col = W.web_live_col();
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  // rejilla de tiempos
  const bpm = S[3] || 95, loop = S[26] && S[141] ? S[141] : 0;
  const beats = loop ? Math.max(1, Math.round(loop / (60000 / bpm))) : 8;
  const every = beats > 32 ? 8 : beats > 16 ? 4 : 1;
  g.font = '9px ui-monospace,monospace'; g.textBaseline = 'top';
  for (let b = 0; b < beats; b++) {
    const x = b / beats * w;
    g.fillStyle = b % 4 === 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.07)'; g.fillRect(x, 12, 1, h - 12);
    if (b % every === 0) { g.fillStyle = b % 4 === 0 ? 'rgba(220,230,240,.75)' : 'rgba(220,230,240,.4)'; g.fillText(b % 4 === 0 ? String(b / 4 + 1) : (Math.floor(b / 4) + 1) + '.' + (b % 4 + 1), x + 2, 1); }
  }
  // pasos del patron debajo (los golpes del pad elegido)
  const mid = 6 + (h - 6) / 2, amp = (h - 6) / 2 - 3;
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, mid, w, 1);
  const cw = w / n;
  for (let x = 0; x < n; x++) {
    const v = buf[x] / 255; if (v < 0.004) continue;
    const a = Math.pow(v, 0.8) * amp;
    // lo que esta delante del cabezal es la vuelta anterior: mas tenue
    const d = col >= 0 ? (col - x + n) % n : 0, age = d / n;
    g.globalAlpha = 1 - age * 0.62;
    g.fillStyle = buf[2 * n + x] ? (age < 0.04 ? '#ff8090' : '#ff3148') : waveColor(buf[n + x]);
    g.fillRect(x * cw, mid - a, Math.max(1, cw - 0.25), a * 2);
  }
  g.globalAlpha = 1;
  if (col >= 0) {   // cabezal
    const x = col / n * w, c = recording ? '#ff3148' : '#2f8cff';
    const gr = g.createLinearGradient(x - 26, 0, x, 0); gr.addColorStop(0, 'rgba(47,140,255,0)'); gr.addColorStop(1, recording ? 'rgba(255,49,72,.22)' : 'rgba(47,140,255,.22)');
    g.fillStyle = gr; g.fillRect(x - 26, 12, 26, h - 12);
    g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 8; g.fillRect(x, 0, 2, h); g.shadowBlur = 0;
  }
  // espectro (vista de abajo)
  const vc = $('vista').firstChild, [vw, vh, vd] = fitCanvas(vc), vg = vc.getContext('2d');
  vg.setTransform(vd, 0, 0, vd, 0, 0); vg.clearRect(0, 0, vw, vh);
  const an = window.d4aAnalyser, NB = Math.max(24, Math.min(96, Math.round(vw / 5)));
  if (!specPk || specPk.length !== NB) specPk = new Float32Array(NB);
  if (an) {
    if (!specBuf || specBuf.length !== an.frequencyBinCount) specBuf = new Uint8Array(an.frequencyBinCount);
    an.getByteFrequencyData(specBuf);
    const sr = an.context.sampleRate, nb = specBuf.length, f0 = 30, f1 = Math.min(18000, sr / 2);
    for (let i = 0; i < NB; i++) {
      const fa = f0 * Math.pow(f1 / f0, i / NB), fb = f0 * Math.pow(f1 / f0, (i + 1) / NB);
      let a = Math.floor(fa / (sr / 2) * nb), b = Math.max(a + 1, Math.ceil(fb / (sr / 2) * nb)), m = 0;
      for (let k = a; k < b && k < nb; k++) if (specBuf[k] > m) m = specBuf[k];
      const v = m / 255, x = i / NB * vw, bw = Math.max(1, vw / NB - 1.2);
      vg.fillStyle = waveColor(i / NB * 200); vg.globalAlpha = 0.35 + 0.65 * v;
      vg.fillRect(x, vh - v * (vh - 2), bw, v * (vh - 2));
      specPk[i] = Math.max(v, specPk[i] - 0.012);
      vg.globalAlpha = 0.9; vg.fillStyle = '#eef2f6'; vg.fillRect(x, vh - specPk[i] * (vh - 2) - 1, bw, 1);
    }
    vg.globalAlpha = 1;
  }
  vistaSig = '';
}
function drawMonitor() {
  const cv = $('onda').firstChild, [w, h, dpr] = fitCanvas(cv);
  const pad = S[2], len = S[126], ptr = S[143], mode = S[140];
  const recording = S[12] >= 0 || S[8] || S[14] || (S[30] >= 0 && !S[31] && !S[32]);
  const g = cv.getContext('2d');
  // info
  let info;
  if (S[12] >= 0) info = 'RESAMPLE · ' + (S[13] / 1000).toFixed(1) + ' s';
  else if (S[8]) info = 'GRABANDO PATRÓN';
  else if (S[9]) info = 'REC ARMADO · esperando el primer golpe';
  else if (S[14]) info = 'GRABANDO LA MEZCLA';
  else if (S[30] >= 0) info = S[31] ? 'CANAL ' + (S[30] + 1) + ': esperando' : S[32] ? 'CANAL ' + (S[30] + 1) + ': cuenta' : 'GRABANDO CANAL ' + (S[30] + 1);
  else info = str(43) + (len ? ' · ' + (len / 48000).toFixed(2) + ' s' : ' · vacío');
  if (monMode === 0 && !(S[12] >= 0 || S[8] || S[9] || S[14] || S[30] >= 0)) info = S[26] ? 'CANALES · loop ' + (S[141] / 1000).toFixed(2) + ' s' : S[4] ? 'PATRÓN · paso ' + (S[6] + 1) + '/' + S[7] : 'salida master · ' + (S[3] || 95) + ' BPM';
  setTxt($('mon-info'), info);
  setTxt($('z-x'), 'x' + zoom);
  if (monMode === 0 || recording) { drawLive(cv, w, h, dpr, g, recording); monSig = ''; return; }
  if (recording) {   // osciloscopio en vivo (rojo = grabando)
    const pk = new Uint8Array(W.memory.buffer, W.web_scope(0), 200), rc = new Uint8Array(W.memory.buffer, W.web_scope(1), 200);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const col = S[139];
    for (let x = 0; x < 200; x++) { const v = pk[x] / 127 * (h / 2 - 3); if (!v) continue; g.fillStyle = x === col ? '#fff' : rc[x] ? '#ff3148' : '#7fc0ff'; g.fillRect(x * w / 200, h / 2 - v, Math.max(1, w / 200 - 0.5), v * 2 + 1); }
    if (col >= 0) { g.fillStyle = '#2f8cff'; g.fillRect(col * w / 200, 0, 1.5, h); }
    monSig = ''; return;
  }
  // seguir el cabezal cuando hay zoom
  const vp = S[125];
  if (zoom > 1 && follow && len && vp < len) { const f = vp / len; if (f < vs || f > vs + 1 / zoom) vs = Math.max(0, Math.min(1 - 1 / zoom, f - 0.1 / zoom)); }
  const cols = Math.max(32, Math.min(400, Math.round(w / 3)));
  const from = Math.floor(vs * len), to = Math.floor((vs + 1 / zoom) * len);
  const sig = [pad, ptr, len, mode, zoom, from, cols, w, h].join('|');
  if (sig !== monSig) {
    monSig = sig;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    // regla de tiempos (compas.tiempo) a partir del tempo
    const beat = S[144] * 4;
    if (len && beat) {
      g.font = '9px ui-monospace,monospace'; g.textBaseline = 'top';
      const b0 = Math.floor(from / beat), b1 = Math.ceil(to / beat);
      const every = Math.max(1, Math.ceil((b1 - b0) / 10));
      for (let b = b0; b <= b1; b++) {
        const x = (b * beat - from) / (to - from) * w; if (x < 0 || x > w) continue;
        g.fillStyle = b % 4 === 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.08)'; g.fillRect(x, 12, 1, h - 12);
        if (b % every === 0) { g.fillStyle = 'rgba(220,230,240,.7)'; g.fillText(b % 4 === 0 ? String(b / 4 + 1) : (Math.floor(b / 4) + 1) + '.' + (b % 4 + 1), x + 2, 1); }
      }
    }
    if (len) { const d = new Uint8Array(W.memory.buffer, W.web_pad_wave(pad, cols, from, to), cols * 2).slice(); g.save(); g.translate(0, 6); drawWave(g, w, h - 6, d, cols, 1); g.restore(); }
    else { g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '12px ' + getComputedStyle(document.body).fontFamily; g.textAlign = 'center'; g.fillText('pad vacío: toca el pad o PAD para cargar un sonido', w / 2, h / 2); g.textAlign = 'left'; }
    cv._bg = g.getImageData(0, 0, cv.width, cv.height);
  } else if (cv._bg) g.putImageData(cv._bg, 0, 0);
  // cabezal (azul) mientras suena
  if (len && vp < len) { const x = (vp / len - vs) * zoom * w; if (x >= 0 && x <= w) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#2f8cff'; g.shadowColor = '#2f8cff'; g.shadowBlur = 6; g.fillRect(x, 0, 2, h); g.shadowBlur = 0; } }
  // vista general
  const vc = $('vista').firstChild, [vw, vh, vd] = fitCanvas(vc);
  const vsig = [pad, ptr, len, mode, vw].join('|');
  if (vsig !== vistaSig) {
    vistaSig = vsig; const vg = vc.getContext('2d'); vg.setTransform(vd, 0, 0, vd, 0, 0); vg.clearRect(0, 0, vw, vh);
    if (len) { const n = Math.max(32, Math.min(512, Math.round(vw))); const d = new Uint8Array(W.memory.buffer, W.web_pad_wave(pad, n, 0, 0), n * 2).slice(); drawWave(vg, vw, vh, d, n, 0.75); }
  }
  const win = $('vista').querySelector('.ventana');
  const L = (vs * 100).toFixed(2) + '%', Wd = (100 / zoom).toFixed(2) + '%';
  if (win._l !== L || win._w !== Wd) { win._l = L; win._w = Wd; win.style.left = L; win.style.width = Wd; }
}

// ---------------------------------------------------------------- pads
function drawPads() {
  const now = S[35];
  for (let n = 0; n < 16; n++) {
    const p = pads[n], len = S[40 + n * 4], ptr = S[41 + n * 4], mode = S[42 + n * 4], since = S[43 + n * 4];
    const name = str(5 + n), empty = !len;
    setCls(p, 'vacio', empty && S[1] === 1);
    setCls(p, 'sel', S[2] === S[1] * 16 + n);
    setCls(p, 'luz', since >= 0 && since < 140);
    const inst = S[1] === 2, wait = inst && empty && window.d4aBgReady && !window.d4aBgReady();
    const shown = wait ? 'cargando…' : name;
    setCls(p, 'espera', wait);
    if (p._name !== shown + inst) { p._name = shown + inst; setTxt(p._nom, shown); p._g.innerHTML = glyph(name, inst); }
    const md = (mode & 1 ? 'G ' : '') + (mode & 2 ? 'L ' : '') + (mode & 4 ? 'R' : '');
    setTxt(p._modo, md.trim());
    const cv = p._cv, w = cv.clientWidth, h = cv.clientHeight;
    const sig = [ptr, len, mode, w, h].join('|');
    if (p._sig === sig || !w) continue;
    p._sig = sig;
    const dpr = window.devicePixelRatio || 1; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
    if (!len) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, h / 2, w, 1); continue; }
    const cols = Math.max(16, Math.min(96, Math.round(w / 2.2)));
    const d = new Uint8Array(W.memory.buffer, W.web_pad_wave(S[1] * 16 + n, cols, 0, 0), cols * 2);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, h / 2, w, 1);
    for (let x = 0; x < cols; x++) { const v = Math.pow(d[2 * x] / 255, 0.7) * (h / 2); if (v < 0.4) continue; g.fillStyle = 'rgba(245,248,252,' + (0.55 + 0.45 * d[2 * x] / 255) + ')'; g.fillRect(x * w / cols, h / 2 - v, Math.max(1, w / cols - 1), v * 2); }
  }
}

// ---------------------------------------------------------------- resto
function clock(ms) {
  ms = Math.max(0, ms | 0); const s = Math.floor(ms / 1000);
  const p = (v, n) => String(v).padStart(n, '0');
  return p(Math.floor(s / 3600), 2) + ':' + p(Math.floor(s / 60) % 60, 2) + ':' + p(s % 60, 2) + '.' + p(ms % 1000, 3);
}
function drawTop() {
  const playing = S[4], paused = S[5], rec = S[8], armed = S[9];
  setCls($('t-play'), 'on', playing);
  const ico = playing ? 'p' : 'l'; const tp = $('t-play'); if (tp._ico !== ico) { tp._ico = ico; tp.innerHTML = playing ? I.pausa : I.play; }
  setCls($('t-rec'), 'on', rec); setCls($('t-rec'), 'armado', armed && !rec);
  const c = clock(S[36]); const r = $('reloj');
  setTxt(r.querySelector('.hms'), c.slice(0, 8)); setTxt(r.querySelector('.ms'), c.slice(8));
  const st = S[6], ns = S[7];
  setTxt(r.querySelector('.c'), (Math.floor(st / 16) + 1) + '/' + Math.max(1, ns / 16) + ' · ' + (Math.floor((st % 16) / 4) + 1) + '/4');
  setCls(r, 'on', playing && !rec); setCls(r, 'grab', rec);
  setTxt($('bpm').querySelector('.n'), String(S[3]));
  setTxt($('bpm').querySelector('.sw'), S[23] ? 'SW ' + (50 + S[23] / 2).toFixed(0) + '%' : '');
  setCls($('b-metro'), 'on', S[11]);
  const ses = str(3); const se = $('sesion'); if (se._s !== ses) { se._s = ses; se.innerHTML = 'sesión · <b></b>'; se.querySelector('b').textContent = ses || 'sin nombre'; }
  const cn = $('cancion'), ds = S[19], title = str(0);
  setCls(cn, 'vacia', !ds);
  setTxt(cn.querySelector('.nom'), ds ? title : 'Sin canción · toca para elegir');
  setTxt(cn.querySelector('.t'), ds ? clock(S[21]).slice(3, 8) + ' / ' + clock(S[22]).slice(3, 8) + (S[20] ? '  ▶' : '') : '');
  // medidores
  meter = new Float32Array(W.memory.buffer, W.web_meter(), 5);
  const db = (x) => (x > 1e-5 ? 20 * Math.log10(x) : -96);
  const hL = Math.max(0, Math.min(1, (db(meter[0]) + 48) / 48)), hR = Math.max(0, Math.min(1, (db(meter[1]) + 48) / 48));
  $('vu-l').style.height = (hL * 100).toFixed(1) + '%'; $('vu-r').style.height = (hR * 100).toFixed(1) + '%';
  setCls($('vu-lim'), 'on', meter[2] < 0.985);
  const lu = meter[3] > 1e-9 ? -0.691 + 10 * Math.log10(meter[3]) : -Infinity;
  setTxt($('lufs'), lu > -70 ? lu.toFixed(1) : '−∞');
}
function drawBottom() {
  const pad = S[2], ns = S[7], playing = S[4] || S[8];
  if (playing && performance.now() - pageHold > 2500) page = Math.floor(S[6] / 16);
  const maxp = Math.max(1, ns / 16); if (page >= maxp) page = maxp - 1;
  setTxt($('pt-pag'), (page + 1) + '/' + maxp);
  setTxt($('pt-sub'), str(43) + ' · ' + maxp + ' comp.');
  const st = new Uint8Array(W.memory.buffer, W.web_pad_steps(pad, page * 16, 16), 16);
  for (let i = 0; i < 16; i++) {
    const b = pasos[i]; setCls(b, 'on', st[i] === 1); setCls(b, 'fuera', st[i] === 2);
    setCls(b, 'cab', (S[4] || S[8]) && S[6] === page * 16 + i);
  }
  setCls($('h-resample'), 'on', S[12] >= 0);
  setCls($('h-mix'), 'on', S[14]); setCls($('h-mix'), 'off', S[16]);
  setCls($('h-fx'), 'on', S[137]); setCls($('h-fx'), 'turq', 1);
  const u = S[18]; setTxt($('h-undo')._lab, u ? 'UNDO ' + u : 'UNDO');
  // modos del pad
  const m = S[140];
  setCls($('m-gate'), 'on', m & 1); setCls($('m-loop'), 'on', m & 2); setCls($('m-rev'), 'on', m & 4);
  setCls($('m-roll'), 'on', S[15] >= 0); setCls($('m-roll'), 'azul', 1);
  setTxt($('m-div'), ROLLN[S[24]] || '1/16');
  // bancos
  document.querySelectorAll('.banco').forEach((b) => setCls(b, 'on', +b.dataset.b === S[1]));
  const ib = document.querySelector('.banco[data-b="2"]'); setTxt(ib, S[34] ? str(2) : 'INSTRUMENTO');
  const kn = $('kit-nom'); const kt = S[1] === 0 ? 'Kit · ' + str(1) : S[1] === 1 ? 'Sampler · tus muestras' : S[34] ? 'Instrumento · ' + str(2) : 'Instrumento';
  setTxt(kn, kt);
  // pestana CANALES segun el motor (tambien con la tecla Insert)
  if (S[16] && fxTab !== 'CH') setTab('CH'); else if (!S[16] && fxTab === 'CH') setTab('A');
}

// ---------------------------------------------------------------- tamano y cuadro
let lastOverlay = -1;
let lastRect = null, lastCvw = 640;
function place(rect, sx) {    // rect del canvas (px css dentro de #area); sx = ancho en pixeles del motor
  lastRect = rect; lastCvw = sx; if ($('hojas')) capasPlace(rect, sx);
  const esc = $('escena'), ui = $('ui');
  esc.style.left = rect.left + 'px'; esc.style.top = rect.top + 'px'; esc.style.width = rect.width + 'px'; esc.style.height = rect.height + 'px';
  const Wd = Math.round(sx * 1.25), s = rect.height / 600;
  ui.style.setProperty('--W', Wd + 'px'); ui.style.setProperty('--L', Math.round(Wd * 0.37) + 'px');
  ui.style.transform = 'scale(' + s + ')'; ui._s = s;
  ui.classList.toggle('estrecho', Wd < 960);
  monSig = ''; vistaSig = ''; pads.forEach((p) => (p._sig = '')); chRows.forEach((r) => (r._sig = ''));
}
function frame() {
  if (!ready) return;
  S = new Int32Array(W.memory.buffer, W.web_ui_state(), 256);
  const ov = S[0];
  if (ov !== lastOverlay) {
    lastOverlay = ov;
    $('escena').hidden = ov === 2;
    $('velo').classList.toggle('on', ov === 1 || sesOpen);
    $('pantalla').classList.toggle('libre', ov === 0);
  }
  if (ov === 2) return;
  if (S[147]) sesShow();
  drawTop(); drawMonitor(); drawPads(); drawBottom(); drawKnobs();
  if (fxTab === 'CH') drawCanales();
}
function loop() { try { frame(); } catch (e) { console.error(e); } requestAnimationFrame(loop); }
return {
  capas,
  init(w, a) { W = w; api = a; build(); capasBuild(); sesBuild(); if (lastRect) capasPlace(lastRect, lastCvw); ready = true; W.web_skin(1); requestAnimationFrame(loop); },
  place,
};
})();
