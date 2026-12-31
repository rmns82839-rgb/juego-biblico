import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Modelos de KayKit (CC0), ver public/modelos/LICENCIA.txt
const cargador = new GLTFLoader();

export function crearPersonaje({ url, altura, ocultar }) {
  const g = new THREE.Group();
  const clips = {};
  let mixer;
  let actual;
  let base = 'Idle';
  let ocupado = 0;
  let final = false;

  function poner(nombre, unaVez = false) {
    if (!mixer) return;
    const accion = mixer.clipAction(clips[nombre]);
    if (accion === actual && !unaVez) return;
    accion.reset();
    accion.setLoop(unaVez ? THREE.LoopOnce : THREE.LoopRepeat);
    accion.clampWhenFinished = unaVez;
    if (actual && actual !== accion) actual.fadeOut(0.15);
    accion.fadeIn(0.15).play();
    actual = accion;
  }

  const listo = cargador.loadAsync(url).then(({ scene, animations }) => {
    ocultar.forEach((n) => { const o = scene.getObjectByName(n); if (o) o.visible = false; });
    scene.updateMatrixWorld(true);
    const caja = new THREE.Box3();
    scene.traverse((o) => { if (o.isMesh && o.visible) caja.expandByObject(o); });
    scene.scale.setScalar(altura / (caja.max.y - Math.max(0, caja.min.y)));
    animations.forEach((a) => { clips[a.name] = a; });
    mixer = new THREE.AnimationMixer(scene);
    g.add(scene);
    poner(base);
  });

  return {
    g,
    listo,
    // Animación que se repite (caminar, esperar).
    estado(nombre) {
      base = nombre;
      if (!final && ocupado <= 0) poner(nombre);
    },
    // Animación de una sola vez (lanzar, atacar).
    accion(nombre, segundos) {
      if (final) return;
      ocupado = segundos;
      poner(nombre, true);
    },
    terminar(nombre) {
      final = true;
      poner(nombre, true);
    },
    reiniciar() {
      final = false;
      ocupado = 0;
      base = 'Idle';
      mixer?.stopAllAction();
      actual = null;
      poner(base);
    },
    animar(dt) {
      if (ocupado > 0) {
        ocupado -= dt;
        if (ocupado <= 0 && !final) poner(base);
      }
      mixer?.update(dt);
    },
  };
}
