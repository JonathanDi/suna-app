// Prueba de extremo a extremo de sync/coros.mjs contra un Coros y un git simulados. Necesita un .fit de muestra:
//   node tests/coros.prueba.mjs ruta/a/una.fit
import assert from 'node:assert/strict'; import crypto from 'node:crypto'; import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { leerFit } from '../js/fit.js';
const FIT = fs.readFileSync(process.argv[2]); const ini = leerFit(FIT).sesion[0].inicio; const aqui = path.dirname(fileURLToPath(import.meta.url));
const S = { refresh: 'r1', polls: 0, usos: [], limite: false, revocado: false, n: 3 };
const lista = () => `Sport Records — x (${S.n} records)\n===\n${Array.from({ length: S.n }, (_, i) => `\n${i + 1}. Outdoor Run — 2026-12-13\n   Location: Bogotá Run\n   Time Window: startTimestamp=${ini - i * 86400} | endTimestamp=${ini + 2000 - i * 86400}\n   Duration: 30:00 | Distance: 5.00 km\n   Average Pace: 6:00 /km | Avg HR: 150 bpm | Calories: 400 kcal\n   LabelId: ${100 + i} | SportType: 100\n`).join('')}`;
const srv = http.createServer(async (q, r) => {
  let b = ''; for await (const x of q) b += x; const j = (o, c = 200, h = {}) => { r.writeHead(c, { 'content-type': 'application/json', ...h }); r.end(JSON.stringify(o)); };
  const f = new URLSearchParams(b);
  if (q.url === '/connect/register') return j({ client_id: 'cli' }, 201);
  if (q.url === '/oauth2/token') {
    if (f.get('grant_type') === 'authorization_code') return f.get('code') === 'bueno' && crypto.createHash('sha256').update(f.get('code_verifier')).digest('base64url') === S.reto ? j({ access_token: 'a', refresh_token: S.refresh }) : j({ error: 'invalid_grant' }, 400);
    if (S.revocado || f.get('refresh_token') !== S.refresh) return j({ error: 'invalid_grant' }, 400);
    S.refresh += 'x'; return j({ access_token: 'a', refresh_token: S.refresh });
  }
  if (q.url.endsWith('.fit')) { r.writeHead(200); return r.end(FIT); }
  const m = JSON.parse(b); if (q.headers.authorization !== 'Bearer a') return j({}, 401);
  if (m.method === 'initialize') return j({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18' } }, 200, { 'mcp-session-id': 's1' });
  if (!m.id) { r.writeHead(202); return r.end(); }
  assert.equal(q.headers['mcp-session-id'], 's1'); const { name, arguments: a } = m.params; S.usos.push(name);
  const t = { queryTrainingSchedule: () => S.agenda || 'Training Schedule\n====\n\n2026-12-24\nNatación suave 45 min\nStandalone workout\nidInPlan: 7\nEstimated Time: 45:00\n\n2026-12-26\nTrote base\nPlan ID: 99\nidInPlan: 3\nDistance: 6.44 km\nEstimated Time: 47:00\nLoad: 59 TL', queryDailyHealthData: () => S.reposo || 'Daily Health Data', querySleepOverview: () => S.sueno || 'Sleep Overview', querySleepHrv: () => S.vfc || 'Sleep HRV', queryScheduledWorkoutDetails: () => 'Detail\nCourse JSON: {"courseDescription":"DRILL: patada de lado"}', queryTrainingPlanDetails: () => `Day 12 - ${S.dia || '2026-12-26'}\nCourse 1\nCourse JSON: {"courseName":"Trote base","courseDescription":"${S.nota || 'Suave'}"}`, querySportRecords: lista, queryActivityFitFileDownloadUrls: () => `1. x.fit\n   http://127.0.0.1:${srv.address().port}/x.fit`.replace('http:', 'https:'), queryHeartRateTimeSeries: () => `Heart rate 2026-12-13 (UTC-05:00)\n10:00 ${Array(60).fill(151).join(' ')}`, queryActivitySummary: () => 'Training Load: 80\nAerobic TE: 2.5' }[name](a);
  const lim = S.limite && name === 'queryActivityFitFileDownloadUrls';
  r.writeHead(200, { 'content-type': 'text/event-stream' }); r.end(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { isError: lim || (S.sinSueno && name.startsWith('querySleep')), content: [{ type: 'text', text: lim ? 'daily FIT limit exceeded' : JSON.stringify(t) }] } })}\n\n`);
}).listen(0, '127.0.0.1');
await new Promise((ok) => { srv.on('listening', ok); });
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'suna-')); const g = (d, ...a) => execFileSync('git', a, { cwd: d, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
g(T, 'init', '-q', '--bare', '-b', 'main', 'r.git'); g(T, 'clone', '-q', 'r.git', 'd'); const D = path.join(T, 'd'); for (const [k, v] of [['user.name', 'p'], ['user.email', 'p@p.test'], ['core.autocrlf', 'false']]) g(D, 'config', k, v);
fs.writeFileSync(path.join(D, 'LEEME.md'), 'x'); g(D, 'checkout', '-q', '-B', 'main'); g(D, 'add', '.'); g(D, 'commit', '-qm', 'i'); g(D, 'push', '-qu', 'origin', 'main');
const correr = (orden, env = {}) => new Promise((ok) => { const p = spawn(process.execPath, ['--import', `data:text/javascript,const f=globalThis.fetch;globalThis.fetch=(u,o)=>f(String(u).replace('https://127.0.0.1','http://127.0.0.1'),o)`, path.join(aqui, '../sync/coros.mjs'), orden], { env: { ...process.env, COROS_URL: `http://127.0.0.1:${srv.address().port}`, DATOS: D, SUNA_CLAVE: 'k'.repeat(40), ...env } }); let s = ''; p.stdout.on('data', (x) => { s += x; }); p.stderr.on('data', (x) => { s += x; }); p.on('close', (c) => ok({ c, s })); });
const J = (n) => JSON.parse(g(D, 'show', `origin/main:${n}`));
try {
  let r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); assert.match(r.s, /isn’t connected yet/); console.log('ok    sin conectar no falla');
  r = await correr('conectar'); assert.equal(r.c, 0, r.s); const u = new URL(J('estado.json').enlace); S.reto = u.searchParams.get('code_challenge'); const ESTADO = u.searchParams.get('state');
  r = await correr('canjear', { CODIGO: 'bueno', ESTADO: 'otra' }); assert.equal(r.c, 1); assert.equal(J('estado.json').conexion, 'desconectada'); console.log('ok    rechaza una autorización ajena');
  r = await correr('canjear', { CODIGO: 'bueno', ESTADO, FIT_POR_CORRIDA: '2' }); assert.equal(r.c, 0, r.s); assert.throws(() => g(D, 'show', 'origin/main:coros-pendiente.enc')); let a = J('actividades.json').items; assert.equal(a.length, 3); assert.equal(a.filter((x) => x.detalle).length, 2); assert.equal(a[0].carga, 80); assert.equal(J('estado.json').faltan, 1); assert.equal(J('estado.json').enlace, undefined);
  assert.ok(J(`series/${a[0].id}.json`).fc.some((x) => x === 151)); assert.match(g(D, 'log', '--format=%s', 'origin/main'), /waiting for authorization/); console.log('ok    conecta por enlace, guarda y respeta el tope');
  assert.ok(!g(D, 'show', 'origin/main:coros-credencial.enc').includes('refresh')); console.log('ok    credencial cifrada');
  S.n = 4; const otro = path.join(T, 'e'); g(T, 'clone', '-q', 'r.git', 'e'); g(otro, 'config', 'user.name', 'q'); g(otro, 'config', 'user.email', 'q@q.test'); fs.writeFileSync(path.join(otro, 'cuaderno.json'), '{}'); g(otro, 'add', '.'); g(otro, 'commit', '-qm', 'cuaderno'); g(otro, 'push', '-q');
  r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); a = J('actividades.json').items; assert.equal(a.length, 4); assert.ok(a.every((x) => x.detalle)); J('cuaderno.json'); console.log('ok    trae lo nuevo, rota la credencial y convive con cambios de la app');
  r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); assert.equal(J('actividades.json').items.length, 4); console.log('ok    repetir no duplica');
  const pl = J('plan.json').dias; assert.deepEqual(pl.map((x) => [x.deporte, x.desc, x.min, x.n]), [['piscina', 'DRILL: patada de lado', 45, undefined], ['correr', 'Suave', 47, undefined]]); assert.ok(S.usos.filter((x) => x === 'queryTrainingPlanDetails').length === 1); console.log('ok    trae el plan con su descripción y no vuelve a pedirla el mismo día');
  S.n = 6; S.limite = true; r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); assert.equal(J('estado.json').faltan, 2); assert.ok(J('actividades.json').items.every((x) => !x.intentos)); console.log('ok    límite diario: queda pendiente sin perder intentos');
  assert.equal(J('actividades.json').items.filter((x) => x.detalle && x.fcMedia && !x.an?.hz).length, 0); console.log('ok    ninguna sesión detallada queda sin su pulso');
  // Un cambio que solo toca una actividad ya guardada (aquí, quitarle el pulso) tiene que llegar al archivo
  { const otra = path.join(T, 'f'); g(T, 'clone', '-q', 'r.git', 'f'); g(otra, 'config', 'user.name', 'z'); g(otra, 'config', 'user.email', 'z@z.test'); const doc = JSON.parse(fs.readFileSync(path.join(otra, 'actividades.json'), 'utf8')); const x = doc.items.find((q) => q.detalle); delete x.an; fs.writeFileSync(path.join(otra, 'actividades.json'), JSON.stringify(doc)); g(otra, 'commit', '-qam', 'sin pulso'); g(otra, 'push', '-q');
    r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); assert.match(r.s, /Heart rate recovered in 1/); assert.equal(J('actividades.json').items.find((q) => q.id === x.id).pulso, 1); console.log('ok    el pulso recuperado queda guardado'); }
  S.n = 7; S.limite = false; r = await correr('sincronizar', { HISTORIAL_POR_DIA: '0' }); assert.equal(r.c, 0, r.s); assert.ok(J('actividades.json').items.some((x) => !x.detalle)); console.log('ok    sin cupo de historial, lo viejo espera');
  // Mover un entreno y editar su descripción en Coros tiene que verse en la siguiente sincronización
  S.agenda = 'Training Schedule\n====\n\n2026-12-28\nTrote base\nPlan ID: 99\nidInPlan: 3\nEstimated Time: 30:00'; S.dia = '2026-12-28'; S.nota = 'Más corto';
  r = await correr('sincronizar', { GITHUB_EVENT_NAME: 'workflow_dispatch' }); assert.equal(r.c, 0, r.s);
  assert.deepEqual(J('plan.json').dias.map((x) => [x.dia, x.nombre, x.desc, x.min]), [['2026-12-28', 'Trote base', 'Más corto', 30]]); console.log('ok    mover, borrar o editar en Coros actualiza el plan');
  // Sueño: llega al repositorio, un fallo no frena las actividades y una respuesta vacía no borra noches (datos inventados)
  S.sueno = 'Sleep Overview\n====\n\n2026-12-20\nSleep Score: 80\nMain Sleep (asleep): 7h 5min\nDeep Sleep Ratio: 20%\nREM Ratio: 22%\nMain Sleep Window: 2026-12-19 23:00 - 2026-12-20 06:10\n\n2026-12-21\nSleep detail for this day is not available yet.';
  S.vfc = 'HRV Assessment\n====\n\n2026-12-20:\n  HRV Avg: 50 ms — Normal\n  Normal Range: 40 - 60 ms\n\nSleep HRV Time Series\n2026-12-20:\n  timestamp=1, hrv=99 ms';
  r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); assert.match(r.s, /Sleep: 1 nights/);
  const noche = { min: 425, p: 80, prof: 20, rem: 22, ini: '23:00', fin: '06:10', hrv: 50, lo: 40, hi: 60 };
  assert.deepEqual(J('sueno.json').dias['2026-12-20'], noche);
  S.sueno = 'No sleep overview data found.'; S.vfc = ''; r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); assert.deepEqual(J('sueno.json').dias['2026-12-20'], noche);
  S.sinSueno = true; r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); assert.match(r.s, /Sleep not available|Sleep unavailable/); assert.match(r.s, /Done:/); S.sinSueno = false;
  console.log('ok    el sueño se guarda, no se borra y si falla no frena lo demás');
  // Pulso en reposo: un sueno.json ya completo pero sin él recibe el historial, y "No data" no cuenta
  S.reposo = 'Daily Health Data\n\n--- 20261220 ---\nTest RHR: 50 bpm\n\n--- 20261219 ---\nTest RHR: No data';
  S.usos.length = 0; r = await correr('sincronizar'); assert.equal(r.c, 0, r.s); assert.equal(J('sueno.json').dias['2026-12-20'].fcr, 50); assert.equal(J('sueno.json').dias['2026-12-19'], undefined); assert.equal(J('sueno.json').reposo, true);
  console.log('ok    el pulso en reposo llega también a un sueño ya completo');
  S.revocado = true; r = await correr('sincronizar'); assert.equal(r.c, 1); assert.equal(J('estado.json').conexion, 'desconectada'); assert.equal(J('actividades.json').items.length, 7); console.log('ok    acceso revocado: avisa y conserva los datos');
} finally { srv.close(); fs.rmSync(T, { recursive: true, force: true }); }
