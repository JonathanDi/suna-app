import * as D from '../datos.js';
import { hoyDia, lunesDe } from '../calculos.js';
import { cumplimiento, semanaPlan } from '../plan.js';
import { esc, iconoDep, icono, fDia } from './base.js';

const ESTADOS = { hecho: 'Hecho', hoy: 'Hoy', proximo: '', sin: 'Sin registro' };
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const cuandoEs = (d, hoy) => (d === hoy ? 'Hoy' : d === hoy + 1 ? 'Mañana' : d === hoy - 1 ? 'Ayer' : `${DIAS[(d + 3) % 7]} ${fDia(d)}`);
const volver = () => `<div class="titulo"><a class="redondo" href="#/mas" aria-label="Volver">${icono('atras')}</a><h1>Plan</h1></div>`;
const desc = (p) => (p.desc ? `<p class="desc">${esc(p.desc)}</p>` : '');

/** Lo de hoy (o lo próximo si hoy no hay nada) para Inicio. */
export function panelPlan(acts) {
  const filas = cumplimiento(D.planeado(), acts); const hoy = hoyDia();
  const deHoy = filas.filter((p) => p.d === hoy); const ver = deHoy.length ? deHoy : filas.filter((p) => p.d > hoy).slice(0, 1);
  if (!ver.length) return '';
  const s = semanaPlan(filas);
  return `<section class="bloque plan-hoy"><div class="cab"><h2>${deHoy.length ? 'Hoy toca' : 'Lo que sigue'}</h2><a href="#/plan">Ver plan</a></div>
    ${ver.map((p) => `<article class="g-${p.deporte}"><header>${iconoDep(p.deporte)}<div><h3>${esc(p.nombre)}</h3><p>${[deHoy.length ? '' : cuandoEs(p.d, hoy), p.min ? `${p.min} min` : '', p.km ? `${String(p.km).replace('.', ',')} km` : ''].filter(Boolean).join(' · ')}</p></div>${p.estado === 'hecho' ? `<a class="marca si" href="#/actividad/${p.actividad}">Hecho</a>` : ''}</header>${desc(p)}</article>`).join('')}
    ${s.total ? `<p class="tenue">Esta semana: ${s.hechos} de ${s.total} programados.</p>` : ''}</section>`;
}

export function plan(cont) {
  const filas = cumplimiento(D.planeado(), D.actividades()); const hoy = hoyDia(); const l = lunesDe(hoy);
  if (!filas.length) { cont.innerHTML = `${volver()}<p class="vacio">Aquí aparecen los entrenamientos que tengas programados en Coros, con su descripción. Llegan con la próxima sincronización.</p>`; return; }
  const semanas = [...new Set(filas.map((p) => lunesDe(p.d)))];
  const titulo = (s) => (s === l ? 'Esta semana' : s === l + 7 ? 'Próxima semana' : s === l - 7 ? 'Semana pasada' : `Semana del ${fDia(s)}`);
  const fila = (p) => `<li class="${p.estado}"><details${p.d === hoy ? ' open' : ''}><summary>${iconoDep(p.deporte)}<span class="f-n"><b>${esc(p.nombre)}</b><small>${cuandoEs(p.d, hoy)}${p.min ? ` · ${p.min} min` : ''}</small></span><span class="marca${p.estado === 'hecho' ? ' si' : ''}">${ESTADOS[p.estado]}</span></summary>${desc(p)}${p.actividad ? `<a class="btn sec" href="#/actividad/${p.actividad}">Ver lo que hiciste ${icono('adelante')}</a>` : ''}</details></li>`;
  cont.innerHTML = `${volver()}<div class="rejilla">${[...semanas.filter((s) => s >= l), ...semanas.filter((s) => s < l).reverse()].map((s) => {
    const x = semanaPlan(filas, s);
    return `<section class="bloque"><div class="cab"><h2>${titulo(s)}</h2><span class="tenue">${x.hechos} de ${x.total}</span></div><ul class="agenda">${filas.filter((p) => lunesDe(p.d) === s).map(fila).join('')}</ul></section>`;
  }).join('')}</div><p class="tenue">«Sin registro» significa que no llegó una actividad de ese deporte ese día.</p>`;
}
