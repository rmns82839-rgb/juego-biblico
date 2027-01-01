import * as THREE from 'three';
import { crearPersonaje, tela } from './personajes.js';
import { oveja, fiera, caminar, corona, armaduraSaul, arpa, mesaComida, pieza } from './objetos.js';
import { CAPITULOS } from './capitulos.js';
import { audio } from './audio.js';
import { decir, callar } from './voz.js';
import { crearArpa } from './arpa.js';
import { crearEncuadre } from './encuadre.js';
import { crearMinimapa } from './minimapa.js';
import { nivelDe, tieneVersiculo, guardarVersiculo, VERSICULOS } from './datos.js';

const $ = (id) => document.getElementById(id);
const DAVID = '/modelos/david.glb';
const GUERRERO = '/modelos/goliat.glb';
const SIN_ARMAS = ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Throwable', 'Rogue_Cape'];
const ESCUDOS = ['1H_Sword_Offhand', '2H_Sword', 'Badge_Shield', 'Rectangle_Shield', 'Spike_Shield'];
const DESARMADO = [...ESCUDOS, '1H_Sword', 'Round_Shield', 'Knight_Helmet'];

const conTela = (color) => (o) => { o.material = o.material.clone(); o.material.map = tela(o.material.map, color); };
const conTinte = (color) => (o) => {
  if (o.name.startsWith('Knight_Head')) return;
  o.material = o.material.clone();
  o.material.color.set(color);
};
const pastor = (color, altura = 2.1) => ({ url: DAVID, altura, ocultar: SIN_ARMAS, pintar: conTela(color) });
const guerrero = (color, altura, ocultar = DESARMADO) => ({ url: GUERRERO, altura, ocultar, pintar: conTinte(color) });

const ELENCO = {
  david: pastor([232, 220, 192]),
  isai: pastor([150, 105, 70], 2.4),
  samuel: pastor([245, 245, 250], 2.6),
  eliab: guerrero(0xc9785a, 2.8),
  abinadab: guerrero(0x8fae6a, 2.6),
  soldado: guerrero(0xb9a27c, 2.6, [...ESCUDOS, '1H_Sword', 'Knight_Cape']),
  saul: guerrero(0xb78cff, 2.9),
  goliat: guerrero(0xffc25a, 4.6, [...ESCUDOS, 'Knight_Cape']),
  jonatan: pastor([70, 110, 200], 2.5),
};
const NOMBRES = { David: 'david', 'Isaí': 'isai', Samuel: 'samuel', Eliab: 'eliab', Soldado: 'soldado', 'Saúl': 'saul', Goliat: 'goliat', 'Jonatán': 'jonatan', Anciano: 'isai' };

export function crearHistoria({ scene, camara, ponerTema }, controles, efectos, { alBatalla, alGuerra, alTerminarCapitulo }) {
  const actores = {};
  for (const [nombre, datos] of Object.entries(ELENCO)) {
    actores[nombre] = crearPersonaje(datos);
    actores[nombre].g.visible = false;
    scene.add(actores[nombre].g);
  }
  const laCorona = corona();
  laCorona.position.y = 2.85;
  actores.saul.g.add(laCorona);
  const coronaDavid = corona();
  coronaDavid.position.y = 2.15;
  coronaDavid.scale.setScalar(0.85);
  actores.david.g.add(coronaDavid);
  const armadura = armaduraSaul();
  actores.david.g.add(armadura);

  const encuadrar = crearEncuadre(camara);
  const radar = crearMinimapa();
  const elArpa = arpa();
  actores.david.g.add(elArpa);
  const tocador = crearArpa(() => errores++);

  let decorado = new THREE.Group();
  scene.add(decorado);
  let cap;
  let indice = 0;
  let paso;
  let temporal;
  let meta;
  let t = 0;
  let errores = 0;
  let extra = 0;
  let numero = 0;
  let aviso;
  // Pergamino escondido con un versículo.
  const pergamino = new THREE.Group();
  pieza(pergamino, new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12), 0xf3e2b3, 0, 0.8, 0).rotation.z = Math.PI / 2;
  [-0.5, 0.5].forEach((x) => { pieza(pergamino, new THREE.CylinderGeometry(0.27, 0.27, 0.12, 12), 0x9a6a2f, x, 0.8, 0).rotation.z = Math.PI / 2; });
  pieza(pergamino, new THREE.TorusGeometry(0.75, 0.05, 8, 28), 0xffe27a, 0, 0.12, 0).rotation.x = Math.PI / 2;
  pergamino.visible = false;
  scene.add(pergamino);
  const foco = new THREE.Vector3();

  const david = () => actores.david.g.position;

  function limpiarTemporal() {
    if (temporal) scene.remove(temporal);
    temporal = new THREE.Group();
    scene.add(temporal);
    meta = null;
  }

  function panel(modo) {
    $('dialogo').hidden = modo !== 'dialogo';
    $('joystick').hidden = modo === 'dialogo' || modo === 'arpa';
    $('lanzar').hidden = modo !== 'fiera';
    $('objetivo').hidden = modo === 'dialogo' || modo === 'arpa';
    if (modo === 'dialogo') {
      $('opciones').hidden = true;
      $('botonesDialogo').hidden = false;
    }
  }

  // El estado de la armadura depende solo de los pasos ya recorridos.
  function ajustarArmadura() {
    armadura.visible = cap.pasos.slice(0, indice + 1).filter((p) => p.tipo === 'armadura').pop()?.poner ?? false;
  }

  const aro = (x, z) => {
    const m = pieza(temporal, new THREE.TorusGeometry(0.9, 0.12, 8, 28), 0xffd45a, x, 0.15, z);
    m.rotation.x = Math.PI / 2;
    return m;
  };

  function preguntar() {
    panel('dialogo');
    $('botonesDialogo').hidden = true;
    $('opciones').hidden = false;
    $('quien').textContent = paso.quien;
    $('frase').textContent = paso.pregunta;
    $('opciones').replaceChildren(...paso.opciones.map((texto, n) => {
      const b = document.createElement('button');
      b.className = 'btn';
      b.textContent = texto;
      b.addEventListener('click', () => {
        if (n === paso.correcta) { audio.piedra(); return entrar(indice + 1); }
        errores++;
        audio.error();
        b.disabled = true;
        $('frase').textContent = `No es esa. ${paso.pregunta}`;
      });
      return b;
    }));
    audio.hablar();
    decir(paso.pregunta, paso.quien);
  }

  function prepararCamino() {
    const u = { cosas: [], obstaculos: [], reloj: 0.6, tomadas: 0, inmune: 0 };
    david().set(0, 0, 15);
    foco.copy(david());
    meta = aro(0, -30);
    for (let n = 0; n < 6; n++) {
      const geo = paso.cosa === 'pan' ? new THREE.SphereGeometry(0.4, 10, 8) : new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14);
      const m = pieza(temporal, geo, paso.cosa === 'pan' ? 0xc8853c : 0xf7d455, [-3, 2, -1, 3, -2, 1][n], 0.6, 8 - n * 6.4);
      if (paso.cosa === 'pan') m.scale.y = 0.6;
      u.cosas.push(m);
    }
    temporal.userData = u;
  }

  function crearObstaculo() {
    const g = new THREE.Group();
    if (paso.obstaculo === 'roca') pieza(g, new THREE.DodecahedronGeometry(0.9), 0x6f5b45, 0, 0.9, 0);
    else {
      pieza(g, new THREE.BoxGeometry(1.8, 0.7, 1.1), 0x7a522b, 0, 0.9, 0);
      [-0.95, 0.95].forEach((x) => { pieza(g, new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12), 0x3d2813, x, 0.45, 0).rotation.z = Math.PI / 2; });
    }
    temporal.add(g);
    return g;
  }

  function recorrerCamino(dt) {
    const u = temporal.userData;
    const d = david();
    u.reloj -= dt;
    u.inmune -= dt;
    // Las rocas bajan por el camino; las carretas lo atraviesan de lado.
    if (u.reloj <= 0 && d.z > -24) {
      const o = crearObstaculo();
      if (paso.obstaculo === 'roca') {
        o.position.set(THREE.MathUtils.clamp(d.x + (Math.random() - 0.5) * 6, -4.5, 4.5), 0, d.z - 18);
        o.userData.v = [0, 8];
      } else {
        const lado = Math.random() < 0.5 ? -1 : 1;
        o.position.set(lado * 9, 0, d.z - 5 - Math.random() * 4);
        o.userData.v = [-lado * 5, 0];
      }
      u.obstaculos.push(o);
      u.reloj = paso.obstaculo === 'roca' ? 0.9 : 1.1;
    }
    for (let i = u.obstaculos.length - 1; i >= 0; i--) {
      const o = u.obstaculos[i];
      o.position.x += o.userData.v[0] * dt;
      o.position.z += o.userData.v[1] * dt;
      if (paso.obstaculo === 'roca') o.children[0].rotation.x += 6 * dt;
      const choque = u.inmune <= 0 && Math.hypot(o.position.x - d.x, o.position.z - d.z) < 1.3;
      if (choque) {
        errores++;
        u.inmune = 1.2;
        d.z = Math.min(15, d.z + 4);
        actores.david.accion('Hit_A', 0.5);
        audio.golpe();
        efectos.sacudir(0.4);
      }
      if (choque || o.position.z > d.z + 14 || Math.abs(o.position.x) > 10) {
        temporal.remove(o);
        u.obstaculos.splice(i, 1);
      }
    }
    u.cosas.forEach((m) => {
      if (!m.visible) return;
      m.rotation.y += 2 * dt;
      if (Math.hypot(m.position.x - d.x, m.position.z - d.z) < 1) {
        m.visible = false;
        u.tomadas++;
        extra += 2;
        efectos.estallido(m.position, 0xffe27a, 12, 3);
        audio.piedra();
      }
    });
    $('objetivo').textContent = `${paso.texto} · ${u.tomadas}/6`;
    meta.scale.setScalar(1 + Math.sin(t * 5) * 0.12);
    if (Math.hypot(d.x - meta.position.x, d.z - meta.position.z) < 1.8) {
      audio.victoria();
      entrar(indice + 1);
    }
  }

  function apuntarVasijas(dt) {
    const u = temporal.userData;
    const d = david();
    d.z = 5;
    u.recarga -= dt;
    u.vasijas.forEach((v, i) => { v.position.x = Math.sin(t * (0.8 + i * 0.35) + i * 2) * 5; });
    if (controles.accion) {
      controles.accion = false;
      if (u.recarga <= 0) {
        u.recarga = 0.7 * (1 - 0.15 * nivelDe('honda'));
        u.tiros.push(pieza(temporal, new THREE.SphereGeometry(0.22, 8, 8), 0x6f747a, d.x, 1.2, d.z - 0.5));
        actores.david.accion('Throw', 0.5);
        actores.david.g.rotation.y = Math.PI;
        audio.honda();
      }
    }
    controles.soltado = false;
    for (let i = u.tiros.length - 1; i >= 0; i--) {
      const m = u.tiros[i];
      const antes = m.position.z;
      m.position.z -= 20 * dt;
      const j = u.vasijas.findIndex((v) => antes >= v.position.z && m.position.z <= v.position.z && Math.abs(v.position.x - m.position.x) < 0.9);
      if (j >= 0) {
        efectos.estallido(u.vasijas[j].position.clone().setY(1.1), 0xb5623a, 26, 5);
        temporal.remove(u.vasijas[j]);
        u.vasijas.splice(j, 1);
        audio.escudo();
      }
      if (j >= 0 || m.position.z < -12) {
        if (j < 0) errores++;
        temporal.remove(m);
        u.tiros.splice(i, 1);
      }
    }
    $('objetivo').textContent = `Rompe las vasijas: faltan ${u.vasijas.length}`;
    if (!u.vasijas.length) { audio.victoria(); entrar(indice + 1); }
  }

  function prepararPersecucion() {
    david().set(0, 0, 18);
    foco.copy(david());
    const leon = fiera('león');
    leon.position.set(0, 0, 7);
    const cordero = oveja();
    cordero.scale.setScalar(0.55);
    temporal.add(leon, cordero);
    const rocas = [];
    for (let z = 10, n = 0; z > -30; z -= 3.6, n++) {
      const x = [-2.5, 1.8, 0, 3, -1.2, 2.4, -3][n % 7];
      rocas.push(pieza(temporal, new THREE.DodecahedronGeometry(0.8), 0x77705e, x, 0.5, z));
    }
    for (let z = 20; z > -34; z -= 2.5) [-5.4, 5.4].forEach((x) => pieza(temporal, new THREE.ConeGeometry(0.35, 1.1, 5), 0x446d32, x, 0.5, z));
    temporal.userData = { leon, cordero, rocas, tropiezo: 0, inmune: 0, salida: 1 };
  }

  // David corre solo; la palanca esquiva las rocas hasta alcanzar al león.
  function perseguir(dt) {
    const u = temporal.userData;
    const d = david();
    const a = actores.david;
    u.inmune -= dt;
    u.tropiezo -= dt;
    u.salida -= dt;
    const c = controles.leer();
    d.x = THREE.MathUtils.clamp(d.x + c.x * 6 * dt, -4.5, 4.5);
    d.z -= (u.tropiezo > 0 ? 2 : 6.4) * dt;
    a.g.rotation.y = Math.PI;
    a.estado('Running_A');
    const l = u.leon.position;
    l.z -= (u.salida > 0 ? 2 : 4.8) * dt;
    l.x = Math.sin(l.z * 0.35) * 2.5;
    u.leon.rotation.y = Math.PI + Math.cos(l.z * 0.35) * -0.5;
    caminar(u.leon, t, 0.8);
    l.y = Math.abs(Math.sin(t * 10)) * 0.25;
    u.cordero.position.set(l.x, l.y + 0.9, l.z - 1.1);
    for (const r of u.rocas) {
      if (u.inmune <= 0 && Math.hypot(r.position.x - d.x, r.position.z - d.z) < 1.1) {
        errores++;
        u.inmune = 1.4;
        u.tropiezo = 0.7;
        a.accion('Hit_A', 0.5);
        audio.golpe();
        efectos.sacudir(0.4);
        efectos.estallido(r.position, 0x9d916f, 12, 3);
      }
    }
    const separacion = d.z - l.z;
    $('objetivo').textContent = `¡Alcanza al león! Faltan ${Math.max(0, Math.ceil(separacion - 3))} pasos`;
    if (separacion < 3.2) {
      audio.rugido();
      return entrar(indice + 1);
    }
    // Si el león se aleja hasta el final del campo, se vuelve a empezar.
    if (l.z < -32) {
      errores++;
      entrar(indice);
    }
  }

  const CARGAS = [[-2, 7], [2.5, 2.5], [-2.5, -2.5], [1.8, -8]];
  const VISTA = 5.5;
  const APERTURA = 0.45;

  function prepararSigilo() {
    david().set(0, 0, 12);
    foco.copy(david());
    for (const [x, z] of CARGAS) {
      // En la cueva hay peñas; en el campamento, carga apilada.
      const cueva = cap.tema === 'cueva';
      pieza(temporal, cueva ? new THREE.DodecahedronGeometry(1.15) : new THREE.BoxGeometry(2.2, 1.4, 1.1), cueva ? 0x6e5a46 : 0x8a6236, x, 0.7, z);
      pieza(temporal, cueva ? new THREE.DodecahedronGeometry(0.65) : new THREE.BoxGeometry(1.2, 0.8, 0.9), cueva ? 0x85705a : 0xa97c46, x + 0.2, 1.8, z);
    }
    const guardias = [['eliab', 4.8, 0.7, 0], ['abinadab', -0.2, 0.55, 2], ['soldado', -5.5, 0.85, 4]].map(([nombre, z, ritmo, fase]) => {
      const cono = new THREE.Group();
      const abanico = new THREE.Mesh(
        new THREE.CircleGeometry(VISTA, 24, -APERTURA, APERTURA * 2),
        new THREE.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: 0.32, depthWrite: false }),
      );
      abanico.rotation.x = -Math.PI / 2;
      cono.add(abanico);
      temporal.add(cono);
      return { a: actores[nombre], z, ritmo, fase, cono };
    });
    meta = aro(0, -12);
    temporal.userData = { guardias, reloj: 0, respiro: 0 };
  }

  // ¿Alguna carga queda entre el guardia y David?
  function tapado(desde, hasta) {
    const dx = hasta.x - desde.x;
    const dz = hasta.z - desde.z;
    return CARGAS.some(([x, z]) => {
      const k = THREE.MathUtils.clamp(((x - desde.x) * dx + (z - desde.z) * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(desde.x + dx * k - x, desde.z + dz * k - z) < 1;
    });
  }

  function esconderse(dt) {
    const u = temporal.userData;
    const d = david();
    u.reloj += dt;
    u.respiro -= dt;
    for (const [x, z] of CARGAS) {
      if (Math.abs(d.x - x) < 1.5 && Math.abs(d.z - z) < 0.95) d.z = z + (d.z > z ? 0.95 : -0.95);
    }
    for (const g of u.guardias) {
      const p = g.a.g.position;
      p.set(Math.sin(u.reloj * g.ritmo + g.fase) * 3.8, 0, g.z);
      const mira = Math.sin(u.reloj * g.ritmo * 1.7 + g.fase) * 0.9;
      g.a.g.rotation.y = mira;
      g.a.estado('Walking_A');
      g.cono.position.set(p.x, 0.06, p.z);
      g.cono.rotation.y = mira - Math.PI / 2;
      const dx = d.x - p.x;
      const dz = d.z - p.z;
      const angulo = Math.atan2(Math.sin(Math.atan2(dx, dz) - mira), Math.cos(Math.atan2(dx, dz) - mira));
      const visto = Math.hypot(dx, dz) < VISTA && Math.abs(angulo) < APERTURA && !tapado(p, d);
      if (visto && u.respiro <= 0) {
        errores++;
        u.respiro = 1.5;
        audio.error();
        efectos.sacudir(0.4);
        d.set(0, 0, 12);
        $('objetivo').textContent = '¡Te vieron! Vuelve a intentarlo';
      }
    }
    if (u.respiro <= 0) $('objetivo').textContent = 'Cruza sin que te vean';
    meta.scale.setScalar(1 + Math.sin(t * 5) * 0.12);
    if (Math.hypot(d.x, d.z + 12) < 1.3) {
      audio.victoria();
      entrar(indice + 1);
    }
  }

  function buscarPergamino(dt) {
    if (!pergamino.visible) return;
    pergamino.rotation.y += dt * 1.5;
    if (Math.hypot(david().x - pergamino.position.x, david().z - pergamino.position.z) > 1.1) return;
    pergamino.visible = false;
    guardarVersiculo(numero);
    extra += 10;
    audio.victoria();
    efectos.estallido(pergamino.position.clone().setY(1), 0xffe27a, 24, 4);
    $('hallazgo').textContent = `¡Versículo encontrado! ${VERSICULOS[numero][0].replaceAll(' ', '\u00a0')} · +10\u00a0monedas`;
    $('hallazgo').hidden = false;
    clearTimeout(aviso);
    aviso = setTimeout(() => { $('hallazgo').hidden = true; }, 3500);
  }

  function reunirOvejas(dt) {
    const u = temporal.userData;
    u.ovejas.forEach((o, i) => {
      if (!o.visible) return;
      o.rotation.y += dt * (i % 2 ? 0.8 : -0.8);
      u.aros[i].scale.setScalar(1 + Math.sin(t * 5) * 0.12);
      if (Math.hypot(o.position.x - david().x, o.position.z - david().z) < 1.4) {
        o.visible = u.aros[i].visible = false;
        audio.piedra();
      }
    });
    const faltan = u.ovejas.filter((o) => o.visible).length;
    $('objetivo').textContent = `Reúne las ovejas: faltan ${faltan}`;
    if (!faltan) entrar(indice + 1);
  }

  function entrar(i) {
    const anterior = cap.pasos[indice]?.tipo;
    indice = i;
    paso = cap.pasos[i];
    if (!paso) return alTerminarCapitulo(errores, extra);
    callar();
    limpiarTemporal();
    tocador.parar();
    radar.ocultar();
    elArpa.visible = paso.tipo === 'arpa';
    // El camino se recorre solo; al salir de él todos vuelven a su sitio.
    const solo = ['camino', 'persecucion', 'sigilo'].includes(paso.tipo);
    const ocultos = { punteria: true };
    const guardias = paso.tipo === 'sigilo' ? ['eliab', 'abinadab', 'soldado'] : [];
    decorado.visible = !solo;
    for (const [nombre, a] of Object.entries(actores)) a.g.visible = Boolean(cap.actores[nombre]) && ((!solo && !ocultos[paso.tipo]) || nombre === 'david' || guardias.includes(nombre));
    if (['camino', 'persecucion', 'sigilo'].includes(anterior) && !solo) {
      colocar();
      foco.copy(david());
    }
    pergamino.visible = ['ir', 'reunir', 'piedras'].includes(paso.tipo) && Boolean(cap.pergamino) && !tieneVersiculo(numero);
    // Entre objetivos se sigue caminando sin levantar el dedo.
    if (paso.tipo === 'dialogo') controles.reiniciar();
    else controles.accion = controles.soltado = false;
    ajustarArmadura();
    coronaDavid.visible = Boolean(cap.coronado) || cap.pasos.slice(0, indice + 1).some((p) => p.coronar);
    // Al coronarlo, la corona del rey anterior no se repite.
    laCorona.visible = !cap.coronado && !cap.pasos.some((p) => p.coronar);
    Object.values(actores).forEach((a) => a.reiniciar());

    if (paso.tipo === 'dialogo') {
      panel('dialogo');
      $('quien').textContent = paso.quien;
      $('frase').textContent = paso.texto;
      $('siguiente').textContent = paso.boton ?? 'Siguiente';
      const quien = actores[NOMBRES[paso.quien]];
      if (paso.anim) (quien ?? actores.david).accion(paso.anim, 2);
      if (paso.coronar) { audio.victoria(); efectos.estallido(david().clone().setY(2.6), 0xffd24a, 30, 4); }
      paso.rugido ? audio.rugido() : audio.hablar();
      decir(paso.texto, paso.quien);
    } else if (paso.tipo === 'ir') {
      panel('ir');
      $('objetivo').textContent = paso.texto;
      meta = pieza(temporal, new THREE.TorusGeometry(0.9, 0.12, 8, 28), 0xffd45a, paso.a[0], 0.15, paso.a[1]);
      meta.rotation.x = Math.PI / 2;
    } else if (paso.tipo === 'fiera') {
      panel('fiera');
      $('piedras').hidden = true;
      const animal = fiera(paso.fiera);
      animal.position.set(paso.fiera === 'león' ? -9 : 9, 0, -9);
      temporal.add(animal);
      temporal.userData = { animal, vida: 3, recarga: 0, tiros: [] };
      $('objetivo').textContent = `¡Un ${paso.fiera}! Toca Honda para defender el rebaño`;
      audio.rugido();
    } else if (paso.tipo === 'piedras') {
      panel('ir');
      let tomadas = 0;
      const lista = [];
      for (let n = 0; n < 10; n++) {
        const lisa = n % 2 === 0;
        const geo = lisa ? new THREE.SphereGeometry(0.28, 14, 10) : new THREE.TetrahedronGeometry(0.42);
        const m = pieza(temporal, geo, lisa ? 0xb9c2cc : 0x7d6a58, -2.8 + (n % 5) * 1.4, 0.3, n < 5 ? 8.4 : 9.8);
        if (lisa) m.scale.y = 0.65;
        lista.push({ m, lisa, cerca: false });
      }
      temporal.userData = { lista, tomadas };
      $('objetivo').textContent = 'Bolsa: 0 de 5 piedras lisas';
    } else if (paso.tipo === 'pregunta') {
      preguntar();
    } else if (paso.tipo === 'arpa') {
      panel('arpa');
      david().set(1.1, 0, 0.8);
      actores.david.g.rotation.y = -0.35;
      actores.saul.g.position.set(-0.7, 0, -2);
      tocador.empezar(() => entrar(indice + 1));
    } else if (paso.tipo === 'persecucion') {
      panel('ir');
      prepararPersecucion();
    } else if (paso.tipo === 'sigilo') {
      panel('ir');
      prepararSigilo();
    } else if (paso.tipo === 'camino') {
      panel('ir');
      prepararCamino();
    } else if (paso.tipo === 'punteria') {
      panel('fiera');
      $('piedras').hidden = true;
      david().set(0, 0, 5);
      const vasijas = [-1, -3.5, -6].map((z) => {
        const v = new THREE.Group();
        pieza(v, new THREE.CylinderGeometry(0.35, 0.55, 1.3, 12), 0xb5623a, 0, 0.9, 0);
        pieza(v, new THREE.CylinderGeometry(0.42, 0.28, 0.3, 12), 0x8f4a2a, 0, 1.7, 0);
        v.position.z = z;
        temporal.add(v);
        return v;
      });
      temporal.userData = { vasijas, tiros: [], recarga: 0 };
    } else if (paso.tipo === 'reunir') {
      panel('ir');
      const ovejas = paso.donde.map(([x, z]) => { const o = oveja(); o.position.set(x, 0, z); temporal.add(o); return o; });
      temporal.userData = { ovejas, aros: paso.donde.map(([x, z]) => aro(x, z)) };
    } else if (paso.tipo === 'armadura') {
      audio.escudo();
      entrar(i + 1);
    } else if (paso.tipo === 'batalla') {
      alBatalla();
    } else if (paso.tipo === 'guerra') {
      alGuerra(paso.nivel);
    }
  }

  function colocar() {
    for (const [nombre, a] of Object.entries(actores)) {
      const p = cap.actores[nombre];
      if (!p) continue;
      a.g.position.set(p[0], 0, p[1]);
      const hacia = nombre === 'david' ? [0, -10] : cap.actores.david;
      a.g.rotation.y = Math.atan2(hacia[0] - p[0], hacia[1] - p[1]);
    }
  }

  function montar(n) {
    cap = CAPITULOS[n];
    numero = n;
    errores = extra = 0;
    ponerTema(cap.tema);
    scene.remove(decorado);
    decorado = new THREE.Group();
    scene.add(decorado);
    const poner = (obj, [x, z], giro = 0) => { obj.position.set(x, 0, z); obj.rotation.y = giro; decorado.add(obj); };
    (cap.ovejas ?? []).forEach((p, i) => poner(oveja(), p, i * 2.3));
    if (cap.comida) poner(mesaComida(), cap.comida);
    for (const [nombre, a] of Object.entries(actores)) a.g.visible = Boolean(cap.actores[nombre]);
    colocar();
    if (cap.pergamino) pergamino.position.set(cap.pergamino[0], 0, cap.pergamino[1]);
    foco.set(david().x, 0, david().z);
    indice = 0;
    entrar(0);
  }

  function ocultar() {
    callar();
    Object.values(actores).forEach((a) => { a.g.visible = false; });
    decorado.visible = false;
    limpiarTemporal();
    tocador.parar();
    radar.ocultar();
    pergamino.visible = false;
    $('hallazgo').hidden = true;
    $('dialogo').hidden = $('objetivo').hidden = true;
  }

  function moverDavid(dt) {
    const c = controles.leer();
    const fuerza = Math.min(1, Math.hypot(c.x, c.y));
    const pesado = armadura.visible;
    const a = actores.david;
    if (fuerza > 0.1) {
      const largo = Math.hypot(c.x, c.y);
      const v = (pesado ? 1.8 : 6 * (1 + 0.08 * nivelDe('sandalias'))) * fuerza * dt;
      const enCamino = paso.tipo === 'camino';
      const ancho = enCamino || paso.tipo === 'sigilo' ? 5 : 14;
      david().x = THREE.MathUtils.clamp(david().x + (c.x / largo) * v, -ancho, ancho);
      if (paso.tipo !== 'punteria') david().z = THREE.MathUtils.clamp(david().z + (c.y / largo) * v, enCamino ? -31 : -14, enCamino ? 16 : 14);
      a.g.rotation.y = Math.atan2(c.x, c.y);
    }
    a.estado(fuerza > 0.1 ? (pesado ? 'Walking_C' : 'Running_A') : 'Idle');
    a.g.rotation.z = pesado && fuerza > 0.1 ? Math.sin(t * 6) * 0.09 : 0;
  }

  function lucharFiera(dt) {
    const f = temporal.userData;
    const animal = f.animal;
    const haciaDavid = david().clone().sub(animal.position).setY(0);
    const distancia = haciaDavid.length();
    animal.rotation.y = Math.atan2(haciaDavid.x, haciaDavid.z);
    animal.position.addScaledVector(haciaDavid.normalize(), Math.min(2.2 * dt, Math.max(0, distancia - 1.8)));
    caminar(animal, t, distancia > 1.9 ? 0.6 : 0);
    animal.position.y = Math.abs(Math.sin(t * 9)) * 0.08;
    // Si alcanza a David lo empuja y la fiera retrocede.
    if (distancia < 2) {
      animal.position.addScaledVector(haciaDavid, -5);
      actores.david.accion('Hit_A', 0.6);
      errores++;
      audio.golpe();
    }
    f.recarga -= dt;
    if (controles.accion) {
      controles.accion = false;
      if (f.recarga <= 0) {
        f.recarga = 0.8 * (1 - 0.15 * nivelDe('honda'));
        const m = pieza(temporal, new THREE.SphereGeometry(0.22, 8, 8), 0x6f747a, david().x, 1.6, david().z);
        f.tiros.push(m);
        actores.david.accion('Throw', 0.5);
        actores.david.g.rotation.y = Math.atan2(-haciaDavid.x, -haciaDavid.z);
        audio.honda();
      }
    }
    controles.soltado = false;
    const blanco = animal.position.clone().setY(1.1);
    for (let i = f.tiros.length - 1; i >= 0; i--) {
      const m = f.tiros[i];
      const resto = blanco.clone().sub(m.position);
      if (resto.length() < Math.max(0.7, 18 * dt)) {
        temporal.remove(m);
        f.tiros.splice(i, 1);
        f.vida--;
        efectos.estallido(m.position, 0xffffff, 10, 3);
        animal.position.addScaledVector(haciaDavid, -1.5);
        audio.golpe();
        if (f.vida <= 0) { audio.victoria(); return entrar(indice + 1); }
        $('objetivo').textContent = `¡Bien! Faltan ${f.vida} golpes`;
      } else m.position.addScaledVector(resto.normalize(), 18 * dt);
    }
  }

  function escogerPiedras() {
    const u = temporal.userData;
    for (const p of u.lista) {
      if (!p.m.visible) continue;
      const cerca = Math.hypot(p.m.position.x - david().x, p.m.position.z - david().z) < 0.75;
      if (cerca && !p.cerca) {
        if (p.lisa) {
          p.m.visible = false;
          u.tomadas++;
          efectos.estallido(p.m.position, 0xbfe6ff, 8, 2);
          actores.david.accion('PickUp', 0.6);
          audio.piedra();
          $('objetivo').textContent = `Bolsa: ${u.tomadas} de 5 piedras lisas`;
        } else {
          audio.error();
          errores++;
          $('objetivo').textContent = `Esa tiene filos. Bolsa: ${u.tomadas} de 5`;
        }
      }
      p.cerca = cerca;
    }
    if (u.tomadas === 5) entrar(indice + 1);
  }

  // Mapa pequeño en las paradas donde se camina.
  function pintarRadar() {
    if (['dialogo', 'pregunta', 'arpa', 'punteria'].includes(paso.tipo)) return radar.ocultar();
    const u = temporal.userData;
    const d = david();
    const punto = (p, color, r, forma) => ({ x: p.x, z: p.z, color, r, forma });
    const cosas = [];
    let vista = { lado: 30 };
    if (paso.tipo === 'ir') cosas.push({ x: paso.a[0], z: paso.a[1], color: '#ffd45a', r: 11, forma: 'aro' });
    if (paso.tipo === 'reunir') u.ovejas.forEach((o) => o.visible && cosas.push(punto(o.position, '#ffffff', 7)));
    if (paso.tipo === 'piedras') u.lista.forEach((p) => p.m.visible && cosas.push(punto(p.m.position, p.lisa ? '#bfe6ff' : '#8a8a8a', 5)));
    if (paso.tipo === 'fiera') cosas.push(punto(u.animal.position, '#d8503f', 10));
    if (paso.tipo === 'camino') {
      cosas.push(punto(meta.position, '#ffd45a', 11, 'aro'));
      u.cosas.forEach((m) => m.visible && cosas.push(punto(m.position, '#ffe27a', 4)));
      u.obstaculos.forEach((o) => cosas.push(punto(o.position, '#d8503f', 5)));
      vista = { cz: -8, lado: 50 };
    }
    if (paso.tipo === 'persecucion') {
      u.rocas.forEach((m) => cosas.push(punto(m.position, '#9d9480', 4)));
      cosas.push(punto(u.leon.position, '#d8503f', 9));
      vista = { cz: d.z - 8, lado: 30 };
    }
    if (paso.tipo === 'sigilo') {
      u.guardias.forEach((g) => cosas.push(punto(g.a.g.position, '#d8503f', 8)));
      cosas.push(punto(meta.position, '#ffd45a', 10, 'aro'));
    }
    if (pergamino.visible) cosas.push(punto(pergamino.position, '#c58cff', 6));
    cosas.push(punto(d, '#5fbf5f', 9));
    radar.pintar(cosas, vista);
  }

  function actualizar(dt) {
    if (!cap || !paso) return;
    t += dt;
    const enDialogo = paso.tipo === 'dialogo' || paso.tipo === 'pregunta';
    if (enDialogo) {
      actores.david.g.rotation.z = 0;
      actores.david.estado('Idle');
    } else if (paso.tipo === 'persecucion') {
      perseguir(dt);
    } else if (paso.tipo === 'arpa') {
      actores.david.estado('Idle');
      tocador.actualizar(dt);
    } else {
      moverDavid(dt);
      buscarPergamino(dt);
      if (paso.tipo === 'sigilo') esconderse(dt);
      else if (paso.tipo === 'fiera') lucharFiera(dt);
      else if (paso.tipo === 'piedras') escogerPiedras();
      else if (paso.tipo === 'camino') recorrerCamino(dt);
      else if (paso.tipo === 'punteria') apuntarVasijas(dt);
      else if (paso.tipo === 'reunir') reunirOvejas(dt);
      else if (paso.tipo === 'ir') {
        meta.scale.setScalar(1 + Math.sin(t * 5) * 0.12);
        if (Math.hypot(david().x - paso.a[0], david().z - paso.a[1]) < 1.1) {
          audio.piedra();
          entrar(indice + 1);
        }
      }
    }
    if (!paso) return;

    // La cámara mira a quien habla; al caminar sigue a David.
    const quien = enDialogo ? actores[NOMBRES[paso.quien ?? 'Saúl']] : null;
    const objetivo = david().clone();
    if (quien && quien !== actores.david) objetivo.lerp(quien.g.position, 0.55);
    foco.lerp(objetivo, Math.min(1, dt * 4));
    const lejos = quien === actores.goliat ? 14 : enDialogo ? 9 : 11;
    camara.position.set(foco.x, enDialogo ? 5 : 9, foco.z + lejos);
    camara.lookAt(foco.x, enDialogo ? 0.2 : 0, foco.z - (enDialogo ? 0 : 2));
    if (paso.tipo === 'sigilo') {
      camara.position.set(foco.x * 0.5, 14, foco.z + 10);
      camara.lookAt(foco.x * 0.5, 0, foco.z - 3);
    }
    if (paso.tipo === 'arpa') {
      camara.position.set(0, 5, 11);
      camara.lookAt(0, -2.2, -0.5);
    }
    // Quien importa en la escena nunca se sale de la pantalla.
    const de = (p, alto) => [p.clone(), p.clone().setY(alto)];
    const altura = (a) => (a === actores.goliat ? 4.9 : 2.4);
    if (enDialogo) {
      // Entran todos los que están cerca, y siempre quien habla.
      const puntos = de(david(), 2.4);
      for (const a of Object.values(actores)) {
        if (a !== actores.david && a.g.visible && (a === quien || a.g.position.distanceTo(david()) < 9)) puntos.push(...de(a.g.position, altura(a)));
      }
      encuadrar(puntos, dt, { dir: [0, 0.45, 1], ymin: -0.15, ymax: 0.6, minimo: 9 });
    } else if (paso.tipo === 'fiera') {
      encuadrar([...de(david(), 2.4), ...de(temporal.userData.animal.position, 2)], dt, { dir: [0, 0.75, 1], ymin: -0.45, ymax: 0.55 });
    } else if (paso.tipo === 'persecucion') {
      encuadrar([...de(david(), 2.4), ...de(temporal.userData.leon.position, 2)], dt, { dir: [0, 0.75, 1], ymin: -0.45, ymax: 0.55, minimo: 13 });
    }
    pintarRadar();
  }

  return {
    actualizar,
    david: actores.david.g,
    ocultar,
    listo: Promise.all(Object.values(actores).map((a) => a.listo)),
    animar: (dt) => Object.values(actores).forEach((a) => a.animar(dt)),
    empezar(n) { decorado.visible = true; montar(n); decorado.visible = true; },
    siguiente: () => entrar(indice + 1),
    // Retrocede al diálogo anterior; false si ya es el primero.
    atras() {
      let i = indice - 1;
      while (i >= 0 && cap.pasos[i].tipo !== 'dialogo') i--;
      if (i < 0) return false;
      entrar(i);
      return true;
    },
  };
}
