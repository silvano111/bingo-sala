import test from 'node:test';
import assert from 'node:assert/strict';
import { numeriDaTesto, colonnaDi, erroriCartella, statoCartella } from './logica.js';

const G = [
  [3, 0, 21, 0, 45, 0, 61, 0, 82],
  [0, 14, 0, 33, 47, 0, 68, 75, 0],
  [9, 17, 0, 38, 0, 52, 0, 0, 90],
];

const casi = [
  ['quarantasette', [47]],
  ['47', [47]],
  ['Quarantasette, quattro, sette', [47]],
  ['47 4 7', [47]],
  ['4 7 47', [47]],
  ['4747', [47]],
  ['quaranta sette', [47]],
  ['quaranta, quattro zero', [40]],
  ['quattro sette', [47]],
  ['sette sette', [7]],
  ['settantasette sette sette', [77]],
  ['numero sette, sette', [7]],
  ['ventitré', [23]],
  ['ventitre due tre', [23]],
  ['ventuno ventotto novanta', [21, 28, 90]],
  ['il 12 poi il 85 otto cinque', [12, 85]],
  ['47 quattro e sette', [47]],
  ['100 91 0', []],
  ['buonasera a tutti', []],
  ['', []],
];
for (const [t, atteso] of casi) test(`testo: "${t}"`, () => assert.deepEqual(numeriDaTesto(t), atteso));

test('colonne', () => assert.deepEqual([1, 9, 10, 79, 80, 90].map(colonnaDi), [0, 0, 1, 7, 8, 8]));

test('cartella valida e non valida', () => {
  assert.deepEqual(erroriCartella(G), []);
  const cambia = (r, c, v) => { const g = G.map(x => [...x]); g[r][c] = v; return g; };
  assert.equal(erroriCartella(cambia(0, 0, 0)).length, 1);  // 4 numeri
  assert.equal(erroriCartella(cambia(0, 0, 12)).length, 1); // colonna sbagliata
  assert.equal(erroriCartella(cambia(0, 0, 9)).length, 1);  // doppio
});

test('stato cartella', () => {
  let s = statoCartella(G, new Set([3, 21, 45, 61]));
  assert.deepEqual(s.righe[0], [82]);
  assert.equal(s.cinquina, false);
  s = statoCartella(G, new Set([3, 21, 45, 61, 82]));
  assert.equal(s.cinquina, true);
  assert.equal(s.bingo, false);
  assert.equal(s.mancanoBingo.length, 10);
  assert.equal(statoCartella(G, new Set(G.flat())).bingo, true);
});

test('una cartella vuota non fa bingo', () => {
  const s = statoCartella([0, 1, 2].map(() => Array(9).fill(0)), new Set([1]));
  assert.equal(s.bingo, false);
  assert.equal(s.cinquina, false);
});
