import * as THREE from 'three';
import { crearPersonaje, tela } from './personajes.js';
import { oveja, fiera, caminar, arbol, tienda, corona, armaduraSaul, mesaComida, pieza } from './objetos.js';
import { CAPITULOS } from './capitulos.js';
import { audio } from './audio.js';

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
};
const NOMBRES = { David: 'david', 'Isaí': 'isai', Samuel: 'samuel', Eliab: 'eliab', Soldado: 'soldado', 'Saúl': 'saul', Goliat: 'goliat' };

export function crearHistoria({ scene, camara }, controles, { alBatalla, alTerminarCapitulo }) {
  const actores = {};
  for (const [nombre, datos] of Object.entries(ELENCO)) {
    actores[nombre] = crearPersonaje(datos);
    actores[nombre].g.visible = false;
    scene.add(actores[nombre].g);
  }
  const laCorona = corona();
  laCorona.position.y = 2.85;
  actores.saul.g.add(laCorona);
  const armadura = armaduraSaul();
  actores.david.g.add(armadura);

  let decorado = new THREE.Group();
  scene.add(decorado);
  let cap;
  let indice = 0;
  let paso;
  let temporal;
  let meta;
  let t = 0;
  let pausa = 0;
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
    $('joystick').hidden = modo === 'dialogo';
    $('lanzar').hidden = modo !== 'fiera';
    $('objetivo').hidden = modo === 'dialogo';
  }

  // El estado de la armadura depende solo de los pasos ya recorridos.
  function ajustarArmadura() {
    armadura.visible = cap.pasos.slice(0, indice + 1).filter((p) => p.tipo === 'armadura').pop()?.poner ?? false;
  }

  function entrar(i) {
    indice = i;
    paso = cap.pasos[i];
    if (!paso) return alTerminarCapitulo();
    limpiarTemporal();
    // Entre objetivos se sigue caminando sin levantar el dedo.
    if (paso.tipo === 'dialogo') controles.reiniciar();
    else controles.accion = controles.soltado = false;
    ajustarArmadura();
    pausa = 0;
    Object.values(actores).forEach((a) => a.reiniciar());

    if (paso.tipo === 'dialogo') {
      panel('dialogo');
      $('quien').textContent = paso.quien;
      $('frase').textContent = paso.texto;
      $('siguiente').textContent = paso.boton ?? 'Siguiente';
      const quien = actores[NOMBRES[paso.quien]];
      if (paso.anim) (quien ?? actores.david).accion(paso.anim, 2);
      paso.rugido ? audio.rugido() : audio.hablar();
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
    } else if (paso.tipo === 'armadura') {
      audio.escudo();
      entrar(i + 1);
    } else if (paso.tipo === 'batalla') {
      alBatalla();
    }
  }

  function montar(n) {
    cap = CAPITULOS[n];
    scene.remove(decorado);
    decorado = new THREE.Group();
    scene.add(decorado);
    const poner = (obj, [x, z], giro = 0) => { obj.position.set(x, 0, z); obj.rotation.y = giro; decorado.add(obj); };
    (cap.ovejas ?? []).forEach((p, i) => poner(oveja(), p, i * 2.3));
    (cap.arboles ?? []).forEach((p) => poner(arbol(), p));
    (cap.tiendas ?? []).forEach(([x, z, color]) => poner(tienda(color), [x, z]));
    if (cap.comida) poner(mesaComida(), cap.comida);
    for (const [nombre, a] of Object.entries(actores)) {
      const p = cap.actores[nombre];
      a.g.visible = Boolean(p);
      if (p) {
        a.g.position.set(p[0], 0, p[1]);
        const hacia = nombre === 'david' ? [0, -10] : cap.actores.david;
        a.g.rotation.y = Math.atan2(hacia[0] - p[0], hacia[1] - p[1]);
      }
    }
    foco.set(david().x, 0, david().z);
    entrar(0);
  }

  function ocultar() {
    Object.values(actores).forEach((a) => { a.g.visible = false; });
    decorado.visible = false;
    limpiarTemporal();
    $('dialogo').hidden = $('objetivo').hidden = true;
  }

  function moverDavid(dt) {
    const c = controles.leer();
    const fuerza = Math.min(1, Math.hypot(c.x, c.y));
    const pesado = armadura.visible;
    const a = actores.david;
    if (fuerza > 0.1) {
      const largo = Math.hypot(c.x, c.y);
      const v = (pesado ? 1.8 : 6) * fuerza * dt;
      david().x = THREE.MathUtils.clamp(david().x + (c.x / largo) * v, -14, 14);
      david().z = THREE.MathUtils.clamp(david().z + (c.y / largo) * v, -14, 14);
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
      audio.golpe();
    }
    f.recarga -= dt;
    if (controles.accion) {
      controles.accion = false;
      if (f.recarga <= 0) {
        f.recarga = 0.8;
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
          actores.david.accion('PickUp', 0.6);
          audio.piedra();
          $('objetivo').textContent = `Bolsa: ${u.tomadas} de 5 piedras lisas`;
        } else {
          audio.error();
          $('objetivo').textContent = `Esa tiene filos. Bolsa: ${u.tomadas} de 5`;
        }
      }
      p.cerca = cerca;
    }
    if (u.tomadas === 5) entrar(indice + 1);
  }

  function actualizar(dt) {
    if (!cap || !paso) return;
    t += dt;
    const enDialogo = paso.tipo === 'dialogo';
    if (enDialogo) {
      actores.david.g.rotation.z = 0;
      actores.david.estado('Idle');
    } else {
      moverDavid(dt);
      if (paso.tipo === 'fiera') lucharFiera(dt);
      else if (paso.tipo === 'piedras') escogerPiedras();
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
    const quien = enDialogo ? actores[NOMBRES[paso.quien]] : null;
    const objetivo = david().clone();
    if (quien && quien !== actores.david) objetivo.lerp(quien.g.position, 0.55);
    foco.lerp(objetivo, Math.min(1, dt * 4));
    const lejos = quien === actores.goliat ? 14 : enDialogo ? 9 : 11;
    camara.position.set(foco.x, enDialogo ? 5 : 9, foco.z + lejos);
    camara.lookAt(foco.x, enDialogo ? 0.2 : 0, foco.z - (enDialogo ? 0 : 2));
  }

  return {
    actualizar,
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
