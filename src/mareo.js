import * as THREE from 'three';
import { pieza } from './objetos.js';

// Pajaritos y estrellas dando vueltas sobre la cabeza del que recibió el golpe.
export function crearMareo(scene) {
  const grupo = new THREE.Group();
  const bichos = [];
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Group();
    if (i % 2 === 0 && i < 6) {
      const color = [0x4fc3f7, 0xffd54f, 0xff8a65][i / 2];
      pieza(b, new THREE.SphereGeometry(0.17, 10, 8), color, 0, 0, 0);
      pieza(b, new THREE.SphereGeometry(0.11, 10, 8), color, 0, 0.12, 0.13);
      pieza(b, new THREE.ConeGeometry(0.05, 0.14, 6), 0xff8f00, 0, 0.11, 0.28).rotation.x = Math.PI / 2;
      [-0.05, 0.05].forEach((x) => pieza(b, new THREE.SphereGeometry(0.025, 6, 5), 0x111111, x, 0.17, 0.22));
      b.userData.alas = [-1, 1].map((lado) => {
        const ala = new THREE.Group();
        pieza(ala, new THREE.BoxGeometry(0.28, 0.03, 0.16), color, lado * 0.14, 0, 0);
        ala.position.x = lado * 0.1;
        ala.userData.lado = lado;
        b.add(ala);
        return ala;
      });
    } else {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xfff176 }));
      m.scale.z = 0.4;
      b.add(m);
    }
    bichos.push(b);
    grupo.add(b);
  }
  grupo.visible = false;
  scene.add(grupo);

  let cabeza;
  let queda = 0;
  let t = 0;
  let radio = 1;

  return {
    // donde: función que devuelve la posición de la cabeza en cada cuadro.
    poner(donde, segundos, escala = 1) {
      cabeza = donde;
      queda = segundos;
      radio = escala;
      grupo.visible = true;
    },
    quitar() { queda = 0; grupo.visible = false; },
    actualizar(dt) {
      if (queda <= 0) return;
      queda -= dt;
      t += dt;
      grupo.position.copy(cabeza());
      bichos.forEach((b, i) => {
        const a = t * 2.6 + (i / bichos.length) * Math.PI * 2;
        b.position.set(Math.cos(a) * radio, Math.sin(a * 2) * 0.18 * radio + 0.25, Math.sin(a) * radio);
        b.rotation.y = -a;
        b.scale.setScalar(Math.max(0.7, radio));
        b.userData.alas?.forEach((ala) => { ala.rotation.z = Math.sin(t * 18) * 0.8 * ala.userData.lado; });
        if (!b.userData.alas) b.rotation.z = t * 4;
      });
      if (queda <= 0) grupo.visible = false;
    },
  };
}
