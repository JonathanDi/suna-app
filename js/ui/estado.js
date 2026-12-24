// Primera pantalla: tres anillos con el estado de hoy. Tocar uno dice de dónde sale.
import * as D from '../datos.js';
import { recuperacion, descanso, esfuerzo, MINIMO } from '../estado.js';
import { dur, n, hoja } from './base.js';

const TONO = { Good: 'bien', Normal: 'medio', Fair: 'medio', Low: 'mal', Poor: 'mal' };
const anillo = (k, nombre, texto, llena, nivel, tono) => `<button type="button" class="anillo ${tono}" data-i="${k}" aria-label="${nombre}: ${texto}, ${nivel}. Details">
  <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="riel" cx="50" cy="50" r="43"/>${llena > 0 ? `<circle class="arco" cx="50" cy="50" r="43" pathLength="100" stroke-dasharray="${Math.max(1, Math.round(llena * 100))} 100" transform="rotate(-90 50 50)"/>` : ''}<text x="50" y="61">${texto}</text></svg><b>${nombre}</b><small>${nivel}</small></button>`;

function calcular() { const dias = D.dormido(); return { r: recuperacion(dias), s: descanso(dias), e: esfuerzo(D.actividades()) }; }

function frase({ r, s, e }) {
  if (r.falta === 'noche' && s.falta) return 'Last night isn’t here yet. Sync your watch with the Coros app, then tap the button above.';
  const x = [];
  if (!r.falta) x.push(r.hrv >= r.hrvUsual * 0.93 ? 'HRV around your usual or higher' : 'HRV under your usual');
  if (!s.falta) x.push(s.min < 360 ? 'short night' : s.min >= 450 ? 'long night' : 'average night');
  x.push(e.valor ? `${e.nivel.toLowerCase()} training load so far` : 'no training yet');
  return `${x.join(', ')}.`.replace(/^./, (c) => c.toUpperCase());
}

export function panelEstado() {
  if (!Object.keys(D.dormido()).length) return '';
  const q = calcular(); const { r, s, e } = q;
  return `<section class="bloque estado" aria-label="Today"><div class="anillos">
    ${anillo('r', 'Recovery', r.falta ? '–' : `${r.valor}%`, r.falta ? 0 : r.valor / 100, r.falta ? (r.falta === 'noche' ? 'No night yet' : 'Learning') : r.nivel, r.falta ? '' : TONO[r.nivel])}
    ${anillo('s', 'Sleep', s.falta ? '–' : s.valor ?? '–', s.falta ? 0 : (s.valor || 0) / 100, s.falta ? 'No night yet' : `${s.nivel} · ${dur(s.min * 60, true)}`, s.falta ? '' : TONO[s.nivel])}
    ${anillo('e', 'Effort', n(e.valor), e.llena, e.nivel, 'carga')}
  </div><p class="tenue">${frase(q)}</p></section>`;
}

const DETALLE = {
  r: ({ r }) => ['Recovery', r.falta ? `<p>${r.falta === 'noche' ? 'No HRV for last night yet. Wear the watch to bed and sync it with the Coros app.' : `It takes ${MINIMO} nights with HRV to compare with; there are ${r.n}.`}</p>`
    : `<p><b>${r.valor}% · ${r.nivel}</b></p><p>HRV last night: ${r.hrv} ms (your usual: ${r.hrvUsual} ms).</p><p>${r.fcr ? `Resting heart rate: ${r.fcr} bpm (your usual: ${r.fcrUsual} bpm).` : 'No resting heart rate for today, so this score uses HRV only.'}</p><p class="tenue">Suna’s estimate from your previous ${r.n} nights: ${r.fcr ? 'HRV 70% and resting heart rate 30%' : 'HRV only'}. 60% is a normal day for you; 67% or more is Good, under 34% Low. It is not a medical reading, and it differs from Coros’ recovery, which tracks training fatigue only.</p>`, '#/analitica/sueno'],
  s: ({ s }) => ['Sleep', s.falta ? '<p>Last night isn’t here yet.</p>' : `<p><b>${s.valor ?? ''} ${s.nivel}</b></p><p>${dur(s.min * 60, true)} asleep, naps not included.</p><p class="tenue">The number is Coros’ sleep score for the night. The labels are Suna’s: 80 or more is Good, under 60 Poor.</p>`, '#/analitica/sueno'],
  e: ({ e }) => ['Effort', `<p><b>${n(e.valor)} · ${e.nivel}</b></p><p>${e.habitual ? `A usual training day for you is about ${n(e.habitual)}.` : 'Not enough training days yet to compare.'}</p><p class="tenue">Training load of today’s workouts, compared with your training days of the last 60. The ring fills up at one of your hard days. It doesn’t count the rest of your day.</p>`, '#/analitica/volumen'],
};

export function alTocarEstado(cont) {
  cont.querySelector('.estado')?.addEventListener('click', (ev) => {
    const k = ev.target.closest('[data-i]')?.dataset.i; if (!k) return;
    const [titulo, cuerpo, ir] = DETALLE[k](calcular());
    const h = hoja(titulo, `${cuerpo}<p><a class="btn sec ancho" href="${ir}">See history</a></p>`);
    h.el.querySelector('a').onclick = () => h.cerrar();
  });
}
