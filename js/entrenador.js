// Semáforo del día y propuesta para la semana que viene. Sin pantalla: se prueba en Node.
// Solo sugiere: no cambia el plan. Los cortes son criterio propio.
import { diaDe, lunesDe, hoyDia } from './calculos.js';
import { deporte } from './deportes.js';
import { molestiaSemana } from './nota.js';

const grupo = (d) => deporte(d).grupo;
const deArriba = (z = '') => /^(cuello|hombro|espalda)/.test(z);
const a5 = (x) => Math.round(x / 5) * 5;

/** Peor molestia de los últimos 3 días que pesa en ese deporte: en el agua cuenta la de arriba; en tierra, el resto. */
export function molestiaReciente(acts, g, hoy = hoyDia()) {
  const v = acts.filter((a) => diaDe(a) > hoy - 3 && diaDe(a) <= hoy && (g === 'nadar' ? deArriba(a.zona) : !deArriba(a.zona))).flatMap((a) => [a.molestia, a.manana]).filter((x) => x != null);
  return v.length ? Math.max(...v) : null;
}

/** @param senales {recuperacion, sueno: puntajes 0–100 o null, carga: cambio frente a lo habitual o null} */
export function semaforo(p, acts, senales, hoy = hoyDia()) {
  const g = grupo(p.deporte); const mol = molestiaReciente(acts, g, hoy);
  const { recuperacion: r, sueno: s, carga: c } = senales;
  if (mol > 3) return { color: 'rojo', motivos: [`pain ${mol}/10 in the last 3 days`], consejo: 'Skip it or swap it for something that doesn’t hurt.' };
  const motivos = [];
  if (mol === 3) motivos.push('pain 3/10');
  if (r != null && r < 32) motivos.push('low recovery');
  if (s != null && s < 60) motivos.push('poor sleep');
  if (c > 0.5) motivos.push(`load ${(c + 1).toFixed(1)}× your usual week`);
  const falta = [r == null && 'recovery', s == null && 'sleep'].filter(Boolean);
  if (motivos.length) {
    // La natación se queda en su tiempo y baja de intensidad; en tierra se recorta un cuarto
    const consejo = g === 'nadar' || !p.min ? 'Do it easy.' : `Do the easy version: ${a5(p.min * 0.75)} min instead of ${p.min}.`;
    return { color: 'amarillo', motivos, consejo, falta };
  }
  return { color: 'verde', motivos: [], consejo: 'Do it as planned.', falta };
}

/**
 * Propuesta para la semana que empieza en `lunes`, solo carrera y bici.
 * @param filas plan con estado (cumplimiento) · notas: Map(idActividad → puntos o null)
 */
export function propuesta(filas, acts, notas, senales, lunes, hoy = hoyDia()) {
  const porId = new Map(acts.map((a) => [a.id, a]));
  const semana = molestiaSemana(acts, lunes - 7); const pico = senales.carga > 0.5;
  const out = ['correr', 'bici'].map((g) => {
    const de = (l) => filas.filter((p) => grupo(p.deporte) === g && p.d >= l && p.d < l + 7 && p.min);
    const max = (xs) => Math.max(0, ...xs.map((p) => p.min));
    const antes = max(de(lunes - 7)); const sigue = max(de(lunes));
    if (!sigue) return null;
    const base = { g, antes, plan: sigue, min: sigue, accion: 'igual', razones: [] };
    if (antes && sigue < antes) return { ...base, razones: ['Lighter week in your plan: leave it as it is.'] };
    if (semana > 3 && antes) return { ...base, min: a5(antes * 0.75), accion: 'bajar', razones: [`Pain reached ${semana}/10.`] };
    if ((semana === 3 || pico) && antes) {
      const por = [semana === 3 && 'Pain reached 3/10.', pico && `Your load is ${(senales.carga + 1).toFixed(1)}× your usual week.`].filter(Boolean);
      return { ...base, min: Math.min(antes, sigue), accion: antes < sigue ? 'repetir' : 'igual', razones: por };
    }
    // Para subir tiene que cumplirse todo en las últimas dos semanas
    const hechas = filas.filter((p) => grupo(p.deporte) === g && p.d > hoy - 14 && p.d <= hoy && !(p.d === hoy && p.estado !== 'hecho'));
    const ses = hechas.map((p) => porId.get(p.actividad)).filter(Boolean);
    const falta = [];
    if (hechas.length < 2) falta.push('at least 2 planned sessions in the last 2 weeks');
    else if (ses.length < hechas.length) falta.push('every planned session done');
    if (ses.some((a) => !(notas.get(a.id) >= 85))) falta.push('every session scoring 85 or more');
    if (ses.some((a) => a.molestia == null || (a.manana == null && diaDe(a) < hoy))) falta.push('pain logged after and next morning');
    else if (ses.some((a) => Math.max(a.molestia, a.manana ?? 0) > 2)) falta.push('pain at 2/10 or less');
    if (!(senales.recuperacion >= 32) || !(senales.sueno >= 60)) falta.push('normal recovery and sleep');
    if (senales.carga == null) falta.push('enough history to check your load');
    if (sigue > antes && antes) return { ...base, razones: ['Your plan already goes up this week.'] };
    if (falta.length) return { ...base, razones: [`To move up you need: ${falta.join(', ')}.`] };
    let nuevo = sigue + 10;
    if (g === 'correr') {
      const largas = acts.filter((a) => grupo(a.deporte) === 'correr' && diaDe(a) > hoy - 30).map((a) => a.duracion / 60);
      nuevo = Math.min(nuevo, Math.floor(Math.max(0, ...largas) * 1.1));
    }
    return nuevo > sigue ? { ...base, min: nuevo, accion: 'subir', razones: ['Two clean weeks: sessions done, pain low, recovery normal.'] } : base;
  }).filter(Boolean);
  // Una sola subida por semana; primero la bici, que impacta menos
  const sube = out.filter((x) => x.accion === 'subir').sort((x) => (x.g === 'bici' ? -1 : 1))[0];
  return out.map((x) => (x.accion === 'subir' && x !== sube ? { ...x, min: x.plan, accion: 'igual', razones: ['One increase at a time: this one waits.'] } : x));
}
