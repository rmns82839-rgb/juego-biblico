// Música y efectos generados con Web Audio: no hay archivos que descargar.
let ctx;
let salida;
let reloj;
let tema = null;
let paso = 0;
let silencio = false;
try { silencio = localStorage.getItem('silencio') === '1'; } catch { /* sin almacenamiento */ }

function tono(frec, dur, { tipo = 'triangle', vol = 0.2, a = 0, hasta } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + a;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(frec, t);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(salida);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function ruido(dur, { vol = 0.25, frec = 900, hasta, a = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + a;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  const s = ctx.createBufferSource();
  s.buffer = buf;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(frec, t);
  if (hasta) f.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(salida);
  s.start(t);
}

const TEMAS = {
  // Arpa tranquila en el campo.
  campo: { ms: 330, notas: [294, 440, 370, 494, 440, 0, 370, 330, 294, 370, 440, 587, 494, 0, 440, 0] },
  // Tambores y melodía tensa para la batalla.
  batalla: { ms: 220, notas: [147, 0, 147, 175, 147, 0, 220, 196, 147, 0, 147, 175, 233, 220, 196, 175] },
};

function tocar() {
  const t = TEMAS[tema];
  const n = t.notas[paso % t.notas.length];
  if (n) tono(n, tema === 'campo' ? 0.9 : 0.3, { vol: 0.07, tipo: tema === 'campo' ? 'triangle' : 'sawtooth' });
  if (tema === 'batalla' && paso % 2 === 0) tono(90, 0.18, { tipo: 'sine', vol: 0.3, hasta: 40 });
  paso++;
}

export const audio = {
  // Debe llamarse desde un toque del usuario.
  activar() {
    if (!ctx) {
      ctx = new AudioContext();
      salida = ctx.createGain();
      salida.gain.value = silencio ? 0 : 1;
      salida.connect(ctx.destination);
      document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
    }
    ctx.resume();
  },
  musica(nombre) {
    if (nombre === tema) return;
    clearInterval(reloj);
    tema = nombre;
    paso = 0;
    if (nombre) reloj = setInterval(tocar, TEMAS[nombre].ms);
  },
  atenuar(si) {
    if (salida) salida.gain.value = silencio ? 0 : si ? 0.35 : 1;
  },
  alternar() {
    silencio = !silencio;
    try { localStorage.setItem('silencio', silencio ? '1' : '0'); } catch { /* sin almacenamiento */ }
    if (salida) salida.gain.value = silencio ? 0 : 1;
    return silencio;
  },
  get silencio() { return silencio; },
  cuerda(frec) { tono(frec, 1.1, { vol: 0.25 }); tono(frec * 2, 0.6, { tipo: 'sine', vol: 0.06 }); },
  honda() { ruido(0.35, { frec: 400, hasta: 2500, vol: 0.4 }); },
  giro() { ruido(0.18, { frec: 500, hasta: 900, vol: 0.18 }); },
  golpe() { tono(160, 0.25, { tipo: 'square', vol: 0.25, hasta: 50 }); ruido(0.15, { frec: 300 }); },
  trinos() { for (let i = 0; i < 12; i++) tono(1500 + (i % 3) * 260, 0.09, { tipo: 'sine', vol: 0.09, a: i * 0.22, hasta: 2300 }); },
  trueno() { ruido(1.8, { frec: 140, hasta: 45, vol: 1 }); tono(70, 1.4, { tipo: 'sine', vol: 0.4, hasta: 30 }); },
  escudo() { tono(900, 0.35, { tipo: 'square', vol: 0.12 }); tono(1340, 0.3, { vol: 0.12 }); },
  piedra() { tono(660, 0.1, { vol: 0.2 }); tono(990, 0.12, { vol: 0.2, a: 0.08 }); },
  error() { tono(180, 0.2, { tipo: 'square', vol: 0.15 }); },
  hablar() { tono(440, 0.07, { tipo: 'sine', vol: 0.15 }); },
  rugido() { ruido(0.9, { frec: 220, hasta: 90, vol: 0.9 }); tono(110, 0.8, { tipo: 'sawtooth', vol: 0.15, hasta: 60 }); },
  victoria() { [392, 523, 659, 784].forEach((n, i) => tono(n, 0.5, { a: i * 0.16, vol: 0.2 })); },
  derrota() { [330, 262, 196].forEach((n, i) => tono(n, 0.6, { a: i * 0.25, vol: 0.2 })); },
};
