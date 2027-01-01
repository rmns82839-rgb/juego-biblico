import './estilos.css';
import { crearEscena } from './escena.js';
import { crearControles } from './controles.js';
import { crearNivel } from './nivel.js';
import { crearHistoria } from './historia.js';
import { crearGuerra } from './guerra.js';
import { crearGrupo } from './grupo.js';
import { nombresDeRetos, logrados, cumplir, preguntaExtra, ganarExtra } from './retos.js';
import { CAPITULOS } from './capitulos.js';
import { audio } from './audio.js';
import { voz, decir, callar } from './voz.js';
import { crearEfectos } from './efectos.js';
import { leer, guardar, MEJORAS, PRECIOS, nivelDe, monedas, sumarMonedas, comprar, VERSICULOS, tieneVersiculo, guardarVersiculo, poder, gananciaDe } from './datos.js';

const $ = (id) => document.getElementById(id);
const escena = crearEscena($('juego'));
const controles = crearControles();
const efectos = crearEfectos(escena);
let modo = 'menu'; // menu | historia | batalla | guerra
let capitulo = 0;
let espera;

const leerAvance = () => leer('avance', 0);
if (leer('version', 1) < 2) {
  const avance = leerAvance();
  if (avance > 2) {
    const estrellas = leer('estrellas', []);
    estrellas.splice(2, 0, 0);
    guardar('estrellas', estrellas);
    guardar('avance', avance + 1);
  }
  guardar('version', 2);
}
// Versión 3: la huida, Adulam, En-gadi y la corona se agregaron en el camino.
if (leer('version', 1) < 3) {
  const avance = leerAvance();
  const estrellas = leer('estrellas', []);
  if (estrellas.length > 10) { estrellas.splice(10, 0, 0, 0, 0); guardar('estrellas', estrellas); }
  if (avance > 10) guardar('avance', avance + 3);
  guardar('versiculos', leer('versiculos', []).map((n) => (n === 10 ? 13 : n)));
  guardar('version', 3);
}
// Versión 4: orden de la Biblia, la coronación va antes de la guerra de los valientes.
if (leer('version', 1) < 4) {
  const estrellas = leer('estrellas', []);
  if (estrellas.length > 13) {
    [estrellas[13], estrellas[14]] = [estrellas[14] ?? 0, estrellas[13] ?? 0];
    guardar('estrellas', Array.from(estrellas, (n) => n ?? 0));
  }
  if (leerAvance() === 14) guardar('avance', 13);
  guardar('versiculos', leer('versiculos', []).map((n) => (n === 13 ? 14 : n === 14 ? 13 : n)));
  guardar('version', 4);
}
// Los desafíos grandes son las paradas sin pergamino.
const pasoFinal = (n) => CAPITULOS[n].pasos.at(-1);
const dibujoEstrellas = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

// Pantalla de resultado: sirve para cada parada del camino.
function pintarRetos(id, hechos) {
  $(id).replaceChildren(...nombresDeRetos(capitulo).map((nombre, i) => {
    const li = document.createElement('li');
    li.className = hechos[i] ? 'hecho' : '';
    li.innerHTML = '<i></i><span></span>';
    li.children[0].textContent = hechos[i] ? '★' : '☆';
    li.children[1].textContent = nombre;
    return li;
  }));
}

// Una pregunta de la Biblia que da monedas, una sola vez por parada.
function pintarExtra(gano) {
  const q = gano ? preguntaExtra(capitulo) : null;
  $('extra').hidden = !q;
  if (!q) return;
  const [pregunta, correcta, ...resto] = q;
  const cita = resto.pop();
  $('abrirExtra').hidden = false;
  $('cuerpoExtra').hidden = true;
  $('extraPregunta').textContent = pregunta;
  $('extraOpciones').replaceChildren(...[correcta, ...resto].sort(() => Math.random() - 0.5).map((texto) => {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = texto;
    b.addEventListener('click', () => {
      const si = texto === correcta;
      $('extraOpciones').querySelectorAll('button').forEach((o) => {
        o.disabled = true;
        if (o.textContent === correcta) o.classList.add('bien');
        else if (o === b) o.classList.add('mal');
      });
      if (si) { sumarMonedas(10); ganarExtra(capitulo); audio.victoria(); } else audio.error();
      $('extraPregunta').textContent = `${si ? '¡Correcto! +10\u00a0monedas' : 'No es esa'}\n${cita.replaceAll(' ', '\u00a0')}`;
    });
    return b;
  }));
  $('abrirExtra').onclick = () => {
    $('abrirExtra').hidden = true;
    $('cuerpoExtra').hidden = false;
    decir(pregunta);
  };
}

function terminar(gano, datos, texto, extra = 0) {
  modo = 'fin';
  let premio = 0;
  let estrellas = 0;
  let hechos = [];
  let crecio = '';
  if (gano) {
    const todas = leer('estrellas', []);
    // Una estrella por cada reto cumplido.
    const { ahora, total } = cumplir(capitulo, datos);
    hechos = ahora;
    estrellas = ahora.filter(Boolean).length;
    // Más monedas por estrellas nuevas; repetir también suma un poco.
    premio = 5 + Math.max(0, total - (todas[capitulo] ?? 0)) * 10 + extra;
    // La primera vez que se supera una parada, David crece.
    if (!todas[capitulo]) crecio = gananciaDe(capitulo).map((n, i) => (n ? `+${n}\u00a0${i ? 'fe' : 'fuerza'}` : '')).filter(Boolean).join(' · ');
    todas[capitulo] = Math.max(total, todas[capitulo] ?? 0);
    const saldo = monedas() + premio; // antes de guardar las estrellas
    guardar('estrellas', todas);
    guardar('monedas', saldo);
    if (!CAPITULOS[capitulo].pergamino) guardarVersiculo(capitulo);
    guardar('avance', Math.max(capitulo + 1, leerAvance()));
  }
  const ultimo = capitulo === CAPITULOS.length - 1;
  const guerra = pasoFinal(capitulo).tipo === 'guerra';
  $('titulo').textContent = gano ? (CAPITULOS[capitulo].pergamino ? '¡Desafío superado!' : '¡Victoria!') : guerra ? 'Los filisteos vencieron' : 'Goliat venció esta vez';
  $('estrellas').textContent = gano ? dibujoEstrellas(estrellas) : '';
  $('texto').textContent = texto;
  $('premio').textContent = gano ? [`+${premio}\u00a0monedas`, crecio].filter(Boolean).join('\n') : '';
  $('seguir').hidden = !gano || ultimo;
  $('retosFinal').hidden = !gano;
  if (gano) pintarRetos('retosFinal', hechos);
  pintarExtra(gano);
  mostrar('final');
}

const nivel = crearNivel(escena, controles, efectos, (gano, vida, piedras) => {
  modo = 'fin';
  espera = setTimeout(() => {
    audio.musica('campo');
    terminar(gano, { vida, piedras }, gano
      ? '«Tú vienes á mí con espada y lanza y escudo; mas yo vengo á ti en el nombre de Jehová de los ejércitos». 1\u00a0Samuel\u00a017:45 (RV\u00a01909)'
      : 'Muévete, espera a que baje el escudo y usa la fe.');
  }, 1800);
});

const guerra = crearGuerra(escena, efectos, (gano, vida, vencidos, segundos) => {
  modo = 'fin';
  espera = setTimeout(() => {
    audio.musica('campo');
    terminar(gano, { vida, segundos }, !gano
      ? 'Combina las tropas: lanzas contra espadas, espadas contra hondas y hondas contra lanzas.'
      : capitulo === CAPITULOS.length - 1
        ? `Venciste ${vencidos.toLocaleString('es-CO')}. «Y David iba creciendo y aumentándose, y Jehová Dios de los ejércitos era con él». 2\u00a0Samuel\u00a05:10`
        : `Venciste ${vencidos.toLocaleString('es-CO')}. «Saúl hirió sus miles, y David sus diez miles». 1\u00a0Samuel\u00a018:7`);
  }, 2200);
});

const historia = crearHistoria(escena, controles, efectos, {
  alBatalla: () => empezarBatalla(),
  alGuerra: (n) => empezarGuerra(n),
  alTerminarCapitulo(errores, extra) {
    historia.ocultar();
    audio.victoria();
    const c = CAPITULOS[capitulo];
    terminar(true, { errores }, c.final ?? c.desafio, extra);
  },
});

function mostrar(id) {
  ['menu', 'mapa', 'tienda', 'versiculos', 'final', 'tarjeta', 'grupo', 'turno', 'trivia', 'tabla'].forEach((p) => { $(p).hidden = p !== id; });
  $('hud').hidden = id !== null;
}

function detener() {
  callar();
  clearTimeout(espera);
  controles.reiniciar();
  historia.ocultar();
  nivel.mostrar(false);
  guerra.ocultar();
}

// El sendero se dibuja de abajo (inicio) hacia arriba (Goliat).
function pintarMapa() {
  const avance = leerAvance();
  const estrellas = leer('estrellas', []);
  const paradas = CAPITULOS.map((c, i) => {
    const b = document.createElement('button');
    const jefe = !c.pergamino;
    b.className = `parada ${c.tema} ${i % 2 ? 'der' : 'izq'}${jefe ? ' jefe' : ''}${i === avance ? ' actual' : ''}`;
    b.disabled = i > avance;
    b.dataset.cap = i;
    b.innerHTML = `<i>${i > avance ? '🔒' : jefe ? '⚔' : i + 1}</i><b>${c.titulo}</b><small>${dibujoEstrellas(estrellas[i] ?? 0)}</small>`;
    return b;
  });
  $('sendero').replaceChildren(...paradas.reverse());
  $('total').textContent = `★ ${estrellas.reduce((a, n) => a + (n || 0), 0)} de ${CAPITULOS.length * 3}\nFuerza ${poder().fuerza} · Fe ${poder().fe}`;
}

function irMenu(pantalla = 'menu') {
  detener();
  modo = 'menu';
  escena.ponerTema('valle');
  nivel.mostrar(true);
  nivel.reiniciar();
  nivel.actualizar(0);
  audio.musica('campo');
  if (pantalla === 'mapa') pintarMapa();
  mostrar(pantalla);
  if (pantalla === 'mapa') $('sendero').querySelector('.parada:not([disabled])')?.scrollIntoView({ block: 'center' });
}

function pintarTienda() {
  $('bolsa').textContent = `Tienes ${monedas()}\u00a0monedas`;
  $('mejoras').replaceChildren(...MEJORAS.map((m) => {
    const nivel = nivelDe(m.id);
    const b = document.createElement('button');
    b.className = 'btn';
    b.disabled = nivel >= PRECIOS.length || monedas() < PRECIOS[nivel];
    b.innerHTML = `<span>${m.nombre}</span><small>${m.efecto}</small><small>${'●'.repeat(nivel)}${'○'.repeat(PRECIOS.length - nivel)}</small><span>${nivel >= PRECIOS.length ? 'Completa' : `${PRECIOS[nivel]}\u00a0monedas`}</span>`;
    b.addEventListener('click', () => { if (comprar(m.id)) { audio.victoria(); pintarTienda(); } });
    return b;
  }));
}

function pintarVersiculos() {
  const hallados = VERSICULOS.filter((v, i) => tieneVersiculo(i)).length;
  $('cuantos').textContent = `${hallados} de ${VERSICULOS.length} encontrados`;
  $('listaVersiculos').replaceChildren(...VERSICULOS.map(([cita, texto], i) => {
    const li = document.createElement('li');
    const si = tieneVersiculo(i);
    li.className = si ? '' : 'falta';
    // Tocar un versículo encontrado lo lee en voz alta.
    if (si) li.addEventListener('click', () => decir(`${cita.replace(/(\d+):(\d+)/, 'capítulo $1, versículo $2')}. ${texto}`));
    li.innerHTML = si ? `<b>${cita}</b><span>${texto}</span>` : `<b>Parada ${i + 1}</b><span>${CAPITULOS[i].pergamino ? 'Busca el pergamino' : 'Completa la parada'}</span>`;
    return li;
  }));
}

// Tarjeta con el título de la parada antes de jugarla.
function empezarCapitulo(n) {
  detener();
  capitulo = n;
  modo = 'tarjeta';
  audio.musica('campo');
  const c = CAPITULOS[n];
  escena.ponerTema(c.tema);
  $('numero').textContent = `Parada ${n + 1} de ${CAPITULOS.length}`;
  $('nombre').textContent = c.titulo;
  $('cita').textContent = c.cita.replaceAll(' ', '\u00a0');
  $('reto').textContent = `Desafío: ${c.desafio}`;
  pintarRetos('retosTarjeta', logrados(n));
  mostrar('tarjeta');
}

function jugarCapitulo() {
  modo = 'historia';
  mostrar(null);
  $('barras').hidden = $('orar').hidden = $('aviso').hidden = true;
  historia.empezar(capitulo);
}

function empezarBatalla() {
  detener();
  modo = 'batalla';
  mostrar(null);
  escena.ponerTema('valle');
  $('barras').hidden = $('orar').hidden = $('aviso').hidden = $('joystick').hidden = $('lanzar').hidden = false;
  $('dialogo').hidden = $('objetivo').hidden = true;
  $('piedras').hidden = false;
  nivel.mostrar(true);
  nivel.reiniciar();
  audio.musica('batalla');
}

function empezarGuerra(n) {
  detener();
  modo = 'guerra';
  mostrar(null);
  escena.ponerTema(CAPITULOS[capitulo].tema);
  $('barras').hidden = false;
  $('dialogo').hidden = $('objetivo').hidden = $('orar').hidden = $('lanzar').hidden = $('joystick').hidden = true;
  guerra.empezar(n);
  audio.musica('batalla');
}

function botonSonido() {
  document.querySelectorAll('.sonido').forEach((b) => { b.textContent = audio.silencio ? 'Sonido: no' : 'Sonido: sí'; });
  document.querySelectorAll('.voz').forEach((b) => { b.textContent = voz.activa ? 'Voz: sí' : 'Voz: no'; });
}

document.addEventListener('pointerdown', () => { audio.activar(); }, { capture: true });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  audio.activar();
  if (b.dataset.cap) empezarCapitulo(Number(b.dataset.cap));
});
$('jugar').addEventListener('click', () => irMenu('mapa'));
const grupo = crearGrupo(mostrar, () => mostrar('menu'));
$('enGrupo').addEventListener('click', () => grupo.abrir());
$('verTienda').addEventListener('click', () => { pintarTienda(); mostrar('tienda'); });
$('verVersiculos').addEventListener('click', () => { pintarVersiculos(); mostrar('versiculos'); });
$('volverTienda').addEventListener('click', () => irMenu('mapa'));
$('volverVersiculos').addEventListener('click', () => irMenu('mapa'));
document.querySelectorAll('.voz').forEach((b) => b.addEventListener('click', () => { voz.alternar(); botonSonido(); }));
$('volverMenu').addEventListener('click', () => irMenu());
$('volverLista').addEventListener('click', () => irMenu('mapa'));
$('comenzar').addEventListener('click', jugarCapitulo);
$('siguiente').addEventListener('click', () => historia.siguiente());
$('atras').addEventListener('click', () => { if (!historia.atras()) empezarCapitulo(capitulo); });
$('salir').addEventListener('click', () => irMenu('mapa'));
$('finalVolver').addEventListener('click', () => irMenu('mapa'));
$('seguir').addEventListener('click', () => empezarCapitulo(capitulo + 1));
$('repetir').addEventListener('click', () => {
  const paso = pasoFinal(capitulo);
  if (paso.tipo === 'batalla') empezarBatalla();
  else if (paso.tipo === 'guerra') empezarGuerra(paso.nivel);
  else empezarCapitulo(capitulo);
});
document.querySelectorAll('.sonido').forEach((b) => b.addEventListener('click', () => { audio.alternar(); if (audio.silencio) callar(); botonSonido(); }));

irMenu();
botonSonido();

$('jugar').disabled = true;
$('jugar').textContent = 'Cargando…';
Promise.all([nivel.listo, historia.listo, guerra.listo]).then(
  () => { $('jugar').disabled = false; $('jugar').textContent = 'Jugar'; },
  () => { $('jugar').textContent = 'Recarga la página'; },
);

efectos.seguir(nivel.david);
efectos.seguir(historia.david);

let antes = performance.now();
escena.renderer.setAnimationLoop((ahora) => {
  const dt = Math.min(0.05, (ahora - antes) / 1000);
  antes = ahora;
  if (modo === 'batalla') nivel.actualizar(dt);
  if (modo === 'historia') historia.actualizar(dt);
  if (modo === 'guerra') guerra.actualizar(dt);
  nivel.animar(dt);
  historia.animar(dt);
  guerra.animar(dt);
  efectos.actualizar(dt);
  efectos.dibujar(dt);
});

// PWA: guarda el juego en el celular y permite instalarlo.
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
let instalacion;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  instalacion = e;
  $('instalar').hidden = false;
});
$('instalar').addEventListener('click', () => {
  instalacion?.prompt();
  $('instalar').hidden = true;
});
