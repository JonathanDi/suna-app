import { disponible } from '../anual.js';
import * as D from '../datos.js';
import { racha, diaDe, hoyDia, lunesDe, avanceObjetivo, METRICAS, sumar, logros, tiempoRitmo } from '../calculos.js';
import { deporte, GRUPOS } from '../deportes.js';
import { decodificar } from '../procesar.js';
import { esc, nodo, icono, iconoDep, dist, dur, ritmo, cuando, n, valorMetrica, fDia, distancia } from './base.js';
import { rutaSvg } from './mapa.js';
import { tiraLargos } from './graficas.js';
import { panelPlan } from './plan.js';
import { panelEstado, alTocarEstado } from './estado.js';

export function panelRacha(acts) {
  const r = racha(acts); const hoy = hoyDia(); const l = lunesDe(hoy); const con = new Set(acts.map(diaDe));
  const dias = 'MTWTFSS'.split('').map((d, i) => `<li class="${con.has(l + i) ? 'si' : ''}${l + i === hoy ? ' hoy' : ''}"><i></i><span aria-hidden="true">${d}</span><span class="oculto">${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}: ${con.has(l + i) ? 'trained' : l + i > hoy ? 'upcoming' : 'no activity'}</span></li>`).join('');
  const pie = r.estaSemana ? 'This week is secured.' : r.semanas ? `Train ${r.diasRestantes ? `by Sunday (${r.diasRestantes + 1} ${r.diasRestantes ? 'days' : 'day'})` : 'today'} to keep it.` : 'One activity this week starts it.';
  return `<section class="racha"><div class="racha-n"><b>${r.semanas}</b><span>week<br>streak</span></div><ul class="via" aria-label="Days trained this week">${dias}</ul><p>${pie}${r.inicio ? ` ${r.actividades} activities since ${fDia(r.inicio)}.` : ''}${r.inicio != null && r.inicio === lunesDe(Math.min(...con)) ? ' Your data starts there: it may be longer.' : ''}${r.mejor > r.semanas ? ` Your best streak: ${r.mejor}.` : ''}</p></section>`;
}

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

/** Compara con el promedio de las 4 semanas previas contando solo hasta este mismo día de la semana. */
function ritmoSemanal(acts) {
  const hoy = hoyDia(); const l = lunesDe(hoy); const previas = acts.filter((a) => { const d = diaDe(a); return d >= l - 28 && d < l && d - lunesDe(d) <= hoy - l; });
  return previas.length ? `<p class="tenue">Average of the previous 4 weeks at this point: ${dur(sumar(previas, 'tiempo') / 4, true)}.</p>` : '';
}

export function inicio(cont) {
  const acts = D.actividades(); let limite = 12;
  const l = lunesDe(hoyDia()); const sem = acts.filter((a) => diaDe(a) >= l);
  if (!acts.length) {
    cont.innerHTML = `<section class="vacio"><h1>Your log is empty</h1><p>Connect your private repository and your Coros account to bring in your workouts.</p><a class="btn" href="#/ajustes">Connect</a></section>`; return;
  }
  const obj = D.objetivos();
  cont.innerHTML = `<h1 class="oculto">Home</h1><div class="dos"><div class="lado">${panelEstado()}${panelPlan(acts)}${panelRacha(acts)}
    <section class="bloque"><h2>This week</h2><dl class="claves">${[['Activities', sem.length], ['Time', dur(sumar(sem, 'tiempo'), true)], ['Load', n(sumar(sem, 'carga'))]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${ritmoSemanal(acts)}</section>
    <section class="bloque"><div class="cab"><h2>Goals</h2><a href="#/objetivos">${obj.length ? 'Edit' : 'Create one'}</a></div>${obj.map((o) => tiraObjetivo(o, acts)).join('') || ''}</section></div>
    <div class="muro"></div></div>`;
  if (disponible()) cont.querySelector('.lado').insertAdjacentHTML('afterbegin', `<a class="tu-anio" href="#/anual"><b>Your ${new Date().getFullYear()}</b><span>Your year in review, ready to share</span>${icono('adelante')}</a>`);
  // Los indicadores van por encima de todo, también del aviso del resumen anual
  const est = cont.querySelector('.estado'); if (est) cont.querySelector('.lado').prepend(est);
  alTocarEstado(cont);
  const muro = cont.querySelector('.muro');
  const pintar = () => { muro.innerHTML = acts.slice(0, limite).map((a) => tarjeta(a, acts)).join('') + (acts.length > limite ? '<button class="btn sec ancho" data-mas>Show more</button>' : ''); cargarFotos(muro); muro.querySelector('[data-mas]')?.addEventListener('click', () => { const k = limite; limite += 12; pintar(); muro.querySelectorAll('.tarjeta')[k]?.focus({ preventScroll: true }); }); };
  pintar();
}
