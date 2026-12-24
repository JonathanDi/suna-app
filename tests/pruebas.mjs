// node tests/pruebas.mjs   (datos inventados; no usa información personal)
import assert from 'node:assert/strict';
import * as c from '../js/calculos.js';
import { analizarLargos, codificar, decodificar, simplificar } from '../js/procesar.js';
import { leerLista, leerPulso, leerResumen } from '../sync/textos.mjs';
import { limpiarActividad, sinDuplicados } from '../js/limpieza.js';
import { cumplimiento, semanaPlan } from '../js/plan.js';
import * as an from '../js/analitica.js';
import { nombreBonito, enIngles } from '../js/deportes.js';
import { recuperacion, descanso, esfuerzo } from '../js/estado.js';
import { periodos } from '../js/sueno.js';
import { leerReposo } from '../sync/textos.mjs';

const casos = [];
const prueba = (n, fn) => casos.push([n, fn]);
const act = (iso, x = {}) => ({ id: iso, deporte: 'correr', tz: -300, inicio: Date.parse(`${iso}:00-05:00`) / 1000, duracion: 1800, distancia: 5000, ...x });
const dia = (s) => c.diaDesdeISO(s);

prueba('semana de lunes a domingo en hora local', () => {
  assert.equal(c.lunesDe(dia('2026-12-23')), dia('2026-12-21'));
  assert.equal(c.lunesDe(dia('2026-12-20')), dia('2026-12-14'));
  assert.equal(c.diaDe(act('2026-12-20T23:30')), dia('2026-12-20'));       // domingo por la noche: ya es lunes en UTC
});
prueba('racha: la semana en curso vacía no la rompe', () => {
  const a = [act('2026-12-01T06:00'), act('2026-12-08T06:00'), act('2026-12-20T23:30')];
  assert.equal(c.racha(a, dia('2026-12-23')).semanas, 3);
  assert.equal(c.racha(a, dia('2026-12-23')).estaSemana, false);
  assert.equal(c.racha([...a, act('2026-12-22T06:00')], dia('2026-12-23')).semanas, 4);
  assert.equal(c.racha(a, dia('2026-12-28')).semanas, 0);                  // pasó una semana entera sin nada
});
prueba('racha: menos de 60 s no cuenta; mejor racha histórica', () => {
  assert.equal(c.racha([act('2026-12-22T06:00', { duracion: 59 })], dia('2026-12-23')).semanas, 0);
  assert.equal(c.racha([act('2026-11-03T06:00'), act('2026-11-10T06:00'), act('2026-12-22T06:00')], dia('2026-12-23')).mejor, 2);
});
prueba('racha cruza el cambio de año', () => assert.equal(c.racha([act('2026-12-29T06:00'), act('2027-01-05T06:00')], dia('2027-01-06')).semanas, 2));
prueba('periodos y objetivos', () => {
  assert.deepEqual(c.rangoPeriodo('mes', dia('2026-02-10')), [dia('2026-02-01'), dia('2026-02-28')]);
  const o = c.avanceObjetivo({ grupo: 'correr', metrica: 'distancia', periodo: 'semana', meta: 10000 }, [act('2026-12-22T06:00'), act('2026-12-19T06:00')], dia('2026-12-23'));
  assert.equal(o.valor, 5000); assert.equal(o.fraccion, 0.5);
});
prueba('forma: condición sube y la fatiga responde más rápido', () => {
  const f = c.forma([act('2026-12-01T06:00', { carga: 100 })], dia('2026-12-10'));
  assert.ok(f[0].fatiga > f[0].condicion); assert.equal(f.length, 10); assert.ok(f.at(-1).fatiga < f[0].fatiga);
});
prueba('fusión: gana lo más reciente en ambos sentidos y converge', () => {
  const a = { ed: { x: { v: 1, u: 5 }, y: { v: 1, u: 1 } } }; const b = { ed: { x: { v: 2, u: 3 }, y: { v: 2, u: 9 }, z: { v: 3, u: 1 } } };
  const r = c.fusionar(a, b); assert.equal(r.out.ed.x.v, 1); assert.equal(r.out.ed.y.v, 2); assert.equal(r.out.ed.z.v, 3); assert.ok(r.cambioA && r.cambioB);
  const s = c.fusionar(r.out, r.out); assert.ok(!s.cambioA && !s.cambioB);
  const p = { ed: { x: { v: 1, u: 5 } } }; const q = { ed: { x: { v: 2, u: 5 } } };
  assert.deepEqual(c.fusionar(p, q).out, c.fusionar(q, p).out);
});
prueba('equipo: respeta fechas, elección manual y "sin equipo"', () => {
  const E = [{ id: 'v', grupo: 'correr', predeterminado: true, desde: '2026-01-01' }, { id: 'n', grupo: 'correr', predeterminado: true, desde: '2026-12-01', kmPrevios: 10 }];
  assert.equal(c.equipoDe(act('2026-11-01T06:00'), E).id, 'v'); assert.equal(c.equipoDe(act('2026-12-05T06:00'), E).id, 'n');
  assert.equal(c.equipoDe(act('2026-12-05T06:00', { equipo: null }), E), null);
  assert.equal(c.usoEquipo(E[1], [act('2026-12-05T06:00')], E).metros, 15000);
});
const largo = (t, b, tipo = 1) => ({ tiempo: t, brazadas: b, tipo });
prueba('largos: giro no visto = +1 largo; ejercicio lento no es doble', () => {
  const r = analizarLargos([...Array(8).fill(largo(40, 13)), largo(79, 27), largo(62, 10)], 25);
  assert.equal(r.dobles, 1); assert.equal(r.ajuste, 1);
});
prueba('largos: giro inventado = −1; giro corrido no cambia la cuenta', () => {
  assert.equal(analizarLargos([...Array(8).fill(largo(40, 13)), largo(23, 7), largo(18, 6)], 25).ajuste, -1);
  assert.equal(analizarLargos([...Array(8).fill(largo(40, 13)), largo(23, 5), largo(56, 18)], 25).ajuste, 0);
});
prueba('polilínea: ida y vuelta, y simplificación', () => {
  const p = [[4.60971, -74.08175], [4.5, -74.1], [12.585, -81.693]]; assert.deepEqual(decodificar(codificar(p)), p);
  const recta = Array.from({ length: 500 }, (_, i) => ({ lat: 4 + i * 1e-4, lng: -74 })); assert.equal(simplificar(recta, 120).length, 2);
});
const LISTA = '"Sport Records — x (2 records)\\n===\\n\\n1. Pool Swim — 2026-01-02\\n   Location: Swim\\n   Time Window: startTimestamp=1767351600 | endTimestamp=1767354000\\n   Duration: 39:48 | Distance: 950 m\\n   Average Pace: 2:50 /km | Avg HR: 130 bpm | Calories: 1361 kcal\\n   LabelId: 11 | SportType: 300\\n\\n2. Outdoor Run — 2026-01-01\\n   Location: Cali Run\\n   Start Coordinates: 3.4, -76.5\\n   Time Window: startTimestamp=1767265200 | endTimestamp=1767272000\\n   Duration: 1:51:10 | Distance: 21.43 km\\n   Average Pace: 5:11 /km | Avg HR: 150 bpm | Calories: 1269 kcal\\n   LabelId: 12 | SportType: 100"';
prueba('lee la lista de Coros', () => {
  const l = leerLista(LISTA); assert.equal(l.length, 2);
  assert.equal(l[0].distancia, 950); assert.equal(l[0].nombre, 'Swim'); assert.equal(l[1].duracion, 6670); assert.equal(l[1].distancia, 21430);
  assert.equal(l[1].nombre, 'Run in Cali'); assert.deepEqual(l[1].punto, [3.4, -76.5]);
});
prueba('lee el resumen de Coros sin confundir aeróbico y anaeróbico', () => {
  const r = leerResumen('"Training Load: 107\\nAerobic TE: 2.8\\nAnaerobic TE: 1.6\\nTraining Focus: Threshold"');
  assert.deepEqual(r, { carga: 107, te: 2.8, teAnaerobico: 1.6, enfoque: 'Threshold' });
});
prueba('lee el pulso por minuto con zona horaria', () => {
  const m = leerPulso('"Heart rate 2026-12-23 (UTC-05:00), 1-minute\\n00:00 60 - 62\\n07:00 120 110/114 90+15"');
  assert.equal(m.get(Date.parse('2026-12-23T07:00:00-05:00') / 1000), 120); assert.equal(m.get(Date.parse('2026-12-23T07:01:00-05:00') / 1000), 112);
  assert.equal(m.get(Date.parse('2026-12-23T07:02:00-05:00') / 1000), 90); assert.equal(m.size, 5);
});
prueba('nombres', () => { assert.equal(nombreBonito('TÉCNICA DE CARRERA', 'correr'), 'Técnica de carrera'); assert.equal(nombreBonito('Bogotá Bike de Estrada', 'bici'), 'Ride in Bogotá'); });
prueba('nombres guardados en español: se reconocen y no se renombran', () => {
  assert.equal(enIngles('Carrera en Cali'), 'Run in Cali'); assert.equal(enIngles('Bici en Bogotá'), nombreBonito('Bogotá Bike de Estrada', 'bici')); assert.equal(enIngles('Natación'), nombreBonito('Pool Swim', 'piscina')); assert.equal(enIngles('Fondo largo'), 'Fondo largo');
  const vieja = act('2026-12-01T06:00', { nombre: 'Carrera en Leticia', distancia: 5000, duracion: 1800 }); const nueva = act('2026-12-08T06:00', { nombre: 'Run in Bogotá', distancia: 5000, duracion: 1800 });
  assert.equal(c.parecida(nueva, [vieja, nueva]), vieja);
});

prueba('limpieza: corrige giros claros, respeta lo manual y se puede revertir', () => {
  const p = act('2026-12-01T07:00', { deporte: 'piscina', piscina: 25, distancia: 1325, duracion: 2400, activo: 2200, ajuste: 2, nombre: 'Natación' });
  const r = limpiarActividad(p); assert.equal(r.distancia, 1375); assert.equal(r.distanciaReloj, 1325); assert.equal(p.distancia, 1325);
  assert.equal(limpiarActividad(p, { distancia: 1400 }).limpieza, undefined);
  assert.equal(limpiarActividad(p, { limpiar: false }).distancia, 1325);
  assert.equal(limpiarActividad({ ...p, ajuste: undefined }).limpieza, undefined);
});
prueba('limpieza: pruebas accidentales, ritmos y pulsos imposibles, distancia sin sentido', () => {
  assert.equal(limpiarActividad(act('2026-01-01T07:00', { duracion: 11, distancia: 18 })).excluida, 'prueba');
  assert.equal(limpiarActividad(act('2026-01-01T07:00', { duracion: 90, distancia: 392 })).excluida, undefined);
  assert.ok(limpiarActividad(act('2026-01-01T07:00', { deporte: 'aguas', duracion: 573, distancia: 803 })).ritmoDudoso);
  assert.equal(limpiarActividad(act('2026-01-01T07:00', { deporte: 'padel', distancia: 276 })).distancia, undefined);
  const q = act('2026-01-01T07:00', { an: { peg: 0.68 } }); assert.ok(limpiarActividad(q).pulsoDudoso); assert.ok(!limpiarActividad(q, { revisado: true }).pulsoDudoso);
});
prueba('limpieza: duplicados por horario, sin tocar sesiones seguidas ni las que no tienen hora', () => {
  const a = act('2026-01-01T07:00', { id: 'a', detalle: 1, fuente: 'coros' }); const b = act('2026-01-01T07:03', { id: 'b' }); const c = act('2026-01-01T07:31', { id: 'c' }); const d = act('2026-01-01T07:05', { id: 'd', deporte: 'bici' }); const e = act('2026-01-01T07:06', { id: 'e', sinHora: true });
  assert.deepEqual([...sinDuplicados([a, b, c, d, e])], ['b']);
});
prueba('analítica: solo afirma tendencia si se distingue del azar', () => {
  assert.ok(an.recta(Array.from({ length: 10 }, (_, i) => [i, 100 - i + (i % 2)])).clara);
  assert.ok(!an.recta([[0, 1], [1, 5], [2, 2], [3, 4], [4, 1], [5, 5], [6, 2], [7, 4]]).clara);
  assert.ok(!an.recta([[0, 1], [1, 2], [2, 3]]).clara);                       // muy pocos puntos
});
prueba('analítica: zonas desde el histograma, aunque el límite caiga dentro de una franja', () => {
  const r = an.intensidad([{ an: { hz: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100] } }, { an: { hz: [50] }, pulsoDudoso: true }], [120, 143, 160, 175]);   // 140–145
  assert.deepEqual(r.z.map(Math.round), [0, 60, 40, 0, 0]); assert.equal(r.n, 1);
});
prueba('analítica: pronóstico de Riegel y ritmo a pulso fijo', () => {
  const p = an.pronostico([act('2026-12-01T07:00', { nombre: 'Carrera', distancia: 10000, duracion: 3000 })], dia('2026-12-23')); assert.equal(Math.round(p.tiempos[1].t), 3000); assert.equal(Math.round(p.tiempos[0].t), 1439);
  const xs = []; for (const [m, k] of [['10', 0], ['11', 0.2]]) for (let i = 0; i < 3; i++) xs.push(act(`2026-${m}-0${i + 1}T07:00`, { id: `${m}${i}`, nombre: 'Carrera', an: { alt: 2600, blo: [130, 140, 150, 160].map((f) => [2 + k + f * 0.005, f, 170, 0]) } }));
  const r = an.ritmoAPulso(xs); assert.equal(r.meses.length, 2); assert.equal(Math.round(r.meses[0].ritmo), Math.round(1000 / 2.75)); assert.equal(Math.round(r.meses[1].ritmo), Math.round(1000 / 2.95));
});
prueba('analítica: técnica y tierra baja no se mezclan', () => {
  assert.equal(an.corridas([act('2026-01-01T07:00', { nombre: 'Técnica de carrera' })]).length, 0);
  assert.equal(an.altitud({ nombre: 'Carrera en Cali' }), 'baja'); assert.equal(an.altitud({ nombre: 'Fondo' }), null);
});
prueba('plan: hecho solo si hay actividad del mismo deporte ese día, y cada una cumple uno', () => {
  const p = [{ dia: '2026-12-22', deporte: 'piscina' }, { dia: '2026-12-23', deporte: 'correr' }, { dia: '2026-12-23', deporte: 'correr' }, { dia: '2026-12-24', deporte: 'bici' }];
  const r = cumplimiento(p, [act('2026-12-22T07:00'), act('2026-12-23T07:00')], dia('2026-12-23'));
  assert.deepEqual(r.map((x) => x.estado), ['sin', 'hecho', 'hoy', 'proximo']);
  assert.deepEqual(semanaPlan(r, dia('2026-12-23')), { total: 4, hechos: 1, minutos: 0 });
});
prueba('analítica: tope de salida larga solo con 3 carreras en 30 días, sin contar las dudosas', () => {
  const hoy = dia('2026-12-23'); const s = [act('2026-12-20T07:00', { distancia: 8000 }), act('2026-12-10T07:00', { distancia: 10000 }), act('2026-12-05T07:00', { distancia: 30000, ritmoDudoso: true }), act('2026-10-01T07:00', { distancia: 21000 })];
  assert.equal(an.topeLargo(s, hoy).tope, null);
  assert.equal(Math.round(an.topeLargo([...s, act('2026-12-01T07:00')], hoy).tope), 11000);
});
prueba('analítica: minutos suaves por semana y cuánto de la semana trae pulso', () => {
  const s = an.suavesPorSemana([act('2026-12-22T07:00', { an: { hz: [1800] } }), act('2026-12-23T07:00')], [120, 138, 156, 172], dia('2026-12-23'), 2);
  assert.deepEqual(s.map((q) => [q.min, q.cubierto]), [[0, null], [30, 0.5]]);
});

const iso = (d) => new Date(d * 864e5).toISOString().slice(0, 10);
const noches_ = (hoy, k, x = {}) => Object.fromEntries(Array.from({ length: k + 1 }, (_, i) => [iso(hoy - i), { min: 420, p: 75, hrv: i % 2 ? 66 : 74, fcr: i % 2 ? 50 : 54, ...x }]));
prueba('recuperación: lo habitual da 60, VFC baja resta, sin noche o sin referencia no hay número', () => {
  const hoy = dia('2026-12-23'); const d = noches_(hoy, 30);
  d[iso(hoy)] = { min: 420, p: 75, hrv: 70, fcr: 52 }; const r = recuperacion(d, hoy); assert.ok(Math.abs(r.valor - 60) <= 1, String(r.valor));
  d[iso(hoy)] = { hrv: 50 }; const b = recuperacion(d, hoy); assert.equal(b.nivel, 'Low'); assert.equal(b.fcr, null);
  d[iso(hoy)] = { hrv: 200 }; assert.equal(recuperacion(d, hoy).valor, 90);
  delete d[iso(hoy)]; assert.equal(recuperacion(d, hoy).falta, 'noche'); assert.equal(descanso(d, hoy).falta, 'noche');
  assert.equal(recuperacion(noches_(hoy, 5), hoy).falta, 'referencia');
});
prueba('esfuerzo: carga de hoy frente a los días de entreno habituales', () => {
  const hoy = dia('2026-12-23'); const s = [1, 3, 5, 7, 9].map((k) => act(`${iso(hoy - k)}T07:00`, { carga: 100 }));
  assert.deepEqual([esfuerzo(s, hoy).valor, esfuerzo(s, hoy).nivel], [0, 'Rest so far']);
  const e = esfuerzo([...s, act('2026-12-23T07:00', { carga: 200 })], hoy); assert.deepEqual([e.valor, e.nivel, e.llena], [200, 'Hard', 1]);
});
prueba('sueño por semanas y meses: promedio por noche y días que faltan, cruzando el año', () => {
  const d = { '2026-12-31': { min: 400 }, '2027-01-01': { min: 500 }, '2027-01-04': { min: 300, p: 60 } };
  const m = periodos(d, 'meses', dia('2027-01-05')); assert.deepEqual(m.map((x) => [iso(x.desde), x.min, x.n, x.total]), [['2026-12-01', 400, 1, 31], ['2027-01-01', 400, 2, 31]]);
  const w = periodos(d, 'semanas', dia('2027-01-05')); assert.deepEqual(w.map((x) => [iso(x.desde), x.min, x.n]), [['2026-12-28', 450, 2], ['2027-01-04', 300, 1]]);
});
prueba('pulso en reposo: "No data" no cuenta', () => {
  assert.deepEqual(leerReposo('x\n\n--- 20261223 ---\nTest RHR: 52 bpm\n\n--- 20261222 ---\nTest RHR: No data'), { '2026-12-23': { fcr: 52 } });
});

prueba('lo creado a mano nunca se descarta por repetido', () => {
  const x = act('2026-12-23T07:00', { fuente: 'coros', detalle: 3 }); const m = act('2026-12-23T07:01', { id: 'm', fuente: 'manual' });
  assert.equal(sinDuplicados([x, m]).size, 0); assert.equal(sinDuplicados([x, { ...m, fuente: 'archivo' }]).size, 1);
});
prueba('sueño sin puntaje sigue contando las horas', () => {
  assert.deepEqual(descanso({ '2026-12-23': { min: 400 } }, dia('2026-12-23')), { valor: null, nivel: 'No score', min: 400 });
});

let mal = 0;
for (const [n, fn] of casos) { try { await fn(); console.log('ok   ', n); } catch (e) { mal++; console.log('FALLA', n, '\n', e.message); } }
console.log(`${casos.length - mal}/${casos.length}`); process.exitCode = mal ? 1 : 0;
