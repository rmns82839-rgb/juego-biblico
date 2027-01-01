import * as THREE from 'three';
import { pieza, arbol, tienda } from './objetos.js';
import { texturaSuelo } from './efectos.js';

let manchas;

const cono = (r, h, l = 7) => new THREE.ConeGeometry(r, h, l);
const caja = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const plano = (w, d) => new THREE.PlaneGeometry(w, d);

// Azar repetible: cada escenario se ve siempre igual.
function azar(semilla) {
  return () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
}

function suelo(g, color) {
  const m = pieza(g, new THREE.CircleGeometry(75, 56), color, 0, 0, 0);
  m.rotation.x = -Math.PI / 2;
  m.material.map = manchas ??= texturaSuelo();
}

// Miles de matas o florecitas en una sola malla, para que corra rápido.
function sembrar(g, r, { colores, cuantas, geo, y = 0.2, libre = 0, ancho = 44, largo = 60 }) {
  const malla = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), cuantas);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < cuantas; i++) {
    let x = (r() - 0.5) * ancho;
    if (Math.abs(x) < libre) x += Math.sign(x || 1) * libre;
    o.position.set(x, y, (r() - 0.6) * largo);
    o.rotation.set((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5);
    o.scale.setScalar(0.6 + r() * 0.9);
    o.updateMatrix();
    malla.setMatrixAt(i, o.matrix);
    malla.setColorAt(i, c.set(colores[Math.floor(r() * colores.length)]));
  }
  g.add(malla);
}
const hierba = (g, r, colores, cuantas, libre) => sembrar(g, r, { colores, cuantas, libre, geo: cono(0.07, 0.5, 4) });
const flores = (g, r, cuantas, libre) => sembrar(g, r, { colores: [0xffffff, 0xffd84d, 0xe86a8a, 0xb58cff], cuantas, libre, y: 0.12, geo: new THREE.IcosahedronGeometry(0.09, 0) });
const guijarros = (g, r, colores, cuantas) => sembrar(g, r, { colores, cuantas, y: 0.05, geo: new THREE.DodecahedronGeometry(0.13, 0) });
function franja(g, color, x, z, ancho, largo, y = 0.01) {
  pieza(g, plano(ancho, largo), color, x, y, z).rotation.x = -Math.PI / 2;
}
function esparcir(g, n, r, crear, libre = 10) {
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = libre + r() * 20;
    crear(Math.cos(a) * d, Math.sin(a) * d - 5, r);
  }
}
const roca = (g, color) => (x, z, r) => pieza(g, new THREE.DodecahedronGeometry(0.6 + r() * 1.4), color, x, 0.4, z);
const montes = (g, color, r) => {
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const h = 6 + r() * 9;
    pieza(g, cono(7 + r() * 4, h, 6), color, Math.cos(a) * 45, h / 2 - 0.5, Math.sin(a) * 45 - 6);
  }
};

function casa(g, x, z, giro) {
  const c = new THREE.Group();
  pieza(c, caja(3.6, 2.4, 3), 0xe3d2ad, 0, 1.2, 0);
  pieza(c, caja(3.9, 0.3, 3.3), 0xb89a6a, 0, 2.55, 0);
  pieza(c, caja(0.9, 1.5, 0.1), 0x5a3b1c, 0, 0.75, 1.52);
  pieza(c, caja(0.6, 0.6, 0.1), 0x5a3b1c, 1.1, 1.5, 1.52);
  c.position.set(x, 0, z);
  c.rotation.y = giro;
  g.add(c);
}

function palma(g, x, z) {
  pieza(g, new THREE.CylinderGeometry(0.2, 0.3, 3.6, 7), 0x8a6236, x, 1.8, z);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const h = pieza(g, cono(0.3, 2.2, 4), 0x4f8a3a, x + Math.cos(a) * 0.9, 3.6, z + Math.sin(a) * 0.9);
    h.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4);
  }
}

const en = (g, obj, x, z) => { obj.position.set(x, 0, z); g.add(obj); };

const TEMAS = {
  // Belén: casas de adobe y palmas.
  aldea: {
    cielo: 0xbfe0f2, luz: [0xffffff, 0x8a6a3c, 1.7], sol: [0xfff1cf, 1.4],
    armar(g, r) {
      suelo(g, 0xcdab6e);
      franja(g, 0xb8955a, 0, 0, 3, 60);
      [[-10, -8, 0.5], [9, -9, -0.5], [-12, 3, 1.2], [12, 2, -1.2], [-4, -14, 0.1], [5, -15, -0.1]].forEach(([x, z, a]) => casa(g, x, z, a));
      [[-7, -11], [8, -3], [-8, 8], [10, 10], [1, -17]].forEach(([x, z]) => palma(g, x, z));
      montes(g, 0xa98f63, r);
      hierba(g, r, [0x8f9a48, 0xa8a055], 220, 2.5);
      guijarros(g, r, [0xb39a6c, 0x9d865c], 160);
    },
  },
  // Pastos verdes al atardecer.
  pradera: {
    cielo: 0xf2b880, luz: [0xffe2bd, 0x4d6b2c, 1.5], sol: [0xffb066, 1.5],
    armar(g, r) {
      suelo(g, 0x7fa047);
      hierba(g, r, [0x5f8a34, 0x78a63c, 0x4f7a2c, 0x94b84a], 1600);
      flores(g, r, 220);
      esparcir(g, 30, r, (x, z) => { if (Math.abs(x) > 8) en(g, arbol(), x, z); }, 11);
      esparcir(g, 14, r, roca(g, 0x8f8a78), 12);
      montes(g, 0x5c7a3c, r);
    },
  },
  // Camino entre barrancos.
  camino: {
    cielo: 0xa9d6f5, luz: [0xffffff, 0x9a6b3a, 1.6], sol: [0xfff4d6, 1.6],
    armar(g, r) {
      suelo(g, 0xd8a862);
      franja(g, 0xb08a52, 0, -8, 11, 70);
      for (let z = 22; z > -44; z -= 3.2) {
        [-1, 1].forEach((s) => {
          const h = 1.5 + r() * 3.5;
          pieza(g, new THREE.DodecahedronGeometry(1.6 + r()), 0xa8743f, s * (8 + r() * 2), h * 0.3, z);
          if (r() > 0.6) pieza(g, cono(0.4, 1, 5), 0x6d7f3a, s * (6.3 + r()), 0.5, z + 1);
        });
      }
      palma(g, -7, -36);
      palma(g, 7, -34);
      guijarros(g, r, [0x9d7445, 0xc09a66, 0x856236], 500);
      montes(g, 0xb98a55, r);
    },
  },
  // Cueva en las peñas de En-gadi y Adulam.
  cueva: {
    cielo: 0x2a2430, luz: [0xc9b8a0, 0x3a2a1c, 1.6], sol: [0xffc98a, 1.2],
    armar(g, r) {
      suelo(g, 0x8a7258);
      for (let z = 14; z > -22; z -= 2.6) {
        [-1, 1].forEach((s) => {
          pieza(g, new THREE.DodecahedronGeometry(2.2 + r() * 1.6), 0x5e4c3c, s * (10 + r() * 2), 1 + r(), z);
          if (r() > 0.4) pieza(g, cono(0.6, 2 + r() * 2, 5), 0x6e5a46, s * (7.6 + r()), 1, z + 1.2);
        });
      }
      for (let x = -12; x <= 12; x += 3) pieza(g, new THREE.DodecahedronGeometry(2.5 + r() * 2), 0x4f4034, x, 1.5 + r() * 2, -21);
      [[-7, 3], [7, -6], [-7, -12]].forEach(([x, z]) => {
        pieza(g, cono(0.45, 0.8, 7), 0xff8a2a, x, 0.4, z);
        pieza(g, cono(0.25, 0.55, 7), 0xffd24a, x, 0.7, z);
      });
      guijarros(g, r, [0x6a5744, 0x9a8468], 500);
    },
  },
  // Campamento de Israel en el valle.
  campamento: {
    cielo: 0xc9d3dc, luz: [0xffffff, 0x6f5a3a, 1.5], sol: [0xffffff, 1.2],
    armar(g, r) {
      suelo(g, 0xb79a6b);
      const colores = [0xd8c7a0, 0xbfae8a, 0xc9b48a];
      [[-11, -2], [11, -1], [-12, 7], [12, 8], [-9, 14], [9, 15], [-15, -10], [15, -9]].forEach(([x, z], i) => en(g, tienda(colores[i % 3]), x, z));
      [-8, -17, -26].forEach((z, i) => [-6.8, 6.8].forEach((x) => en(g, tienda(colores[i % 3]), x, z)));
      [[-6, 11], [6, 4], [-7, -5]].forEach(([x, z]) => {
        pieza(g, cono(0.5, 0.9, 7), 0xff8a2a, x, 0.45, z);
        pieza(g, cono(0.28, 0.6, 7), 0xffd24a, x, 0.75, z);
      });
      [[-8, 2], [8, -6]].forEach(([x, z]) => {
        pieza(g, new THREE.CylinderGeometry(0.08, 0.08, 4, 6), 0x5a3b1c, x, 2, z);
        pieza(g, caja(1.4, 0.9, 0.06), 0x2f5c9e, x + 0.75, 3.5, z);
      });
      montes(g, 0x8d8466, r);
      hierba(g, r, [0x8d8a4c, 0xa39a5a], 300, 3);
      guijarros(g, r, [0x8f7a55, 0xa89266], 200);
    },
  },
  // Dentro de la tienda real: alfombra, columnas y cortinas.
  palacio: {
    cielo: 0x3a1c1c, luz: [0xffdcae, 0x4a2418, 1.7], sol: [0xffc277, 1.1],
    armar(g) {
      suelo(g, 0x6e4a32);
      franja(g, 0x8f2f2a, 0, 0, 5, 24);
      [-2.7, 2.7].forEach((x) => franja(g, 0xd9a441, x, 0, 0.35, 24, 0.02));
      [-8, 8].forEach((x) => [-7, -1, 5, 11].forEach((z) => {
        pieza(g, new THREE.CylinderGeometry(0.4, 0.45, 5, 10), 0xc9a25c, x, 2.5, z);
        pieza(g, new THREE.SphereGeometry(0.5, 10, 8), 0xffc34d, x, 5.3, z);
      }));
      for (let x = -12; x <= 12; x += 2) pieza(g, caja(2, 7, 0.4), x % 4 ? 0x8f2f2a : 0x6f2420, x, 3.5, -11);
      pieza(g, caja(3, 0.5, 2), 0x8a6236, 0, 0.25, -7);
      pieza(g, caja(1.8, 2.6, 0.4), 0xd9a441, 0, 1.8, -7.8);
    },
  },
  // Arroyo fresco con juncos.
  arroyo: {
    cielo: 0xb5e4e0, luz: [0xffffff, 0x3f6b45, 1.7], sol: [0xfffbe0, 1.3],
    armar(g, r) {
      suelo(g, 0x93ac5c);
      franja(g, 0xd9c48c, 0, 9, 120, 6);
      franja(g, 0x3f9ac2, 0, 9, 120, 3.6, 0.02);
      for (let i = 0; i < 90; i++) {
        const x = (r() - 0.5) * 50;
        if (Math.abs(x) > 5) pieza(g, cono(0.08, 1.2 + r(), 4), 0x4f7d2e, x, 0.7, r() > 0.5 ? 6 + r() : 11 + r());
      }
      esparcir(g, 18, r, (x, z) => en(g, arbol(), x, z), 12);
      esparcir(g, 20, r, roca(g, 0x8c9296), 11);
      montes(g, 0x5f8a5a, r);
      hierba(g, r, [0x4f8a34, 0x6fa646, 0x8bbd55], 1100, 1.5);
      flores(g, r, 180, 2);
    },
  },
  // Valle de Ela: dos ejércitos frente a frente.
  valle: {
    cielo: 0x9ccbe8, luz: [0xffffff, 0x7a5c33, 1.6], sol: [0xfff1cf, 1.4],
    armar(g, r) {
      suelo(g, 0xc2a15f);
      franja(g, 0x4a90c2, 0, 9, 120, 2.4);
      esparcir(g, 24, r, roca(g, 0x8f7a55), 20);
      for (let i = -7; i <= 7; i++) {
        [[-17, 0x8f3b30], [31, 0x2f5c9e]].forEach(([z, color]) => {
          pieza(g, caja(0.7, 1.2, 0.4), color, i * 1.8, 0.6, z);
          pieza(g, new THREE.SphereGeometry(0.3, 8, 6), 0xc98d62, i * 1.8, 1.5, z);
          pieza(g, new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), 0x5a3b1c, i * 1.8 + 0.5, 1.2, z);
        });
      }
      montes(g, 0x9c8356, r);
      hierba(g, r, [0x8f9446, 0xa9a155, 0x777f38], 500, 2);
      guijarros(g, r, [0x8f7a55, 0xb29a70, 0x777064], 350);
    },
  },
};

export function crearTemas(scene, hemisferio, sol) {
  const hechos = {};
  let actual;
  const domo = new THREE.Mesh(
    new THREE.SphereGeometry(90, 24, 16),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  domo.renderOrder = -1;
  domo.name = 'domo';
  scene.add(domo);
  const pos = domo.geometry.attributes.position;
  const tintes = new Float32Array(pos.count * 3);
  domo.geometry.setAttribute('color', new THREE.BufferAttribute(tintes, 3));
  const pintarCielo = (base) => {
    const horizonte = new THREE.Color(base).lerp(new THREE.Color(0xffffff), 0.25);
    const alto = new THREE.Color(base).offsetHSL(0.01, 0.08, -0.22);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      c.copy(horizonte).lerp(alto, THREE.MathUtils.clamp(pos.getY(i) / 40, 0, 1)).toArray(tintes, i * 3);
    }
    domo.geometry.attributes.color.needsUpdate = true;
    return horizonte;
  };
  return (nombre) => {
    const t = TEMAS[nombre];
    if (actual) actual.visible = false;
    if (!hechos[nombre]) {
      hechos[nombre] = new THREE.Group();
      t.armar(hechos[nombre], azar(nombre.length * 7919 + 13));
      scene.add(hechos[nombre]);
    }
    actual = hechos[nombre];
    actual.visible = true;
    const horizonte = pintarCielo(t.cielo);
    scene.background = horizonte;
    scene.fog = new THREE.Fog(horizonte, 30, 75);
    hemisferio.color.set(t.luz[0]);
    hemisferio.groundColor.set(t.luz[1]);
    hemisferio.intensity = t.luz[2];
    sol.color.set(t.sol[0]);
    sol.intensity = t.sol[1];
  };
}
