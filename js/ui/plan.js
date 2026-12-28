import * as D from '../datos.js';
import { hoyDia, lunesDe } from '../calculos.js';
import { cumplimiento, semanaPlan } from '../plan.js';
import { esc, iconoDep, icono, fDia } from './base.js';
import { lineaMolestia } from './nota.js';
import { ponerPropuesta } from './entrenador.js';

const ESTADOS = { hecho: 'Done', hoy: 'Today', proximo: '', sin: 'No record' };
const DIAS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const cuandoEs = (d, hoy) => (d === hoy ? 'Today' : d === hoy + 1 ? 'Tomorrow' : d === hoy - 1 ? 'Yesterday' : `${DIAS[(d + 3) % 7]}, ${fDia(d)}`);
const volver = () => `<div class="titulo"><a class="redondo" href="#/mas" aria-label="Back">${icono('atras')}</a><h1>Plan</h1></div>`;
const desc = (p) => (p.desc ? `<p class="desc">${esc(p.desc)}</p>` : '');

/** Lo de hoy (o lo próximo si hoy no hay nada) para Inicio. */
export function panelPlan(acts) {
  const filas = cumplimiento(D.planeado(), acts); const hoy = hoyDia();
  const deHoy = filas.filter((p) => p.d === hoy); const ver = deHoy.length ? deHoy : filas.filter((p) => p.d > hoy).slice(0, 1);
  if (!ver.length) return '';
  const s = semanaPlan(filas);
  return `<section class="bloque plan-hoy"><div class="cab"><h2>${deHoy.length ? 'Today’s workout' : 'Up next'}</h2><a href="#/plan">View plan</a></div>
    ${ver.map((p) => `<article class="g-${p.deporte}"><header>${iconoDep(p.deporte)}<div><h3>${esc(p.nombre)}</h3><p>${[deHoy.length ? '' : cuandoEs(p.d, hoy), p.min ? `${p.min} min` : '', p.km ? `${p.km} km` : ''].filter(Boolean).join(' · ')}</p></div>${p.estado === 'hecho' ? `<a class="marca si" href="#/actividad/${p.actividad}">Done</a>` : ''}</header>${p.desc && p.estado !== 'hecho' ? `<details><summary>What to do</summary>${desc(p)}</details>` : ''}</article>`).join('')}
    ${s.total ? `<p class="tenue">This week: ${s.hechos} of ${s.total} planned done.</p>` : ''}${lineaMolestia(acts)}</section>`;
}

export function plan(cont) {
  const filas = cumplimiento(D.planeado(), D.actividades()); const hoy = hoyDia(); const l = lunesDe(hoy);
  if (!filas.length) { cont.innerHTML = `${volver()}<p class="vacio">Your planned Coros workouts show up here, with their descriptions. They arrive with the next sync.</p>`; return; }
  const semanas = [...new Set(filas.map((p) => lunesDe(p.d)))];
  const titulo = (s) => (s === l ? 'This week' : s === l + 7 ? 'Next week' : s === l - 7 ? 'Last week' : `Week of ${fDia(s)}`);
  const fila = (p) => `<li class="${p.estado}"><details${p.d === hoy ? ' open' : ''}><summary>${iconoDep(p.deporte)}<span class="f-n"><b>${esc(p.nombre)}</b><small>${cuandoEs(p.d, hoy)}${p.min ? ` · ${p.min} min` : ''}</small></span><span class="marca${p.estado === 'hecho' ? ' si' : ''}">${ESTADOS[p.estado]}</span></summary>${desc(p)}${p.actividad ? `<a class="btn sec" href="#/actividad/${p.actividad}">See what you did ${icono('adelante')}</a>` : ''}</details></li>`;
  cont.innerHTML = `${volver()}<div data-propuesta></div><div class="rejilla">${[...semanas.filter((s) => s >= l), ...semanas.filter((s) => s < l).reverse()].map((s) => {
    const x = semanaPlan(filas, s);
    return `<section class="bloque"><div class="cab"><h2>${titulo(s)}</h2><span class="tenue">${x.hechos} of ${x.total}</span></div><ul class="agenda">${filas.filter((p) => lunesDe(p.d) === s).map(fila).join('')}</ul></section>`;
  }).join('')}</div><p class="tenue">“No record” means no activity of that sport arrived that day.</p>`;
  ponerPropuesta(cont.querySelector('[data-propuesta]'));
}
