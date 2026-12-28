// Sincroniza Coros → repositorio privado de datos. Corre en GitHub Actions (Node 22), dentro del repo de datos.
//   node coros.mjs conectar       publica en estado.json el enlace para autorizar
//   node coros.mjs canjear        cambia el código (CODIGO, ESTADO) que devolvió Coros por la credencial, y sincroniza
//   node coros.mjs sincronizar    trae lo nuevo
// Variables: SUNA_CLAVE (secreto con el que se cifra la credencial), DATOS (carpeta del repo de datos).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { leerFit } from '../js/fit.js';
import { procesarFit } from '../js/procesar.js';
import { reprocesar, rehacer } from './reprocesar.mjs';
import { leerLista, leerPulso, leerResumen, unir, leerAgenda, leerDescripcion, leerDiasPlan, leerSueno, leerVfc, leerReposo } from './textos.mjs';
import { enIngles } from '../js/deportes.js';

const BASE = process.env.COROS_URL || 'https://mcpus.coros.com';
const DATOS = process.env.DATOS || '.';
const CON_GIT = process.env.SIN_GIT !== '1';
const REGRESO = process.env.REGRESO || 'https://jonathandi.github.io/suna-app/';
const FIT_POR_CORRIDA = Number(process.env.FIT_POR_CORRIDA || 40);   // Coros permite 50 archivos al día
const FIT_POR_DIA = 45;
const HISTORIAL_POR_DIA = Number(process.env.HISTORIAL_POR_DIA || 35);   // el resto del cupo queda para los entrenos que vayan llegando
const f = (n) => path.join(DATOS, n);
const leerJson = (n, def) => { try { return JSON.parse(fs.readFileSync(f(n), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return def; throw e; } };
const escribir = (n, x) => { fs.mkdirSync(path.dirname(f(n)), { recursive: true }); fs.writeFileSync(f(n), typeof x === 'string' || Buffer.isBuffer(x) ? x : JSON.stringify(x)); };
const dormir = (s) => new Promise((r) => { setTimeout(r, s * 1000); });

// ───────── Credencial cifrada (AES-256-GCM) ─────────
function clave() {
  if (!process.env.SUNA_CLAVE || process.env.SUNA_CLAVE.length < 32) throw new Error('Missing SUNA_CLAVE secret (at least 32 characters).');
  return crypto.createHash('sha256').update(process.env.SUNA_CLAVE).digest();
}
const CREDENCIAL = 'coros-credencial.enc'; const PENDIENTE = 'coros-pendiente.enc';
function cifrar(archivo, c) {
  const iv = crypto.randomBytes(12); const x = crypto.createCipheriv('aes-256-gcm', clave(), iv);
  const d = Buffer.concat([x.update(JSON.stringify(c), 'utf8'), x.final()]);
  escribir(archivo, Buffer.concat([iv, x.getAuthTag(), d]).toString('base64'));
}
function descifrar(archivo) {
  if (!fs.existsSync(f(archivo))) return null;
  const b = Buffer.from(fs.readFileSync(f(archivo), 'utf8'), 'base64');
  const x = crypto.createDecipheriv('aes-256-gcm', clave(), b.subarray(0, 12)); x.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([x.update(b.subarray(28)), x.final()]).toString('utf8'));
}

// ───────── Git ─────────
function subir(mensaje) {
  if (!CON_GIT) return;
  const git = (...a) => execFileSync('git', a, { cwd: DATOS, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
  git('add', '-A', '--', 'actividades.json', 'estado.json', 'series', 'originales', ...['plan.json', 'sueno.json', CREDENCIAL, PENDIENTE].filter((n) => fs.existsSync(f(n)) || git('ls-files', n).trim()));
  if (!git('diff', '--cached', '--name-only').trim()) return;
  git('commit', '-q', '-m', mensaje);
  for (let i = 1; ; i++) {
    try { git('pull', '-q', '--rebase'); git('push', '-q'); return; } catch (e) { if (i >= 4) throw e; }
  }
}
function estado(cambios) {
  for (const d of ['series', 'originales']) fs.mkdirSync(f(d), { recursive: true });
  if (!fs.existsSync(f('actividades.json'))) escribir('actividades.json', { app: 'suna', items: [] });
  const e = { ...leerJson('estado.json', {}), ...cambios };
  for (const k of Object.keys(e)) if (e[k] == null) delete e[k];
  escribir('estado.json', e);
  return e;
}

// ───────── OAuth ─────────
async function pedir(url, op = {}) {
  for (let i = 1; ; i++) {
    let r;
    try { r = await fetch(url, { ...op, signal: AbortSignal.timeout(45000) }); } catch (e) { if (i >= 3) throw e; await dormir(i * 3); continue; }
    if ((r.status === 429 || r.status >= 500) && i < 3) { await dormir(i * 5); continue; }
    return r;
  }
}
const formulario = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });

// Coros solo da a las apps registradas el flujo con regreso a una página (authorization_code + PKCE).
// El verificador nunca sale del repositorio privado (va cifrado), así que el código que vuelve por la URL no sirve por sí solo.
const ALCANCE = 'openid mcp.tools offline_access';
async function conectar() {
  const reg = await pedir(`${BASE}/connect/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_name: 'Suna', redirect_uris: [REGRESO], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], scope: ALCANCE }),
  });
  if (!reg.ok) throw new Error(`Coros rejected the app registration (${reg.status}): ${(await reg.text()).slice(0, 200)}`);
  const { client_id: cliente } = await reg.json();
  const verificador = crypto.randomBytes(48).toString('base64url'); const marca = crypto.randomBytes(18).toString('base64url');
  const vence = Date.now() + 60 * 60000;
  cifrar(PENDIENTE, { cliente, verificador, marca, vence });
  const enlace = `${BASE}/oauth2/authorize?${new URLSearchParams({ client_id: cliente, response_type: 'code', redirect_uri: REGRESO, scope: ALCANCE, state: marca, code_challenge: crypto.createHash('sha256').update(verificador).digest('base64url'), code_challenge_method: 'S256', resource: `${BASE}/mcp` })}`;
  estado({ conexion: 'esperando', enlace, vence, error: null });
  subir('coros: waiting for authorization');
  console.log('Authorization link published in estado.json.');
}
async function canjear() {
  const p = descifrar(PENDIENTE);
  if (!p || p.vence < Date.now()) throw new Error('The link expired. Tap "Connect Coros" again.');
  if (!process.env.CODIGO || process.env.ESTADO !== p.marca) throw new Error('The authorization doesn’t match the latest link. Tap "Connect Coros" again.');
  const r = await pedir(`${BASE}/oauth2/token`, formulario({ grant_type: 'authorization_code', code: process.env.CODIGO, redirect_uri: REGRESO, client_id: p.cliente, code_verifier: p.verificador, resource: `${BASE}/mcp` }));
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`Coros rejected the authorization (${j.error || r.status}). Tap "Connect Coros" again.`);
  if (!j.refresh_token) throw new Error('Coros authorized but gave no refresh permission: automatic sync couldn’t continue.');
  cifrar(CREDENCIAL, { cliente: p.cliente, refresh: j.refresh_token });
  fs.rmSync(f(PENDIENTE));
  estado({ conexion: 'activa', enlace: null, vence: null, error: null });
  subir('coros: connected');
  return j.access_token;
}

async function acceso() {
  const c = descifrar(CREDENCIAL);
  if (!c) return null;
  const r = await pedir(`${BASE}/oauth2/token`, formulario({ grant_type: 'refresh_token', refresh_token: c.refresh, client_id: c.cliente }));
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    if (r.status === 400 || r.status === 401) { const e = new Error('Coros needs you to authorize again. Tap "Connect Coros" in the app.'); e.reconectar = true; throw e; }
    throw new Error(`Coros didn’t renew access (${r.status}).`);
  }
  // Si Coros rota la credencial, hay que guardarla y subirla YA: la anterior deja de servir.
  if (j.refresh_token && j.refresh_token !== c.refresh) { cifrar(CREDENCIAL, { ...c, refresh: j.refresh_token }); subir('coros: credential renewed'); }
  return j.access_token;
}

// ───────── Cliente MCP (HTTP) ─────────
class Coros {
  constructor(token) { this.token = token; this.n = 0; }

  async rpc(method, params, aviso = false) {
    const r = await pedir(`${BASE}/mcp`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
        ...(this.sesion ? { 'Mcp-Session-Id': this.sesion } : {}), ...(this.version ? { 'MCP-Protocol-Version': this.version } : {}),
      },
      body: JSON.stringify({ jsonrpc: '2.0', method, params, ...(aviso ? {} : { id: ++this.n }) }),
    });
    this.sesion = r.headers.get('mcp-session-id') || this.sesion;
    const cuerpo = await r.text();
    if (!r.ok) throw new Error(`Coros returned ${r.status} for ${params?.name || method}`);
    if (aviso) return null;
    const msgs = (r.headers.get('content-type') || '').includes('event-stream')
      ? cuerpo.split(/\r?\n\r?\n/).map((e) => e.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('')).filter(Boolean).map((x) => JSON.parse(x))
      : [JSON.parse(cuerpo)];
    const m = msgs.find((x) => x.id === this.n);
    if (!m) throw new Error('Empty response from Coros.');
    if (m.error) throw new Error(`Coros: ${m.error.message}`);
    return m.result;
  }

  async iniciar() {
    const r = await this.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'suna', version: '1.0' } });
    this.version = r.protocolVersion;
    await this.rpc('notifications/initialized', {}, true);
  }

  async usar(name, args) {
    const r = await this.rpc('tools/call', { name, arguments: args });
    const t = (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    if (r.isError) throw new Error(`${name}: ${t.slice(0, 200)}`);
    return t;
  }
}

const aaaammdd = (s, tz = -300) => new Date((s + tz * 60) * 1000).toISOString().slice(0, 10).replace(/-/g, '');

/**
 * Entrenamientos programados (14 días atrás y 14 adelante) con su descripción → plan.json.
 * La lista se vuelve a leer entera en cada corrida, así que mover o borrar un entreno en Coros se ve enseguida.
 * Las descripciones se vuelven a pedir cuando la corrida la pidió la persona (abrir la app o tocar el botón),
 * una vez al día, y siempre las de hoy y mañana; en las demás corridas programadas se reutilizan.
 */
export async function traerPlan(c, ahora = Date.now() / 1000, todo = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
  const agenda = leerAgenda(await c.usar('queryTrainingSchedule', { startDate: aaaammdd(ahora - 14 * 86400), endDate: aaaammdd(ahora + 14 * 86400) }));
  const previo = leerJson('plan.json', { dias: [] }); const hoy = aaaammdd(ahora);
  const sabidas = new Map(previo.leido === hoy ? previo.dias.map((x) => [`${x.dia}|${x.nombre}`, x.desc]) : []);
  const planes = new Map();
  for (const x of agenda) {
    const k = `${x.dia}|${x.nombre}`;
    const cerca = [aaaammdd(ahora), aaaammdd(ahora + 86400)].includes(x.dia.replace(/-/g, ''));
    if (!todo && !cerca && sabidas.has(k)) x.desc = sabidas.get(k);
    else if (x.plan) {
      // Una ventana del plan cubre 28 días: con la de inicio alcanza para todo el rango.
      if (!planes.has(x.plan)) planes.set(x.plan, leerDiasPlan(await c.usar('queryTrainingPlanDetails', { planId: x.plan, startDay: aaaammdd(ahora - 14 * 86400), endDay: aaaammdd(ahora + 13 * 86400) })));
      x.desc = planes.get(x.plan).get(k) || '';
    } else x.desc = leerDescripcion(await c.usar('queryScheduledWorkoutDetails', { date: x.dia.replace(/-/g, ''), idInPlan: x.n }));
    delete x.n; delete x.plan;
  }
  // Lo que ya salió de la ventana se conserva: sin el plan de ese día no hay con qué calificar el entrenamiento
  const desde = aaaammdd(ahora - 14 * 86400);
  const dias = [...previo.dias.filter((x) => x.dia.replace(/-/g, '') < desde), ...agenda];
  if (JSON.stringify(dias) !== JSON.stringify(previo.dias) || previo.leido !== hoy) escribir('plan.json', { leido: hoy, dias });
  return agenda.length;
}

/**
 * Sueño y VFC de cada noche → sueno.json (dato de salud: solo en el repositorio privado).
 * La primera vez trae el historial desde SUENO_DESDE; después relee los últimos 10 días. Una noche guardada nunca se borra.
 */
export async function traerSueno(c, ahora = Date.now() / 1000) {
  const doc = leerJson('sueno.json', { dias: {} }); const antes = JSON.stringify(doc);
  const desde = doc.completo ? ahora - 10 * 86400 : Date.parse(process.env.SUENO_DESDE || '2025-01-01') / 1000;
  const juntar = (nuevas) => { for (const [d, x] of Object.entries(nuevas)) doc.dias[d] = { ...doc.dias[d], ...x }; };
  for (let t = desde; t <= ahora; t += 90 * 86400) juntar(leerSueno(await c.usar('querySleepOverview', { startDate: aaaammdd(t), endDate: aaaammdd(Math.min(ahora, t + 89 * 86400)) })));
  // La VFC solo se pide donde hay noches, en tramos de 21 días
  const primera = Object.keys(doc.dias).sort()[0];
  if (primera) for (let t = Math.max(desde, Date.parse(primera) / 1000 + 43200); t <= ahora; t += 21 * 86400) juntar(leerVfc(await c.usar('querySleepHrv', { startDate: aaaammdd(t), endDate: aaaammdd(Math.min(ahora, t + 20 * 86400)) })));
  if (primera) doc.completo = true;
  // Pulso en reposo, con su propia marca: un sueno.json ya completo también recibe su historial. Si falla, el sueño se guarda igual.
  if (primera) {
    try {
      for (let t = doc.reposo ? ahora - 10 * 86400 : Date.parse(primera) / 1000 + 43200; t <= ahora; t += 21 * 86400) juntar(leerReposo(await c.usar('queryDailyHealthData', { metrics: 'heartRate', startDate: aaaammdd(t), endDate: aaaammdd(Math.min(ahora, t + 20 * 86400)) })));
      doc.reposo = true;
    } catch (e) { console.log(`Resting heart rate unavailable: ${e.message}`); }
  }
  doc.dias = Object.fromEntries(Object.entries(doc.dias).sort());
  if (JSON.stringify(doc) !== antes) escribir('sueno.json', doc);
  return Object.values(doc.dias).filter((x) => x.min).length;
}

/**
 * El pulso de piscina no viene en el FIT: Coros lo da aparte, por minuto, y a veces no está cuando se baja el archivo.
 * Se vuelve a pedir para las sesiones que quedaron sin él (no gasta cupo de FIT), hasta 3 veces cada una.
 */
export async function rellenarPulso(c, items, maximo = 12) {
  const falta = items.filter((a) => a.fuente === 'coros' && a.detalle && a.fcMedia && !a.an?.hz && (a.sinPulso || 0) < 3).sort((x, y) => y.inicio - x.inicio).slice(0, maximo);
  const dias = new Map(); let n = 0;
  for (const a of falta) {
    const fit = f(`originales/${a.id}.fit`); const ser = f(`series/${a.id}.json`);
    if (!fs.existsSync(fit) || !fs.existsSync(ser)) continue;
    const pulso = new Map();
    for (const dia of new Set([aaaammdd(a.inicio), aaaammdd(a.inicio + (a.total || a.duracion))])) {
      if (!dias.has(dia)) dias.set(dia, leerPulso(await c.usar('queryHeartRateTimeSeries', { startDate: dia, endDate: dia })));
      for (const [k, v] of dias.get(dia)) pulso.set(k, v);
    }
    const hay = [...pulso.keys()].some((k) => k >= a.inicio - 60 && k <= a.inicio + (a.total || a.duracion));
    if (hay) rehacer(a, fit, ser, pulso);
    if (a.an?.hz) { a.pulso = (a.pulso || 0) + 1; delete a.sinPulso; n++; } else a.sinPulso = (a.sinPulso || 0) + 1;
  }
  return n;
}

export async function sincronizar(token) {
  const doc = leerJson('actividades.json', { app: 'suna', items: [] });
  const est = leerJson('estado.json', {});
  const porId = new Map(doc.items.map((a) => [a.id, a]));
  // Los objetos se modifican en su sitio: para saber si hay que escribir se compara con lo que había al leer
  let escrito = JSON.stringify(doc.items);
  const re = reprocesar([...porId.values()], DATOS); if (re) console.log(`Recalculated ${re} with the new version.`);
  const c = new Coros(token); await c.iniciar();

  // 1. Lista. La primera vez, todo; después, desde 30 días atrás (por si se subió algo tarde).
  const ahora = Date.now() / 1000;
  const desde = est.listaCompleta ? aaaammdd(ahora - 30 * 86400) : '20150101';
  const crudo = await c.usar('querySportRecords', { startDate: desde, endDate: aaaammdd(ahora + 86400), limit: 3000 });
  const lista = leerLista(crudo);
  const anunciadas = Number(crudo.match(/\((\d+) records\)/)?.[1] ?? lista.length);
  if (anunciadas !== lista.length) throw new Error(`Coros announced ${anunciadas} activities but ${lista.length} were read: the format changed.`);
  let nuevas = 0;
  for (const a of lista) {
    const previa = porId.get(a.id);
    if (!previa) { porId.set(a.id, a); nuevas++; } else if (previa.nombre !== a.nombre && enIngles(previa.nombre) !== a.nombre) previa.nombre = a.nombre;   // un nombre guardado en español no se traduce
  }
  const guardar = (msg) => {
    const items = [...porId.values()].sort((x, y) => y.inicio - x.inicio);
    const nuevo = JSON.stringify(items);
    if (nuevo !== escrito) { escrito = nuevo; escribir('actividades.json', { app: 'suna', v: 1, actualizado: new Date().toISOString(), items }); }
    subir(msg);
  };
  estado({ listaCompleta: true });
  guardar(`coros: ${nuevas} new activity(ies)`);

  // El plan es un extra: si Coros no lo entrega, las actividades se siguen sincronizando.
  try { console.log(`Plan: ${await traerPlan(c, ahora)} planned workouts.`); guardar('coros: plan'); } catch (e) { console.log(`Plan unavailable: ${e.message}`); }

  try { console.log(`Sleep: ${await traerSueno(c, ahora)} nights.`); guardar('coros: sleep'); } catch (e) { console.log(`Sleep unavailable: ${e.message}`); }

  try { const k = await rellenarPulso(c, [...porId.values()]); if (k) console.log(`Heart rate recovered in ${k} sessions.`); guardar('coros: heart rate recovered'); } catch (e) { console.log(`Heart rate unavailable: ${e.message}`); }

  // 2. Detalle (ruta, pulso y carga), de la más reciente a la más antigua, sin pasar el cupo diario de Coros.
  const hoy = aaaammdd(ahora);
  let usados = est.cupoDia === hoy ? est.cupoUsado || 0 : 0;
  const cupo = Math.min(FIT_POR_CORRIDA, FIT_POR_DIA - usados);
  const pendientes = [...porId.values()].filter((a) => a.fuente === 'coros' && !a.detalle && (a.intentos || 0) < 4).sort((x, y) => y.inicio - x.inicio);
  const pulsos = new Map(); let hechas = 0; let fallos = 0;
  // Lo de los últimos 3 días va siempre; el historial se detiene antes, para no dejar sin cupo al entreno de mañana.
  const reciente = (a) => a.inicio > ahora - 3 * 86400;
  const turno = [...pendientes.filter(reciente), ...pendientes.filter((a) => !reciente(a)).slice(0, Math.max(0, HISTORIAL_POR_DIA - usados))];
  for (const a of turno.slice(0, Math.max(0, cupo))) {
    try {
      const args = { labelId: a.id, sportType: a.tipoCoros };
      usados++;
      const url = (await c.usar('queryActivityFitFileDownloadUrls', args)).match(/https:\/\/\S+?\.fit\b/)?.[0];
      if (!url) throw new Error('Coros didn’t return the FIT file.');
      const r = await pedir(url); if (!r.ok) throw new Error(`FIT download: ${r.status}`);
      const fit = Buffer.from(await r.arrayBuffer());
      const pulso = new Map();
      for (const dia of new Set([aaaammdd(a.inicio), aaaammdd(a.inicio + a.total)])) {
        if (!pulsos.has(dia)) pulsos.set(dia, leerPulso(await c.usar('queryHeartRateTimeSeries', { startDate: dia, endDate: dia })));
        for (const [k, v] of pulsos.get(dia)) pulso.set(k, v);
      }
      const extra = leerResumen(await c.usar('queryActivitySummary', args));
      const { resumen, serie } = procesarFit(leerFit(fit), pulso);
      escribir(`originales/${a.id}.fit`, fit);
      escribir(`series/${a.id}.json`, serie);
      const u = unir(a, resumen, extra); delete u.intentos;
      porId.set(a.id, u); hechas++;
      if (hechas % 15 === 0) { estado({ cupoDia: hoy, cupoUsado: usados }); guardar(`coros: details for ${hechas} activities`); }
    } catch (e) {
      fallos++; a.intentos = (a.intentos || 0) + 1;
      console.log(`  ${a.id}: ${e.message}`);
      if (/limit|quota|exceed/i.test(e.message)) { a.intentos--; usados = FIT_POR_DIA; break; }
    }
  }
  const faltan = [...porId.values()].filter((a) => a.fuente === 'coros' && !a.detalle && (a.intentos || 0) < 4).length;
  estado({ conexion: 'activa', ultima: new Date().toISOString(), cupoDia: hoy, cupoUsado: usados, faltan, error: null });
  guardar(`coros: ${nuevas} new, ${hechas} with details`);
  console.log(`Done: ${nuevas} new, ${hechas} with details, ${fallos} failed, ${faltan} left.`);
}

const orden = process.argv[2];
if (orden) {
  try {
    if (orden === 'conectar') { await conectar(); process.exit(0); }
    const token = orden === 'canjear' ? await canjear() : await acceso();
    if (!token) { console.log('Coros isn’t connected yet. Use "Connect Coros" in the app.'); process.exit(0); }
    await sincronizar(token);
  } catch (e) {
    console.error(`ERROR: ${e.message}`);
    try { estado({ error: e.message, fallo: new Date().toISOString(), enlace: null, vence: null, ...(e.reconectar || orden !== 'sincronizar' ? { conexion: 'desconectada' } : {}) }); subir('coros: error'); } catch (x) { console.error(x.message); }
    process.exit(1);
  }
}
