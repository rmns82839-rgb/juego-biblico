// Mapa pequeño visto desde arriba.
export function crearMinimapa() {
  const lienzo = document.getElementById('minimapa');
  const x = lienzo.getContext('2d');
  const N = (lienzo.width = lienzo.height = 220);

  return {
    ocultar() { lienzo.hidden = true; },
    // centro y lado en unidades del juego; cosas = { x, z, color, r, forma }
    pintar(cosas, { cx = 0, cz = 0, lado = 30 } = {}) {
      lienzo.hidden = false;
      const k = N / lado;
      x.clearRect(0, 0, N, N);
      x.fillStyle = 'rgba(27,20,8,.78)';
      x.fillRect(0, 0, N, N);
      for (const c of cosas) {
        const px = (c.x - cx) * k + N / 2;
        const py = (c.z - cz) * k + N / 2;
        x.fillStyle = x.strokeStyle = c.color;
        if (c.forma === 'rio') { x.fillRect(0, py - 5, N, 10); continue; }
        x.beginPath();
        x.arc(Math.min(N - 8, Math.max(8, px)), Math.min(N - 8, Math.max(8, py)), c.r ?? 7, 0, 7);
        if (c.forma === 'aro') { x.lineWidth = 4; x.stroke(); } else x.fill();
      }
    },
  };
}
