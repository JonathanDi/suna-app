// Analítica: cada bloque responde una pregunta con una frase, su gráfica y cuántas sesiones la sostienen.
import * as D from '../datos.js';
import * as A from '../analitica.js';
import { resumenLimpieza } from '../limpieza.js';
import { diaDesdeISO, delGrupo, diaDe, hoyDia, lunesDe, sinAnalizar } from '../calculos.js';
import { GRUPOS, deporte } from '../deportes.js';
import { esc, nodo, dur, n, fDia, fDiaAnio, fMesCorto, segmento, distancia } from './base.js';
import { barras, puntos, barrasH, leyenda, tabla } from './graficas.js';
import { progreso } from './progreso.js';
import { panelRacha } from './calendario.js';
import { panelSemana, panelDistancia } from './semana.js';
import { tiraObjetivo } from './inicio.js';
import { vistaSueno, hallazgoSueno } from './sueno.js';
import { nocheDe } from '../sueno.js';

const PEST = { general: 'Overview', resumen: 'Insights', volumen: 'Volume & bests', carrera: 'Run', natacion: 'Swim', sueno: 'Sleep', bici: 'Ride', cruces: 'Compare', datos: 'Data quality' };
const mmss = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const pct = (x) => `${n(Math.round(x * 100))}%`; const s_ = (k, uno = 'session', varios = 'sessions') => `${n(k)} ${k === 1 ? uno : varios}`;
const op = { plazo: '90', gz: 'todos', cg: 'nadar', cx: 'brz', cy: 'ritmo' };
const PLAZOS = { 28: '4 wk', 90: '3 mo', 365: '1 yr', 9999: 'All' };
const DIAS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; const DIAL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Bloque estándar: pregunta, respuesta, gráfica, sustento. */
function bloque(donde, { q, r, graf, pie, clase = '', extra = '' }) {
  const b = nodo(`<section class="bloque ana ${clase}"><h2>${esc(q)}</h2><p class="resp">${r}</p><div data-g></div>${extra}${pie ? `<p class="tenue pie">${pie}</p>` : ''}</section>`);
  if (graf) b.querySelector('[data-g]').append(...[graf].flat().map((g) => (typeof g === 'string' ? nodo(`<div>${g}</div>`) : g))); donde.append(b); return b;
}
const falta = (donde, q, t) => bloque(donde, { q, r: `<span class="tenue">${t}</span>` });
const tit = (a) => `${a.nombre} · ${fDiaAnio(diaDe(a))}`;

export function analitica(cont, arg) {
  const p = PEST[arg] ? arg : 'general'; const acts = A.validas(D.actividades());
  cont.innerHTML = `<div class="titulo"><h1>Analytics</h1></div><div class="seg pest" role="navigation" aria-label="Topics">${Object.entries(PEST).map(([k, t]) => `<a href="#/analitica/${k}"${k === p ? ' aria-current="page"' : ''}>${t}</a>`).join("")}</div><div data-z></div>`;
  const pest = cont.querySelector('.pest'); requestAnimationFrame(() => { const a = pest.querySelector('[aria-current]'); pest.scrollLeft = a.offsetLeft - 16; });
  const z = cont.querySelector('[data-z]');
  if (!acts.length) { z.innerHTML = '<p class="vacio">Once you have workouts, you’ll see what they say here.</p>'; return; }
  if (p === 'general') { general(z, acts); return; }
  if (p === 'volumen') { progreso(z); return; }
  if (p === 'sueno') { z.className = 'rejilla-ana'; vistaSueno(z, acts, bloque); return; }
  z.className = 'rejilla-ana'; ({ resumen, carrera, natacion, bici, cruces, datos })[p](z, acts);
}

// ───────── Vista general ─────────
const VEREDICTO = { si: 'Yes, you’re building base.', mantiene: 'You’re holding your base, not adding to it yet.', no: 'Not right now.', faltan: 'Not enough data to say yet.' };

function tarjetaBase(z, acts) {
  const lim = D.ajuste('zonas'); const b = A.base(acts, lim);
  const fila = (t, v) => `<li><span>${t}</span><b>${v}</b></li>`;
  const v = b.volumen; const s = b.suave;
  bloque(z, { q: 'Aerobic base', r: `<b>${VEREDICTO[b.veredicto]}</b>`, clase: 'ancho',
    extra: `<ul class="senales">${fila('Aerobic time, last 4 weeks', v ? `${dur(v.ahora * 60, true)} (${v.cambio >= 0 ? '+' : '−'}${pct(Math.abs(v.cambio))} vs. the 4 before)` : 'no earlier weeks to compare')}
      ${fila('Easy share, run and ride', s ? `${pct(s.parte)} under ${lim[1]} bpm (aim: about 80%)` : 'needs 3 sessions with heart rate')}
      ${fila('Speed per heartbeat, running', b.ef ? { sube: 'improving', baja: 'getting worse', igual: 'no clear trend' }[b.ef.va] : `needs 8 runs, you have ${b.nEf}`)}</ul>`,
    pie: 'Yes = at least 75% easy, plus 5% more time or better speed per heartbeat. Not right now = 15% less time, under 60% easy, or worse speed. These cut-offs are a rule of thumb.' });
}

function general(z, acts) {
  z.className = 'rejilla-ana';
  tarjetaBase(z, acts);
  const obj = D.objetivos(); const todas = D.actividades();
  const semana = nodo(`<section class="bloque">${panelSemana(todas)}</section>`); const km = nodo('<section class="bloque"></section>'); const racha = nodo('<section class="racha" aria-label="Streak and training days"></section>');
  z.append(semana, km, racha, nodo(`<section class="bloque"><div class="cab"><h2>Goals</h2><a href="#/objetivos">${obj.length ? 'Edit' : 'Create one'}</a></div>${obj.map((o) => tiraObjetivo(o, todas)).join('')}</section>`));
  panelDistancia(km, todas); panelRacha(racha, todas);
}

// ───────── Hallazgos ─────────
function resumen(z, acts) {
  const L = []; const pon = (t, x, ir) => L.push(`<li><a href="#/analitica/${ir}"><span>${esc(t)}</span>${x}</a></li>`);
  const s = A.piscina(acts); const pr = A.pronostico(acts); const ra = A.rampa(acts); const y = A.anioContraAnio(acts); const h = A.habitos(acts); const b = A.bicis(acts);
  if (ra) pon('Load', `<b>${ra.cambio >= 0 ? '+' : '−'}${pct(Math.abs(ra.cambio))}</b> over the last 7 days vs. your average of the previous 4 weeks.${ra.cambio > 0.5 ? ' That’s a big jump: watch your recovery.' : ''}`, 'volumen');
  if (s.n >= 8) { const u = s.xs.slice(-8); const a = s.xs.slice(0, 8); const d = A.mediana(a.map((q) => q.ritmo)) - A.mediana(u.map((q) => q.ritmo)); pon('Swim', s.ritmo?.clara ? `Your pace is ${s.ritmo.m < 0 ? 'improving' : 'slowing'}: <b>${n(Math.abs(d))} s</b> per 100 m between your first and last 8 sessions.` : `Your pace is <b>steady</b> at ${mmss(A.mediana(s.xs.map((q) => q.ritmo)))} per 100 m, with no clear trend over ${n(s.n)} sessions.`, 'natacion'); }
  if (pr) pon('Run', `Your best recent effort equals <b>${dur(pr.tiempos[1].t)}</b> for 10 km and ${dur(pr.tiempos[2].t)} for a half marathon.`, 'carrera');
  if (y) { const c = y.filas.find((f) => f.g === 'correr'); const t = y.filas[0]; if (t.antes.tiempo) pon('Year over year', `Over the same dates you have <b>${dur(t.ahora.tiempo, true)}</b>, vs. ${dur(t.antes.tiempo, true)} in ${y.anio - 1}${c.antes.distancia ? `. Running: ${n(c.ahora.distancia / 1000)} km vs. ${n(c.antes.distancia / 1000)} km` : ''}.`, 'volumen'); }
  if (h.semanas > 3) { pon('Consistency', `You train <b>${n(h.porSemana, 1)} days</b> a week. Your longest break was ${h.pausa.dias} days.`, 'resumen'); }
  if (b.recta?.clara) pon('Ride', `Each 10 m of climbing per km costs you about <b>${n(Math.abs(b.recta.m * 10), 1)} km/h</b>.`, 'bici');
  const hs = hallazgoSueno(acts); if (hs) pon('Sleep', hs, 'sueno');
  z.append(nodo(`<section class="bloque ana ancho"><h2>What your data says</h2><ul class="halla">${L.join('')}</ul></section>`));

  const zi = nodo(`<section class="bloque ana"><h2>Do you train easy or hard?</h2><div class="filtros">${segmento('plazo', PLAZOS, op.plazo)}${segmento('gz', { todos: 'All', correr: 'Run', nadar: 'Swim', bici: 'Ride' }, op.gz)}</div><div data-i></div></section>`); z.append(zi);
  const pintar = () => {
    const lim = D.ajuste('zonas'); const xs = delGrupo(acts, op.gz).filter((a) => diaDe(a) > hoyDia() - Number(op.plazo)); const i = A.intensidad(xs, lim); const K = zi.querySelector('[data-i]');
    zi.querySelectorAll('[data-seg] button').forEach((x) => x.setAttribute('aria-pressed', op[x.parentElement.dataset.seg] === x.dataset.v));
    if (i.n < 3) { K.innerHTML = `<p class="tenue">Only ${s_(i.n)} with detailed heart rate in that period: 3 are needed.</p>`; return; }
    const N = ['Z1 Recovery', 'Z2 Endurance', 'Z3 Tempo', 'Z4 Threshold', 'Z5 Max'];
    K.innerHTML = `<p class="resp"><b>${pct(i.suave)}</b> of your time is easy (Z1 and Z2), ${pct(i.media)} moderate and ${pct(i.dura)} hard.</p>${barrasH(i.z.map((v, k) => [N[k], v, `${pct(v / i.t)} · ${dur(v, true)}`, `z${k + 1}`]))}<p class="tenue pie">Based on ${n(i.n)} of ${s_(i.de)} in the period; the rest have no detailed heart rate. Many endurance plans aim for about 80% easy. Your zones: ${lim.join(', ')} bpm.</p>`;
  };
  zi.addEventListener('click', (e) => { const x = e.target.closest('[data-seg] button'); if (x) { op[x.parentElement.dataset.seg] = x.dataset.v; pintar(); } }); pintar();

  const sv = A.suavesPorSemana(acts, D.ajuste('zonas'));
  if (sv.filter((q) => q.min).length >= 3) { const tope = Math.max(...sv.map((q) => q.min), 1); const u = sv.at(-1); bloque(z, { q: 'How much base are you building?', r: `<b>${n(u.min)} min</b> easy (Z1 and Z2) this week.`, graf: barrasH(sv.map((q) => [fDia(q.lunes), q.min / tope, `${n(q.min)} min${q.cubierto != null && q.cubierto < 0.7 ? ' *' : ''}`, 'z2'])), pie: 'Week starting on the date shown. * More than 30% of that week lacks heart rate, so it reads low. Wrist heart rate is unreliable while swimming.' }); }

  const mx = Math.max(...h.m.flat()); const mejor = h.dias.indexOf(Math.max(...h.dias)); const peor = h.dias.indexOf(Math.min(...h.dias));
  bloque(z, { q: 'When do you train?', r: `Your top day is <b>${DIAL[mejor]}</b> (${n(h.dias[mejor])} days); the lowest, ${DIAL[peor]} (${n(h.dias[peor])}).`,
    graf: `<div class="rodar"><table class="calor"><thead><tr><th></th>${DIAS.map((d) => `<th>${d}</th>`).join('')}</tr></thead><tbody>${A.FRANJAS.map(([t, a, b2], f) => `<tr><th>${t}<small>${a}–${b2} h</small></th>${h.m.map((d) => `<td style="--k:${d[f] ? 0.15 + 0.85 * (d[f] / mx) : 0}"${d[f] / mx > 0.5 ? ' class="osc"' : ''}>${d[f] || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
    pie: `The grid uses the ${s_(h.conHora)} with a recorded time; the weekday uses all. Longest break: ${h.pausa.dias} days${h.pausa.dias ? `, ${fDiaAnio(h.pausa.desde)} to ${fDiaAnio(h.pausa.hasta)}` : ''}.` });
  if (y) bloque(z, { q: `Are you doing better than in ${y.anio - 1}?`, r: `${fDia(y.desde)} to today in both years, which is when ${y.anio - 1} records begin.`, clase: 'ancho',
    graf: `<div class="rodar"><table class="anios"><thead><tr><th></th><th>${y.anio - 1}</th><th>${y.anio}</th><th>Change</th></tr></thead><tbody>${y.filas.map((f) => `<tr><th>${f.g === 'todos' ? 'All' : GRUPOS[f.g]}</th>${[f.antes, f.ahora].map((q) => `<td><b>${dur(q.tiempo, true)}</b><small>${s_(q.veces, 'time', 'times')}${f.g === 'todos' ? '' : ` · ${n(q.distancia / 1000)} km`}</small></td>`).join('')}<td><b>${f.antes.tiempo ? (f.ahora.tiempo > 4 * f.antes.tiempo ? `×${n(f.ahora.tiempo / f.antes.tiempo)}` : `${f.ahora.tiempo >= f.antes.tiempo ? '+' : '−'}${pct(Math.abs(f.ahora.tiempo / f.antes.tiempo - 1))}`) : 'new'}</b></td></tr>`).join('')}</tbody></table></div>` });
}

// ───────── Carrera ─────────
function carrera(z, acts) {
  const tl = A.topeLargo(acts);
  const prox = D.planeado().filter((p) => p.deporte === 'correr' && p.km && diaDesdeISO(p.dia) >= hoyDia()).sort((a, b) => a.dia.localeCompare(b.dia))[0];
  if (tl.tope) bloque(z, { q: 'How long should your next long run be?', r: `${prox ? `Your plan has <b>${n(prox.km, 1)} km</b> on ${fDia(diaDesdeISO(prox.dia))}: follow the plan. As a limit, not a target: about` : 'Up to about'} <b>${n(tl.tope / 1000, 1)} km</b>. Your longest run in the last 30 days was <a href="#/actividad/${tl.a.id}">${n(tl.max / 1000, 1)} km</a>.`, pie: 'That’s 10% more. Going past it was linked to more injuries in a study of runners (BJSM, 2025); it’s no guarantee, and a niggle overrules the number.' });
  else falta(z, 'How long should your next long run be?', `Only ${tl.n === 1 ? '1 run' : `${tl.n} runs`} in the last 30 days: too few to set a limit. Ease back in.`);
  const pr = A.pronostico(acts);
  if (pr) bloque(z, { q: 'What could you run today?', r: `Based on your best effort of the last 4 months: <a href="#/actividad/${pr.a.id}">${n(pr.d / 1000, 1)} km in ${dur(pr.t)}</a>, on ${fDia(diaDe(pr.a))}.`, graf: `<dl class="claves tres">${pr.tiempos.map((t) => `<div><dt>${distancia(t.k)}${t.lejos ? ' *' : ''}</dt><dd>${dur(t.t)}</dd></div>`).join('')}</dl>`, pie: `Riegel’s formula. Assumes you trained for the distance, on the same terrain${pr.tiempos.some((t) => t.lejos) ? '. * Much longer than your reference: take it with caution' : ''}.` });
  else falta(z, 'What could you run today?', 'It takes a run of 5 km or more in the last 4 months.');

  const e = A.eficiencia(acts); const f = e.recta;
  if (e.n >= 5) bloque(z, { q: 'More speed at the same heart rate?', r: f?.clara ? `There’s a trend: each month you cover <b>${n(Math.abs(f.m * 30) * 100, 1)} cm ${f.m > 0 ? 'more' : 'less'}</b> per heartbeat.` : 'Your meters per heartbeat go up and down with <b>no clear trend</b> yet.',
    graf: [puntos(e.xs.map((q) => ({ x: q.x, y: q.y, clase: 'c-correr', hueco: q.alt === 'baja', titulo: tit(q.a), id: q.a.id })), { fx: (x) => fDia(Math.round(x)), fy: (v, eje) => `${n(v, 2)}${eje ? '' : ' m per beat'}`, recta: f?.clara ? f.en : null, etiqueta: 'Meters per heartbeat on each run' }), leyenda([['c-correr', 'Altitude or unknown'], ['c-correr hueco', 'Lowland']])],
    extra: tabla(['Run', 'm per beat'], e.xs.slice().reverse().map((q) => [tit(q.a), n(q.y, 2)])), pie: `${s_(e.xs.length, 'run', 'runs')} with heart rate. Higher is better. The trend skips lowland runs, because at sea level you go faster at the same heart rate.` });
  const r = A.ritmoAPulso(acts);
  if (r.meses.length >= 2) bloque(z, { q: `What’s your pace at ${r.fc} bpm?`, r: `From <b>${mmss(r.meses[0].ritmo)}</b> to <b>${mmss(r.meses.at(-1).ritmo)}</b> per km between ${fMesCorto(Date.parse(`${r.meses[0].mes}-01`) / 864e5)} and ${fMesCorto(Date.parse(`${r.meses.at(-1).mes}-01`) / 864e5)}.`, graf: barrasH(r.meses.map((m) => [fMesCorto(Date.parse(`${m.mes}-01`) / 864e5), 1000 / m.ritmo, `${mmss(m.ritmo)} /km`, 'c-correr'])), pie: `5-min blocks on flat ground at altitude (${n(r.n)} blocks). Longer bar = faster.` });
  else falta(z, 'What’s your pace at 150 bpm?', `It uses months with at least 3 detailed runs. ${s_(sinAnalizar(D.actividades(), 'correr'))} still to arrive from Coros; with them it should show up.`);

  const c = A.cadencia(acts);
  if (c.recta && c.n >= 4) bloque(z, { q: 'Does your cadence change with pace?', r: c.recta.clara ? `Running 30 s/km faster, you take <b>${n(Math.abs(c.recta.m * 30), 1)} ${c.recta.m < 0 ? 'more' : 'fewer'} steps/min</b>. Your average is ${n(c.media)}.` : `Barely: you stay around <b>${n(c.media)}</b> spm at any pace.`, graf: puntos(c.p.map(([x, y, a]) => ({ x, y, clase: 'c-correr', titulo: tit(a), id: a.id })), { fx: (x) => mmss(x), fy: (v) => n(v), nx: 'Pace /km', ny: 'Steps/min', recta: c.recta.clara ? c.recta.en : null, etiqueta: 'Cadence by pace' }), pie: `${n(c.p.length)} 5-min blocks from ${s_(c.n, 'run', 'runs')}.` });
  const t = A.reparto(acts);
  if (t.n >= 4) bloque(z, { q: 'How do you pace yourself?', r: `In <b>${n(t.acelera)} of ${n(t.n)}</b> long runs you finished faster than you started.${t.deriva != null ? ` At an even pace, your efficiency drops ${n(Math.max(0, t.deriva), 1)}% in the second half.` : ''}`, graf: barrasH(t.xs.slice(0, 10).map((q) => [fDia(diaDe(q.a)), Math.abs(q.split), `${q.split > 0 ? '+' : '−'}${n(Math.abs(q.split))}%`, q.split >= 0 ? 'c-correr' : 'c-previo'])), pie: 'Second-half speed vs. first half, skipping the first 5 min. Downhills speed you up too.' });
  const km = Array.from({ length: 12 }, (_, i) => { const l = lunesDe(hoyDia()) - 7 * (11 - i); const xs = delGrupo(acts, 'correr').filter((a) => lunesDe(diaDe(a)) === l); return { l, km: xs.reduce((s, a) => s + (a.distancia || 0), 0) / 1000, max: Math.max(0, ...xs.map((a) => (a.distancia || 0) / 1000)) }; });
  if (km.some((q) => q.km)) { const u = km.filter((q) => q.km > 0); bloque(z, { q: 'How big is your long run?', r: `In the weeks you ran, the longest run was <b>${pct(A.mediana(u.map((q) => q.max / q.km)))}</b> of the kilometers.`, graf: [barras(km.map((q, i) => ({ etiqueta: i && fMesCorto(q.l) === fMesCorto(km[i - 1].l) ? '' : fMesCorto(q.l), titulo: `Week of ${fDia(q.l)}`, total: q.km, partes: [{ clase: 'c-correr', nombre: 'Longest', v: q.max }, { clase: 'c-previo', nombre: 'The rest', v: q.km - q.max }] })), { fy: (v, eje) => `${n(v, eje ? 0 : 1)}${eje ? '' : ' km'}`, etiqueta: 'Kilometers per week' }), leyenda([['c-correr', 'Longest'], ['c-previo', 'The rest']])], pie: `Last 12 weeks; you ran in ${n(u.length)}. With one run a week, it’s 100%.` }); }
}

// ───────── Natación ─────────
function natacion(z, acts) {
  const s = A.piscina(acts); if (s.n < 5) { falta(z, 'Pool swimming', `${s_(s.n)} with details; 5 are needed.`); return; }
  const med = A.mediana(s.xs.map((q) => q.ritmo)); const N = (k, f, inv, nom) => puntos(s.xs.filter((q) => q[k] != null).map((q, i) => ({ x: i, y: q[k], clase: 'c-nadar', titulo: tit(q.a), id: q.a.id })), { fx: (x) => { const v = s.xs.filter((q) => q[k] != null); return fDia(v[Math.max(0, Math.min(v.length - 1, Math.round(x)))].x); }, fy: f, invertir: inv, recta: s[k]?.clara ? s[k].en : null, etiqueta: nom });
  bloque(z, { q: 'Are you swimming faster?', r: s.ritmo?.clara ? `It shows: your pace is ${s.ritmo.m < 0 ? 'improving' : 'slowing'} <b>${n(Math.abs(s.ritmo.m * 10), 1)} s</b> per 100 m every 10 sessions.` : `You’re <b>steady</b>: your typical pace is ${mmss(med)} per 100 m and changes are within normal variation.`, graf: N('ritmo', (v, eje) => `${mmss(v)}${eje ? '' : ' /100 m'}`, true, 'Pace per session'), extra: tabla(['Session', 'Pace', 'SWOLF', 'Strokes'], s.xs.slice().reverse().map((q) => [tit(q.a), mmss(q.ritmo), n(q.swolf), n(q.brz, 1)])), pie: `${s_(s.n)}, moving time only (no rests), with turns already corrected. Higher is faster.` });
  if (s.brazadas.length >= 3) { const r = A.recta(s.brazadas.map((q) => [q.b, q.t])); const a = s.brazadas[0]; const b = s.brazadas.at(-1); bloque(z, { q: 'Fewer strokes or higher rate?', r: r && r.m > 0 ? `Your lengths with fewer strokes are <b>faster</b>: ${n(a.t, 1)} s with ${a.b}, vs. ${n(b.t, 1)} s with ${b.b}.` : `Your fastest lengths aren’t the ones with fewest strokes: ${n(a.t, 1)} s with ${a.b} and ${n(b.t, 1)} s with ${b.b}.`, graf: barrasH(s.brazadas.map((q) => [`${q.b} strokes`, q.t, `${n(q.t, 1)} s · ${n(q.n)} lengths`, 'c-nadar'])), pie: 'Typical time per 25 m length. Strokes per the watch (counts one arm). A link, not a cause: you also take more strokes when tired.' }); }
  bloque(z, { q: 'Is your stroke more efficient?', r: s.swolf?.clara ? `Your SWOLF is ${s.swolf.m < 0 ? 'dropping (better)' : 'rising (worse)'} <b>${n(Math.abs(s.swolf.m * 10), 1)}</b> points every 10 sessions.` : `Your SWOLF stays around <b>${n(A.mediana(s.xs.map((q) => q.swolf).filter(Boolean)))}</b>, with no clear trend.`, graf: N('swolf', (v) => n(v), true, 'SWOLF per session'), pie: 'SWOLF = seconds + strokes per length. Lower is more efficient; here, higher up.' });
  bloque(z, { q: 'Do you hold up to the end?', r: s.fatiga == null ? 'Not enough long sessions yet.' : Math.abs(s.fatiga) < 2 ? 'Yes: in a typical session, the last third is <b>at the same pace</b> as the first.' : `In a typical session, the last third is <b>${n(Math.abs(s.fatiga), 1)}% ${s.fatiga > 0 ? 'slower' : 'faster'}</b> than the first.`, graf: `<dl class="claves tres"><div><dt>Rest</dt><dd>${pct(s.desc)}</dd></div>${s.cont ? `<div><dt>Longest nonstop</dt><dd><a href="#/actividad/${s.cont.a.id}">${n(s.cont.cont)} m</a></dd></div>` : ''}<div><dt>Strokes/length</dt><dd>${n(A.mediana(s.xs.map((q) => q.brz).filter(Boolean)), 1)}</dd></div></dl>`, pie: 'Rest: share of the session spent at the wall. “Nonstop” allows pauses of up to 3 s.' });
}

// ───────── Bici ─────────
function bici(z, acts) {
  const b = A.bicis(acts); if (b.n < 5) { falta(z, 'Ride', `${s_(b.n, 'ride', 'rides')} of 5 km or more; 5 are needed.`); return; }
  const l = b.xs.reduce((m, q) => (q.a.distancia > m.a.distancia ? q : m)); const u = b.xs.reduce((m, q) => ((q.a.subida || 0) > (m.a.subida || 0) ? q : m)); const ult = b.xs.at(-1);
  bloque(z, { q: 'How much does climbing slow you?', r: b.recta?.clara ? `Each 10 m of climbing per km costs you <b>${n(Math.abs(b.recta.m * 10), 1)} km/h</b>. On flat ground you’re around ${n(b.recta.b, 1)} km/h.` : 'No clear link between climbing and speed yet.', graf: puntos(b.xs.map((q) => ({ x: q.sub, y: q.vel, clase: 'c-bici', titulo: tit(q.a), id: q.a.id })), { fx: (x) => n(x), fy: (v) => n(v, 1), min0: true, nx: 'Climb (m per km)', ny: 'Speed (km/h)', recta: b.recta?.clara ? b.recta.en : null, etiqueta: 'Speed by climbing' }), extra: tabla(['Ride', 'km/h', 'm/km'], b.xs.slice().reverse().map((q) => [tit(q.a), n(q.vel, 1), n(q.sub)])), pie: `${s_(b.n, 'ride', 'rides')}. Points above the line are rides that beat what their climbing predicts.` });
  const esp = b.recta?.clara ? b.xs.map((q) => ({ ...q, dif: q.vel - b.recta.en(q.sub) })) : null;
  bloque(z, { q: 'Your big rides', r: `Longest: <a href="#/actividad/${l.a.id}">${n(l.a.distancia / 1000, 1)} km</a> (${fDiaAnio(l.x)}). Most climbing: <a href="#/actividad/${u.a.id}">${n(u.a.subida)} m</a> (${fDiaAnio(u.x)}).`, graf: esp ? barrasH(esp.slice().sort((p, q) => q.dif - p.dif).slice(0, 5).map((q) => [fDiaAnio(q.x), q.dif, `+${n(q.dif, 1)} km/h`, 'c-bici'])) : [], pie: esp ? `The five where you most beat the expected speed for the climbing. Last ride: ${fDiaAnio(ult.x)}.` : '' });
}

// ───────── Cruces ─────────
function cruces(z, acts) {
  const b = nodo('<section class="bloque ana ancho"><h2>Compare any two stats</h2><p class="tenue">Pick a sport and two variables to see whether they move together.</p><form class="form cruza"></form><div data-c></div></section>'); z.append(b); const f = b.querySelector('form');
  const ok = () => Object.entries(A.VARIABLES).filter(([, v]) => !v.solo || v.solo === op.cg); const sel = (k, t, xs) => `<label>${t}<select name="${k}">${xs.map(([v, x]) => `<option value="${v}"${v === op[k] ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  const pintar = () => {
    const V = ok(); if (!V.some(([k]) => k === op.cx)) op.cx = 'duracion'; if (!V.some(([k]) => k === op.cy) || (op.cg === 'todos' && op.cy === 'ritmo')) op.cy = op.cg === 'todos' ? 'fc' : 'ritmo';
    const vs = V.filter(([k]) => op.cg !== 'todos' || k !== 'ritmo').map(([k, v]) => [k, k === 'ritmo' && op.cg === 'bici' ? 'Speed' : v.nombre]);
    f.innerHTML = sel('cg', 'Sport', [['nadar', 'Swim'], ['correr', 'Run'], ['bici', 'Ride'], ['todos', 'All']]) + sel('cx', 'Does…', vs) + sel('cy', '…affect this?', vs);
    const X = A.VARIABLES[op.cx]; const Y = A.VARIABLES[op.cy]; const c = b.querySelector('[data-c]'); const q = A.cruce(acts, op.cg, op.cx, op.cy, (x) => nocheDe(D.dormido(), x));
    const fm = (k, v) => (x, eje) => (k === 'ritmo' && op.cg !== 'bici' ? `${mmss(x)}${eje ? '' : op.cg === 'nadar' ? ' /100 m' : ' /km'}` : k === 'hora' ? `${Math.floor(x)}:${String(Math.floor((x % 1) * 60)).padStart(2, '0')}` : `${n(x, v.d || (k === 'ritmo' ? 1 : 0))}${eje || !v.u ? '' : ` ${v.u}`}`);
    const nx = vs.find(([k]) => k === op.cx)[1]; const ny = vs.find(([k]) => k === op.cy)[1];
    if (op.cx === op.cy) { c.innerHTML = '<p class="tenue">Pick two different variables.</p>'; return; }
    if (q.n < 5 || !q.recta) { c.innerHTML = `<p class="tenue">${q.n < 5 ? `Only ${s_(q.n)} with both values; 5 are needed.` : 'One of the two doesn’t vary.'}</p>`; return; }
    const r = Math.abs(q.recta.r); const inv = op.cy === 'ritmo' && op.cg !== 'bici'; const lee = op.cy === 'ritmo' ? (q.recta.m > 0) === inv ? 'you go slower' : 'you go faster' : `“${ny.toLowerCase()}” ${q.recta.m > 0 ? 'goes up' : 'goes down'}`;
    c.innerHTML = `<p class="resp">${q.recta.clara ? `<b>${r > 0.7 ? 'Strong' : r > 0.4 ? 'Moderate' : 'Weak'} link</b>: when “${nx.toLowerCase()}” goes up, ${lee}. It explains about ${pct(r * r)} of the variation.` : `<b>No clear link</b> between these two variables across ${s_(q.n)}.`}</p>`;
    c.append(puntos(q.p.map(([x, y, a]) => ({ x, y, clase: `c-${deporte(a.deporte).grupo}`, titulo: tit(a), id: a.id })), { alto: 280, fx: fm(op.cx, X), fy: fm(op.cy, Y), nx, ny, invertir: inv, recta: q.recta.clara ? q.recta.en : null, margen: 52, etiqueta: `${ny} by ${nx}` }));
    c.insertAdjacentHTML('beforeend', `${tabla(['Session', nx, ny], q.p.map(([x, y, a]) => [tit(a), fm(op.cx, X)(x), fm(op.cy, Y)(y)]))}<p class="tenue pie">${s_(q.n)}. Two things moving together doesn’t prove one causes the other. Try many pairs and some will match by chance.</p>`);
  };
  f.onchange = (e) => { const k = e.target.name; op[k] = e.target.value; pintar(); f.elements[k].focus({ preventScroll: true }); }; pintar();
}

// ───────── Calidad ─────────
function datos(z) {
  const acts = D.actividades(); const r = resumenLimpieza(acts, D.duplicadas()); const f = sinAnalizar(acts, 'todos');
  const lista = (xs) => `<ul class="limpio">${xs.map((x) => `<li><a href="#/actividad/${x.a.id}"><b>${esc(x.a.nombre)}</b> <small>${fDiaAnio(diaDe(x.a))}</small><span>${esc(x.texto)}</span></a></li>`).join('')}</ul>`;
  z.append(nodo(`<section class="bloque ana ancho"><h2>Can you trust these numbers?</h2><p class="resp">Before any math, Suna checks your records. It fixed <b>${n(r.corregido.length)}</b>, has <b>${n(r.revisar.length)}</b> for you to confirm and left out <b>${n(r.aparte.length)}</b>.</p>
    <dl class="claves tres"><div><dt>Activities</dt><dd>${n(r.total)}</dd></div><div><dt>With HR</dt><dd>${n(r.conPulso)}</dd></div><div><dt>With details</dt><dd>${n(r.detalle)}</dd></div></dl>
    <p class="tenue pie">${f ? `${s_(f)} still to complete from Coros. ` : ''}${r.metros ? `Net pool correction: ${r.metros > 0 ? '+' : '−'}${n(Math.abs(r.metros))} m. ` : ''}${r.duplicadas ? `${s_(r.duplicadas, 'duplicate', 'duplicates')} removed. ` : ''}Strava imports only have date, time, distance and elevation.</p></section>`));
  for (const [k, q, t] of [['revisar', 'To confirm', 'Signs of an error, but not certain. Open them and decide.'], ['corregido', 'Auto-fixed', 'Clear errors. You can go back to the watch value on each activity.'], ['aparte', 'Left out of analytics', 'Still in your history, but not counted here.']]) if (r[k].length) bloque(z, { q: `${q} (${r[k].length})`, r: `<span class="tenue">${t}</span>`, extra: lista(r[k]) });
  z.append(nodo(`<section class="bloque ana"><h2>What gets checked</h2><ul class="reglas"><li><b>Pool turns.</b> A length with double the time and strokes is a turn the watch missed; an impossibly short one, a turn it made up.</li><li><b>GPS jumps.</b> Meters at impossible speed are removed.</li><li><b>Heart rate.</b> Detects when the sensor counted steps instead of beats.</li><li><b>Unbelievable paces, duplicates and accidental starts.</b></li><li><b>Altitude.</b> Lowland runs aren’t mixed into heart rate trends.</li></ul><p class="tenue pie">The original record is never modified.</p></section>`));
}
