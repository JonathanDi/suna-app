// Los tres indicadores de la primera pantalla. Funciones puras; `dias` = noches por día de despertar (sueno.json).
// Todos van de 0 a 100 y te comparan contigo. Son estimaciones de Suna, no datos médicos ni los puntajes de Coros.
import { diaDe, hoyDia, cargaEstimada, fechaDe } from './calculos.js';
import { mediana, rampa } from './analitica.js';

const clave = (dia) => fechaDe(dia).toISOString().slice(0, 10);
const entre = (x, a, b) => Math.max(a, Math.min(b, x));
const media = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const tramo = (dias, a, b) => { const o = []; for (let d = a; d <= b; d++) { const x = dias[clave(d)]; if (x) o.push(x); } return o; };
/** Parte de una curva normal que queda por debajo de z (aproximación logística, error < 0,01). */
const normal = (z) => 1 / (1 + Math.exp(-1.702 * z));

export const MINIMO = 14;       // noches de referencia para dar un puntaje
export const SEMANA_MIN = 4;    // noches de las últimas 7 para hablar de tendencia
const PISO = 420; const TECHO = 540;

// ───────── Recovery ─────────
/**
 * Anoche y tu promedio de 7 noches, mitad y mitad, en desviaciones típicas de tus 60 noches anteriores.
 * `piso` = variación mínima que se supone, para que una temporada muy estable no vuelva enorme cualquier cambio.
 */
function frente(dias, dia, k, f, piso) {
  const base = tramo(dias, dia - 60, dia - 1).filter((x) => x[k] > 0).map((x) => f(x[k])); const hoy = dias[clave(dia)]?.[k];
  if (!(hoy > 0) || base.length < MINIMO) return { n: base.length };
  const m = media(base); const s = Math.max(Math.sqrt(media(base.map((v) => (v - m) ** 2))), piso);
  const sem = tramo(dias, dia - 6, dia).filter((x) => x[k] > 0); const conSemana = sem.length >= SEMANA_MIN;
  const noche = (f(hoy) - m) / s; const semana = conSemana ? (media(sem.map((x) => f(x[k]))) - m) / s : null;
  return { n: base.length, hoy, usual: m, noche, semana, prom: conSemana ? media(sem.map((x) => x[k])) : null, z: conSemana ? (noche + semana) / 2 : noche };
}

/**
 * Recuperación 0–100; 50 = lo habitual en ti.
 * 1. VFC (70 %, en logaritmo) y pulso en reposo (30 %): anoche y la tendencia de 7 noches frente a las 60 anteriores.
 *    Lo que está a menos de 0,75 desviaciones de lo tuyo queda en Normal (32–68): es el punto medio entre 1 para una noche suelta y 0,5 para el promedio semanal.
 *    Muy por encima de lo habitual deja de sumar: una VFC inusualmente alta no siempre es buena señal.
 * 2. Una noche corta resta: 10 % por cada hora que falte para tu meta después de la primera media hora, hasta 30 %. Es una regla de Suna.
 */
export function recuperacion(dias, dia = hoyDia()) {
  const x = dias[clave(dia)]; if (!x?.hrv) return { falta: 'noche' };
  const h = frente(dias, dia, 'hrv', Math.log, 0.05); if (h.z == null) return { falta: 'referencia', n: h.n };
  const p = frente(dias, dia, 'fcr', (v) => v, 1.5); const conPulso = p.z != null;
  const z = conPulso ? 0.7 * Math.min(h.z, 1.5) + 0.3 * Math.min(-p.z, 1.5) : Math.min(h.z, 1.5);
  const cuerpo = 100 * normal(0.6 * z); const meta = metaSueno(dias, dia);
  const resta = x.min ? entre((meta - x.min - 30) / 600, 0, 0.3) : 0;
  const valor = Math.round(cuerpo * (1 - resta));
  return {
    valor, nivel: valor > 68 ? 'Good' : valor >= 32 ? 'Normal' : 'Low', n: h.n, cuerpo: Math.round(cuerpo), resta: Math.round(cuerpo) - valor, min: x.min || null,
    hrv: { hoy: x.hrv, usual: Math.round(Math.exp(h.usual)), prom: h.prom && Math.round(h.prom), z: h.z, semana: h.semana },
    fcr: conPulso ? { hoy: x.fcr, usual: Math.round(p.usual), prom: p.prom && Math.round(p.prom), z: p.z, semana: p.semana } : null,
  };
}

// ───────── Sleep ─────────
/** Meta de sueño en minutos: lo que sueles dormir (60 noches), sin bajar de las 7 h recomendadas para adultos ni pasar de 9. */
export function metaSueno(dias, dia = hoyDia()) {
  const v = tramo(dias, dia - 60, dia - 1).map((x) => x.min).filter((m) => m > 0);
  return v.length >= MINIMO ? Math.round(entre(mediana(v), PISO, TECHO)) : PISO;
}
const minutos = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
/** [dormirse, despertar] en minutos desde la medianoche del día de despertar (dormirse antes de medianoche = negativo). */
const horario = (x) => { if (!x?.ini || !x.fin) return null; const f = minutos(x.fin); const i = minutos(x.ini); return [i > f ? i - 1440 : i, f]; };

/**
 * Regularidad de los últimos 7 pares de noches seguidas: qué parte del día (0–100, como el Sleep Regularity Index) estuviste en el mismo estado,
 * dormido o despierto, que 24 h antes. Aproximada: solo ve la hora de dormirse y de despertar, no las siestas ni los despertares.
 * `corrida` = minutos que se mueven, en promedio, la hora de dormirse y la de despertar.
 */
export function regularidad(dias, dia = hoyDia()) {
  const dif = [];
  for (let d = dia - 6; d <= dia; d++) { const a = horario(dias[clave(d)]); const b = horario(dias[clave(d - 1)]); if (a && b) dif.push(a[1] - a[0] + b[1] - b[0] - 2 * Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]))); }
  if (dif.length < SEMANA_MIN) return null;
  return { valor: Math.round(entre(100 - (200 * media(dif)) / 1440, 0, 100)), corrida: Math.round(media(dif) / 2) };
}

/**
 * Sueño 0–100 de la noche que terminó hoy: duración frente a tu meta (60 %), promedio de 7 noches frente a la meta (20 %) y regularidad (20 %).
 * Duración: cada hora que falta resta 25 puntos; dormir de más no resta. Promedio: cada hora resta 50; una noche larga compensa hasta 1 h.
 * Si falta un componente, los demás se reparten su peso. Las fases y la eficiencia no entran: el reloj las estima mal o casi no cambian.
 */
export function descanso(dias, dia = hoyDia()) {
  const x = dias[clave(dia)]; if (!x?.min) return { falta: 'noche' };
  const meta = metaSueno(dias, dia); const duracion = entre(100 - (25 * (meta - x.min)) / 60, 0, 100);
  const sem = tramo(dias, dia - 6, dia).filter((y) => y.min); const prom = sem.length >= SEMANA_MIN ? media(sem.map((y) => Math.min(y.min, meta + 60))) : null;
  const reg = regularidad(dias, dia);
  const partes = [[duracion, 60], [prom == null ? null : entre(100 - (50 * (meta - prom)) / 60, 0, 100), 20], [reg && reg.valor, 20]].filter(([v]) => v != null);
  const valor = Math.round(partes.reduce((s, [v, w]) => s + v * w, 0) / partes.reduce((s, [, w]) => s + w, 0));
  return { valor, nivel: valor >= 85 ? 'Good' : valor >= 60 ? 'Fair' : 'Poor', min: x.min, meta, duracion: Math.round(duracion), semana: prom == null ? null : { min: Math.round(media(sem.map((y) => y.min))), valor: Math.round(partes[1][0]), n: sem.length }, regular: reg, coros: x.p || null };
}

// ───────── Effort ─────────
export const DIAS_ESFUERZO = 20;
/** Carga por día: {carga, estimada (falta el valor de Coros), sinDato (entrenos sin pulso ni carga), n (entrenos)}. */
export function cargaPorDia(acts) {
  const m = new Map();
  for (const a of acts) {
    if (a.excluida) continue; const d = diaDe(a); const o = m.get(d) || { carga: 0, seg: 0, estimada: false, sinDato: 0, n: 0 }; m.set(d, o); o.n++; o.seg += a.duracion || 0;
    const c = a.carga ?? cargaEstimada(a); if (c == null) { o.sinDato++; continue; } o.carga += c; if (a.carga == null) o.estimada = true;
  }
  return m;
}
/**
 * Esfuerzo del día 0–100. 50 = tu día de entreno típico (mediana de tus últimos 20, de 10 min o más, en 120 días).
 * Cada día típico adicional recorre la mitad de lo que falta para 100, así que nunca se llena y un día enorme no aplasta la escala.
 * Los niveles son los mismos de la carga semanal: de 75 a 125 % de lo típico es Typical. Solo cuenta entrenos.
 */
export function esfuerzo(acts, dia = hoyDia(), porDia = cargaPorDia(acts)) {
  const h = porDia.get(dia); const carga = Math.round(h?.carga || 0); const nada = { carga, valor: null, estimada: !!h?.estimada, sinDato: h?.sinDato || 0, entreno: !!h, tipico: null };
  const ref = [...porDia].filter(([d, o]) => d < dia && d >= dia - 120 && o.carga > 0 && o.seg >= 600).sort(([a], [b]) => b - a).slice(0, DIAS_ESFUERZO).map(([, o]) => o.carga);
  if (!carga) return { ...nada, valor: nada.sinDato ? null : 0, nivel: nada.sinDato ? 'No heart rate' : h ? 'Very light' : 'Rest so far', n: ref.length };
  if (ref.length < 5) return { ...nada, nivel: 'Logged', n: ref.length };
  const tipico = mediana(ref); const r = carga / tipico;
  return { ...nada, valor: Math.max(1, Math.min(99, Math.round(100 * (1 - 2 ** -r)))), nivel: r < 0.75 ? 'Light' : r <= 1.25 ? 'Typical' : r <= 2.5 ? 'Hard' : 'Very hard', tipico: Math.round(tipico), veces: r, n: ref.length };
}
/** Carga de 7 días frente al promedio de las 4 semanas anteriores: contexto, no un semáforo. */
export const cargaReciente = (acts, dia = hoyDia()) => rampa(acts.filter((a) => !a.excluida && diaDe(a) <= dia), dia);
