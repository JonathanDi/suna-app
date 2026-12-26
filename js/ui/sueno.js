// Pantallas del sueño: cómo llegaste a un entreno y qué relación tiene con tu rendimiento.
import * as D from '../datos.js';
import { habitual, noches, efecto, nocheDe, vfcBaja, periodos } from '../sueno.js';
import { descanso } from '../estado.js';
import { mediana } from '../analitica.js';
import { diaDe, hoyDia } from '../calculos.js';
import { nodo, n, fDia, fMes, dur, segmento } from './base.js';
import { barrasH } from './graficas.js';

const horas = (min) => dur(min * 60, true);
const vfc = (x) => (x.hrv ? `HRV ${x.hrv} ms${x.lo ? ` (${x.hrv < x.lo ? 'below' : x.hrv > x.hi ? 'above' : 'within'} your ${x.lo}–${x.hi} range)` : ''}` : '');

/** Tarjeta de la actividad: la noche anterior, comparada con lo habitual. Vacío si no hay dato. */
export function comoLlegaste(a) {
  const dias = D.dormido(); const x = nocheDe(dias, a); if (!x) return '';
  const h = habitual(dias, diaDe(a)); const d = h == null ? null : x.min - h;
  const frente = d == null ? '' : Math.abs(d) < 20 ? ', about your usual' : `, ${horas(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than usual`;
  return `<section class="bloque"><h2>The night before</h2><p class="resp"><b>${horas(x.min)}</b> of sleep${frente}.</p><p class="tenue">${[`Sleep score ${descanso(dias, diaDe(a)).valor}`, vfc(x), x.ini && `${x.ini} to ${x.fin}`].filter(Boolean).join(' · ')}</p></section>`;
}

const tono = (min) => (min ? (min < 360 ? 'z4' : min < 450 ? 'z3' : 'z2') : '');
let vista = 'dias';   // se recuerda al volver a la pestaña

/** Historial: noche a noche, o el promedio por noche de cada semana o mes. */
function historial(z, dias, bloque) {
  const b = bloque(z, { q: 'How have you been sleeping?', r: '', extra: `<div data-hist></div>` });
  b.querySelector('[data-g]').innerHTML = segmento('vista', { dias: 'Days', semanas: 'Weeks', meses: 'Months' }, vista);
  const resp = b.querySelector('.resp'); const zona = b.querySelector('[data-hist]');
  const pintar = () => {
    b.querySelectorAll('[data-seg] button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === vista));
    let filas; let todas; let pie; let cuando;
    if (vista === 'dias') {
      const u = noches(dias); todas = u.filter((x) => x.min); cuando = 'over the last 14 days';
      filas = u.slice().reverse().map((x) => [fDia(x.dia), x.min || 0, x.min ? `${horas(x.min)} · ${descanso(dias, x.dia).valor}` : 'no data', tono(x.min)]);
      const prev = noches(dias, 60).filter((x) => x.min); const bajas = todas.filter((x) => vfcBaja(x)).length;
      pie = `Main sleep only, without naps. Next to the hours: the same Sleep score you see on Home.${prev.length >= 30 ? ` Your usual night: ${horas(Math.round(mediana(prev.map((x) => x.min))))}.` : ''}${bajas ? ` HRV was below your range on ${bajas} of these nights.` : ''}`;
    } else {
      const g = periodos(dias, vista); cuando = vista === 'semanas' ? `over the last ${g.length} weeks` : 'since your first recorded night';
      const desde = g[0]?.desde ?? 0; todas = noches(dias, hoyDia() - desde + 1).filter((x) => x.min);
      filas = g.slice().reverse().map((x) => [vista === 'semanas' ? fDia(x.desde) : fMes(x.desde), x.min || 0, x.n ? `${horas(Math.round(x.min))}${x.n < x.total ? ` · ${x.n}/${x.total}` : ''}` : 'no data', tono(x.min)]);
      const corto = g.find((x) => x.n && x.n < x.total);
      pie = `Average per night, naps not included. ${vista === 'semanas' ? 'Weeks start on Monday.' : ''}${corto ? ` “${corto.n}/${corto.total}” means ${corto.n} of ${corto.total} nights have data (the current one is still running), so that average says less.` : ''}`;
    }
    if (!todas.length) { resp.innerHTML = '<span class="tenue">No nights in this period.</span>'; zona.innerHTML = ''; return; }
    const media = (k) => { const v = todas.map((x) => x[k]).filter(Boolean); return v.length ? v.reduce((a, c) => a + c, 0) / v.length : null; };
    resp.innerHTML = `<b>${horas(Math.round(media('min')))}</b> a night ${cuando}${media('hrv') ? `, average HRV ${n(Math.round(media('hrv')))} ms` : ''}.`;
    zona.innerHTML = `${barrasH(filas)}<p class="tenue pie">${pie}</p>`;
  };
  b.addEventListener('click', (e) => { const x = e.target.closest('[data-seg="vista"] button'); if (x) { vista = x.dataset.v; pintar(); } });
  pintar();
}

/** Pestaña Sleep de Analítica. */
export function vistaSueno(z, acts, bloque) {
  const dias = D.dormido();
  if (!Object.keys(dias).length) { bloque(z, { q: 'Sleep', r: '<span class="tenue">No sleep data yet. It arrives with the next Coros sync, if you wear the watch to bed.</span>' }); return; }
  historial(z, dias, bloque);
  for (const [g, q, unidad] of [['correr', 'Does sleep change your running?', 'meters per heartbeat'], ['nadar', 'Does sleep change your swimming?', 'swimming pace']]) {
    const e = efecto(dias, acts, g);
    if (e.n < 8) { bloque(z, { q, r: `<span class="tenue">Only ${e.n} sessions with sleep data and enough history to compare. It takes 8.</span>` }); continue; }
    const r = e.recta?.clara ? `In your data, each extra hour of sleep goes with <b>${n(Math.abs(e.recta.m), 1)}% ${e.recta.m > 0 ? 'better' : 'worse'}</b> ${unidad}.` : `<b>No clear link yet</b> across ${e.n} sessions.`;
    // En texto y no en barras: son diferencias pequeñas, con signo, y una barra las hace ver grandes
    bloque(z, { q, r, graf: `<dl class="datos">${e.tramos.map(([k, t]) => `<div><dt>${k}</dt><dd>${t.n ? `${t.y >= 0 ? '+' : '−'}${n(Math.abs(t.y), 1)}% <small class="tenue">${t.n} ${t.n === 1 ? 'session' : 'sessions'}</small>` : '–'}</dd></div>`).join('')}</dl>`, pie: `Typical session in each group by hours slept: ${unidad} against your own similar sessions of the previous weeks (+ is better). A link is not a cause, and small groups move a lot.` });
  }
}

/** Frase para la pestaña de hallazgos. */
export function hallazgoSueno(acts) {
  const dias = D.dormido(); const con = noches(dias).filter((x) => x.min); if (con.length < 5) return '';
  const claro = [['correr', 'running'], ['nadar', 'swimming']].map(([g, t]) => [t, efecto(dias, acts, g)]).filter(([, e]) => e.recta?.clara);
  const frases = claro.map(([t, e]) => `Your ${t} ${e.recta.m > 0 ? 'improves' : 'drops'} with more sleep.`).join(' ');
  return `<b>${horas(Math.round(con.reduce((s, x) => s + x.min, 0) / con.length))}</b> a night lately. ${frases || 'No clear link with performance yet.'}`;
}
