import './estilos.css';
import { crearEscena } from './escena.js';
import { crearControles } from './controles.js';
import { crearNivel } from './nivel.js';
import { crearHistoria } from './historia.js';
import { CAPITULOS } from './capitulos.js';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const escena = crearEscena($('juego'));
const controles = crearControles();
let modo = 'menu'; // menu | historia | batalla
let capitulo = 0;
let enHistoria = false;
let espera;

const leerAvance = () => { try { return Number(localStorage.getItem('avance')) || 0; } catch { return 0; } };
const guardarAvance = (n) => {
  try { localStorage.setItem('avance', Math.max(n, leerAvance())); } catch { /* sin almacenamiento */ }
};

const nivel = crearNivel(escena, controles, (gano) => {
  modo = 'fin';
  espera = setTimeout(() => {
    audio.musica('campo');
    $('titulo').textContent = gano ? '¡Victoria!' : 'Goliat venció esta vez';
    $('texto').textContent = gano
      ? '«Tú vienes á mí con espada y lanza y escudo; mas yo vengo á ti en el nombre de Jehová de los ejércitos». 1\u00a0Samuel\u00a017:45 (RV\u00a01909)'
      : 'Muévete, espera a que baje el escudo y usa la fe.';
    mostrar('final');
  }, 1800);
});

const historia = crearHistoria(escena, controles, {
  alBatalla: () => empezarBatalla(),
  alTerminarCapitulo() {
    guardarAvance(capitulo + 1);
    empezarCapitulo(capitulo + 1);
  },
});

function mostrar(id) {
  ['menu', 'capitulos', 'final', 'tarjeta'].forEach((p) => { $(p).hidden = p !== id; });
  $('hud').hidden = id !== null;
}

function detener() {
  clearTimeout(espera);
  controles.reiniciar();
  historia.ocultar();
  nivel.mostrar(false);
}

function irMenu(pantalla = 'menu') {
  detener();
  modo = 'menu';
  nivel.mostrar(true);
  nivel.reiniciar();
  nivel.actualizar(0);
  audio.musica('campo');
  const avance = leerAvance();
  $('continuar').hidden = avance === 0 || avance >= CAPITULOS.length;
  mostrar(pantalla);
}

// Tarjeta con el título del capítulo antes de jugarlo.
function empezarCapitulo(n) {
  if (n >= CAPITULOS.length) return irMenu('capitulos');
  detener();
  capitulo = n;
  modo = 'tarjeta';
  audio.musica('campo');
  const c = CAPITULOS[n];
  $('numero').textContent = `Capítulo ${n + 1} de ${CAPITULOS.length}`;
  $('nombre').textContent = c.titulo;
  $('cita').textContent = c.cita.replaceAll(' ', '\u00a0');
  mostrar('tarjeta');
}

function jugarCapitulo() {
  modo = 'historia';
  enHistoria = true;
  mostrar(null);
  $('barras').hidden = $('orar').hidden = $('aviso').hidden = true;
  historia.empezar(capitulo);
}

function empezarBatalla() {
  detener();
  modo = 'batalla';
  mostrar(null);
  $('barras').hidden = $('orar').hidden = $('aviso').hidden = $('joystick').hidden = $('lanzar').hidden = false;
  $('dialogo').hidden = $('objetivo').hidden = true;
  $('piedras').hidden = false;
  nivel.mostrar(true);
  nivel.reiniciar();
  audio.musica('batalla');
}

function botonSonido() {
  document.querySelectorAll('.sonido').forEach((b) => { b.textContent = audio.silencio ? 'Sonido: no' : 'Sonido: sí'; });
}

$('lista').innerHTML = CAPITULOS.map((c, i) => `<button class="btn" data-cap="${i}">${i + 1}. ${c.titulo}</button>`).join('');
document.addEventListener('pointerdown', () => { audio.activar(); }, { capture: true });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  audio.activar();
  if (b.dataset.cap) empezarCapitulo(Number(b.dataset.cap));
});
$('jugar').addEventListener('click', () => empezarCapitulo(0));
$('continuar').addEventListener('click', () => empezarCapitulo(leerAvance()));
$('verCapitulos').addEventListener('click', () => irMenu('capitulos'));
$('volverMenu').addEventListener('click', () => irMenu());
$('volverLista').addEventListener('click', () => irMenu('capitulos'));
$('comenzar').addEventListener('click', jugarCapitulo);
$('siguiente').addEventListener('click', () => historia.siguiente());
$('atras').addEventListener('click', () => { if (!historia.atras()) empezarCapitulo(capitulo); });
$('salir').addEventListener('click', () => irMenu(enHistoria ? 'capitulos' : 'menu'));
$('finalVolver').addEventListener('click', () => irMenu('capitulos'));
$('repetir').addEventListener('click', () => { guardarAvance(capitulo); empezarBatalla(); });
document.querySelectorAll('.sonido').forEach((b) => b.addEventListener('click', () => { audio.alternar(); botonSonido(); }));

irMenu();
botonSonido();

$('jugar').disabled = true;
$('jugar').textContent = 'Cargando…';
Promise.all([nivel.listo, historia.listo]).then(
  () => { $('jugar').disabled = false; $('jugar').textContent = 'Historia'; },
  () => { $('jugar').textContent = 'Recarga la página'; },
);

let antes = performance.now();
escena.renderer.setAnimationLoop((ahora) => {
  const dt = Math.min(0.05, (ahora - antes) / 1000);
  antes = ahora;
  if (modo === 'batalla') nivel.actualizar(dt);
  if (modo === 'historia') historia.actualizar(dt);
  nivel.animar(dt);
  historia.animar(dt);
  escena.renderer.render(escena.scene, escena.camara);
});
