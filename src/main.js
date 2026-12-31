import './estilos.css';
import { crearEscena } from './escena.js';
import { crearControles } from './controles.js';
import { crearNivel } from './nivel.js';

const $ = (id) => document.getElementById(id);
const escena = crearEscena($('juego'));
const controles = crearControles();
let jugando = false;
let espera;

const nivel = crearNivel(escena, controles, (gano) => {
  jugando = false;
  espera = setTimeout(() => {
    $('titulo').textContent = gano ? '¡Victoria!' : 'Goliat venció esta vez';
    $('texto').textContent = gano
      ? '«Tú vienes á mí con espada y lanza y escudo; mas yo vengo á ti en el nombre de Jehová de los ejércitos». 1\u00a0Samuel\u00a017:45 (RV\u00a01909)'
      : 'Muévete, espera a que baje el escudo y usa la fe.';
    mostrar('final');
  }, 1800);
});

function mostrar(id) {
  ['menu', 'historia', 'final'].forEach((p) => { $(p).hidden = p !== id; });
  $('hud').hidden = id !== null;
}

function volver(id) {
  clearTimeout(espera);
  jugando = false;
  nivel.reiniciar();
  nivel.actualizar(0);
  mostrar(id);
}

function empezar() {
  volver(null);
  jugando = true;
}

document.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => volver(b.dataset.ir)));
$('empezar').addEventListener('click', empezar);
$('repetir').addEventListener('click', empezar);
$('salir').addEventListener('click', () => volver('menu'));

volver('menu');

const jugar = document.querySelector('#menu .btn');
jugar.disabled = true;
jugar.textContent = 'Cargando…';
nivel.listo.then(
  () => { jugar.disabled = false; jugar.textContent = 'Jugar'; },
  () => { jugar.textContent = 'Recarga la página'; },
);

let antes = performance.now();
escena.renderer.setAnimationLoop((ahora) => {
  const dt = Math.min(0.05, (ahora - antes) / 1000);
  antes = ahora;
  if (jugando) nivel.actualizar(dt);
  nivel.animar(dt);
  escena.renderer.render(escena.scene, escena.camara);
});
