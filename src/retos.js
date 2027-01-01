// Tres retos por parada (una estrella cada uno) y una pregunta extra.
import { CAPITULOS } from './capitulos.js';
import { PREGUNTAS } from './preguntas.js';
import { leer, guardar, tieneVersiculo } from './datos.js';

const final = (n) => CAPITULOS[n].pasos.at(-1);
const minutos = (n) => (final(n).nivel ? 3 : 2);

function lista(n) {
  const paso = final(n);
  if (paso.tipo === 'batalla') {
    return [['Vence a Goliat'], ['Termina con 70 % de vida', (d) => d.vida >= 70], ['Usa 15 piedras o menos', (d) => d.piedras <= 15]];
  }
  if (paso.tipo === 'guerra') {
    return [['Gana la batalla'], ['Conserva 70 % del campamento', (d) => d.vida >= 70], [`Gana en menos de ${minutos(n)} minutos`, (d) => d.segundos < minutos(n) * 60]];
  }
  if (!CAPITULOS[n].pergamino) {
    return [['Recibe la corona'], ['Responde sin errores', (d) => d.errores === 0], ['Reúne 8 versículos', () => leer('versiculos', []).length >= 8]];
  }
  return [['Supera la parada'], ['Sin ningún error', (d) => d.errores === 0], ['Encuentra el pergamino', () => tieneVersiculo(n)]];
}

export const nombresDeRetos = (n) => lista(n).map(([nombre]) => nombre.replace(' %', '\u00a0%'));

// Retos ya logrados. Quien jugó antes de que existieran conserva sus estrellas.
export function logrados(n) {
  const guardados = leer('retos', {})[n];
  if (guardados) return guardados;
  const estrellas = leer('estrellas', [])[n] ?? 0;
  return [estrellas > 0, estrellas === 3, estrellas === 3];
}

// Evalúa un intento ganado y suma lo conseguido a lo anterior.
export function cumplir(n, datos) {
  const ahora = lista(n).map(([, cumple]) => (cumple ? Boolean(cumple(datos)) : true));
  const total = logrados(n).map((antes, i) => antes || ahora[i]);
  guardar('retos', { ...leer('retos', {}), [n]: total });
  return { ahora, total: total.filter(Boolean).length };
}

const EXTRA = [3, 7, 6, 8, 9, 11, 14, 12, 13, 16, 18, 20, 22, 23, 30];
export const preguntaExtra = (n) => (leer('extras', []).includes(n) ? null : PREGUNTAS[EXTRA[n]] ?? null);
export const ganarExtra = (n) => guardar('extras', [...leer('extras', []), n]);
