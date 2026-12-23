// Catálogo de deportes. `grupo` define el color y los filtros; `medida` cómo se expresa la velocidad.
export const DEPORTES = {
  correr: { nombre: 'Carrera', grupo: 'correr', medida: 'ritmo' },
  pista: { nombre: 'Pista', grupo: 'correr', medida: 'ritmo' },
  trail: { nombre: 'Trail', grupo: 'correr', medida: 'ritmo' },
  cinta: { nombre: 'Banda sin fin', grupo: 'correr', medida: 'ritmo' },
  piscina: { nombre: 'Natación', grupo: 'nadar', medida: 'ritmo100' },
  aguas: { nombre: 'Aguas abiertas', grupo: 'nadar', medida: 'ritmo100' },
  bici: { nombre: 'Bicicleta', grupo: 'bici', medida: 'velocidad' },
  rodillo: { nombre: 'Rodillo', grupo: 'bici', medida: 'velocidad' },
  fuerza: { nombre: 'Fuerza', grupo: 'otros', medida: null },
  cardio: { nombre: 'Cardio', grupo: 'otros', medida: null },
  caminata: { nombre: 'Caminata', grupo: 'otros', medida: 'ritmo' },
  senderismo: { nombre: 'Senderismo', grupo: 'otros', medida: 'velocidad' },
  padel: { nombre: 'Pádel', grupo: 'otros', medida: null },
  otro: { nombre: 'Otro', grupo: 'otros', medida: null },
};
export const GRUPOS = { nadar: 'Natación', correr: 'Carrera', bici: 'Bicicleta', otros: 'Otros' };

export const deporte = (id) => DEPORTES[id] || DEPORTES.otro;

/** Código de deporte de Coros → deporte de la app. */
export function desdeCoros(codigo) {
  const c = Number(codigo);
  const m = { 100: 'correr', 101: 'cinta', 102: 'trail', 103: 'pista', 104: 'senderismo', 105: 'senderismo', 201: 'rodillo', 300: 'piscina', 301: 'aguas', 400: 'cardio', 401: 'cardio', 402: 'fuerza', 900: 'caminata', 1006: 'padel' };
  return m[c] || (c >= 200 && c < 300 ? 'bici' : 'otro');
}

/** Deporte del archivo FIT → deporte de la app. */
export function desdeFit(d, sub) {
  if (d === 1) return sub === 1 ? 'cinta' : sub === 3 ? 'trail' : sub === 4 ? 'pista' : 'correr';
  if (d === 2) return sub === 6 ? 'rodillo' : 'bici';
  if (d === 5) return sub === 18 ? 'aguas' : 'piscina';
  if (d === 10) return sub === 20 ? 'fuerza' : 'cardio';
  return { 11: 'caminata', 17: 'senderismo', 64: 'padel' }[d] || 'otro';
}

const GENERICOS = /^(pool swim|swim|strength|piscina|força|table tennis|cardio academia|run|core)$/i;

/** Coros pone nombres genéricos en inglés o portugués; los personalizados se respetan. */
export function nombreBonito(nombre, dep) {
  const n = (nombre || '').trim();
  const base = { correr: 'Carrera', pista: 'Carrera en pista', trail: 'Trail', bici: 'Bici', aguas: 'Aguas abiertas', senderismo: 'Senderismo', caminata: 'Caminata', padel: 'Pádel' }[dep];
  const m = n.match(/^(.+?)\s+(Run|Corrida|Road Bike|Bike de Estrada|Open Water|Hike|Walk|Caminhada|Padel)$/);
  if (m && base) return `${base} en ${m[1]}`;
  if (!n || GENERICOS.test(n)) return /table tennis/i.test(n) ? 'Tenis de mesa' : /core/i.test(n) ? 'Core' : deporte(dep).nombre;
  return n === n.toUpperCase() ? n[0] + n.slice(1).toLowerCase() : n;
}
