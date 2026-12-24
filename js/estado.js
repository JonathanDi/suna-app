// Los tres indicadores de la primera pantalla. Funciones puras; `dias` = noches por día de despertar (sueno.json).
import { diaDe, hoyDia, cargaEstimada, fechaDe } from './calculos.js';
import { mediana } from './analitica.js';

const clave = (dia) => fechaDe(dia).toISOString().slice(0, 10);
const entre = (x, a, b) => Math.max(a, Math.min(b, x));
const anteriores = (dias, dia, k) => Array.from({ length: 60 }, (_, i) => dias[clave(dia - 60 + i)]?.[k]).filter((v) => v > 0);
// `piso` = variación mínima que se supone, para que una temporada muy estable no vuelva enorme cualquier cambio
function frente(valor, xs, piso) {
  const m = xs.reduce((s, v) => s + v, 0) / xs.length;
  return { z: (valor - m) / Math.max(Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / xs.length), piso ?? m * 0.03), media: m };
}
export const MINIMO = 14;   // noches de referencia para dar un puntaje

/**
 * Recuperación 0–100: tu VFC (70 %) y tu pulso en reposo (30 %) frente a tus 60 noches anteriores. 60 = lo habitual.
 * Una VFC muy alta deja de sumar (no siempre es mejor). El sueño no entra: tiene su propio indicador.
 * Es una estimación de Suna, no un dato médico ni el de Coros.
 */
export function recuperacion(dias, dia = hoyDia()) {
  const x = dias[clave(dia)]; if (!x?.hrv) return { falta: 'noche' };
  const v = anteriores(dias, dia, 'hrv'); if (v.length < MINIMO) return { falta: 'referencia', n: v.length };
  const h = frente(Math.log(x.hrv), v.map(Math.log), 0.05); const pv = entre(60 + 20 * Math.min(h.z, 1.5), 0, 100);
  const p = anteriores(dias, dia, 'fcr'); const r = x.fcr && p.length >= MINIMO ? frente(x.fcr, p) : null;
  const valor = Math.round(r ? 0.7 * pv + 0.3 * entre(60 - 20 * r.z, 0, 100) : pv);
  return { valor, nivel: valor >= 67 ? 'Good' : valor >= 34 ? 'Normal' : 'Low', hrv: x.hrv, hrvUsual: Math.round(Math.exp(h.media)), fcr: r ? x.fcr : null, fcrUsual: r ? Math.round(r.media) : null, n: v.length };
}

/** Puntaje de sueño de Coros para la noche que terminó hoy. */
export function descanso(dias, dia = hoyDia()) {
  const x = dias[clave(dia)]; if (!x?.min) return { falta: 'noche' };
  if (!x.p) return { valor: null, nivel: 'No score', min: x.min };
  return { valor: x.p, nivel: x.p >= 80 ? 'Good' : x.p >= 60 ? 'Fair' : 'Poor', min: x.min };
}

/**
 * Esfuerzo del día: carga de tus entrenos de hoy frente a tus días de entreno de los 60 anteriores.
 * El anillo se llena con tu día duro (percentil 90). Solo cuenta entrenos, no el resto del día.
 */
export function esfuerzo(acts, dia = hoyDia()) {
  const porDia = new Map();
  for (const a of acts) { if (a.excluida) continue; const d = diaDe(a); const c = a.carga ?? cargaEstimada(a); if (c > 0 && d <= dia && d >= dia - 60) porDia.set(d, (porDia.get(d) || 0) + c); }
  const valor = Math.round(porDia.get(dia) || 0); porDia.delete(dia);
  const s = [...porDia.values()].sort((a, b) => a - b);
  const habitual = s.length >= 5 ? mediana(s) : null; const duro = s.length >= 5 ? s[Math.floor(0.9 * (s.length - 1))] : null;
  const nivel = !valor ? 'Rest so far' : !habitual ? 'Logged' : valor < 0.75 * habitual ? 'Light' : valor <= 1.25 * habitual ? 'Typical' : 'Hard';
  return { valor, nivel, habitual: habitual && Math.round(habitual), llena: duro ? Math.min(1, valor / duro) : 0 };
}
