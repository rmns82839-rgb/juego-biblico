import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function pieza(grupo, geo, color, x, y, z) {
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  grupo.add(m);
  return m;
}
const caja = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const bola = (r) => new THREE.SphereGeometry(r, 10, 8);

// Animales modelados con Blender (ver blender/animales.py).
const cargador = new GLTFLoader();
const cargados = {};

function animal(archivo, escala) {
  const g = new THREE.Group();
  g.userData.patas = [];
  (cargados[archivo] ??= cargador.loadAsync(`/modelos/${archivo}.glb`)).then(({ scene }) => {
    const copia = scene.clone();
    copia.scale.setScalar(escala);
    g.userData.patas = [0, 1, 2, 3].map((i) => copia.getObjectByName(`pata${i}`)).filter(Boolean);
    g.add(copia);
  });
  return g;
}

export const oveja = () => animal('oveja', 0.95);
export const fiera = (tipo) => (tipo === 'león' ? animal('leon', 0.9) : animal('oso', 0.95));

// Mueve las patas en diagonal, como al caminar.
export function caminar(g, t, amplitud = 0.5) {
  g.userData.patas.forEach((p, i) => { p.rotation.x = Math.sin(t * 9 + (i === 0 || i === 3 ? 0 : Math.PI)) * amplitud; });
}

export function arbol() {
  const g = new THREE.Group();
  pieza(g, new THREE.CylinderGeometry(0.25, 0.35, 2, 8), 0x6b4522, 0, 1, 0);
  [[0, 2.8, 0, 1.25, 0x4f7d3a], [-0.9, 2.4, 0.2, 0.8, 0x446d32], [0.9, 2.5, -0.1, 0.85, 0x5a8c40], [0.15, 3.7, 0.1, 0.8, 0x679a48]]
    .forEach(([x, y, z, r, color]) => pieza(g, new THREE.IcosahedronGeometry(r, 1), color, x, y, z).material.flatShading = true);
  return g;
}

export function tienda(color = 0xd8c7a0) {
  const g = new THREE.Group();
  pieza(g, new THREE.ConeGeometry(2.2, 2.6, 4), color, 0, 1.3, 0).rotation.y = Math.PI / 4;
  pieza(g, caja(0.9, 1.1, 0.1), 0x4a3418, 0, 0.55, 1.45);
  return g;
}

export function corona() {
  const g = new THREE.Group();
  pieza(g, new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12), 0xffd24a, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pieza(g, new THREE.ConeGeometry(0.1, 0.25, 6), 0xffd24a, Math.cos(a) * 0.35, 0.2, Math.sin(a) * 0.35);
  }
  return g;
}

// Armadura de Saúl, demasiado grande para David.
export function armaduraSaul() {
  const g = new THREE.Group();
  pieza(g, new THREE.SphereGeometry(0.66, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xe0a84e, 0, 1.52, 0);
  pieza(g, new THREE.CylinderGeometry(0.5, 0.62, 0.8, 12), 0xc8913c, 0, 0.72, 0);
  pieza(g, caja(0.12, 1.5, 0.08), 0xcfd3d8, 0.72, 0.65, 0.15);
  pieza(g, caja(0.4, 0.1, 0.14), 0x6b4522, 0.72, 1.05, 0.15);
  return g;
}

// Arpa pequeña que David lleva al frente.
export function arpa() {
  const g = new THREE.Group();
  pieza(g, new THREE.TorusGeometry(0.4, 0.06, 8, 20, Math.PI), 0xc8913c, 0, 0.9, 0).rotation.z = Math.PI / 2;
  pieza(g, caja(0.08, 0.86, 0.08), 0x8a5a28, 0.02, 0.9, 0);
  [-0.28, -0.18, -0.09].forEach((x) => pieza(g, caja(0.015, 0.7, 0.015), 0xfff1c4, x, 0.9, 0));
  g.position.set(0.25, 0, 0.55);
  return g;
}

export function mesaComida() {
  const g = new THREE.Group();
  pieza(g, caja(1.6, 0.5, 0.9), 0x7a522b, 0, 0.25, 0);
  [-0.5, -0.1].forEach((x) => pieza(g, bola(0.22), 0xd9a45b, x, 0.65, 0).scale.set(1, 0.6, 1));
  pieza(g, new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12), 0xf2d36b, 0.45, 0.6, 0);
  return g;
}
