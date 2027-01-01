import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// Modelos de KayKit (CC0), ver public/modelos/LICENCIA.txt
const cargador = new GLTFLoader();
const cargados = {};
const cargar = (url) => (cargados[url] ??= cargador.loadAsync(url));

// Cambia el verde de la textura por otro color de tela.
export function tela(textura, [tr, tg, tb]) {
  const { width, height } = textura.image;
  const lienzo = document.createElement('canvas');
  lienzo.width = width;
  lienzo.height = height;
  const ctx = lienzo.getContext('2d');
  ctx.drawImage(textura.image, 0, 0);
  const datos = ctx.getImageData(0, 0, width, height);
  const p = datos.data;
  for (let i = 0; i < p.length; i += 4) {
    const [r, g, b] = [p[i], p[i + 1], p[i + 2]];
    if (g > r * 1.1 && g > b) {
      const luz = Math.min(1.15, 0.45 + g / 255);
      p[i] = Math.min(255, tr * luz);
      p[i + 1] = Math.min(255, tg * luz);
      p[i + 2] = Math.min(255, tb * luz);
    }
  }
  ctx.putImageData(datos, 0, 0);
  const nueva = textura.clone();
  nueva.source = new THREE.Source(lienzo);
  nueva.needsUpdate = true;
  return nueva;
}

export function crearPersonaje({ url, altura, ocultar, pintar }) {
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

  const listo = cargar(url).then(({ scene: original, animations }) => {
    const scene = clone(original);
    ocultar.forEach((n) => { const o = scene.getObjectByName(n); if (o) o.visible = false; });
    if (pintar) scene.traverse((o) => { if (o.isMesh) pintar(o); });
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
