import * as THREE from 'three';
import { crearPersonaje, tela } from './personajes.js';
import { audio } from './audio.js';
import { decir } from './voz.js';
import { nivelDe, poder } from './datos.js';
import { crearEncuadre } from './encuadre.js';
import { crearMareo } from './mareo.js';
import { crearMinimapa } from './minimapa.js';

function crearJabalina() {
  const g = new THREE.Group();
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), new THREE.MeshLambertMaterial({ color: 0x6b4522 }));
  const punta = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 8), new THREE.MeshLambertMaterial({ color: 0xd9a45b }));
  palo.rotation.x = punta.rotation.x = Math.PI / 2;
  punta.position.z = 1.5;
  g.add(palo, punta);
  return g;
}

const LIMITE = 8; // campo compacto para que ambos se vean grandes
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
  goliat.g.rotation.order = 'YXZ'; // así puede caer hacia adelante
  const encuadrar = crearEncuadre(camara);
  const mareo = crearMareo(scene);
  const radar = crearMinimapa();
  const cabeza = (p, alto) => () => p.g.localToWorld(new THREE.Vector3(0, alto, 0));
  const cuerpo = (p, alto) => [p.g.position.clone(), p.g.position.clone().setY(alto)];
  let clavada;

  function limpiarFinal() {
    document.body.classList.remove('cine', 'pelea');
    $('destello').classList.remove('ya');
    $('relato').hidden = true;
    mareo.quitar();
    clavada?.removeFromParent();
    clavada = null;
    goliat.g.rotation.x = goliat.g.rotation.z = 0;
  }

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
    limpiarFinal();
    sueltas.forEach((m) => scene.remove(m));
    tiros.forEach((t) => scene.remove(t.m));
    sueltas = [];
    tiros = [];
    s = { nuevo: true, paso: 'vuelo', fase: 1, lanzadas: 0, escudero: 100, goliat: 100, cine: 0, caido: false, polvo: false, fe: 0, david: 100, piedras: 5, tiempo: 0, golpe: 0, recarga: 0, aviso: 0, fin: false, proxima: 5, apuntando: 0, vuelo: 0, carga: 0, desvio: 0, giro: 0 };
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
    s.lanzadas++;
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
    if (ultima) empezarFinal(m);
  }

  const frente = () => goliat.g.localToWorld(new THREE.Vector3(0, 3.7, 0.9));

  function empezarFinal(piedra) {
    const d = david.g.position;
    const g = goliat.g.position;
    // Deja espacio para que el gigante caiga sin aplastar a David.
    const lejos = new THREE.Vector3(d.x - g.x, 0, d.z - g.z);
    if (lejos.length() < 8) d.copy(g).add(lejos.setLength(8));
    david.g.rotation.y = Math.atan2(g.x - d.x, g.z - d.z);
    goliat.g.rotation.y = Math.atan2(d.x - g.x, d.z - g.z);
    goliat.estado('Idle');
    piedra.position.copy(d).setY(2);
    piedra.scale.setScalar(1.6);
    s.cine = 0.001;
    s.paso = 'vuelo';
    s.velocidad = Math.max(3, piedra.position.distanceTo(frente()) / 2.8);
    jabalina.visible = false;
    mareo.quitar();
    radar.ocultar();
    $('aviso').textContent = '';
    relatar('«¡En el nombre de Jehová!»');
    document.body.classList.add('cine');
  }

  const relatar = (texto) => {
    $('relato').textContent = texto;
    $('relato').hidden = false;
    decir(texto.split('\n')[0]);
  };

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
      mareo.poner(cabeza(escudero, 2.8), 1.4, 0.6);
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
    goliat.accion('Hit_A', 0.5);
    mareo.poner(cabeza(goliat, 4.6), t.fuerte ? 2 : 1.2, 1);
    avisar(t.fuerte ? '¡Golpe de fe!' : '¡Le diste!', 1);
    if (s.goliat === 25) entrarFase(3);
  }

  // Final en cámara lenta: la piedra vuela, Goliat se marea y cae de cara.
  function cine(dt) {
    s.cine += dt;
    const g = goliat.g.position;
    const frenteAlDavid = new THREE.Vector3(Math.sin(goliat.g.rotation.y), 0, Math.cos(goliat.g.rotation.y));
    const lado = new THREE.Vector3(frenteAlDavid.z, 0, -frenteAlDavid.x);
    if (s.paso === 'vuelo') {
      const t = tiros.find((x) => x.ultima);
      const resto = frente().sub(t.m.position);
      if (resto.length() > 0.4) {
        t.m.position.addScaledVector(resto.normalize(), s.velocidad * dt);
        t.m.rotation.x += 6 * dt;
        efectos.estallido(t.m.position, 0xffe9a0, 1, 0.4);
        // De cerca, siguiendo la piedra.
        const p = t.m.position;
        const ojo = p.clone().addScaledVector(lado, 5).addScaledVector(frenteAlDavid, 2).setY(p.y + 1);
        camara.position.lerp(ojo, Math.min(1, dt * 5));
        camara.lookAt(p);
        return;
      }
      tiros.splice(tiros.indexOf(t), 1);
      clavada = t.m;
      clavada.position.copy(frente());
      goliat.g.attach(clavada); // se queda en la frente
      s.paso = 'golpe';
      s.cine = 0.001;
      s.goliat = 0;
      $('vidaGoliat').style.width = '0%';
      $('destello').classList.add('ya');
      audio.golpe();
      audio.trinos();
      efectos.estallido(frente(), 0xffd45a, 50, 6);
      efectos.sacudir(0.9);
      goliat.accion('Hit_A', 6);
      enEspalda.visible = false;
      mareo.poner(cabeza(goliat, 4.9), 12, 1.35);
      relatar('¡En la frente!');
    }
    if (s.paso === 'golpe') {
      // Primer plano de la cara mientras se tambalea.
      goliat.g.rotation.z = Math.sin(s.cine * 3) * 0.14 * Math.min(1, s.cine);
      const cara = g.clone().setY(4.2);
      const ojo = cara.clone().addScaledVector(frenteAlDavid, 8.5).addScaledVector(lado, Math.sin(s.cine * 0.8) * 3).setY(4.6);
      camara.position.lerp(ojo, Math.min(1, dt * 4));
      camara.lookAt(cara.setY(4.4));
      if (s.cine > 3) {
        s.paso = 'caida';
        s.cine = 0.001;
        goliat.estado('Idle');
        relatar('«…y cayó en tierra sobre su rostro»\n1\u00a0Samuel\u00a017:49');
      }
      return;
    }
    const k = Math.min(1, s.cine / 2.6);
    goliat.g.rotation.z *= 1 - Math.min(1, dt * 3);
    goliat.g.rotation.x = k * k * (Math.PI / 2 - 0.06);
    if (k === 1 && !s.polvo) {
      s.polvo = true;
      s.golpeSuelo = s.cine;
      for (let i = 0; i <= 4; i++) efectos.estallido(g.clone().addScaledVector(frenteAlDavid, i * 1.1).setY(0.3), 0xd9bd85, 26, 6);
      efectos.sacudir(1.6);
      audio.trueno();
      audio.trinos();
    }
    // De lado, para ver toda la caída.
    const puntos = [g.clone(), g.clone().setY(5.8), g.clone().addScaledVector(frenteAlDavid, 5), david.g.position.clone().setY(1.5)];
    encuadrar(puntos, dt, { dir: [lado.x, 0.45, lado.z], ymin: -0.5, ymax: 0.55, xmax: 0.7 });
    if (s.polvo && s.cine - s.golpeSuelo > 2.8) terminarPelea(true);
  }

  function terminarPelea(gano) {
    s.fin = true;
    mira.visible = enHonda.visible = false;
    document.body.classList.remove('cine', 'pelea');
    $('relato').hidden = true;
    radar.ocultar();
    gano ? audio.victoria() : audio.derrota();
    david.terminar(gano ? 'Cheer' : 'Death_A');
    if (!gano) (s.fase === 1 ? escudero : goliat).terminar('Cheer');
    alTerminar(gano, s.david, s.lanzadas);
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
    // Lo que David creció en el camino: resiste más y su fe sube antes.
    const creci = poder();
    const dureza = (1 - 0.15 * nivelDe('tunica')) * (1 - 0.04 * (creci.fuerza - 1));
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
      d.z = THREE.MathUtils.clamp(d.z + (c.y / largo) * fuerza * rapido * dt, -11, 11);
      david.g.rotation.y = Math.atan2(c.x, c.y);
    } else {
      david.g.rotation.y = Math.atan2(g.x - d.x, g.z - d.z);
    }
    if (orando) s.fe = Math.min(100, s.fe + 34 * (1 + 0.3 * nivelDe('oracion')) * (1 + 0.06 * (creci.fe - 1)) * dt);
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
        mareo.poner(cabeza(david, 2.2), 1, 0.5);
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

    // Los dos siempre en pantalla.
    const rivalAhora = (s.fase === 1 ? escudero : goliat);
    const puntos = [...cuerpo(david, 2.4), ...cuerpo(rivalAhora, s.fase === 1 ? 2.9 : 4.9)];
    if (mira.visible) puntos.push(mira.position);
    encuadrar(puntos, s.nuevo ? 0 : dt, { dir: [0, 0.62, 1], ymin: -0.48, ymax: 0.52, minimo: 12 });
    s.nuevo = false;

    document.body.classList.add('pelea');
    radar.pintar([
      { x: 0, z: 9, color: '#3f9ac2', forma: 'rio' },
      ...sueltas.map((m) => ({ x: m.position.x, z: m.position.z, color: '#d8dee6', r: 4 })),
      { x: rivalAhora.g.position.x, z: rivalAhora.g.position.z, color: '#d8503f', r: s.fase === 1 ? 9 : 13 },
      { x: d.x, z: d.z, color: '#5fbf5f', r: 9 },
    ], { cz: -1, lado: 28 });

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
        limpiarFinal();
        radar.ocultar();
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
      mareo.actualizar(dt * ritmo * 1.4);
    },
    reiniciar: () => { david.reiniciar(); goliat.reiniciar(); escudero.reiniciar(); reiniciar(); },
  };
}
