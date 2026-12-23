// Regole del bingo e lettura dei numeri dal parlato. Nessun accesso alla pagina.

const UNITA = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove'];
const SPECIALI = ['dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'];
const DECINE = { 20: 'venti', 30: 'trenta', 40: 'quaranta', 50: 'cinquanta', 60: 'sessanta', 70: 'settanta', 80: 'ottanta', 90: 'novanta' };

const PAROLE = new Map([['zero', 0]]);
UNITA.forEach((p, i) => { if (i) PAROLE.set(p, i); });
SPECIALI.forEach((p, i) => PAROLE.set(p, 10 + i));
for (const [d, parola] of Object.entries(DECINE)) {
  PAROLE.set(parola, +d);
  if (+d === 90) continue;
  for (let u = 1; u <= 9; u++) {
    const radice = u === 1 || u === 8 ? parola.slice(0, -1) : parola; // ventuno, ventotto
    PAROLE.set(radice + UNITA[u], +d + u);
  }
}

// null = parola che non è un numero: separa un numero dall'altro.
function valore(parola) {
  if (/^\d+$/.test(parola)) {
    if (parola.length === 4 && parola.slice(0, 2) === parola.slice(2)) parola = parola.slice(2);
    const n = Number(parola);
    return n <= 90 ? n : null;
  }
  return PAROLE.get(parola) ?? null;
}

// Chi chiama spesso ripete le cifre ("quarantasette, quattro, sette"): conta solo 47.
export function numeriDaTesto(testo) {
  const v = testo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/).filter(p => p && p !== 'e').map(valore);
  const cifra = x => x !== null && x !== undefined && x <= 9;
  const trovati = new Set();
  for (let i = 0; i < v.length;) {
    const [a, b, c] = [v[i], v[i + 1], v[i + 2]];
    if (a === null) { i++; continue; }
    if (a >= 10) {
      if (cifra(b) && cifra(c) && b * 10 + c === a) { trovati.add(a); i += 3; continue; }
      if (a % 10 === 0 && a >= 20 && a < 90 && cifra(b) && b > 0) { trovati.add(a + b); i += 2; continue; }
      trovati.add(a); i++; continue;
    }
    if (cifra(b)) {
      const n = a * 10 + b;
      if (c === n) { trovati.add(n); i += 3; continue; }
      // Due cifre diverse di fila: quasi sempre è un numero solo detto cifra per cifra.
      if (a !== b && n >= 10 && n <= 90) { trovati.add(n); i += 2; continue; }
    }
    if (a > 0) trovati.add(a);
    i++;
  }
  return [...trovati];
}

export const colonnaDi = n => Math.min(8, Math.floor(n / 10));

export function erroriCartella(griglia) {
  const errori = [];
  griglia.forEach((riga, r) => {
    const quanti = riga.filter(Boolean).length;
    if (quanti !== 5) errori.push(`Riga ${r + 1}: ${quanti} numeri invece di 5`);
    riga.forEach((n, c) => {
      if (n && (n > 90 || colonnaDi(n) !== c)) errori.push(`${n} non va in quella colonna`);
    });
  });
  const tutti = griglia.flat().filter(Boolean);
  for (const n of new Set(tutti.filter((x, i) => tutti.indexOf(x) !== i))) errori.push(`${n} compare due volte`);
  return errori;
}

export function statoCartella(griglia, usciti) {
  const righe = griglia.map(r => r.filter(n => n && !usciti.has(n)));
  const mancanoBingo = righe.flat().sort((a, b) => a - b);
  return {
    righe,
    mancanoBingo,
    cinquina: righe.some((r, i) => r.length === 0 && griglia[i].some(Boolean)),
    bingo: mancanoBingo.length === 0 && griglia.flat().some(Boolean),
  };
}
