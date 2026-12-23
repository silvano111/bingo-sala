// Trova da solo le griglie 9x3 delle cartelle in una foto in toni di grigio.

// Omografia dal rettangolo w*h ai 4 angoli (alto-sx, alto-dx, basso-dx, basso-sx).
export function omografia(w, h, p) {
  const da = [[0, 0], [w, 0], [w, h], [0, h]];
  const m = [];
  da.forEach(([x, y], i) => {
    const [X, Y] = p[i];
    m.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X]);
    m.push([0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
  });
  for (let c = 0; c < 8; c++) {
    let piv = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[piv][c])) piv = r;
    [m[c], m[piv]] = [m[piv], m[c]];
    if (Math.abs(m[c][c]) < 1e-9) throw new Error('Angoli non validi');
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k];
    }
  }
  return m.map((r, i) => r[8] / r[i]);
}
const applica = (H, x, y) => {
  const z = H[6] * x + H[7] * y + 1;
  return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z];
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function mediaLocale(g, W, H, raggio) {
  const s = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let riga = 0;
    for (let x = 0; x < W; x++) {
      riga += g[y * W + x];
      s[(y + 1) * (W + 1) + x + 1] = s[y * (W + 1) + x + 1] + riga;
    }
  }
  const m = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = Math.max(0, x - raggio), b = Math.max(0, y - raggio), c = Math.min(W, x + raggio + 1), d = Math.min(H, y + raggio + 1);
    m[y * W + x] = (s[d * (W + 1) + c] - s[b * (W + 1) + c] - s[d * (W + 1) + a] + s[b * (W + 1) + a]) / ((c - a) * (d - b));
  }
  return m;
}

// Contorni (inviluppo convesso) dei gruppi di punti collegati abbastanza grandi.
function gruppi(mask, W, H) {
  const visto = new Uint8Array(W * H), pila = new Int32Array(W * H), fuori = [];
  const minimo = Math.max(W, H) * 0.2;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || visto[i]) continue;
    let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    const sx = new Map(); // per ogni riga: estremi sinistro e destro
    pila[n++] = i; visto[i] = 1;
    while (n) {
      const p = pila[--n], x = p % W, y = (p / W) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const e = sx.get(y);
      if (!e) sx.set(y, [x, x]); else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, q = Y * W + X;
        if (X >= 0 && Y >= 0 && X < W && Y < H && mask[q] && !visto[q]) { visto[q] = 1; pila[n++] = q; }
      }
    }
    if (Math.max(x1 - x0, y1 - y0) < minimo || Math.min(x1 - x0, y1 - y0) < minimo * 0.25) continue;
    fuori.push(inviluppo([...sx].flatMap(([y, [a, b]]) => [[a, y], [b, y]])));
  }
  return fuori;
}

const croce = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function inviluppo(punti) {
  punti.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const meta = lista => {
    const s = [];
    for (const p of lista) {
      while (s.length > 1 && croce(s[s.length - 2], s[s.length - 1], p) <= 0) s.pop();
      s.push(p);
    }
    s.pop();
    return s;
  };
  return [...meta(punti), ...meta([...punti].reverse())];
}

// Quadrilatero di area massima dentro l'inviluppo, dall'angolo in alto a sinistra in senso orario.
function quadrilatero(h) {
  let area = 0, q = null;
  for (let i = 0; i < h.length; i++) for (let j = i + 2; j < h.length; j++) {
    let a = 0, b = 0, pa, pb;
    for (let k = i + 1; k < j; k++) { const v = Math.abs(croce(h[i], h[j], h[k])); if (v > a) { a = v; pa = h[k]; } }
    for (let k = j + 1; k < h.length + i; k++) { const p = h[k % h.length], v = Math.abs(croce(h[i], h[j], p)); if (v > b) { b = v; pb = p; } }
    if (a && b && a + b > area) { area = a + b; q = [h[i], pa, h[j], pb]; }
  }
  if (!q) return null;
  let primo = 0;
  q.forEach((p, i) => { if (p[0] + p[1] < q[primo][0] + q[primo][1]) primo = i; });
  return [0, 1, 2, 3].map(i => q[(primo + i) % 4]);
}

const R = 4; // tolleranza attorno a una riga

// Tratti in cui il profilo supera la soglia: sono le righe della griglia.
// Su un tavolo scuro il bordo esterno si fonde con lo sfondo e il tratto è largo:
// lì la posizione vera si ricava dal lato interno (inizio se è l'ultima riga, fine se è la prima).
function picchi(profilo, soglia) {
  const p = [];
  for (let i = 0; i < profilo.length; i++) {
    if (profilo[i] < soglia) continue;
    let j = i, s = 0, t = 0;
    while (j < profilo.length && profilo[j] >= soglia) { s += profilo[j] * j; t += profilo[j]; j++; }
    const mezzo = s / t, largo = j - i > 2 * R + 8;
    p.push({ mezzo, comePrima: largo ? j - 1 - R - 1 : mezzo, comeUltima: largo ? i + R + 1 : mezzo });
    i = j;
  }
  return p;
}

// Serie di n righe a distanza regolare.
function serie(p, n, passoMinimo, mancantiMax) {
  const trovate = [];
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
    const da = p[i].comePrima, a = p[j].comeUltima, passo = (a - da) / (n - 1);
    if (passo < passoMinimo) continue;
    let mancanti = 0, errore = 0;
    for (let k = 1; k < n - 1; k++) {
      const d = Math.min(...p.map(v => Math.abs(v.mezzo - da - k * passo))) / passo;
      if (d > 0.14) mancanti++; else errore += d;
    }
    if (mancanti <= mancantiMax) trovate.push({ da, a, passo, voto: mancanti + errore / n });
  }
  return trovate;
}

function griglieIn(mask, W, H, quad) {
  const L = 900;
  const largo = (dist(quad[0], quad[1]) + dist(quad[3], quad[2])) / 2, alto = (dist(quad[0], quad[3]) + dist(quad[1], quad[2])) / 2;
  if (largo < 60 || alto < 25) return [];
  const A = Math.round(Math.min(2400, Math.max(120, L * alto / largo)));
  const M = 12; // margine, per non tagliare le righe esterne
  let T;
  try { T = omografia(L, A, quad); } catch { return []; }
  const lw = L + 2 * M, lh = A + 2 * M;
  const m = new Uint8Array(lw * lh);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const [X, Y] = applica(T, x - M, y - M), a = Math.round(X), b = Math.round(Y);
    if (a >= 0 && b >= 0 && a < W && b < H) m[y * lw + x] = mask[b * W + a];
  }
  const verticale = (x, y0, y1) => {
    let n = 0;
    for (let y = y0; y < y1; y++) for (let d = -R; d <= R; d++) if (m[y * lw + x + d] && x + d >= 0 && x + d < lw) { n++; break; }
    return n / (y1 - y0);
  };
  const orizzontale = (y, x0, x1) => {
    let n = 0;
    for (let x = x0; x < x1; x++) for (let d = -R; d <= R; d++) if (y + d >= 0 && y + d < lh && m[(y + d) * lw + x]) { n++; break; }
    return n / (x1 - x0);
  };
  const colonne = picchi(Array.from({ length: lw }, (_, x) => verticale(x, 0, lh)), 0.6);
  const esiti = [];
  for (const c of serie(colonne, 10, L * 0.03, 1).sort((a, b) => a.voto - b.voto).slice(0, 12)) {
    const x0 = Math.round(c.da), x1 = Math.round(c.a);
    const righe = picchi(Array.from({ length: lh }, (_, y) => orizzontale(y, x0, x1)), 0.75);
    for (const r of serie(righe, 4, c.passo * 0.45, 0)) {
      if (r.passo > c.passo * 2.2) continue;
      // Ogni riga della cartella deve avere le sue righe verticali, e le caselle non devono essere piene.
      let peggiore = 1, pieno = 0;
      for (let k = 0; k < 3; k++) {
        const y0 = Math.round(r.da + (k + 0.15) * r.passo), y1 = Math.round(r.da + (k + 0.85) * r.passo);
        let s = 0;
        for (let i = 0; i < 10; i++) s += verticale(Math.round(c.da + i * c.passo), y0, y1);
        peggiore = Math.min(peggiore, s / 10);
        for (let i = 0; i < 9; i++) pieno += verticale(Math.round(c.da + (i + 0.17) * c.passo), y0, y1) / 27;
      }
      if (peggiore < 0.7 || pieno > 0.45) continue;
      esiti.push({
        voto: c.voto + r.voto + (1 - peggiore) + pieno,
        alto: r.da,
        angoli: [[c.da, r.da], [c.a, r.da], [c.a, r.a], [c.da, r.a]].map(([x, y]) => applica(T, x - M, y - M)),
      });
    }
  }
  return esiti.sort((a, b) => a.alto - b.alto);
}

// Sposta gli angoli a piccoli passi finché le righe della griglia 9x3 cadono sulle righe della foto.
// Pesano solo le righe interne: il bordo esterno può essere fuso con lo sfondo.
function rifinisci(forza, W, H, angoli) {
  const punti = [];
  for (let c = 1; c < 9; c++) for (let k = 0; k < 45; k++) punti.push([c, (k + 0.5) / 15]);
  for (let r = 1; r < 3; r++) for (let k = 0; k < 135; k++) punti.push([(k + 0.5) / 15, r]);
  const voto = q => {
    let T, s = 0;
    try { T = omografia(9, 3, q); } catch { return -1; }
    for (const [x, y] of punti) {
      const [X, Y] = applica(T, x, y), a = Math.round(X), b = Math.round(Y);
      if (a >= 0 && b >= 0 && a < W && b < H) s += forza[b * W + a];
    }
    return s;
  };
  let q = angoli.map(p => [...p]), meglio = voto(q);
  const inizio = dist(q[0], q[1]) / 9 * 0.15;
  for (let passo = inizio; passo > 0.3; passo /= 2) {
    for (let giro = 0, mosso = true; mosso && giro < 12; giro++) {
      mosso = false;
      for (let i = 0; i < 4; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = q.map(p => [...p]);
        n[i][0] += dx * passo; n[i][1] += dy * passo;
        const v = voto(n);
        if (v > meglio) { meglio = v; q = n; mosso = true; }
      }
    }
  }
  return q;
}

const centro = q => [0, 1].map(k => q.reduce((s, p) => s + p[k], 0) / 4);

// grigi: Uint8Array W*H, lato lungo consigliato ~1000. Restituisce i 4 angoli di ogni cartella.
export function trovaCartelle(grigi, W, H) {
  const liscia = mediaLocale(grigi, W, H, 1);
  const scelte = [];
  // Prima righe scure, poi chiare; la finestra stretta serve quando le caselle sono colorate.
  for (const [verso, finestra] of [[1, 50], [-1, 50], [-1, 120], [1, 120]]) {
    const media = mediaLocale(grigi, W, H, Math.round(Math.max(W, H) / finestra));
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < mask.length; i++) mask[i] = (media[i] - liscia[i]) * verso > Math.max(5, media[i] * 0.06) ? 1 : 0;
    const forza = mediaLocale(mask, W, H, 1);
    for (const h of gruppi(mask, W, H)) {
      const q = quadrilatero(h);
      if (!q) continue;
      let esiti = griglieIn(mask, W, H, q);
      if (!esiti.length) esiti = griglieIn(mask, W, H, [q[1], q[2], q[3], q[0]]); // foto di lato
      for (let e of esiti) {
        // Secondo passaggio partendo dagli angoli trovati: corregge la prospettiva.
        const fine = griglieIn(mask, W, H, e.angoli);
        if (fine.length) e = fine.reduce((a, b) => (b.voto < a.voto ? b : a));
        const c = centro(e.angoli), lato = Math.min(dist(e.angoli[0], e.angoli[3]), dist(e.angoli[0], e.angoli[1]));
        if (!scelte.some(s => dist(centro(s), c) < lato * 0.9)) scelte.push(rifinisci(forza, W, H, e.angoli));
      }
    }
    if (scelte.length) break;
  }
  return scelte.sort((a, b) => {
    const [ax, ay] = centro(a), [bx, by] = centro(b), alt = dist(a[0], a[3]);
    return Math.abs(ay - by) > alt / 2 ? ay - by : ax - bx;
  });
}
