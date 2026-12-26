// Primera pantalla: tres medidores con el estado de hoy. Tocar uno abre de qué está hecho, sus últimos 14 días y cómo se calcula.
import * as D from '../datos.js';
import { recuperacion, descanso, esfuerzo, cargaPorDia, cargaReciente, MINIMO, DIAS_ESFUERZO } from '../estado.js';
import { hoyDia } from '../calculos.js';
import { mediana } from '../analitica.js';
import { dur, n, hoja, fDia, fechaCorta } from './base.js';
import { barras } from './graficas.js';

const TONO = { Good: 'bien', Normal: 'medio', Fair: 'medio', Low: 'mal', Poor: 'mal' };
const horas = (min) => dur(min * 60, true);
const GIRO = 270;                                     // el medidor abre 270°, de abajo a la izquierda a abajo a la derecha

function calcular() {
  const dias = D.dormido(); const acts = D.actividades(); const hoy = hoyDia(); const cargas = cargaPorDia(acts);
  const noches = Array.from({ length: 30 }, (_, i) => descanso(dias, hoy - 1 - i).valor).filter((v) => v != null);
  return { dias, acts, cargas, hoy, r: recuperacion(dias, hoy), s: descanso(dias, hoy), e: esfuerzo(acts, hoy, cargas), suenoUsual: noches.length >= 7 ? Math.round(mediana(noches)) : null };
}

/** `usual` = dónde queda lo habitual: una raya sobre el arco. */
const medidor = ({ k, nombre, valor, usual, nivel, dato, tono }) => `<button type="button" class="anillo ${tono}" data-i="${k}" aria-label="${nombre}: ${valor ?? 'no score'}, ${nivel}. ${dato}. Details">
  <svg viewBox="0 0 120 108" aria-hidden="true"><g transform="rotate(135 60 60)"><circle class="riel" cx="60" cy="60" r="50" pathLength="360" stroke-dasharray="${GIRO} 360"/>${valor > 0 ? `<circle class="arco" cx="60" cy="60" r="50" pathLength="360" stroke-dasharray="${Math.max(1, valor * GIRO / 100).toFixed(1)} 360"/>` : ''}${usual != null && valor != null ? `<path class="usual" d="M103 60h14" transform="rotate(${usual * GIRO / 100} 60 60)"/>` : ''}</g><text x="60" y="74">${valor ?? '–'}</text></svg>
  <b>${nombre}</b><span class="nivel">${nivel}</span><small>${dato}</small></button>`;

function frase({ r, s, e }) {
  if (r.falta === 'noche' && s.falta) return 'Last night isn’t here yet. Sync your watch with the Coros app, then tap the button above.';
  const x = [];
  if (!r.falta) x.push(r.hrv.z < -0.75 ? 'HRV below your usual' : r.hrv.z > 0.75 ? 'HRV above your usual' : r.hrv.z < -0.25 ? 'HRV a little under your usual' : 'HRV around your usual');
  if (!s.falta) x.push(s.min < s.meta - 30 ? `${horas(s.meta - s.min)} short of your sleep target` : s.min < s.meta ? 'almost a full night' : 'a full night of sleep');
  x.push(e.nivel === 'No heart rate' ? 'today’s workout has no heart rate' : e.entreno ? `${e.nivel === 'Logged' ? 'some' : `${/^[aeiou]/i.test(e.nivel) ? 'an' : 'a'} ${e.nivel.toLowerCase()}`} training day so far` : 'no training yet');
  return `${x.join(', ')}.`.replace(/^./, (c) => c.toUpperCase());
}

export function panelEstado() {
  if (!Object.keys(D.dormido()).length) return '';
  const q = calcular(); const { r, s, e } = q; const sinNoche = 'No night yet';
  return `<section class="estado" aria-label="Today"><header><h2>Today</h2><span><i></i>your usual</span></header><div class="anillos">
    ${medidor({ k: 'r', nombre: 'Recovery', valor: r.valor, usual: 50, nivel: r.falta ? (r.falta === 'noche' ? sinNoche : 'Learning') : r.nivel, dato: r.falta === 'noche' ? 'no HRV' : r.falta ? `${r.n} of ${MINIMO} nights` : `HRV ${r.hrv.hoy} ms`, tono: TONO[r.nivel] || '' })}
    ${medidor({ k: 's', nombre: 'Sleep', valor: s.valor, usual: q.suenoUsual, nivel: s.falta ? sinNoche : s.nivel, dato: s.falta ? 'sync your watch' : horas(s.min), tono: TONO[s.nivel] || '' })}
    ${medidor({ k: 'e', nombre: 'Effort', valor: e.valor, usual: 50, nivel: e.nivel, dato: e.sinDato && !e.carga ? 'load unknown' : `load ${e.estimada ? '≈' : ''}${n(e.carga)}`, tono: 'carga' })}
  </div><p>${frase(q)}</p></section>`;
}

// ───────── Hoja de detalle ─────────
/** Escala 0–100 con sus zonas; resalta la de hoy. cortes: [[hasta, nombre, clase]]. */
const escala = (valor, nivel, cortes) => { let a = 0; return `<div class="escala" aria-hidden="true">${cortes.map(([b, t, c]) => { const w = b - a; a = b; return `<span class="${c}${t === nivel ? ' aqui' : ''}" style="flex:${w}"><i></i>${t}</span>`; }).join('')}${valor == null ? '' : `<u style="left:${valor}%"></u>`}</div>`; };
/** Desvío frente a lo tuyo: centro = habitual, franja = variación normal, derecha = mejor. */
const desvio = (z) => `<div class="desvio" aria-hidden="true"><i style="left:${50 + Math.max(-2.5, Math.min(2.5, z)) * 19}%"></i></div>`;
/** Cada componente del sueño lleva el color de su propio valor, no el de la noche. */
const lleno = (v) => `<div class="medidor ${v >= 85 ? 'bien' : v >= 60 ? 'medio' : 'mal'}" aria-hidden="true"><i style="width:${v}%"></i></div>`;
const parte = (nombre, cifra, nota, dibujo = '', peso = '') => `<li><div><b>${nombre}</b><strong>${cifra}</strong></div>${dibujo}<small>${nota}${peso ? `<span>${peso}</span>` : ''}</small></li>`;
const lado = (z, sube, baja) => (Math.abs(z) <= 0.75 ? 'within your normal variation' : z > 0 ? sube : baja);

const DETALLE = {
  r({ r }) {
    const zonas = [[32, 'Low', 'mal'], [68, 'Normal', 'medio'], [100, 'Good', 'bien']];
    const partes = r.falta ? '' : `<ul class="partes">
      ${parte('Heart rate variability', `${r.hrv.hoy} <em>ms</em>`, `${r.hrv.prom ? `7-night average ${r.hrv.prom} · ` : ''}usual ${r.hrv.usual} · ${lado(r.hrv.z, 'above your usual', 'below your usual')}`, desvio(r.hrv.z))}
      ${r.fcr ? parte('Resting heart rate', `${r.fcr.hoy} <em>bpm</em>`, `${r.fcr.prom ? `7-night average ${r.fcr.prom} · ` : ''}usual ${r.fcr.usual} · ${lado(r.fcr.z, 'higher than usual', 'lower than usual')}`, desvio(-r.fcr.z)) : parte('Resting heart rate', '–', 'No reading for today: this score uses HRV only.')}
      ${parte('Short night', r.resta ? `−${r.resta} <em>points</em>` : 'None', !r.min ? 'No sleep time for last night.' : r.resta ? `You slept ${horas(r.min)}.` : `You slept ${horas(r.min)}: nothing taken off.`)}</ul><p class="tenue">Dot at the center: your usual. To the right is better; inside the band is normal variation.</p>`;
    return { titulo: 'Recovery', tono: TONO[r.nivel], valor: r.valor, nivel: r.falta ? 'No score' : r.nivel, sub: r.falta === 'noche' ? 'No HRV for last night yet. Wear the watch to bed and sync it with the Coros app.' : r.falta ? `It takes ${MINIMO} nights with HRV to compare with; there are ${r.n}.` : '50 is a usual day for you.', escala: escala(r.valor, r.nivel, zonas), partes, ir: '#/analitica/sueno',
      como: `<p>Your HRV (70%) and resting heart rate (30%) against your previous ${r.n || 60} nights, in equal parts last night and the 7-night average, so one odd night doesn’t decide it. The two usually move together: read them as one signal, not two confirmations.</p><p>A very high HRV stops adding points, because unusually high isn’t always better: the most you can reach is 82. A short night takes off 10% for each hour under your sleep target after the first half hour, up to 30%. That deduction, the weights and the cutoffs are Suna’s choices.</p><p>It’s an estimate, not a medical reading, and it differs from Coros’ recovery, which only tracks training fatigue.</p>` };
  },
  s({ s }) {
    const zonas = [[60, 'Poor', 'mal'], [85, 'Fair', 'medio'], [100, 'Good', 'bien']]; if (s.falta) return { titulo: 'Sleep', nivel: 'No score', sub: 'Last night isn’t here yet.', escala: '', partes: '', ir: '#/analitica/sueno' };
    const d = s.min - s.meta;
    return { titulo: 'Sleep', tono: TONO[s.nivel], valor: s.valor, nivel: s.nivel, sub: `${horas(s.min)} asleep, ${Math.abs(d) < 5 ? 'right at' : `${horas(Math.abs(d))} ${d > 0 ? 'over' : 'under'}`} your ${horas(s.meta)} target.`, escala: escala(s.valor, s.nivel, zonas), ir: '#/analitica/sueno',
      partes: `<ul class="partes">${parte('Last night', horas(s.min), `Target ${horas(s.meta)}`, lleno(s.duracion), `${s.duracion} of 100 · counts 60%`)}
      ${s.semana ? parte('Last 7 nights', `${horas(s.semana.min)} <em>avg</em>`, `${s.semana.n} nights with data`, lleno(s.semana.valor), `${s.semana.valor} of 100 · counts 20%`) : parte('Last 7 nights', '–', 'Not enough nights this week to count it.')}
      ${s.regular ? parte('Regularity', horas(s.regular.corrida), 'How much your bed and wake times move from one day to the next', lleno(s.regular.valor), `${s.regular.valor} of 100 · counts 20%`) : parte('Regularity', '–', 'Not enough consecutive nights this week to count it.')}</ul>${s.coros ? `<p class="tenue">Coros’ own score for this night: ${s.coros}. It isn’t part of this one.</p>` : ''}`,
      como: `<p><b>Last night:</b> each hour under your target takes off 25 points. The target is what you usually sleep, never under 7 hours (the recommendation for adults) nor over 9. It isn’t a measure of what your body needs. Sleeping more isn’t penalized.</p><p><b>Last 7 nights:</b> each hour the average falls short takes off 50 points. A long night makes up for up to one hour.</p><p><b>Regularity:</b> how much of the day you were in the same state, asleep or awake, as 24 hours earlier. It’s an approximation of the Sleep Regularity Index from your bed and wake times.</p><p>Naps aren’t included. Sleep stages aren’t either: wrist estimates of them are unreliable. The weights and cutoffs are Suna’s choices.</p>` };
  },
  e({ e, acts, hoy }) {
    const zonas = [[41, 'Light', 'carga'], [58, 'Typical', 'carga'], [82, 'Hard', 'carga'], [100, 'Very hard', 'carga']]; const u = cargaReciente(acts, hoy);
    const sub = e.sinDato && !e.carga ? 'Today’s workout has no heart rate, so its load is unknown.' : !e.entreno ? 'No training yet today.' : !e.carga ? 'Your heart rate stayed too low to add load.' : e.tipico ? Math.abs(e.veces - 1) < 0.05 ? 'Right at your typical training day.' : `${n(e.veces, 1)}× your typical training day.` : 'It takes 5 training days with heart rate to compare.';
    return { titulo: 'Effort', tono: 'carga', valor: e.valor, nivel: e.nivel, sub, escala: escala(e.valor, e.nivel, zonas), ir: '#/analitica/volumen',
      partes: `<ul class="partes">${parte('Load today', `${e.estimada ? '≈' : ''}${n(e.carga)}`, [e.estimada && 'Estimated from average heart rate until Coros sends its value', e.carga && e.sinDato && `${e.sinDato} without heart rate not counted`].filter(Boolean).join(' · ') || (e.entreno ? 'From Coros' : 'No workouts yet'))}
      ${e.tipico ? parte('Your typical training day', n(e.tipico), `Middle value of your last ${e.n} training days`) : ''}
      ${u ? parte('Last 7 days', n(u.ult), `Your average of the 4 weeks before: ${n(u.prev)} · ${u.cambio >= 0 ? '+' : '−'}${n(Math.abs(u.cambio) * 100)}%`) : ''}</ul>`,
      como: `<p>Training load adds up how long and how hard your heart worked. Effort turns today’s total into a 0–100 scale: 50 is your typical training day (the middle of your last ${DIAS_ESFUERZO} of 10 minutes or more), twice that is 75, three times is 88. It gets harder to climb, and it never fills up.</p><p>It compares you with your recent training: after easy months, the same workout scores higher. It only counts workouts, not the rest of your day, and it isn’t a measure of injury risk.</p>` };
  },
};

/** Los últimos 14 días del mismo indicador, calculados con lo que se sabía cada día. */
function historia(k, q) {
  const de = { r: (d) => recuperacion(q.dias, d), s: (d) => descanso(q.dias, d), e: (d) => esfuerzo(q.acts, d, q.cargas) }[k]; const nombre = { r: 'Recovery', s: 'Sleep', e: 'Effort' }[k];
  const filas = Array.from({ length: 14 }, (_, i) => { const dia = q.hoy - 13 + i; const x = de(dia); return { etiqueta: String(fechaCorta(dia)), titulo: `${fDia(dia)}${x.valor ? ` · ${x.nivel}` : ''}`, total: x.valor || 0, partes: [{ clase: TONO[x.nivel] || 'c-tono', nombre, v: x.valor || 0 }], vacio: k === 'e' && !x.entreno ? 'Rest day' : k === 'e' && !x.sinDato ? 'No load' : 'No score' }; });
  const con = filas.filter((f) => f.total).length; if (con < 2) return null;
  return barras(filas, { alto: 128, margen: 30, fy: (v) => n(v), minimo: 100, pasoY: () => 50, elegida: 13, etiqueta: `${nombre}, last 14 days: ${filas.map((f) => f.total || 'none').join(', ')}` });
}

export function alTocarEstado(cont) {
  cont.querySelector('.estado')?.addEventListener('click', (ev) => {
    const k = ev.target.closest('[data-i]')?.dataset.i; if (!k) return;
    const q = calcular(); const x = DETALLE[k](q);
    const h = hoja(x.titulo, `<div class="ind ${x.tono || ''}"><div class="ind-n"><b>${x.valor ?? '–'}</b><p><strong>${x.nivel}</strong>${x.sub}</p></div>${x.escala}${x.partes}<div data-h><h3>Last 14 days</h3></div>${x.como ? `<details><summary>How it’s calculated</summary><div class="como">${x.como}</div></details>` : ''}<p><a class="btn sec ancho" href="${x.ir}">${k === 'e' ? 'See training volume' : 'See sleep history'}</a></p></div>`);
    const g = historia(k, q); const z = h.el.querySelector('[data-h]'); if (g) z.append(g); else z.remove();
    h.el.querySelector('a').onclick = () => h.cerrar();
  });
}
