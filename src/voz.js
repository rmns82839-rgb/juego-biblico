// Voces con el lector del propio celular: no descarga nada ni cuesta.
import { audio } from './audio.js';
import { leer, guardar } from './datos.js';

const motor = window.speechSynthesis;
let activa = leer('voz', true);
let espanol = null;

// [tono, velocidad] para distinguir quién habla.
const PERSONAJES = {
  Narrador: [1, 1], David: [1.25, 1.05], Goliat: [0.3, 0.85], 'Saúl': [0.7, 0.95], Samuel: [0.6, 0.9],
  'Isaí': [0.8, 0.95], 'Jonatán': [1.1, 1], Eliab: [0.9, 1.1], Soldado: [0.9, 1.05], Anciano: [0.65, 0.85],
};

function elegirVoz() {
  const voces = motor.getVoices().filter((v) => v.lang.toLowerCase().startsWith('es'));
  const orden = ['es-co', 'es-us', 'es-419', 'es-mx'];
  const puesto = (v) => { const i = orden.indexOf(v.lang.toLowerCase().replace('_', '-')); return i < 0 ? orden.length : i; };
  espanol = voces.sort((a, b) => puesto(a) - puesto(b))[0] ?? null;
}
if (motor) {
  elegirVoz();
  motor.addEventListener?.('voiceschanged', elegirVoz);
  document.addEventListener('visibilitychange', () => { if (document.hidden) callar(); });
}

let actual;
export function callar() {
  actual = null;
  motor?.cancel();
  audio.atenuar(false);
}

export function decir(texto, quien = 'Narrador') {
  callar();
  if (!motor || !activa || audio.silencio) return;
  const u = new SpeechSynthesisUtterance(texto.replace(/[«»…¡]/g, ''));
  const [tono, velocidad] = PERSONAJES[quien] ?? PERSONAJES.Narrador;
  u.lang = espanol?.lang ?? 'es-US';
  if (espanol) u.voice = espanol;
  u.pitch = tono;
  u.rate = velocidad;
  // Mientras habla, la música baja.
  u.onstart = () => { if (actual === u) audio.atenuar(true); };
  u.onend = u.onerror = () => { if (actual === u) audio.atenuar(false); };
  actual = u;
  motor.speak(u);
}

export const voz = {
  get activa() { return activa; },
  alternar() {
    activa = !activa;
    guardar('voz', activa);
    if (!activa) callar();
    return activa;
  },
};
