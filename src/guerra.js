// Batalla de ejércitos: tres caminos, provisiones y tropas que se vencen entre sí.
import * as THREE from 'three';
import { crearPersonaje, tela } from './personajes.js';
import { pieza, tienda, corona } from './objetos.js';
import { audio } from './audio.js';
import { decir } from './voz.js';
import { poder } from './datos.js';
import { crearEncuadre } from './encuadre.js';

const $ = (id) => document.getElementById(id);
const CARRILES = [-3.4, 0, 3.4];
const BASE = 10; // z de cada campamento
const MAXIMO = 7; // escuadrones por bando, para que corra bien en el celular

// Lanzas vencen espadas, espadas vencen hondas y hondas vencen lanzas.
const TROPAS = {
  espada: { vida: 100, dano: 18, alcance: 1.5, paso: 1.5, costo: 3, gana: 'honda' },
  lanza: { vida: 110, dano: 15, alcance: 2.1, paso: 1.3, costo: 3, gana: 'espada' },
  honda: { vida: 65, dano: 12, alcance: 5, paso: 1.3, costo: 3, gana: 'lanza' },
};
// 2 Samuel 23: los valientes de David.
const VALIENTES = {
  eleazar: { vida: 480, dano: 34, alcance: 1.7, paso: 1.6, frase: 'Eleazar peleó hasta que su mano se cansó' },
  sama: { vida: 750, dano: 22, alcance: 1.7, paso: 1.2, frase: 'Sama se paró en medio del campo y lo defendió' },
  benaia: { vida: 340, dano: 58, alcance: 2, paso: 2, frase: 'Benaía, el que mató un león en un foso' },
};
const NIVELES = [
  { nombre: 'Los miles de David', base: 600, ritmo: 0.85, astucia: 0.4, valientes: false },
  { nombre: 'David y sus valientes', base: 900, ritmo: 1.15, astucia: 0.65, valientes: true },
];

const SIN_ESCUDOS = ['1H_Sword_Offhand', '2H_Sword', 'Badge_Shield', 'Rectangle_Shield', 'Spike_Shield', 'Knight_Cape'];
const materiales = {};
const tinte = (color, cabeza = 'Knight_Head') => (o) => {
  if (o.name.startsWith(cabeza)) return;
  o.material = materiales[o.material.uuid + color] ??= Object.assign(o.material.clone(), { color: new THREE.Color(color) });
};
function modelo(lado, tipo) {
  if (tipo === 'honda') {
    return {
      url: '/modelos/david.glb',
      altura: 1.6,
      ocultar: ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Throwable', 'Rogue_Cape'],
      pintar: (o) => { o.material = materiales[`h${lado}`] ??= Object.assign(o.material.clone(), { map: tela(o.material.map, lado > 0 ? [70, 120, 220] : [180, 50, 40]) }); },
    };
  }
  const color = lado > 0 ? 0x8fb8ff : 0xd9644a;
  const sinArma = tipo === 'lanza' ? ['1H_Sword', 'Round_Shield', 'Knight_Helmet'] : [];
  return {
    url: '/modelos/goliat.glb',
    altura: VALIENTES[tipo] ? 2.7 : 1.75,
    ocultar: [...SIN_ESCUDOS, ...sinArma],
    pintar: tinte(VALIENTES[tipo] ? 0xffd46b : color),
  };
}

function lanza() {
  const g = new THREE.Group();
  pieza(g, new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6), 0x6b4522, 0.4, 1.1, 0.2);
  pieza(g, new THREE.ConeGeometry(0.11, 0.35, 6), 0xd8d8de, 0.4, 2.5, 0.2);
  g.rotation.x = 0.25;
  return g;
}

export function crearGuerra({ scene, camara }, efectos, alTerminar) {
  const campo = new THREE.Group();
  campo.visible = false;
  scene.add(campo);
  CARRILES.forEach((x) => {
    const m = pieza(campo, new THREE.PlaneGeometry(2.5, BASE * 2), 0xcfa869, x, 0.02, 0);
    m.rotation.x = -Math.PI / 2;
  });
  const marca = pieza(campo, new THREE.PlaneGeometry(2.7, BASE * 2), 0xffe27a, 0, 0.03, 0);
  marca.rotation.x = -Math.PI / 2;
  Object.assign(marca.material, { transparent: true, opacity: 0.3 });
  [[1, 0x4f7fd6], [-1, 0xb8402f]].forEach(([lado, color]) => {
    CARRILES.forEach((x) => {
      const t = tienda(color);
      t.scale.setScalar(0.55);
      t.position.set(x, 0, lado * (BASE + 1.6));
      campo.add(t);
    });
  });

  const rey = crearPersonaje({
    url: '/modelos/david.glb',
    altura: 2.4,
    ocultar: ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Throwable', 'Rogue_Cape'],
    pintar: (o) => { o.material = o.material.clone(); o.material.map = tela(o.material.map, [232, 220, 192]); },
  });
  rey.g.position.set(1.7, 0, BASE);
  rey.g.rotation.y = Math.PI;
  campo.add(rey.g);
  const suCorona = corona();
  suCorona.position.y = 2.45;
  rey.g.add(suCorona);

  const geoAro = new THREE.RingGeometry(0.75, 0.95, 24);
  const geoPiedra = new THREE.SphereGeometry(0.16, 8, 6);
  const matPiedra = new THREE.MeshLambertMaterial({ color: 0x6f747a });
  const encuadrar = crearEncuadre(camara);
  const esquinas = [-4.8, 4.8].flatMap((x) => [new THREE.Vector3(x, 0, BASE + 1.5), new THREE.Vector3(x, 1.8, -BASE - 0.5)]);
  const libres = {};
  let unidades = [];
  let piedras = [];
  let s;

  const avisar = (texto, segundos = 2.5) => { $('parte').textContent = texto; s.aviso = segundos; };

  // Los soldados se reutilizan para no cargar el celular.
  function soldado(lado, tipo) {
    const clave = `${lado}${tipo}`;
    const p = (libres[clave] ??= []).pop() ?? crearPersonaje(modelo(lado, tipo));
    if (tipo === 'lanza' && !p.conLanza) { p.g.add(lanza()); p.conLanza = true; }
    p.clave = clave;
    p.reiniciar();
    return p;
  }

  function desplegar(lado, tipo, carril) {
    const heroe = VALIENTES[tipo];
    const t = heroe ?? TROPAS[tipo];
    const g = new THREE.Group();
    const aro = new THREE.Mesh(geoAro, new THREE.MeshBasicMaterial({ color: heroe ? 0xffd24a : lado > 0 ? 0x58a6ff : 0xff5a45, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    aro.rotation.x = -Math.PI / 2;
    aro.position.y = 0.06;
    const hombres = (heroe ? [0] : [-0.45, 0.45]).map((x) => {
      const p = soldado(lado, tipo);
      p.g.position.set(x, 0, 0);
      p.g.rotation.y = lado > 0 ? Math.PI : 0;
      g.add(p.g);
      return p;
    });
    g.add(aro);
    g.position.set(CARRILES[carril], 0, lado * (BASE - 0.5));
    campo.add(g);
    unidades.push({ lado, tipo, t, carril, g, hombres, vida: t.vida, espera: 0, cae: 0, anim: '' });
  }

  function quitar(u) {
    u.hombres.forEach((p) => { u.g.remove(p.g); libres[p.clave].push(p); });
    campo.remove(u.g);
    u.g.children.forEach((o) => o.material?.dispose());
  }

  const animar = (u, nombre) => {
    if (u.anim === nombre) return;
    u.anim = nombre;
    u.hombres.forEach((p) => p.estado(nombre));
  };

  function herir(u, dano) {
    if (u.vida <= 0) return;
    u.vida -= dano;
    if (u.vida > 0) return;
    u.cae = 1.1;
    u.hombres.forEach((p) => p.terminar('Death_A'));
    efectos.estallido(u.g.position.clone().setY(0.8), 0xd9c08a, 10, 3);
    if (u.lado < 0) {
      s.vencidos += 500;
      s.fe = Math.min(100, s.fe + 10);
    } else s.caidos += 500;
  }

  function lanzarPiedra(de, a) {
    const m = new THREE.Mesh(geoPiedra, matPiedra);
    m.position.copy(de).setY(1.4);
    campo.add(m);
    piedras.push({ m, de: m.position.clone(), a: a.clone().setY(1), t: 0 });
  }

  function pintar() {
    $('vidaDavid').style.width = `${Math.max(0, (s.nuestra / s.nivel.nuestro) * 100)}%`;
    $('vidaGoliat').style.width = `${Math.max(0, (s.suya / s.nivel.base) * 100)}%`;
    $('fe').style.width = `${s.fe}%`;
    $('provisiones').textContent = Math.floor(s.oro);
    $('cuenta').textContent = `Vencidos: ${s.vencidos.toLocaleString('es-CO')}`;
    document.querySelectorAll('[data-tropa]').forEach((b) => { b.disabled = s.oro < TROPAS[b.dataset.tropa].costo; });
    document.querySelectorAll('[data-valiente]').forEach((b) => { b.disabled = s.usados.has(b.dataset.valiente); });
    $('clamar').disabled = s.fe < 100;
  }

  function elegirCarril(n) {
    s.carril = n;
    marca.position.x = CARRILES[n];
    document.querySelectorAll('[data-carril]').forEach((b) => b.classList.toggle('activo', Number(b.dataset.carril) === n));
  }

  function limpiar() {
    unidades.forEach(quitar);
    unidades = [];
    piedras.forEach((p) => campo.remove(p.m));
    piedras = [];
  }

  function empezar(n) {
    limpiar();
    // La fuerza ganada da un campamento más firme; la fe se llena antes.
    const creci = poder();
    const nivel = { ...NIVELES[n], nuestro: Math.round(NIVELES[n].base * (1 + 0.04 * (creci.fuerza - 1))), fePorSegundo: 2 * (1 + 0.06 * (creci.fe - 1)) };
    s = { nivel, n, nuestra: nivel.nuestro, suya: nivel.base, oro: 6, suOro: 2, fe: 0, vencidos: 0, caidos: 0, fervor: 0, tiro: 0, turno: 2, aviso: 0, usados: new Set(), carril: 1, fin: false, reloj: 0 };
    campo.visible = true;
    rey.reiniciar();
    suCorona.visible = nivel.valientes; // ya es rey
    $('guerra').hidden = false;
    $('valientes').hidden = !nivel.valientes;
    document.body.classList.add('guerra');
    $('nombreDavid').textContent = 'Israel';
    $('enemigo').textContent = 'Filisteos';
    elegirCarril(1);
    avisar('Elige el camino y envía tropas', 4);
    pintar();
    encuadrar(esquinas, 0, camaraGuerra());
  }

  // Deja libre arriba el marcador y abajo los botones.
  function camaraGuerra() {
    const alto = window.innerHeight;
    const abajo = $('guerra').offsetHeight + 24;
    return { dir: [0, 1.25, 1], ymin: -1 + (2 * abajo) / alto, ymax: 1 - 330 / alto, xmax: 0.96, minimo: 8 };
  }

  function ocultar() {
    if (s) limpiar();
    campo.visible = false;
    $('guerra').hidden = true;
    document.body.classList.remove('guerra');
    $('nombreDavid').textContent = 'David';
  }

  // El enemigo responde con la tropa que vence a la nuestra, según el nivel.
  function enemigo(dt) {
    s.suOro = Math.min(10, s.suOro + s.nivel.ritmo * dt);
    s.turno -= dt;
    const suyas = unidades.filter((u) => u.lado < 0 && u.vida > 0);
    if (s.turno > 0 || s.suOro < 3 || suyas.length >= MAXIMO) return;
    const tipos = Object.keys(TROPAS);
    let carril = Math.floor(Math.random() * 3);
    let tipo = tipos[Math.floor(Math.random() * 3)];
    const amenaza = unidades.filter((u) => u.lado > 0 && u.vida > 0).sort((a, b) => a.g.position.z - b.g.position.z)
      .find((u) => !suyas.some((e) => e.carril === u.carril));
    if (amenaza && Math.random() < s.nivel.astucia + 0.2) {
      carril = amenaza.carril;
      if (Math.random() < s.nivel.astucia) tipo = tipos.find((k) => TROPAS[k].gana === amenaza.tipo) ?? tipo;
    }
    desplegar(-1, tipo, carril);
    s.suOro -= TROPAS[tipo].costo;
    s.turno = 0.6 + Math.random() * 1.2;
  }

  function actualizar(dt) {
    if (!s || s.fin) return;
    s.reloj += dt;
    s.oro = Math.min(10, s.oro + 0.75 * dt);
    s.fe = Math.min(100, s.fe + s.nivel.fePorSegundo * dt);
    s.fervor = Math.max(0, s.fervor - dt);
    if (s.aviso > 0 && (s.aviso -= dt) <= 0) $('parte').textContent = '';
    enemigo(dt);

    for (const u of unidades) {
      if (u.vida <= 0) { u.cae -= dt; continue; }
      u.espera -= dt;
      const z = u.g.position.z;
      const avance = -u.lado; // Israel avanza hacia z negativo
      let rival;
      let cerca = Infinity;
      let tapado = false;
      for (const o of unidades) {
        if (o === u || o.vida <= 0 || o.carril !== u.carril) continue;
        const d = (o.g.position.z - z) * avance;
        if (o.lado !== u.lado && d > -0.5 && d < cerca) { rival = o; cerca = d; }
        if (o.lado === u.lado && d > 0 && d < 1.2) tapado = true;
      }
      const enBase = (BASE - 0.6 - z * avance) <= u.t.alcance;
      const pega = (rival && cerca <= u.t.alcance) || enBase;
      if (!pega) {
        if (tapado) animar(u, 'Idle');
        else { animar(u, 'Walking_A'); u.g.position.z += avance * u.t.paso * dt; }
        continue;
      }
      animar(u, 'Idle');
      if (u.espera > 0) continue;
      u.espera = 0.9;
      u.anim = '';
      u.hombres.forEach((p) => p.accion(u.tipo === 'honda' ? 'Throw' : '1H_Melee_Attack_Chop', 0.6));
      let dano = u.t.dano * (u.lado > 0 && s.fervor > 0 ? 1.4 : 1);
      if (rival && cerca <= u.t.alcance) {
        if (u.t.gana === rival.tipo) dano *= 2;
        if (u.tipo === 'honda') lanzarPiedra(u.g.position, rival.g.position);
        herir(rival, dano);
      } else {
        if (u.lado > 0) s.suya -= dano; else { s.nuestra -= dano; audio.golpe(); }
        efectos.estallido(new THREE.Vector3(u.g.position.x, 1, -u.lado * BASE), 0xffb03a, 8, 3);
      }
    }

    // David defiende el campamento con su honda.
    s.tiro -= dt;
    const cercano = unidades.filter((u) => u.lado < 0 && u.vida > 0 && u.g.position.z > BASE - 4.5)
      .sort((a, b) => b.g.position.z - a.g.position.z)[0];
    if (cercano && s.tiro <= 0) {
      s.tiro = 2.2;
      rey.accion('Throw', 0.7);
      lanzarPiedra(rey.g.position, cercano.g.position);
      herir(cercano, 18);
    }

    unidades = unidades.filter((u) => {
      if (u.vida > 0 || u.cae > 0) return true;
      quitar(u);
      return false;
    });
    if (s.suya <= 0 || s.nuestra <= 0) {
      s.fin = true;
      const gano = s.suya <= 0;
      rey.terminar(gano ? 'Cheer' : 'Death_A');
      unidades.forEach((u) => { if (u.vida > 0) u.hombres.forEach((p) => p.terminar((u.lado > 0) === gano ? 'Cheer' : 'Idle')); });
      if (gano) audio.victoria(); else audio.derrota();
      alTerminar(gano, (s.nuestra / s.nivel.nuestro) * 100, s.vencidos, s.reloj);
    }
    pintar();
  }

  function dibujar(dt) {
    if (!campo.visible) return;
    rey.animar(dt);
    unidades.forEach((u) => u.hombres.forEach((p) => p.animar(dt)));
    piedras = piedras.filter((p) => {
      p.t += dt * 3;
      p.m.position.lerpVectors(p.de, p.a, Math.min(1, p.t));
      p.m.position.y += Math.sin(Math.min(1, p.t) * Math.PI) * 1.2;
      if (p.t < 1) return true;
      campo.remove(p.m);
      return false;
    });
    encuadrar(esquinas, dt, camaraGuerra());
  }

  document.querySelectorAll('[data-carril]').forEach((b) => b.addEventListener('click', () => elegirCarril(Number(b.dataset.carril))));
  document.querySelectorAll('[data-tropa]').forEach((b) => b.addEventListener('click', () => {
    const t = TROPAS[b.dataset.tropa];
    if (s.fin || s.oro < t.costo) return;
    if (unidades.filter((u) => u.lado > 0 && u.vida > 0).length >= MAXIMO) { avisar('Ya tienes muchas tropas en el campo'); return; }
    s.oro -= t.costo;
    desplegar(1, b.dataset.tropa, s.carril);
    audio.piedra();
    pintar();
  }));
  document.querySelectorAll('[data-valiente]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.valiente;
    if (s.fin || s.usados.has(id)) return;
    s.usados.add(id);
    desplegar(1, id, s.carril);
    avisar(VALIENTES[id].frase, 3.5);
    decir(VALIENTES[id].frase);
    audio.victoria();
    pintar();
  }));
  $('clamar').addEventListener('click', () => {
    if (s.fin || s.fe < 100) return;
    s.fe = 0;
    s.fervor = 8;
    s.nuestra = Math.min(s.nivel.nuestro, s.nuestra + s.nivel.nuestro * 0.15);
    unidades.forEach((u) => {
      if (u.lado < 0 || u.vida <= 0) return;
      u.vida = Math.min(u.t.vida, u.vida + u.t.vida * 0.6);
      efectos.estallido(u.g.position.clone().setY(1.2), 0xffe27a, 14, 3);
    });
    rey.accion('Spellcasting', 1.2);
    avisar('Jehová está con nosotros: más fuerza', 3);
    audio.victoria();
    pintar();
  });

  return { listo: rey.listo, empezar, ocultar, actualizar, animar: dibujar };
}
