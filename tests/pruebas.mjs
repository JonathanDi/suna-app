// node tests/pruebas.mjs   (datos inventados; no usa información personal)
import assert from 'node:assert/strict';
import * as c from '../js/calculos.js';
import { analizarLargos, codificar, decodificar, simplificar } from '../js/procesar.js';
import { leerLista, leerPulso, leerResumen } from '../sync/textos.mjs';
import { nombreBonito } from '../js/deportes.js';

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
  assert.equal(l[0].distancia, 950); assert.equal(l[0].nombre, 'Natación'); assert.equal(l[1].duracion, 6670); assert.equal(l[1].distancia, 21430);
  assert.equal(l[1].nombre, 'Carrera en Cali'); assert.deepEqual(l[1].punto, [3.4, -76.5]);
});
prueba('lee el resumen de Coros sin confundir aeróbico y anaeróbico', () => {
  const r = leerResumen('"Training Load: 107\\nAerobic TE: 2.8\\nAnaerobic TE: 1.6\\nTraining Focus: Threshold"');
  assert.deepEqual(r, { carga: 107, te: 2.8, teAnaerobico: 1.6, enfoque: 'Umbral' });
});
prueba('lee el pulso por minuto con zona horaria', () => {
  const m = leerPulso('"Heart rate 2026-12-23 (UTC-05:00), 1-minute\\n00:00 60 - 62\\n07:00 120 110/114 90+15"');
  assert.equal(m.get(Date.parse('2026-12-23T07:00:00-05:00') / 1000), 120); assert.equal(m.get(Date.parse('2026-12-23T07:01:00-05:00') / 1000), 112);
  assert.equal(m.get(Date.parse('2026-12-23T07:02:00-05:00') / 1000), 90); assert.equal(m.size, 5);
});
prueba('nombres', () => { assert.equal(nombreBonito('TÉCNICA DE CARRERA', 'correr'), 'Técnica de carrera'); assert.equal(nombreBonito('Bogotá Bike de Estrada', 'bici'), 'Bici en Bogotá'); });

let mal = 0;
for (const [n, fn] of casos) { try { await fn(); console.log('ok   ', n); } catch (e) { mal++; console.log('FALLA', n, '\n', e.message); } }
console.log(`${casos.length - mal}/${casos.length}`); process.exitCode = mal ? 1 : 0;
