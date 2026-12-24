// Estado de la app. Lo que escribe Coros (actividades.json, series/) solo se lee; lo que escribes tú
// (títulos, notas, fotos, objetivos, equipo) vive en cuaderno.json. Así nunca chocan.
import { enIngles } from './deportes.js';
import { crearRepo, Conflicto } from './repo.js';
import { fusionar } from './calculos.js';
import { limpiarActividad, sinDuplicados } from './limpieza.js';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const AJUSTES = { zonas: [120, 138, 156, 172], tema: 'auto', nombre: '' };
const VACIO = () => ({ ediciones: {}, extras: {}, objetivos: {}, equipo: {}, ajustes: {} });

let base = []; let cuaderno = VACIO(); let config = {}; let estado = {}; let plan = []; let sueno = {}; let cache = null;
export const sync = { estado: 'apagado', error: null, ultima: null, coros: false };
const oyentes = new Set();
export const alCambiar = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };
const avisar = (que) => { cache = null; for (const fn of oyentes) fn(que); };

// ───────── IndexedDB: un almacén clave→valor y otro de archivos ─────────
let bd;
const abrir = () => (bd ||= new Promise((ok, mal) => {
  const r = indexedDB.open('suna', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('archivos'); r.result.createObjectStore('pendientes'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
}));
async function tx(almacen, modo, fn) {
  const d = await abrir();
  return new Promise((ok, mal) => { const t = d.transaction(almacen, modo); const r = fn(t.objectStore(almacen)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => mal(t.error || new Error('Couldn’t save on this device.')); });
}
const leer = (a, k) => tx(a, 'readonly', (s) => s.get(k));
const poner = (a, k, v) => tx(a, 'readwrite', (s) => s.put(v, k));
const quitar = (a, k) => tx(a, 'readwrite', (s) => s.delete(k));

export async function iniciar() {
  [base, cuaderno, config, estado] = [await leer('kv', 'base') || [], { ...VACIO(), ...(await leer('kv', 'cuaderno')) }, await leer('kv', 'config') || {}, await leer('kv', 'estado') || {}];
  plan = await leer('kv', 'plan') || [];
  sueno = await leer('kv', 'sueno') || {};
  sync.ultima = config.ultima || null; sync.estado = config.repo ? 'listo' : 'apagado';
  if (local && !config.repo) {
    const r = await fetch('privado/actividades.json').catch(() => null);
    if (r?.ok) {
      base = (await r.json()).items; sync.estado = 'prueba';
      const p = await fetch('privado/plan.json').catch(() => null); if (p?.ok) plan = (await p.json()).dias;
      const z = await fetch('privado/sueno.json').catch(() => null); if (z?.ok) sueno = (await z.json()).dias;
      const c = await fetch('privado/cuaderno.json').catch(() => null);
      if (c?.ok) cuaderno = { ...VACIO(), ...fusionar(cuaderno, (await c.json()).datos).out };
    }
  }
}

// ───────── Lectura ─────────
const vivos = (col) => Object.entries(cuaderno[col]).filter(([, x]) => !x.borrado).map(([id, x]) => ({ ...x, id }));
export function actividades() {
  if (cache) return cache;
  const extras = vivos('extras');
  // Una importada que ya llegó por Coros (mismo inicio ±2 min) no se duplica
  const inicios = base.map((a) => a.inicio);
  // Lo que creaste a mano se ve siempre: solo se descartan los archivos importados que repiten algo ya recibido
  const juntas = [...base, ...extras.filter((x) => x.fuente === 'manual' || !inicios.some((i) => Math.abs(i - x.inicio) < 120))];
  const fuera = sinDuplicados(juntas.filter((a) => !cuaderno.ediciones[a.id]?.oculta)); repetidas = fuera.size;
  const todas = juntas.filter((a) => !fuera.has(a.id));
  cache = todas.map((a) => {
    const e = cuaderno.ediciones[a.id];
    // Los nombres automáticos guardados en español se muestran en inglés; lo que hay en el repositorio no se toca
    a = { ...a, nombre: enIngles(a.nombre) };
    if (!e) return limpiarActividad(a);
    const { u, limpiar, revisado, ...c } = e;
    // La limpieza mira lo que tú dejaste (deporte, duración y, en lo manual, distancia), no lo de antes de editar
    for (const k of ['deporte', 'duracion', 'total', 'inicio', 'tz']) if (c[k] != null) a[k] = c[k];
    if (a.fuente === 'manual' && c.distancia != null) a.distancia = c.distancia;
    const r = limpiarActividad(a, e);
    for (const k of Object.keys(c)) if (c[k] !== undefined && !(c[k] === null && k !== 'equipo')) r[k] = c[k];
    if (c.distancia != null && a.fuente !== 'manual') r.distanciaReloj = a.distancia;
    // 0 = "sin dato" (así se puede borrar algo que ya estaba); 'auto' = el equipo por defecto del deporte
    if (!r.distancia) delete r.distancia; if (!r.esfuerzo) delete r.esfuerzo; if (r.equipo === 'auto') delete r.equipo;
    return r;
  }).filter((a) => !a.oculta).sort((x, y) => y.inicio - x.inicio);
  return cache;
}
let repetidas = 0;
export const duplicadas = () => { actividades(); return repetidas; };
export const actividad = (id) => actividades().find((a) => a.id === id);
export const ocultas = () => [...base, ...vivos('extras')].filter((a) => cuaderno.ediciones[a.id]?.oculta);
export const objetivos = () => vivos('objetivos');
export const equipo = () => vivos('equipo');
export const ajuste = (k) => cuaderno.ajustes[k]?.v ?? AJUSTES[k];
export const configuracion = () => ({ ...config });
export const estadoCoros = () => estado;
export const planeado = () => plan;
/** Noches por día de despertar. Se unen al leer: nunca se escriben en las actividades. */
export const dormido = () => sueno;

// ───────── Escritura ─────────
async function anotar(col, id, x) {
  cuaderno[col][id] = { ...x, u: Date.now() };
  await poner('kv', 'cuaderno', cuaderno);
  avisar('cuaderno'); programar();
}
export const editar = (id, cambios) => anotar('ediciones', id, { ...cuaderno.ediciones[id], ...cambios });
export const guardarObjetivo = (o) => anotar('objetivos', o.id || nuevoId(), o);
export const guardarEquipo = (e) => anotar('equipo', e.id || nuevoId(), e);
export const borrarDe = (col, id) => anotar(col, id, { borrado: true });
export const ajustar = (k, v) => anotar('ajustes', k, { v });
export const nuevoId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export async function crear(resumen, serie) {
  const id = nuevoId();
  if (serie) await poner('pendientes', `series/${id}.json`, JSON.stringify(serie));
  const { id: _, ...r } = resumen;
  await anotar('extras', id, { fuente: 'manual', ...r, ...(serie ? { detalle: serie.v } : {}) });
  return id;
}
export async function agregarFoto(id, blob) {
  const ruta = `fotos/${id}-${Date.now().toString(36)}.jpg`;
  await poner('pendientes', ruta, blob);
  await editar(id, { fotos: [...(cuaderno.ediciones[id]?.fotos || []), ruta] });
}

// ───────── Archivos (series y fotos): pendientes → caché → repositorio ─────────
async function archivo(ruta, version = '') {
  const p = await leer('pendientes', ruta); if (p) return p;
  const c = await leer('archivos', ruta); if (c && c.version === version) return c.datos;
  let datos = null;
  if (config.repo) { const b = await crearRepo(config.repo, config.token).leer(ruta).catch((e) => { if (c) return null; throw e; }); datos = b && (ruta.endsWith('.json') ? await b.text() : new Blob([b], { type: 'image/jpeg' })); }
  else if (local) { const r = await fetch(`privado/${ruta}`); datos = r.ok ? await (ruta.endsWith('.json') ? r.text() : r.blob()) : null; }
  if (datos) { await poner('archivos', ruta, { version, datos }); return datos; }
  return c?.datos || null;
}
export async function serie(a) { if (!a.detalle) return null; const t = await archivo(`series/${a.id}.json`, `v${a.detalle}.${a.pulso || 0}`); return t && JSON.parse(t); }
const urls = new Map();
export async function urlFoto(ruta) {
  if (!urls.has(ruta)) { const b = await archivo(ruta); if (!b) return null; urls.set(ruta, URL.createObjectURL(b)); }
  return urls.get(ruta);
}

// ───────── Sincronización con el repositorio ─────────
export async function configurar(repo, token) {
  if (!repo && !token) { config = {}; await poner('kv', 'config', config); sync.estado = 'apagado'; avisar('sync'); return null; }
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Write the repository as owner/name.');
  const nombre = await crearRepo(repo, token).probar();
  config = { repo: nombre, token }; await poner('kv', 'config', config);
  return sincronizar();
}

let enCurso = null; let otra = false; let reloj;
const programar = () => { if (!config.repo) return; clearTimeout(reloj); reloj = setTimeout(() => sincronizar().catch(() => {}), 1500); };
export function sincronizar() {
  if (!config.repo) return Promise.reject(new Error('Connect your repository in Settings first.'));
  if (enCurso) { otra = true; return enCurso; }
  sync.estado = 'sincronizando'; avisar('sync');
  enCurso = ciclo().then(() => { sync.estado = 'listo'; sync.error = null; sync.ultima = config.ultima = Date.now(); return poner('kv', 'config', config); }, (e) => { sync.estado = 'error'; sync.error = e.message; throw e; })
    .finally(() => { enCurso = null; avisar('sync'); if (otra) { otra = false; programar(); } });
  return enCurso;
}
async function ciclo() {
  const repo = crearRepo(config.repo, config.token);
  for (let intento = 1; ; intento++) {
    const cabeza = await repo.cabeza(); const antes = cabeza === config.cabeza ? null : JSON.stringify([base, plan, sueno]); const mio = JSON.stringify(cuaderno);
    let remoto = config.cuadernoRemoto || VACIO();
    if (cabeza !== config.cabeza) {
      const [a, c, e, p, z] = await Promise.all(['actividades.json', 'cuaderno.json', 'estado.json', 'plan.json', 'sueno.json'].map((p) => repo.leer(p, cabeza).then((b) => b && b.text())));
      if (a) base = JSON.parse(a).items;
      remoto = c ? JSON.parse(c).datos : VACIO();
      estado = e ? JSON.parse(e) : {};
      plan = p ? JSON.parse(p).dias : [];
      sueno = z ? JSON.parse(z).dias : {};
    }
    const r = fusionar(cuaderno, remoto);
    cuaderno = { ...VACIO(), ...r.out };
    const pend = await tx('pendientes', 'readonly', (s) => s.getAllKeys());
    let nueva = cabeza;
    if (r.cambioB || pend.length) {
      const archivos = [{ ruta: 'cuaderno.json', contenido: JSON.stringify({ app: 'suna', datos: cuaderno }) }];
      for (const p of pend) archivos.push({ ruta: p, contenido: await leer('pendientes', p) });
      try { nueva = await repo.guardar(archivos, `cuaderno: ${/iPhone|Android|Mobi/.test(navigator.userAgent) ? 'celular' : 'pc'}`, cabeza); } catch (e) { if (e instanceof Conflicto && intento < 4) continue; throw e; }
      for (const x of archivos.slice(1)) { await poner('archivos', x.ruta, { version: x.ruta.startsWith('series') ? `v${JSON.parse(x.contenido).v}` : '', datos: x.contenido }); await quitar('pendientes', x.ruta); }
      remoto = structuredClone(cuaderno);
    }
    config.cabeza = nueva; config.cuadernoRemoto = remoto;
    await Promise.all([poner('kv', 'base', base), poner('kv', 'cuaderno', cuaderno), poner('kv', 'estado', estado), poner('kv', 'plan', plan), poner('kv', 'sueno', sueno), poner('kv', 'config', config)]);
    // Solo se redibuja si llegó algo distinto: si no, se perderían el zoom del mapa y lo que esté abierto
    if ((antes && antes !== JSON.stringify([base, plan, sueno])) || mio !== JSON.stringify(cuaderno)) avisar('datos');
    return;
  }
}

/** Pide a GitHub que consulte Coros ahora y espera el resultado. */
/** orden: 'sincronizar', 'conectar' (termina al publicarse el enlace) o 'canjear' (extra = {codigo, estado}). */
export async function pedirCoros(orden, extra) {
  if (sync.coros) throw new Error('A Coros check is already running.');
  sync.coros = orden; avisar('sync');
  try { return await esperarCoros(orden, extra); } finally { sync.coros = false; avisar('sync'); }
}
async function esperarCoros(orden, extra) {
  const repo = crearRepo(config.repo, config.token);
  const firma = () => JSON.stringify([estado.ultima, estado.fallo, estado.vence]); const antes = firma();
  await repo.lanzar(orden, extra);
  const limite = Date.now() + (orden === 'canjear' ? 15 : 6) * 60000;
  while (Date.now() < limite) {
    await new Promise((r) => { setTimeout(r, 8000); });
    await sincronizar().catch(() => {});
    if (firma() === antes) continue;
    if (orden === 'conectar' && estado.conexion === 'esperando') return estado;
    if (estado.error) throw new Error(estado.error);
    if (estado.conexion === 'activa' && JSON.stringify(estado.ultima) !== JSON.stringify(JSON.parse(antes)[0])) return estado;
  }
  throw new Error('GitHub didn’t finish in time. Check the Actions tab of your data repository.');
}

/** Última vez que Coros se consultó, según el repositorio. */
export const revisadoCoros = () => Date.parse(estado.ultima || 0) || 0;
export const ESPERA_COROS = 15 * 60000;

/**
 * Busca actividades nuevas en Coros. Sola, no insiste antes de 15 min (cuida los minutos gratis de GitHub);
 * con `forzar` (el toque en el botón) pregunta siempre. Devuelve cuántas actividades nuevas llegaron, o null si no tocaba.
 */
export const conocidas = () => new Set(base.map((a) => a.id));
export async function consultarCoros({ forzar = false, antes = conocidas() } = {}) {
  const nuevas = () => base.filter((a) => !antes.has(a.id)).length;
  // Aunque no toque preguntar, lo que ya trajo el horario automático también es nuevo
  if (!config.repo || estado.conexion !== 'activa' || sync.coros) return nuevas() || null;
  if (!forzar && Date.now() - Math.max(revisadoCoros(), config.pedido || 0) < ESPERA_COROS) return nuevas() || null;
  config.pedido = Date.now(); await poner('kv', 'config', config);
  await pedirCoros('sincronizar');
  return nuevas();
}

export function sincronizarSolo(alLlegar = () => {}) {
  const revisar = (antes = conocidas()) => sincronizar().then(() => consultarCoros(antes.size ? { antes } : {})).then((k) => { if (k) alLlegar(k); }).catch(() => {});
  if (config.repo) revisar();
  const visible = () => document.visibilityState === 'visible' && config.repo;
  document.addEventListener('visibilitychange', () => { if (visible() && Date.now() - (sync.ultima || 0) > 60000) revisar(); });
  setInterval(() => { if (visible()) revisar(); }, 10 * 60000);      // con la app abierta también se mira sola
}
export async function respaldo() { return { app: 'suna', fecha: new Date().toISOString(), actividades: base, cuaderno }; }
