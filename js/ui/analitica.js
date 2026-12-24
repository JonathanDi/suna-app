// Analítica: cada bloque responde una pregunta con una frase, su gráfica y cuántas sesiones la sostienen.
import * as D from '../datos.js';
import * as A from '../analitica.js';
import { resumenLimpieza } from '../limpieza.js';
import { diaDesdeISO, delGrupo, diaDe, hoyDia, lunesDe, sinAnalizar } from '../calculos.js';
import { GRUPOS, deporte } from '../deportes.js';
import { esc, nodo, dur, n, fDia, fDiaAnio, fMesCorto, segmento } from './base.js';
import { barras, puntos, barrasH, leyenda, tabla } from './graficas.js';
import { progreso } from './progreso.js';

const PEST = { resumen: 'Hallazgos', volumen: 'Volumen y marcas', carrera: 'Carrera', natacion: 'Natación', bici: 'Bici', cruces: 'Cruzar datos', datos: 'Calidad' };
const mmss = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const pct = (x) => `${n(Math.round(x * 100))} %`; const s_ = (k, uno = 'sesión', varios = 'sesiones') => `${n(k)} ${k === 1 ? uno : varios}`;
const op = { plazo: '90', gz: 'todos', cg: 'nadar', cx: 'brz', cy: 'ritmo' };
const PLAZOS = { 28: '4 sem', 90: '3 meses', 365: '1 año', 9999: 'Todo' };
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']; const DIAL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** Bloque estándar: pregunta, respuesta, gráfica, sustento. */
function bloque(donde, { q, r, graf, pie, clase = '', extra = '' }) {
  const b = nodo(`<section class="bloque ana ${clase}"><h2>${esc(q)}</h2><p class="resp">${r}</p><div data-g></div>${extra}${pie ? `<p class="tenue pie">${pie}</p>` : ''}</section>`);
  if (graf) b.querySelector('[data-g]').append(...[graf].flat().map((g) => (typeof g === 'string' ? nodo(`<div>${g}</div>`) : g))); donde.append(b); return b;
}
const falta = (donde, q, t) => bloque(donde, { q, r: `<span class="tenue">${t}</span>` });
const tit = (a) => `${a.nombre} · ${fDiaAnio(diaDe(a))}`;

export function analitica(cont, arg) {
  const p = PEST[arg] ? arg : 'resumen'; const acts = A.validas(D.actividades());
  cont.innerHTML = `<div class="titulo"><h1>Analítica</h1></div><div class="seg pest" role="navigation" aria-label="Temas">${Object.entries(PEST).map(([k, t]) => `<a href="#/analitica/${k}"${k === p ? ' aria-current="page"' : ''}>${t}</a>`).join("")}</div><div data-z></div>`;
  const pest = cont.querySelector('.pest'); requestAnimationFrame(() => { const a = pest.querySelector('[aria-current]'); pest.scrollLeft = a.offsetLeft - 16; });
  const z = cont.querySelector('[data-z]');
  if (!acts.length) { z.innerHTML = '<p class="vacio">Cuando tengas entrenamientos, aquí verás qué dicen.</p>'; return; }
  if (p === 'volumen') { progreso(z); return; }
  z.className = 'rejilla-ana'; ({ resumen, carrera, natacion, bici, cruces, datos })[p](z, acts);
}

// ───────── Hallazgos ─────────
function resumen(z, acts) {
  const L = []; const pon = (t, x, ir) => L.push(`<li><a href="#/analitica/${ir}"><span>${esc(t)}</span>${x}</a></li>`);
  const s = A.piscina(acts); const pr = A.pronostico(acts); const ra = A.rampa(acts); const y = A.anioContraAnio(acts); const h = A.habitos(acts); const b = A.bicis(acts);
  if (ra) pon('Carga', `Llevas <b>${ra.cambio >= 0 ? '+' : '−'}${pct(Math.abs(ra.cambio))}</b> en los últimos 7 días frente a tu promedio de las 4 semanas previas.${ra.cambio > 0.5 ? ' Es un salto grande: vigila el descanso.' : ''}`, 'volumen');
  if (s.n >= 8) { const u = s.xs.slice(-8); const a = s.xs.slice(0, 8); const d = A.mediana(a.map((q) => q.ritmo)) - A.mediana(u.map((q) => q.ritmo)); pon('Natación', s.ritmo?.clara ? `Tu ritmo ${s.ritmo.m < 0 ? 'mejora' : 'empeora'}: <b>${n(Math.abs(d))} s</b> por 100 m entre tus primeras y tus últimas 8 sesiones.` : `Tu ritmo está <b>estable</b> en ${mmss(A.mediana(s.xs.map((q) => q.ritmo)))} por 100 m, sin una tendencia clara en ${n(s.n)} sesiones.`, 'natacion'); }
  if (pr) pon('Carrera', `Tu mejor referencia reciente equivale a <b>${dur(pr.tiempos[1].t)}</b> en 10 km y ${dur(pr.tiempos[2].t)} en media maratón.`, 'carrera');
  if (y) { const c = y.filas.find((f) => f.g === 'correr'); const t = y.filas[0]; if (t.antes.tiempo) pon('Año contra año', `En las mismas fechas llevas <b>${dur(t.ahora.tiempo, true)}</b>, contra ${dur(t.antes.tiempo, true)} en ${y.anio - 1}${c.antes.distancia ? `. Corriendo: ${n(c.ahora.distancia / 1000)} km contra ${n(c.antes.distancia / 1000)} km` : ''}.`, 'volumen'); }
  if (h.semanas > 3) { pon('Constancia', `Entrenas <b>${n(h.porSemana, 1)} días</b> por semana. Tu pausa más larga fue de ${h.pausa.dias} días.`, 'resumen'); }
  if (b.recta?.clara) pon('Bici', `Cada 10 m de subida por km te cuestan unos <b>${n(Math.abs(b.recta.m * 10), 1)} km/h</b>.`, 'bici');
  z.append(nodo(`<section class="bloque ana ancho"><h2>Lo que dicen tus datos</h2><ul class="halla">${L.join('')}</ul></section>`));

  const zi = nodo(`<section class="bloque ana"><h2>¿Entrenas suave o duro?</h2><div class="filtros">${segmento('plazo', PLAZOS, op.plazo)}${segmento('gz', { todos: 'Todas', correr: 'Carrera', nadar: 'Natación', bici: 'Bici' }, op.gz)}</div><div data-i></div></section>`); z.append(zi);
  const pintar = () => {
    const lim = D.ajuste('zonas'); const xs = delGrupo(acts, op.gz).filter((a) => diaDe(a) > hoyDia() - Number(op.plazo)); const i = A.intensidad(xs, lim); const K = zi.querySelector('[data-i]');
    zi.querySelectorAll('[data-seg] button').forEach((x) => x.setAttribute('aria-pressed', op[x.parentElement.dataset.seg] === x.dataset.v));
    if (i.n < 3) { K.innerHTML = `<p class="tenue">Solo ${s_(i.n)} con pulso detallado en ese periodo: hacen falta 3.</p>`; return; }
    const N = ['Z1 Recuperación', 'Z2 Resistencia', 'Z3 Tempo', 'Z4 Umbral', 'Z5 Máximo'];
    K.innerHTML = `<p class="resp"><b>${pct(i.suave)}</b> de tu tiempo es suave (Z1 y Z2), ${pct(i.media)} intermedio y ${pct(i.dura)} duro.</p>${barrasH(i.z.map((v, k) => [N[k], v, `${pct(v / i.t)} · ${dur(v, true)}`, `z${k + 1}`]))}<p class="tenue pie">Con ${n(i.n)} de ${s_(i.de)} del periodo; las demás no traen pulso detallado. Muchos planes de fondo buscan cerca de 80 % suave. Tus zonas: ${lim.join(', ')} lpm.</p>`;
  };
  zi.addEventListener('click', (e) => { const x = e.target.closest('[data-seg] button'); if (x) { op[x.parentElement.dataset.seg] = x.dataset.v; pintar(); } }); pintar();

  const sv = A.suavesPorSemana(acts, D.ajuste('zonas'));
  if (sv.filter((q) => q.min).length >= 3) { const tope = Math.max(...sv.map((q) => q.min), 1); const u = sv.at(-1); bloque(z, { q: '¿Cuánta base estás sumando?', r: `Esta semana llevas <b>${n(u.min)} min</b> suaves (Z1 y Z2).`, graf: barrasH(sv.map((q) => [fDia(q.lunes), q.min / tope, `${n(q.min)} min${q.cubierto != null && q.cubierto < 0.7 ? ' *' : ''}`, 'z2'])), pie: 'Semana que empieza en la fecha indicada. * A más de un 30 % de esa semana le falta el pulso, así que se queda corta. El pulso de muñeca al nadar es poco fiable.' }); }

  const mx = Math.max(...h.m.flat()); const mejor = h.dias.indexOf(Math.max(...h.dias)); const peor = h.dias.indexOf(Math.min(...h.dias));
  bloque(z, { q: '¿Cuándo entrenas?', r: `Tu día fuerte es el <b>${DIAL[mejor]}</b> (${n(h.dias[mejor])} días); el que menos, el ${DIAL[peor]} (${n(h.dias[peor])}).`,
    graf: `<div class="rodar"><table class="calor"><thead><tr><th></th>${DIAS.map((d) => `<th>${d}</th>`).join('')}</tr></thead><tbody>${A.FRANJAS.map(([t, a, b2], f) => `<tr><th>${t}<small>${a}–${b2} h</small></th>${h.m.map((d) => `<td style="--k:${d[f] ? 0.15 + 0.85 * (d[f] / mx) : 0}"${d[f] / mx > 0.5 ? ' class="osc"' : ''}>${d[f] || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
    pie: `La cuadrícula usa las ${s_(h.conHora)} con hora registrada; el día de la semana, todas. Pausa más larga: ${h.pausa.dias} días${h.pausa.dias ? `, del ${fDiaAnio(h.pausa.desde)} al ${fDiaAnio(h.pausa.hasta)}` : ''}.` });
  if (y) bloque(z, { q: `¿Vas mejor que en ${y.anio - 1}?`, r: `Comparación del ${fDia(y.desde)} a hoy en ambos años, que es desde cuando hay registros de ${y.anio - 1}.`, clase: 'ancho',
    graf: `<div class="rodar"><table class="anios"><thead><tr><th></th><th>${y.anio - 1}</th><th>${y.anio}</th><th>Cambio</th></tr></thead><tbody>${y.filas.map((f) => `<tr><th>${f.g === 'todos' ? 'Todo' : GRUPOS[f.g]}</th>${[f.antes, f.ahora].map((q) => `<td><b>${dur(q.tiempo, true)}</b><small>${s_(q.veces, 'vez', 'veces')}${f.g === 'todos' ? '' : ` · ${n(q.distancia / 1000)} km`}</small></td>`).join('')}<td><b>${f.antes.tiempo ? (f.ahora.tiempo > 4 * f.antes.tiempo ? `×${n(f.ahora.tiempo / f.antes.tiempo)}` : `${f.ahora.tiempo >= f.antes.tiempo ? '+' : '−'}${pct(Math.abs(f.ahora.tiempo / f.antes.tiempo - 1))}`) : 'nuevo'}</b></td></tr>`).join('')}</tbody></table></div>` });
}

// ───────── Carrera ─────────
function carrera(z, acts) {
  const tl = A.topeLargo(acts);
  const prox = D.planeado().filter((p) => p.deporte === 'correr' && p.km && diaDesdeISO(p.dia) >= hoyDia()).sort((a, b) => a.dia.localeCompare(b.dia))[0];
  if (tl.tope) bloque(z, { q: '¿Hasta dónde alargar tu próxima salida?', r: `${prox ? `Tu plan pone <b>${n(prox.km, 1)} km</b> el ${fDia(diaDesdeISO(prox.dia))}: sigue el plan. Como límite, no como meta: unos` : 'Hasta unos'} <b>${n(tl.tope / 1000, 1)} km</b>. Tu carrera más larga de los últimos 30 días fue de <a href="#/actividad/${tl.a.id}">${n(tl.max / 1000, 1)} km</a>.`, pie: 'Es un 10 % más. Pasarse de ahí se asocia con más lesiones en un estudio de corredores (BJSM, 2025); no es una garantía, y una molestia manda sobre la cifra.' });
  else falta(z, '¿Hasta dónde alargar tu próxima salida?', `Solo ${tl.n === 1 ? 'hay 1 carrera' : `hay ${tl.n} carreras`} en los últimos 30 días: con tan poco no doy un tope. Vuelve de a poco.`);
  const pr = A.pronostico(acts);
  if (pr) bloque(z, { q: '¿En cuánto correrías hoy?', r: `Según tu mejor esfuerzo de los últimos 4 meses: <a href="#/actividad/${pr.a.id}">${n(pr.d / 1000, 1)} km en ${dur(pr.t)}</a>, el ${fDia(diaDe(pr.a))}.`, graf: `<dl class="claves tres">${pr.tiempos.map((t) => `<div><dt>${t.k}${t.lejos ? ' *' : ''}</dt><dd>${dur(t.t)}</dd></div>`).join('')}</dl>`, pie: `Equivalencia de Riegel. Supone que preparaste la distancia y el mismo terreno${pr.tiempos.some((t) => t.lejos) ? '. * Mucho más larga que tu referencia: tómala con cautela' : ''}.` });
  else falta(z, '¿En cuánto correrías hoy?', 'Hace falta una carrera de 5 km o más en los últimos 4 meses.');

  const e = A.eficiencia(acts); const f = e.recta;
  if (e.n >= 5) bloque(z, { q: '¿Rindes más con el mismo pulso?', r: f?.clara ? `Sí hay tendencia: cada mes avanzas <b>${n(Math.abs(f.m * 30) * 100, 1)} cm ${f.m > 0 ? 'más' : 'menos'}</b> por latido.` : 'Tus metros por latido suben y bajan <b>sin una tendencia clara</b> todavía.',
    graf: [puntos(e.xs.map((q) => ({ x: q.x, y: q.y, clase: 'c-correr', hueco: q.alt === 'baja', titulo: tit(q.a), id: q.a.id })), { fx: (x) => fDia(Math.round(x)), fy: (v, eje) => `${n(v, 2)}${eje ? '' : ' m por latido'}`, recta: f?.clara ? f.en : null, etiqueta: 'Metros por latido en cada carrera' }), leyenda([['c-correr', 'Altura o sin dato'], ['c-correr hueco', 'Tierra baja']])],
    extra: tabla(['Carrera', 'm por latido'], e.xs.slice().reverse().map((q) => [tit(q.a), n(q.y, 2)])), pie: `${s_(e.xs.length, 'carrera', 'carreras')} con pulso. Más arriba es mejor. La tendencia no usa las de tierra baja, porque a nivel del mar rindes más con el mismo pulso.` });
  const r = A.ritmoAPulso(acts);
  if (r.meses.length >= 2) bloque(z, { q: `¿A qué ritmo vas a ${r.fc} latidos?`, r: `De <b>${mmss(r.meses[0].ritmo)}</b> a <b>${mmss(r.meses.at(-1).ritmo)}</b> por km entre ${fMesCorto(Date.parse(`${r.meses[0].mes}-01`) / 864e5)} y ${fMesCorto(Date.parse(`${r.meses.at(-1).mes}-01`) / 864e5)}.`, graf: barrasH(r.meses.map((m) => [fMesCorto(Date.parse(`${m.mes}-01`) / 864e5), 1000 / m.ritmo, `${mmss(m.ritmo)} /km`, 'c-correr'])), pie: `Bloques de 5 min en terreno llano y en altura (${n(r.n)} bloques). Barra más larga = más rápido.` });
  else falta(z, '¿A qué ritmo vas a 150 latidos?', `Se calcula con meses que tengan 3 carreras con detalle o más. Faltan ${s_(sinAnalizar(D.actividades(), 'correr'))} por llegar de Coros; con ellas debería aparecer.`);

  const c = A.cadencia(acts);
  if (c.recta && c.n >= 4) bloque(z, { q: '¿Tu cadencia cambia con el ritmo?', r: c.recta.clara ? `Al correr 30 s/km más rápido das <b>${n(Math.abs(c.recta.m * 30), 1)} pasos/min ${c.recta.m < 0 ? 'más' : 'menos'}</b>. Tu media es ${n(c.media)}.` : `Casi no cambia: te mueves cerca de <b>${n(c.media)}</b> pasos/min a cualquier ritmo.`, graf: puntos(c.p.map(([x, y, a]) => ({ x, y, clase: 'c-correr', titulo: tit(a), id: a.id })), { fx: (x) => mmss(x), fy: (v) => n(v), nx: 'Ritmo /km', ny: 'Pasos/min', recta: c.recta.clara ? c.recta.en : null, etiqueta: 'Cadencia según el ritmo' }), pie: `${n(c.p.length)} bloques de 5 min de ${s_(c.n, 'carrera', 'carreras')}.` });
  const t = A.reparto(acts);
  if (t.n >= 4) bloque(z, { q: '¿Cómo repartes el esfuerzo?', r: `En <b>${n(t.acelera)} de ${n(t.n)}</b> carreras largas terminaste más rápido de lo que empezaste.${t.deriva != null ? ` Con ritmo parejo, tu eficiencia cae ${n(Math.max(0, t.deriva), 1)} % en la segunda mitad.` : ''}`, graf: barrasH(t.xs.slice(0, 10).map((q) => [fDia(diaDe(q.a)), Math.abs(q.split), `${q.split > 0 ? '+' : '−'}${n(Math.abs(q.split))} %`, q.split >= 0 ? 'c-correr' : 'c-previo'])), pie: 'Velocidad de la segunda mitad frente a la primera, sin contar los 5 min iniciales. Las bajadas también aceleran.' });
  const km = Array.from({ length: 12 }, (_, i) => { const l = lunesDe(hoyDia()) - 7 * (11 - i); const xs = delGrupo(acts, 'correr').filter((a) => lunesDe(diaDe(a)) === l); return { l, km: xs.reduce((s, a) => s + (a.distancia || 0), 0) / 1000, max: Math.max(0, ...xs.map((a) => (a.distancia || 0) / 1000)) }; });
  if (km.some((q) => q.km)) { const u = km.filter((q) => q.km > 0); bloque(z, { q: '¿Cuánto pesa tu carrera larga?', r: `En las semanas que corriste, la salida más larga fue el <b>${pct(A.mediana(u.map((q) => q.max / q.km)))}</b> de los kilómetros.`, graf: [barras(km.map((q, i) => ({ etiqueta: i && fMesCorto(q.l) === fMesCorto(km[i - 1].l) ? '' : fMesCorto(q.l), titulo: `Semana del ${fDia(q.l)}`, total: q.km, partes: [{ clase: 'c-correr', nombre: 'La más larga', v: q.max }, { clase: 'c-previo', nombre: 'Las demás', v: q.km - q.max }] })), { fy: (v, eje) => `${n(v, eje ? 0 : 1)}${eje ? '' : ' km'}`, etiqueta: 'Kilómetros por semana' }), leyenda([['c-correr', 'La más larga'], ['c-previo', 'Las demás']])], pie: `Últimas 12 semanas; corriste en ${n(u.length)}. Con una sola salida por semana, es el 100 %.` }); }
}

// ───────── Natación ─────────
function natacion(z, acts) {
  const s = A.piscina(acts); if (s.n < 5) { falta(z, 'Natación en piscina', `Hay ${s_(s.n)} con detalle; hacen falta 5.`); return; }
  const med = A.mediana(s.xs.map((q) => q.ritmo)); const N = (k, f, inv, nom) => puntos(s.xs.filter((q) => q[k] != null).map((q, i) => ({ x: i, y: q[k], clase: 'c-nadar', titulo: tit(q.a), id: q.a.id })), { fx: (x) => { const v = s.xs.filter((q) => q[k] != null); return fDia(v[Math.max(0, Math.min(v.length - 1, Math.round(x)))].x); }, fy: f, invertir: inv, recta: s[k]?.clara ? s[k].en : null, etiqueta: nom });
  bloque(z, { q: '¿Nadas más rápido?', r: s.ritmo?.clara ? `Sí se nota: tu ritmo ${s.ritmo.m < 0 ? 'mejora' : 'empeora'} <b>${n(Math.abs(s.ritmo.m * 10), 1)} s</b> por 100 m cada 10 sesiones.` : `Estás <b>estable</b>: tu ritmo típico es ${mmss(med)} por 100 m y los cambios son del tamaño de la variación normal.`, graf: N('ritmo', (v, eje) => `${mmss(v)}${eje ? '' : ' /100 m'}`, true, 'Ritmo por sesión'), extra: tabla(['Sesión', 'Ritmo', 'SWOLF', 'Brazadas'], s.xs.slice().reverse().map((q) => [tit(q.a), mmss(q.ritmo), n(q.swolf), n(q.brz, 1)])), pie: `${s_(s.n)}, solo nadando (sin descansos) y con los giros ya corregidos. Más arriba es más rápido.` });
  if (s.brazadas.length >= 3) { const r = A.recta(s.brazadas.map((q) => [q.b, q.t])); const a = s.brazadas[0]; const b = s.brazadas.at(-1); bloque(z, { q: '¿Menos brazadas o más frecuencia?', r: r && r.m > 0 ? `Tus largos con menos brazadas son <b>más rápidos</b>: ${n(a.t, 1)} s con ${a.b}, contra ${n(b.t, 1)} s con ${b.b}.` : `Tus largos más rápidos no son los de menos brazadas: ${n(a.t, 1)} s con ${a.b} y ${n(b.t, 1)} s con ${b.b}.`, graf: barrasH(s.brazadas.map((q) => [`${q.b} brazadas`, q.t, `${n(q.t, 1)} s · ${n(q.n)} largos`, 'c-nadar'])), pie: 'Tiempo típico por largo de 25 m. Brazadas según el reloj (cuenta un brazo). Muestra relación, no causa: cansado también das más brazadas.' }); }
  bloque(z, { q: '¿Tu técnica es más eficiente?', r: s.swolf?.clara ? `Tu SWOLF ${s.swolf.m < 0 ? 'baja (mejor)' : 'sube (peor)'} <b>${n(Math.abs(s.swolf.m * 10), 1)}</b> puntos cada 10 sesiones.` : `Tu SWOLF se mantiene cerca de <b>${n(A.mediana(s.xs.map((q) => q.swolf).filter(Boolean)))}</b>, sin tendencia clara.`, graf: N('swolf', (v) => n(v), true, 'SWOLF por sesión'), pie: 'SWOLF = segundos + brazadas por largo. Más bajo es más eficiente; aquí, más arriba.' });
  bloque(z, { q: '¿Aguantas hasta el final?', r: s.fatiga == null ? 'Aún faltan sesiones largas.' : Math.abs(s.fatiga) < 2 ? 'Sí: en una sesión típica, el último tercio sale <b>al mismo ritmo</b> que el primero.' : `En una sesión típica, el último tercio es <b>${n(Math.abs(s.fatiga), 1)} % más ${s.fatiga > 0 ? 'lento' : 'rápido'}</b> que el primero.`, graf: `<dl class="claves tres"><div><dt>Descanso</dt><dd>${pct(s.desc)}</dd></div>${s.cont ? `<div><dt>Más largo sin parar</dt><dd><a href="#/actividad/${s.cont.a.id}">${n(s.cont.cont)} m</a></dd></div>` : ''}<div><dt>Brazadas por largo</dt><dd>${n(A.mediana(s.xs.map((q) => q.brz).filter(Boolean)), 1)}</dd></div></dl>`, pie: 'Descanso: parte de la sesión que pasas en el borde. «Sin parar» admite pausas de hasta 3 s.' });
}

// ───────── Bici ─────────
function bici(z, acts) {
  const b = A.bicis(acts); if (b.n < 5) { falta(z, 'Bicicleta', `Hay ${s_(b.n, 'salida', 'salidas')} de 5 km o más; hacen falta 5.`); return; }
  const l = b.xs.reduce((m, q) => (q.a.distancia > m.a.distancia ? q : m)); const u = b.xs.reduce((m, q) => ((q.a.subida || 0) > (m.a.subida || 0) ? q : m)); const ult = b.xs.at(-1);
  bloque(z, { q: '¿Cuánto te frena la subida?', r: b.recta?.clara ? `Cada 10 m de subida por km te cuestan <b>${n(Math.abs(b.recta.m * 10), 1)} km/h</b>. En terreno plano rondas ${n(b.recta.b, 1)} km/h.` : 'Todavía no se ve una relación clara entre subida y velocidad.', graf: puntos(b.xs.map((q) => ({ x: q.sub, y: q.vel, clase: 'c-bici', titulo: tit(q.a), id: q.a.id })), { fx: (x) => n(x), fy: (v) => n(v, 1), min0: true, nx: 'Subida (m por km)', ny: 'Velocidad (km/h)', recta: b.recta?.clara ? b.recta.en : null, etiqueta: 'Velocidad según la subida' }), extra: tabla(['Salida', 'km/h', 'm/km'], b.xs.slice().reverse().map((q) => [tit(q.a), n(q.vel, 1), n(q.sub)])), pie: `${s_(b.n, 'salida', 'salidas')}. Los puntos por encima de la línea son salidas mejores de lo esperado para su desnivel.` });
  const esp = b.recta?.clara ? b.xs.map((q) => ({ ...q, dif: q.vel - b.recta.en(q.sub) })) : null;
  bloque(z, { q: 'Tus salidas grandes', r: `La más larga: <a href="#/actividad/${l.a.id}">${n(l.a.distancia / 1000, 1)} km</a> (${fDiaAnio(l.x)}). La de más subida: <a href="#/actividad/${u.a.id}">${n(u.a.subida)} m</a> (${fDiaAnio(u.x)}).`, graf: esp ? barrasH(esp.slice().sort((p, q) => q.dif - p.dif).slice(0, 5).map((q) => [fDiaAnio(q.x), q.dif, `+${n(q.dif, 1)} km/h`, 'c-bici'])) : [], pie: esp ? `Las cinco en que más superaste la velocidad esperada para su subida. Última salida: ${fDiaAnio(ult.x)}.` : '' });
}

// ───────── Cruces ─────────
function cruces(z, acts) {
  const b = nodo('<section class="bloque ana ancho"><h2>Cruza dos datos cualesquiera</h2><p class="tenue">Elige un deporte y dos variables para ver si se mueven juntas.</p><form class="form cruza"></form><div data-c></div></section>'); z.append(b); const f = b.querySelector('form');
  const ok = () => Object.entries(A.VARIABLES).filter(([, v]) => !v.solo || v.solo === op.cg); const sel = (k, t, xs) => `<label>${t}<select name="${k}">${xs.map(([v, x]) => `<option value="${v}"${v === op[k] ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  const pintar = () => {
    const V = ok(); if (!V.some(([k]) => k === op.cx)) op.cx = 'duracion'; if (!V.some(([k]) => k === op.cy) || (op.cg === 'todos' && op.cy === 'ritmo')) op.cy = op.cg === 'todos' ? 'fc' : 'ritmo';
    const vs = V.filter(([k]) => op.cg !== 'todos' || k !== 'ritmo').map(([k, v]) => [k, k === 'ritmo' && op.cg === 'bici' ? 'Velocidad' : v.nombre]);
    f.innerHTML = sel('cg', 'Deporte', [['nadar', 'Natación'], ['correr', 'Carrera'], ['bici', 'Bici'], ['todos', 'Todos']]) + sel('cx', '¿Influye…', vs) + sel('cy', '…en esto?', vs);
    const X = A.VARIABLES[op.cx]; const Y = A.VARIABLES[op.cy]; const c = b.querySelector('[data-c]'); const q = A.cruce(acts, op.cg, op.cx, op.cy);
    const fm = (k, v) => (x, eje) => (k === 'ritmo' && op.cg !== 'bici' ? `${mmss(x)}${eje ? '' : op.cg === 'nadar' ? ' /100 m' : ' /km'}` : k === 'hora' ? `${Math.floor(x)}:${String(Math.floor((x % 1) * 60)).padStart(2, '0')}` : `${n(x, v.d || (k === 'ritmo' ? 1 : 0))}${eje || !v.u ? '' : ` ${v.u}`}`);
    const nx = vs.find(([k]) => k === op.cx)[1]; const ny = vs.find(([k]) => k === op.cy)[1];
    if (op.cx === op.cy) { c.innerHTML = '<p class="tenue">Elige dos variables distintas.</p>'; return; }
    if (q.n < 5 || !q.recta) { c.innerHTML = `<p class="tenue">${q.n < 5 ? `Solo ${s_(q.n)} tienen ambos datos; hacen falta 5.` : 'Una de las dos no varía.'}</p>`; return; }
    const r = Math.abs(q.recta.r); const inv = op.cy === 'ritmo' && op.cg !== 'bici'; const lee = op.cy === 'ritmo' ? (q.recta.m > 0) === inv ? 'vas más lento' : 'vas más rápido' : `${q.recta.m > 0 ? 'sube' : 'baja'} «${ny.toLowerCase()}»`;
    c.innerHTML = `<p class="resp">${q.recta.clara ? `<b>Relación ${r > 0.7 ? 'fuerte' : r > 0.4 ? 'moderada' : 'débil'}</b>: cuando sube «${nx.toLowerCase()}», ${lee}. Explica cerca del ${pct(r * r)} de la variación.` : `<b>Sin relación clara</b> entre estas dos variables con ${s_(q.n)}.`}</p>`;
    c.append(puntos(q.p.map(([x, y, a]) => ({ x, y, clase: `c-${deporte(a.deporte).grupo}`, titulo: tit(a), id: a.id })), { alto: 280, fx: fm(op.cx, X), fy: fm(op.cy, Y), nx, ny, invertir: inv, recta: q.recta.clara ? q.recta.en : null, margen: 52, etiqueta: `${ny} según ${nx}` }));
    c.insertAdjacentHTML('beforeend', `${tabla(['Sesión', nx, ny], q.p.map(([x, y, a]) => [tit(a), fm(op.cx, X)(x), fm(op.cy, Y)(y)]))}<p class="tenue pie">${s_(q.n)}. Que dos cosas se muevan juntas no prueba que una cause la otra. Si pruebas muchas parejas, alguna saldrá por azar.</p>`);
  };
  f.onchange = (e) => { const k = e.target.name; op[k] = e.target.value; pintar(); f.elements[k].focus({ preventScroll: true }); }; pintar();
}

// ───────── Calidad ─────────
function datos(z) {
  const acts = D.actividades(); const r = resumenLimpieza(acts, D.duplicadas()); const f = sinAnalizar(acts, 'todos');
  const lista = (xs) => `<ul class="limpio">${xs.map((x) => `<li><a href="#/actividad/${x.a.id}"><b>${esc(x.a.nombre)}</b> <small>${fDiaAnio(diaDe(x.a))}</small><span>${esc(x.texto)}</span></a></li>`).join('')}</ul>`;
  z.append(nodo(`<section class="bloque ana ancho"><h2>¿Puedes confiar en estos números?</h2><p class="resp">Antes de cada cálculo, Suna revisa tus registros. Corrigió <b>${n(r.corregido.length)}</b>, tiene <b>${n(r.revisar.length)}</b> por confirmar contigo y dejó <b>${n(r.aparte.length)}</b> por fuera.</p>
    <dl class="claves tres"><div><dt>Actividades</dt><dd>${n(r.total)}</dd></div><div><dt>Con pulso</dt><dd>${n(r.conPulso)}</dd></div><div><dt>Con detalle</dt><dd>${n(r.detalle)}</dd></div></dl>
    <p class="tenue pie">${f ? `Faltan ${s_(f)} por completar desde Coros. ` : ''}${r.metros ? `Saldo de tus piscinas: ${r.metros > 0 ? '+' : '−'}${n(Math.abs(r.metros))} m. ` : ''}${r.duplicadas ? `${s_(r.duplicadas, 'duplicada', 'duplicadas')} fuera. ` : ''}Las importadas de Strava solo traen fecha, tiempo, distancia y desnivel.</p></section>`));
  for (const [k, q, t] of [['revisar', 'Por confirmar', 'Hay indicios de error, pero no son seguros. Ábrelas y decide.'], ['corregido', 'Corregidas solas', 'Errores claros. Puedes volver al dato del reloj en cada actividad.'], ['aparte', 'Fuera de la analítica', 'Siguen en tu historial, pero no cuentan aquí.']]) if (r[k].length) bloque(z, { q: `${q} (${r[k].length})`, r: `<span class="tenue">${t}</span>`, extra: lista(r[k]) });
  z.append(nodo(`<section class="bloque ana"><h2>Qué se revisa</h2><ul class="reglas"><li><b>Giros de piscina.</b> Un largo con el doble de tiempo y de brazadas es un giro que el reloj no vio; uno imposible de corto, un giro inventado.</li><li><b>Saltos del GPS.</b> Se descuentan los metros a velocidad imposible.</li><li><b>Pulso.</b> Se detecta si el sensor contó pasos en vez de latidos.</li><li><b>Ritmos increíbles, duplicados e inicios accidentales.</b></li><li><b>Altura.</b> Lo corrido en tierra baja no se mezcla en las tendencias de pulso.</li></ul><p class="tenue pie">El registro original nunca se modifica.</p></section>`));
}
