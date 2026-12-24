// Resumen del año: tarjetas 9:16 para Instagram. Todo se dibuja en el dispositivo y solo existe en diciembre.
// Idea de la serie: el año visto como una vía. Cifras estiradas como la pintura del asfalto y una sola gráfica, de borde a borde, por tarjeta.
import * as D from '../datos.js';
import { disponible, resumenAnual, REGLAS, MARATON } from '../anual.js';
import { fechaDe } from '../calculos.js';
import { GRUPOS } from '../deportes.js';
import { icono, aviso, dur, n } from './base.js';

const W = 1080; const H = 1920; const M = 80; const ANCHO = W - 2 * M;
const ARRIBA = 262; const PIE = 1610;                      // Instagram tapa unos 250 px arriba y 300 abajo: ahí solo va gráfica
const MINIMO = 32;                                         // por debajo de esto no se lee en un celular
const FUENTE = '"DIN Alternate","Bahnschrift","Avenir Next Condensed","Roboto Condensed",system-ui,sans-serif';
const ASFALTO = '#1c211f'; const VIA = '#2b322f'; const AMARILLO = '#f6c21c'; const CONCRETO = '#eef0ed'; const BLANCO = '#ffffff';
const COLOR = { nadar: '#6db3ff', correr: '#ff8a5c', bici: '#3fd49a', otros: '#f6c21c' };                 // sobre ellos, siempre tinta oscura
const fecha = (o) => { const f = new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', ...o }); return (dia) => f.format(fechaDe(dia)); };
const fDiaMes = fecha({ day: 'numeric', month: 'long' }); const fMes = fecha({ month: 'long' });
const plural = (x, uno, varios) => `${n(x)} ${x === 1 ? uno : varios}`;
const km = (m) => (m >= 1e5 ? n(m / 1000) : n(m / 1000, 1));
const mayus = (s) => s[0].toUpperCase() + s.slice(1);
const lista = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']; const diasPlural = (i) => (DIAS[i].endsWith('s') ? DIAS[i] : `${DIAS[i]}s`);

// ───────── Herramientas de dibujo ─────────
/** Texto en una línea que nunca se sale: baja el tamaño hasta caber (cada sistema trae otra letra) y, en el mínimo, se condensa. Devuelve {w, tam}. */
function T(c, t, x, y, tam, { peso = 600, color = BLANCO, al = 'left', max = ANCHO } = {}) {
  const pon = () => { c.font = `${peso} ${tam}px ${FUENTE}`; return c.measureText(t).width; };
  let w = pon(); if (w > max && tam > MINIMO) { tam = Math.max(MINIMO, Math.floor((tam * max) / w)); w = pon(); while (w > max && tam > MINIMO) { tam--; w = pon(); } }
  c.fillStyle = color; c.textAlign = al; c.textBaseline = 'alphabetic'; if (w > max) c.fillText(t, x, y, max); else c.fillText(t, x, y);
  return { w: Math.min(w, max), tam };
}
/**
 * Cifra pintada en la vía: ocupa el alto `h` desde `y` y se estrecha hasta caber en `w`, así da igual la letra del sistema.
 * Siempre queda más alta que ancha; si para caber tuviera que deformarse demasiado, baja de alto y se apoya en la misma base.
 */
function cifra(c, t, x, y, w, h, { color = BLANCO, al = 'left' } = {}) {
  c.font = `700 400px ${FUENTE}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const m = c.measureText(t); const izq = m.actualBoundingBoxLeft; const tinta = izq + m.actualBoundingBoxRight; const alto = c.measureText('0').actualBoundingBoxAscent;
  let ey = h / alto; const ex = Math.min(w / tinta, ey / 1.02); ey = Math.min(ey, ex * 1.9);
  const an = tinta * ex; const x0 = al === 'center' ? x - an / 2 : al === 'right' ? x - an : x;
  c.save(); c.translate(x0, y + h); c.scale(ex, ey); c.fillStyle = color; c.fillText(t, izq, 0); c.restore();
  return { w: an, h: alto * ey };
}
const caja = (c, x, y, w, h, r, color) => { c.fillStyle = color; c.beginPath(); if (r) c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); else c.rect(x, y, w, h); c.fill(); };
const borde = (c, x, y, w, h, r, color, g) => { c.strokeStyle = color; c.lineWidth = g; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); };
const punto = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const poli = (c, color, ...ps) => { c.fillStyle = color; c.beginPath(); ps.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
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
/** Fondo liso, o la foto propia oscurecida (sin ctx.filter: Safari no lo tiene). El velo deja el texto blanco legible hasta sobre una foto blanca. */
function fondo(c, color, foto) {
  c.fillStyle = color; c.fillRect(0, 0, W, H); if (!foto) return;
  const k = Math.max(W / foto.width, H / foto.height); c.drawImage(foto, (W - foto.width * k) / 2, (H - foto.height * k) / 2, foto.width * k, foto.height * k);
  c.fillStyle = 'rgba(18,23,21,.74)'; c.fillRect(0, 0, W, H);
}
const periodo = (r) => (r.parcial ? `Desde el ${fDiaMes(r.desde)} de ${r.anio}` : r.completo ? `Todo ${r.anio}` : `${r.anio}, hasta el ${fDiaMes(r.hasta)}`);
/** Firma igual en todas: cada tarjeta se comparte suelta y tiene que decir qué periodo cubre. */
function firma(c, r, tinta, raya = AMARILLO, y = PIE) {
  caja(c, M, y - 18, 50, 10, 0, raya); T(c, 'suna', M + 66, y, 46, { color: tinta, max: 190 });
  T(c, periodo(r), W - M, y, 38, { color: tinta, al: 'right', max: 640 });
}
/** La vía que corre al pie de las tarjetas: a la misma altura y con las rayas a compás, para que siga de una historia a la siguiente. */
function berma(c) { caja(c, 0, 1690, W, 10, 0, BLANCO); for (let x = -54; x < W; x += 216) caja(c, x, 1794, 108, 16, 0, AMARILLO); }

/** Letrero pintado en el suelo: se dibuja plano y se proyecta por franjas, así que lo de arriba queda lejos. `medio(y)` es la mitad del ancho a esa altura. */
function enElSuelo(c, t, y0, y1, horizonte, medio, color) {
  const o = document.createElement('canvas'); o.width = 900; o.height = 500; const q = o.getContext('2d'); q.font = `700 400px ${FUENTE}`;
  const m = q.measureText(t); const izq = m.actualBoundingBoxLeft; const an = izq + m.actualBoundingBoxRight; const al = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  q.scale(o.width / an, o.height / al); q.fillStyle = color; q.fillText(t, izq, m.actualBoundingBoxAscent);
  const a = 1 / (y0 - horizonte); const b = 1 / (y1 - horizonte); const de = (y) => Math.min(o.height, Math.max(0, ((a - 1 / (y - horizonte)) / (a - b)) * o.height));
  for (let y = y0; y < y1; y += 2) { const s = de(y); const w = medio(y + 1); c.drawImage(o, 0, Math.min(s, o.height - 1), o.width, Math.max(1, de(y + 2) - s), W / 2 - w, y, 2 * w, 2.6); }
  o.width = o.height = 0;
}

/** Las distancias de carrera con nombre propio se dicen por su nombre. */
const nombreMarca = (g, m) => (g === 'correr' && { 21097.5: 'Media maratón', 42195: 'Maratón' }[m.metros]) || m.nombre;
/** Una tarjeta de marcas por deporte, cada una en su terreno: corcheras de piscina, pista de atletismo o carretera. La marca más larga va en grande. */
function tarjetaMarcas(g) {
  const de = (r) => r.marcas.find((x) => x.grupo === g); const nombre = GRUPOS[g].toLowerCase();
  return {
    id: `marcas-${g}`, titulo: `Marcas de ${nombre}`, si: (r) => Boolean(de(r)), alt: (r) => `Mis marcas en ${nombre}. ${de(r).marcas.map((m) => `${nombreMarca(g, m)} en ${dur(m.t)}, el ${fDiaMes(m.dia)}`).join('. ')}.`,
    pintar(c, r, foto) {
      const ms = de(r).marcas; const top = ms.at(-1); const filas = ms.slice(0, -1).slice(-5); const t = foto ? BLANCO : ASFALTO; const oro = foto ? AMARILLO : t;
      fondo(c, COLOR[g], foto); if (g === 'correr') pistaAtletismo(c, foto);
      const linea = (y) => { if (g === 'nadar') for (let x = -20, i = 0; x < W; x += 36, i++) caja(c, x, y - 7, 30, 14, 7, i % 6 < 3 ? BLANCO : foto ? COLOR.nadar : '#1c5cab'); else if (g === 'correr') caja(c, 0, y - 4, W, 8, 0, BLANCO); else for (let x = -30; x < W; x += 120) caja(c, x, y - 5, 72, 10, 0, BLANCO); };
      T(c, `Mis marcas en ${nombre}`, M, ARRIBA + 76, 96, { color: t });
      /** Una marca en grande: ícono, distancia y fecha arriba, y el tiempo a todo el ancho. */
      const bloque = (m, y, h = 380) => {
        dibujarIcono(c, g, M - 6, y - 82, 110, t); const f = T(c, fDiaMes(m.dia), W - M, y, 46, { color: t, al: 'right', max: 290 }); T(c, nombreMarca(g, m), M + 128, y, 84, { color: t, max: ANCHO - 128 - f.w - 28 });
        cifra(c, dur(m.t), M, y + 54, ANCHO, h, { color: oro });
      };
      if (!filas.length) {
        const q = cifra(c, dur(top.t), M, ARRIBA + 520, ANCHO, 620, { color: oro }); const y = ARRIBA + 1140 - q.h - 56;
        dibujarIcono(c, g, M - 8, y - 122, 156, t); T(c, nombreMarca(g, top), M + 176, y, 128, { color: t, max: ANCHO - 176 }); T(c, mayus(fDiaMes(top.dia)), M, ARRIBA + 1250, 76, { color: t });
      } else {
        const y0 = ARRIBA + 690; bloque(top, ARRIBA + 198); linea(y0);
        if (filas.length === 1) { bloque(filas[0], y0 + 104, 362); linea(PIE - 78); } else {
          const paso = Math.min(filas.length > 3 ? 148 : 290, (PIE - 78 - y0) / filas.length); const amplia = paso > 180;    // con pocas filas, cada una crece y lleva su fecha
          filas.forEach((m, i) => {
            const y = y0 + (i + 0.5) * paso; const n1 = nombreMarca(g, m);
            if (amplia) { const h = paso * 0.52; const q = cifra(c, dur(m.t), W - M, y - h / 2, 470, h, { color: t, al: 'right' }); const max = ANCHO - q.w - 36; T(c, n1, M, y - 2, 84, { color: t, max }); T(c, fDiaMes(m.dia), M, y + 62, 46, { color: t, max }); } else { T(c, n1, M, y + 24, 66, { color: t, max: 480 }); T(c, dur(m.t), W - M, y + 30, 86, { color: t, al: 'right', max: 400 }); }
            linea(y0 + (i + 1) * paso);
          });
        }
      }
      if (g !== 'correr') for (const y of [130, 1690, 1838]) linea(y);
      firma(c, r, t, foto ? AMARILLO : ASFALTO);
    },
  };
}
/** La curva de una pista de atletismo: líneas blancas en las franjas sin texto y, detrás del texto, solo un cambio de tono. */
function pistaAtletismo(c, foto) {
  const cx = -260; const cy = 960; const carril = 128; const arco = (rr, color, g) => { c.strokeStyle = color; c.lineWidth = g; c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.stroke(); };
  for (let rr = 380; rr < 1900; rr += 2 * carril) arco(rr + carril / 2, foto ? 'rgba(255,255,255,.05)' : '#f9804f', carril);
  c.save(); c.beginPath(); c.rect(0, 0, W, 226); c.rect(0, 1660, W, H - 1660); c.clip(); for (let rr = 380; rr < 1900; rr += carril) arco(rr, BLANCO, 9); c.restore();
}

// ───────── Tarjetas: {id, titulo, alt, pintar(c, r, foto)} ─────────
const TARJETAS = [
  {
    id: 'portada', titulo: 'Portada', alt: (r) => `Mi ${r.anio} en movimiento. ${plural(r.cantidad, 'entreno', 'entrenos')}. ${periodo(r)}.`,
    pintar(c, r, foto) {
      fondo(c, AMARILLO, foto); const t = foto ? BLANCO : ASFALTO; const hz = 700;
      T(c, 'Mi año', M - 6, ARRIBA + 126, 180, { color: foto ? AMARILLO : t }); T(c, 'en movimiento', M - 2, ARRIBA + 238, 108, { color: t });
      // Cerros, suelo y vía recta hasta el horizonte
      if (!foto) poli(c, '#dba70f', [0, hz], [0, 556], [130, 528], [250, 552], [430, 524], [590, 620], [720, 600], [900, 520], [1080, 590], [1080, hz]);
      caja(c, 0, hz, W, H - hz, 0, foto ? 'rgba(18,23,21,.55)' : ASFALTO); const mitad = (y, k = 0.68) => k * (y - hz) + 8;
      const tira = (x0, x1, y0, y1, color) => poli(c, color, [W / 2 + mitad(y0) * x0, y0], [W / 2 + mitad(y0) * x1, y0], [W / 2 + mitad(y1) * x1, y1], [W / 2 + mitad(y1) * x0, y1]);
      tira(-1, 1, hz, H, '#343c39'); for (const s of [-1, 1]) tira(s * 0.93, s * 0.965, hz, H, BLANCO);
      for (let y = hz + 12; y < 990; y += (y - hz) * 0.62) tira(-0.028, 0.028, y, Math.min(990, y + (y - hz) * 0.34), AMARILLO);
      tira(-0.028, 0.028, 1690, H, AMARILLO);
      enElSuelo(c, String(r.anio), 1020, 1500, hz, (y) => mitad(y) * 0.84, foto ? AMARILLO : BLANCO);
      const q = T(c, n(r.cantidad), M, hz - 62, 88, { color: t, max: 300 }); T(c, r.cantidad === 1 ? 'entreno' : 'entrenos', M + q.w + 18, hz - 62, 60, { color: t, max: 400 });
      firma(c, r, BLANCO);
    },
  },
  {
    id: 'tiempo', titulo: 'Tiempo', alt: (r) => `${plural(Math.floor(r.tiempo / 3600), 'hora', 'horas')} en movimiento en ${plural(r.cantidad, 'entreno', 'entrenos')}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto); const h = Math.floor(r.tiempo / 3600); const corto = h < 1; const v = corto ? Math.floor(r.tiempo / 60) : h;
      cifra(c, n(v), M, ARRIBA, ANCHO, 500, { color: BLANCO }); T(c, corto ? (v === 1 ? 'minuto en movimiento' : 'minutos en movimiento') : h === 1 ? 'hora en movimiento' : 'horas en movimiento', M, ARRIBA + 600, 96);
      // Una raya de vía por hora y una fila por cada 24: las filas llenas son días enteros (con menos de una hora, minutos)
      const porFila = corto ? 60 : 24; const filas = Math.max(1, Math.ceil(v / porFila)); const y0 = ARRIBA + 664; const alto = Math.min(230, 470 / filas); const paso = W / porFila;
      for (let i = 0; i < filas * porFila; i++) caja(c, (i % porFila) * paso + paso * 0.29, y0 + Math.floor(i / porFila) * alto, paso * 0.42, alto * 0.74, 0, i < v ? AMARILLO : 'rgba(255,255,255,.13)');
      const dd = corto ? 0 : Math.floor(h / 24); const hh = h % 24;
      T(c, dd ? `Una fila es un día: ${plural(dd, 'día', 'días')}${hh ? ` y ${plural(hh, 'hora', 'horas')}` : ''} sin parar` : corto ? 'Cada raya es un minuto' : 'Cada raya es una hora', M, y0 + filas * alto + 52, 46);
      T(c, `${plural(r.cantidad, 'entreno', 'entrenos')}, ${r.minutosPorSesion} min en promedio`, M, PIE - 92, 46, { color: AMARILLO });
      berma(c); firma(c, r, BLANCO);
    },
  },
  {
    id: 'deportes', titulo: 'Deportes', alt: (r) => `Tiempo por deporte: ${r.deportes.slice(0, 6).map((d) => `${d.nombre}, ${dur(d.tiempo, true)}`).join('; ')}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto); const xs = bloques(r); const pct = porcentajes(xs); const uno = r.deportes.length === 1; const fin = PIE - 72;
      // El alto de cada franja es su parte del tiempo (las mínimas, lo justo para leerse). Si la primera es grande, sube hasta el borde y lleva el título encima
      const lleno = !foto && xs[0].parte >= 0.55; let y = lleno ? 0 : ARRIBA + 270; const total = fin - y; const t = lleno ? ASFALTO : BLANCO;
      const titulo = () => T(c, uno ? 'Un solo deporte' : `${n(r.deportes.length)} deportes`, M - 6, ARRIBA + 126, 176, { color: t });
      if (!lleno) { titulo(); T(c, 'Así se repartió el tiempo', M, ARRIBA + 206, 46); }
      const altos = medidas(xs, total, 54);
      xs.forEach((d, i) => {
        const h = altos[i]; caja(c, 0, y, W, h - (i < xs.length - 1 ? 8 : 0), 0, COLOR[d.grupo]); const abajo = y + h - 8;
        const datos = d.varios ? d.varios : `${dur(d.tiempo, true)}, ${plural(d.cantidad, 'vez', 'veces')}`;
        if (h >= 420) {
          marcaDep(c, d.id, d.grupo, W - M - Math.min(400, h * 0.44), abajo - Math.min(420, h * 0.47) - 150, Math.min(420, h * 0.46), ASFALTO);
          cifra(c, pct[i], M, abajo - 350, 420, 210, { color: ASFALTO }); T(c, d.nombre, M, abajo - 54, 84, { color: ASFALTO, max: 420 }); T(c, datos, W - M, abajo - 54, 54, { color: ASFALTO, al: 'right', max: 450 });
        } else if (h >= 132) {
          const m = y + h / 2; marcaDep(c, d.id, d.grupo, M - 6, m - 62, 116, ASFALTO); T(c, d.nombre, M + 140, m - 8, 68, { color: ASFALTO, max: 470 }); T(c, datos, M + 140, m + 50, 44, { color: ASFALTO, max: 500 }); cifra(c, pct[i], W - M, m - 50, 230, 100, { color: ASFALTO, al: 'right' });
        } else {
          const m = y + h / 2 + 12; const q = Math.min(76, h - 4); marcaDep(c, d.id, d.grupo, M + 52 - q / 2, m - 16 - q / 2, q, ASFALTO); T(c, d.varios || d.nombre, M + 140, m, h < 70 ? 40 : 48, { color: ASFALTO, max: 600 }); T(c, pct[i], W - M, m, h < 70 ? 44 : 60, { color: ASFALTO, al: 'right', max: 160 });
        }
        y += h;
      });
      if (lleno) titulo();
      berma(c); firma(c, r, BLANCO);
    },
  },
  {
    id: 'distancia', titulo: 'Distancia', si: (r) => r.distancia >= 1000, alt: (r) => `${km(r.distancia)} kilómetros. ${textoEquivalencia(r)}`,
    pintar(c, r, foto) {
      fondo(c, CONCRETO, foto); const t = foto ? BLANCO : ASFALTO;
      const total = km(r.distancia); cifra(c, total, M, ARRIBA, ANCHO, total.includes(',') ? 250 : 310, { color: foto ? AMARILLO : t }); T(c, 'kilómetros', M - 2, ARRIBA + 402, 96, { color: t });
      // Una vía a escala: cada tramo es un deporte y cada marca, una maratón (o una vuelta a la pista)
      const e = r.equivalencia; const mar = e.tipo === 'maraton'; const filas = 5; const paso = 106; const R = paso / 2; const x0 = 100; const x1 = W - 100; const y0 = ARRIBA + 478; const recta = x1 - x0; const arco = Math.PI * R; const largo = filas * recta + (filas - 1) * arco;
      const en = (s) => { const k = Math.min(filas - 1, Math.floor(s / (recta + arco))); const q = s - k * (recta + arco); const ida = k % 2 === 0; const y = y0 + k * paso; if (q <= recta) return [ida ? x0 + q : x1 - q, y, ida ? 0 : Math.PI]; const a = (q - recta) / R; return [ida ? x1 + R * Math.sin(a) : x0 - R * Math.sin(a), y + R - R * Math.cos(a), ida ? a : Math.PI - a]; };
      const traza = (a, b, color, g) => { c.strokeStyle = color; c.lineWidth = g; c.lineCap = 'butt'; c.lineJoin = 'round'; c.beginPath(); const N = Math.max(2, Math.ceil((b - a) / 6)); for (let i = 0; i <= N; i++) { const [x, y] = en(a + ((b - a) * i) / N); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); };
      caja(c, 0, y0 - 43, x0 + 2, 86, 0, VIA); caja(c, x1 - 2, y0 + (filas - 1) * paso - 43, W - x1 + 2, 86, 0, VIA); traza(0, largo, VIA, 86);
      const suma = r.distancias.reduce((s, d) => s + d.metros, 0); let s = 0; for (const d of r.distancias) { const b = s + (largo * d.metros) / suma; traza(s, Math.min(largo, b), COLOR[d.grupo], 62); s = b; }
      const cada = mar ? MARATON : 400; const cuantas = Math.floor(r.distancia / cada); const salto = cuantas > 90 ? 10 : 1;
      for (let i = salto; i <= cuantas; i += salto) { const [x, y, a] = en(Math.min(largo, (largo * i * cada) / r.distancia)); c.save(); c.translate(x, y); c.rotate(a); caja(c, -4, -31, 8, 62, 0, ASFALTO); c.restore(); }
      // Suelo oscuro con el reparto
      const ys = y0 + filas * paso - 24; if (!foto) caja(c, 0, ys, W, H - ys, 0, ASFALTO); const resto = Math.floor(e.resto / 1000);
      const nombre = mar ? plural(e.n, 'maratón', 'maratones') : `${plural(e.n, 'vuelta', 'vueltas')} a la pista`;
      T(c, mar && resto ? `${nombre} y ${resto} km más` : nombre, M, ys + 88, 78, { color: AMARILLO });
      T(c, cuantas ? `De raya a raya, ${salto > 1 ? `${salto} ${mar ? 'maratones' : 'vueltas'}` : mar ? 'una maratón' : 'una vuelta de 400 m'}` : '', M, ys + 146, 42);
      const xs = r.distancias; const an = ANCHO / Math.max(2, xs.length);
      xs.forEach((d, i) => { const x = M + i * an; marcaDep(c, null, d.grupo, x - 6, ys + 170, 68, COLOR[d.grupo]); const q = T(c, km(d.metros), x + 70, ys + 224, 54, { max: an - 136 }); T(c, 'km', x + 78 + q.w, ys + 224, 34, { max: 50 }); T(c, { correr: 'corriendo', nadar: 'nadando', bici: 'en bici', otros: 'caminando' }[d.grupo], x, ys + 278, 38, { max: an - 24 }); });
      berma(c); firma(c, r, BLANCO);
    },
  },
  {
    id: 'dias', titulo: 'Días', alt: (r) => `Calendario del año: ${n(r.diasActivos)} días con entreno de ${n(r.diasPosibles)}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto);
      const a = cifra(c, n(r.diasActivos), M, ARRIBA, 440, 186, { color: AMARILLO }); const x = M + a.w + 36; const mx = W - M - x;
      T(c, r.diasActivos === 1 ? 'día con entreno' : 'días con entreno', x, ARRIBA + 86, 80, { max: mx }); T(c, `de ${n(r.diasPosibles)}: el ${Math.round((r.diasActivos / r.diasPosibles) * 100)} %`, x, ARRIBA + 176, 62, { max: mx });
      // Un calendario por mes. Cada día es una tacha reflectiva de la vía: más tiempo, más larga
      const mes = (d) => fechaDe(d.dia).getUTCMonth(); const meses = r.mesFinal - r.mesInicial + 1; const cols = meses <= 2 ? 1 : meses <= 6 ? 2 : 3; const filas = Math.ceil(meses / cols); const y0 = ARRIBA + 228; const y1 = PIE - 118; const gx = 44;
      const mw = (ANCHO + 24 - gx * (cols - 1)) / cols; const mh = (y1 - y0) / filas; const px = mw / 7; const py = Math.min(px, (mh - 72) / 6); const k = Math.min(1.1, px / 41, py / 29);
      const raya = (tiempo, cx, cy) => { const w = k * (tiempo < 1800 ? 14 : tiempo < 3600 ? 22 : tiempo < 5400 ? 30 : 38); const h = Math.min(w, 22 * k); caja(c, cx - w / 2, cy - h / 2, w, h, h / 2, AMARILLO); return w; };
      for (let i = 0; i < meses; i++) {
        const xm = M - 12 + (i % cols) * (mw + gx); const ym = y0 + Math.floor(i / cols) * mh; const ds = r.dias.filter((d) => mes(d) === r.mesInicial + i); const corr = (ds[0].dia + 3) % 7;
        T(c, mayus(fMes(ds[0].dia)), xm + 8, ym + 32, 38, { max: mw });
        ds.forEach((d, j) => { const q = j + corr; const cx = xm + ((q % 7) + 0.5) * px; const cy = ym + 48 + (Math.floor(q / 7) + 0.5) * py; if (d.estado === 'activo') raya(d.tiempo, cx, cy); else if (d.estado === 'descanso') punto(c, cx, cy, 3.5, 'rgba(255,255,255,.42)'); });
      }
      let xl = M; for (const [s, txt, max] of [[0, 'menos de 30 min', 250], [1800, '30 a 60', 124], [3600, '60 a 90', 124], [5400, 'más de 90', 162]]) { const w = k * (s < 1800 ? 14 : s < 3600 ? 22 : s < 5400 ? 30 : 38); raya(s, xl + w / 2, PIE - 92); xl += w + 14 + T(c, txt, xl + w + 14, PIE - 80, 34, { max }).w + 34; }
      berma(c); firma(c, r, BLANCO);
    },
  },
  {
    id: 'constancia', titulo: 'Constancia', si: (r) => r.racha.mejor >= 2, alt: (r) => `Racha de ${r.racha.mejor} semanas seguidas. Mejor semana: ${dur(r.mejorSemana.tiempo, true)}.`,
    pintar(c, r, foto) {
      fondo(c, AMARILLO, foto); const t = foto ? BLANCO : ASFALTO; const s = r.racha;
      const a = cifra(c, n(s.mejor), M, ARRIBA, 480, 330, { color: foto ? AMARILLO : t }); const x = M + a.w + 40; const mx = W - M - x;
      T(c, 'semanas', x, ARRIBA + 224, 108, { color: t, max: mx }); T(c, 'seguidas', x, ARRIBA + 328, 108, { color: t, max: mx });
      T(c, s.todas ? 'Ni una sola semana en blanco' : s.viva ? 'Mi racha más larga, y sigue viva' : 'Esa fue mi racha más larga', M, ARRIBA + 412, 58, { color: t });
      // Perfil de altimetría: cada columna es una semana y la cima, la mejor
      const ss = r.semanas; const base = PIE - 150; const cima = ARRIBA + 672; const an = W / ss.length; const tope = Math.max(...ss.map((q) => q.total)); const im = ss.findIndex((q) => q.lunes === r.mejorSemana.lunes); const hueco = Math.min(4, an * 0.16);
      const col = foto ? AMARILLO : ASFALTO;
      ss.forEach((q, i) => { const h = ((base - cima) * q.total) / tope; caja(c, i * an + hueco / 2, base - h, an - hueco, h, 0, i === im ? BLANCO : col); });
      caja(c, 0, base + (foto ? 0 : 5), W, H, 0, foto ? 'rgba(18,23,21,.7)' : ASFALTO);
      let ult = -1; let libre = 0; ss.forEach((q, i) => { const d = Math.max(q.lunes, r.desde); const m = fechaDe(d).getUTCMonth(); if (m === ult) return; ult = m; const xx = Math.max(24, i * an); if (xx < libre) return; const tarde = xx > W - 84; if (tarde && W - 84 < libre) return; libre = xx + 12 + T(c, fMes(d).slice(0, 3), tarde ? W - 24 : xx, base + 52, 34, { max: 80, al: tarde ? 'right' : 'left' }).w; });
      // Rótulo de la cima, hacia el lado donde haya más espacio
      const m = r.mejorSemana; const px = (im + 0.5) * an; const der = px > W / 2; const xr = der ? Math.min(W - M, px + 6) : Math.max(M, px - 6); const o = { color: t, al: der ? 'right' : 'left', max: der ? xr - M : W - M - xr };
      caja(c, px - 3, cima - 34, 6, 34, 0, t); T(c, `Mejor semana: ${dur(m.tiempo, true)}`, xr, cima - 150, 66, o);
      T(c, mayus(rangoSemana(m.lunes)), xr, cima - 98, 44, o); T(c, `${plural(m.cantidad, 'entreno', 'entrenos')} en ${plural(m.dias, 'día', 'días')}${m.distancia >= 1000 ? `, ${km(m.distancia)} km` : ''}`, xr, cima - 48, 44, o);
      berma(c); firma(c, r, BLANCO);
    },
  },
  {
    id: 'sesion', titulo: 'La más larga', alt: (r) => `Sesión más larga: ${r.larga.deporte}, ${dur(r.larga.duracion, true)}, el ${fDiaMes(r.larga.dia)}.${r.dura && r.dura.id !== r.larga.id ? ` La más exigente${r.sinPulso ? ' con pulso medido' : ''}: ${r.dura.deporte}, ${dur(r.dura.duracion, true)}, el ${fDiaMes(r.dura.dia)}.` : ''}`,
    pintar(c, r, foto) {
      const l = r.larga; const d = r.dura && r.dura.id !== l.id ? r.dura : null; fondo(c, COLOR[l.grupo], foto); const t = foto ? BLANCO : ASFALTO; const pista = foto ? COLOR[l.grupo] : ASFALTO; const raya = foto ? ASFALTO : COLOR[l.grupo];
      // Una pista vista desde arriba: cada vuelta es una hora (o más, si la sesión pasa de ocho)
      const horas = l.duracion / 3600; const cada = Math.max(1, Math.ceil(horas / 8)); const vueltas = horas / cada; const v = Math.max(1, Math.ceil(vueltas)); const R0 = 490; const cx = W / 2; const cy = ARRIBA + 350; const g = Math.min(92, 300 / v - 10); const A = -Math.PI / 2;
      for (let i = 0; i < v; i++) {
        const rr = R0 - g / 2 - i * (g + 10); const f = Math.max(0, Math.min(1, vueltas - i)) * 2 * Math.PI; c.lineCap = 'butt'; c.lineWidth = g;
        if (f < 6.28) { c.strokeStyle = foto ? 'rgba(255,255,255,.2)' : 'rgba(28,33,31,.2)'; c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.stroke(); }
        c.strokeStyle = pista; c.beginPath(); c.arc(cx, cy, rr, A, A + f); c.stroke();
        const paso = Math.PI / 30; c.strokeStyle = raya; c.lineWidth = Math.max(4, g * 0.13); c.setLineDash([rr * paso * 0.9, rr * paso * 1.1]); c.beginPath(); c.arc(cx, cy, rr, A + paso * 0.55, A + Math.max(paso * 0.55, f)); c.stroke(); c.setLineDash([]);
      }
      const ri = R0 - v * (g + 10); const mt = Math.floor(l.duracion / 60); const h = Math.floor(mt / 60);
      cifra(c, h ? `${h}:${String(mt % 60).padStart(2, '0')}` : `${mt}`, cx, cy - 92, ri * 1.62, 176, { color: t, al: 'center' }); T(c, h ? 'horas' : mt === 1 ? 'minuto' : 'minutos', cx, cy + 142, 52, { color: t, al: 'center', max: ri * 1.3 });
      const y = d ? cy + R0 + 100 : cy + R0 + 170; T(c, 'Mi sesión más larga', M, y, 100, { color: t }); marcaDep(c, l.dep, l.grupo, M - 4, y + 26, 72, t);
      T(c, `${l.deporte}${l.distancia >= 1000 ? `, ${km(l.distancia)} km` : ''}, ${fDiaMes(l.dia)}`, M + 86, y + 80, 54, { color: t, max: ANCHO - 86 });
      if (d) {
        const yb = y + 124; caja(c, 0, yb, W, H - yb, 0, foto ? 'rgba(18,23,21,.6)' : ASFALTO); marcaDep(c, d.dep, d.grupo, M - 8, yb + 34, 120, COLOR[d.grupo]);
        const xx = M + 140; const mx = W - M - xx; T(c, r.sinPulso ? 'La más exigente con pulso medido' : 'La más exigente', xx, yb + 68, 50, { max: mx });
        T(c, `${d.deporte}${d.distancia >= 1000 ? ` de ${km(d.distancia)} km` : ''} en ${dur(d.duracion, true)}`, xx, yb + 122, 44, { max: mx }); T(c, `${mayus(fDiaMes(d.dia))}${d.fcMedia ? `, a ${d.fcMedia} pulsaciones de media` : ''}`, xx, yb + 172, 40, { max: mx });
      }
      if (foto || d) berma(c); firma(c, r, foto || d ? BLANCO : ASFALTO, foto || d ? AMARILLO : ASFALTO);
    },
  },
  tarjetaMarcas('bici'), tarjetaMarcas('correr'), tarjetaMarcas('nadar'),
  {
    id: 'perfil', titulo: 'Perfil', si: (r) => r.cantidad >= 5, alt: (r) => `Mi perfil: ${r.perfil.titulo}. ${datosPerfil(r).map((x) => (x.iconos ? x.iconos.map((d) => `${d.nombre}, ${plural(d.cantidad, 'vez', 'veces')}`).join('; ') : `${x.titulo ? `${x.titulo}. ` : `${x.cifra} `}${x.texto}`)).join('. ')}.`,
    pintar(c, r, foto) {
      fondo(c, CONCRETO, foto); const p = r.perfil; const cx = W / 2; const cy = 580; const D2 = 520; const suelo = PIE - 72;
      // Señal preventiva con sus placas, clavada en el borde de la vía
      caja(c, cx - 20, cy, 40, suelo - cy, 0, foto ? '#aeb8b2' : '#7d8782');
      const L = D2 * Math.SQRT2; c.save(); c.translate(cx, cy); c.rotate(Math.PI / 4); caja(c, -L / 2, -L / 2, L, L, 70, AMARILLO); borde(c, -L / 2 + 22, -L / 2 + 22, L - 44, L - 44, 52, ASFALTO, 14); c.restore();
      if (p.motivo === 'tri') ['nadar', 'bici', 'correr'].forEach((g, i) => dibujarIcono(c, g, cx - 80 + (i - 1) * 176, cy - 268 + (i === 1 ? -70 : 0), 160, ASFALTO, 2)); else marcaDep(c, r.deportes[0].id, r.deportes[0].grupo, cx - 125, cy - 362, 250, ASFALTO);
      T(c, p.base, cx, cy + 62, 200, { color: ASFALTO, al: 'center', max: 760 }); if (p.cuando) T(c, p.cuando, cx, cy + 190, 108, { color: ASFALTO, al: 'center', max: 520 });
      if (!foto) caja(c, 0, suelo, W, H, 0, ASFALTO);
      const xs = datosPerfil(r); const y0 = cy + D2 + 14; const alto = 128; const paso = (suelo - 14 - y0) / 3;
      xs.forEach((d, i) => {
        const y = y0 + i * paso; caja(c, M, y, ANCHO, alto, 22, BLANCO); borde(c, M + 8, y + 8, ANCHO - 16, alto - 16, 15, ASFALTO, 5); const m = y + alto / 2;
        if (d.iconos) { const an = (ANCHO - 60) / d.iconos.length; d.iconos.forEach((q, j) => { const x = M + 30 + j * an; dibujarIcono(c, q.grupo, x, m - 38, 76, ASFALTO); const w = T(c, n(q.cantidad), x + 88, m + 24, 68, { color: ASFALTO, max: an - 190 }).w; T(c, q.cantidad === 1 ? 'vez' : 'veces', x + 98 + w, m + 24, 36, { color: ASFALTO, max: 90 }); }); return; }
        if (d.titulo) { T(c, d.titulo, M + 34, m - 7, 54, { color: ASFALTO, max: ANCHO - 68 }); T(c, d.texto, M + 34, m + 40, 40, { color: ASFALTO, max: ANCHO - 68 }); return; }
        const q = T(c, d.cifra, M + 34, m + 27, 76, { color: ASFALTO, max: 330 }); const x = M + 34 + q.w + 26; P2(c, d.texto, x, m, 46, W - M - 30 - x);
      });
      berma(c); firma(c, r, BLANCO);
    },
  },
  {
    id: 'resumen', titulo: 'Resumen', alt: (r) => `Mi ${r.anio}: ${dur(r.tiempo, true)}, ${km(r.distancia)} km, ${plural(r.cantidad, 'entreno', 'entrenos')}, ${plural(r.diasActivos, 'día activo', 'días activos')}.`,
    pintar(c, r, foto) {
      fondo(c, ASFALTO, foto); const corte = 590; const t = ASFALTO; caja(c, 0, 0, W, corte, 0, AMARILLO);
      firma(c, r, t, t, ARRIBA + 36); cifra(c, `Mi ${r.anio}`, M, ARRIBA + 78, ANCHO, 150, { color: t }); T(c, r.cantidad >= 5 ? r.perfil.titulo : 'en movimiento', M, corte - 32, 56, { color: t });
      const hs = Math.floor(r.tiempo / 3600); const min = Math.floor(r.tiempo / 60);
      const datos = [hs ? [n(hs), hs === 1 ? 'hora' : 'horas'] : [n(min), min === 1 ? 'minuto' : 'minutos'], r.distancia >= 1000 && [km(r.distancia), 'kilómetros'], [n(r.cantidad), r.cantidad === 1 ? 'entreno' : 'entrenos'], [n(r.diasActivos), r.diasActivos === 1 ? 'día activo' : 'días activos'], r.racha.mejor >= 2 && [n(r.racha.mejor), 'semanas seguidas']].filter(Boolean);
      // Carriles: una cifra por carril
      const y1 = 1356; const paso = (y1 - corte) / datos.length; const hc = Math.min(112, paso * 0.72); const an = 410;
      datos.forEach(([v, e], i) => { const y = corte + i * paso; if (i) for (let x = -30; x < W; x += 120) caja(c, x, y - 3, 72, 6, 0, 'rgba(255,255,255,.4)'); cifra(c, v, M + an, y + (paso - hc) / 2, an, hc, { color: AMARILLO, al: 'right' }); T(c, e, M + an + 36, y + paso / 2 + 20, 60, { max: ANCHO - an - 36 }); });
      // Reparto del tiempo: el ancho de cada columna es su parte (las mínimas, lo justo para leerse)
      const xs = bloques(r); const pct = porcentajes(xs); const anchos = medidas(xs, W, 104); let x = 0;
      xs.forEach((d, i) => { const w = anchos[i]; caja(c, x, y1, w - (i < xs.length - 1 ? 8 : 0), H - y1, 0, COLOR[d.grupo]); const xi = Math.max(x + 14, i ? 0 : M); const mx = x + w - 20 - xi;
        if (w >= 110) { marcaDep(c, d.id, d.grupo, xi - 4, y1 + 24, Math.min(92, mx + 8), t); T(c, w > 420 ? `${pct[i]} del tiempo` : pct[i], xi, y1 + 176, i ? 54 : 70, { color: t, max: mx }); if (w >= 150) T(c, d.nombre, xi, y1 + 230, 38, { color: t, max: mx }); }
        else { const m = x + w / 2; marcaDep(c, d.id, d.grupo, m - 30, y1 + 40, 60, t); T(c, pct[i], m, y1 + 176, 36, { color: t, al: 'center', max: w - 20 }); c.font = `600 ${MINIMO}px ${FUENTE}`; if (c.measureText(d.nombre).width <= w - 12) T(c, d.nombre, m, y1 + 230, MINIMO, { color: t, al: 'center', max: w - 12 }); } x += w; });
    },
  },
];
/** Uno o dos renglones centrados en `m`, dentro de `max`. */
function P2(c, t, x, m, tam, max) {
  c.font = `600 ${tam}px ${FUENTE}`; if (c.measureText(t).width <= max) { T(c, t, x, m + tam * 0.35, tam, { color: ASFALTO, max }); return; }
  const ws = t.split(' '); let k = 1; let mejor = Infinity; for (let i = 1; i < ws.length; i++) { const q = Math.max(c.measureText(ws.slice(0, i).join(' ')).width, c.measureText(ws.slice(i).join(' ')).width); if (q < mejor) { mejor = q; k = i; } }
  T(c, ws.slice(0, k).join(' '), x, m - 7, tam - 4, { color: ASFALTO, max }); T(c, ws.slice(k).join(' '), x, m + 39, tam - 4, { color: ASFALTO, max });
}
/** Hasta tres deportes con nombre propio y el resto en una sola franja. */
function bloques(r) {
  const xs = r.deportes; if (xs.length <= 4) return xs; const resto = xs.slice(3);
  const s = (k) => resto.reduce((q, d) => q + d[k], 0); const varios = resto.length === 2 ? lista(resto.map((d) => d.nombre)) : `${resto[0].nombre}, ${resto[1].nombre.toLowerCase()} y ${resto.length - 2} más`;
  return [...xs.slice(0, 3), { id: 'varios', nombre: 'Otros', varios, grupo: 'otros', tiempo: s('tiempo'), cantidad: s('cantidad'), parte: s('parte') }];
}
/** Largo de cada franja, a escala; ninguna baja de `min`, para que quepa su rótulo. */
function medidas(xs, total, min) { const fijas = xs.filter((d) => d.parte * total < min); const libre = total - fijas.length * min; const s = xs.reduce((q, d) => q + (fijas.includes(d) ? 0 : d.parte), 0); return xs.map((d) => (fijas.includes(d) ? min : (libre * d.parte) / s)); }
/** Porcentajes para rotular: ni «0 %» de algo que hice, ni «100 %» si hubo algo más. */
function porcentajes(xs) { return enteros(xs.map((d) => d.parte)).map((p) => (p === 0 ? '<1 %' : p === 100 && xs.length > 1 ? '>99 %' : `${p} %`)); }
/** Porcentajes enteros que suman 100. */
function enteros(ps) { const b = ps.map((p) => Math.floor(p * 100 + 1e-9)); const falta = 100 - b.reduce((s, x) => s + x, 0); ps.map((p, i) => [p * 100 - b[i], i]).sort((a, z) => z[0] - a[0]).slice(0, falta).forEach(([, i]) => b[i]++); return b; }
function textoEquivalencia(r) {
  const e = r.equivalencia; if (!e) return '';
  if (e.tipo === 'pista') return `La distancia de ${plural(e.n, 'vuelta', 'vueltas')} a una pista de 400 metros.`;
  const resto = Math.floor(e.resto / 1000); return `La distancia de ${plural(e.n, 'maratón', 'maratones')}${resto ? `, y todavía me sobran ${resto} km` : ''}.`;
}
function rangoSemana(l) { const a = fechaDe(l); const b = fechaDe(l + 6); return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()} al ${fDiaMes(l + 6)}` : `${fDiaMes(l)} al ${fDiaMes(l + 6)}`; }
/** Los tres hechos que sostienen el perfil: qué hago, cuándo y con qué constancia. */
function datosPerfil(r) {
  const p = r.perfil; const pct = (x) => `${Math.round(x * 100)} %`; const p0 = r.deportes[0]; const uno = p0.nombre.toLowerCase();
  const que = p.motivo === 'tri' ? { iconos: ['nadar', 'bici', 'correr'].map((g) => r.deportes.find((d) => d.id === g)) }
    : p.motivo === 'variedad' ? { cifra: `${p.frecuentes.length}`, texto: `deportes que repito: ${lista(p.frecuentes.slice(0, 3).map((d) => d.nombre.toLowerCase()))}${p.frecuentes.length > 3 ? '…' : ''}` } : { cifra: porcentajes(r.deportes)[0], texto: `del tiempo fue ${uno}` };
  const f = r.diasFuertes; const d = r.semanaTipo[f[0]]; const parejos = f.every((i) => r.semanaTipo[i].total === d.total); const veces = parejos ? `${d.activos} de ${d.total}` : `${d.activos}`; const dia = d.total === 1 ? DIAS[f[0]] : diasPlural(f[0]);
  const conHora = p.conHora < r.cantidad ? `, entre los ${p.conHora} con hora registrada` : '';
  const cuando = !p.horaFiable ? (f.length === 1 ? { cifra: veces, texto: `${dia} con entreno, mi día más frecuente` } : f.length <= 3 ? { titulo: mayus(lista(f.map(diasPlural))), texto: `Mis días más frecuentes: ${veces}${parejos ? '' : ' veces'} cada uno` } : { cifra: veces, texto: 'veces en mis días más frecuentes' })
    : p.parteFranja >= REGLAS.franja ? { cifra: pct(p.parteFranja), texto: `de los entrenos, ${{ mañana: 'por la mañana', tarde: 'por la tarde', noche: 'de noche' }[p.franja]}${conHora}` } : { cifra: `${p.franjas.mañana}-${p.franjas.tarde}-${p.franjas.noche}`, texto: `mañana, tarde y noche${conHora}` };
  return [que, cuando, { cifra: `${p.semanasActivas} de ${p.semanas}`, texto: 'semanas con entreno' }];
}

// ───────── Generación de imágenes ─────────
export const tarjetasDe = (r) => (r.vacio ? [] : TARJETAS.filter((t) => !t.si || t.si(r)));
let lienzo;                                                // uno solo: once lienzos de este tamaño agotan la memoria de un iPhone
/** Dibuja una tarjeta y entrega el archivo listo para compartir. PNG; con foto, JPG, que pesa mucho menos. */
export async function archivoDe(t, i, r, foto = null) {
  lienzo ||= Object.assign(document.createElement('canvas'), { width: W, height: H }); const c = lienzo.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.setLineDash([]); c.clearRect(0, 0, W, H); t.pintar(c, r, foto);
  const tipo = foto ? 'image/jpeg' : 'image/png'; const b = await new Promise((ok) => { lienzo.toBlob(ok, tipo, 0.92); });
  if (!b) throw new Error('No se pudo crear la imagen.');
  return new File([b], `suna-${r.anio}-${String(i + 1).padStart(2, '0')}-${t.id}.${foto ? 'jpg' : 'png'}`, { type: tipo });
}

// ───────── Pantalla ─────────
const EN_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const st = { i: 0, foto: null, vFoto: 0, clave: null, items: [], turno: 0, desde: 0, tandas: false };   // sobrevive a los redibujos de app.js por sincronización
const TANDA = 10;
let salir = null; let refrescar = null;
const soltar = () => { for (const x of st.items) if (x?.url) URL.revokeObjectURL(x.url); st.items = []; st.clave = null; st.desde = 0; st.turno++; };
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
    <footer><div class="an-botones"><button type="button" class="btn" data-una disabled>${icono('compartir')}Compartir esta</button><button type="button" class="btn sec" data-todas disabled>Compartir todas</button><button type="button" class="btn sec" data-bajar disabled>${EN_IOS ? 'Guardar en Fotos' : 'Descargar'}</button><label class="btn sec">${icono('foto')}<span></span><input type="file" class="oculto" accept="image/*"></label><button type="button" class="btn sec" data-sinfoto>Quitar foto</button></div></footer></section>`;
  const $ = (s) => cont.querySelector(s); const img = $('.an-marco img'); const marco = $('.an-marco');

  function mostrar() {
    const x = st.items[st.i]; const t = ts[st.i];
    img.hidden = !x; $('.an-espera').hidden = Boolean(x); if (x && img.src !== x.url) img.src = x.url; img.alt = t.alt(r);
    cont.querySelectorAll('.an-barra i').forEach((b, i) => { b.className = i <= st.i ? 'si' : ''; });
    const paso = `${t.titulo}, ${st.i + 1} de ${ts.length}`; if ($('.an-paso').textContent !== paso) $('.an-paso').textContent = paso;
    $('[data-ir="-1"]').disabled = st.i === 0; $('[data-ir="1"]').disabled = st.i === ts.length - 1;
    $('[data-una]').disabled = $('[data-bajar]').disabled = !x; $('[data-todas]').disabled = ts.some((_, i) => !st.items[i]); $('[data-todas]').textContent = !st.desde ? 'Compartir todas' : ts.length - st.desde === 1 ? 'Compartir la que falta' : 'Compartir las que faltan';
    $('.an-botones label span').textContent = st.foto ? 'Cambiar foto' : 'Fondo con foto'; $('[data-sinfoto]').hidden = !st.foto;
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
  const abrir = (files) => navigator.share({ files }).then(() => true, (e) => (e.name === 'AbortError' ? null : false));   // null: la persona lo cerró
  const compartir = async (files) => {
    if (navigator.canShare?.({ files })) { if (await abrir(files) === false) aviso('No se pudo abrir el menú de compartir. Usa Descargar.', true); } else { bajar(files); aviso('Este navegador no abre el menú de compartir: guardé la imagen.'); }
  };
  // Hay menús que no aceptan más de diez archivos: si rechaza la serie completa, sale por tandas, una por toque
  const compartirTodas = async () => {
    const files = st.items.map((x) => x.file); const yo = st.turno; const quedan = files.slice(st.desde);
    if (!st.tandas && navigator.canShare?.({ files })) { const ok = await abrir(files); if (ok !== false) return; if (files.length <= TANDA) { aviso('No se pudo abrir el menú de compartir. Usa Descargar.', true); return; } if (yo !== st.turno) return; st.tandas = true; refrescar?.(); aviso(`Tu celular no recibió las ${files.length} juntas. Toca otra vez: van de a ${TANDA}.`); return; }
    const tanda = quedan.slice(0, TANDA);
    if (!navigator.canShare?.({ files: tanda })) { bajar(files); aviso('Este dispositivo no comparte varias a la vez: las estoy descargando.'); return; }
    st.tandas = true; const ok = await abrir(tanda); if (yo !== st.turno || ok === null) return; if (!ok) { aviso('No se pudo abrir el menú de compartir. Usa Descargar.', true); return; }
    st.desde += TANDA; if (st.desde >= files.length) st.desde = 0; else aviso(files.length - st.desde === 1 ? 'Falta una: toca «Compartir la que falta».' : `Faltan ${files.length - st.desde}: toca «Compartir las que faltan».`);
    refrescar?.();
  };
  $('[data-una]').onclick = () => compartir([st.items[st.i].file]);
  $('[data-todas]').onclick = compartirTodas;
  $('[data-bajar]').onclick = async () => {
    const f = st.items[st.i].file;
    // En iPhone una descarga va a Archivos, donde Instagram no la ve: el menú de compartir sí deja «Guardar imagen» en Fotos
    if (EN_IOS && navigator.canShare?.({ files: [f] })) { aviso('Elige «Guardar imagen» y súbela desde Instagram.'); await abrir([f]); } else bajar([f]);
  };
  $('input[type=file]').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return; const b = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => null); e.target.value = '';
    if (!b) { aviso('No pude leer esa imagen. Prueba con JPG o PNG.', true); return; } st.foto = b; st.vFoto++; generar();
  };
  $('[data-sinfoto]').onclick = () => { st.foto = null; st.vFoto++; generar(); };
  generar(); return undefined;
}
