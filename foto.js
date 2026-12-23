// Lettura di cartelle e tabellone dalle foto. Tutto avviene sul telefono.
import { colonnaDi } from './logica.js';
import { omografia, trovaCartelle } from './angoli.js';

const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';
const CELLA = 96;

function nuovaTela(w, h) {
  const t = document.createElement('canvas');
  t.width = w; t.height = h;
  return t;
}

export async function caricaFoto(file, max = 1800) {
  const img = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const t = nuovaTela(Math.round(img.width * s), Math.round(img.height * s));
  t.getContext('2d').drawImage(img, 0, 0, t.width, t.height);
  img.close();
  return t;
}

export function raddrizza(foto, angoli, w, h) {
  const H = omografia(w, h, angoli);
  const src = foto.getContext('2d').getImageData(0, 0, foto.width, foto.height);
  const fuori = nuovaTela(w, h);
  const ctx = fuori.getContext('2d');
  const dst = ctx.createImageData(w, h);
  const W = foto.width, S = src.data, D = dst.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = H[6] * x + H[7] * y + 1;
    const X = Math.max(0, Math.min(W - 1.001, (H[0] * x + H[1] * y + H[2]) / z));
    const Y = Math.max(0, Math.min(foto.height - 1.001, (H[3] * x + H[4] * y + H[5]) / z));
    const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0;
    const i = (y0 * W + x0) * 4, o = (y * w + x) * 4;
    for (let k = 0; k < 3; k++) {
      D[o + k] = (S[i + k] * (1 - fx) + S[i + 4 + k] * fx) * (1 - fy)
        + (S[i + W * 4 + k] * (1 - fx) + S[i + W * 4 + 4 + k] * fx) * fy;
    }
    D[o + 3] = 255;
  }
  ctx.putImageData(dst, 0, 0);
  return fuori;
}

function grigi(tela, x, y, w, h) {
  const d = tela.getContext('2d').getImageData(x, y, w, h).data;
  const g = new Uint8Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  return g;
}

// Angoli di tutte le cartelle riconosciute nella foto (vuoto se non ne trova).
export function cercaCartelle(foto) {
  const s = Math.min(1, 1000 / Math.max(foto.width, foto.height));
  const t = nuovaTela(Math.round(foto.width * s), Math.round(foto.height * s));
  const ctx = t.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(foto, 0, 0, t.width, t.height);
  return trovaCartelle(grigi(t, 0, 0, t.width, t.height), t.width, t.height)
    .map(q => q.map(([x, y]) => [x / s, y / s]));
}

// Soglia di Otsu: separa i valori in due gruppi. Restituisce anche la distanza fra le medie.
function otsu(valori) {
  const ist = new Array(256).fill(0);
  for (const v of valori) ist[v | 0]++;
  const tot = valori.length;
  let somma = 0;
  ist.forEach((n, i) => { somma += n * i; });
  let n0 = 0, s0 = 0, migliore = -1, soglia = 128, distanza = 0;
  for (let t = 0; t < 256; t++) {
    n0 += ist[t]; s0 += t * ist[t];
    if (!n0 || n0 === tot) continue;
    const m0 = s0 / n0, m1 = (somma - s0) / (tot - n0);
    const v = n0 * (tot - n0) * (m1 - m0) ** 2;
    if (v > migliore) { migliore = v; soglia = t; distanza = m1 - m0; }
  }
  return { soglia, distanza };
}

// Isola le cifre di una casella e le mette, nere su bianco, in tele pulite. null = vuota.
function pulisciCasella(tela, col, riga) {
  const m = 4, n = CELLA - m * 2;
  const g = grigi(tela, col * CELLA + m, riga * CELLA + m, n, n);
  const { soglia, distanza } = otsu(g);
  if (distanza < 35) return null;
  let scuri = 0;
  for (const v of g) if (v <= soglia) scuri++;
  const cifreScure = scuri < g.length / 2;
  const ink = Uint8Array.from(g, v => ((v <= soglia) === cifreScure ? 1 : 0));

  // Via le macchie piccole, le righe della griglia e ciò che sta attaccato al bordo.
  const visto = new Uint8Array(n * n);
  const tenuti = [];
  let x0 = n, y0 = n, x1 = 0, y1 = 0;
  for (let i = 0; i < ink.length; i++) {
    if (!ink[i] || visto[i]) continue;
    const pila = [i], punti = [];
    visto[i] = 1;
    let a = n, b = n, c = 0, d = 0;
    while (pila.length) {
      const p = pila.pop(), x = p % n, y = (p / n) | 0;
      punti.push(p);
      a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y);
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < n - 1], [p - n, y > 0], [p + n, y < n - 1]]) {
        if (ok && ink[q] && !visto[q]) { visto[q] = 1; pila.push(q); }
      }
    }
    const alt = d - b + 1, largh = c - a + 1;
    const bordo = a === 0 || b === 0 || c === n - 1 || d === n - 1;
    if (alt < n * 0.25 || largh > n * 0.9 || (bordo && (alt > n * 0.85 || largh < n * 0.12))) continue;
    tenuti.push(punti);
    x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d);
  }
  if (!tenuti.length) return null;

  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const netta = nuovaTela(w, h), nc = netta.getContext('2d');
  const id = nc.createImageData(w, h);
  id.data.fill(255);
  for (const punti of tenuti) for (const p of punti) {
    const o = ((((p / n) | 0) - y0) * w + (p % n) - x0) * 4;
    id.data[o] = id.data[o + 1] = id.data[o + 2] = 0;
  }
  nc.putImageData(id, 0, 0);
  // Due versioni: normale e allargata, che aiuta con le cifre spesse e strette.
  return [1, 1.6].map(largo => {
    const s = 48 / h, lw = w * s * largo;
    const finale = nuovaTela(Math.round(lw) + 40, 88), fc = finale.getContext('2d');
    fc.fillStyle = '#fff';
    fc.fillRect(0, 0, finale.width, finale.height);
    fc.drawImage(netta, 20, 20, lw, 48);
    return finale;
  });
}

let lettore;
export function preparaLettore() {
  lettore ??= (async () => {
    if (!window.Tesseract) await new Promise((si, no) => {
      const s = document.createElement('script');
      s.src = TESSERACT;
      s.onload = si;
      s.onerror = () => { s.remove(); no(new Error('Serve internet per leggere la foto la prima volta')); };
      document.head.append(s);
    });
    const w = await window.Tesseract.createWorker('eng');
    await w.setParameters({
      tessedit_char_whitelist: '0123456789',
      tessedit_pageseg_mode: window.Tesseract.PSM.SINGLE_WORD,
      user_defined_dpi: '150',
    });
    return w;
  })().catch(e => { lettore = null; throw e; });
  return lettore;
}

export const MISURA_CARTELLA = [CELLA * 9, CELLA * 3];

// tela: cartella già raddrizzata alla MISURA_CARTELLA. dubbie = insieme di "riga,colonna".
export async function leggiCartella(tela, progresso = () => {}) {
  const w = await preparaLettore();
  const griglia = [0, 1, 2].map(() => Array(9).fill(0));
  const dubbie = new Set();
  for (let i = 0; i < 27; i++) {
    const r = (i / 9) | 0, c = i % 9;
    const versioni = pulisciCasella(tela, c, r);
    if (versioni) {
      const letture = [];
      for (const v of versioni) {
        const { data } = await w.recognize(v);
        const n = Number(data.text.replace(/\D/g, ''));
        if (n >= 1 && n <= 90) letture.push({ n, fiducia: data.confidence, giusta: colonnaDi(n) === c });
      }
      letture.sort((a, b) => b.giusta - a.giusta || b.fiducia - a.fiducia);
      const [a, b] = letture;
      if (a) griglia[r][c] = a.n;
      // Sicura solo se le due letture coincidono e il numero sta nella colonna giusta.
      if (!a || !b || a.n !== b.n || !a.giusta || a.fiducia < 70) dubbie.add(`${r},${c}`);
    }
    progresso((i + 1) / 27);
  }
  return { griglia, dubbie };
}

// Se quasi niente torna, forse la foto è capovolta: prova anche al contrario e tiene la migliore.
export async function leggiFoto(foto, angoli, progresso) {
  const leggi = a => leggiCartella(raddrizza(foto, a, ...MISURA_CARTELLA), progresso);
  const prima = await leggi(angoli);
  if (prima.dubbie.size <= 7) return prima;
  const dopo = await leggi([angoli[2], angoli[3], angoli[0], angoli[1]]);
  return dopo.dubbie.size < prima.dubbie.size ? dopo : prima;
}

// Il tabellone ha sempre gli stessi 90 posti: basta capire quali sono accesi.
export function leggiTabellone(foto, angoli, perRiga) {
  const righe = 90 / perRiga, L = 40;
  const tela = raddrizza(foto, angoli, perRiga * L, righe * L);
  const luce = [];
  for (let i = 0; i < 90; i++) {
    const g = grigi(tela, (i % perRiga) * L + 5, ((i / perRiga) | 0) * L + 5, L - 10, L - 10).sort();
    const alti = g.subarray(Math.floor(g.length * 0.97));
    luce.push(alti.reduce((a, b) => a + b, 0) / alti.length);
  }
  const { soglia, distanza } = otsu(luce);
  if (distanza < 25) return [];
  return luce.flatMap((v, i) => ((v | 0) > soglia ? [i + 1] : []));
}
