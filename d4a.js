// d4a.js - VERSION WEB de D-BRAYE999. Carga d4a.wasm (el mismo programa en C de Windows y Android)
// y le da: disco en memoria (+ IndexedDB para lo que guardas), pantalla, sonido, teclado, raton,
// toques, control (gamepad) e importacion / descarga de audios.
'use strict';
(() => {
const VERSION = '28.2';                    // cambia en cada version: el navegador no usa archivos viejos
const ROOT = '/mnt/sdcard';
const KEEP = ROOT + '/';                 // lo que se guarda en el navegador (menos .tmp)
const $ = (id) => document.getElementById(id);
const enc = new TextEncoder(), dec = new TextDecoder();
let W = null, mem = null;               // exports del wasm y su memoria
const u8 = () => new Uint8Array(mem.buffer);
const cstr = (p) => { const m = u8(); let e = p; while (m[e]) e++; return dec.decode(m.subarray(p, e)); };

// ------------------------------------------------------------------ disco en memoria
const files = new Map();                 // ruta -> {d: Uint8Array, n: largo}
const dirs = new Set(['/', '/mnt', ROOT, '/tmp']);
const fds = new Map(); let nextFd = 3;
const norm = (p) => { p = p.replace(/\/+/g, '/'); if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1); return p; };
const parent = (p) => { const i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); };
function mkdirs(p) { const parts = p.split('/'); let cur = ''; for (let i = 1; i < parts.length; i++) { cur += '/' + parts[i]; if (!dirs.has(cur)) { dirs.add(cur); persistDir(cur); } } }
const keep = (p) => p.startsWith(KEEP) && !p.includes('/.tmp');

// ------------------------------------------------------------------ IndexedDB
let db = null;
function idb() {
  return new Promise((res) => {
    if (!window.indexedDB) return res(null);
    const r = indexedDB.open('d-braye999', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('f');
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  });
}
function tx(fn) { if (!db) return; try { const t = db.transaction('f', 'readwrite'); fn(t.objectStore('f')); } catch (e) { console.warn(e); } }
function persistFile(p) { if (!keep(p)) return; const f = files.get(p); if (!f) return; const d = f.d.slice(0, f.n); tx((s) => s.put(d, p)); }
function persistDir(p) { if (keep(p)) tx((s) => s.put('dir', p)); }
function unpersist(p) { if (keep(p)) tx((s) => s.delete(p)); }
function restore() {
  return new Promise((res) => {
    if (!db) return res(0);
    let n = 0;
    const r = db.transaction('f').objectStore('f').openCursor();
    r.onsuccess = () => {
      const c = r.result; if (!c) return res(n);
      const p = c.key, v = c.value;
      if (v === 'dir') dirs.add(p); else { files.set(p, { d: new Uint8Array(v), n: v.byteLength, own: 1 }); mkdirsQuiet(parent(p)); n++; }
      c.continue();
    };
    r.onerror = () => res(n);
  });
}
function mkdirsQuiet(p) { const parts = p.split('/'); let cur = ''; for (let i = 1; i < parts.length; i++) { cur += '/' + parts[i]; dirs.add(cur); } }

// ------------------------------------------------------------------ llamadas del sistema (desde C)
const SO_CREAT_TRUNC = 0x1000, SO_DIRECTORY = 0x2000;
const recentSongs = [];
const env = {
  js_open(pp, flags) {
    const p = norm(cstr(pp));
    if (dirs.has(p)) {
      const names = [];
      const pre = p === '/' ? '/' : p + '/';
      for (const d of dirs) if (d.startsWith(pre) && d.length > pre.length && !d.slice(pre.length).includes('/')) names.push([d.slice(pre.length), 4]);
      for (const f of files.keys()) if (f.startsWith(pre) && !f.slice(pre.length).includes('/')) names.push([f.slice(pre.length), 8]);
      fds.set(nextFd, { dir: names, i: 0 });
      return nextFd++;
    }
    if (flags & SO_DIRECTORY) return -1;
    let f = files.get(p);
    if (f && !f.d && !(flags & SO_CREAT_TRUNC)) { pendingHit(p); return -1; }   // instrumento que aun se descarga
    if (flags & SO_CREAT_TRUNC) {
      if (!dirs.has(parent(p))) mkdirs(parent(p));
      f = { d: new Uint8Array(4096), n: 0 }; files.set(p, f);
    } else if (!f) return -1;
    fds.set(nextFd, { p, f, pos: 0, w: (flags & 3) !== 0 || (flags & SO_CREAT_TRUNC) !== 0, dirty: (flags & SO_CREAT_TRUNC) !== 0 });
    return nextFd++;
  },
  js_read(fd, b, n) {
    const o = fds.get(fd); if (!o || !o.f) return -1;
    const k = Math.max(0, Math.min(n, o.f.n - o.pos));
    u8().set(o.f.d.subarray(o.pos, o.pos + k), b); o.pos += k; return k;
  },
  js_write(fd, b, n) {
    const o = fds.get(fd); if (!o || !o.f) return -1;
    if (fd === 1 || fd === 2) return n;
    const f = o.f, need = o.pos + n;
    if (need > f.d.length) { let c = f.d.length * 2; while (c < need) c *= 2; const d = new Uint8Array(c); d.set(f.d.subarray(0, f.n)); f.d = d; }
    f.d.set(u8().subarray(b, b + n), o.pos); o.pos += n; if (o.pos > f.n) f.n = o.pos; o.dirty = true;
    return n;
  },
  js_close(fd) {
    const o = fds.get(fd); if (!o) return -1; fds.delete(fd);
    if (o.f && o.dirty) {
      persistFile(o.p);
      if (/\/(canciones|grabaciones)\/[^/]+\.wav$/i.test(o.p)) songReady(o.p);
    }
    return 0;
  },
  js_lseek(fd, off, wh) {
    const o = fds.get(fd); if (!o || !o.f) return -1;
    const np = wh === 0 ? off : wh === 1 ? o.pos + off : o.f.n + off;
    if (np < 0) return -1; o.pos = np; return np;
  },
  js_getdents(fd, b, n) {
    const o = fds.get(fd); if (!o || !o.dir) return -1;
    const m = u8(), dv = new DataView(mem.buffer); let used = 0;
    while (o.i < o.dir.length) {
      const [name, type] = o.dir[o.i], nb = enc.encode(name), rl = (19 + nb.length + 1 + 7) & ~7;
      if (used + rl > n) break;
      const at = b + used;
      dv.setUint32(at, o.i + 1, true); dv.setUint32(at + 4, 0, true); dv.setUint32(at + 8, o.i + 2, true); dv.setUint32(at + 12, 0, true);
      dv.setUint16(at + 16, rl, true); m[at + 18] = type; m.set(nb, at + 19); m.fill(0, at + 19 + nb.length, at + rl);
      used += rl; o.i++;
    }
    return used;
  },
  js_mkdir(pp) { const p = norm(cstr(pp)); if (dirs.has(p) || files.has(p)) return -17; if (!dirs.has(parent(p))) return -2; dirs.add(p); persistDir(p); return 0; },
  js_unlink(pp) { const p = norm(cstr(pp)); if (!files.has(p)) return -2; files.delete(p); unpersist(p); return 0; },
  js_rename(ap, bp) {
    const a = norm(cstr(ap)), b = norm(cstr(bp));
    if (files.has(a)) { const f = files.get(a); files.delete(a); unpersist(a); files.set(b, f); persistFile(b); return 0; }
    if (!dirs.has(a)) return -1;
    const pre = a + '/';
    for (const d of [...dirs]) if (d === a || d.startsWith(pre)) { dirs.delete(d); unpersist(d); const nd = b + d.slice(a.length); dirs.add(nd); persistDir(nd); }
    for (const [k, f] of [...files]) if (k.startsWith(pre)) { files.delete(k); unpersist(k); const nk = b + k.slice(a.length); files.set(nk, f); persistFile(nk); }
    return 0;
  },
  js_stat(pp) { const p = norm(cstr(pp)); return dirs.has(p) ? 0o40755 : files.has(p) ? 0o100644 : -1; },
  js_now: () => performance.now(),
  js_quit() { quit(); },
  js_open_url(p) { const u = cstr(p); if (/^https:\/\//.test(u)) window.open(u, '_blank', 'noopener'); },
  js_present(px, w, h) {
    if (cv.width !== w) { cv.width = w; cv.height = h; img = null; fit(); }
    if (!img) img = new ImageData(w, h);
    img.data.set(new Uint8Array(mem.buffer, px, w * h * 4));
    g.putImageData(img, 0, 0);
    if (window.D4AUI && D4AUI.capas) D4AUI.capas();      // v28.1: textos y ventanas de menus/editores
  },
  js_audio_room: () => (audioQueued() < TARGET ? 512 : 0),
  js_audio_latency: () => audioQueued() + outLat(),
  js_audio_write(s, frames) {
    const b = new Int16Array(frames * 2); b.set(new Int16Array(mem.buffer, s, frames * 2));
    if (cap) cap.push(b.slice());
    if (!ac || ac.state !== 'running') return;          // sin permiso de sonido todavia: se descarta
    sent += frames;
    if (node) node.port.postMessage(b, [b.buffer]); else if (spq) { spq.push(b); spQueued += frames; }
  },
};

// ------------------------------------------------------------------ pantalla
const cv = $('pantalla'), g = cv.getContext('2d', { alpha: true });   // v28: transparente donde esta la interfaz HTML
let img = null;
// v26.5: telefono en vertical: la app se gira 90 grados (se usa con el telefono de lado, aunque tenga
// bloqueada la rotacion). En tablets y computadoras no se gira.
const coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
let rotated = false;
function layout() {
  const app = $('app'), vw = window.innerWidth, vh = window.innerHeight;
  const rot = coarse.matches && vh > vw && vw < 700;
  rotated = rot;
  app.classList.toggle('girado', rot);
  if (rot) { app.style.width = vh + 'px'; app.style.height = vw + 'px'; app.style.transform = 'translateX(' + vw + 'px) rotate(90deg)'; }
  else { app.style.width = ''; app.style.height = ''; app.style.transform = ''; }
}
function fit() {
  layout();
  const area = $('area'), aw = area.clientWidth, ah = area.clientHeight;
  if (W) W.web_size(aw, ah);
  const s = Math.min(aw / cv.width, ah / cv.height);
  const w = Math.floor(cv.width * s), h = Math.floor(cv.height * s), l = Math.floor((aw - w) / 2), t = Math.floor((ah - h) / 2);
  cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.style.left = l + 'px'; cv.style.top = t + 'px';
  if (window.D4AUI) D4AUI.place({ left: l, top: t, width: w, height: h }, cv.width);   // v28: la interfaz HTML va en el mismo lugar
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);

// ------------------------------------------------------------------ sonido
const TARGET = 4096;                     // ~85 ms en cola: sin cortes aunque el navegador se atrase un poco
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let ac = null, node = null, sent = 0, wq = 0, wgot = 0, spq = null, spQueued = 0;
function audioQueued() { if (!ac || ac.state !== 'running') return 0; if (node) return wq + (sent - wgot); return spQueued; }
function outLat() { return ac ? Math.round(((ac.outputLatency || 0) + (ac.baseLatency || 0)) * 48000) : 0; }
function audioCreate() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  // v26.5: en iPhone no se fuerza 48 kHz (Safari suena mal si no coincide con el aparato): el worklet
  // remuestrea. En los demas se pide 48 kHz (lo mismo que usa la app).
  try { ac = IOS ? new AC({ latencyHint: 'interactive' }) : new AC({ sampleRate: 48000, latencyHint: 'interactive' }); }
  catch (e) { try { ac = new AC(); } catch (e2) { ac = null; } }
  // iPhone: que suene aunque el interruptor de silencio este puesto (Safari 17+)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  if (ac && ac.resume) ac.resume().catch(() => {});
}
// iPhone sin audioSession: un <audio> mudo en bucle hace que el sonido salga como "musica"
// (si no, el interruptor de silencio apaga la app)
let silentEl = null;
function iosSilentSwitchFix() {
  if (!IOS || navigator.audioSession || silentEl) return;
  try {
    const n = 4800, b = new Uint8Array(44 + n * 2), dv = new DataView(b.buffer);
    [0x46464952, 36 + n * 2, 0x45564157, 0x20746d66, 16].forEach((v, i) => dv.setUint32(i * 4, v, true));
    dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 48000, true); dv.setUint32(28, 96000, true);
    dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); dv.setUint32(36, 0x61746164, true); dv.setUint32(40, n * 2, true);
    silentEl = document.createElement('audio');
    silentEl.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
    silentEl.loop = true; silentEl.setAttribute('playsinline', ''); silentEl.volume = 0.01;
    silentEl.play().catch(() => { silentEl = null; });
  } catch (e) { silentEl = null; }
}
// v28.1: analizador de espectro para el MONITOR (solo lee la salida, no la cambia)
function mkAnalyser(src) { try { const an = ac.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0.72; an.minDecibels = -90; an.maxDecibels = -10; src.connect(an); window.d4aAnalyser = an; } catch (e) { window.d4aAnalyser = null; } }
async function audioInit() {
  if (!ac) return;
  if (ac.audioWorklet && window.isSecureContext) {
    try {
      await ac.audioWorklet.addModule('worklet.js?v=' + VERSION);
      node = new AudioWorkletNode(ac, 'd4a-out', { numberOfInputs: 0, outputChannelCount: [2] });
      node.port.onmessage = (e) => { wq = e.data[0]; wgot = e.data[1]; step(); };
      node.connect(ac.destination);
      mkAnalyser(node);
      return;
    } catch (e) { console.warn('AudioWorklet no disponible', e); node = null; }
  }
  // respaldo: ScriptProcessor (navegadores viejos o archivo abierto sin servidor)
  spq = []; let off = 0;
  const sp = ac.createScriptProcessor(2048, 0, 2);
  sp.onaudioprocess = (ev) => {
    const L = ev.outputBuffer.getChannelData(0), R = ev.outputBuffer.getChannelData(1); let i = 0;
    while (i < L.length && spq.length) { const b = spq[0]; while (i < L.length && off < b.length) { L[i] = b[off] / 32768; R[i] = b[off + 1] / 32768; off += 2; i++; } if (off >= b.length) { spq.shift(); off = 0; } }
    spQueued = Math.max(0, spQueued - i);
    for (; i < L.length; i++) { L[i] = 0; R[i] = 0; }
    step();
  };
  sp.connect(ac.destination);
  mkAnalyser(sp);
}
function wake() { if (ac && ac.state !== 'running') ac.resume().catch(() => {}); }

// ------------------------------------------------------------------ teclado (codigos de Linux, iguales a Windows y Android)
const KEYS = { Escape: 1, Digit1: 2, Digit2: 3, Digit3: 4, Digit4: 5, Digit5: 6, Digit6: 7, Digit7: 8, Digit8: 9, Digit9: 10, Digit0: 11,
  Minus: 12, Equal: 13, Backspace: 14, Tab: 15, KeyQ: 16, KeyW: 17, KeyE: 18, KeyR: 19, KeyT: 20, KeyY: 21, KeyU: 22, KeyI: 23, KeyO: 24, KeyP: 25,
  BracketLeft: 26, BracketRight: 27, Enter: 28, ControlLeft: 29, KeyA: 30, KeyS: 31, KeyD: 32, KeyF: 33, KeyG: 34, KeyH: 35, KeyJ: 36, KeyK: 37, KeyL: 38,
  Semicolon: 39, Quote: 40, Backquote: 41, ShiftLeft: 42, Backslash: 43, KeyZ: 44, KeyX: 45, KeyC: 46, KeyV: 47, KeyB: 48, KeyN: 49, KeyM: 50,
  Comma: 51, Period: 52, Slash: 53, ShiftRight: 54, NumpadMultiply: 55, AltLeft: 56, Space: 57, CapsLock: 58,
  F1: 59, F2: 60, F3: 61, F4: 62, F5: 63, F6: 64, F7: 65, F8: 66, F9: 67, F10: 68, NumLock: 69, ScrollLock: 70,
  Numpad7: 71, Numpad8: 72, Numpad9: 73, NumpadSubtract: 74, Numpad4: 75, Numpad5: 76, Numpad6: 77, NumpadAdd: 78,
  Numpad1: 79, Numpad2: 80, Numpad3: 81, Numpad0: 82, NumpadDecimal: 83, IntlBackslash: 86, F11: 87, F12: 88,
  NumpadEnter: 96, ControlRight: 97, NumpadDivide: 98, AltRight: 100, Home: 102, ArrowUp: 103, PageUp: 104,
  ArrowLeft: 105, ArrowRight: 106, End: 107, ArrowDown: 108, PageDown: 109, Insert: 110, Delete: 111,
  MetaLeft: 125, MetaRight: 126, ContextMenu: 127 };
function onKey(e, down) {
  if (!running || e.target.tagName === 'INPUT' || modalOpen()) return;
  const c = KEYS[e.code]; if (!c) return;
  if (e.code === 'F11' || (e.code === 'F12' && down && e.ctrlKey && e.shiftKey)) return;   // pantalla completa / herramientas
  e.preventDefault(); wake();
  if (down && e.repeat) return;           // la app repite sola
  W.web_key(c, down ? 1 : 0); step();
}
window.addEventListener('keydown', (e) => onKey(e, true));
window.addEventListener('keyup', (e) => onKey(e, false));
window.addEventListener('blur', () => { if (running) W.web_blur(); });

// ------------------------------------------------------------------ raton y toques
const ids = new Map();
function tid(e) { if (!ids.has(e.pointerId)) { let i = 1; const used = new Set(ids.values()); while (used.has(i)) i++; ids.set(e.pointerId, i); } return ids.get(e.pointerId); }
function pos(e) {
  const r = cv.getBoundingClientRect();
  if (rotated) return [Math.round((e.clientY - r.top) * cv.width / r.height), Math.round((r.right - e.clientX) * cv.height / r.width)];
  return [Math.round((e.clientX - r.left) * cv.width / r.width), Math.round((e.clientY - r.top) * cv.height / r.height)];
}
cv.addEventListener('pointerdown', (e) => { if (!running) return; e.preventDefault(); wake(); cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); W.web_touch(0, tid(e), x, y); step(); });
cv.addEventListener('pointermove', (e) => { if (!running || !ids.has(e.pointerId)) return; const [x, y] = pos(e); W.web_touch(1, tid(e), x, y); });
const up = (e) => { if (!running || !ids.has(e.pointerId)) return; const [x, y] = pos(e); W.web_touch(2, tid(e), x, y); ids.delete(e.pointerId); step(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { if (!running) return; e.preventDefault(); if (e.deltaY) W.web_touch(3, 0, 0, e.deltaY > 0 ? 1 : -1); }, { passive: false });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
// iPhone: sin zoom con doble toque ni con dos dedos, y sin lupa al mantener presionado
['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || e.target === cv) e.preventDefault(); }, { passive: false });

// ------------------------------------------------------------------ control (gamepad estandar)
const PADBIT = [1 << 13, 1 << 14, 1 << 12, 1 << 15, 1 << 10, 1 << 11, 1 << 8, 1 << 9, 1 << 0, 1 << 3, 1 << 1, 1 << 2, 1 << 4, 1 << 6, 1 << 7, 1 << 5, 1 << 16];
let lastMask = 0, lastAx = [];
function pollPad() {
  if (!navigator.getGamepads) return;
  const gp = [...navigator.getGamepads()].find((x) => x && x.connected); if (!gp) return;
  let m = 0;
  gp.buttons.forEach((b, i) => { if (i < PADBIT.length && (b.pressed || b.value > 0.5)) m |= PADBIT[i]; });
  if (m !== lastMask) { lastMask = m; W.web_pad(m); }
  [[0, 0], [1, 1], [2, 3], [3, 4]].forEach(([a, k]) => { const v = Math.round((gp.axes[a] || 0) * 32767); if (v !== lastAx[k]) { lastAx[k] = v; W.web_axis(k, v); } });
}

// ------------------------------------------------------------------ importar y descargar audios
const picker = $('elegir');
async function importFiles(list) {
  let ok = 0, skip = 0;
  mkdirs(ROOT + '/Importados');
  for (const f of list) {
    if (!/\.(mp3|wav)$/i.test(f.name)) { skip++; continue; }
    const d = new Uint8Array(await f.arrayBuffer());
    const p = ROOT + '/Importados/' + f.name.replace(/[\/\\]/g, '_');
    files.set(p, { d, n: d.length }); persistFile(p); ok++;
  }
  if (W) W.web_imported(ok ? (skip ? -3 : ok) : -2);
  step();
}
picker.addEventListener('change', () => { if (picker.files.length) importFiles([...picker.files]); picker.value = ''; });
$('b-importar').onclick = () => picker.click();
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) importFiles([...e.dataTransfer.files]); });

function download(p) {
  const f = files.get(p); if (!f) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([f.d.slice(0, f.n)], { type: /\.wav$/i.test(p) ? 'audio/wav' : 'application/octet-stream' }));
  a.download = p.split('/').pop(); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function songReady(p) {
  const t = $('aviso'); t.innerHTML = '';
  const s = document.createElement('span'); s.textContent = p.split('/').pop() + ' listo';
  const b = document.createElement('button'); b.textContent = 'DESCARGAR'; b.onclick = () => { download(p); t.hidden = true; };
  const x = document.createElement('button'); x.textContent = '×'; x.className = 'x'; x.onclick = () => (t.hidden = true);
  t.append(s, b, x); t.hidden = false;
}
const FOLDERS = ['canciones', 'grabaciones', 'muestras', 'pads', 'proyectos', 'sesiones', 'Importados'];
const modalOpen = () => !$('archivos').hidden || !!window.d4aModal;
function showFiles() {
  const box = $('lista'); box.innerHTML = '';
  let any = 0;
  for (const fo of FOLDERS) {
    const base = fo === 'Importados' ? ROOT + '/Importados/' : ROOT + '/d4a/' + fo + '/';
    const list = [...files.keys()].filter((k) => k.startsWith(base) && !k.endsWith('LEEME.txt')).sort();
    if (!list.length) continue;
    const h = document.createElement('h3'); h.textContent = fo; box.appendChild(h);
    for (const k of list) {
      const row = document.createElement('div'); row.className = 'fila';
      const n = document.createElement('span'); n.textContent = k.slice(base.length);
      const kb = document.createElement('em'); kb.textContent = (files.get(k).n / 1048576).toFixed(1) + ' MB';
      const b = document.createElement('button'); b.textContent = 'DESCARGAR'; b.onclick = () => download(k);
      row.append(n, kb, b); box.appendChild(row); any++;
    }
  }
  if (!any) box.innerHTML = '<p>Todavía no hay archivos. Exporta una canción (CANALES &gt; exportar) o graba algo.</p>';
  $('archivos').hidden = false;
}
$('b-archivos').onclick = showFiles;
$('cerrar-archivos').onclick = () => { $('archivos').hidden = true; };
{
  const d = document.documentElement, req = d.requestFullscreen || d.webkitRequestFullscreen;
  if (!req) $('b-pantalla').hidden = true;                // iPhone: no hay pantalla completa (usa "Agregar a inicio")
  $('b-pantalla').onclick = () => {
    const fe = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fe) {
      const p = req.call(d);
      if (p && p.then) p.then(() => { try { if (coarse.matches && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} setTimeout(fit, 300); }).catch(() => {});
    } else (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  };
}

// ------------------------------------------------------------------ ciclo
let running = false, quitted = false;
function want() {
  if (W.web_want() !== 2) return;
  // el selector de archivos solo se abre dentro de un toque real (iPhone y Android lo exigen)
  const ua = navigator.userActivation;
  if (!ua || ua.isActive) picker.click(); else aviso('Toca IMPORTAR (abajo) para elegir tus MP3 o WAV.');
}
let backShown = -1;
function step() {
  if (!running) return;
  try {
    want();
    W.web_frame();
    want();                                   // si el toque de ahora pidio el selector, se abre ya
    const cb = W.web_can_back();
    if (cb !== backShown) { backShown = cb; $('b-atras').disabled = !cb; }
    backTrap(cb);
  } catch (e) { if (!quitted) { console.error(e); fatal('Error interno: ' + e.message); } running = false; }
}
// v26.5: ATRAS. El boton de abajo y el gesto/boton "atras" del telefono cierran lo que este abierto.
// Mientras hay algo abierto se deja una entrada en el historial del navegador para que el gesto
// atras no saque de la pagina.
let trapped = false, skipPop = 0;
function backTrap(cb) {
  if (!history.pushState) return;
  if (cb && !trapped) { trapped = true; try { history.pushState({ d4a: 1 }, ''); } catch (e) {} }
  else if (!cb && trapped) { trapped = false; skipPop++; try { history.back(); } catch (e) { skipPop--; } }
}
window.addEventListener('popstate', () => {
  if (skipPop > 0) { skipPop--; return; }
  if (!running || !trapped) return;
  trapped = false; W.web_back(); step();
});
$('b-atras').onclick = () => { if (!running) return; wake(); W.web_back(); step(); };
function quit() {
  quitted = true; running = false;
  if (ac) ac.suspend();
  $('fin').hidden = false;
}
function fatal(msg) { $('carga-txt').textContent = msg; $('carga').hidden = false; $('reintentar').hidden = false; }
document.addEventListener('visibilitychange', () => {
  if (document.hidden && W && running) { W.web_hide(); step(); }
  if (!document.hidden) { wake(); keepAwake(); }
});
// pantalla encendida mientras la app esta abierta (si el navegador lo permite)
let wakeLock = null;
function keepAwake() { try { if (navigator.wakeLock && !wakeLock && !document.hidden) navigator.wakeLock.request('screen').then((l) => { wakeLock = l; l.addEventListener('release', () => { wakeLock = null; }); }).catch(() => {}); } catch (e) {} }
window.addEventListener('pagehide', () => { if (W && running) { W.web_hide(); step(); } });

// ------------------------------------------------------------------ arranque
// 1) programa + kits (~6 MB)  2) boton INICIAR (activa el sonido)  3) instrumentos en segundo plano.
// Cada descarga se reintenta si falla o se queda quieta; nada depende del largo que diga el servidor.
const STALL_MS = 15000, TRIES = 5;
async function fetchOnce(url, onp) {
  const ctl = new AbortController(); let timer = setTimeout(() => ctl.abort(), STALL_MS), got = 0;
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const parts = [];
    if (r.body && r.body.getReader) {
      const rd = r.body.getReader();
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        clearTimeout(timer); timer = setTimeout(() => ctl.abort(), STALL_MS);
        parts.push(value); got += value.length; onp(value.length);
      }
    } else { const b = new Uint8Array(await r.arrayBuffer()); parts.push(b); got = b.length; onp(b.length); }
    const out = new Uint8Array(got); let n = 0; for (const p of parts) { out.set(p, n); n += p.length; }
    return out;
  } catch (e) { onp(-got); throw e; } finally { clearTimeout(timer); }
}
// v28.2: lo descargado se guarda en la cache del navegador: la segunda vez abre sin bajar nada.
// Los paquetes se guardan por su huella (h del manifiesto); el programa por VERSION.
const CACHE = 'd4a-cache-v1';
async function cacheGet(key) { try { if (!window.caches) return null; const r = await (await caches.open(CACHE)).match(key); return r ? new Uint8Array(await r.arrayBuffer()) : null; } catch (e) { return null; } }
function cachePut(key, b) { try { if (window.caches) caches.open(CACHE).then((c) => c.put(key, new Response(b))).catch(() => {}); } catch (e) {} }
function cacheKey(url, p) { return url + '?' + (p && p.h ? 'h=' + p.h : 'v=' + VERSION); }
async function cachePrune() {   // borra versiones viejas
  try {
    if (!window.caches) return; const c = await caches.open(CACHE);
    const keep = new Set([cacheKey('d4a.wasm', null), ...man.paquetes.map((p) => cacheKey('sonidos/' + p.nombre, p))].map((k) => new URL(k, location.href).href));
    for (const r of await c.keys()) if (!keep.has(r.url)) c.delete(r);
  } catch (e) {}
}
async function fetchCached(url, onp, p) {
  const key = cacheKey(url, p), hit = await cacheGet(key);
  if (hit && (!p || hit.length === p.bytes)) { onp(hit.length); return hit; }
  const b = await fetchBytes(url, onp, p && p.bytes);
  cachePut(key, b); return b;
}
async function fetchBytes(url, onp, size) {
  let last;
  for (let t = 1; t <= TRIES; t++) {
    try {
      const b = await fetchOnce(url + (url.includes('?') ? '&' : '?') + 'v=' + VERSION + (t > 1 ? '&r=' + t : ''), onp);
      if (size && b.length !== size) throw new Error('llegó incompleto (' + b.length + ' de ' + size + ')');
      return b;
    } catch (e) { last = e; console.warn(url, 'intento', t, e); await new Promise((r) => setTimeout(r, 800 * t)); }
  }
  throw new Error(url.split('?')[0] + ': ' + (last && last.name === 'AbortError' ? 'la descarga se detuvo' : last && last.message));
}
let man = null, bgDone = 0, bgTotal = 0, bgReady = true;
function packInto(k, d) { for (const [path, pk, off, n] of man.archivos) if (pk === k) { const p = ROOT + '/' + path; const f = files.get(p); if (f && !f.d && !f.own) { f.d = d.subarray(off, off + n); f.n = n; } } }
// v28.1: si piden un instrumento que aun no llega, su paquete pasa al frente de la cola, y al
// terminar cada paquete el motor vuelve a cargar las notas que faltaban en los pads
let bgQueue = [], instrWanted = false;
function pendingHit(p) {
  const isKit = p && p.includes('/kits/'); if (!isKit) instrWanted = true;
  if (p && man) {
    const hit = man.archivos.find((a) => ROOT + '/' + a[0] === p);
    if (hit && isKit) kitWant.add(hit[1]);
    if (hit) { const i = bgQueue.findIndex(([, k]) => k === hit[1]); if (i > 0) bgQueue.unshift(bgQueue.splice(i, 1)[0]); }
  }
  const pct = bgTotal ? Math.floor(bgDone * 100 / bgTotal) : 0;
  aviso(isKit ? 'Kit descargándose: los sonidos aparecen en los pads en cuanto llegue.' : 'Instrumento descargándose (' + pct + '%): las notas aparecen en los pads en cuanto llegue.');
}
function aviso(msg) {
  const t = $('aviso'); t.innerHTML = '';
  const s = document.createElement('span'); s.textContent = msg;
  const x = document.createElement('button'); x.textContent = '×'; x.className = 'x'; x.onclick = () => (t.hidden = true);
  t.append(s, x); t.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => (t.hidden = true), 5000);
}
const kitWant = new Set();
async function background(skip) {
  // primero los kits (pequenos), luego los instrumentos
  bgQueue = man.paquetes.map((p, k) => [p, k]).filter(([p, k]) => p.fondo && !skip.has(k)).sort((a, b) => (b[0].kit ? 1 : 0) - (a[0].kit ? 1 : 0));
  bgTotal = bgQueue.reduce((a, [p]) => a + p.bytes, 0); bgReady = !bgQueue.length;
  const st = $('estado');
  while (bgQueue.length) {
    const [p, k] = bgQueue.shift();
    try {
      const d = await fetchCached('sonidos/' + p.nombre, (n) => { bgDone += n; st.textContent = 'sonidos ' + Math.floor(bgDone * 100 / bgTotal) + '%'; }, p);
      packInto(k, d);
      if (W && running) {
        if (kitWant.has(k)) { kitWant.delete(k); W.web_kit_retry(); }
        else if (W.web_instr_retry) W.web_instr_retry();
        step();
      }
    } catch (e) { st.textContent = 'sonidos: error (recarga la página)'; console.error(e); return; }
  }
  bgReady = true; st.textContent = '';
}
window.d4aBgReady = () => bgReady;
function idbSafe() { return Promise.race([idb(), new Promise((r) => setTimeout(() => r(null), 4000))]); }
function restoreSafe() { return Promise.race([restore(), new Promise((r) => setTimeout(() => r(0), 8000))]); }
async function main() {
  const bar = $('barra'), txt = $('carga-txt');
  try {
    if (location.protocol === 'file:') throw new Error('file');
    // v28.2: al abrir solo se espera el programa (~0,9 MB) y, si elegiste uno, tu kit. Tu sesion
    // (IndexedDB) se lee al mismo tiempo. Kits e instrumentos siguen en segundo plano.
    const t0 = performance.now();
    man = await (await fetch('sonidos/manifiesto.json?v=' + VERSION, { cache: 'no-cache' })).json();
    for (const d of man.carpetas) mkdirsQuiet(ROOT + '/' + d);
    for (const [path, , , n] of man.archivos) { const p = ROOT + '/' + path; mkdirsQuiet(parent(p)); files.set(p, { d: null, n }); }
    let total = 1000000, got = 0;
    const prog = (n) => { got += n; bar.style.width = Math.min(100, Math.max(0, got * 100 / total)).toFixed(1) + '%'; txt.textContent = 'cargando ' + (got / 1048576).toFixed(1) + ' MB'; };
    const first = man.paquetes.map((p, k) => [p, k]).filter(([p]) => !p.fondo);
    const pWasm = fetchCached('d4a.wasm', prog, null);
    const pFirst = Promise.all(first.map(([p]) => fetchCached('sonidos/' + p.nombre, prog, p)));
    const pSes = (async () => { db = await idbSafe(); await restoreSafe(); })();
    await pSes;
    // el kit que elegiste la ultima vez
    const pre = new Set(first.map(([, k]) => k)), extra = [];
    const kf = files.get(ROOT + '/d4a/kit.txt');
    if (kf && kf.d) {
      const name = dec.decode(kf.d).split(/[\r\n]/)[0].trim();
      const k = man.paquetes.findIndex((p) => p.kit === name);
      if (k >= 0) { pre.add(k); total += man.paquetes[k].bytes; extra.push(fetchCached('sonidos/' + man.paquetes[k].nombre, prog, man.paquetes[k]).then((d) => packInto(k, d))); }
    }
    const [bin, packs] = await Promise.all([pWasm, pFirst, ...extra]);
    first.forEach(([, k], i) => packInto(k, packs[i]));
    window.d4aCargaMs = Math.round(performance.now() - t0);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const { instance } = await WebAssembly.instantiate(bin, { env });
    W = instance.exports; mem = W.memory;
    background(pre);
    setTimeout(cachePrune, 20000);
    // el sonido: el navegador lo deja sonar despues del primer toque o tecla (la intro empieza muda si no)
    audioCreate();
    await Promise.race([audioInit(), new Promise((r) => setTimeout(r, 3000))]);
    // el navegador deja sonar despues de un toque real: en el telefono cuenta al levantar el dedo
    const unlock = () => { if (ac && ac.state !== 'running') ac.resume().catch(() => {}); iosSilentSwitchFix(); keepAwake(); };
    ['pointerdown', 'pointerup', 'touchend', 'mousedown', 'keydown', 'click'].forEach((ev) => window.addEventListener(ev, unlock, { capture: true }));
    $('carga').hidden = true;
    fit();
    running = true;
    W.web_start();
    if (window.D4AUI) { D4AUI.init(W, { step, wake, rotated: () => rotated }); fit(); }
    setInterval(() => { if (running) { pollPad(); step(); } }, 8);
  } catch (e) {
    console.error(e);
    fatal(e.message === 'file' ? 'Abre esta página desde GitHub Pages (o un servidor web): el navegador no deja cargar los sonidos desde un archivo local.' : 'No se pudo cargar: ' + e.message);
  }
}
// para las pruebas: lo que la app manda a la salida de sonido se puede capturar y medir
let cap = null;
const capturar = (on) => { if (on) { cap = []; return true; } const c = cap; cap = null; if (!c) return null; let n = 0; for (const b of c) n += b.length; const o = new Int16Array(n); let k = 0; for (const b of c) { o.set(b, k); k += b.length; } return o; };
window.d4a = { estado: () => ({ enviado: sent, cola: audioQueued(), audio: ac && ac.state, rate: ac && ac.sampleRate, worklet: !!node, girado: rotated, atras: backShown, archivos: files.size }), descargar: download, capturar };
main();
})();
