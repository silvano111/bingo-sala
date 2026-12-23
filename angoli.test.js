import test from 'node:test';
import assert from 'node:assert/strict';
import { omografia, trovaCartelle } from './angoli.js';

const applica = (H, x, y) => { const z = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z]; };

// Disegna cartelle finte. Ogni cartella: quad = angoli nella foto. intestazione = riga di titolo unita sopra.
function scena(W, H, cartelle, { sfondo = 70, ombra = 0.4, rumore = 16, linee = 60, vuote = 205, piene = 240 } = {}) {
  let seme = 7;
  const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  const g = new Uint8Array(W * H).fill(sfondo);
  for (const { quad, righe = 3, titolo = 0 } of cartelle) {
    const alt = righe + titolo;
    const inv = omografia(900, alt * 100, quad);
    // Campionamento fitto dal piano della cartella alla foto.
    for (let y = 0; y <= alt * 100; y += 0.4) for (let x = 0; x <= 900; x += 0.4) {
      const [X, Y] = applica(inv, x, y);
      const o = (Y | 0) * W + (X | 0);
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const vicino = v => Math.min(v % 100, 100 - v % 100) < 2;
      const inTitolo = y < titolo * 100;
      const c = (x / 100) | 0, r = (y / 100) | 0;
      const pieno = !inTitolo && (c * 5 + r * 3) % 9 < 5;
      const cx = x % 100, cy = y % 100;
      let v = pieno || inTitolo ? piene : vuote;
      if (pieno && cy > 25 && cy < 75 && ((cx > 28 && cx < 38) || (cx > 55 && cx < 65))) v = 30;
      if (inTitolo && y > 30 && y < 60 && x > 200 && x < 700 && x % 40 < 15) v = 30;
      if (inTitolo ? (y < 2 || x < 2 || x > 898) : (vicino(y) || vicino(x))) v = linee;
      g[o] = v;
    }
  }
  for (let i = 0; i < g.length; i++) g[i] = Math.max(0, Math.min(255, g[i] * (1 - ombra * (i % W) / W) + (caso() - 0.5) * rumore));
  return g;
}
function vicini(trovata, attesa, tolleranza) {
  attesa.forEach((p, i) => {
    const d = Math.hypot(p[0] - trovata[i][0], p[1] - trovata[i][1]);
    assert.ok(d <= tolleranza, `angolo ${i}: distanza ${d.toFixed(1)}`);
  });
}
const prova = (nome, quad, opz) => test(nome, () => {
  const t = trovaCartelle(scena(1000, 750, [{ quad }], opz), 1000, 750);
  assert.equal(t.length, 1);
  vicini(t[0], quad, 7);
});

prova('dritta', [[100, 200], [900, 200], [900, 500], [100, 500]]);
prova('storta', [[130, 120], [880, 260], [820, 560], [80, 420]]);
prova('in prospettiva', [[220, 200], [800, 215], [930, 560], [70, 530]]);
prova('su tavolo chiaro', [[130, 180], [880, 220], [870, 520], [110, 490]], { sfondo: 225 });
prova('ombra forte', [[100, 200], [900, 230], [890, 520], [110, 500]], { ombra: 0.65 });
prova('caselle vuote scure', [[100, 200], [900, 230], [890, 520], [110, 500]], { vuote: 130 });
prova('righe bianche', [[100, 200], [900, 230], [890, 520], [110, 500]], { linee: 250, vuote: 150, piene: 180 });

test('di lato', () => {
  const quad = [[650, 60], [660, 690], [380, 700], [370, 50]];
  const t = trovaCartelle(scena(1000, 750, [{ quad }]), 1000, 750);
  assert.equal(t.length, 1);
  const giri = [0, 1, 2, 3].map(k => [...quad.slice(k), ...quad.slice(0, k)]);
  assert.ok(giri.some(q => q.every((p, i) => Math.hypot(p[0] - t[0][i][0], p[1] - t[0][i][1]) < 8) && (q === giri[0] || q[0][0] === quad[2][0])));
});
test('tre cartelle separate, dall\'alto in basso', () => {
  const q = y => [[250, y], [760, y + 15], [755, y + 195], [245, y + 180]];
  const t = trovaCartelle(scena(1000, 750, [30, 270, 510].map(y => ({ quad: q(y) }))), 1000, 750);
  assert.equal(t.length, 3);
  [30, 270, 510].forEach((y, i) => vicini(t[i], q(y), 6));
});
test('due cartelle attaccate', () => {
  const quad = [[200, 80], [800, 90], [810, 620], [190, 610]];
  const t = trovaCartelle(scena(1000, 750, [{ quad, righe: 6 }]), 1000, 750);
  assert.equal(t.length, 2);
  vicini([t[0][0], t[0][1], t[1][2], t[1][3]], quad, 7);
});
test('titolo attaccato sopra', () => {
  const quad = [[100, 100], [900, 100], [900, 500], [100, 500]];
  const t = trovaCartelle(scena(1000, 750, [{ quad, titolo: 1 }]), 1000, 750);
  assert.equal(t.length, 1);
  vicini(t[0], [[100, 200], [900, 200], [900, 500], [100, 500]], 7);
});
test('nessuna cartella: non inventa', () => {
  assert.deepEqual(trovaCartelle(scena(1000, 750, []), 1000, 750), []);
  const quadri = Uint8Array.from({ length: 750000 }, (_, i) => ((((i % 1000) / 60 | 0) + ((i / 1000 | 0) / 60 | 0)) % 2 ? 200 : 60));
  assert.deepEqual(trovaCartelle(quadri, 1000, 750), []);
});
