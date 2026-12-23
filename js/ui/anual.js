// Resumen del año: tarjetas 9:16 para Instagram. Todo se dibuja en el dispositivo y solo existe en diciembre.
import * as D from '../datos.js';
import { disponible, resumenAnual, REGLAS } from '../anual.js';
import { fechaDe } from '../calculos.js';
import { icono, aviso, dur, n } from './base.js';

const W = 1080; const H = 1920; const M = 88; const ANCHO = W - 2 * M;
const ARRIBA = 262; const PIE = 1604;                      // Instagram tapa unos 250 px arriba y 300 abajo
const FUENTE = '"DIN Alternate","Bahnschrift","Avenir Next Condensed","Roboto Condensed",system-ui,sans-serif';
const ASFALTO = '#1c211f'; const AMARILLO = '#f6c21c'; const CONCRETO = '#eef0ed'; const BLANCO = '#ffffff';
const COLOR = { nadar: '#6db3ff', correr: '#ff8a5c', bici: '#3fd49a', otros: '#f6c21c' };
const COLOR_CLARO = { nadar: '#2a78d6', correr: '#c94f1d', bici: '#12805a', otros: '#8a6200' };
const fecha = (o) => { const f = new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', ...o }); return (dia) => f.format(fechaDe(dia)); };
const fDiaMes = fecha({ day: 'numeric', month: 'long' }); const fMes = fecha({ month: 'long' });
const plural = (x, uno, varios) => `${n(x)} ${x === 1 ? uno : varios}`;
const km = (m) => (m >= 1e5 ? n(m / 1000) : n(m / 1000, 1));
const mayus = (s) => s[0].toUpperCase() + s.slice(1);
const lista = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

// ───────── Herramientas de dibujo ─────────
/** Texto en una línea que nunca se sale: baja el tamaño hasta caber (cada sistema trae otra letra). Devuelve {w, tam}. */
function T(c, t, x, y, tam, { peso = 600, color = BLANCO, al = 'left', max = ANCHO } = {}) {
  const pon = () => { c.font = `${peso} ${tam}px ${FUENTE}`; return c.measureText(t); };
  let m = pon(); if (m.width > max) { tam = Math.max(20, Math.floor((tam * max) / m.width)); m = pon(); while (m.width > max && tam > 20) { tam--; m = pon(); } }
  c.fillStyle = color; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillText(t, x, y);
  return { w: m.width, tam };
}
/** Párrafo con saltos de línea; devuelve la línea base siguiente. */
function P(c, t, x, y, tam, { peso = 400, color = BLANCO, al = 'left', max = ANCHO, inter = 1.22 } = {}) {
  c.font = `${peso} ${tam}px ${FUENTE}`; const filas = [''];
  for (const w of t.split(' ')) { const p = filas.at(-1) ? `${filas.at(-1)} ${w}` : w; if (c.measureText(p).width > max && filas.at(-1)) filas.push(w); else filas[filas.length - 1] = p; }
  for (const f of filas) { T(c, f, x, y, tam, { peso, color, al, max }); y += tam * inter; }
  return y;
}
const caja = (c, x, y, w, h, r, color) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); c.fill(); };
const borde = (c, x, y, w, h, r, color, g) => { c.strokeStyle = color; c.lineWidth = g; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); };
const conAlfa = (c, a, fn) => { const antes = c.globalAlpha; c.globalAlpha = antes * a; fn(); c.globalAlpha = antes; };
/** Los íconos de la app, llevados al lienzo. */
function dibujarIcono(c, k, x, y, tam, color, grosor = 1.9) {
  const svg = icono(k); const p = new Path2D(); const e = tam / 24;
  for (const [, d] of svg.matchAll(/<path d="([^"]+)"/g)) p.addPath(new Path2D(d));
  for (const [, cx, cy, r] of svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)) { p.moveTo(+cx + +r, +cy); p.arc(+cx, +cy, +r, 0, 7); }
  c.save(); c.translate(x, y); c.scale(e, e); c.strokeStyle = color; c.lineWidth = grosor; c.lineCap = c.lineJoin = 'round'; c.stroke(p); c.restore();
}
/** Ícono del deporte; los que no tienen uno propio llevan un rombo de señal. */
function marcaDep(c, id, grupo, x, y, tam, color) {
  if (grupo !== 'otros' || id === 'fuerza') { dibujarIcono(c, grupo, x, y, tam, color); return; }
  const r = tam * 0.27; c.save(); c.translate(x + tam / 2, y + tam / 2); c.rotate(Math.PI / 4); borde(c, -r, -r, 2 * r, 2 * r, 5, color, tam * 0.08); c.restore();
}
/** Fondo liso, o la foto propia oscurecida (sin ctx.filter: Safari no lo tiene). */
function fondo(c, color, foto) {
  c.fillStyle = color; c.fillRect(0, 0, W, H); if (!foto) return;
  const k = Math.max(W / foto.width, H / foto.height); c.drawImage(foto, (W - foto.width * k) / 2, (H - foto.height * k) / 2, foto.width * k, foto.height * k);
  c.fillStyle = 'rgba(18,23,21,.74)'; c.fillRect(0, 0, W, H);
}
const periodo = (r) => (r.parcial ? `Desde el ${fDiaMes(r.desde)} de ${r.anio}` : r.completo ? `Todo ${r.anio}` : `${r.anio}, hasta el ${fDiaMes(r.hasta)}`);
/** Firma igual en todas: cada tarjeta se comparte suelta y tiene que decir qué periodo cubre. */
function firma(c, r, tinta, raya = AMARILLO) {
  caja(c, M, PIE - 17, 46, 9, 0, raya); T(c, 'suna', M + 62, PIE, 44, { color: tinta, max: 200 });
  T(c, periodo(r), W - M, PIE, 34, { color: tinta, al: 'right', peso: 500, max: 660 });
}
/** Vía con curvas en perspectiva: se adelgaza hacia el horizonte y se desvanece abajo, antes de la firma. */
function via(c, y0, y1, foto) {
  const N = 220; const pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N; const p = t ** 1.9; pts.push([W * 0.5 + -Math.sin(t * 4.3 + 0.35) * (40 + 330 * t) * (1 - t * 0.45), y0 + (y1 - y0) * p, 7 + 470 * p]); }
  const lado = (f) => { c.beginPath(); pts.forEach(([x, y, a], i) => (i ? c.lineTo(x - a * f, y) : c.moveTo(x - a * f, y))); for (let i = N; i >= 0; i--) { const [x, y, a] = pts[i]; c.lineTo(x + a * f, y); } c.closePath(); };
  const desvanece = (r, g, b) => { const q = c.createLinearGradient(0, y1 - 200, 0, y1); q.addColorStop(0, `rgb(${r},${g},${b})`); q.addColorStop(1, `rgba(${r},${g},${b},0)`); return q; };
  c.fillStyle = desvanece(foto ? 43 : 52, foto ? 50 : 60, foto ? 47 : 57); lado(0.5); c.fill();
  c.fillStyle = desvanece(238, 240, 237); for (const s of [-1, 1]) { c.beginPath(); pts.forEach(([x, y, a]) => c.lineTo(x + s * a * 0.5, y)); for (let i = N; i >= 0; i--) c.lineTo(pts[i][0] + s * pts[i][2] * 0.535, pts[i][1]); c.fill(); }
  c.fillStyle = desvanece(246, 194, 28); const en = (q) => pts[Math.min(N, Math.round(q ** (1 / 1.9) * N))];
  for (let q = 0.012; q < 1; q *= 1.42) {                  // cada raya mide lo mismo sobre el suelo, así que crece al acercarse
    const i0 = pts.indexOf(en(q)); const i1 = pts.indexOf(en(Math.min(1, q * 1.2))); if (i1 <= i0) continue;
    c.beginPath(); for (let i = i0; i <= i1; i++) c.lineTo(pts[i][0] - pts[i][2] * 0.022, pts[i][1]); for (let i = i1; i >= i0; i--) c.lineTo(pts[i][0] + pts[i][2] * 0.022, pts[i][1]); c.fill();
  }
}

// ───────── Tarjetas: {id, titulo, alt, pintar(c, r, foto)} ─────────
const TARJETAS = [
  {
    id: 'portada', titulo: 'Portada', alt: (r) => `Mi ${r.anio} en movimiento. ${plural(r.cantidad, 'entreno', 'entrenos')}. ${periodo(r)}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto); const y = ARRIBA + 480;
      T(c, 'Mi', M, ARRIBA + 90, 120, { peso: 500 });
      T(c, String(r.anio), W / 2, y, 520, { peso: 700, color: AMARILLO, al: 'center', max: ANCHO + 24 });
      T(c, 'en movimiento', W - M, y + 128, 120, { peso: 500, al: 'right' });
      via(c, y + 200, PIE - 50, foto);
      const w = 540; const h = 206; const x = M; const yy = PIE - 420; for (const q of [90, w - 106]) caja(c, x + q, yy + h - 20, 16, 130, 0, '#aeb8b2'); caja(c, x, yy, w, h, 30, AMARILLO); borde(c, x + 13, yy + 13, w - 26, h - 26, 20, ASFALTO, 6);
      const q = T(c, n(r.cantidad), x + 44, yy + 148, 124, { peso: 700, color: ASFALTO, max: 220 }); P(c, r.cantidad === 1 ? 'entreno registrado' : 'entrenos registrados', x + 44 + q.w + 24, yy + 96, 46, { color: ASFALTO, peso: 600, max: w - q.w - 100, inter: 1.1 });
      firma(c, r, BLANCO);
    },
  },
  {
    id: 'tiempo', titulo: 'Tiempo', alt: (r) => `${plural(Math.floor(r.tiempo / 3600), 'hora', 'horas')} en movimiento en ${plural(r.cantidad, 'entreno', 'entrenos')}.`,
    pintar(c, r, foto) {
      fondo(c, AMARILLO, foto); const t = foto ? BLANCO : ASFALTO; const h = Math.floor(r.tiempo / 3600); const corto = h < 1; const y = ARRIBA + 400;
      T(c, n(corto ? Math.floor(r.tiempo / 60) : h), M - 10, y, 540, { peso: 700, color: foto ? AMARILLO : t });
      T(c, corto ? 'minutos en movimiento' : `hora${h === 1 ? '' : 's'} en movimiento`, M, y + 108, 92, { color: t });
      const dd = Math.floor(h / 24); const hh = h % 24;
      if (dd) T(c, `Son ${plural(dd, 'día', 'días')}${hh ? ` y ${plural(hh, 'hora', 'horas')}` : ''} sin parar ni a dormir.`, M, y + 186, 52, { color: t, peso: 400 });
      // Una raya de vía por cada hora
      if (!corto) {
        const y0 = y + 256; const alto = 350; let cols = 12; while (Math.ceil(h / cols) * (ANCHO / cols) * 0.55 > alto) cols++;
        const pw = ANCHO / cols; const ph = pw * 0.55;
        for (let i = 0; i < h; i++) caja(c, M + (i % cols) * pw, y0 + Math.floor(i / cols) * ph, pw * 0.76, ph * 0.42, 0, t);
        T(c, 'Cada raya es una hora', M, y0 + Math.ceil(h / cols) * ph + 40, 36, { color: t, peso: 500 });
      }
      caja(c, M, PIE - 262, ANCHO, 4, 0, t);
      const m = W / 2 + 20; T(c, n(r.cantidad), M, PIE - 156, 100, { color: t, max: 380 }); T(c, r.cantidad === 1 ? 'entreno' : 'entrenos', M, PIE - 106, 40, { color: t, peso: 500, max: 380 });
      T(c, `${r.minutosPorSesion} min`, m, PIE - 156, 100, { color: t, max: 380 }); T(c, 'en promedio cada uno', m, PIE - 106, 40, { color: t, peso: 500, max: 380 });
      firma(c, r, t, foto ? AMARILLO : ASFALTO);
    },
  },
  {
    id: 'deportes', titulo: 'Deportes', alt: (r) => `Tiempo por deporte: ${r.deportes.slice(0, 6).map((d) => `${d.nombre}, ${dur(d.tiempo, true)}`).join('; ')}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto); const p = r.deportes[0]; const uno = r.deportes.length === 1;
      T(c, uno ? 'Un solo deporte' : `${n(r.deportes.length)} deportes`, M - 6, ARRIBA + 170, 210, { peso: 700 });
      P(c, uno ? `${p.nombre}, de principio a fin.` : `El ${Math.round(p.parte * 100)} % del tiempo fue ${p.nombre.toLowerCase()}.`, M, ARRIBA + 262, 56, { color: '#d5dcd8' });
      let xs = r.deportes; if (xs.length > 6) { const resto = xs.slice(5); xs = [...xs.slice(0, 5), { nombre: `Y ${resto.length} más`, grupo: 'otros', tiempo: resto.reduce((s, d) => s + d.tiempo, 0), cantidad: resto.reduce((s, d) => s + d.cantidad, 0) }]; }
      // Carriles: el largo de cada uno es su tiempo
      const y0 = ARRIBA + 350; const paso = Math.min(200, (PIE - 90 - y0) / xs.length); const mx = Math.max(...xs.map((d) => d.tiempo));
      xs.forEach((d, i) => {
        const y = y0 + i * paso; const col = COLOR[d.grupo]; const w = Math.max(16, (ANCHO * d.tiempo) / mx);
        marcaDep(c, d.id, d.grupo, M, y + 2, 60, col); T(c, d.nombre, M + 80, y + 50, 56, { max: 330 });
        T(c, dur(d.tiempo, true), W - M, y + 50, 56, { al: 'right', max: 270 }); T(c, plural(d.cantidad, 'vez', 'veces'), W - M - 290, y + 49, 36, { al: 'right', peso: 400, color: '#b8c2bd', max: 170 });
        const by = y + 78; const bh = Math.min(52, paso - 108); caja(c, M, by, ANCHO, bh, 0, 'rgba(255,255,255,.08)'); caja(c, M, by, w, bh, 0, col);
        c.fillStyle = 'rgba(28,33,31,.55)'; for (let x = M + 26; x < M + w - 40; x += 74) c.fillRect(x, by + bh / 2 - 3, 38, 6);
      });
      firma(c, r, BLANCO);
    },
  },
  {
    id: 'distancia', titulo: 'Distancia', si: (r) => r.distancia >= 1000, alt: (r) => `${km(r.distancia)} kilómetros. ${textoEquivalencia(r)}`,
    pintar(c, r, foto) {
      fondo(c, CONCRETO, foto); const t = foto ? BLANCO : ASFALTO; const cols = foto ? COLOR : COLOR_CLARO;
      // Mojón de carretera
      const x = M; const w = ANCHO; const y = ARRIBA; const base = y + 640; if (!foto) caja(c, 0, base, W, 12, 0, ASFALTO);
      c.save(); c.beginPath(); c.moveTo(x, base); c.lineTo(x, y + 210); c.bezierCurveTo(x, y - 60, x + w, y - 60, x + w, y + 210); c.lineTo(x + w, base); c.closePath(); c.clip(); c.fillStyle = ASFALTO; c.fillRect(x, y, w, 700); c.fillStyle = AMARILLO; c.fillRect(x, y, w, 220); c.restore();
      T(c, 'Kilómetro', W / 2, y + 160, 92, { color: ASFALTO, al: 'center', peso: 700, max: 700 }); T(c, km(r.distancia), W / 2, y + 560, 430, { al: 'center', peso: 700, max: w - 90 });
      const e = r.equivalencia; const mar = e.tipo === 'maraton'; const resto = Math.floor(e.resto / 1000);
      T(c, 'La distancia de', M, base + 88, 50, { color: t, peso: 400 }); T(c, mar ? plural(e.n, 'maratón', 'maratones') : plural(e.n, 'vuelta', 'vueltas'), M, base + 212, 132, { color: t, peso: 700 });
      T(c, mar ? (resto ? `y todavía me sobran ${resto} km` : 'de 42,195 km') : 'a una pista de 400 metros', M, base + 282, 50, { color: t, peso: 400 });
      const xs = r.distancias; const an = ANCHO / Math.max(2, Math.min(4, xs.length)); const y3 = PIE - 250;
      xs.forEach((d, i) => { const xx = M + i * an; caja(c, xx, y3 - 40, an - 22, 10, 0, cols[d.grupo]); marcaDep(c, null, d.grupo, xx - 4, y3 - 8, 56, cols[d.grupo]); T(c, km(d.metros), xx, y3 + 124, 76, { color: t, max: an - 40 }); T(c, { correr: 'km corriendo', nadar: 'km nadando', bici: 'km en bici', otros: 'km caminando' }[d.grupo], xx, y3 + 166, 34, { color: t, peso: 500, max: an - 24 }); });
      firma(c, r, t, foto ? AMARILLO : ASFALTO);
    },
  },
  {
    id: 'dias', titulo: 'Días', alt: (r) => `Mapa de calor: ${n(r.diasActivos)} días con entreno de ${n(r.diasPosibles)}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto);
      const a = T(c, n(r.diasActivos), M - 6, ARRIBA + 190, 260, { peso: 700, color: AMARILLO, max: 520 }); const xd = M + a.w + 26;
      T(c, r.diasActivos === 1 ? 'día' : 'días', xd, ARRIBA + 88, 84, { max: ANCHO - a.w - 30 }); T(c, 'con entreno', xd, ARRIBA + 184, 84, { max: ANCHO - a.w - 30 });
            const y1 = P(c, `De ${n(r.diasPosibles)} posibles: ${Math.round((r.diasActivos / r.diasPosibles) * 100)} % de los días.`, M, ARRIBA + 278, 50, { color: '#d5dcd8' });
      const nivel = (s) => (s < 1800 ? '#6b5a1f' : s < 3600 ? '#a98a1d' : s < 5400 ? AMARILLO : '#fff0b0');
      const celda = (d, x, y, l) => { if (d.estado === 'activo') caja(c, x, y, l, l, 6, nivel(d.tiempo)); else if (d.estado === 'descanso') caja(c, x, y, l, l, 6, foto ? 'rgba(255,255,255,.12)' : '#343c39'); else borde(c, x + 1.5, y + 1.5, l - 3, l - 3, 5, 'rgba(255,255,255,.13)', 2); };
      const mes = (d) => fechaDe(d.dia).getUTCMonth(); const meses = r.mesFinal - r.mesInicial + 1; const y0 = y1 + 24; const dispo = PIE - 160 - y0;
      if (meses > 6) {
        // Año largo: dos semestres, una columna por semana y el lunes arriba
        const cel = Math.min(ANCHO / 27, (dispo / 2 - 80) / 7);
        [0, 6].forEach((m0, i) => {
          const y = y0 + i * (dispo / 2); const ds = r.dias.filter((d) => mes(d) >= m0 && mes(d) < m0 + 6); const corr = (ds[0].dia + 3) % 7; let ult = -1;
          ds.forEach((d, j) => { const k = j + corr; const x = M + Math.floor(k / 7) * cel; if (mes(d) !== ult) { ult = mes(d); T(c, mayus(fMes(d.dia)).slice(0, 3), x + (k % 7 ? cel : 0), y + 34, 36, { peso: 500, max: 110 }); } celda(d, x, y + 52 + (k % 7) * cel, cel * 0.88); });
        });
      } else {
        // Pocos meses: un calendario por mes
        const cols = meses <= 2 ? 1 : 2; const filas = Math.ceil(meses / cols); const gx = 60; const mw = (ANCHO - gx * (cols - 1)) / cols; const mh = dispo / filas; const cel = Math.min(mw / 7, (mh - 74) / 6);
        for (let i = 0; i < meses; i++) {
          const x = M + (i % cols) * (mw + gx); const y = y0 + Math.floor(i / cols) * mh; const ds = r.dias.filter((d) => mes(d) === r.mesInicial + i); const corr = (ds[0].dia + 3) % 7;
          T(c, mayus(fMes(ds[0].dia)), x, y + 36, 44, { max: mw }); ds.forEach((d, j) => { const k = j + corr; celda(d, x + (k % 7) * cel, y + 56 + Math.floor(k / 7) * cel, cel * 0.88); });
        }
      }
      let x = M; for (const [col, t] of [['#6b5a1f', 'menos de 30 min'], ['#a98a1d', '30 a 60'], [AMARILLO, '60 a 90'], ['#fff0b0', 'más de 90']]) { caja(c, x, PIE - 124, 32, 32, 5, col); x += 44 + T(c, t, x + 44, PIE - 98, 31, { peso: 400, max: 232 }).w + 24; }
      firma(c, r, BLANCO);
    },
  },
  {
    id: 'constancia', titulo: 'Constancia', si: (r) => r.racha.mejor >= 2, alt: (r) => `Racha de ${r.racha.mejor} semanas seguidas. Mejor semana: ${dur(r.mejorSemana.tiempo, true)}.`,
    pintar(c, r, foto) {
      fondo(c, AMARILLO, foto); const t = foto ? BLANCO : ASFALTO; const s = r.racha;
      const a = T(c, n(s.mejor), M - 10, ARRIBA + 330, 450, { peso: 700, color: foto ? AMARILLO : t, max: 560 });
      const x = M + a.w + 30; const mx = W - M - x; T(c, 'semanas', x, ARRIBA + 220, 100, { color: t, max: mx }); T(c, 'seguidas', x, ARRIBA + 325, 100, { color: t, max: mx });
      P(c, s.todas ? 'Ni una sola semana en blanco.' : s.viva ? 'Es mi racha más larga y sigue viva.' : 'Esa fue mi racha más larga.', M, ARRIBA + 430, 56, { color: t });
      // Todas las semanas; la mejor resaltada
      const ss = r.semanas; const alto = 370; const suelo = ARRIBA + 560 + alto; const an = ANCHO / ss.length; const tope = Math.max(...ss.map((q) => q.total)); const im = ss.findIndex((q) => q.lunes === r.mejorSemana.lunes);
      ss.forEach((q, i) => { const h = Math.max(q.total ? 10 : 4, (alto * q.total) / tope); if (i === im) caja(c, M + i * an, suelo - h, an * 0.78, h, 0, foto ? AMARILLO : t); else conAlfa(c, foto ? 0.45 : 0.32, () => caja(c, M + i * an, suelo - h, an * 0.78, h, 0, t)); });
      caja(c, M, suelo + 10, ANCHO, 6, 0, t);
      let ult = -1; let libre = 0; ss.forEach((q, i) => { const d = Math.max(q.lunes, r.desde); const m = fechaDe(d).getUTCMonth(); const xx = M + i * an; if (m === ult) return; ult = m; if (xx >= libre && xx < W - M - 50) libre = xx + 6 + T(c, fMes(d).slice(0, 3), xx, suelo + 54, 30, { color: t, peso: 500, max: 90 }).w; });
      const m = r.mejorSemana; const y = suelo + 158; T(c, `Mi mejor semana: ${dur(m.tiempo, true)}`, M, y, 74, { color: t, peso: 700 });
      T(c, `${mayus(rangoSemana(m.lunes))}`, M, y + 66, 48, { color: t, peso: 400 }); T(c, `${plural(m.cantidad, 'entreno', 'entrenos')} en ${plural(m.dias, 'día', 'días')}${m.distancia >= 1000 ? `, ${km(m.distancia)} km` : ''}`, M, y + 124, 48, { color: t, peso: 400 });
      firma(c, r, t, foto ? AMARILLO : ASFALTO);
    },
  },
  {
    id: 'sesion', titulo: 'La más larga', alt: (r) => `Sesión más larga: ${r.larga.deporte}, ${dur(r.larga.duracion, true)}, el ${fDiaMes(r.larga.dia)}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto); const l = r.larga; const col = COLOR[l.grupo]; const cx = W / 2; const R0 = 396; const cy = ARRIBA + R0;
      // Cada vuelta del reloj es una hora
      const horas = l.duracion / 3600; const v = Math.max(1, Math.min(8, Math.ceil(horas))); const g = Math.min(46, 190 / v - 12);
      for (let i = 0; i < v; i++) {
        const rr = R0 - g / 2 - i * (g + 12); const f = Math.max(0, Math.min(1, horas - i)); const paso = Math.PI / 30; c.lineWidth = g; c.lineCap = 'butt'; c.strokeStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.stroke();
        c.strokeStyle = col; c.beginPath(); c.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI); c.stroke();
        c.strokeStyle = 'rgba(28,33,31,.6)'; c.lineWidth = 5; c.setLineDash([rr * paso * 0.9, rr * paso * 1.1]); c.beginPath(); c.arc(cx, cy, rr, -Math.PI / 2 + paso * 0.5, -Math.PI / 2 + Math.max(paso * 0.5, f * 2 * Math.PI)); c.stroke(); c.setLineDash([]);
      }
      const dentro = 2 * (R0 - v * (g + 12)) - 50; const mt = Math.floor(l.duracion / 60); const h = Math.floor(mt / 60);
      marcaDep(c, l.dep, l.grupo, cx - 40, cy - 186, 80, col); T(c, h ? `${h}:${String(mt % 60).padStart(2, '0')}` : `${mt}`, cx, cy + 62, 230, { peso: 700, al: 'center', max: dentro }); T(c, h ? 'horas' : 'minutos', cx, cy + 122, 48, { al: 'center', peso: 500, max: dentro - 90 });
      const y = cy + R0 + 112; T(c, 'Mi sesión más larga', M, y, 92, { peso: 700 });
      P(c, `${l.deporte}${l.distancia >= 1000 ? `, ${km(l.distancia)} km` : ''}. ${mayus(fDiaMes(l.dia))}.`, M, y + 70, 52, { color: '#d5dcd8' });
      const d = r.dura; const yy = PIE - 214;
      if (d && d.id !== l.id) { caja(c, M, yy - 78, ANCHO, 3, 0, 'rgba(255,255,255,.28)'); caja(c, M, yy - 44, 10, 140, 0, COLOR[d.grupo]); T(c, r.sinPulso ? 'La más exigente con pulso medido' : 'La más exigente', M + 36, yy, 58, { max: ANCHO - 36 }); T(c, `${d.deporte}${d.distancia >= 1000 ? ` de ${km(d.distancia)} km` : ''} en ${dur(d.duracion, true)}, ${fDiaMes(d.dia)}`, M + 36, yy + 48, 42, { peso: 400, color: '#d5dcd8', max: ANCHO - 36 }); T(c, `${d.fcMedia ? `Pulso medio de ${d.fcMedia}. ` : ''}Carga ${d.estimada ? 'estimada' : 'de entreno'}: ${n(d.carga)}`, M + 36, yy + 92, 36, { peso: 400, color: '#b8c2bd', max: ANCHO - 36 }); }
      firma(c, r, BLANCO);
    },
  },
  {
    id: 'marcas', titulo: 'Marcas', si: (r) => r.marcas.length, alt: (r) => `Mejores marcas de las sesiones con detalle: ${r.marcas.map((g) => `${g.nombre}${g.provisional ? ' (provisional)' : ''}: ${g.marcas.map((m) => `${m.nombre} en ${dur(m.t)}`).join(', ')}`).join('. ')}.`,
    pintar(c, r, foto) {
      fondo(c, CONCRETO, foto); const t = foto ? BLANCO : ASFALTO; const cols = foto ? COLOR : COLOR_CLARO; const gs = r.marcas; const g0 = [...gs].sort((a, b) => b.marcas.length - a.marcas.length || b.sesiones - a.sesiones)[0]; const top = g0.marcas.at(-1);
      T(c, 'Mis mejores marcas', M, ARRIBA + 84, 104, { color: t, peso: 700 }); const parte = gs.some((g) => g.sinDetalle);
      if (parte) T(c, 'De las sesiones con detalle', M, ARRIBA + 146, 46, { color: t, peso: 400 });
      // Tablero con la marca principal
      const y = ARRIBA + (parte ? 186 : 130); caja(c, M, y, ANCHO, 430, 36, ASFALTO); if (foto) borde(c, M, y, ANCHO, 430, 36, 'rgba(255,255,255,.35)', 3);
      dibujarIcono(c, g0.grupo, M + 44, y + 38, 78, COLOR[g0.grupo]); T(c, `${top.nombre} de ${g0.nombre.toLowerCase()}`, M + 142, y + 98, 62, { max: ANCHO - 190 });
      T(c, dur(top.t), W / 2, y + 340, 270, { peso: 700, color: AMARILLO, al: 'center', max: ANCHO - 90 }); T(c, mayus(fDiaMes(top.dia)), W / 2, y + 398, 38, { al: 'center', peso: 400, color: '#d5dcd8' });
      const filas = []; for (const g of [g0, ...gs.filter((q) => q !== g0)]) { const ms = g.marcas.filter((m) => m !== top); if (ms.length) filas.push(...(gs.length > 1 ? [{ g }] : []), ...ms.slice(-(gs.length > 2 ? 2 : 4)).map((m) => ({ m }))); }
      const y0 = y + 436; const pr = gs.filter((g) => g.provisional); const paso = Math.min(128, (PIE - 84 - (pr.length ? 56 : 0) - y0) / Math.max(1, filas.length)); const e = Math.min(1, paso / 84); let yy = y0;
      for (const f of filas) { yy += paso; if (f.g) T(c, f.g.nombre, M, yy, 46 * e, { color: cols[f.g.grupo], peso: 700 }); else { T(c, f.m.nombre, M, yy, 60 * e, { color: t, peso: 500, max: 420 }); T(c, dur(f.m.t), W - M, yy, 70 * e, { color: t, al: 'right', peso: 700, max: 400 }); conAlfa(c, 0.2, () => caja(c, M, yy + 18 * e, ANCHO, 2, 0, t)); } }
      if (pr.length) T(c, `Provisional: ${lista(pr.map((g) => `${plural(g.sinDetalle, 'sesión', 'sesiones')} de ${g.nombre.toLowerCase()}`))} sin detalle`, M, PIE - 78, 34, { color: t, peso: 400 });
      firma(c, r, t, foto ? AMARILLO : ASFALTO);
    },
  },
  {
    id: 'perfil', titulo: 'Perfil', si: (r) => r.cantidad >= 5, alt: (r) => `Mi perfil: ${r.perfil.titulo}. ${reglasPerfil(r).map((x) => `${x[0]}: ${x[1]}`).join('. ')}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto); const p = r.perfil;
      // Señal preventiva
      const cx = W / 2; const cy = ARRIBA + 270; const L = 372; c.save(); c.translate(cx, cy); c.rotate(Math.PI / 4); caja(c, -L / 2, -L / 2, L, L, 34, AMARILLO); borde(c, -L / 2 + 15, -L / 2 + 15, L - 30, L - 30, 22, ASFALTO, 8); c.restore();
      if (p.motivo === 'tri') { dibujarIcono(c, 'nadar', cx - 62, cy - 172, 124, ASFALTO, 2.1); dibujarIcono(c, 'bici', cx - 148, cy - 24, 134, ASFALTO, 2.1); dibujarIcono(c, 'correr', cx + 20, cy - 28, 134, ASFALTO, 2.1); } else marcaDep(c, r.deportes[0].id, r.deportes[0].grupo, cx - 120, cy - 120, 240, ASFALTO);
      T(c, p.base, cx, ARRIBA + 690, 190, { peso: 700, al: 'center' }); if (p.cuando) T(c, p.cuando, cx, ARRIBA + 800, 110, { peso: 500, al: 'center', color: AMARILLO });
      let y = ARRIBA + 910;
      for (const [k, v, regla] of reglasPerfil(r)) { caja(c, M, y - 40, 8, 116, 0, AMARILLO); T(c, k, M + 34, y, 46, { peso: 700, max: ANCHO - 34 }); T(c, v, M + 34, y + 44, 38, { peso: 400, max: ANCHO - 34, color: '#e4e9e6' }); T(c, regla, M + 34, y + 80, 30, { peso: 400, max: ANCHO - 34, color: '#a9b4ae' }); y += 136; }
      firma(c, r, BLANCO);
    },
  },
  {
    id: 'resumen', titulo: 'Resumen', alt: (r) => `Mi ${r.anio}: ${dur(r.tiempo, true)}, ${km(r.distancia)} km, ${plural(r.cantidad, 'entreno', 'entrenos')}, ${plural(r.diasActivos, 'día activo', 'días activos')}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto); const y = ARRIBA; const alto = PIE - 80 - y; const t = ASFALTO;
      caja(c, M - 30, y, ANCHO + 60, alto, 52, AMARILLO); borde(c, M - 12, y + 18, ANCHO + 24, alto - 36, 38, t, 9);
      const x = M + 34; const w = ANCHO - 68;
      T(c, `Mi ${r.anio}`, x, y + 170, 156, { color: t, peso: 700, max: w - 270 }); T(c, r.cantidad >= 5 ? r.perfil.titulo : 'en movimiento', x, y + 238, 50, { color: t, peso: 500, max: w });
      const gs = [...new Set(r.deportes.slice(0, 3).map((d) => d.grupo).filter((g) => g !== 'otros'))]; gs.forEach((g, i) => dibujarIcono(c, g, x + w - (gs.length - i) * 82 + 4, y + 84, 74, t, 2));
      caja(c, x, y + 276, w, 5, 0, t);
      const hs = Math.floor(r.tiempo / 3600); const datos = [hs ? [n(hs), hs === 1 ? 'hora' : 'horas'] : [n(Math.floor(r.tiempo / 60)), 'minutos'], r.distancia >= 1000 ? [km(r.distancia), 'kilómetros'] : [`${r.minutosPorSesion}`, 'minutos por entreno'], [n(r.cantidad), r.cantidad === 1 ? 'entreno' : 'entrenos'], [n(r.diasActivos), r.diasActivos === 1 ? 'día activo' : 'días activos']];
      datos.forEach(([v, e], i) => { const cx = x + (i % 2) * (w / 2 + 14); const cy = y + 414 + Math.floor(i / 2) * 192; T(c, v, cx, cy, 128, { color: t, peso: 700, max: w / 2 - 26 }); T(c, e, cx, cy + 46, 38, { color: t, peso: 500, max: w / 2 - 26 }); });
      // Barra de reparto por deporte
      const yb = y + 690; caja(c, x, yb, w, 5, 0, t); T(c, 'En qué se fue el tiempo', x, yb + 62, 42, { color: t, max: w });
      const ds = r.deportes.length <= 4 ? r.deportes : [...r.deportes.slice(0, 3), { nombre: 'Otros', parte: 1 - r.deportes.slice(0, 3).reduce((s, d) => s + d.parte, 0) }]; const pct = enteros(ds.map((q) => q.parte)); let bx = x; const alfa = [1, 0.62, 0.38, 0.2];
      ds.forEach((q, i) => { const bw = w * q.parte; conAlfa(c, alfa[i], () => caja(c, bx, yb + 86, Math.max(3, bw - (i < ds.length - 1 ? 6 : 0)), 54, 0, t)); bx += bw; const cx = x + (i % 2) * (w / 2 + 14); const cy = yb + 194 + Math.floor(i / 2) * 52; conAlfa(c, alfa[i], () => caja(c, cx, cy - 27, 28, 28, 0, t)); T(c, `${q.nombre} ${pct[i]} %`, cx + 42, cy, 38, { color: t, peso: 500, max: w / 2 - 66 }); });
      const yl = yb + 282; caja(c, x, yl, w, 5, 0, t); const lineas = [r.racha.mejor >= 2 && ['Racha', `${r.racha.mejor} semanas`], ['Mejor semana', dur(r.mejorSemana.tiempo, true)], ['Más larga', `${r.larga.deporte}, ${dur(r.larga.duracion, true)}`]].filter(Boolean);
      lineas.forEach((q, i) => { const cy = yl + 68 + i * 62; T(c, q[0], x, cy, 44, { color: t, peso: 500, max: w * 0.38 }); T(c, q[1], x + w, cy, 50, { color: t, peso: 700, al: 'right', max: w * 0.6 }); });
      firma(c, r, BLANCO);
    },
  },
];
/** Porcentajes enteros que suman 100. */
function enteros(ps) { const b = ps.map((p) => Math.floor(p * 100 + 1e-9)); const falta = 100 - b.reduce((s, x) => s + x, 0); ps.map((p, i) => [p * 100 - b[i], i]).sort((a, z) => z[0] - a[0]).slice(0, falta).forEach(([, i]) => b[i]++); return b; }
function textoEquivalencia(r) {
  const e = r.equivalencia; if (!e) return '';
  if (e.tipo === 'pista') return `La distancia de ${plural(e.n, 'vuelta', 'vueltas')} a una pista de 400 metros.`;
  const resto = Math.floor(e.resto / 1000); return `La distancia de ${plural(e.n, 'maratón', 'maratones')}${resto ? `, y todavía me sobran ${resto} km` : ''}.`;
}
function rangoSemana(l) { const a = fechaDe(l); const b = fechaDe(l + 6); return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()} al ${fDiaMes(l + 6)}` : `${fDiaMes(l)} al ${fDiaMes(l + 6)}`; }
function reglasPerfil(r) {
  const p = r.perfil; const R = REGLAS; const pct = (x) => `${Math.round(x * 100)} %`; const f = p.franjas;
  const tri = ['nadar', 'bici', 'correr'].map((g) => r.deportes.find((d) => d.id === g)).filter(Boolean);
  const que = { tri: ['Nado, pedaleo y corro', tri.map((d) => `${d.nombre} ${d.cantidad}`).join(', '), `Regla: ${R.sesionesDeporte} sesiones o más de cada uno`], dominio: ['Un deporte manda', `${r.deportes[0].nombre}: ${pct(r.deportes[0].parte)} del tiempo`, `Regla: ${pct(R.dominio)} del tiempo o más`], variedad: ['Me gusta variar', lista(p.frecuentes.slice(0, 4).map((d) => d.nombre)), `Regla: 3 deportes o más con ${R.sesionesDeporte} sesiones`], mixto: ['Sin un deporte dominante', `${r.deportes[0].nombre}: ${pct(r.deportes[0].parte)} del tiempo`, `Regla: ninguno llega al ${pct(R.dominio)}`] }[p.motivo];
  const mj = r.semanaTipo.reduce((m, x, i) => (x.activos > r.semanaTipo[m].activos ? i : m), 0); const dt = r.semanaTipo[mj]; const nom = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][mj]; const varios = (x) => (/s$/.test(nom) ? nom : x === 1 ? nom : `${nom}s`);
  return [que,
    !p.horaFiable ? [`Mi día es el ${nom}`, `${dt.activos} de ${dt.total} ${varios(dt.total)} con entreno`, 'Regla: el día de la semana que más veces entrené'] : [p.parteFranja >= R.franja ? { mañana: 'Prefiero la mañana', tarde: 'La tarde es mía', noche: 'Entreno al final del día' }[p.franja] : 'Cualquier hora sirve', `Mañana ${f.mañana}, tarde ${f.tarde}, noche ${f.noche}`, `Regla: la mitad o más en una franja${p.conHora < r.cantidad ? `, entre los ${p.conHora} con hora registrada` : ''}`],
    [p.constante ? 'No suelto el ritmo' : 'Voy por temporadas', `${p.semanasActivas} de ${p.semanas} semanas con entreno`, `Regla: constante desde el ${pct(R.constancia)} de las semanas`]];
}

// ───────── Generación de imágenes ─────────
export const tarjetasDe = (r) => (r.vacio ? [] : TARJETAS.filter((t) => !t.si || t.si(r)));
let lienzo;                                                // uno solo: diez lienzos de este tamaño agotan la memoria de un iPhone
/** Dibuja una tarjeta y entrega el archivo listo para compartir. PNG; con foto, JPG, que pesa mucho menos. */
export async function archivoDe(t, i, r, foto = null) {
  lienzo ||= Object.assign(document.createElement('canvas'), { width: W, height: H }); const c = lienzo.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.setLineDash([]); c.clearRect(0, 0, W, H); t.pintar(c, r, foto);
  const tipo = foto ? 'image/jpeg' : 'image/png'; const b = await new Promise((ok) => { lienzo.toBlob(ok, tipo, 0.92); });
  if (!b) throw new Error('No se pudo crear la imagen.');
  return new File([b], `suna-${r.anio}-${String(i + 1).padStart(2, '0')}-${t.id}.${foto ? 'jpg' : 'png'}`, { type: tipo });
}

// ───────── Pantalla ─────────
const st = { i: 0, foto: null, vFoto: 0, clave: null, items: [], turno: 0 };   // sobrevive a los redibujos de app.js por sincronización
let salir = null; let refrescar = null;
const soltar = () => { for (const x of st.items) if (x?.url) URL.revokeObjectURL(x.url); st.items = []; st.clave = null; st.turno++; };
const mensaje = (cont, h1, titulo, texto) => { soltar(); st.foto = null; st.i = 0; cont.innerHTML = `<div class="titulo"><a class="redondo" href="#/" aria-label="Volver">${icono('atras')}</a><h1>${h1}</h1></div><div class="anual-cerrado"><i></i><h2>${titulo}</h2><p>${texto}</p><a class="btn" href="#/">Ir al inicio</a></div>`; };

export function anual(cont) {
  salir?.(); const ahora = new Date();
  if (!disponible(ahora)) { mensaje(cont, 'Resumen del año', 'Vuelve el 1 de diciembre', 'El resumen se abre solo en diciembre, cuando el año ya tiene qué contar.'); return undefined; }
  const r = resumenAnual(D.actividades(), ahora.getFullYear());
  if (r.vacio) { mensaje(cont, `Resumen de ${r.anio}`, `Todavía no hay entrenos de ${r.anio}`, 'Cuando registres el primero, aquí aparece tu resumen.'); return undefined; }
  const ts = tarjetasDe(r); st.i = Math.min(st.i, ts.length - 1);
  cont.innerHTML = `<section class="anual" aria-label="Resumen de ${r.anio}">
    <div class="an-barra" aria-hidden="true">${ts.map(() => '<i></i>').join('')}</div>
    <header><h1>Mi ${r.anio}</h1><span class="an-paso" aria-live="polite"></span><a class="redondo" href="#/" aria-label="Cerrar el resumen">${icono('cerrar')}</a></header>
    <div class="an-escena"><button type="button" class="an-flecha" data-ir="-1" aria-label="Tarjeta anterior">${icono('atras')}</button><div class="an-marco"><img alt="" draggable="false" hidden><p class="an-espera">Dibujando…</p></div><button type="button" class="an-flecha" data-ir="1" aria-label="Tarjeta siguiente">${icono('adelante')}</button></div>
    <footer><p class="an-pista"></p><div class="an-botones"><button type="button" class="btn" data-una disabled>${icono('compartir')}Compartir esta</button><button type="button" class="btn sec" data-todas disabled>Compartir todas</button><button type="button" class="btn sec" data-bajar disabled>Descargar</button><label class="btn sec">${icono('foto')}<span></span><input type="file" class="oculto" accept="image/*"></label><button type="button" class="btn sec" data-sinfoto>Quitar foto</button></div></footer></section>`;
  const $ = (s) => cont.querySelector(s); const img = $('.an-marco img'); const marco = $('.an-marco');

  function mostrar() {
    const x = st.items[st.i]; const t = ts[st.i];
    img.hidden = !x; $('.an-espera').hidden = Boolean(x); if (x && img.src !== x.url) img.src = x.url; img.alt = t.alt(r);
    cont.querySelectorAll('.an-barra i').forEach((b, i) => { b.className = i <= st.i ? 'si' : ''; });
    const paso = `${t.titulo}, ${st.i + 1} de ${ts.length}`; if ($('.an-paso').textContent !== paso) $('.an-paso').textContent = paso;
    $('[data-ir="-1"]').disabled = st.i === 0; $('[data-ir="1"]').disabled = st.i === ts.length - 1;
    $('[data-una]').disabled = $('[data-bajar]').disabled = !x; $('[data-todas]').disabled = ts.some((_, i) => !st.items[i]);
    $('.an-botones label span').textContent = st.foto ? 'Cambiar foto' : 'Fondo con foto'; $('[data-sinfoto]').hidden = !st.foto;
    const p = t.id === 'marcas' ? r.sinDetalle : []; $('.an-pista').textContent = p.length ? `Sin detalle: ${lista(p.map((q) => `${q.n} de ${q.nombre.toLowerCase()}`))}. Las marcas pueden cambiar.` : '';
  }
  const ir = (d) => { const j = Math.max(0, Math.min(ts.length - 1, st.i + d)); if (j !== st.i) { st.i = j; mostrar(); } };
  refrescar = mostrar;                                     // si app.js redibuja a mitad de la generación, los avances llegan a la pantalla nueva

  async function generar() {
    const clave = JSON.stringify([r, st.vFoto]); if (clave === st.clave) { mostrar(); return; }
    soltar(); st.clave = clave; const yo = st.turno; const items = st.items; mostrar();
    const orden = ts.map((_, i) => i).sort((a, b) => (b === st.i) - (a === st.i) || a - b);   // primero la que está a la vista
    try {
      for (const i of orden) {
        const file = await archivoDe(ts[i], i, r, st.foto); if (yo !== st.turno) return;
        items[i] = { file, url: URL.createObjectURL(file) }; refrescar?.();
        await new Promise((ok) => { setTimeout(ok); }); if (yo !== st.turno) return;
      }
    } catch (e) { if (yo === st.turno) { st.clave = null; aviso(e.message, true); } }
  }

  $('.an-escena').onclick = (e) => { const b = e.target.closest('[data-ir]'); if (b) ir(+b.dataset.ir); };
  // Toque a los lados o deslizar
  let x0 = null; let y0 = 0;
  marco.addEventListener('pointerdown', (e) => { if (e.isPrimary && !e.button) { x0 = e.clientX; y0 = e.clientY; } });
  marco.addEventListener('pointercancel', () => { x0 = null; });
  marco.addEventListener('pointerup', (e) => { if (x0 == null || !e.isPrimary) return; const dx = e.clientX - x0; const dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) ir(dx < 0 ? 1 : -1); else if (Math.hypot(dx, dy) < 12) { const c = marco.getBoundingClientRect(); ir(e.clientX < c.left + c.width * 0.33 ? -1 : 1); } });
  const tecla = (e) => { if (e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowRight') ir(1); else if (e.key === 'ArrowLeft') ir(-1); else if (e.key === 'Escape') location.hash = '#/'; else return; e.preventDefault(); };
  const cambio = () => { if (!/^#\/anual/.test(location.hash)) { salir?.(); soltar(); st.foto = null; st.i = 0; } };
  const vuelve = () => { if (document.visibilityState === 'visible' && !disponible()) anual(cont); };   // quedó abierta y ya es enero
  addEventListener('keydown', tecla); addEventListener('hashchange', cambio); document.addEventListener('visibilitychange', vuelve);
  document.documentElement.classList.add('con-anual');
  salir = () => { removeEventListener('keydown', tecla); removeEventListener('hashchange', cambio); document.removeEventListener('visibilitychange', vuelve); document.documentElement.classList.remove('con-anual'); salir = refrescar = null; };

  const bajar = async (fs) => { for (const [i, f] of fs.entries()) { if (i) await new Promise((ok) => { setTimeout(ok, 350); }); const u = URL.createObjectURL(f); const l = document.createElement('a'); l.href = u; l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); } };
  // Los archivos ya están hechos: share() corre dentro del mismo toque, como exige Safari
  const compartir = (files) => {
    if (navigator.canShare?.({ files })) navigator.share({ files }).catch((e) => { if (e.name !== 'AbortError') aviso('No se pudo abrir el menú de compartir. Usa Descargar.', true); });
    else { bajar(files); aviso(files.length > 1 ? 'Este dispositivo no comparte varias a la vez: las estoy descargando.' : 'Este navegador no abre el menú de compartir: guardé la imagen.'); }
  };
  $('[data-una]').onclick = () => compartir([st.items[st.i].file]);
  $('[data-todas]').onclick = () => compartir(st.items.map((x) => x.file));
  $('[data-bajar]').onclick = () => bajar([st.items[st.i].file]);
  $('input[type=file]').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return; const b = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => null); e.target.value = '';
    if (!b) { aviso('No pude leer esa imagen. Prueba con JPG o PNG.', true); return; } st.foto = b; st.vFoto++; generar();
  };
  $('[data-sinfoto]').onclick = () => { st.foto = null; st.vFoto++; generar(); };
  generar(); return undefined;
}
