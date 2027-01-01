import * as THREE from 'three';
import { crearPersonaje, tela } from './personajes.js';
import { audio } from './audio.js';
import { nivelDe } from './datos.js';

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

export function crearNivel({ scene, camara }, controles, efectos, alTerminar) {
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
  const escudero = crearPersonaje({
    url: '/modelos/goliat.glb',
    altura: 2.7,
    ocultar: ['1H_Sword_Offhand', '2H_Sword', 'Badge_Shield', 'Round_Shield', 'Spike_Shield', 'Knight_Cape', 'Knight_Helmet'],
    pintar: (o) => {
      if (o.name.startsWith('Knight_Head')) return;
      o.material = o.material.clone();
      o.material.color.set(0x9b8a78);
    },
  });
  scene.add(david.g, goliat.g, escudero.g);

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
    s = { fase: 1, escudero: 100, goliat: 100, cine: 0, caido: false, polvo: false, fe: 0, david: 100, piedras: 5, tiempo: 0, golpe: 0, recarga: 0, aviso: 0, fin: false, proxima: 5, apuntando: 0, vuelo: 0, carga: 0, desvio: 0, giro: 0 };
    mira.visible = enHonda.visible = false;
    jabalina.visible = false;
    enEspalda.visible = true;
    david.g.position.set(0, 0, 6);
    goliat.g.position.set(2, 0, -13);
    goliat.g.rotation.y = 0;
    escudero.g.position.set(0, 0, -6);
    [-2.6, -1.3, 0, 1.3, 2.6].forEach((x) => ponerPiedra(x, 8.6));
    controles.reiniciar();
    entrarFase(1);
    $('vidaGoliat').style.width = '100%';
  }

  function lanzar(carga) {
    const fuerte = s.fe >= 100;
    const ultima = fuerte && s.fase === 3;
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
    tiros.push({ m, vel, fuerte, ultima, vida: ultima ? 20 : (8 + 18 * carga) / rapidez });
    // La última piedra va en cámara lenta hasta la frente.
    if (ultima) { s.cine = 0.001; jabalina.visible = false; avisar('«¡En el nombre de Jehová!»', 6); }
  }

  const frente = () => new THREE.Vector3(goliat.g.position.x, 3.6, goliat.g.position.z);

  function entrarFase(n) {
    s.fase = n;
    $('enemigo').textContent = n === 1 ? 'Escudero' : 'Goliat';
    if (n === 1) avisar('Fase 1 de 3: vence al escudero', 3);
    if (n === 2) {
      avisar('Fase 2 de 3: ¡ahora viene Goliat!', 3);
      s.proxima = 3;
      audio.rugido();
      efectos.sacudir(0.5);
    }
    if (n === 3) {
      avisar('Fase 3 de 3: ora hasta llenar la fe y lanza', 4);
      s.proxima = 4;
      audio.rugido();
      efectos.sacudir(0.7);
    }
  }

  function golpear(t, cubierto) {
    if (s.fase === 1) {
      if (cubierto && !t.fuerte) { avisar('¡El escudo detuvo la piedra!', 1); return audio.escudo(); }
      audio.golpe();
      s.escudero -= t.fuerte ? 100 : 34;
      efectos.estallido(t.m.position, 0xffffff, 10, 3);
      escudero.accion('Hit_A', 0.4);
      if (s.escudero > 0) return avisar('¡Le diste!', 1);
      escudero.terminar('Death_A');
      efectos.estallido(escudero.g.position, 0xd9bd85, 24, 4);
      return entrarFase(2);
    }
    if (cubierto && !t.fuerte) { avisar('¡El escudo detuvo la piedra!', 1); return audio.escudo(); }
    if (s.fase === 3) { audio.escudo(); return avisar('Su armadura resiste: ora y lanza con fe', 2); }
    audio.golpe();
    s.goliat = Math.max(25, s.goliat - (t.fuerte ? 50 : 25));
    efectos.estallido(t.m.position, t.fuerte ? 0xffd45a : 0xffffff, t.fuerte ? 24 : 10, 4);
    efectos.sacudir(t.fuerte ? 0.6 : 0.25);
    avisar(t.fuerte ? '¡Golpe de fe!' : '¡Le diste!', 1);
    if (s.goliat === 25) entrarFase(3);
  }

  // Cámara lenta del final: sigue la piedra, cae el gigante.
  function cine(dt) {
    s.cine += dt;
    const g = goliat.g.position;
    const t = tiros.find((x) => x.ultima);
    if (t) {
      const resto = frente().sub(t.m.position);
      if (resto.length() < 0.45) {
        scene.remove(t.m);
        tiros.splice(tiros.indexOf(t), 1);
        s.goliat = 0;
        s.cine = 0.001;
        s.caido = true;
        $('vidaGoliat').style.width = '0%';
        audio.golpe();
        efectos.estallido(frente(), 0xffd45a, 40, 6);
        efectos.sacudir(0.9);
        goliat.terminar('Death_A');
        enEspalda.visible = false;
      } else {
        t.m.position.addScaledVector(resto.normalize(), 5 * dt);
        efectos.estallido(t.m.position, 0xffe9a0, 1, 0.5);
      }
    } else if (s.cine > 1.5 && !s.polvo) {
      s.polvo = true;
      efectos.estallido(g, 0xd9bd85, 60, 8);
      efectos.sacudir(1.2);
      audio.golpe();
    }
    const mirar = t ? t.m.position : g.clone().setY(1.2);
    camara.position.lerp(new THREE.Vector3(mirar.x + 6, 4, mirar.z + 6), Math.min(1, dt * 3));
    camara.lookAt(mirar);
    if (s.caido && s.cine > 3) terminarPelea(true);
  }

  function terminarPelea(gano) {
    s.fin = true;
    mira.visible = enHonda.visible = false;
    gano ? audio.victoria() : audio.derrota();
    david.terminar(gano ? 'Cheer' : 'Death_A');
    if (!gano) (s.fase === 1 ? escudero : goliat).terminar('Cheer');
    alTerminar(gano, s.david);
  }

  // Mantener presionado gira la honda; la palanca corrige la puntería.
  function apuntar(dt, c) {
    const d = david.g.position;
    const g = (s.fase === 1 ? escudero : goliat).g.position;
    s.carga = Math.min(1, s.carga + dt * 0.9 * (1 + 0.25 * nivelDe('honda')));
    s.desvio = THREE.MathUtils.clamp(s.desvio + c.x * 4 * dt, -3, 3);
    const vaiven = Math.sin(s.tiempo * 3.2) * (1.8 * (1 - s.carga) + 0.2);
    mira.position.set(g.x + s.desvio + vaiven, s.fase === 1 ? 1.8 : 3, g.z);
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
    if (s.cine) return cine(dt);
    s.tiempo += dt;
    s.golpe -= dt;
    s.recarga -= dt;
    s.aviso -= dt;
    if (s.aviso <= 0) $('aviso').textContent = '';

    const d = david.g.position;
    const rival = s.fase === 1 ? escudero : goliat;
    const g = rival.g.position;
    const c = controles.leer();
    const rapido = 6 * (1 + 0.08 * nivelDe('sandalias'));
    const dureza = 1 - 0.15 * nivelDe('tunica');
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
      d.x = THREE.MathUtils.clamp(d.x + (c.x / largo) * fuerza * rapido * dt, -LIMITE, LIMITE);
      d.z = THREE.MathUtils.clamp(d.z + (c.y / largo) * fuerza * rapido * dt, -LIMITE, LIMITE);
      david.g.rotation.y = Math.atan2(c.x, c.y);
    } else {
      david.g.rotation.y = Math.atan2(g.x - d.x, g.z - d.z);
    }
    if (orando) s.fe = Math.min(100, s.fe + 34 * (1 + 0.3 * nivelDe('oracion')) * dt);
    david.estado(orando ? 'Spellcasting' : apuntandoHonda ? 'Idle' : fuerza > 0.1 ? 'Running_A' : 'Idle');

    // Goliat persigue y alterna 3 s descubierto y 1.5 s con escudo arriba.
    let cubierto = s.tiempo % 4.5 > 3;
    const haciaDavid = new THREE.Vector3(d.x - g.x, 0, d.z - g.z);
    const distancia = haciaDavid.length();
    rival.g.rotation.y = Math.atan2(haciaDavid.x, haciaDavid.z);
    if (s.fase === 1) goliat.estado('Idle');
    // Jabalina: avisa, apunta 1 s y la lanza a donde está David en ese momento.
    if (s.fase > 1) s.proxima -= dt;
    if (s.proxima <= 0 && s.apuntando <= 0 && distancia > 5) {
      s.apuntando = 1;
      s.proxima = s.fase === 3 ? 5 : 7;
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
        s.david -= 20 * dureza;
        efectos.sacudir(0.4);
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
      g.addScaledVector(haciaDavid.normalize(), [1.3, 1.6, 2.1][s.fase - 1] * dt);
    }
    rival.estado(cubierto ? 'Blocking' : distancia > 2 ? 'Walking_A' : 'Idle');
    if (distancia <= 2 && s.golpe <= 0) {
      rival.accion('1H_Melee_Attack_Chop', 0.9);
      s.golpe = 1.2;
      s.david -= (s.fase === 1 ? 10 : 25) * dureza;
      audio.golpe();
      efectos.sacudir(0.35);
      avisar(s.fase === 1 ? '¡El escudero te golpeó!' : '¡Goliat te golpeó!', 1);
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
      if (t.ultima) continue;
      if (Math.hypot(p.x - g.x, p.z - g.z) < 1.3 && p.y < 5) {
        fuera = true;
        golpear(t, cubierto);
      }
      if (fuera) { scene.remove(t.m); tiros.splice(i, 1); }
    }

    camara.position.set(d.x * 0.6, 8, d.z + 10);
    camara.lookAt(d.x * 0.6, 0, d.z - 4);

    $('vidaDavid').style.width = `${Math.max(0, s.david)}%`;
    $('vidaGoliat').style.width = `${Math.max(0, s.fase === 1 ? s.escudero : s.goliat)}%`;
    $('fe').style.width = `${s.fe}%`;
    $('piedras').textContent = s.piedras;

    if (s.david <= 0) terminarPelea(false);
  }

  return {
    actualizar,
    david: david.g,
    listo: Promise.all([david.listo, goliat.listo, escudero.listo]),
    mostrar(ver) {
      david.g.visible = goliat.g.visible = escudero.g.visible = ver;
      if (!ver) {
        sueltas.forEach((m) => scene.remove(m));
        tiros.forEach((t) => scene.remove(t.m));
        sueltas = [];
        tiros = [];
        jabalina.visible = mira.visible = enHonda.visible = false;
      }
    },
    animar(dt) {
      const ritmo = s?.cine ? 0.35 : 1;
      david.animar(dt * ritmo);
      goliat.animar(dt * ritmo);
      escudero.animar(dt);
    },
    reiniciar: () => { david.reiniciar(); goliat.reiniciar(); escudero.reiniciar(); reiniciar(); },
  };
}
