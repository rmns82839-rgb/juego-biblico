import * as THREE from 'three';
import { crearPersonaje, tela } from './personajes.js';
import { audio } from './audio.js';

function crearJabalina() {
  const g = new THREE.Group();
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), new THREE.MeshLambertMaterial({ color: 0x6b4522 }));
  const punta = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 8), new THREE.MeshLambertMaterial({ color: 0xd9a45b }));
  palo.rotation.x = punta.rotation.x = Math.PI / 2;
  punta.position.z = 1.5;
  g.add(palo, punta);
  return g;
}

const LIMITE = 14;
const $ = (id) => document.getElementById(id);

export function crearNivel({ scene, camara }, controles, alTerminar) {
  const david = crearPersonaje({
    url: '/modelos/david.glb',
    altura: 2.1,
    ocultar: ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Throwable', 'Rogue_Cape'],
    pintar: (o) => {
      o.material = o.material.clone();
      o.material.map = tela(o.material.map, [232, 220, 192]);
    },
  });
  const goliat = crearPersonaje({
    url: '/modelos/goliat.glb',
    altura: 4.6,
    ocultar: ['1H_Sword_Offhand', '2H_Sword', 'Badge_Shield', 'Rectangle_Shield', 'Spike_Shield', 'Knight_Cape'],
    // Armadura de bronce; la cara queda igual.
    pintar: (o) => {
      if (o.name.startsWith('Knight_Head')) return;
      o.material = o.material.clone();
      o.material.color.set(0xffc25a);
    },
  });
  scene.add(david.g, goliat.g);

  const geoPiedra = new THREE.SphereGeometry(0.22, 10, 8);
  const matPiedra = new THREE.MeshLambertMaterial({ color: 0x6f747a });
  let sueltas = [];
  let tiros = [];
  let s;

  const enEspalda = crearJabalina();
  enEspalda.position.set(-0.5, 2.9, -0.9);
  enEspalda.rotation.set(-Math.PI / 2, 0, 0.35);
  enEspalda.scale.setScalar(1.2);
  goliat.g.add(enEspalda);
  const jabalina = crearJabalina();
  const vueloJabalina = new THREE.Vector3();
  scene.add(jabalina);

  const mira = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.08, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }),
  );
  mira.renderOrder = 10;
  scene.add(mira);
  const enHonda = new THREE.Mesh(geoPiedra, matPiedra);
  scene.add(enHonda);

  const avisar = (texto, segundos = 1.5) => { $('aviso').textContent = texto; s.aviso = segundos; };

  function ponerPiedra(x, z) {
    const m = new THREE.Mesh(geoPiedra, matPiedra);
    m.position.set(x, 0.22, z);
    scene.add(m);
    sueltas.push(m);
  }

  function reiniciar() {
    sueltas.forEach((m) => scene.remove(m));
    tiros.forEach((t) => scene.remove(t.m));
    sueltas = [];
    tiros = [];
    s = { david: 100, goliat: 100, fe: 0, piedras: 5, tiempo: 0, golpe: 0, recarga: 0, aviso: 0, fin: false, proxima: 5, apuntando: 0, vuelo: 0, carga: 0, desvio: 0, giro: 0 };
    mira.visible = enHonda.visible = false;
    jabalina.visible = false;
    enEspalda.visible = true;
    david.g.position.set(0, 0, 6);
    goliat.g.position.set(0, 0, -9);
    [-2.6, -1.3, 0, 1.3, 2.6].forEach((x) => ponerPiedra(x, 8.6));
    controles.reiniciar();
    avisar('Mantén Honda, apunta y suelta', 3);
  }

  function lanzar(carga) {
    const fuerte = s.fe >= 100;
    if (fuerte) s.fe = 0;
    s.piedras--;
    s.recarga = 0.6;
    david.accion('Throw', 0.5);
    audio.honda();
    const m = new THREE.Mesh(geoPiedra, fuerte ? new THREE.MeshBasicMaterial({ color: 0xffd45a }) : matPiedra);
    m.position.copy(david.g.position).setY(1.6);
    const rapidez = 14 + 12 * carga;
    const vel = mira.position.clone().sub(m.position).normalize().multiplyScalar(rapidez);
    scene.add(m);
    // Con poca fuerza la piedra cae antes de llegar.
    tiros.push({ m, vel, fuerte, vida: (8 + 18 * carga) / rapidez });
  }

  // Mantener presionado gira la honda; la palanca corrige la puntería.
  function apuntar(dt, c) {
    const d = david.g.position;
    const g = goliat.g.position;
    s.carga = Math.min(1, s.carga + dt * 0.9);
    s.desvio = THREE.MathUtils.clamp(s.desvio + c.x * 4 * dt, -3, 3);
    const vaiven = Math.sin(s.tiempo * 3.2) * (1.8 * (1 - s.carga) + 0.2);
    mira.position.set(g.x + s.desvio + vaiven, 3, g.z);
    mira.lookAt(camara.position);
    mira.material.color.set(s.carga > 0.75 ? 0xffd45a : 0xffffff);
    mira.scale.setScalar(1.8 - s.carga * 0.8);
    s.giro += dt * (8 + 14 * s.carga);
    enHonda.position.set(d.x + Math.cos(s.giro) * 0.9, 2.5, d.z + Math.sin(s.giro) * 0.9);
    mira.visible = enHonda.visible = true;
    if (Math.floor(s.giro / 6.28) !== Math.floor((s.giro - dt * (8 + 14 * s.carga)) / 6.28)) audio.giro();
  }

  function actualizar(dt) {
    if (s.fin) return;
    s.tiempo += dt;
    s.golpe -= dt;
    s.recarga -= dt;
    s.aviso -= dt;
    if (s.aviso <= 0) $('aviso').textContent = '';

    const d = david.g.position;
    const g = goliat.g.position;
    const c = controles.leer();
    const fuerza = Math.min(1, Math.hypot(c.x, c.y));
    const orando = c.orando && fuerza < 0.1;

    const apuntandoHonda = controles.cargando && s.piedras > 0 && s.recarga <= 0;
    if (controles.accion) {
      controles.accion = false;
      if (s.piedras === 0) { avisar('No tienes piedras'); audio.error(); }
    }
    if (apuntandoHonda) apuntar(dt, c);

    if (fuerza > 0.1 && !orando && !apuntandoHonda) {
      const largo = Math.hypot(c.x, c.y);
      d.x = THREE.MathUtils.clamp(d.x + (c.x / largo) * fuerza * 6 * dt, -LIMITE, LIMITE);
      d.z = THREE.MathUtils.clamp(d.z + (c.y / largo) * fuerza * 6 * dt, -LIMITE, LIMITE);
      david.g.rotation.y = Math.atan2(c.x, c.y);
    } else {
      david.g.rotation.y = Math.atan2(g.x - d.x, g.z - d.z);
    }
    if (orando) s.fe = Math.min(100, s.fe + 34 * dt);
    david.estado(orando ? 'Spellcasting' : apuntandoHonda ? 'Idle' : fuerza > 0.1 ? 'Running_A' : 'Idle');

    // Goliat persigue y alterna 3 s descubierto y 1.5 s con escudo arriba.
    let cubierto = s.tiempo % 4.5 > 3;
    const haciaDavid = new THREE.Vector3(d.x - g.x, 0, d.z - g.z);
    const distancia = haciaDavid.length();
    goliat.g.rotation.y = Math.atan2(haciaDavid.x, haciaDavid.z);
    // Jabalina: avisa, apunta 1 s y la lanza a donde está David en ese momento.
    s.proxima -= dt;
    if (s.proxima <= 0 && s.apuntando <= 0 && distancia > 5) {
      s.apuntando = 1;
      s.proxima = 7;
      goliat.accion('Throw', 1.2);
      audio.rugido();
      avisar('¡Cuidado, la jabalina!', 1);
    }
    if (s.apuntando > 0) {
      cubierto = false;
      s.apuntando -= dt;
      if (s.apuntando <= 0) {
        jabalina.position.set(g.x, 3, g.z);
        vueloJabalina.set(d.x, 1, d.z).sub(jabalina.position).normalize().multiplyScalar(14);
        jabalina.lookAt(d.x, 1, d.z);
        jabalina.visible = true;
        enEspalda.visible = false;
        s.vuelo = 2;
      }
    }
    if (jabalina.visible) {
      jabalina.position.addScaledVector(vueloJabalina, dt);
      s.vuelo -= dt;
      const j = jabalina.position;
      const acerto = Math.hypot(j.x - d.x, j.z - d.z) < 0.8 && j.y < 2.5;
      if (acerto) {
        s.david -= 20;
        audio.golpe();
        david.accion('Hit_A', 0.5);
        avisar('¡Te alcanzó la jabalina!', 1);
      }
      if (acerto || s.vuelo <= 0 || j.y < 0.1) {
        jabalina.visible = false;
        enEspalda.visible = true;
      }
    }

    if (distancia > 2 && s.apuntando <= 0) {
      g.addScaledVector(haciaDavid.normalize(), (1.6 + (100 - s.goliat) * 0.015) * dt);
    }
    goliat.estado(cubierto ? 'Blocking' : distancia > 2 ? 'Walking_A' : 'Idle');
    if (distancia <= 2 && s.golpe <= 0) {
      goliat.accion('1H_Melee_Attack_Chop', 0.9);
      s.golpe = 1.2;
      s.david -= 25;
      audio.golpe();
      avisar('¡Goliat te golpeó!', 1);
    }

    for (let i = sueltas.length - 1; i >= 0; i--) {
      if (Math.hypot(sueltas[i].position.x - d.x, sueltas[i].position.z - d.z) < 0.9) {
        scene.remove(sueltas[i]);
        sueltas.splice(i, 1);
        s.piedras++;
        audio.piedra();
      }
    }
    // Siempre quedan piedras disponibles en el arroyo.
    if (sueltas.length === 0 && s.piedras === 0 && tiros.length === 0) {
      [-3, 0, 3].forEach((x) => ponerPiedra(x, 8.6));
    }

    if (controles.soltado) {
      controles.soltado = false;
      if (s.carga > 0) lanzar(s.carga);
      s.carga = s.desvio = 0;
      mira.visible = enHonda.visible = false;
    }

    for (let i = tiros.length - 1; i >= 0; i--) {
      const t = tiros[i];
      t.m.position.addScaledVector(t.vel, dt);
      t.vida -= dt;
      const p = t.m.position;
      let fuera = t.vida <= 0 || p.y < 0;
      if (Math.hypot(p.x - g.x, p.z - g.z) < 1.3 && p.y < 5) {
        fuera = true;
        if (cubierto && !t.fuerte) { avisar('¡El escudo detuvo la piedra!', 1); audio.escudo(); }
        else {
          audio.golpe();
          s.goliat -= t.fuerte ? 50 : 25;
          avisar(t.fuerte ? '¡Golpe de fe!' : '¡Le diste!', 1);
        }
      }
      if (fuera) { scene.remove(t.m); tiros.splice(i, 1); }
    }

    camara.position.set(d.x * 0.6, 8, d.z + 10);
    camara.lookAt(d.x * 0.6, 0, d.z - 4);

    $('vidaDavid').style.width = `${Math.max(0, s.david)}%`;
    $('vidaGoliat').style.width = `${Math.max(0, s.goliat)}%`;
    $('fe').style.width = `${s.fe}%`;
    $('piedras').textContent = s.piedras;

    if (s.goliat <= 0 || s.david <= 0) {
      s.fin = true;
      const gano = s.goliat <= 0;
      mira.visible = enHonda.visible = false;
      gano ? audio.victoria() : audio.derrota();
      david.terminar(gano ? 'Cheer' : 'Death_A');
      goliat.terminar(gano ? 'Death_A' : 'Cheer');
      alTerminar(gano, s.david);
    }
  }

  return {
    actualizar,
    listo: Promise.all([david.listo, goliat.listo]),
    mostrar(ver) {
      david.g.visible = goliat.g.visible = ver;
      if (!ver) {
        sueltas.forEach((m) => scene.remove(m));
        tiros.forEach((t) => scene.remove(t.m));
        sueltas = [];
        tiros = [];
        jabalina.visible = mira.visible = enHonda.visible = false;
      }
    },
    animar: (dt) => { david.animar(dt); goliat.animar(dt); },
    reiniciar: () => { david.reiniciar(); goliat.reiniciar(); reiniciar(); },
  };
}
