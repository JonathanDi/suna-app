import * as D from '../datos.js';
import { porSemana, acumulado, forma, records, METRICAS, delGrupo, hoyDia, anioDe, diaDe, sumar, diaDesdeISO } from '../calculos.js';
import { GRUPOS } from '../deportes.js';
import { esc, nodo, dur, n, fDia, fDiaAnio, fMesCorto, segmento, alSegmento, valorMetrica } from './base.js';
import { barras, lineas, leyenda, tabla } from './graficas.js';
import { panelRacha } from './inicio.js';

const op = { m: 'tiempo', g: 'todos' };
const PASOS = (max) => [900, 1800, 3600, 7200, 10800, 18000, 36000].find((k) => max / k <= 4) || 72000;

export function progreso(cont) {
  const pintar = () => {
    const todas = D.actividades(); const acts = delGrupo(todas, op.g); const hoy = hoyDia(); const anio = anioDe(hoy);
    const fv = (v, eje) => (op.m === 'tiempo' ? (eje ? `${n(v / 3600, v % 3600 ? 1 : 0)} h` : dur(v, true)) : op.m === 'distancia' ? (op.g === 'nadar' ? `${n(v)}${eje ? '' : ' m'}` : `${n(v / 1000, eje ? 0 : 1)} km`) : n(v));
    cont.innerHTML = `<div class="titulo"><h1>Progreso</h1></div><div class="filtros">${segmento('g', { todos: 'Todas', ...GRUPOS }, op.g)}${segmento('m', { tiempo: 'Tiempo', distancia: 'Distancia', carga: 'Carga' }, op.m)}</div>
      <div class="rejilla"><section class="bloque a2" data-s="sem"><h2>Últimas 16 semanas</h2></section><section class="bloque" data-s="tot"><h2>Totales</h2></section>
      <section class="bloque a2" data-s="anio"><h2>Acumulado del año</h2></section><section data-s="racha">${panelRacha(todas)}</section>
      <section class="bloque a3" data-s="forma"><h2>Condición y fatiga</h2><p class="tenue">Condición: carga promedio de 42 días. Fatiga: la de 7 días. Forma positiva = descansado; muy negativa = acumulando cansancio.</p></section>
      ${['correr', 'nadar', 'bici'].filter((g) => op.g === 'todos' || op.g === g).map((g) => `<section class="bloque" data-r="${g}"><h2>Marcas en ${GRUPOS[g].toLowerCase()}</h2></section>`).join('')}</div>`;
    const S = (k) => cont.querySelector(`[data-s=${k}]`);
    const sem = porSemana(acts, 16, op.m); const gs = op.g === 'todos' ? Object.keys(GRUPOS) : [op.g]; let mes = '';
    S('sem').append(barras(sem.map((f) => { const m = fMesCorto(f.lunes); const et = m !== mes ? m : ''; mes = m; return { etiqueta: et, titulo: `${fDia(f.lunes)} a ${fDia(f.lunes + 6)}`, total: f.total, partes: gs.map((g) => ({ clase: `c-${g}`, nombre: GRUPOS[g], v: f[g] })) }; }), { fy: fv, pasoY: op.m === 'tiempo' ? PASOS : null, etiqueta: 'Volumen por semana' }));
    S('sem').insertAdjacentHTML('beforeend', (gs.length > 1 ? leyenda(gs.map((g) => [`c-${g}`, GRUPOS[g]])) : '') + tabla(['Semana', 'Actividades', METRICAS[op.m].nombre], sem.slice().reverse().map((f) => [fDia(f.lunes), f.cantidad, fv(f.total)])));

    const ini = (iso) => diaDesdeISO(iso); const mesAct = new Date(hoy * 864e5).toISOString().slice(0, 7);
    const cols = [['Últimas 4 sem.', acts.filter((a) => diaDe(a) > hoy - 28)], ['Este mes', acts.filter((a) => diaDe(a) >= ini(`${mesAct}-01`))], ['Este año', acts.filter((a) => diaDe(a) >= ini(`${anio}-01-01`))], ['Todo', acts]];
    S('tot').insertAdjacentHTML('beforeend', `<div class="rodar"><table class="totales"><thead><tr><th></th><th>Veces</th><th>Tiempo</th><th>Dist.</th></tr></thead><tbody>${cols.map(([t, xs]) => `<tr><th>${t}</th><td>${xs.length}</td><td>${dur(sumar(xs, 'tiempo'), true)}</td><td>${valorMetrica(sumar(xs, 'distancia'), 'distancia', op.g)}</td></tr>`).join('')}</tbody></table></div>`);

    const act = acumulado(acts, anio, op.m); const prev = acumulado(acts, anio - 1, op.m); const hay = prev.at(-1)?.[1] > 0;
    const sr = [...(hay ? [{ nombre: String(anio - 1), clase: 'c-previo', pts: prev }] : []), { nombre: String(anio), clase: 'c-tinta', pts: act.length > 1 ? act : [[0, 0], [1, act[0]?.[1] || 0]] }];
    const d0 = ini(`${anio}-01-01`); const total = act.at(-1)?.[1] || 0;
    S('anio').append(lineas(sr, { alto: 170, fy: fv, fx: (x) => fDia(d0 + Math.round(x)), area: !hay, margen: 52, pasoY: op.m === 'tiempo' ? Math.max(3600, Math.ceil(total / 3 / 18000) * 18000) : undefined, etiqueta: 'Acumulado del año' }));
    S('anio').insertAdjacentHTML('beforeend', (hay ? leyenda(sr.map((s) => [s.clase, s.nombre])) : '') + `<p class="tenue">Llevas ${fv(total)} en ${anio}.</p>`);

    const fo = forma(todas).slice(-120);
    if (fo.length > 7) {
      const u = fo.at(-1); const est = u.forma > 5 ? 'descansado' : u.forma > -10 ? 'en equilibrio' : u.forma > -25 ? 'cargando' : 'muy cargado';
      const fx = (x) => fDia(Math.round(x)); const est2 = todas.filter((a) => a.carga == null && a.fcMedia).length;
      S('forma').insertAdjacentHTML('beforeend', `<dl class="claves">${[['Condición', n(u.condicion)], ['Fatiga', n(u.fatiga)], ['Forma', `${u.forma > 0 ? '+' : ''}${n(u.forma)} <small>${est}</small>`]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`);
      S('forma').append(lineas([{ nombre: 'Condición', clase: 'c-tinta', pts: fo.map((f) => [f.dia, f.condicion]) }, { nombre: 'Fatiga', clase: 'c-correr', pts: fo.map((f) => [f.dia, f.fatiga]) }], { alto: 190, fx, fy: (v) => n(v), etiqueta: 'Condición y fatiga' }));
      S('forma').insertAdjacentHTML('beforeend', leyenda([['c-tinta', 'Condición'], ['c-correr', 'Fatiga']]) + `<p class="tenue">Solo cuenta lo que hay en la app: al importar historial anterior, las primeras semanas subirán.${est2 ? ` En ${est2} actividades la carga es estimada con el pulso medio, hasta que llegue la de Coros.` : ''}</p>`);
    } else S('forma').insertAdjacentHTML('beforeend', '<p class="tenue">Hace falta al menos una semana de actividades con pulso.</p>');

    cont.querySelectorAll('[data-r]').forEach((s) => {
      const r = records(todas, s.dataset.r); const falta = delGrupo(todas, s.dataset.r).filter((a) => a.fuente === 'coros' && !a.detalle).length;
      s.insertAdjacentHTML('beforeend', (r.length ? `<ul class="marcas">${r.map((x) => `<li><span>${x.nombre}</span><a href="#/actividad/${x.marcas[0].id}"><b>${dur(x.marcas[0].t)}</b><small>${fDiaAnio(x.marcas[0].dia)}</small></a><small class="otras">${x.marcas.slice(1).map((q) => dur(q.t)).join(' · ')}</small></li>`).join('')}</ul>` : '<p class="tenue">Aún no hay marcas.</p>') + (falta ? `<p class="tenue">Faltan ${falta} sesiones por analizar; estas marcas pueden cambiar.</p>` : ''));
    });
  };
  if (!cont.dataset.pro) { cont.dataset.pro = 1; alSegmento(cont, (s, v) => { if (location.hash.startsWith('#/progreso')) { op[s] = v; const y = scrollY; pintar(); scrollTo(0, y); } }); }
  pintar();
}
