// worklet.js - salida de sonido de D-BRAYE999 web: una cola de bloques estereo de 16 bits a 48 kHz.
// La app (d4a.js) manda bloques; aqui se tocan en orden. Cada ~10 ms se avisa cuanto queda en cola.
// v26.5: si el aparato no corre a 48 kHz (algunos iPhone van a 44.1 kHz) se remuestrea aqui, asi el
// tono y el tempo quedan exactos en cualquier telefono.
class D4AOut extends AudioWorkletProcessor {
  constructor() {
    super();
    this.q = []; this.off = 0; this.queued = 0; this.got = 0; this.n = 0;
    this.step = 48000 / sampleRate;            // cuadros de la app por cada cuadro de salida
    this.frac = 0; this.pl = 0; this.pr = 0;   // para interpolar cuando hay que remuestrear
    this.port.onmessage = (e) => { const b = e.data; this.q.push(b); this.queued += b.length >> 1; this.got += b.length >> 1; };
  }
  process(inputs, outputs) {
    const L = outputs[0][0], R = outputs[0][1] || outputs[0][0];
    let i = 0, used = 0;
    if (Math.abs(this.step - 1) < 1e-6) {
      while (i < L.length && this.q.length) {
        const b = this.q[0];
        while (i < L.length && this.off < b.length) { L[i] = b[this.off] / 32768; R[i] = b[this.off + 1] / 32768; this.off += 2; i++; used++; }
        if (this.off >= b.length) { this.q.shift(); this.off = 0; }
      }
    } else {
      while (i < L.length && this.q.length) {
        const b = this.q[0];
        const cl = b[this.off] / 32768, cr = b[this.off + 1] / 32768, f = this.frac;
        L[i] = this.pl + (cl - this.pl) * f; R[i] = this.pr + (cr - this.pr) * f; i++;
        this.frac += this.step;
        while (this.frac >= 1 && this.q.length) {
          const bb = this.q[0];
          this.pl = bb[this.off] / 32768; this.pr = bb[this.off + 1] / 32768;
          this.off += 2; used++; this.frac -= 1;
          if (this.off >= bb.length) { this.q.shift(); this.off = 0; }
        }
      }
    }
    this.queued -= used;
    for (; i < L.length; i++) { L[i] = 0; R[i] = 0; }
    if (++this.n >= 4) { this.n = 0; this.port.postMessage([this.queued, this.got]); }
    return true;
  }
}
registerProcessor('d4a-out', D4AOut);
