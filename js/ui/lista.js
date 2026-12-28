import * as D from '../datos.js';
import { tarjeta, cargarFotos } from './inicio.js';
import { diaDe, delGrupo, sumar, mesDe, hoyDia, lunesDe, diaDesdeISO, racha, tiempoRitmo } from '../calculos.js';
import { GRUPOS, deporte } from '../deportes.js';
import { esc, icono, iconoDep, dist, dur, ritmo, fDia, fMes, n, segmento, alSegmento, valorMetrica } from './base.js';

const filtro = { g: 'todos', q: '' };
const titulo = (v) => `<div class="titulo"><h1>History</h1><div class="seg vista">${[['actividades', 'Cards'], ['lista', 'List'], ['registro', 'Calendar']].map(([h, t]) => `<a href="#/${h}"${h === v ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div></div>`;
export const tarjetas = (cont) => historial(cont, 'actividades');
export const lista = (cont) => historial(cont, 'lista');

function historial(cont, vista) {
  let limite = 12;
  cont.innerHTML = `${titulo(vista)}<div class="filtros"><input type="search" placeholder="Search by name or note" aria-label="Search" value="${esc(filtro.q)}">${segmento('g', { todos: 'All', ...GRUPOS }, filtro.g)}</div><div class="res"></div>`;
  const res = cont.querySelector('.res');
  const pintar = () => {
    const llano = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); const q = llano(filtro.q.trim());
    const xs = delGrupo(D.actividades(), filtro.g).filter((a) => !q || llano(`${a.nombre} ${a.nota || ''} ${deporte(a.deporte).nombre}`).includes(q));
    const meses = Map.groupBy ? Map.groupBy(xs, (a) => mesDe(diaDe(a))) : xs.reduce((m, a) => { const k = mesDe(diaDe(a)); if (!m.has(k)) m.set(k, []); m.get(k).push(a); return m; }, new Map());
    if (vista === 'actividades' && xs.length) {
      const todas = D.actividades();
      res.innerHTML = `<div class="muro">${xs.slice(0, limite).map((a) => tarjeta(a, todas)).join('')}${xs.length > limite ? '<button class="btn sec ancho" data-mas>Show more</button>' : ''}</div>`;
      cargarFotos(res);
      res.querySelector('[data-mas]')?.addEventListener('click', () => { const k = limite; limite += 12; pintar(); res.querySelectorAll('.tarjeta')[k]?.focus({ preventScroll: true }); });
      return;
    }
    res.innerHTML = xs.length ? [...meses].map(([m, ys]) => `<section class="mes"><h2>${fMes(diaDesdeISO(`${m}-01`))}<small>${ys.length} · ${dur(sumar(ys, 'tiempo'), true)}${filtro.g !== 'todos' && filtro.g !== 'otros' ? ` · ${valorMetrica(sumar(ys, 'distancia'), 'distancia', filtro.g)}` : ''}</small></h2><ul class="filas">${ys.map(fila).join('')}</ul></section>`).join('') : (D.actividades().length ? '<p class="vacio">Nothing matches that filter.</p>' : '<div class="vacio"><p>No workouts yet.</p><a class="btn" href="#/ajustes">Connect Coros</a></div>');
  };
  cont.querySelector('input').oninput = (e) => { filtro.q = e.target.value; pintar(); };
  alSegmento(cont, (_, v) => { filtro.g = v; cont.querySelectorAll('[data-seg] button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); pintar(); });
  pintar();
}
export function fila(a) {
  const r = a.distancia ? ritmo(a.distancia, tiempoRitmo(a), a.deporte) : null;
  return `<li><a href="#/actividad/${a.id}">${iconoDep(a.deporte)}<span class="f-n"><b>${esc(a.nombre)}</b><small>${fDia(diaDe(a))}${r ? `<span class="movil"> · ${r.v} ${r.u}</span>` : ''}</small></span><span class="f-d">${a.distancia ? dist(a.distancia, a.deporte) : ''}</span><span class="f-r">${r ? `${r.v} ${r.u}` : ''}</span><span class="f-t">${dur(a.duracion)}</span><span class="f-c">${a.fcMedia ? `${a.fcMedia} bpm` : ''}</span></a></li>`;
}

// ───────── Registro: semanas con un círculo por día (tamaño = duración) ─────────
const reg = { semanas: 14 };
export function registro(cont) {
  const pintar = () => {
    const acts = delGrupo(D.actividades(), filtro.g); const hoy = hoyDia(); const ult = lunesDe(hoy);
    const porDia = new Map(); for (const a of acts) { const d = diaDe(a); if (!porDia.has(d)) porDia.set(d, []); porDia.get(d).push(a); }
    const r = racha(D.actividades()); let mesPrev = '';
    const filas = Array.from({ length: reg.semanas }, (_, i) => ult - 7 * i).map((l) => {
      const xs = acts.filter((a) => lunesDe(diaDe(a)) === l); const mes = fMes(l + 6); const cab = mes !== mesPrev ? `<h2>${mes}</h2>` : ''; mesPrev = mes;
      return `${cab}<div class="semana${r.inicio != null && l >= r.inicio ? ' en-racha' : ''}"><div class="s-tot"><b>${dur(sumar(xs, 'tiempo'), true)}</b><small>${fDia(l)} – ${fDia(l + 6)}</small></div><ol>${Array.from({ length: 7 }, (_, d) => {
        const ys = (porDia.get(l + d) || []).slice().sort((x, y) => y.duracion - x.duracion); const t = sumar(ys, 'tiempo'); const px = t ? Math.round(24 + Math.min(1, Math.sqrt(t / 7200)) * 18) : 0;
        return `<li class="${l + d === hoy ? 'hoy' : ''}${l + d > hoy ? ' futuro' : ''}">${ys.length ? `<a class="punto g-${deporte(ys[0].deporte).grupo}" style="--p:${px}px" href="${ys.length === 1 ? `#/actividad/${ys[0].id}` : `#/dia/${l + d}`}" aria-label="${fDia(l + d)}: ${ys.map((a) => esc(a.nombre)).join(', ')}">${icono(deporte(ys[0].deporte).grupo)}</a>` : '<i></i>'}<span>${'MTWTFSS'[d]}${ys.length > 1 ? ` ×${ys.length}` : ''}</span></li>`;
      }).join('')}</ol></div>`;
    }).join('');
    cont.innerHTML = `${titulo('registro')}${segmento('g', { todos: 'All', ...GRUPOS }, filtro.g)}<p class="tenue">Bigger circle, more training time. The yellow stripe marks your streak.</p><div class="leyenda">${Object.entries(GRUPOS).map(([k, t]) => `<span class="g-${k}"><i style="background:var(--dep)"></i>${t}</span>`).join('')}</div><div class="registro">${filas}</div><button class="btn sec ancho" data-mas>Show earlier weeks</button>`;
    cont.querySelector('[data-mas]').onclick = () => { const k = reg.semanas; reg.semanas += 14; pintar(); const s = cont.querySelectorAll('.semana')[k]; s.tabIndex = -1; s.focus({ preventScroll: true }); };
  };
  if (!cont.dataset.reg) { cont.dataset.reg = 1; alSegmento(cont, (s, v) => { if (location.hash.startsWith('#/registro')) { filtro.g = v; pintar(); } }); }
  pintar();
}
export function dia(cont, d) {
  if (!/^\d{1,6}$/.test(d || '')) { cont.innerHTML = '<p class="vacio">That day doesn’t exist. <a href="#/actividades">Go to History</a></p>'; return; }
  const xs = D.actividades().filter((a) => diaDe(a) === Number(d));
  cont.innerHTML = `<div class="titulo"><a class="redondo" href="#/registro" aria-label="Back">${icono('atras')}</a><h1>${fDia(Number(d))}</h1></div><ul class="filas">${xs.map(fila).join('')}</ul>`;
  // Se llega desde Inicio o desde el registro: Atrás vuelve a donde estabas
  cont.querySelector('.redondo').onclick = (e) => { if (history.state?.interno) { e.preventDefault(); history.back(); } };
}
