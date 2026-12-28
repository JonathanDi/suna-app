// Mapa del cuerpo visto de frente: la izquierda de la persona queda a la derecha del dibujo.
export const ZONAS = {
  cuello: ['Neck', 100, 52], hombroD: ['Right shoulder', 66, 74], hombroI: ['Left shoulder', 134, 74], espalda: ['Back', 100, 112],
  caderaD: ['Right hip', 80, 160], caderaI: ['Left hip', 120, 160], rodillaD: ['Right knee', 82, 240], rodillaI: ['Left knee', 118, 240],
  piernaD: ['Right lower leg', 82, 278], piernaI: ['Left lower leg', 118, 278], tobilloD: ['Right ankle', 82, 318], tobilloI: ['Left ankle', 118, 318],
  pieD: ['Right foot', 74, 345], pieI: ['Left foot', 126, 345],
};
export const TIPOS = { punzada: 'Sharp', rigidez: 'Stiff', carga: 'Sore' };

export function mapaCuerpo(elegida) {
  return `<svg class="cuerpo" viewBox="0 0 200 364" role="group" aria-label="Where it hurts">
    <g class="silueta"><circle cx="100" cy="26" r="20"/><path d="M100 50V160M100 62 66 74 52 150M100 62l34 12 14 76M100 158 82 170v70l0 78-10 28M100 158l18 12v70l0 78 10 28"/></g>
    ${Object.entries(ZONAS).map(([k, [t, x, y]]) => `<circle class="zona" cx="${x}" cy="${y}" r="13" data-zona="${k}" role="button" tabindex="0" aria-label="${t}" aria-pressed="${elegida === k}"/>`).join('')}
    <text x="14" y="200">R</text><text x="178" y="200">L</text></svg>`;
}
