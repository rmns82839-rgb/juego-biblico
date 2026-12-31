import * as THREE from 'three';
import { crearPersonaje, crearGoliat } from './escena.js';

const LIMITE = 14;
const $ = (id) => document.getElementById(id);

export function crearNivel({ scene, camara }, controles, alTerminar) {
  const david = crearPersonaje({ tunica: 0x3f6fb5 });
  const goliat = crearGoliat();
  scene.add(david.g, goliat.g);

  const geoPiedra = new THREE.SphereGeometry(0.22, 10, 8);
  const matPiedra = new THREE.MeshLambertMaterial({ color: 0x6f747a });
  let sueltas = [];
  let tiros = [];
  let s;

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
    s = { david: 100, goliat: 100, fe: 0, piedras: 0, tiempo: 0, golpe: 0, recarga: 0, aviso: 0, fin: false };
    david.g.position.set(0, 0, 6);
    goliat.g.position.set(0, 0, -9);
    [-2.6, -1.3, 0, 1.3, 2.6].forEach((x) => ponerPiedra(x, 8.6));
    controles.reiniciar();
    avisar('Recoge piedras en el arroyo', 3);
  }

  function lanzar() {
    if (s.recarga > 0) return;
    if (s.piedras === 0) return avisar('No tienes piedras');
    const fuerte = s.fe >= 100;
    if (fuerte) s.fe = 0;
    s.piedras--;
    s.recarga = 0.6;
    const m = new THREE.Mesh(geoPiedra, fuerte ? new THREE.MeshBasicMaterial({ color: 0xffd45a }) : matPiedra);
    m.position.copy(david.g.position).setY(1.6);
    // Apunta a donde está Goliat ahora: si se mueve, hay que acercarse.
    const destino = goliat.g.position.clone().setY(3.6);
    const vel = destino.sub(m.position).normalize().multiplyScalar(18);
    scene.add(m);
    tiros.push({ m, vel, fuerte, vida: 2 });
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

    if (fuerza > 0.1 && !orando) {
      const largo = Math.hypot(c.x, c.y);
      d.x = THREE.MathUtils.clamp(d.x + (c.x / largo) * fuerza * 6 * dt, -LIMITE, LIMITE);
      d.z = THREE.MathUtils.clamp(d.z + (c.y / largo) * fuerza * 6 * dt, -LIMITE, LIMITE);
      david.g.rotation.y = Math.atan2(c.x, c.y);
    } else {
      david.g.rotation.y = Math.atan2(g.x - d.x, g.z - d.z);
    }
    if (orando) s.fe = Math.min(100, s.fe + 34 * dt);
    david.brazos.forEach((b) => { b.rotation.x = orando ? -1.3 : 0; });
    david.piernas.forEach((p, i) => { p.rotation.x = fuerza > 0.1 ? Math.sin(s.tiempo * 12 + i * Math.PI) * 0.6 : 0; });

    // Goliat persigue y alterna 3 s descubierto y 1.5 s con escudo arriba.
    const cubierto = s.tiempo % 4.5 > 3;
    goliat.escudo.position.set(cubierto ? 0 : 0.62, cubierto ? 1.55 : 0.8, cubierto ? 0.5 : 0.3);
    const haciaDavid = new THREE.Vector3(d.x - g.x, 0, d.z - g.z);
    const distancia = haciaDavid.length();
    goliat.g.rotation.y = Math.atan2(haciaDavid.x, haciaDavid.z);
    if (distancia > 2) {
      g.addScaledVector(haciaDavid.normalize(), (1.6 + (100 - s.goliat) * 0.015) * dt);
      goliat.piernas.forEach((p, i) => { p.rotation.x = Math.sin(s.tiempo * 5 + i * Math.PI) * 0.45; });
    } else if (s.golpe <= 0) {
      s.golpe = 1.2;
      s.david -= 25;
      avisar('¡Goliat te golpeó!', 1);
    }

    for (let i = sueltas.length - 1; i >= 0; i--) {
      if (Math.hypot(sueltas[i].position.x - d.x, sueltas[i].position.z - d.z) < 0.9) {
        scene.remove(sueltas[i]);
        sueltas.splice(i, 1);
        s.piedras++;
      }
    }
    // Siempre quedan piedras disponibles en el arroyo.
    if (sueltas.length === 0 && s.piedras === 0 && tiros.length === 0) {
      [-3, 0, 3].forEach((x) => ponerPiedra(x, 8.6));
    }

    if (controles.lanzar) { controles.lanzar = false; lanzar(); }

    for (let i = tiros.length - 1; i >= 0; i--) {
      const t = tiros[i];
      t.m.position.addScaledVector(t.vel, dt);
      t.vida -= dt;
      const p = t.m.position;
      let fuera = t.vida <= 0 || p.y < 0;
      if (Math.hypot(p.x - g.x, p.z - g.z) < 1.3 && p.y < 5) {
        fuera = true;
        if (cubierto && !t.fuerte) avisar('¡El escudo detuvo la piedra!', 1);
        else {
          s.goliat -= t.fuerte ? 50 : 20;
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
      if (gano) { goliat.g.rotation.x = -Math.PI / 2; goliat.g.position.y = 0.5; }
      alTerminar(gano);
    }
  }

  return {
    actualizar,
    reiniciar: () => { goliat.g.rotation.x = 0; reiniciar(); },
  };
}
