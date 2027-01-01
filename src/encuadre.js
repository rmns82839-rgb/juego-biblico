import * as THREE from 'three';

// Mueve la cámara para que todos los puntos queden dentro de la zona libre de
// la pantalla (sin las barras de arriba ni los botones de abajo).
export function crearEncuadre(camara) {
  const prueba = new THREE.PerspectiveCamera();
  const centro = new THREE.Vector3();
  const destino = new THREE.Vector3();
  const mirando = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const v = new THREE.Vector3();
  const eje = new THREE.Vector3();
  const caja = new THREE.Box3();

  function colocar(puntos, dir, dist, { ymin, ymax, xmax }) {
    destino.copy(centro);
    for (let vuelta = 0; ; vuelta++) {
      prueba.position.copy(dir).multiplyScalar(dist).add(destino);
      prueba.lookAt(destino);
      prueba.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of puntos) {
        v.copy(p).project(prueba);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      if (vuelta === 3) return x0 >= -xmax && x1 <= xmax && y0 >= ymin - 0.02 && y1 <= ymax + 0.02;
      // Centra el grupo en la zona libre.
      const alto = Math.tan(THREE.MathUtils.degToRad(prueba.fov / 2)) * dist;
      destino.addScaledVector(eje.setFromMatrixColumn(prueba.matrixWorld, 0), ((x0 + x1) / 2) * alto * prueba.aspect);
      destino.addScaledVector(eje.setFromMatrixColumn(prueba.matrixWorld, 1), ((y0 + y1) / 2 - (ymin + ymax) / 2) * alto);
    }
  }

  return function encuadrar(puntos, dt, { dir = [0, 0.6, 1], ymin = -0.45, ymax = 0.5, xmax = 0.82, minimo = 10 } = {}) {
    prueba.fov = camara.fov;
    prueba.aspect = camara.aspect;
    prueba.near = camara.near;
    prueba.far = camara.far;
    prueba.updateProjectionMatrix();
    caja.setFromPoints(puntos).getCenter(centro);
    const d = new THREE.Vector3(...dir).normalize();
    const zona = { ymin, ymax, xmax };
    let cerca = minimo;
    let lejos = 60;
    if (!colocar(puntos, d, cerca, zona)) {
      for (let i = 0; i < 10; i++) {
        const medio = (cerca + lejos) / 2;
        if (colocar(puntos, d, medio, zona)) lejos = medio; else cerca = medio;
      }
      colocar(puntos, d, lejos, zona);
      cerca = lejos;
    }
    pos.copy(d).multiplyScalar(cerca).add(destino);
    // dt = 0 salta directo; si no, se desliza.
    const k = dt ? 1 - Math.exp(-6 * dt) : 1;
    camara.getWorldDirection(v);
    mirando.copy(camara.position).addScaledVector(v, camara.position.distanceTo(destino));
    camara.position.lerp(pos, k);
    camara.lookAt(mirando.lerp(destino, k));
  };
}
