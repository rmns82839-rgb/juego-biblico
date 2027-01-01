// Trivia por turnos: varios jugadores o equipos con un solo celular.
import { PREGUNTAS } from './preguntas.js';
import { audio } from './audio.js';
import { decir, callar } from './voz.js';

const $ = (id) => document.getElementById(id);
const SEGUNDOS = 20;
const MIN = 2;
const MAX = 6;

const revolver = (lista) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const boton = (texto, alTocar) => {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = texto;
  b.addEventListener('click', alTocar);
  return b;
};

export function crearGrupo(mostrar, alMenu) {
  let cuantos = MIN;
  let rondas = 3;
  let jugadores = [];
  let mazo = [];
  let turno = 0;
  let reloj;
  let limite;

  const parar = () => { clearInterval(reloj); callar(); };

  function pintarNombres() {
    const escritos = [...$('nombres').querySelectorAll('input')].map((i) => i.value);
    $('nombres').replaceChildren(...Array.from({ length: cuantos }, (_, i) => {
      const e = document.createElement('input');
      e.maxLength = 14;
      e.placeholder = `Jugador ${i + 1}`;
      e.value = escritos[i] ?? '';
      e.autocomplete = 'off';
      return e;
    }));
    $('cuantosJuegan').textContent = `${cuantos} jugadores`;
    $('menos').disabled = cuantos === MIN;
    $('mas').disabled = cuantos === MAX;
    document.querySelectorAll('[data-rondas]').forEach((b) => b.classList.toggle('activo', Number(b.dataset.rondas) === rondas));
  }

  function abrir() {
    parar();
    pintarNombres();
    mostrar('grupo');
  }

  function empezar() {
    jugadores = [...$('nombres').querySelectorAll('input')].map((e) => ({ nombre: e.value.trim() || e.placeholder, puntos: 0, aciertos: 0 }));
    mazo = revolver(PREGUNTAS).slice(0, jugadores.length * rondas);
    turno = 0;
    anunciar();
  }

  const actual = () => jugadores[turno % jugadores.length];

  function anunciar() {
    parar();
    $('deQuien').textContent = actual().nombre;
    $('cual').textContent = `Pregunta ${Math.floor(turno / jugadores.length) + 1} de ${rondas}`;
    mostrar('turno');
  }

  function responder(elegida) {
    parar();
    const [, correcta, , , cita] = mazo[turno];
    const queda = Math.max(0, (limite - performance.now()) / 1000);
    const acierto = elegida === correcta;
    const puntos = acierto ? 100 + Math.round(queda) * 5 : 0;
    actual().puntos += puntos;
    if (acierto) { actual().aciertos++; audio.victoria(); } else audio.error();
    $('respuestas').querySelectorAll('button').forEach((b) => {
      b.disabled = true;
      if (b.textContent === correcta) b.classList.add('bien');
      else if (b.textContent === elegida) b.classList.add('mal');
    });
    $('resultado').textContent = `${acierto ? `¡Correcto! +${puntos}` : elegida ? 'No es esa' : 'Se acabó el tiempo'}\n${cita.replaceAll(' ', '\u00a0')}`;
    $('otroTurno').hidden = false;
    $('otroTurno').textContent = turno + 1 === mazo.length ? 'Ver resultados' : 'Siguiente';
  }

  function preguntar() {
    const [pregunta, ...resto] = mazo[turno];
    $('juegaAhora').textContent = actual().nombre;
    $('enunciado').textContent = pregunta;
    $('resultado').textContent = '';
    $('otroTurno').hidden = true;
    $('respuestas').replaceChildren(...revolver(resto.slice(0, 3)).map((t) => boton(t, () => responder(t))));
    limite = performance.now() + SEGUNDOS * 1000;
    const pintar = () => {
      const queda = Math.max(0, (limite - performance.now()) / 1000);
      $('tiempo').style.width = `${(queda / SEGUNDOS) * 100}%`;
      $('segundos').textContent = `${Math.ceil(queda)}\u00a0s`;
      if (queda <= 0) responder(null);
    };
    mostrar('trivia');
    parar();
    reloj = setInterval(pintar, 200);
    pintar();
    decir(pregunta);
  }

  function seguir() {
    turno++;
    if (turno < mazo.length) return anunciar();
    const orden = [...jugadores].sort((a, b) => b.puntos - a.puntos);
    const empate = orden[1].puntos === orden[0].puntos;
    $('ganador').textContent = empate ? '¡Empate!' : `¡Gana ${orden[0].nombre}!`;
    $('puntajes').replaceChildren(...orden.map((j) => {
      const li = document.createElement('li');
      const lugar = 1 + orden.filter((o) => o.puntos > j.puntos).length;
      li.innerHTML = '<b></b><span></span><small></small>';
      li.children[0].textContent = `${lugar}.`;
      li.children[1].textContent = j.nombre;
      li.children[2].textContent = `${j.puntos}\u00a0puntos · ${j.aciertos}\u00a0de\u00a0${rondas}`;
      return li;
    }));
    audio.victoria();
    mostrar('tabla');
  }

  $('menos').addEventListener('click', () => { cuantos = Math.max(MIN, cuantos - 1); pintarNombres(); });
  $('mas').addEventListener('click', () => { cuantos = Math.min(MAX, cuantos + 1); pintarNombres(); });
  document.querySelectorAll('[data-rondas]').forEach((b) => b.addEventListener('click', () => { rondas = Number(b.dataset.rondas); pintarNombres(); }));
  $('empezarGrupo').addEventListener('click', empezar);
  $('volverGrupo').addEventListener('click', alMenu);
  $('salirTurno').addEventListener('click', abrir);
  $('listoTurno').addEventListener('click', preguntar);
  $('salirTrivia').addEventListener('click', abrir);
  $('otroTurno').addEventListener('click', seguir);
  $('tablaMenu').addEventListener('click', alMenu);
  $('otraVez').addEventListener('click', abrir);

  return { abrir };
}
