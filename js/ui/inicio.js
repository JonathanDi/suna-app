import { disponible } from '../anual.js';
import * as D from '../datos.js';
import { racha, diaDe, hoyDia, lunesDe, avanceObjetivo, METRICAS, sumar, logros, tiempoRitmo } from '../calculos.js';
import { deporte, GRUPOS } from '../deportes.js';
import { decodificar } from '../procesar.js';
import { esc, nodo, icono, iconoDep, dist, dur, ritmo, cuando, n, valorMetrica, fDia } from './base.js';
import { rutaSvg } from './mapa.js';
import { tiraLargos } from './graficas.js';
import { panelPlan } from './plan.js';

export function panelRacha(acts) {
  const r = racha(acts); const hoy = hoyDia(); const l = lunesDe(hoy); const con = new Set(acts.map(diaDe));
  const dias = 'LMXJVSD'.split('').map((d, i) => `<li class="${con.has(l + i) ? 'si' : ''}${l + i === hoy ? ' hoy' : ''}"><i></i><span aria-hidden="true">${d}</span><span class="oculto">${['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][i]}: ${con.has(l + i) ? 'entrenaste' : l + i > hoy ? 'por venir' : 'sin actividad'}</span></li>`).join('');
  const pie = r.estaSemana ? 'Semana asegurada.' : r.semanas ? `Entrena ${r.diasRestantes ? `antes del domingo (${r.diasRestantes + 1} días)` : 'hoy'} para no perderla.` : 'Una actividad esta semana la inicia.';
  return `<section class="racha"><div class="racha-n"><b>${r.semanas}</b><span>${r.semanas === 1 ? 'semana' : 'semanas'}<br>de racha</span></div><ul class="via" aria-label="Días entrenados esta semana">${dias}</ul><p>${pie}${r.inicio ? ` ${r.actividades} actividades desde el ${fDia(r.inicio)}.` : ''}${r.inicio != null && r.inicio === lunesDe(Math.min(...con)) ? ' Tus datos empiezan ahí: puede ser más larga.' : ''}${r.mejor > r.semanas ? ` Tu mejor racha: ${r.mejor}.` : ''}</p></section>`;
}

export function datosClave(a) {
  const x = [];
  if (a.distancia) x.push(['Distancia', dist(a.distancia, a.deporte)]);
  const r = a.distancia ? ritmo(a.distancia, tiempoRitmo(a), a.deporte) : null;
  if (r) x.push([r.nombre, `${r.v} <small>${r.u}</small>`]);
  x.push(['Tiempo', dur(a.duracion)]);
  if (x.length < 3 && a.fcMedia) x.push(['Pulso medio', `${a.fcMedia} <small>lpm</small>`]);
  if (x.length < 3 && a.kcal) x.push(['Calorías', n(a.kcal)]);
  return x;
}
export const NOMBRE_PUESTO = { 1: 'Mejor marca', 2: '2.ª mejor marca', 3: '3.ª mejor marca' };

export function tarjeta(a, acts) {
  const l = logros(a, acts); const g = deporte(a.deporte).grupo;
  const fig = a.fotos?.length ? `<div class="fig foto" data-foto="${esc(a.fotos[0])}"></div>` : a.linea ? `<div class="fig">${rutaSvg(decodificar(a.linea), 320, 140)}</div>` : a.tira ? `<div class="fig baja">${tiraLargos(a.tira, 320, 60)}</div>` : '';
  return `<a class="tarjeta g-${g}" href="#/actividad/${a.id}">
    <header>${iconoDep(a.deporte)}<div><h3>${esc(a.nombre)}</h3><p>${esc(cuando(a))}</p></div></header>
    ${a.nota ? `<p class="nota">${esc(a.nota)}</p>` : ''}
    <dl class="claves">${datosClave(a).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${l.length ? `<p class="logro">${NOMBRE_PUESTO[l[0].puesto]} en ${l[0].nombre}: ${dur(l[0].t)}${l.length > 1 ? ` y ${l.length - 1} más` : ''}</p>` : ''}${fig}</a>`;
}
export const cargarFotos = (raiz) => raiz.querySelectorAll('[data-foto]').forEach(async (e) => { const u = await D.urlFoto(e.dataset.foto).catch(() => null); if (u) e.style.backgroundImage = `url(${u})`; else e.hidden = true; });

export function tiraObjetivo(o, acts) {
  const v = avanceObjetivo(o, acts); const nombre = `${o.grupo === 'todos' ? 'Todo' : GRUPOS[o.grupo]} · ${METRICAS[o.metrica].nombre.toLowerCase()}`; const g = o.grupo;
  const falta = v.meta - v.valor; const per = { semana: 'esta semana', mes: 'este mes', anio: 'este año' }[o.periodo];
  return `<div class="objetivo g-${g}"><div><b>${nombre}</b><span>${valorMetrica(v.valor, o.metrica, g)} de ${valorMetrica(v.meta, o.metrica, g)} ${per}</span></div><div class="medidor" role="progressbar" aria-valuenow="${Math.round(v.fraccion * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, v.fraccion * 100)}%"></i><u style="left:${Math.min(100, (v.esperado / v.meta) * 100)}%" title="Donde deberías ir hoy"></u></div><small>${falta <= 0 ? 'Cumplido' : `Faltan ${valorMetrica(falta, o.metrica, g)}${v.dias ? ` en ${v.dias} días` : ', hoy es el último día'}`}</small></div>`;
}

/** Compara con el promedio de las 4 semanas previas contando solo hasta este mismo día de la semana. */
function ritmoSemanal(acts) {
  const hoy = hoyDia(); const l = lunesDe(hoy); const previas = acts.filter((a) => { const d = diaDe(a); return d >= l - 28 && d < l && d - lunesDe(d) <= hoy - l; });
  return previas.length ? `<p class="tenue">Promedio de las 4 semanas previas a esta altura: ${dur(sumar(previas, 'tiempo') / 4, true)}.</p>` : '';
}

export function inicio(cont) {
  const acts = D.actividades(); let limite = 12;
  const l = lunesDe(hoyDia()); const sem = acts.filter((a) => diaDe(a) >= l);
  if (!acts.length) {
    cont.innerHTML = `<section class="vacio"><h1>Tu registro está vacío</h1><p>Conecta tu repositorio privado y tu cuenta de Coros para traer tus entrenamientos.</p><a class="btn" href="#/ajustes">Conectar</a></section>`; return;
  }
  const obj = D.objetivos();
  cont.innerHTML = `<h1 class="oculto">Inicio</h1><div class="dos"><div class="lado">${panelPlan(acts)}${panelRacha(acts)}
    <section class="bloque"><h2>Esta semana</h2><dl class="claves">${[['Actividades', sem.length], ['Tiempo', dur(sumar(sem, 'tiempo'), true)], ['Carga', n(sumar(sem, 'carga'))]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${ritmoSemanal(acts)}</section>
    <section class="bloque"><div class="cab"><h2>Objetivos</h2><a href="#/objetivos">${obj.length ? 'Editar' : 'Crear uno'}</a></div>${obj.map((o) => tiraObjetivo(o, acts)).join('') || ''}</section></div>
    <div class="muro"></div></div>`;
  if (disponible()) cont.querySelector('.lado').insertAdjacentHTML('afterbegin', `<a class="tu-anio" href="#/anual"><b>Tu ${new Date().getFullYear()}</b><span>El resumen de tu año, listo para compartir</span>${icono('adelante')}</a>`);
  const muro = cont.querySelector('.muro');
  const pintar = () => { muro.innerHTML = acts.slice(0, limite).map((a) => tarjeta(a, acts)).join('') + (acts.length > limite ? '<button class="btn sec ancho" data-mas>Ver más</button>' : ''); cargarFotos(muro); muro.querySelector('[data-mas]')?.addEventListener('click', () => { const k = limite; limite += 12; pintar(); muro.querySelectorAll('.tarjeta')[k]?.focus({ preventScroll: true }); }); };
  pintar();
}
