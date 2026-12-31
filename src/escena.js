import * as THREE from 'three';

const mat = (color) => new THREE.MeshLambertMaterial({ color });

function pieza(grupo, geo, color, x, y, z) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  grupo.add(m);
  return m;
}

export function crearPersonaje({ tunica, piel = 0xc98d62, escala = 1 }) {
  const g = new THREE.Group();
  const caja = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const piernas = [-0.18, 0.18].map((x) => pieza(g, caja(0.22, 0.7, 0.25), piel, x, 0.35, 0));
  pieza(g, caja(0.72, 0.8, 0.42), tunica, 0, 1.1, 0);
  pieza(g, caja(0.44, 0.44, 0.44), piel, 0, 1.75, 0);
  const brazos = [-0.48, 0.48].map((x) => pieza(g, caja(0.18, 0.7, 0.22), piel, x, 1.12, 0));
  g.scale.setScalar(escala);
  return { g, piernas, brazos };
}

export function crearGoliat() {
  const p = crearPersonaje({ tunica: 0x8a6a2f, piel: 0xb57b52, escala: 2.2 });
  pieza(p.g, new THREE.ConeGeometry(0.34, 0.4, 8), 0xb08d3c, 0, 2.17, 0);
  pieza(p.g, new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), 0x5a3b1c, -0.62, 1.3, 0.1);
  pieza(p.g, new THREE.ConeGeometry(0.1, 0.3, 6), 0xc9c9c9, -0.62, 2.75, 0.1);
  const escudo = pieza(p.g, new THREE.CylinderGeometry(0.6, 0.6, 0.1, 16), 0xb08d3c, 0.62, 0.8, 0.3);
  escudo.rotation.x = Math.PI / 2;
  return { ...p, escudo };
}

export function crearEscena(contenedor) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  contenedor.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ccbe8);
  scene.fog = new THREE.Fog(0x9ccbe8, 30, 70);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7a5c33, 1.6));
  const sol = new THREE.DirectionalLight(0xfff1cf, 1.4);
  sol.position.set(8, 14, 6);
  scene.add(sol);

  pieza(scene, new THREE.CircleGeometry(60, 48), 0xc2a15f, 0, 0, 0).rotation.x = -Math.PI / 2;
  pieza(scene, new THREE.PlaneGeometry(120, 2.4), 0x4a90c2, 0, 0.01, 9).rotation.x = -Math.PI / 2;

  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 22 + (i % 3) * 3;
    pieza(scene, new THREE.DodecahedronGeometry(1.2 + (i % 4) * 0.5), 0x8f7a55, Math.cos(a) * r, 0.6, Math.sin(a) * r);
  }

  const camara = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  const ajustar = () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camara.aspect = window.innerWidth / window.innerHeight;
    camara.fov = camara.aspect < 1 ? 72 : 60;
    camara.updateProjectionMatrix();
  };
  window.addEventListener('resize', ajustar);
  ajustar();

  return { renderer, scene, camara };
}
