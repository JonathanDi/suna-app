// Nota de un entrenamiento contra lo planeado y qué mejorar. Sin pantalla: se prueba en Node.
// Pesos y cortes son criterio propio, no una medida validada.
import { diaDe, hoyDia, lunesDe } from './calculos.js';
import { deporte } from './deportes.js';

const acotar = (x) => Math.round(Math.max(0, Math.min(100, x)));
const min = (s) => Math.round(s / 60);

/** Objetivos que el plan escribe en la descripción: tope de pulso, pulso de regreso y esfuerzo (RPE). */
export function objetivosDe(desc = '') {
  const tope = desc.match(/pulso m[aá]ximo (\d{2,3})/i)?.[1] || desc.match(/pulso \d{2,3} a (\d{2,3})/i)?.[1];
  const volver = desc.match(/bajar de (\d{2,3})/i)?.[1];
  const rpe = desc.match(/RPE\s*(\d+)(?:\s*[-–]\s*(\d+))?/i);
  return { tope: tope ? Number(tope) : null, volver: volver ? Number(volver) : null, rpe: rpe ? [Number(rpe[1]), Number(rpe[2] || rpe[1])] : null };
}

/** Segundos en movimiento por encima del tope y minuto en que se pasó por primera vez. */
export function sobreTope(serie, tope) {
  let total = 0; let sobre = 0; let primero = null;
  for (let i = 1; i < (serie?.fc?.length || 0); i++) {
    const dt = serie.m[i] - serie.m[i - 1]; const fc = serie.fc[i];
    if (!fc || !(dt > 0)) continue;
    total += dt;
    if (fc > tope) { sobre += dt; primero ??= serie.m[i]; }
  }
  return total ? { sobre, parte: sobre / total, primero } : null;
}

/**
 * Nota 0–100: duración 40 % e intensidad 60 %. Sin intensidad no hay nota (una nota solo por minutos engaña).
 * @param p entrenamiento planeado ya emparejado con la actividad; `p.distinto` = se hizo otra sesión
 */
export function calificar(p, a, serie) {
  if (!p) return null;
  if (p.distinto) return { puntos: null, partes: [], consejos: [], falta: 'distinto' };
  const g = deporte(a.deporte).grupo; const o = objetivosDe(p.desc); const partes = []; const consejos = [];
  let falta = null;
  // La piscina se planea con las pausas incluidas
  const hecho = g === 'nadar' ? a.total || a.duracion : a.duracion;
  if (p.min) {
    const r = hecho / (p.min * 60);
    partes.push({ nombre: 'Duration', puntos: acotar(100 - Math.max(0, Math.abs(r - 1) - 0.1) * 250), peso: 40, dato: `${min(hecho)} of ${p.min} min` });
    if (r < 0.9) consejos.push(`You stopped ${p.min - min(hecho)} min short of the plan.`);
    if (r > 1.1) consejos.push(`You did ${min(hecho) - p.min} min more than planned. Keep to the planned time.`);
  }
  if (g === 'correr' || g === 'bici') {
    const s = o.tope && !a.pulsoDudoso ? sobreTope(serie, o.tope) : null;
    if (s) {
      partes.push({ nombre: 'Intensity', puntos: acotar(100 - Math.max(0, s.parte * 100 - 5) * 2), peso: 60, dato: `${Math.round(s.parte * 100)}% of the time above ${o.tope} bpm` });
      if (s.parte > 0.05) consejos.unshift(`${min(s.sobre)} min above ${o.tope} bpm, first at minute ${min(s.primero)}. ${g === 'correr' && o.volver ? `Walk as soon as you pass it, until you are under ${o.volver}.` : 'Ease off as soon as you pass it.'}`);
    } else falta = a.pulsoDudoso ? 'pulso' : o.tope ? 'serie' : 'objetivo';
    if (a.deriva > 5) consejos.push(`In the second half you got ${Math.round(a.deriva)}% less speed per heartbeat. Start more gently.`);
  } else if (o.rpe) {
    const obj = o.rpe[0] === o.rpe[1] ? `${o.rpe[0]}` : `${o.rpe[0]}–${o.rpe[1]}`;
    if (a.esfuerzo) {
      const extra = Math.max(0, a.esfuerzo - o.rpe[1]);
      partes.push({ nombre: 'Intensity', puntos: acotar(100 - extra * 25), peso: 60, dato: `felt ${a.esfuerzo}/10, plan ${obj}/10` });
      if (extra) consejos.unshift(`It felt like ${a.esfuerzo}/10 and the plan asks for ${obj}. Ease the main set.`);
    } else falta = 'esfuerzo';
  } else falta = 'objetivo';
  const { t1, t3 } = a.an || {};
  if (g === 'nadar' && t1 && t3 / t1 > 1.05) consejos.push(`Your last third was ${Math.round((t3 / t1 - 1) * 100)}% slower than the first. Hold back at the start.`);
  if (a.molestia > 3) consejos.unshift(`Pain ${a.molestia}/10: the limit is 3. Stop the session when it goes over.`);
  const puntos = falta || !partes.length ? null : acotar(partes.reduce((t, x) => t + x.puntos * x.peso, 0) / partes.reduce((t, x) => t + x.peso, 0));
  return { puntos, partes, consejos: consejos.slice(0, 3), falta };
}

// El dolor de cuello, hombro o espalda se anota, pero no frena la carrera ni la bici
const deArriba = (z = '') => /^(cuello|hombro|espalda)/.test(z);

/** Peor molestia de la semana (lunes a domingo) de `dia`, al terminar o a la mañana siguiente. 0 es un dato; sin registros, null. */
export function molestiaSemana(acts, dia = hoyDia()) {
  const l = lunesDe(dia);
  const v = acts.filter((a) => !deArriba(a.zona) && diaDe(a) >= l && diaDe(a) < l + 7).flatMap((a) => [a.molestia, a.manana]).filter((x) => x != null);
  return v.length ? Math.max(...v) : null;
}
/** Sesión de ayer por la que toca preguntar cómo amaneció: carrera, bici o cualquiera en la que dolió. */
export function porAmanecer(acts, hoy = hoyDia()) {
  return acts.find((a) => diaDe(a) === hoy - 1 && a.manana == null && (['correr', 'bici'].includes(deporte(a.deporte).grupo) || a.molestia > 0)) || null;
}
export const consejoMolestia = (peor) => (peor > 3 ? 'Over 3/10: stop and do not add running time.' : peor === 3 ? 'At 3/10: repeat this week’s duration instead of moving up.' : '2/10 or less: fine to move up as planned.');
