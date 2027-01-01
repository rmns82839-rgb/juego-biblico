import * as THREE from 'three';

function lienzo(n, pintar) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  pintar(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const brillo = (nucleo, borde) => lienzo(128, (x, n) => {
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, nucleo);
  g.addColorStop(0.25, borde);
  g.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, n, n);
});

// Manchas claras y oscuras para que el suelo no se vea plano.
export function texturaSuelo() {
  const t = lienzo(256, (x, n) => {
    x.fillStyle = '#e8e8e8';
    x.fillRect(0, 0, n, n);
    for (let i = 0; i < 2600; i++) {
      const v = Math.random() < 0.5 ? 190 : 255;
      x.fillStyle = `rgba(${v},${v},${v},.5)`;
      x.beginPath();
      x.arc(Math.random() * n, Math.random() * n, 0.6 + Math.random() * 2.6, 0, 7);
      x.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(16, 16);
  t.anisotropy = 4;
  return t;
}

export function crearEfectos({ renderer, scene, camara, sol }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 });
  sol.shadow.camera.updateProjectionMatrix();
  sol.shadow.bias = -0.0008;
  scene.add(sol.target);

  const astro = new THREE.Sprite(new THREE.SpriteMaterial({
    map: brillo('rgba(255,255,245,1)', 'rgba(255,225,150,.75)'),
    fog: false, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  astro.scale.setScalar(13);
  scene.add(astro);

  const domo = scene.getObjectByName('domo');
  const geoMota = new THREE.SphereGeometry(0.12, 6, 5);
  const motas = [];
  let temblor = 0;

  function mota(pos, color, vel, vida, tam) {
    const m = new THREE.Mesh(geoMota, new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(pos);
    m.scale.setScalar(tam);
    m.userData = { vel, vida, total: vida, sinSombra: true };
    scene.add(m);
    motas.push(m);
  }

  function estallido(pos, color = 0xd9bd85, cuantas = 14, fuerza = 4) {
    for (let i = 0; i < cuantas; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * fuerza;
      mota(pos, color, new THREE.Vector3(Math.cos(a) * r, 1 + Math.random() * fuerza, Math.sin(a) * r), 0.5 + Math.random() * 0.5, 0.6 + Math.random());
    }
  }

  // Polvo detrás de quien corre.
  const seguidos = [];
  const seguir = (g) => seguidos.push({ g, antes: g.position.clone(), reloj: 0 });

  const foco = new THREE.Vector3();
  let revisar = 0;
  function sombras() {
    scene.traverse((o) => {
      if (!o.isMesh || o.userData.sombraLista) return;
      o.userData.sombraLista = true;
      const plano = /Plane|Circle/.test(o.geometry.type);
      o.receiveShadow = true;
      o.castShadow = !plano && !o.userData.sinSombra && !o.isInstancedMesh && !o.material.isMeshBasicMaterial;
    });
  }

  return {
    estallido,
    seguir,
    sacudir(n) { temblor = Math.max(temblor, n); },
    actualizar(dt) {
      revisar -= dt;
      if (revisar <= 0) { sombras(); revisar = 0.3; }
      camara.getWorldDirection(foco).multiplyScalar(14).add(camara.position).setY(0);
      sol.target.position.copy(foco);
      sol.position.copy(foco).add({ x: 9, y: 16, z: 8 });
      domo.position.copy(camara.position);
      astro.position.set(camara.position.x - 16, 7, camara.position.z - 72);
      for (const s of seguidos) {
        const p = s.g.position;
        s.reloj -= dt;
        if (s.g.visible && s.reloj <= 0 && p.distanceTo(s.antes) > 0.04) {
          mota(p.clone().setY(0.15), 0xe3cd9c, new THREE.Vector3((Math.random() - 0.5), 0.9, (Math.random() - 0.5)), 0.45, 1.1);
          s.reloj = 0.09;
        }
        s.antes.copy(p);
      }
      for (let i = motas.length - 1; i >= 0; i--) {
        const m = motas[i];
        const u = m.userData;
        u.vida -= dt;
        u.vel.y -= 5 * dt;
        m.position.addScaledVector(u.vel, dt);
        m.position.y = Math.max(0.05, m.position.y);
        m.material.opacity = Math.max(0, u.vida / u.total);
        if (u.vida <= 0) { scene.remove(m); m.material.dispose(); motas.splice(i, 1); }
      }
    },
    dibujar(dt) {
      temblor = Math.max(0, temblor - dt * 1.6);
      const dx = (Math.random() - 0.5) * temblor;
      const dy = (Math.random() - 0.5) * temblor;
      camara.position.x += dx;
      camara.position.y += dy;
      renderer.render(scene, camara);
      camara.position.x -= dx;
      camara.position.y -= dy;
    },
  };
}
