// Imagen para compartir: foto propia, mapa, fondo de vía o sticker transparente. Todo se dibuja en el dispositivo.
import * as D from '../datos.js';
import { deporte } from '../deportes.js';
import { decodificar } from '../procesar.js';
import { racha, tiempoRitmo } from '../calculos.js';
import { esc, hoja, segmento, alSegmento, aviso, dist, dur, ritmo, n, fDiaAnio } from './base.js';
import { proy, encuadre, tesela } from './mapa.js';
import { diaDe } from '../calculos.js';

const TAM = { historia: [1080, 1920], retrato: [1080, 1350], cuadro: [1080, 1080] };
const FUENTE = '"DIN Alternate","Bahnschrift","Avenir Next Condensed","Roboto Condensed",system-ui,sans-serif';
const COLOR = { nadar: '#6db3ff', correr: '#ff8a5c', bici: '#3fd49a', otros: '#f6c21c' };

export function abrirCompartir(a) {
  const g = deporte(a.deporte).grupo; const pts = a.linea ? decodificar(a.linea) : null; const ra = racha(D.actividades());
  const todo = {
    distancia: a.distancia && ['Distance', dist(a.distancia, a.deporte)], ritmo: (() => { const r = a.distancia && ritmo(a.distancia, tiempoRitmo(a), a.deporte); return r && [r.nombre, `${r.v} ${r.u}`]; })(), tiempo: ['Time', dur(a.duracion)],
    largos: g === 'nadar' && a.piscina && a.distancia && [`${a.piscina} m lengths`, n(Math.round(a.distancia / a.piscina))],
    pulso: a.fcMedia && !a.pulsoDudoso && ['Avg HR', `${a.fcMedia} bpm`], subida: a.subida && pts && ['Elevation', `${n(a.subida)} m`], kcal: a.kcal && ['Calories', n(a.kcal)], racha: ra.semanas > 1 && ['Streak', `${ra.semanas} weeks`],
  };
  for (const k of Object.keys(todo)) if (!todo[k]) delete todo[k];
  // Sin ruta que dibujar, las cifras son la imagen: van centradas y grandes
  const st = { tam: 'historia', fondo: 'via', estilo: pts ? 'linea' : 'centro', titulo: true, trazo: true, datos: new Set(Object.keys(todo).slice(0, 3)), foto: null, x: 0, y: 0, z: 1 };
  const fondos = { via: 'Road', foto: 'Photo', ...(pts ? { mapa: 'Map' } : {}), nada: 'Transparent' };
  const h = hoja('Share', `<div class="comp"><div class="lienzo"><canvas aria-label="Preview"></canvas></div><div class="comp-op">
    <p class="tenue" data-pista></p><details${innerWidth >= 700 ? ' open' : ''}><summary>Customize</summary><h3>Background</h3>${segmento('fondo', fondos, st.fondo)}<h3>Format</h3>${segmento('tam', { historia: 'Story', retrato: 'Portrait', cuadro: 'Square' }, st.tam)}<h3>Style</h3>${segmento('estilo', { ...(pts ? {} : { centro: 'Centered' }), linea: 'Row', grande: 'Big', senal: 'Sign' }, st.estilo)}
    <h3>Show</h3><div class="fichas">${Object.entries(todo).map(([k, v]) => `<button type="button" data-d="${k}" aria-pressed="${st.datos.has(k)}">${v[0]}</button>`).join('')}<button type="button" data-d="titulo" aria-pressed="true">Title</button>${pts ? '<button type="button" data-d="trazo" aria-pressed="true">Route</button>' : ''}</div>
    <button class="btn sec" data-bajar>Save image</button></details></div></div><div class="acciones fijo"><label class="btn sec">Choose photo<input type="file" class="oculto" accept="image/*"></label><button class="btn" data-enviar>Share</button></div>`, { ancha: true });
  const cv = h.el.querySelector('canvas'); const c = cv.getContext('2d'); const teselas = new Map(); let turno = 0; let elegido = false;

  async function usarFoto(blob) { st.foto = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Couldn’t read that image. Try a JPG or PNG.'); }); st.fondo = 'foto'; st.x = st.y = 0; st.z = 1; pintar(); }
  if (a.fotos?.[0]) D.urlFoto(a.fotos[0]).then((u) => u && fetch(u).then((r) => r.blob()).then(usarFoto)).catch(() => {});

  async function pintar() {
    const yo = ++turno;
    // Mientras no se elija estilo: con foto, las cifras van en fila abajo para no taparla; sin foto ni ruta, centradas
    if (!elegido) st.estilo = !pts && !(st.fondo === 'foto' && st.foto) ? 'centro' : 'linea';
    const [W, H] = TAM[st.tam]; cv.width = W; cv.height = H; cv.style.aspectRatio = `${W}/${H}`;
    h.el.querySelectorAll('[data-seg]').forEach((s) => s.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === st[s.dataset.seg])));
    h.el.querySelector('[data-pista]').textContent = st.fondo === 'foto' ? (st.foto ? 'Drag to move the photo; scroll or pinch to zoom.' : 'Choose a photo for the background.') : st.fondo === 'nada' ? 'Transparent PNG, to place over your photo on Instagram.' : 'Choose your own photo or share it as is.';
    cv.classList.toggle('cuadros', st.fondo === 'nada');
    let trazoMapa = null;
    if (st.fondo === 'mapa') { trazoMapa = await fondoMapa(W, H); if (yo !== turno) return; }
    c.clearRect(0, 0, W, H);
    if (st.fondo === 'via' || (st.fondo === 'foto' && !st.foto)) { c.fillStyle = '#1c211f'; c.fillRect(0, 0, W, H); }
    if (st.fondo === 'foto' && st.foto) {
      const f = st.foto; const k = Math.max(W / f.width, H / f.height) * st.z; const w = f.width * k; const q = f.height * k;
      st.x = Math.max(-(w - W) / 2, Math.min((w - W) / 2, st.x)); st.y = Math.max(-(q - H) / 2, Math.min((q - H) / 2, st.y)); c.drawImage(f, (W - w) / 2 + st.x, (H - q) / 2 + st.y, w, q);
    }
    if (trazoMapa) trazoMapa();
    dibujar(W, H);
  }
  async function fondoMapa(W, H) {
    const caja = zonaTrazo(W, H); const k = 2; const e = encuadre(pts, caja.w / k, caja.h / k, 20, 17); const cx = caja.x + caja.w / 2; const cy = caja.y + caja.h / 2; const x0 = e.cx - cx / k; const y0 = e.cy - cy / k; const ps = [];
    for (let x = Math.floor(x0 / 256); x <= (x0 + W / k) / 256; x++) for (let y = Math.max(0, Math.floor(y0 / 256)); y <= (y0 + H / k) / 256; y++) { const u = tesela(x, y, e.z); if (!teselas.has(u)) teselas.set(u, new Promise((ok) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'strict-origin-when-cross-origin'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; })); ps.push(teselas.get(u).then((i) => [i, x, y])); }
    const im = await Promise.all(ps);
    return () => {
      c.fillStyle = '#ddd'; c.fillRect(0, 0, W, H); 
      for (const [i, x, y] of im) if (i) c.drawImage(i, (x * 256 - x0) * k, (y * 256 - y0) * k, 256 * k + 1, 256 * k + 1);
      // Capa oscura en vez de ctx.filter: Safari no lo soporta
      c.fillStyle = 'rgba(18,24,21,.58)'; c.fillRect(0, 0, W, H); st.ptsMapa = pts.map(([la, ln]) => { const [x, y] = proy(la, ln, e.z); return [(x - x0) * k, (y - y0) * k]; });
      c.font = `500 22px ${FUENTE}`; c.fillStyle = '#fff'; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.fillText('© OpenStreetMap', W - 24, H - 20);
    };
  }
  const zonaTrazo = (W, H) => {
    const z = { x: W * 0.12, y: H * (st.tam === 'historia' ? 0.2 : 0.12), w: W * 0.76, h: H * (st.tam === 'historia' ? 0.38 : 0.4) };
    // Con el letrero, la ruta se queda en el espacio que queda arriba
    if (st.estilo === 'senal') { const alto = 150 + (st.titulo ? 120 : 0) + st.datos.size * 104; z.h = Math.min(z.h, H - (st.tam === 'historia' ? 210 : 80) - alto + 30 - z.y - 30); }
    return z;
  };

  function agua(W, H) {
    c.save(); c.strokeStyle = COLOR.nadar; c.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const y = H * (0.86 + k * 0.038); c.globalAlpha = 0.5 - k * 0.1; c.lineWidth = 12; c.beginPath();
      for (let x = -20; x <= W + 20; x += 10) { const yy = y + Math.sin(x / 70 + k * 1.7) * 14; if (x < 0) c.moveTo(x, yy); else c.lineTo(x, yy); }
      c.stroke();
    }
    c.restore();
  }

  function dibujar(W, H) {
    const m = 76; const ds = Object.keys(todo).filter((k) => st.datos.has(k)).map((k) => todo[k]); const claro = '#ffffff'; const col = COLOR[g]; const hist = st.tam === 'historia'; const pie = hist ? 210 : 80;
    if (st.fondo === 'foto' && st.foto && st.estilo !== 'senal') { const y0 = H * (st.estilo === 'centro' ? 0.25 : 0.45); const gr = c.createLinearGradient(0, y0, 0, H); gr.addColorStop(0, 'rgba(12,16,14,0)'); gr.addColorStop(0.55, 'rgba(12,16,14,.55)'); gr.addColorStop(1, 'rgba(12,16,14,.82)'); c.fillStyle = gr; c.fillRect(0, y0, W, H - y0); }
    const sombra = (si) => { c.shadowColor = si ? 'rgba(0,0,0,.45)' : 'transparent'; c.shadowBlur = si ? 14 : 0; };
    c.textBaseline = 'alphabetic'; c.lineJoin = c.lineCap = 'round';
    const texto = (t, x, y, tam, { peso = 600, color = claro, al = 'left', max = W - 2 * m } = {}) => { c.font = `${peso} ${tam}px ${FUENTE}`; while (c.measureText(t).width > max && tam > 24) { tam -= 2; c.font = `${peso} ${tam}px ${FUENTE}`; } c.fillStyle = color; c.textAlign = al; c.fillText(t, x, y); return tam; };
    // Ruta o largos
    if (st.trazo && pts && !(st.estilo === 'centro' && st.fondo !== 'mapa' && st.tam !== 'historia')) {
      const z = zonaTrazo(W, H); sombra(st.fondo !== 'via');
        let p = st.fondo === 'mapa' ? st.ptsMapa : null;
        if (!p) { const q = pts.map(([la, ln]) => proy(la, ln, 16)); const xs = q.map((r) => r[0]); const ys = q.map((r) => r[1]); const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; const k = Math.min(z.w / (x1 - x0 || 1), z.h / (y1 - y0 || 1)); p = q.map(([x, y]) => [z.x + z.w / 2 + (x - (x0 + x1) / 2) * k, z.y + z.h / 2 + (y - (y0 + y1) / 2) * k]); }
        const linea = () => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
        if (st.estilo === 'senal') { c.strokeStyle = '#1c211f'; c.lineWidth = 34; linea(); sombra(false); c.strokeStyle = '#f6c21c'; c.lineWidth = 6; c.setLineDash([30, 26]); linea(); c.setLineDash([]); } else { c.strokeStyle = col; c.lineWidth = 13; linea(); }
    }
    // Natación sin foto: un fondo de agua en vez de una gráfica que habría que explicar
    if (g === 'nadar' && st.fondo === 'via') agua(W, H);
    sombra(st.fondo !== 'via');
    const marca = (x, y, al, color = claro) => { c.fillStyle = '#f6c21c'; const w = 40; c.fillRect(al === 'right' ? x - 150 : x, y - 14, w, 7); texto('suna', al === 'right' ? x : x + w + 14, y, 38, { al, color, peso: 600 }); };
    if (st.estilo === 'centro') {
      // Rótulo pequeño, cifra enorme, una debajo de otra. Sobre una foto se apoya abajo para no tapar la cara.
      const conFoto = st.fondo === 'foto' && st.foto; const base = hist ? H - pie : H - 70; const cabe = base - (hist ? 260 : 60) - (st.titulo ? 110 : 0) - 70;
      const paso = Math.min(conFoto ? 150 : hist ? 200 : 170, cabe / Math.max(1, ds.length)); const k = paso / 200; const alto = (st.titulo ? 110 : 0) + ds.length * paso + 70;
      let y = conFoto || st.fondo === 'mapa' || (pts && st.trazo) ? base - alto : (H - alto) / 2;
      if (st.titulo) { texto(a.nombre, W / 2, y + 40, 44, { al: 'center', peso: 600 }); texto(fDiaAnio(diaDe(a)), W / 2, y + 88, 28, { al: 'center', peso: 400, color: 'rgba(255,255,255,.85)' }); y += 110; }
      for (const d of ds) { texto(d[0], W / 2, y + paso * 0.24, Math.max(24, 32 * k), { al: 'center', peso: 500, color: col }); texto(d[1], W / 2, y + paso * 0.87, 108 * k, { al: 'center', peso: 700 }); y += paso; }
      c.fillStyle = '#f6c21c'; c.fillRect(W / 2 - 70, y + 36, 40, 7); texto('suna', W / 2 - 16, y + 50, 38);
    } else if (st.estilo === 'linea') {
      let y = H - pie - 60; const an = (W - 2 * m) / Math.max(1, Math.min(3, ds.length)); const filas = Math.ceil(ds.length / 3);
      // Todas las cifras del mismo tamaño: el que le quepa a la más larga
      let tv = 48; for (c.font = `600 ${tv}px ${FUENTE}`; tv > 30 && ds.some((d) => c.measureText(d[1]).width > an - 24); c.font = `600 ${tv}px ${FUENTE}`) tv -= 2;
      ds.forEach((d, i) => { const x = m + (i % 3) * an; const yy = y - (filas - 1 - Math.floor(i / 3)) * 116; texto(d[0], x, yy - 54, 26, { peso: 400, max: an - 20, color: 'rgba(255,255,255,.85)' }); texto(d[1], x, yy, tv, { max: an - 24 }); });
      const yt = y - Math.max(0, filas) * 116 - (filas ? 14 : 0); if (st.titulo) { texto(a.nombre, m, yt - 36, 42); texto(fDiaAnio(diaDe(a)), m, yt, 28, { peso: 400, color: 'rgba(255,255,255,.85)' }); }
      marca(m, H - pie + 30, 'left');
    } else if (st.estilo === 'grande') {
      const [p, ...r] = ds; let y = H - pie - 40; if (r.length) { texto(r.map((d) => (d === todo.largos ? `${d[1]} lengths` : d === todo.kcal ? `${d[1]} kcal` : d[1])).join('   ·   '), W / 2, y, 50, { al: 'center', peso: 500 }); y -= 90; }
      if (p) { const t = texto(p[1], W / 2, y, 210, { al: 'center', peso: 700 }); y -= t * 0.9; } if (st.titulo) texto(a.nombre, W / 2, y - 14, 50, { al: 'center', peso: 500 });
      c.fillStyle = '#f6c21c'; c.fillRect(W / 2 - 100, H - pie + 16, 40, 7); texto('suna', W / 2 - 44, H - pie + 30, 38);
    } else {
      // Señal de tránsito: panel amarillo con borde negro
      const filas = ds.length; const alto = 90 + (st.titulo ? 120 : 0) + filas * 104 + 60; const x = m; const y = H - pie - alto + 30; const w = W - 2 * m; c.fillStyle = '#f6c21c'; c.beginPath(); c.roundRect(x, y, w, alto, 44); c.fill(); sombra(false);
      c.strokeStyle = '#1c211f'; c.lineWidth = 9; c.beginPath(); c.roundRect(x + 18, y + 18, w - 36, alto - 36, 30); c.stroke(); let yy = y + 84; const tinta = '#1c211f';
      if (st.titulo) { yy += 34; texto(a.nombre, x + 62, yy, 62, { color: tinta, max: w - 124, peso: 700 }); yy += 48; c.fillStyle = tinta; }
      ds.forEach((d) => { yy += 74; texto(d[0], x + 62, yy, 46, { color: tinta, peso: 500, max: w * 0.4 }); texto(d[1], x + w - 62, yy, 72, { color: tinta, al: 'right', peso: 700, max: w * 0.55 }); yy += 30; });
      texto('suna', x + w - 62, y + alto - 38, 28, { color: tinta, al: 'right', peso: 600 });
    }
    sombra(false);
  }

  h.el.querySelector('input[type=file]').onchange = (e) => { if (e.target.files[0]) usarFoto(e.target.files[0]).catch((x) => aviso(x.message, true)); };
  alSegmento(h.el, (s, v) => { st[s] = v; if (s === 'estilo') elegido = true; if (s === 'fondo' && v === 'foto' && !st.foto) h.el.querySelector('input[type=file]').click(); pintar(); });
  h.el.querySelector('.fichas').onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const k = b.dataset.d; let si; if (k === 'titulo' || k === 'trazo') si = st[k] = !st[k]; else if (st.datos.has(k)) { st.datos.delete(k); si = false; } else { st.datos.add(k); si = true; } b.setAttribute('aria-pressed', si); pintar(); };
  const dedos = new Map(); let sep = 0; const esc_ = () => cv.width / cv.clientWidth; let raf; const luego = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(pintar); };
  cv.addEventListener('pointerdown', (e) => { if (st.fondo !== 'foto') return; cv.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); sep = 0; });
  cv.addEventListener('pointermove', (e) => { const q = dedos.get(e.pointerId); if (!q) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size === 1) { st.x += (e.clientX - q[0]) * esc_(); st.y += (e.clientY - q[1]) * esc_(); } else { const [p, r] = [...dedos.values()]; const d = Math.hypot(p[0] - r[0], p[1] - r[1]); if (sep) st.z = Math.max(1, Math.min(5, st.z * (d / sep))); sep = d; } luego(); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, (e) => { dedos.delete(e.pointerId); sep = 0; });
  cv.addEventListener('wheel', (e) => { if (st.fondo !== 'foto') return; e.preventDefault(); st.z = Math.max(1, Math.min(5, st.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08))); luego(); }, { passive: false });

  const archivo = () => new Promise((ok, mal) => { const png = st.fondo === 'nada'; cv.toBlob((b) => (b ? ok(new File([b], `suna-${a.id}.${png ? 'png' : 'jpg'}`, { type: b.type })) : mal(new Error('Couldn’t create the image.'))), png ? 'image/png' : 'image/jpeg', 0.92); });
  const bajar = (f) => { const u = URL.createObjectURL(f); const l = document.createElement('a'); l.href = u; l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  h.el.querySelector('[data-bajar]').onclick = async () => { try { bajar(await archivo()); } catch (e) { aviso(e.message, true); } };
  h.el.querySelector('[data-enviar]').onclick = async () => { try { const f = await archivo(); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { bajar(f); aviso('This browser can’t open the share menu: the image was saved.'); } } catch (e) { if (e.name !== 'AbortError') aviso(e.message, true); } };
  pintar();
}
