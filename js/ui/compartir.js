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
    distancia: a.distancia && ['Distancia', dist(a.distancia, a.deporte)], ritmo: (() => { const r = a.distancia && ritmo(a.distancia, tiempoRitmo(a), a.deporte); return r && [r.nombre, `${r.v} ${r.u}`]; })(), tiempo: ['Tiempo', dur(a.duracion)],
    pulso: a.fcMedia && ['Pulso medio', `${a.fcMedia} lpm`], subida: a.subida && pts && ['Desnivel', `${n(a.subida)} m`], kcal: a.kcal && ['Calorías', n(a.kcal)], racha: ra.semanas > 1 && ['Racha', `${ra.semanas} semanas`],
  };
  for (const k of Object.keys(todo)) if (!todo[k]) delete todo[k];
  const st = { tam: 'historia', fondo: 'via', estilo: 'linea', titulo: true, trazo: true, datos: new Set(Object.keys(todo).slice(0, 3)), foto: null, x: 0, y: 0, z: 1 };
  const fondos = { via: 'Vía', foto: 'Foto', ...(pts ? { mapa: 'Mapa' } : {}), nada: 'Transparente' };
  const h = hoja('Compartir', `<div class="comp"><div class="lienzo"><canvas aria-label="Vista previa"></canvas></div><div class="comp-op">
    <p class="tenue" data-pista></p><details${innerWidth >= 700 ? ' open' : ''}><summary>Personalizar</summary><h3>Fondo</h3>${segmento('fondo', fondos, st.fondo)}<h3>Formato</h3>${segmento('tam', { historia: 'Historia', retrato: 'Retrato', cuadro: 'Cuadrado' }, st.tam)}<h3>Estilo</h3>${segmento('estilo', { linea: 'Línea', grande: 'Grande', senal: 'Señal' }, st.estilo)}
    <h3>Mostrar</h3><div class="fichas">${Object.entries(todo).map(([k, v]) => `<button type="button" data-d="${k}" aria-pressed="${st.datos.has(k)}">${v[0]}</button>`).join('')}<button type="button" data-d="titulo" aria-pressed="true">Título</button>${pts || a.tira ? `<button type="button" data-d="trazo" aria-pressed="true">${pts ? 'Ruta' : 'Largos'}</button>` : ''}</div>
    <button class="btn sec" data-bajar>Guardar imagen</button></details></div></div><div class="acciones fijo"><label class="btn sec">Elegir foto<input type="file" class="oculto" accept="image/*"></label><button class="btn" data-enviar>Compartir</button></div>`, { ancha: true });
  const cv = h.el.querySelector('canvas'); const c = cv.getContext('2d'); const teselas = new Map(); let turno = 0;

  async function usarFoto(blob) { st.foto = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => { throw new Error('No pude leer esa imagen. Prueba con JPG o PNG.'); }); st.fondo = 'foto'; st.x = st.y = 0; st.z = 1; pintar(); }
  if (a.fotos?.[0]) D.urlFoto(a.fotos[0]).then((u) => u && fetch(u).then((r) => r.blob()).then(usarFoto)).catch(() => {});

  async function pintar() {
    const yo = ++turno; const [W, H] = TAM[st.tam]; cv.width = W; cv.height = H; cv.style.aspectRatio = `${W}/${H}`;
    h.el.querySelectorAll('[data-seg]').forEach((s) => s.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === st[s.dataset.seg])));
    h.el.querySelector('[data-pista]').textContent = st.fondo === 'foto' ? (st.foto ? 'Arrastra la foto para acomodarla; usa la rueda o pellizca para acercarla.' : 'Elige una foto para usarla de fondo.') : st.fondo === 'nada' ? 'PNG sin fondo, para ponerlo encima de tu foto en Instagram.' : 'Elige una foto tuya o compártela así.';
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
  const zonaTrazo = (W, H) => ({ x: W * 0.12, y: H * (st.tam === 'historia' ? 0.2 : 0.12), w: W * 0.76, h: H * (st.tam === 'historia' ? 0.38 : 0.4) });

  function dibujar(W, H) {
    const m = 76; const ds = Object.keys(todo).filter((k) => st.datos.has(k)).map((k) => todo[k]); const claro = '#ffffff'; const col = COLOR[g]; const hist = st.tam === 'historia'; const pie = hist ? 210 : 80;
    if (st.fondo === 'foto' && st.foto && st.estilo !== 'senal') { const gr = c.createLinearGradient(0, H * 0.45, 0, H); gr.addColorStop(0, 'rgba(12,16,14,0)'); gr.addColorStop(0.55, 'rgba(12,16,14,.55)'); gr.addColorStop(1, 'rgba(12,16,14,.82)'); c.fillStyle = gr; c.fillRect(0, H * 0.45, W, H * 0.55); }
    const sombra = (si) => { c.shadowColor = si ? 'rgba(0,0,0,.45)' : 'transparent'; c.shadowBlur = si ? 14 : 0; };
    c.textBaseline = 'alphabetic'; c.lineJoin = c.lineCap = 'round';
    const texto = (t, x, y, tam, { peso = 600, color = claro, al = 'left', max = W - 2 * m } = {}) => { c.font = `${peso} ${tam}px ${FUENTE}`; while (c.measureText(t).width > max && tam > 24) { tam -= 2; c.font = `${peso} ${tam}px ${FUENTE}`; } c.fillStyle = color; c.textAlign = al; c.fillText(t, x, y); return tam; };
    // Ruta o largos
    if (st.trazo && (pts || a.tira)) {
      const z = zonaTrazo(W, H); sombra(st.fondo !== 'via');
      if (pts) {
        let p = st.fondo === 'mapa' ? st.ptsMapa : null;
        if (!p) { const q = pts.map(([la, ln]) => proy(la, ln, 16)); const xs = q.map((r) => r[0]); const ys = q.map((r) => r[1]); const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; const k = Math.min(z.w / (x1 - x0 || 1), z.h / (y1 - y0 || 1)); p = q.map(([x, y]) => [z.x + z.w / 2 + (x - (x0 + x1) / 2) * k, z.y + z.h / 2 + (y - (y0 + y1) / 2) * k]); }
        const linea = () => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
        if (st.estilo === 'senal') { c.strokeStyle = '#1c211f'; c.lineWidth = 34; linea(); sombra(false); c.strokeStyle = '#f6c21c'; c.lineWidth = 6; c.setLineDash([30, 26]); linea(); c.setLineDash([]); } else { c.strokeStyle = col; c.lineWidth = 13; linea(); }
      } else {
        const t = a.tira; const mx = Math.max(...t); const mn = Math.min(...t); const an = z.w / t.length; const alto = z.h * 0.55; const suelo = z.y + z.h * 0.85; c.fillStyle = st.estilo === 'senal' ? '#f6c21c' : col;
        t.forEach((v, i) => { const q = alto * (0.3 + 0.7 * ((mx - v) / (mx - mn || 1))); c.beginPath(); c.roundRect(z.x + i * an, suelo - q, Math.max(2, an - 4), q, 3); c.fill(); });
      }
    }
    sombra(st.fondo !== 'via');
    const marca = (x, y, al, color = claro) => { c.fillStyle = '#f6c21c'; const w = 40; c.fillRect(al === 'right' ? x - 150 : x, y - 14, w, 7); texto('suna', al === 'right' ? x : x + w + 14, y, 38, { al, color, peso: 600 }); };
    if (st.estilo === 'linea') {
      let y = H - pie - 60; const an = (W - 2 * m) / Math.max(1, Math.min(3, ds.length)); const filas = Math.ceil(ds.length / 3);
      ds.forEach((d, i) => { const x = m + (i % 3) * an; const yy = y - (filas - 1 - Math.floor(i / 3)) * 150; texto(d[0], x, yy - 74, 32, { peso: 400, max: an - 20, color: 'rgba(255,255,255,.85)' }); texto(d[1], x, yy, 68, { max: an - 24 }); });
      const yt = y - Math.max(0, filas) * 150 - (filas ? 20 : 0); if (st.titulo) { texto(a.nombre, m, yt - 46, 56); texto(fDiaAnio(diaDe(a)), m, yt, 34, { peso: 400, color: 'rgba(255,255,255,.85)' }); }
      marca(m, H - pie + 30, 'left');
    } else if (st.estilo === 'grande') {
      const [p, ...r] = ds; let y = H - pie - 40; if (r.length) { texto(r.map((d) => d[1]).join('   ·   '), W / 2, y, 50, { al: 'center', peso: 500 }); y -= 90; }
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
  alSegmento(h.el, (s, v) => { st[s] = v; if (s === 'fondo' && v === 'foto' && !st.foto) h.el.querySelector('input[type=file]').click(); pintar(); });
  h.el.querySelector('.fichas').onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const k = b.dataset.d; let si; if (k === 'titulo' || k === 'trazo') si = st[k] = !st[k]; else if (st.datos.has(k)) { st.datos.delete(k); si = false; } else { st.datos.add(k); si = true; } b.setAttribute('aria-pressed', si); pintar(); };
  const dedos = new Map(); let sep = 0; const esc_ = () => cv.width / cv.clientWidth; let raf; const luego = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(pintar); };
  cv.addEventListener('pointerdown', (e) => { if (st.fondo !== 'foto') return; cv.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); sep = 0; });
  cv.addEventListener('pointermove', (e) => { const q = dedos.get(e.pointerId); if (!q) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size === 1) { st.x += (e.clientX - q[0]) * esc_(); st.y += (e.clientY - q[1]) * esc_(); } else { const [p, r] = [...dedos.values()]; const d = Math.hypot(p[0] - r[0], p[1] - r[1]); if (sep) st.z = Math.max(1, Math.min(5, st.z * (d / sep))); sep = d; } luego(); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, (e) => { dedos.delete(e.pointerId); sep = 0; });
  cv.addEventListener('wheel', (e) => { if (st.fondo !== 'foto') return; e.preventDefault(); st.z = Math.max(1, Math.min(5, st.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08))); luego(); }, { passive: false });

  const archivo = () => new Promise((ok, mal) => { const png = st.fondo === 'nada'; cv.toBlob((b) => (b ? ok(new File([b], `suna-${a.id}.${png ? 'png' : 'jpg'}`, { type: b.type })) : mal(new Error('No se pudo crear la imagen.'))), png ? 'image/png' : 'image/jpeg', 0.92); });
  const bajar = (f) => { const u = URL.createObjectURL(f); const l = document.createElement('a'); l.href = u; l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  h.el.querySelector('[data-bajar]').onclick = async () => { try { bajar(await archivo()); } catch (e) { aviso(e.message, true); } };
  h.el.querySelector('[data-enviar]').onclick = async () => { try { const f = await archivo(); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { bajar(f); aviso('Este navegador no abre el menú de compartir: guardé la imagen.'); } } catch (e) { if (e.name !== 'AbortError') aviso(e.message, true); } };
  pintar();
}
