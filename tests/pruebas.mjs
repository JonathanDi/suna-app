// node tests/pruebas.mjs   (datos inventados; no usa información personal)
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as c from '../js/calculos.js';
import { analizarLargos, codificar, decodificar, simplificar } from '../js/procesar.js';
import { leerLista, leerPulso, leerResumen } from '../sync/textos.mjs';
import { limpiarActividad, sinDuplicados } from '../js/limpieza.js';
import { cumplimiento, semanaPlan } from '../js/plan.js';
import * as an from '../js/analitica.js';
import { nombreBonito, enIngles } from '../js/deportes.js';
import { recuperacion, descanso, esfuerzo, regularidad, metaSueno, cargaReciente } from '../js/estado.js';
import { periodos } from '../js/sueno.js';
import { leerReposo } from '../sync/textos.mjs';

import { calificar, objetivosDe, sobreTope, molestiaSemana, porAmanecer } from '../js/nota.js';

import { semaforo, propuesta } from '../js/entrenador.js';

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
prueba('recuperación: lo habitual da 50, VFC baja resta, sin noche o sin referencia no hay número', () => {
  const hoy = dia('2026-12-23'); const d = noches_(hoy, 60);
  d[iso(hoy)] = { min: 420, p: 75, hrv: 70, fcr: 52 }; const r = recuperacion(d, hoy); assert.ok(Math.abs(r.valor - 50) <= 3, String(r.valor)); assert.equal(r.resta, 0);
  d[iso(hoy)] = { min: 420, hrv: 50 }; const b = recuperacion(d, hoy); assert.equal(b.nivel, 'Low'); assert.equal(b.fcr, null);       // sin pulso: solo VFC
  d[iso(hoy)] = { hrv: 200 }; const alta = recuperacion(d, hoy); assert.ok(alta.valor <= 82); d[iso(hoy)] = { hrv: 400 }; assert.equal(recuperacion(d, hoy).valor, alta.valor);   // muy alta deja de sumar
  delete d[iso(hoy)]; assert.equal(recuperacion(d, hoy).falta, 'noche'); assert.equal(descanso(d, hoy).falta, 'noche');
  assert.deepEqual(recuperacion(noches_(hoy, 5), hoy), { falta: 'referencia', n: 5 });
});
prueba('recuperación: una noche suelta pesa menos que una semana, y la noche corta resta con tope', () => {
  const hoy = dia('2026-12-23'); const d = noches_(hoy, 60); const suelta = { ...d, [iso(hoy)]: { min: 420, hrv: 62, fcr: 52 } };
  const semana = { ...d }; for (let i = 0; i < 7; i++) semana[iso(hoy - i)] = { min: 420, hrv: 62, fcr: 52 };
  assert.ok(recuperacion(semana, hoy).valor < recuperacion(suelta, hoy).valor);
  const con = (min) => recuperacion({ ...d, [iso(hoy)]: { min, hrv: 70, fcr: 52 } }, hoy).valor;
  assert.equal(con(395), con(420)); assert.ok(con(300) < con(360)); assert.equal(con(180), con(120)); assert.ok(con(120) >= 0.69 * con(420));
});
prueba('recuperación: hasta 0,75 desviaciones es Normal, y más allá deja de serlo', () => {
  const hoy = dia('2026-12-23'); const ds = 0.057158; const en = (z) => { const d = noches_(hoy, 60); for (let i = 1; i < 6; i++) delete d[iso(hoy - i)]; d[iso(hoy)] = { min: 420, hrv: Math.exp(Math.log(Math.sqrt(66 * 74)) + z * ds) }; return recuperacion(d, hoy); };
  for (const s of [-1, 1]) { const r = en(s * 0.7); assert.ok(Math.abs(r.hrv.z - s * 0.7) < 0.05, String(r.hrv.z)); assert.equal(r.nivel, 'Normal'); }
  assert.equal(en(-0.9).nivel, 'Low'); assert.equal(en(0.9).nivel, 'Good');
});
prueba('recuperación: con menos de 4 noches en la semana usa solo anoche', () => {
  const hoy = dia('2026-12-23'); const d = noches_(hoy, 40); for (let i = 1; i < 6; i++) delete d[iso(hoy - i)];
  const r = recuperacion(d, hoy); assert.equal(r.hrv.prom, null); assert.equal(r.hrv.semana, null); assert.ok(r.valor > 0); assert.equal(descanso(d, hoy).semana, null);
});
prueba('sueño: la noche corta manda, dormir de más no resta y la meta no baja de 7 h', () => {
  const hoy = dia('2026-12-23'); const h = { ini: '23:00', fin: '06:00' }; const d = noches_(hoy, 60, { min: 330, ...h }); assert.equal(metaSueno(d, hoy), 420);   // dormir poco siempre no baja la meta
  const e = noches_(hoy, 60, h); assert.equal(descanso(e, hoy).valor, 100); const v = (min) => descanso({ ...e, [iso(hoy)]: { min, ...h } }, hoy);
  assert.equal(v(600).valor, 100); assert.equal(v(240).duracion, 25); assert.equal(v(240).nivel, 'Poor'); assert.ok(v(360).valor < 100);
  assert.equal(metaSueno({}, hoy), 420); assert.equal(metaSueno(noches_(hoy, 60, { min: 700 }), hoy), 540);
});
prueba('regularidad: dormirse antes o después de medianoche se compara bien; un hueco no une noches separadas', () => {
  const hoy = dia('2026-12-23'); const d = noches_(hoy, 10, { ini: '23:30', fin: '07:00' }); assert.deepEqual(regularidad(d, hoy), { valor: 100, corrida: 0 });
  d[iso(hoy)] = { min: 400, ini: '00:30', fin: '07:00' }; const r = regularidad(d, hoy); assert.equal(r.corrida, Math.round(60 / 7 / 2)); assert.ok(r.valor >= 98);
  const h = noches_(hoy, 10, { ini: '23:30', fin: '07:00' }); for (const i of [1, 3, 5]) delete h[iso(hoy - i)]; assert.equal(regularidad(h, hoy), null);
  assert.equal(regularidad(noches_(hoy, 10), hoy), null);                                                        // sin horarios
});
prueba('esfuerzo: 50 es el día típico, nunca se llena y el entreno sin pulso no pasa por descanso', () => {
  const hoy = dia('2026-12-23'); const s = [1, 3, 5, 7, 9].map((k) => act(`${iso(hoy - k)}T07:00`, { carga: 100 })); const con = (x) => esfuerzo([...s, act('2026-12-23T07:00', x)], hoy);
  assert.deepEqual([esfuerzo(s, hoy).valor, esfuerzo(s, hoy).nivel], [0, 'Rest so far']);
  assert.deepEqual([con({ carga: 100 }).valor, con({ carga: 100 }).nivel], [50, 'Typical']); assert.deepEqual([con({ carga: 200 }).valor, con({ carga: 200 }).nivel], [75, 'Hard']);
  assert.deepEqual([con({ carga: 5000 }).valor, con({ carga: 5000 }).nivel], [99, 'Very hard']); assert.equal(con({ carga: 40 }).nivel, 'Light');
  assert.deepEqual([con({}).valor, con({}).nivel, con({}).sinDato], [null, 'No heart rate', 1]); assert.equal(con({ fcMedia: 140 }).estimada, true); assert.equal(con({ carga: 100, excluida: 'prueba' }).valor, 0);
  assert.deepEqual([con({ fcMedia: 79 }).valor, con({ fcMedia: 79 }).nivel], [0, 'Very light']);                    // hubo entreno, aunque no sume carga
  assert.equal(esfuerzo([act('2026-12-23T07:00', { carga: 80 })], hoy).nivel, 'Logged');
  assert.equal(cargaReciente(s, hoy), null);                                                                     // sin 5 semanas de historia no compara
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
prueba('sueño: sin puntaje de Coros ni historial, puntúa solo la duración', () => {
  assert.deepEqual(descanso({ '2026-12-23': { min: 360 } }, dia('2026-12-23')), { valor: 75, nivel: 'Fair', min: 360, meta: 420, duracion: 75, semana: null, regular: null, coros: null });
});

prueba('meses: saltos y cambio de año', () => {
  assert.equal(c.primerDiaMes(dia('2026-12-26')), dia('2026-12-01'));
  assert.equal(c.primerDiaMes(dia('2026-12-31'), 1), dia('2027-01-01'));
  assert.equal(c.primerDiaMes(dia('2027-01-15'), -1), dia('2026-12-01'));
});
prueba('carga de la semana frente a las 4 anteriores', () => {
  const sem = ['2026-11-24', '2026-12-01', '2026-12-08', '2026-12-15'].map((d) => act(`${d}T06:00`, { carga: 100 }));
  const ver = (carga, hoy) => c.semanaCarga([...sem, act('2026-12-21T06:00', { carga })], dia(hoy)).nivel;
  const x = c.semanaCarga(sem, dia('2026-12-26'));
  assert.deepEqual([x.habitual, x.desde, x.hasta, x.aHoy, x.carga], [100, 75, 125, 100, 0]);
  assert.equal(ver(100, '2026-12-23'), 'normal'); assert.equal(ver(130, '2026-12-23'), 'alta'); assert.equal(ver(50, '2026-12-23'), 'atras');
  assert.equal(ver(50, '2026-12-27'), 'baja');                               // domingo: semana completa
  assert.equal(c.semanaCarga(sem, dia('2026-12-21')).nivel, 'empieza');      // lunes, y sueles empezar el martes
});
prueba('carga: al ritmo de siempre pero aún por debajo del rango', () => {
  const sem = ['11-24', '12-01', '12-08', '12-15'].flatMap((d) => { const t = dia(`2026-${d}`); return [0, 4].map((k) => act(`${c.fechaDe(t + k).toISOString().slice(0, 10)}T06:00`, { carga: 50 })); });
  assert.equal(c.semanaCarga([...sem, act('2026-12-22T06:00', { carga: 50 })], dia('2026-12-23')).nivel, 'ritmo');
});
prueba('carga: sin historial o con entrenos sin carga no opina', () => {
  assert.equal(c.semanaCarga([act('2026-12-15T06:00', { carga: 100 })], dia('2026-12-23')).habitual, null);
  const sem = ['2026-11-24', '2026-12-01', '2026-12-08', '2026-12-15'].map((d) => act(`${d}T06:00`, { carga: 100 }));
  const x = c.semanaCarga([...sem, act('2026-12-16T06:00')], dia('2026-12-23'));
  assert.equal(x.semanas, 3); assert.equal(x.habitual, 100);
});

let mal = 0;
const serieFc = (fcs) => ({ m: fcs.map((_, i) => i * 60), fc: fcs });
prueba('nota: objetivos escritos en el plan', () => {
  assert.deepEqual(objetivosDe('Pulso máximo 152; camina hasta bajar de 145.'), { tope: 152, volver: 145, rpe: null });
  assert.equal(objetivosDe('zona 1–2 (pulso 125 a 145)').tope, 145);
  assert.deepEqual(objetivosDe('Técnica RPE 3-4: fácil').rpe, [3, 4]);
});
prueba('nota: tiempo sobre el tope', () => {
  assert.deepEqual(sobreTope(serieFc([150, 150, 160, 150, 150]), 152), { sobre: 60, parte: 0.25, primero: 120 });
  assert.equal(sobreTope(null, 152), null);
});
prueba('nota: carrera en plan 100; pasada de pulso baja y lo explica', () => {
  const p = { min: 30, desc: 'Pulso máximo 152; camina hasta bajar de 145.' };
  const a = act('2026-12-27T06:00');
  assert.equal(calificar(p, a, serieFc(Array(31).fill(140))).puntos, 100);
  const mal = calificar(p, a, serieFc(Array(31).fill(160)));
  assert.equal(mal.puntos, 40);
  assert.match(mal.consejos[0], /30 min above 152/);
});
prueba('nota: piscina sin esfuerzo no tiene número', () => {
  const p = { min: 45, desc: 'RPE 4' }; const a = act('2026-12-23T07:00', { deporte: 'piscina', duracion: 2400, total: 2450 });
  assert.equal(calificar(p, a).puntos, null);
  assert.equal(calificar(p, { ...a, esfuerzo: 6 }).puntos, 70);
  assert.equal(calificar(null, a), null);
});
prueba('plan: empareja por nombre y no califica contra otra sesión', () => {
  const plan = [{ dia: '2026-12-19', nombre: 'Natación aeróbica', deporte: 'piscina', min: 45 }, { dia: '2026-12-26', nombre: 'Natación recuperación', deporte: 'piscina', min: 45 }];
  const [f] = cumplimiento(plan, [act('2026-12-19T07:00', { deporte: 'piscina', nombre: 'Natación recuperación' })], dia('2026-12-27'));
  assert.equal(f.estado, 'hecho'); assert.equal(f.distinto, true);
});
prueba('plan: lo que sale de la ventana de 14 días se conserva', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'suna-'));
  fs.writeFileSync(path.join(d, 'plan.json'), JSON.stringify({ leido: '20261201', dias: [{ dia: '2026-12-01', nombre: 'Viejo' }, { dia: '2026-12-20', nombre: 'Borrado en Coros' }] }));
  process.env.DATOS = d;
  const { traerPlan } = await import('../sync/coros.mjs');
  await traerPlan({ usar: async () => '' }, Date.parse('2026-12-27T12:00:00Z') / 1000, false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'plan.json'), 'utf8')).dias.map((x) => x.nombre), ['Viejo']);
  fs.rmSync(d, { recursive: true, force: true });
});
prueba('molestia: cuenta la mañana siguiente y el hombro no frena la carrera', () => {
  const d = dia('2026-12-23');
  assert.equal(molestiaSemana([act('2026-12-22T06:00', { molestia: 1, manana: 4 })], d), 4);
  assert.equal(molestiaSemana([act('2026-12-22T06:00', { molestia: 6, zona: 'hombroI' })], d), null);
  assert.equal(porAmanecer([act('2026-12-22T06:00')], d).id, '2026-12-22T06:00');
  assert.equal(porAmanecer([act('2026-12-22T06:00', { manana: 0 })], d), null);
  assert.equal(porAmanecer([act('2026-12-22T06:00', { deporte: 'piscina' })], d), null);
});
const bien = { recuperacion: 60, sueno: 90, carga: 0.1 };
prueba('semáforo: verde, amarillo recorta en tierra, rojo por dolor', () => {
  const p = { deporte: 'bici', min: 90 }; const hoy = dia('2026-12-27');
  assert.equal(semaforo(p, [], bien, hoy).color, 'verde');
  assert.match(semaforo(p, [], { ...bien, carga: 0.9 }, hoy).consejo, /70 min instead of 90/);
  assert.equal(semaforo(p, [act('2026-12-26T06:00', { manana: 5 })], bien, hoy).color, 'rojo');
  assert.equal(semaforo({ deporte: 'piscina', min: 45 }, [], { ...bien, sueno: 40 }, hoy).consejo, 'Do it easy.');
});
prueba('propuesta: sube solo con todo en orden; repite con pico de carga; baja con dolor', () => {
  const hoy = dia('2026-12-27'); const lunes = dia('2026-12-28');
  const acts = ['2026-12-20T07:00', '2026-12-26T07:00'].map((t) => act(t, { deporte: 'bici', duracion: 5400, molestia: 0, manana: 0 }));
  const filas = [...acts.map((a, i) => ({ deporte: 'bici', min: 90, d: c.diaDe(a), estado: 'hecho', actividad: a.id })), { deporte: 'bici', min: 90, d: dia('2027-01-03'), estado: 'proximo' }];
  const notas = new Map(acts.map((a) => [a.id, 95]));
  const ver = (s, x = acts) => propuesta(filas, x, notas, s, lunes, hoy)[0];
  assert.deepEqual([ver(bien).accion, ver(bien).min], ['subir', 100]);
  assert.equal(ver(bien, acts.map((a) => ({ ...a, manana: null }))).accion, 'igual');
  assert.equal(ver({ ...bien, carga: 0.9 }).accion, 'igual');
  assert.deepEqual([ver(bien, acts.map((a) => ({ ...a, manana: 5 }))).accion, ver(bien, acts.map((a) => ({ ...a, manana: 5 }))).min], ['bajar', 70]);
});
prueba('base: sin historial no opina; más tiempo y suave sí; mucha caída no', () => {
  const hoy = dia('2026-12-27'); const lim = [140, 155, 165, 174];
  const de = (atras, seg) => ({ ...act('2026-12-27T06:00'), id: `x${atras}`, inicio: act('2026-12-27T06:00').inicio - atras * 86400, duracion: seg, an: { hz: [0, 0, 0, 0, 0, 0, 0, 0, seg] } });
  const ahora = [de(1, 3600), de(8, 3600), de(15, 3600)];
  assert.equal(an.base(ahora, lim, hoy).veredicto, 'faltan');
  assert.equal(an.base([...ahora, de(30, 3000), de(50, 3000)], lim, hoy).veredicto, 'si');
  assert.equal(an.base([...ahora, de(30, 9000), de(50, 9000)], lim, hoy).veredicto, 'no');
});
prueba('molestia: 0 cuenta y sin registro es null', () => {
  assert.equal(molestiaSemana([act('2026-12-22T06:00', { molestia: 0 })], dia('2026-12-23')), 0);
  assert.equal(molestiaSemana([act('2026-12-22T06:00')], dia('2026-12-23')), null);
});

for (const [n, fn] of casos) { try { await fn(); console.log('ok   ', n); } catch (e) { mal++; console.log('FALLA', n, '\n', e.message); } }
console.log(`${casos.length - mal}/${casos.length}`); process.exitCode = mal ? 1 : 0;
