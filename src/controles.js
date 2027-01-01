export function crearControles() {
  const estado = { x: 0, y: 0, orando: false, cargando: false, soltado: false, accion: false };
  const teclas = new Set();
  const base = document.getElementById('joystick');
  const perilla = document.getElementById('perilla');
  const orar = document.getElementById('orar');
  let dedo = null;

  const mover = (e) => {
    const r = base.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const largo = Math.hypot(x, y);
    if (largo > 1) { x /= largo; y /= largo; }
    estado.x = x;
    estado.y = y;
    perilla.style.transform = `translate(${x * 35}px, ${y * 35}px)`;
  };
  const soltar = () => {
    dedo = null;
    estado.x = estado.y = 0;
    perilla.style.transform = '';
  };

  base.addEventListener('pointerdown', (e) => { dedo = e.pointerId; base.setPointerCapture(dedo); mover(e); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) mover(e); });
  base.addEventListener('pointerup', soltar);
  base.addEventListener('pointercancel', soltar);

  const fin = () => { estado.orando = false; orar.classList.remove('activo'); };
  orar.addEventListener('pointerdown', (e) => { orar.setPointerCapture(e.pointerId); estado.orando = true; orar.classList.add('activo'); });
  orar.addEventListener('pointerup', fin);
  orar.addEventListener('pointercancel', fin);
  const lanzar = document.getElementById('lanzar');
  const empezarCarga = () => { estado.cargando = true; estado.accion = true; lanzar.classList.add('activo'); };
  const soltarCarga = () => {
    if (!estado.cargando) return;
    estado.cargando = false;
    estado.soltado = true;
    lanzar.classList.remove('activo');
  };
  lanzar.addEventListener('pointerdown', (e) => { lanzar.setPointerCapture(e.pointerId); empezarCarga(); });
  lanzar.addEventListener('pointerup', soltarCarga);
  lanzar.addEventListener('pointercancel', soltarCarga);
  lanzar.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    teclas.add(e.code);
    if (e.code === 'Space' && !e.repeat) empezarCarga();
  });
  window.addEventListener('keyup', (e) => {
    teclas.delete(e.code);
    if (e.code === 'Space') soltarCarga();
  });

  estado.leer = () => {
    const t = (a, b) => (teclas.has(a) || teclas.has(b) ? 1 : 0);
    const x = estado.x + t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft');
    const y = estado.y + t('KeyS', 'ArrowDown') - t('KeyW', 'ArrowUp');
    return { x, y, orando: estado.orando || teclas.has('KeyE') };
  };
  estado.reiniciar = () => { soltar(); fin(); teclas.clear();
    estado.cargando = estado.soltado = estado.accion = false;
    lanzar.classList.remove('activo');
  };
  return estado;
}
