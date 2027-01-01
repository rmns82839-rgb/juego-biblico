import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
// Melodía: qué cuerda (0 a 3) suena en cada turno.
const MELODIA = [0, 1, 2, 1, 3, 2, 0, 2, 1, 3, 2, 0, 1, 2, 3, 1];
const NOTAS = [294, 370, 440, 587];
const META = 16; // notas acertadas para calmar al rey
const CAIDA = 2.2; // segundos que tarda una nota en bajar
const LINEA = 0.86; // altura de la línea de toque

export function crearArpa(efectosDeFallo) {
  const carriles = [...document.querySelectorAll('.carril')];
  const botones = [...document.querySelectorAll('.cuerda')];
  let notas = [];
  let turno = 0;
  let reloj = 0;
  let aciertos = 0;
  let activo = false;
  let alTerminar;

  const quitar = (n) => { n.el.remove(); notas.splice(notas.indexOf(n), 1); };
  const decir = (texto) => { $('compas').textContent = texto; };

  function tocar(c) {
    if (!activo) return;
    audio.cuerda(NOTAS[c]);
    const n = notas.find((x) => x.c === c && Math.abs(x.y - LINEA) < 0.13);
    if (!n) return;
    quitar(n);
    aciertos++;
    decir('¡Bien!');
    $('calma').style.width = `${(aciertos / META) * 100}%`;
    if (aciertos >= META) {
      activo = false;
      audio.musica('campo');
      audio.victoria();
      alTerminar();
    }
  }

  botones.forEach((b, c) => b.addEventListener('pointerdown', () => tocar(c)));
  window.addEventListener('keydown', (e) => {
    const c = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (c >= 0 && !e.repeat) tocar(c);
  });

  function parar() {
    if (activo) audio.musica('campo');
    activo = false;
    notas.forEach((n) => n.el.remove());
    notas = [];
    $('arpa').hidden = true;
  }

  return {
    parar,
    empezar(fin) {
      parar();
      alTerminar = fin;
      turno = aciertos = 0;
      reloj = 1;
      activo = true;
      audio.musica(null); // que solo suene lo que toca David
      $('arpa').hidden = false;
      $('calma').style.width = '0%';
      decir('Toca cuando la nota llegue a la línea');
    },
    actualizar(dt) {
      if (!activo) return;
      reloj -= dt;
      if (reloj <= 0) {
        const c = MELODIA[turno++ % MELODIA.length];
        const el = document.createElement('i');
        carriles[c].append(el);
        notas.push({ c, y: 0, el });
        reloj = 0.75;
      }
      for (const n of [...notas]) {
        n.y += (dt / CAIDA) * LINEA;
        n.el.style.top = `${n.y * 100}%`;
        if (n.y > 1) {
          quitar(n);
          decir('Se escapó una nota');
          efectosDeFallo();
        }
      }
    },
  };
}
