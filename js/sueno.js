// Sueño frente a rendimiento. Funciones puras. La noche de cada día es la que terminó esa mañana (así la fecha Coros).
import { diaDe, hoyDia, tiempoRitmo, fechaDe, lunesDe } from './calculos.js';
import { mediana, recta, altitud, corridas, piscina } from './analitica.js';

const clave = (dia) => fechaDe(dia).toISOString().slice(0, 10);
const horaLocal = (a) => new Date((a.inicio + (a.tz ?? -300) * 60) * 1000).toISOString().slice(11, 16);

/** La noche antes de un entreno; null si no hay dato o si el entreno empezó antes de despertar. */
export function nocheDe(dias, a) {
  const x = dias[clave(diaDe(a))];
  return x?.min && !a.sinHora && !(x.fin && horaLocal(a) < x.fin) ? x : null;
}

/** Lo habitual en las 30 noches anteriores a `dia` (con menos de 7 no hay referencia). */
export function habitual(dias, dia) {
  const v = []; for (let d = dia - 30; d < dia; d++) if (dias[clave(d)]?.min) v.push(dias[clave(d)].min);
  return v.length >= 7 ? mediana(v) : null;
}

/** Noches de los últimos `cuantas` días, con huecos en null. */
export const noches = (dias, cuantas = 14, hoy = hoyDia()) => Array.from({ length: cuantas }, (_, i) => { const dia = hoy - cuantas + 1 + i; return { dia, ...(dias[clave(dia)] || {}) }; });

/**
 * Promedio por noche de cada periodo: 'semanas' (las 12 últimas, desde el lunes) o 'meses' (todos los que haya).
 * `desde` = primer día; `n` = noches con dato; `total` = días del periodo entero, para marcar los incompletos (también el que está en curso).
 */
export function periodos(dias, modo, hoy = hoyDia()) {
  const claves = Object.keys(dias).filter((k) => dias[k].min).sort(); if (!claves.length) return [];
  const primera = Date.parse(claves[0]) / 864e5;
  const inicio = modo === 'semanas' ? (d) => lunesDe(d) : (d) => Date.parse(`${clave(d).slice(0, 7)}-01`) / 864e5;
  const desde = modo === 'semanas' ? Math.max(inicio(primera), lunesDe(hoy) - 77) : inicio(primera);
  const media = (xs) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);
  const out = new Map();
  for (let d = desde; d <= hoy; d++) {
    const k = inicio(d); if (!out.has(k)) out.set(k, { desde: k, total: modo === 'semanas' ? 7 : new Date(Date.UTC(+clave(k).slice(0, 4), +clave(k).slice(5, 7), 0)).getUTCDate(), x: [] });
    const g = out.get(k); const n = dias[clave(d)]; if (n?.min) g.x.push(n);
  }
  return [...out.values()].map(({ desde: a, total, x }) => ({ desde: a, total, n: x.length, min: media(x.map((v) => v.min)), p: media(x.map((v) => v.p).filter(Boolean)), hrv: media(x.map((v) => v.hrv).filter(Boolean)) }));
}

export const vfcBaja = (x) => (x?.hrv && x.lo ? x.hrv < x.lo : null);

/**
 * Rendimiento de cada sesión frente a las 3 a 8 anteriores parecidas (mismo deporte, en los 60 días previos), en %.
 * Positivo = mejor de lo que venías haciendo. Así ni el progreso de meses ni el cambio de deporte cuentan como efecto del sueño.
 * Carrera: metros por latido (misma altitud). Natación: ritmo nadando.
 */
export function relativos(acts, grupo) {
  const xs = grupo === 'correr'
    ? corridas(acts).filter((a) => a.fcMedia && !a.pulsoDudoso).map((a) => ({ a, v: a.distancia / a.duracion / a.fcMedia, alt: altitud(a) }))
    : piscina(acts).xs.map((p) => ({ a: p.a, v: p.a.distancia / tiempoRitmo(p.a) }));
  xs.sort((p, q) => p.a.inicio - q.a.inicio);
  return xs.flatMap((p, i) => {
    const antes = xs.slice(0, i).filter((q) => q.alt === p.alt && diaDe(q.a) >= diaDe(p.a) - 60).slice(-8);
    return antes.length >= 3 ? [{ a: p.a, y: (p.v / mediana(antes.map((q) => q.v)) - 1) * 100 }] : [];
  });
}

/**
 * Una pregunta fijada de antemano: ¿cambia el rendimiento con las horas dormidas? (la VFC se puede mirar en Compare).
 * `clara` exige 8 sesiones o más y una pendiente distinguible del azar.
 */
export function efecto(dias, acts, grupo) {
  const p = relativos(acts, grupo).flatMap((r) => { const x = nocheDe(dias, r.a); return x ? [{ ...r, x }] : []; });
  const tramo = (f) => { const s = p.filter((q) => f(q.x.min)); return { n: s.length, y: s.length ? mediana(s.map((q) => q.y)) : null }; };
  return { p, n: p.length, recta: recta(p.map((q) => [q.x.min / 60, q.y])), tramos: [['Under 6 h', tramo((m) => m < 360)], ['6 to 7.5 h', tramo((m) => m >= 360 && m < 450)], ['7.5 h or more', tramo((m) => m >= 450)]] };
}
