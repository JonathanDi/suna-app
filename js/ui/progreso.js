import * as D from '../datos.js';
import { sinAnalizar, porSemana, acumulado, forma, records, METRICAS, delGrupo, hoyDia, anioDe, diaDe, sumar, diaDesdeISO } from '../calculos.js';
import { GRUPOS } from '../deportes.js';
import { esc, nodo, dur, n, fDia, fDiaAnio, fMesCorto, segmento, alSegmento, valorMetrica } from './base.js';
import { barras, lineas, leyenda, tabla } from './graficas.js';

const op = { m: 'tiempo', g: 'todos' };
const PASOS = (max) => [900, 1800, 3600, 7200, 10800, 18000, 36000].find((k) => max / k <= 4) || 72000;

export function progreso(cont) {
  const pintar = () => {
    const todas = D.actividades(); const acts = delGrupo(todas, op.g); const hoy = hoyDia(); const anio = anioDe(hoy);
    const apr = op.m === 'carga' && acts.some((a) => a.carga == null && a.fcMedia) ? '≈' : '';
    const fv = (v, eje) => (op.m === 'tiempo' ? (eje ? `${n(v / 3600, v % 3600 ? 1 : 0)} h` : dur(v, true)) : op.m === 'distancia' ? (op.g === 'nadar' ? `${n(v)}${eje ? '' : ' m'}` : `${n(v / 1000, eje ? 0 : 1)} km`) : `${eje ? '' : apr}${n(v)}`);
    cont.innerHTML = `<div class="filtros">${segmento('g', { todos: 'Todas', ...GRUPOS }, op.g)}${segmento('m', { tiempo: 'Tiempo', distancia: 'Distancia', carga: 'Carga' }, op.m)}</div>
      <div class="rejilla"><section class="bloque a2" data-s="sem"><h2>Últimas 16 semanas</h2></section><section class="bloque" data-s="tot"><h2>Totales</h2></section>
      ${['correr', 'nadar', 'bici'].filter((g) => op.g === 'todos' || op.g === g).map((g) => `<section class="bloque" data-r="${g}"><h2>Marcas en ${GRUPOS[g].toLowerCase()}</h2></section>`).join('')}
      <section class="bloque a3" data-s="forma"><h2>Condición física</h2></section>
      <section class="bloque a3" data-s="anio"><h2>Acumulado del año</h2></section></div>`;
    if (!todas.length) { cont.querySelector('.rejilla').innerHTML = '<p class="vacio a3">Cuando tengas entrenamientos, aquí verás tu volumen, tus marcas y tu condición.</p>'; return; }
    const S = (k) => cont.querySelector(`[data-s=${k}]`);
    const sem = porSemana(acts, 16, op.m); const gs = op.g === 'todos' ? Object.keys(GRUPOS) : [op.g]; let mes = '';
    S('sem').append(barras(sem.map((f) => { const m = fMesCorto(f.lunes); const et = m !== mes ? m : ''; mes = m; return { etiqueta: et, titulo: `${fDia(f.lunes)} a ${fDia(f.lunes + 6)}`, total: f.total, partes: gs.map((g) => ({ clase: `c-${g}`, nombre: GRUPOS[g], v: f[g] })) }; }), { fy: fv, pasoY: op.m === 'tiempo' ? PASOS : null, etiqueta: 'Volumen por semana' }));
    S('sem').insertAdjacentHTML('beforeend', (gs.length > 1 ? leyenda(gs.map((g) => [`c-${g}`, GRUPOS[g]])) : '') + tabla(['Semana', 'Actividades', METRICAS[op.m].nombre], sem.slice().reverse().map((f) => [fDia(f.lunes), f.cantidad, fv(f.total)])));

    const ini = (iso) => diaDesdeISO(iso); const mesAct = new Date(hoy * 864e5).toISOString().slice(0, 7);
    const cols = [['Últimas 4 sem.', acts.filter((a) => diaDe(a) > hoy - 28)], ['Este mes', acts.filter((a) => diaDe(a) >= ini(`${mesAct}-01`))], ['Este año', acts.filter((a) => diaDe(a) >= ini(`${anio}-01-01`))], ['Todo', acts]];
    S('tot').insertAdjacentHTML('beforeend', `<div class="rodar"><table class="totales"><thead><tr><th></th><th>Veces</th><th>Tiempo</th>${op.g === 'todos' ? '' : '<th>Dist.</th>'}</tr></thead><tbody>${cols.map(([t, xs]) => `<tr><th>${t}</th><td>${xs.length}</td><td>${dur(sumar(xs, 'tiempo'), true)}</td>${op.g === 'todos' ? '' : `<td>${valorMetrica(sumar(xs, 'distancia'), 'distancia', op.g)}</td>`}</tr>`).join('')}</tbody></table></div>`);

    const act = acumulado(acts, anio, op.m); const prev = acumulado(acts, anio - 1, op.m); const hay = prev.at(-1)?.[1] > 0;
    const sr = [...(hay ? [{ nombre: String(anio - 1), clase: 'c-previo', pts: prev }] : []), { nombre: String(anio), clase: 'c-tinta', pts: act.length > 1 ? act : [[0, 0], [1, act[0]?.[1] || 0]] }];
    const d0 = ini(`${anio}-01-01`); const total = act.at(-1)?.[1] || 0;
    S('anio').append(lineas(sr, { alto: 170, fy: fv, fx: (x) => fDia(d0 + Math.round(x)), area: !hay, margen: 52, pasoY: op.m === 'tiempo' ? Math.max(3600, Math.ceil(total / 3 / 18000) * 18000) : undefined, etiqueta: 'Acumulado del año' }));
    S('anio').insertAdjacentHTML('beforeend', (hay ? leyenda(sr.map((s) => [s.clase, s.nombre])) : '') + `<p class="tenue">Llevas ${fv(total)} en ${anio}${acts.length && Math.min(...todas.map(diaDe)) > d0 ? `, contando desde el ${fDia(Math.min(...todas.map(diaDe)))}` : ''}.</p>${tabla(['Mes', 'Acumulado'], act.filter(([d], i) => i === act.length - 1 || new Date((d0 + d + 1) * 864e5).getUTCDate() === 1).map(([d, v]) => [fDia(d0 + d), fv(v)]))}`);

    const fo = forma(todas).slice(-120);
    if (fo.length > 7) {
      const u = fo.at(-1); const c = Math.round(u.condicion); const f = Math.round(u.fatiga); const forma_ = c - f; const est = forma_ > 5 ? 'descansado' : forma_ > -10 ? 'en equilibrio' : forma_ > -25 ? 'cargando' : 'muy cargado';
      const est2 = todas.filter((a) => a.carga == null && a.fcMedia).length; const ap = est2 ? '≈' : '';
      const pico = fo.reduce((p, q) => (q.condicion > p.condicion ? q : p)); const antes = fo.at(-29); const dif = antes ? c - Math.round(antes.condicion) : null;
      S('forma').insertAdjacentHTML('beforeend', `<p class="frase"><b>${ap}${c}</b> ${dif == null ? '' : dif === 0 ? 'igual que hace 28 días' : `${Math.abs(dif)} ${dif > 0 ? 'más' : 'menos'} que hace 28 días`}${pico.condicion > u.condicion * 1.15 ? `; tu punto más alto fue ${ap}${Math.round(pico.condicion)} el ${fDia(pico.dia)}` : ''}. Hoy estás <b>${est}</b>.</p><details${innerWidth >= 1000 ? ' open' : ''}><summary>Ver gráfica y explicación</summary><div data-gf></div></details>`);
      const G = S('forma').querySelector('[data-gf]');
      G.innerHTML = `<p class="tenue">Condición es tu carga promedio de 42 días: sube si entrenas con constancia. Fatiga es la de 7 días. Si la fatiga (${f}) supera mucho a la condición (${c}), acumulas cansancio; si queda por debajo, estás descansado.</p>`;
      G.append(lineas([{ nombre: 'Condición', clase: 'c-tinta', pts: fo.map((q) => [q.dia, q.condicion]) }, { nombre: 'Fatiga', clase: 'c-correr', pts: fo.map((q) => [q.dia, q.fatiga]) }], { alto: 190, fx: (x) => fDia(Math.round(x)), fy: (v) => n(v), etiqueta: 'Condición y fatiga' }));
      G.insertAdjacentHTML('beforeend', leyenda([['c-tinta', 'Condición'], ['c-correr', 'Fatiga']]) + tabla(['Semana', 'Condición', 'Fatiga'], fo.filter((_, i) => (fo.length - 1 - i) % 7 === 0).reverse().map((q) => [fDia(q.dia), n(q.condicion), n(q.fatiga)])) + (est2 ? `<p class="tenue">≈ porque en ${est2} actividades la carga se estima con el pulso medio, hasta que llegue la de Coros.</p>` : ''));
    } else S('forma').insertAdjacentHTML('beforeend', '<p class="tenue">Hace falta al menos una semana de actividades con pulso.</p>');

    cont.querySelectorAll('[data-r]').forEach((s) => {
      const r = records(todas, s.dataset.r); const falta = sinAnalizar(todas, s.dataset.r);
      s.insertAdjacentHTML('beforeend', (falta ? `<p class="tenue">Provisional: ${falta === 1 ? 'falta 1 sesión' : `faltan ${falta} sesiones`} por analizar.</p>` : '') + (r.length ? `<p class="tenue">En grande, tu mejor tiempo; al lado, el 2.º y el 3.º.</p><ul class="marcas">${r.map((x) => `<li><span>${x.nombre}</span><a href="#/actividad/${x.marcas[0].id}"><b>${dur(x.marcas[0].t)}</b><small>${fDiaAnio(x.marcas[0].dia)}</small></a><small class="otras">${x.marcas.slice(1).map((q) => dur(q.t)).join(' · ')}</small></li>`).join('')}</ul>` : '<p class="tenue">Aún no hay marcas.</p>'));
    });
  };
  if (!cont.dataset.pro) { cont.dataset.pro = 1; alSegmento(cont, (s, v) => { if (location.hash.startsWith('#/analitica/volumen')) { op[s] = v; const y = scrollY; pintar(); scrollTo(0, y); } }); }
  pintar();
}
