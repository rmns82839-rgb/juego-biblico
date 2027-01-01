// Progreso guardado en el celular: monedas, mejoras y versículos.
export const leer = (clave, defecto) => { try { return JSON.parse(localStorage.getItem(clave)) ?? defecto; } catch { return defecto; } };
export const guardar = (clave, valor) => { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento */ } };

export const MEJORAS = [
  { id: 'honda', nombre: 'Honda', efecto: 'Carga más rápido' },
  { id: 'sandalias', nombre: 'Sandalias', efecto: 'Corre más rápido' },
  { id: 'oracion', nombre: 'Oración', efecto: 'La fe sube antes' },
  { id: 'tunica', nombre: 'Túnica', efecto: 'Resiste más golpes' },
];
export const PRECIOS = [30, 60, 90];
export const nivelDe = (id) => leer('mejoras', {})[id] ?? 0;

export const monedas = () => leer('monedas', null) ?? leer('estrellas', []).reduce((a, n) => a + (n || 0), 0) * 10;
export const sumarMonedas = (n) => guardar('monedas', monedas() + n);

export function comprar(id) {
  const nivel = nivelDe(id);
  if (nivel >= PRECIOS.length || monedas() < PRECIOS[nivel]) return false;
  sumarMonedas(-PRECIOS[nivel]);
  guardar('mejoras', { ...leer('mejoras', {}), [id]: nivel + 1 });
  return true;
}

// Reina-Valera 1909 (dominio público). Uno por cada parada del camino.
export const VERSICULOS = [
  ['1 Samuel 16:7', 'El hombre mira lo que está delante de sus ojos, mas Jehová mira el corazón.'],
  ['Salmos 23:1', 'Jehová es mi pastor; nada me faltará.'],
  ['Salmos 23:3', 'Confortará mi alma; guiaráme por sendas de justicia por amor de su nombre.'],
  ['Salmos 23:2', 'En lugares de delicados pastos me hará yacer: junto á aguas de reposo me pastoreará.'],
  ['1 Samuel 17:32', 'No desmaye ninguno á causa de él; tu siervo irá y peleará con este Filisteo.'],
  ['1 Samuel 17:37', 'Jehová que me ha librado de las garras del león y de las garras del oso, él también me librará.'],
  ['1 Samuel 17:45', 'Tú vienes á mí con espada y lanza y escudo; mas yo vengo á ti en el nombre de Jehová.'],
  ['1 Samuel 17:40', 'Tomó su cayado en su mano, y escogióse cinco piedras lisas del arroyo.'],
  ['1 Samuel 17:47', 'Jehová no salva con espada y lanza; porque de Jehová es la guerra.'],
  ['1 Samuel 18:7', 'Saúl hirió sus miles, y David sus diez miles.'],
  ['1 Samuel 18:14', 'Y David se conducía prudentemente en todos sus negocios, y Jehová era con él.'],
  ['Salmos 57:1', 'En ti ha confiado mi alma, y en la sombra de tus alas me ampararé.'],
  ['1 Samuel 24:6', 'Jehová me guarde de hacer tal cosa contra mi señor, el ungido de Jehová.'],
  ['2 Samuel 5:3', 'Y ungieron á David por rey sobre Israel.'],
  ['2 Samuel 5:10', 'Y David iba creciendo y aumentándose, y Jehová Dios de los ejércitos era con él.'],
];
export const tieneVersiculo = (n) => leer('versiculos', []).includes(n);
export const guardarVersiculo = (n) => { if (!tieneVersiculo(n)) guardar('versiculos', [...leer('versiculos', []), n]); };

// Lo que David gana en cada parada superada: [fuerza, fe].
const CRECE = [[0, 1], [1, 1], [0, 1], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 1], [1, 1], [0, 0]];
export const gananciaDe = (n) => CRECE[n] ?? [0, 0];
export function poder() {
  const estrellas = leer('estrellas', []);
  return CRECE.reduce((p, [fuerza, fe], i) => (estrellas[i] ? { fuerza: p.fuerza + fuerza, fe: p.fe + fe } : p), { fuerza: 1, fe: 1 });
}
