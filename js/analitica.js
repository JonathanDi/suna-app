// Analítica sobre datos ya limpios. Funciones puras: cada una devuelve cifras + `n` (cuántas sesiones la sostienen).
// Regla: sin muestra suficiente o sin tendencia estadística no se afirma que algo mejora o empeora.
import { deporte } from './deportes.js';
import { diaDe, lunesDe, hoyDia, cargaEstimada, delGrupo, tiempoRitmo } from './calculos.js';

export const validas = (acts) => acts.filter((a) => !a.excluida);
const media = (x) => (x.length ? x.reduce((s, v) => s + v, 0) / x.length : null);
export const mediana = (x) => { if (!x.length) return null; const s = [...x].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Recta por mínimos cuadrados. `clara` = la pendiente se distingue del azar (|t| > 2,1 con 8 puntos o más). */
export function recta(pts) {
  const n = pts.length; if (n < 3) return null;
  const mx = media(pts.map((p) => p[0])); const my = media(pts.map((p) => p[1]));
  let sxy = 0; let sxx = 0; let syy = 0; for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  if (!sxx || !syy) return null;
  const m = sxy / sxx; const r = sxy / Math.sqrt(sxx * syy); const t = Math.abs(r) * Math.sqrt((n - 2) / Math.max(1e-9, 1 - r * r));
  return { m, b: my - m * mx, r, n, clara: n >= 8 && t > 2.1, en: (x) => my + m * (x - mx) };
}

// ───────── Intensidad ─────────
/** Segundos por zona a partir del histograma de pulso de cada sesión. */
export function intensidad(acts, limites) {
  const z = [0, 0, 0, 0, 0]; let n = 0;
  for (const a of acts) { if (!a.an?.hz || a.pulsoDudoso) continue; n++; a.an.hz.forEach((s, k) => { for (let q = 0; q < 5; q++) z[limites.filter((l) => 80 + k * 5 + q + 0.5 >= l).length] += s / 5; }); }
  const t = z.reduce((x, y) => x + y, 0);
  return { z, t, n, de: acts.length, suave: t ? (z[0] + z[1]) / t : null, media: t ? z[2] / t : null, dura: t ? (z[3] + z[4]) / t : null };
}

/** Minutos en Z1+Z2 de cada semana. `cubierto` = parte del tiempo aeróbico que trae pulso: con poca, la semana no se compara. */
export function suavesPorSemana(acts, limites, hoy = hoyDia(), cuantas = 10) {
  return Array.from({ length: cuantas }, (_, i) => {
    const lunes = lunesDe(hoy) - 7 * (cuantas - 1 - i);
    const s = acts.filter((a) => !a.excluida && a.deporte !== 'fuerza' && lunesDe(diaDe(a)) === lunes && diaDe(a) <= hoy);
    const x = intensidad(s, limites); const total = s.reduce((t, a) => t + (a.duracion || 0), 0);
    const con = s.filter((a) => a.an?.hz && !a.pulsoDudoso).reduce((t, a) => t + (a.duracion || 0), 0);
    return { lunes, min: Math.round((x.z[0] + x.z[1]) / 60), cubierto: total ? con / total : null };
  });
}

/**
 * Salida larga: subir más de 10 % sobre la carrera más larga de los últimos 30 días se asocia con más lesiones
 * (Frandsen 2025, BJSM; es asociación, no causa). Con menos de 3 carreras en el mes no hay base para dar un tope.
 */
export function topeLargo(acts, hoy = hoyDia()) {
  const s = acts.filter((a) => !a.excluida && !a.ritmoDudoso && a.distancia && ['correr', 'pista', 'trail', 'cinta'].includes(a.deporte) && diaDe(a) > hoy - 30 && diaDe(a) <= hoy);
  if (s.length < 3) return { n: s.length, max: null, tope: null, a: null };
  const a = s.reduce((m, x) => (x.distancia > m.distancia ? x : m));
  return { n: s.length, max: a.distancia, tope: a.distancia * 1.1, a };
}

/**
 * ¿Se está construyendo base? Tres señales: tiempo aeróbico (28 días frente a los 28 anteriores), parte suave
 * (solo carrera y bici: el pulso de muñeca en el agua no es fiable) y metros por latido (84 días).
 * Los cortes son criterio propio. Sin volumen comparable o sin pulso no hay veredicto.
 */
export function base(acts, limites, hoy = hoyDia()) {
  const s = validas(acts).filter((a) => a.deporte !== 'fuerza' && diaDe(a) <= hoy);
  const tramo = (xs, a, b) => xs.filter((x) => diaDe(x) > hoy - b && diaDe(x) <= hoy - a);
  const min = (xs) => Math.round(xs.reduce((t, a) => t + (a.duracion || 0), 0) / 60);
  const antes = min(tramo(s, 28, 56)); const ahora = min(tramo(s, 0, 28));
  const volumen = antes && s.some((a) => diaDe(a) <= hoy - 49) ? { ahora, antes, cambio: ahora / antes - 1 } : null;
  const i = intensidad(tramo(s, 0, 28).filter((a) => ['correr', 'bici'].includes(deporte(a.deporte).grupo)), limites);
  const suave = i.n >= 3 ? { parte: i.suave, n: i.n } : null;
  const e = eficiencia(tramo(s, 0, 84));
  const ef = e.n >= 8 && e.recta ? { n: e.n, va: e.recta.clara ? (e.recta.m > 0 ? 'sube' : 'baja') : 'igual' } : null;
  let veredicto = 'faltan';
  if (volumen && suave) {
    if (volumen.cambio < -0.15 || suave.parte < 0.6 || ef?.va === 'baja') veredicto = 'no';
    else veredicto = suave.parte >= 0.75 && (volumen.cambio >= 0.05 || ef?.va === 'sube') ? 'si' : 'mantiene';
  }
  return { veredicto, volumen, suave, ef, nEf: e.n };
}

// ───────── Carga ─────────
/** Carga de los últimos 7 días frente al promedio semanal de las 4 semanas anteriores. */
export function rampa(acts, hoy = hoyDia()) {
  const c = acts.map((a) => [diaDe(a), a.carga ?? cargaEstimada(a)]).filter(([, v]) => v != null); if (!c.length) return null;
  const suma = (a, b) => c.filter(([d]) => d > a && d <= b).reduce((s, [, v]) => s + v, 0);
  const ult = suma(hoy - 7, hoy); const sem = [1, 2, 3, 4].map((k) => suma(hoy - 7 * (k + 1), hoy - 7 * k)); const prev = media(sem);
  if (Math.min(...c.map(([d]) => d)) > hoy - 35 || !prev) return null;
  return { ult, prev, cambio: ult / prev - 1, sem };
}

// ───────── Hábitos ─────────
export const FRANJAS = [['Early', 0, 6], ['Morning', 6, 12], ['Afternoon', 12, 18], ['Evening', 18, 24]];
export function habitos(acts) {
  const m = Array.from({ length: 7 }, () => [0, 0, 0, 0]); const dias = Array(7).fill(0); let conHora = 0;
  const vistos = new Set();
  for (const a of acts) {
    const d = diaDe(a); const s = (d + 3) % 7;                       // 0 = lunes
    if (!vistos.has(d)) { vistos.add(d); dias[s]++; }
    if (a.sinHora) continue;
    const h = Math.floor((((a.inicio + (a.tz ?? -300) * 60) % 86400) + 86400) % 86400 / 3600); m[s][Math.floor(h / 6)]++; conHora++;
  }
  const o = [...vistos].sort((a, b) => a - b); let pausa = { dias: 0 };
  for (let i = 1; i < o.length; i++) if (o[i] - o[i - 1] - 1 > pausa.dias) pausa = { dias: o[i] - o[i - 1] - 1, desde: o[i - 1] + 1, hasta: o[i] - 1 };
  const sem = o.length ? (lunesDe(o.at(-1)) - lunesDe(o[0])) / 7 + 1 : 0;
  return { m, dias, conHora, activos: o.length, semanas: sem, porSemana: sem ? o.length / sem : 0, pausa };
}

/** Mismo tramo del calendario, este año y el anterior. */
export function anioContraAnio(acts, hoy = hoyDia()) {
  const f = new Date(hoy * 864e5); const y = f.getUTCFullYear(); const mio = (d) => new Date(d * 864e5);
  const previas = acts.filter((a) => mio(diaDe(a)).getUTCFullYear() === y - 1); if (!previas.length) return null;
  const ini = mio(Math.min(...previas.map(diaDe))); const md = (d) => (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); const a0 = md(ini); const a1 = md(f);
  if (a1 <= a0) return null;
  const en = (anio, g) => { const x = delGrupo(acts, g).filter((a) => { const d = mio(diaDe(a)); return d.getUTCFullYear() === anio && md(d) >= a0 && md(d) <= a1; }); return { veces: x.length, tiempo: x.reduce((s, a) => s + a.duracion, 0), distancia: x.reduce((s, a) => s + (a.distancia || 0), 0) }; };
  return { desde: Math.min(...previas.map(diaDe)), anio: y, filas: ['todos', 'nadar', 'correr', 'bici'].map((g) => ({ g, antes: en(y - 1, g), ahora: en(y, g) })) };
}

// ───────── Carrera ─────────
const TECNICA = /t[ée]cnica|calentamiento|vuelta a la pista|technique|warm.?up|\bdrills?\b/i;
const ALTAS = /Bogot|Guasca/; const BAJAS = /Cali\b|San Andr|Buenaventura|Cartagena|Santa Marta/;
/** 'altura' (≥1.500 m), 'baja' o null si no se sabe. En Bogotá el mismo pulso rinde menos: no se mezclan. */
export const altitud = (a) => (a.an?.alt != null ? (a.an.alt >= 1500 ? 'altura' : 'baja') : BAJAS.test(a.nombre) ? 'baja' : ALTAS.test(a.nombre) ? 'altura' : null);
export const corridas = (acts) => validas(acts).filter((a) => ['correr', 'pista', 'trail'].includes(a.deporte) && a.distancia >= 2000 && a.duracion >= 900 && !a.ritmoDudoso && !TECNICA.test(a.nombre) && a.duracion / (a.distancia / 1000) <= 540);

/** Metros recorridos por latido, sesión a sesión. */
export function eficiencia(acts) {
  const xs = corridas(acts).filter((a) => a.fcMedia && !a.pulsoDudoso).map((a) => ({ a, x: diaDe(a), y: (a.distancia / a.duracion) * 60 / a.fcMedia, alt: altitud(a) })).sort((p, q) => p.x - q.x);
  const base = xs.filter((p) => p.alt !== 'baja'); return { xs, recta: recta(base.map((p) => [p.x, p.y])), n: base.length };
}

/** Ritmo (s/km) que corresponde a un pulso fijo, mes a mes. Bloques de 5 min, llanos y en altura. */
export function ritmoAPulso(acts, fc = 150) {
  const b = []; for (const a of corridas(acts)) if (altitud(a) !== 'baja' && !a.pulsoDudoso) for (const [v, f, , s] of a.an?.blo || []) if (Math.abs(s || 0) <= 12 && f > 110 && v > 1.6) b.push({ mes: new Date(diaDe(a) * 864e5).toISOString().slice(0, 7), v, f, id: a.id });
  const g = new Map(); for (const x of b) { if (!g.has(x.mes)) g.set(x.mes, []); g.get(x.mes).push(x); }
  let sxy = 0; let sxx = 0; for (const xs of g.values()) { const mf = media(xs.map((x) => x.f)); const mv = media(xs.map((x) => x.v)); for (const x of xs) { sxy += (x.f - mf) * (x.v - mv); sxx += (x.f - mf) ** 2; } }
  if (b.length < 12 || !sxx || sxy <= 0) return { meses: [], n: b.length, fc };
  const m = sxy / sxx;                              // cuánto sube la velocidad por latido, común a todos los meses
  const meses = [...g].map(([mes, xs]) => ({ mes, n: xs.length, sesiones: new Set(xs.map((x) => x.id)).size, ritmo: 1000 / (media(xs.map((x) => x.v)) + m * (fc - media(xs.map((x) => x.f)))) })).filter((x) => x.n >= 8 && x.sesiones >= 3).sort((p, q) => (p.mes < q.mes ? -1 : 1));
  return { meses, n: b.length, fc };
}

export function cadencia(acts) {
  const p = []; for (const a of corridas(acts)) for (const [v, , c, s] of a.an?.blo || []) if (c > 130 && Math.abs(s || 0) <= 15) p.push([1000 / v, c, a]);
  return { p, recta: recta(p), n: new Set(p.map((x) => x[2].id)).size, media: media(p.map((x) => x[1])) };
}
/** ¿Terminas más rápido de lo que empiezas? Solo carreras de 30 min o más con ±8 m/km de desnivel neto por mitad. */
export function reparto(acts) {
  const xs = corridas(acts).filter((a) => a.an?.split != null).map((a) => ({ a, split: a.an.split, deriva: Math.abs(a.an.split) <= 8 && !a.pulsoDudoso ? a.an.deriva : null }));
  const d = xs.filter((x) => x.deriva != null); return { xs, n: xs.length, acelera: xs.filter((x) => x.split > 2).length, frena: xs.filter((x) => x.split < -2).length, deriva: d.length >= 3 ? mediana(d.map((x) => x.deriva)) : null, nDeriva: d.length };
}
/** Tiempos equivalentes (Riegel) desde tu mejor sesión o tramo de 5 km o más de los últimos 120 días. */
export function pronostico(acts, hoy = hoyDia()) {
  let mejor = null; const eq = (d, t) => t * (10000 / d) ** 1.06;
  for (const a of corridas(acts)) {
    if (diaDe(a) < hoy - 120) continue;
    const c = a.distancia >= 5000 ? [[a.distancia, a.duracion]] : []; for (const [k, m] of [['5 km', 5000], ['10 km', 10000], ['21,1 km', 21097.5]]) if (a.mejores?.[k]) c.push([m, a.mejores[k]]);
    for (const [d, t] of c) if (!mejor || eq(d, t) < mejor.eq) mejor = { eq: eq(d, t), d, t, a };
  }
  return mejor && { ...mejor, tiempos: [['5 km', 5000], ['10 km', 10000], ['21,1 km', 21097.5]].map(([k, m]) => ({ k, t: mejor.t * (m / mejor.d) ** 1.06, lejos: m > mejor.d * 2.2 })) };
}

// ───────── Natación ─────────
export function piscina(acts) {
  const xs = validas(acts).filter((a) => a.deporte === 'piscina' && a.distancia >= 500 && !a.ritmoDudoso).sort((p, q) => p.inicio - q.inicio)
    .map((a) => ({ a, x: diaDe(a), ritmo: (tiempoRitmo(a) / a.distancia) * 100, swolf: a.swolf, brz: a.brz, desc: a.activo ? 1 - a.activo / a.duracion : null, t1: a.an?.t1, t3: a.an?.t3, cont: a.an?.cont }));
  const d = xs.filter((p) => p.a.activo); const f = d.filter((p) => p.t1 && p.t3);
  const tb = new Map(); for (const p of d) for (const [t, b] of p.a.an?.tb || []) { if (!tb.has(b)) tb.set(b, []); tb.get(b).push(t); }
  const brazadas = [...tb].filter(([, t]) => t.length >= 15).map(([b, t]) => ({ b, t: mediana(t), n: t.length })).sort((p, q) => p.b - q.b);
  const serie = (k) => d.filter((p) => p[k] != null).map((p, i) => [i, p[k]]);
  return { xs: d, n: d.length, ritmo: recta(serie('ritmo')), swolf: recta(serie('swolf')), brz: recta(serie('brz')), brazadas, fatiga: f.length >= 5 ? mediana(f.map((p) => (p.t3 / p.t1 - 1) * 100)) : null, desc: mediana(d.map((p) => p.desc).filter((v) => v != null)), cont: d.reduce((m, p) => (p.cont > (m?.cont || 0) ? p : m), null) };
}

// ───────── Bici ─────────
export function bicis(acts) {
  const xs = validas(acts).filter((a) => a.deporte === 'bici' && a.distancia >= 5000 && a.duracion >= 900 && !a.ritmoDudoso).map((a) => ({ a, x: diaDe(a), vel: (a.distancia / a.duracion) * 3.6, sub: ((a.subida || 0) / a.distancia) * 1000 })).sort((p, q) => p.x - q.x);
  return { xs, recta: recta(xs.map((p) => [p.sub, p.vel])), n: xs.length };
}

// ───────── Cruces: cualquier variable contra cualquier otra ─────────
const hora = (a) => (a.sinHora ? null : (((a.inicio + (a.tz ?? -300) * 60) % 86400) / 3600));
export const VARIABLES = {
  ritmo: { nombre: 'Pace', u: '', de: (a) => (a.distancia && !a.ritmoDudoso ? (deporte(a.deporte).grupo === 'bici' ? (a.distancia / a.duracion) * 3.6 : (tiempoRitmo(a) / a.distancia) * (deporte(a.deporte).grupo === 'nadar' ? 100 : 1000)) : null) },
  fc: { nombre: 'Avg heart rate', u: 'bpm', de: (a) => (a.pulsoDudoso ? null : a.fcMedia) }, duracion: { nombre: 'Duration', u: 'min', de: (a) => a.duracion / 60 },
  distancia: { nombre: 'Distance', u: 'km', d: 1, de: (a) => (a.distancia ? a.distancia / 1000 : null) }, subida: { nombre: 'Elevation', u: 'm', de: (a) => a.subida },
  temp: { nombre: 'Watch temperature', u: '°C', de: (a) => a.temp }, hora: { nombre: 'Start time', u: 'h', d: 1, de: hora },
  descanso: { nombre: 'Days since last workout', u: 'd', de: (a, c) => c.descanso.get(a.id) }, carga7: { nombre: 'Load, previous 7 days', u: '', de: (a, c) => c.carga7.get(a.id) },
  cad: { nombre: 'Cadence', u: 'spm', solo: 'correr', de: (a) => (a.cad > 130 ? a.cad : null) }, swolf: { nombre: 'SWOLF', u: '', solo: 'nadar', de: (a) => a.swolf }, brz: { nombre: 'Strokes per length', u: '', d: 1, solo: 'nadar', de: (a) => a.brz },
  dormido: { nombre: 'Hours slept the night before', u: 'h', d: 1, de: (a, c) => (c.noche(a)?.min ?? null) && c.noche(a).min / 60 }, vfc: { nombre: 'HRV the night before', u: 'ms', de: (a, c) => c.noche(a)?.hrv },
  esfuerzo: { nombre: 'Perceived effort', u: '/10', de: (a) => a.esfuerzo },
};
export function cruce(acts, grupo, kx, ky, noche = () => null) {
  const o = [...validas(acts)].sort((p, q) => p.inicio - q.inicio); const c = { descanso: new Map(), carga7: new Map(), noche }; let prev = null; const cg = o.map((a) => [diaDe(a), a.carga ?? cargaEstimada(a) ?? null]);
  o.forEach((a, i) => { const d = cg[i][0]; if (prev != null) c.descanso.set(a.id, d - prev); prev = d; const v = cg.slice(0, i).filter(([q, w]) => q >= d - 7 && q < d && w != null); if (v.length) c.carga7.set(a.id, v.reduce((s, [, w]) => s + w, 0)); });
  const base = grupo === 'correr' ? corridas(acts) : grupo === 'nadar' ? piscina(acts).xs.map((p) => p.a) : grupo === 'bici' ? bicis(acts).xs.map((p) => p.a) : o;
  const p = base.map((a) => [VARIABLES[kx].de(a, c), VARIABLES[ky].de(a, c), a]).filter(([x, y]) => x != null && y != null);
  return { p, recta: recta(p), n: p.length };
}
