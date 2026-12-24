// Pantallas del sueño: cómo llegaste a un entreno y qué relación tiene con tu rendimiento.
import * as D from '../datos.js';
import { habitual, noches, efecto, nocheDe, vfcBaja } from '../sueno.js';
import { mediana } from '../analitica.js';
import { diaDe } from '../calculos.js';
import { nodo, n, fDia, dur } from './base.js';
import { barrasH } from './graficas.js';

const horas = (min) => dur(min * 60, true);
const vfc = (x) => (x.hrv ? `HRV ${x.hrv} ms${x.lo ? ` (${x.hrv < x.lo ? 'below' : x.hrv > x.hi ? 'above' : 'within'} your ${x.lo}–${x.hi} range)` : ''}` : '');

/** Tarjeta de la actividad: la noche anterior, comparada con lo habitual. Vacío si no hay dato. */
export function comoLlegaste(a) {
  const dias = D.dormido(); const x = nocheDe(dias, a); if (!x) return '';
  const h = habitual(dias, diaDe(a)); const d = h == null ? null : x.min - h;
  const frente = d == null ? '' : Math.abs(d) < 20 ? ', about your usual' : `, ${horas(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than usual`;
  return `<section class="bloque"><h2>The night before</h2><p class="resp"><b>${horas(x.min)}</b> of sleep${frente}.</p><p class="tenue">${[x.p && `Sleep score ${x.p}`, vfc(x), x.ini && `${x.ini} to ${x.fin}`].filter(Boolean).join(' · ')}</p></section>`;
}

/** Pestaña Sleep de Analítica. */
export function vistaSueno(z, acts, bloque) {
  const dias = D.dormido();
  if (!Object.keys(dias).length) { bloque(z, { q: 'Sleep', r: '<span class="tenue">No sleep data yet. It arrives with the next Coros sync, if you wear the watch to bed.</span>' }); return; }
  const u = noches(dias); const con = u.filter((x) => x.min); const prev = noches(dias, 60).filter((x) => x.min);
  if (con.length) {
    const tope = Math.max(...con.map((x) => x.min));
    const media = con.reduce((t, x) => t + x.min, 0) / con.length; const bajas = con.filter((x) => vfcBaja(x)).length;
    bloque(z, { q: 'How have you been sleeping?', r: `<b>${horas(Math.round(media))}</b> a night over the last 14 days${prev.length >= 30 ? `; your usual is ${horas(Math.round(mediana(prev.map((x) => x.min))))}` : ''}.${bajas ? ` HRV was below your range on ${bajas} ${bajas === 1 ? 'night' : 'nights'}.` : ''}`,
      graf: barrasH(u.slice().reverse().map((x) => [fDia(x.dia), x.min || 0, x.min ? `${horas(x.min)}${x.p ? ` · ${x.p}` : ''}` : 'no data', x.min ? (x.min < 360 ? 'z4' : x.min < 450 ? 'z3' : 'z2') : ''])), pie: `Main sleep only, without naps. Next to the hours: Coros sleep score. Longest night shown: ${horas(tope)}.` });
  }
  for (const [g, q, unidad] of [['correr', 'Does sleep change your running?', 'meters per heartbeat'], ['nadar', 'Does sleep change your swimming?', 'swimming pace']]) {
    const e = efecto(dias, acts, g);
    if (e.n < 8) { bloque(z, { q, r: `<span class="tenue">Only ${e.n} sessions with sleep data and enough history to compare. It takes 8.</span>` }); continue; }
    const r = e.recta?.clara ? `In your data, each extra hour of sleep goes with <b>${n(Math.abs(e.recta.m), 1)}% ${e.recta.m > 0 ? 'better' : 'worse'}</b> ${unidad}.` : `<b>No clear link yet</b> across ${e.n} sessions.`;
    const max = Math.max(...e.tramos.map(([, t]) => Math.abs(t.y || 0)), 1);
    bloque(z, { q, r, graf: barrasH(e.tramos.map(([k, t]) => [k, t.y == null ? 0 : Math.abs(t.y) / max, t.n ? `${t.y >= 0 ? '+' : '−'}${n(Math.abs(t.y), 1)}% · ${t.n}` : 'no sessions', t.y >= 0 ? 'z2' : 'z4'])), pie: `Typical session in each group, ${unidad} against your own similar sessions of the previous weeks, then the number of sessions. A link is not a cause, and small groups move a lot.` });
  }
}

/** Frase para la pestaña de hallazgos. */
export function hallazgoSueno(acts) {
  const dias = D.dormido(); const con = noches(dias).filter((x) => x.min); if (con.length < 5) return '';
  const claro = [['correr', 'running'], ['nadar', 'swimming']].map(([g, t]) => [t, efecto(dias, acts, g)]).filter(([, e]) => e.recta?.clara);
  return `<b>${horas(Math.round(con.reduce((s, x) => s + x.min, 0) / con.length))}</b> a night lately. ${claro.length ? `Your ${claro.map(([t]) => t).join(' and ')} ${claro[0][1].recta.m > 0 ? 'improves' : 'drops'} with more sleep.` : 'No clear link with performance yet.'}`;
}
