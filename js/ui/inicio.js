import { disponible } from '../anual.js';
import * as D from '../datos.js';
import { avanceObjetivo, METRICAS, logros, tiempoRitmo } from '../calculos.js';
import { deporte, GRUPOS } from '../deportes.js';
import { decodificar } from '../procesar.js';
import { esc, icono, iconoDep, dist, dur, ritmo, cuando, n, valorMetrica, distancia } from './base.js';
import { rutaSvg } from './mapa.js';
import { tiraLargos } from './graficas.js';
import { panelPlan } from './plan.js';
import { panelEstado, alTocarEstado } from './estado.js';
import { panelRacha } from './calendario.js';
import { panelSemana, panelDistancia } from './semana.js';

export function datosClave(a) {
  const x = [];
  if (a.distancia) x.push(['Distance', dist(a.distancia, a.deporte)]);
  const r = a.distancia ? ritmo(a.distancia, tiempoRitmo(a), a.deporte) : null;
  if (r) x.push([r.nombre, `${r.v} <small>${r.u}</small>`]);
  x.push(['Time', dur(a.duracion)]);
  if (x.length < 3 && a.fcMedia) x.push(['Avg HR', `${a.fcMedia} <small>bpm</small>`]);
  if (x.length < 3 && a.kcal) x.push(['Calories', n(a.kcal)]);
  return x;
}
export const NOMBRE_PUESTO = { 1: 'Personal best', 2: '2nd best', 3: '3rd best' };

export function tarjeta(a, acts) {
  const l = logros(a, acts); const g = deporte(a.deporte).grupo;
  const fig = a.fotos?.length ? `<div class="fig foto" data-foto="${esc(a.fotos[0])}"></div>` : a.linea ? `<div class="fig">${rutaSvg(decodificar(a.linea), 320, 140)}</div>` : a.tira ? `<div class="fig baja">${tiraLargos(a.tira, 320, 60)}</div>` : '';
  return `<a class="tarjeta g-${g}" href="#/actividad/${a.id}">
    <header>${iconoDep(a.deporte)}<div><h3>${esc(a.nombre)}</h3><p>${esc(cuando(a))}</p></div></header>
    ${a.nota ? `<p class="nota">${esc(a.nota)}</p>` : ''}
    <dl class="claves">${datosClave(a).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${l.length ? `<p class="logro">${NOMBRE_PUESTO[l[0].puesto]} for ${distancia(l[0].nombre)}: ${dur(l[0].t)}${l.length > 1 ? ` and ${l.length - 1} more` : ''}</p>` : ''}${fig}</a>`;
}
export const cargarFotos = (raiz) => raiz.querySelectorAll('[data-foto]').forEach(async (e) => { const u = await D.urlFoto(e.dataset.foto).catch(() => null); if (u) e.style.backgroundImage = `url(${u})`; else e.hidden = true; });

export function tiraObjetivo(o, acts) {
  const v = avanceObjetivo(o, acts); const nombre = `${o.grupo === 'todos' ? 'All' : GRUPOS[o.grupo]} · ${METRICAS[o.metrica].nombre.toLowerCase()}`; const g = o.grupo;
  const falta = v.meta - v.valor; const per = { semana: 'this week', mes: 'this month', anio: 'this year' }[o.periodo];
  return `<div class="objetivo g-${g}"><div><b>${nombre}</b><span>${valorMetrica(v.valor, o.metrica, g)} of ${valorMetrica(v.meta, o.metrica, g)} ${per}</span></div><div class="medidor" role="progressbar" aria-valuenow="${Math.round(v.fraccion * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, v.fraccion * 100)}%"></i><u style="left:${Math.min(100, (v.esperado / v.meta) * 100)}%" title="Where you should be today"></u></div><small>${falta <= 0 ? 'Completed' : `${valorMetrica(falta, o.metrica, g)} to go${v.dias ? ` in ${v.dias} days` : ', today is the last day'}`}</small></div>`;
}

export function inicio(cont) {
  const acts = D.actividades(); let limite = 12;
  if (!acts.length) {
    cont.innerHTML = `<section class="vacio"><h1>Your log is empty</h1><p>Connect your private repository and your Coros account to bring in your workouts.</p><a class="btn" href="#/ajustes">Connect</a></section>`; return;
  }
  const obj = D.objetivos();
  cont.innerHTML = `<h1 class="oculto">Home</h1><div class="dos"><div class="lado">${panelEstado()}${panelPlan(acts)}<section class="racha" aria-label="Streak and training days"></section>
    <section class="bloque">${panelSemana(acts)}</section>
    <section class="bloque" data-km></section>
    <section class="bloque"><div class="cab"><h2>Goals</h2><a href="#/objetivos">${obj.length ? 'Edit' : 'Create one'}</a></div>${obj.map((o) => tiraObjetivo(o, acts)).join('') || ''}</section></div>
    <div class="muro"></div></div>`;
  if (disponible()) cont.querySelector('.lado').insertAdjacentHTML('afterbegin', `<a class="tu-anio" href="#/anual"><b>Your ${new Date().getFullYear()}</b><span>Your year in review, ready to share</span>${icono('adelante')}</a>`);
  // Los indicadores van por encima de todo, también del aviso del resumen anual
  const est = cont.querySelector('.estado'); if (est) cont.querySelector('.lado').prepend(est);
  alTocarEstado(cont);
  panelRacha(cont.querySelector('.racha'), acts);
  panelDistancia(cont.querySelector('[data-km]'), acts);
  const muro = cont.querySelector('.muro');
  const pintar = () => { muro.innerHTML = acts.slice(0, limite).map((a) => tarjeta(a, acts)).join('') + (acts.length > limite ? '<button class="btn sec ancho" data-mas>Show more</button>' : ''); cargarFotos(muro); muro.querySelector('[data-mas]')?.addEventListener('click', () => { const k = limite; limite += 12; pintar(); muro.querySelectorAll('.tarjeta')[k]?.focus({ preventScroll: true }); }); };
  pintar();
}
