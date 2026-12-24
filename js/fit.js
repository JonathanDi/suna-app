// Lector de archivos FIT (el formato original del reloj). Sin dependencias: sirve en el navegador y en Node.
// Devuelve {global: [ {campo: valor} ]}. Los campos se nombran con la tabla CAMPOS; el resto queda como f<número>.

const TIPOS = {
  0x00: [1, 'getUint8', 0xff], 0x01: [1, 'getInt8', 0x7f], 0x02: [1, 'getUint8', 0xff],
  0x83: [2, 'getInt16', 0x7fff], 0x84: [2, 'getUint16', 0xffff],
  0x85: [4, 'getInt32', 0x7fffffff], 0x86: [4, 'getUint32', 0xffffffff],
  0x07: [1, 'texto', 0], 0x88: [4, 'getFloat32', NaN], 0x89: [8, 'getFloat64', NaN],
  0x0a: [1, 'getUint8', 0], 0x8b: [2, 'getUint16', 0], 0x8c: [4, 'getUint32', 0], 0x0d: [1, 'getUint8', 0xff],
  0x8e: [8, 'getBigInt64', null], 0x8f: [8, 'getBigUint64', null], 0x90: [8, 'getBigUint64', null],
};
const EPOCA_FIT = 631065600; // 31-dic-1989 UTC
const GRADOS = 180 / 2 ** 31;

// [nombre, escala, desplazamiento]. Escala 'fecha' → segundos Unix; 'pos' → grados.
const CAMPOS = {
  sesion: {
    253: ['fin', 'fecha'], 2: ['inicio', 'fecha'], 5: ['deporte'], 6: ['subdeporte'], 7: ['total', 1000], 8: ['tiempo', 1000],
    9: ['distancia', 100], 11: ['kcal'], 14: ['velMedia', 1000], 15: ['velMax', 1000], 16: ['fcMedia'], 17: ['fcMax'],
    18: ['cadMedia'], 20: ['potMedia'], 21: ['potMax'], 22: ['subida'], 23: ['bajada'], 24: ['te', 10], 26: ['vueltas'],
    35: ['cargaTss', 10], 44: ['piscina', 100], 57: ['temp'], 124: ['velMediaX', 1000], 137: ['teAnaerobico', 10], 168: ['carga', 65536],
  },
  vuelta: {
    253: ['fin', 'fecha'], 2: ['inicio', 'fecha'], 7: ['total', 1000], 8: ['tiempo', 1000], 9: ['distancia', 100], 11: ['kcal'],
    13: ['velMedia', 1000], 15: ['fcMedia'], 16: ['fcMax'], 17: ['cadMedia'], 19: ['potMedia'], 21: ['subida'], 22: ['bajada'],
    23: ['intensidad'], 24: ['disparo'], 32: ['largos'], 38: ['estilo'], 40: ['largosActivos'],
  },
  largo: {
    253: ['fin', 'fecha'], 2: ['inicio', 'fecha'], 3: ['total', 1000], 4: ['tiempo', 1000], 5: ['brazadas'], 6: ['velMedia', 1000],
    7: ['estilo'], 9: ['cad'], 12: ['tipo'],
  },
  punto: {
    253: ['t', 'fecha'], 0: ['lat', 'pos'], 1: ['lng', 'pos'], 2: ['alt', 5, 500], 78: ['altX', 5, 500], 3: ['fc'], 4: ['cad'],
    5: ['dist', 100], 6: ['vel', 1000], 73: ['velX', 1000], 7: ['pot'], 13: ['temp'], 53: ['cadFrac', 128],
  },
  serie: { 254: ['t', 'fecha'], 0: ['duracion', 1000], 3: ['reps'], 4: ['peso', 16], 5: ['tipo'], 6: ['inicio', 'fecha'], 7: ['categoria'] },
  evento: { 253: ['t', 'fecha'], 0: ['evento'], 1: ['tipo'] },
  archivo: { 0: ['tipo'], 1: ['fabricante'], 2: ['producto'], 4: ['creado', 'fecha'] },
  aparato: { 2: ['fabricante'], 4: ['producto'], 27: ['nombre'] },
  entreno: { 4: ['deporte'], 8: ['nombre'] },
  actividad: { 253: ['t', 'fecha'], 5: ['local', 'fecha'] },
  deporte: { 0: ['deporte'], 1: ['subdeporte'], 3: ['nombre'] },
};
const MENSAJES = { 0: 'archivo', 12: 'deporte', 18: 'sesion', 19: 'vuelta', 20: 'punto', 21: 'evento', 23: 'aparato', 26: 'entreno', 34: 'actividad', 101: 'largo', 225: 'serie' };

export function leerFit(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 14 || String.fromCharCode(...bytes.subarray(8, 12)) !== '.FIT') throw new Error('Not a valid FIT file.');
  const fin = Math.min(bytes.length, v.getUint8(0) + v.getUint32(4, true));
  const defs = {};
  const out = {};
  let p = v.getUint8(0);
  let ultimoTiempo = 0;

  while (p < fin) {
    const h = v.getUint8(p++);
    let local = h & 0x0f;
    let tiempo = null;
    if (h & 0x80) { // cabecera con tiempo comprimido
      local = (h >> 5) & 3;
      const off = h & 0x1f;
      ultimoTiempo += (off - (ultimoTiempo & 0x1f) + 32) % 32;
      tiempo = ultimoTiempo;
    } else if (h & 0x40) {
      const le = v.getUint8(p + 1) === 0;
      const def = { le, num: v.getUint16(p + 2, le), campos: [], extra: 0 };
      const n = v.getUint8(p + 4);
      p += 5;
      for (let i = 0; i < n; i++, p += 3) def.campos.push([v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2)]);
      if (h & 0x20) { const m = v.getUint8(p++); for (let i = 0; i < m; i++, p += 3) def.extra += v.getUint8(p + 1); }
      defs[local] = def;
      continue;
    }
    const def = defs[local];
    if (!def) throw new Error('Damaged FIT file: data without a definition.');
    const tipo = MENSAJES[def.num];
    const tabla = CAMPOS[tipo];
    const msg = {};
    for (const [num, tam, base] of def.campos) {
      if (tipo) {
        const val = valor(v, p, tam, base, def.le);
        if (val != null) {
          if (num === 253) ultimoTiempo = val;
          const [nombre, esc, desp = 0] = tabla[num] || [`f${num}`];
          msg[nombre] = typeof val !== 'number' ? val
            : esc === 'fecha' ? val + EPOCA_FIT : esc === 'pos' ? val * GRADOS : esc ? val / esc - desp : val;
        }
      }
      p += tam;
    }
    p += def.extra;
    if (tipo) {
      if (tiempo != null && msg.t == null) msg.t = tiempo + EPOCA_FIT;
      (out[tipo] ||= []).push(msg);
    }
  }
  return out;
}

function valor(v, p, tam, base, le) {
  const [n, metodo, invalido] = TIPOS[base] || [1, 'getUint8', 0xff];
  if (metodo === 'texto') {
    const b = new Uint8Array(v.buffer, v.byteOffset + p, tam);
    const c = b.indexOf(0);
    return new TextDecoder().decode(c >= 0 ? b.subarray(0, c) : b) || null;
  }
  if (tam < n) return null;
  const leer = (q) => { const x = v[metodo](q, le); return x === invalido || Number.isNaN(x) || typeof x === 'bigint' ? null : x; };
  if (tam === n) return leer(p);
  const lista = [];
  for (let i = 0; i + n <= tam; i += n) lista.push(leer(p + i));
  return lista.every((x) => x == null) ? null : lista;
}
