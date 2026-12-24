// node tests/anual.prueba.mjs   (datos inventados)
import assert from 'node:assert/strict';
import { disponible, resumenAnual, equivalencia } from '../js/anual.js';
import { diaDesdeISO as dia, sumar } from '../js/calculos.js';

globalThis.location ??= { hostname: 'localhost', hash: '', href: 'http://localhost/' }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };   // lo mínimo para cargar la pantalla sin navegador
const { tarjetasDe } = await import('../js/ui/anual.js');

const casos = []; const prueba = (n, fn) => casos.push([n, fn]);
const act = (iso, x = {}) => ({ id: iso, nombre: 'Carrera en Leticia', deporte: 'correr', tz: -300, inicio: Date.parse(`${iso}:00-05:00`) / 1000, duracion: 1800, distancia: 5000, detalle: 1, ...x });

prueba('disponible solo en diciembre, hora local', () => {
  assert.equal(disponible(new Date(2026, 10, 30, 23, 59, 59)), false);
  assert.equal(disponible(new Date(2026, 11, 1, 0, 0, 0)), true);
  assert.equal(disponible(new Date(2026, 11, 31, 23, 59, 59)), true);
  assert.equal(disponible(new Date(2027, 0, 1, 0, 0, 0)), false);
});
prueba('año sin datos', () => { assert.deepEqual(resumenAnual([], 2026), { anio: 2026, vacio: true }); assert.equal(resumenAnual([act('2025-05-01T06:00')], 2026).vacio, true); });
prueba('parcial: solo si arranca después del 31 de enero', () => {
  const h = dia('2026-12-23');
  assert.deepEqual(resumenAnual([act('2026-07-26T08:00')], 2026, h).parcial, { desde: dia('2026-07-26') });
  assert.deepEqual(resumenAnual([act('2026-02-01T08:00')], 2026, h).parcial, { desde: dia('2026-02-01') });
  const r = resumenAnual([act('2026-01-31T08:00')], 2026, h);
  assert.equal(r.parcial, null); assert.equal(r.desde, dia('2026-01-01')); assert.equal(r.diasPosibles, 357);
});
prueba('días: sin registro, descanso, activo y futuro', () => {
  const r = resumenAnual([act('2026-07-26T08:00'), act('2026-07-26T18:00'), act('2026-07-28T08:00')], 2026, dia('2026-07-30'));
  const e = (s) => r.dias[dia(s) - dia('2026-01-01')].estado;
  assert.deepEqual([e('2026-07-25'), e('2026-07-26'), e('2026-07-27'), e('2026-07-31')], ['sin', 'activo', 'descanso', 'futuro']);
  assert.deepEqual(r.semanaTipo[1], { activos: 1, total: 1 }); assert.equal(r.dias.length, 365); assert.equal(r.diasActivos, 2); assert.equal(r.diasPosibles, 5); assert.equal(r.cantidad, 3);
  assert.equal(resumenAnual([act('2024-05-01T08:00')], 2024).dias.length, 366);
});
prueba('día más frecuente: con empate salen todos', () => {
  const r = (...ds) => resumenAnual(ds.map((d) => act(`${d}T08:00`)), 2026, dia('2026-03-31')).diasFuertes;
  assert.deepEqual(r('2026-03-03', '2026-03-10', '2026-03-08'), [1]); assert.deepEqual(r('2026-03-03', '2026-03-10', '2026-03-08', '2026-03-15', '2026-03-16'), [1, 6]);
});
prueba('excluidas y otros años no cuentan; el 31-dic de noche es de este año', () => {
  const r = resumenAnual([act('2026-12-31T23:30'), act('2026-12-30T08:00', { excluida: true }), act('2027-01-01T00:10')], 2026, dia('2027-01-05'));
  assert.equal(r.cantidad, 1); assert.equal(r.hasta, dia('2026-12-31')); assert.equal(r.completo, true);
});
prueba('equivalencia exacta', () => {
  assert.deepEqual(equivalencia(84390 + 1000), { tipo: 'maraton', n: 2, resto: 1000 });
  assert.deepEqual(equivalencia(5000), { tipo: 'pista', n: 12, resto: 200 }); assert.equal(equivalencia(0), null);
});
prueba('reparto suma el total y junta pista con carrera', () => {
  const a = [act('2026-03-01T08:00'), act('2026-03-02T08:00', { deporte: 'pista' }), act('2026-03-03T08:00', { deporte: 'fuerza', distancia: undefined }), act('2026-03-04T08:00', { deporte: 'rarísimo' })];
  const r = resumenAnual(a, 2026, dia('2026-03-04'));
  assert.deepEqual(r.deportes.map((d) => [d.nombre, d.cantidad]), [['Run', 2], ['Strength', 1], ['Other sports', 1]]);
  assert.equal(r.deportes.reduce((s, d) => s + d.tiempo, 0), sumar(a, 'tiempo'));
});
prueba('una marca desmentida por el promedio de una sesión sin analizar no se publica', () => {
  const con = act('2026-08-02T08:00', { distancia: 6000, duracion: 2000, mejores: { '1 km': 280, '5 km': 1600 } });
  const rapida = act('2026-07-26T08:00', { distancia: 21000, duracion: 6300, detalle: undefined, fuente: 'coros' });     // 5:00/km: 5 km en 1500 s
  assert.deepEqual(resumenAnual([con], 2026).marcas[0].marcas.map((m) => m.nombre), ['1 km', '5 km']);
  const g = resumenAnual([rapida, con], 2026).marcas[0];
  assert.deepEqual(g.marcas.map((m) => m.nombre), ['1 km']); assert.equal(g.provisional, true);
});
prueba('perfil: reglas', () => {
  const s = (dep, n, h, mes) => Array.from({ length: n }, (_, i) => act(`2026-${mes}-${String(i + 1).padStart(2, '0')}T${h}:00`, { deporte: dep }));
  assert.equal(resumenAnual([...s('correr', 6, '06', '03'), ...s('piscina', 6, '07', '04'), ...s('bici', 5, '19', '05')], 2026).perfil.titulo, 'Triathlete in the morning');
  assert.equal(resumenAnual(s('correr', 6, '19', '03'), 2026).perfil.titulo, 'Runner at night');
  assert.equal(resumenAnual([...s('correr', 4, '06', '03'), ...s('fuerza', 4, '13', '04'), ...s('padel', 4, '19', '05')], 2026).perfil.titulo, 'Mixed athlete around the clock');
});
prueba('importadas de Strava: su hora ficticia no cuenta y no suman carga ni marcas', () => {
  const s = Array.from({ length: 6 }, (_, i) => act(`2026-02-0${i + 1}T12:00`, { fuente: 'strava', sinHora: true, detalle: undefined, distancia: 3000, duracion: 1200 }));
  const p = resumenAnual(s, 2026, dia('2026-02-08')); assert.equal(p.perfil.titulo, 'Runner every week'); assert.equal(p.perfil.conHora, 0); assert.equal(p.dura, null); assert.deepEqual(p.marcas, []);
  const c = Array.from({ length: 6 }, (_, i) => act(`2026-02-0${i + 1}T06:00`, { fcMedia: 150, mejores: { '1 km': 280 } }));
  assert.deepEqual(resumenAnual([...s, c[0]], 2026).marcas, []);                                                  // 6 de 7 sin detalle: muestra muy pequeña
  const r = resumenAnual([...s, ...c], 2026, dia('2026-02-08')); assert.equal(r.perfil.franjas.tarde, 0); assert.equal(r.perfil.horaFiable, false); assert.equal(r.sinPulso, 6);
  assert.equal(r.marcas[0].provisional, true); assert.equal(r.marcas[0].sinDetalle, 6);
});
prueba('la más exigente ignora un pulso dudoso', () => {
  const r = resumenAnual([act('2026-03-01T06:00', { carga: 300, pulsoDudoso: true }), act('2026-03-02T06:00', { carga: 80 })], 2026);
  assert.equal(r.dura.carga, 80);
});
prueba('ritmo dudoso: cuenta el tiempo, no la distancia ni las marcas', () => {
  const mala = act('2026-03-10T06:00', { ritmoDudoso: true, distancia: 90000, duracion: 3600, mejores: { '1 km': 60 } });
  const r = resumenAnual([mala, act('2026-03-02T06:00', { mejores: { '1 km': 300 } })], 2026);
  assert.equal(r.cantidad, 2); assert.equal(r.tiempo, 5400); assert.equal(r.distancia, 5000); assert.deepEqual(r.distancias, [{ grupo: 'correr', metros: 5000 }]);
  assert.equal(r.deportes[0].distancia, 5000); assert.equal(r.mejorSemana.tiempo, 3600); assert.equal(r.mejorSemana.distancia, 0); assert.equal(r.larga.duracion, 3600); assert.equal(r.larga.distancia, 0);
  assert.equal(r.marcas[0].marcas[0].t, 300); assert.equal(mala.distancia, 90000);
});
prueba('con pulso dudoso tampoco vale la carga estimada; una excluida no aporta nada', () => {
  assert.equal(resumenAnual([act('2026-03-01T06:00', { fcMedia: 190, pulsoDudoso: true })], 2026).dura, null);
  const x = act('2026-03-01T06:00', { excluida: 'prueba', duracion: 9999, distancia: 99999, carga: 999, mejores: { '1 km': 100 } });
  const r = resumenAnual([x, act('2026-03-02T06:00', { carga: 50, mejores: { '1 km': 300 } })], 2026);
  assert.deepEqual([r.cantidad, r.distancia, r.diasActivos, r.dura.carga, r.larga.duracion, r.marcas[0].marcas[0].t], [1, 5000, 1, 50, 1800, 300]);
});
prueba('nada que ubique: ni nombres, ni coordenadas, ni horas', () => {
  const t = JSON.stringify(resumenAnual([act('2026-03-01T06:41', { punto: [4.61, -74.08], linea: 'abc' })], 2026));
  assert.ok(!/Leticia|4\.61|74\.08|abc|inicio/.test(t));
});
prueba('mejor semana y racha', () => {
  const r = resumenAnual([act('2026-12-01T06:00'), act('2026-12-08T06:00'), act('2026-12-10T06:00')], 2026, dia('2026-12-31'));
  assert.equal(r.racha.mejor, 2); assert.equal(r.racha.viva, false); assert.equal(r.mejorSemana.lunes, dia('2026-12-07')); assert.equal(r.mejorSemana.cantidad, 2);
  assert.equal(r.semanas.length, 5); assert.equal(r.semanasActivas, 2);
});
prueba('marcas: una tarjeta por deporte, la de carrera antes de la de natación', () => {
  const corre = act('2026-03-01T06:00', { distancia: 43000, duracion: 16000, mejores: { '10 km': 3000, '21,1 km': 6600, '42,2 km': 14000 } }); const nada = act('2026-03-02T06:00', { deporte: 'piscina', distancia: 1500, duracion: 2400, mejores: { '100 m': 120 } });
  const bici = act('2026-03-03T06:00', { deporte: 'bici', distancia: 21000, duracion: 4000, mejores: { '20 km': 3000 } });
  const ids = (xs) => tarjetasDe(resumenAnual(xs, 2026, dia('2026-03-31'))).map((t) => t.id); const marcas = (xs) => ids(xs).filter((i) => i.startsWith('marcas'));
  assert.deepEqual(marcas([corre, nada]), ['marcas-correr', 'marcas-nadar']); assert.deepEqual(marcas([nada]), ['marcas-nadar']); assert.deepEqual(marcas([bici]), ['marcas-bici']); assert.deepEqual(marcas([act('2026-03-04T06:00')]), []);
  const todas = ids([corre, nada, bici]); assert.equal(new Set(todas).size, todas.length);
});
prueba('marcas: distancias con nombre propio y sin avisos ni nombres de sesión', () => {
  const r = resumenAnual([act('2026-03-01T06:00', { distancia: 43000, duracion: 16000, mejores: { '10 km': 3000, '21,1 km': 6600, '42,2 km': 14000 } })], 2026, dia('2026-03-31'));
  const alt = tarjetasDe(r).find((t) => t.id === 'marcas-correr').alt(r);
  assert.match(alt, /10 km in 50:00.*Half marathon in 1:50:00.*Marathon in 3:53:20/); assert.doesNotMatch(alt, /provisional|detail|Leticia|21[.,]1|42[.,]2/i); assert.equal(r.marcas[0].marcas[1].nombre, '21,1 km');
});
prueba('perfil: con empate nombra los días sin que parezca una suma', () => {
  const r = resumenAnual(['03', '08', '10', '15', '17'].map((d) => act(`2026-03-${d}T12:00`, { sinHora: true })).concat(act('2026-03-22T12:00', { sinHora: true })), 2026, dia('2026-03-23'));
  assert.match(tarjetasDe(r).find((t) => t.id === 'perfil').alt(r), /Tuesdays and Sundays\. My most frequent days: 3 .*each/);
});

let mal = 0;
for (const [n, fn] of casos) { try { await fn(); console.log('ok   ', n); } catch (e) { mal++; console.log('FALLA', n, '\n', e.message); } }
console.log(`${casos.length - mal}/${casos.length}`); process.exitCode = mal ? 1 : 0;
