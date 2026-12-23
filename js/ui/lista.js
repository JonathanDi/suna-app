import * as D from '../datos.js';
import { diaDe, delGrupo, sumar, mesDe, hoyDia, lunesDe, diaDesdeISO, racha, tiempoRitmo } from '../calculos.js';
import { GRUPOS, deporte } from '../deportes.js';
import { esc, icono, iconoDep, dist, dur, ritmo, fDia, fMes, n, segmento, alSegmento, valorMetrica } from './base.js';

const filtro = { g: 'todos', q: '' };
export function lista(cont) {
  cont.innerHTML = `<div class="titulo"><h1>Actividades</h1></div><div class="filtros"><input type="search" placeholder="Buscar por nombre o nota" aria-label="Buscar" value="${esc(filtro.q)}">${segmento('g', { todos: 'Todas', ...GRUPOS }, filtro.g)}</div><div class="res"></div>`;
  const res = cont.querySelector('.res');
  const pintar = () => {
    const q = filtro.q.trim().toLowerCase();
    const xs = delGrupo(D.actividades(), filtro.g).filter((a) => !q || `${a.nombre} ${a.nota || ''} ${deporte(a.deporte).nombre}`.toLowerCase().includes(q));
    const meses = Map.groupBy ? Map.groupBy(xs, (a) => mesDe(diaDe(a))) : xs.reduce((m, a) => { const k = mesDe(diaDe(a)); if (!m.has(k)) m.set(k, []); m.get(k).push(a); return m; }, new Map());
    res.innerHTML = xs.length ? [...meses].map(([m, ys]) => `<section class="mes"><h2>${fMes(diaDesdeISO(`${m}-01`))}<small>${ys.length} · ${dur(sumar(ys, 'tiempo'), true)}${filtro.g !== 'todos' && filtro.g !== 'otros' ? ` · ${valorMetrica(sumar(ys, 'distancia'), 'distancia', filtro.g)}` : ''}</small></h2><ul class="filas">${ys.map(fila).join('')}</ul></section>`).join('') : '<p class="vacio">Nada coincide con ese filtro.</p>';
  };
  cont.querySelector('input').oninput = (e) => { filtro.q = e.target.value; pintar(); };
  alSegmento(cont, (_, v) => { filtro.g = v; cont.querySelectorAll('[data-seg] button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); pintar(); });
  pintar();
}
export function fila(a) {
  const r = a.distancia ? ritmo(a.distancia, tiempoRitmo(a), a.deporte) : null;
  return `<li><a href="#/actividad/${a.id}">${iconoDep(a.deporte)}<span class="f-n"><b>${esc(a.nombre)}</b><small>${fDia(diaDe(a))}</small></span><span class="f-d">${a.distancia ? dist(a.distancia, a.deporte) : ''}</span><span class="f-r">${r ? `${r.v} ${r.u}` : ''}</span><span class="f-t">${dur(a.duracion)}</span><span class="f-c">${a.fcMedia ? `${a.fcMedia} lpm` : ''}</span></a></li>`;
}

// ───────── Registro: semanas con un círculo por día (tamaño = duración) ─────────
const reg = { g: 'todos', semanas: 14 };
export function registro(cont) {
  const pintar = () => {
    const acts = delGrupo(D.actividades(), reg.g); const hoy = hoyDia(); const ult = lunesDe(hoy);
    const porDia = new Map(); for (const a of acts) { const d = diaDe(a); if (!porDia.has(d)) porDia.set(d, []); porDia.get(d).push(a); }
    const r = racha(D.actividades()); let mesPrev = '';
    const filas = Array.from({ length: reg.semanas }, (_, i) => ult - 7 * i).map((l) => {
      const xs = acts.filter((a) => lunesDe(diaDe(a)) === l); const mes = fMes(l + 6); const cab = mes !== mesPrev ? `<h2>${mes}</h2>` : ''; mesPrev = mes;
      return `${cab}<div class="semana${r.inicio != null && l >= r.inicio ? ' en-racha' : ''}"><div class="s-tot"><b>${dur(sumar(xs, 'tiempo'), true)}</b><small>${fDia(l)} a ${fDia(l + 6)}</small></div><ol>${Array.from({ length: 7 }, (_, d) => {
        const ys = (porDia.get(l + d) || []).slice().sort((x, y) => y.duracion - x.duracion); const t = sumar(ys, 'tiempo'); const px = t ? Math.round(18 + Math.min(1, Math.sqrt(t / 7200)) * 24) : 0;
        return `<li class="${l + d === hoy ? 'hoy' : ''}${l + d > hoy ? ' futuro' : ''}">${ys.length ? `<a class="punto g-${deporte(ys[0].deporte).grupo}" style="--p:${px}px" href="${ys.length === 1 ? `#/actividad/${ys[0].id}` : `#/dia/${l + d}`}" aria-label="${fDia(l + d)}: ${ys.map((a) => esc(a.nombre)).join(', ')}">${ys.length > 1 ? ys.length : ''}</a>` : '<i></i>'}<span>${'LMXJVSD'[d]}</span></li>`;
      }).join('')}</ol></div>`;
    }).join('');
    cont.innerHTML = `<div class="titulo"><h1>Registro</h1></div>${segmento('g', { todos: 'Todas', ...GRUPOS }, reg.g)}<p class="tenue">El tamaño es el tiempo del día. La franja amarilla marca tu racha.</p><div class="registro">${filas}</div><button class="btn sec ancho" data-mas>Ver semanas anteriores</button>`;
    cont.querySelector('[data-mas]').onclick = () => { reg.semanas += 14; pintar(); };
  };
  if (!cont.dataset.reg) { cont.dataset.reg = 1; alSegmento(cont, (s, v) => { if (location.hash.startsWith('#/registro')) { reg.g = v; pintar(); } }); }
  pintar();
}
export function dia(cont, d) {
  const xs = D.actividades().filter((a) => diaDe(a) === Number(d));
  cont.innerHTML = `<div class="titulo"><a class="redondo" href="#/registro" aria-label="Volver">${icono('atras')}</a><h1>${fDia(Number(d))}</h1></div><ul class="filas">${xs.map(fila).join('')}</ul>`;
}
