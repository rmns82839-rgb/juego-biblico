import * as THREE from 'three';
import { crearTemas } from './temas.js';

export function crearEscena(contenedor) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  contenedor.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ccbe8);
  scene.fog = new THREE.Fog(0x9ccbe8, 30, 70);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7a5c33, 1.6));
  const sol = new THREE.DirectionalLight(0xfff1cf, 1.4);
  sol.position.set(8, 14, 6);
  scene.add(sol);

  const hemisferio = scene.children.find((o) => o.isHemisphereLight);
  const ponerTema = crearTemas(scene, hemisferio, sol);
  ponerTema('valle');

  const camara = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  const ajustar = () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camara.aspect = window.innerWidth / window.innerHeight;
    camara.fov = camara.aspect < 1 ? 72 : 60;
    camara.updateProjectionMatrix();
  };
  window.addEventListener('resize', ajustar);
  ajustar();

  return { renderer, scene, camara, sol, ponerTema };
}
