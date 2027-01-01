import * as THREE from 'three';

export function pieza(grupo, geo, color, x, y, z) {
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  grupo.add(m);
  return m;
}
const caja = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const bola = (r) => new THREE.SphereGeometry(r, 10, 8);

export function oveja() {
  const g = new THREE.Group();
  pieza(g, bola(0.5), 0xf4efe2, 0, 0.65, 0).scale.set(1, 0.85, 1.35);
  pieza(g, bola(0.24), 0x3b3028, 0, 0.9, 0.72);
  [-0.22, 0.22].forEach((x) => [-0.35, 0.35].forEach((z) => pieza(g, caja(0.12, 0.4, 0.12), 0x3b3028, x, 0.2, z)));
  return g;
}

export function fiera(tipo) {
  const leon = tipo === 'león';
  const piel = leon ? 0xd19a3e : 0x5d3f28;
  const g = new THREE.Group();
  pieza(g, caja(0.9, 0.8, 1.6), piel, 0, 0.9, 0);
  if (leon) pieza(g, bola(0.6), 0x8a4f1d, 0, 1.35, 0.85);
  pieza(g, bola(leon ? 0.4 : 0.5), piel, 0, 1.4, 1.2);
  [-0.18, 0.18].forEach((x) => {
    pieza(g, bola(0.13), piel, x * 1.4, 1.8, 1.15);
    pieza(g, bola(0.06), 0x111111, x, 1.5, leon ? 1.57 : 1.66);
  });
  [-0.3, 0.3].forEach((x) => [-0.55, 0.55].forEach((z) => pieza(g, caja(0.25, 0.6, 0.25), piel, x, 0.3, z)));
  return g;
}

export function arbol() {
  const g = new THREE.Group();
  pieza(g, new THREE.CylinderGeometry(0.25, 0.35, 2, 8), 0x6b4522, 0, 1, 0);
  pieza(g, new THREE.DodecahedronGeometry(1.4), 0x4f7d3a, 0, 2.8, 0);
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

export function mesaComida() {
  const g = new THREE.Group();
  pieza(g, caja(1.6, 0.5, 0.9), 0x7a522b, 0, 0.25, 0);
  [-0.5, -0.1].forEach((x) => pieza(g, bola(0.22), 0xd9a45b, x, 0.65, 0).scale.set(1, 0.6, 1));
  pieza(g, new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12), 0xf2d36b, 0.45, 0.6, 0);
  return g;
}
