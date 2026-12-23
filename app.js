import { numeriDaTesto, erroriCartella, statoCartella } from './logica.js';
import { caricaFoto, cercaCartelle, leggiFoto, leggiTabellone, preparaLettore } from './foto.js?v=2';

const $ = id => document.getElementById(id);
const CHIAVE = 'bingo-sala';
const vuoto = () => ({ cartelle: [], usciti: [], cinquinaFatta: false, avvisati: [] });

let stato = vuoto();
try { stato = { ...stato, ...JSON.parse(localStorage.getItem(CHIAVE)) }; } catch { /* prima apertura */ }

function salvaStato() {
  try { localStorage.setItem(CHIAVE, JSON.stringify(stato)); } catch { /* memoria non disponibile */ }
}

// ---------- Partita ----------
function disegna() {
  const usciti = new Set(stato.usciti);
  const ultimi = stato.usciti.slice(-6).reverse();
  $('grande').textContent = ultimi[0] ?? '–';
  $('recenti').textContent = ultimi.slice(1).join('  ');
  $('annulla').disabled = !ultimi.length;
  $('annulla').textContent = ultimi.length ? `Annulla ${ultimi[0]}` : 'Annulla ultimo';
  $('quanti').textContent = usciti.size;
  $('cinquinaFatta').setAttribute('aria-pressed', stato.cinquinaFatta);
  $('cinquinaFatta').classList.toggle('forte', stato.cinquinaFatta);

  const info = stato.cartelle.map((c, i) => ({ c, i, s: statoCartella(c.griglia, usciti) }));
  $('cartelle').innerHTML = info.map(({ c, i, s }) => {
    const mancanti = daEvidenziare(s);
    return `<article class="cartella"><header><span><b>Cartella ${i + 1}</b> · ${s.bingo ? 'BINGO' : `al bingo ${s.mancanoBingo.length}`}</span>
      <span><button data-modifica="${c.id}">Correggi</button><button data-togli="${c.id}">Togli</button></span></header>
      <div class="griglia">${c.griglia.flat().map(n => !n ? '<div class="vuota"></div>'
        : `<div class="${usciti.has(n) ? 'segnato' : mancanti.includes(n) ? 'manca' : ''}"><span>${n}</span></div>`).join('')}</div></article>`;
  }).join('');

  document.querySelectorAll('#tabellone button').forEach(b => {
    const si = usciti.has(+b.dataset.n);
    b.classList.toggle('si', si);
    b.setAttribute('aria-pressed', si);
  });
  disegnaAvviso(info);
  controllaVincite(info);
  salvaStato();
}

const rigaMigliore = s => s.righe.filter(r => r.length).sort((a, b) => a.length - b.length)[0] ?? [];

// I numeri da tenere d'occhio: quando ne manca uno solo.
function daEvidenziare(s) {
  if (s.mancanoBingo.length === 1) return s.mancanoBingo;
  if (stato.cinquinaFatta || s.cinquina) return [];
  return s.righe.filter(r => r.length === 1).flat();
}

function disegnaAvviso(info) {
  const el = $('avviso');
  el.classList.remove('vicino');
  if (!info.length) { el.textContent = 'Aggiungi le tue cartelle per cominciare.'; return; }
  const vicini = info.filter(x => x.s.mancanoBingo.length === 1);
  const perCinquina = info.filter(x => x.s.mancanoBingo.length !== 1 && daEvidenziare(x.s).length);
  if (vicini.length || perCinquina.length) {
    el.classList.add('vicino');
    el.textContent = [
      ...vicini.map(x => `Bingo cartella ${x.i + 1}: ti manca il ${x.s.mancanoBingo[0]}`),
      ...perCinquina.map(x => `Cinquina cartella ${x.i + 1}: ti manca ${daEvidenziare(x.s).join(' o ')}`),
    ].join('. ');
    return;
  }
  const cerca = !stato.cinquinaFatta && !info.some(x => x.s.cinquina);
  const conta = x => cerca ? rigaMigliore(x.s).length : x.s.mancanoBingo.length;
  const m = [...info].sort((a, b) => conta(a) - conta(b))[0];
  el.textContent = `Messa meglio: cartella ${m.i + 1}, ne mancano ${conta(m)} ${cerca ? 'alla cinquina' : 'al bingo'}`;
}

function controllaVincite(info) {
  // Se un numero viene annullato, l'avviso deve poter tornare.
  const attive = info.flatMap(({ c, s }) => [s.bingo && `b${c.id}`, s.cinquina && `c${c.id}`]).filter(Boolean);
  const nuove = attive.filter(k => !stato.avvisati.includes(k));
  stato.avvisati = attive;
  const bingo = info.filter(x => nuove.includes(`b${x.c.id}`));
  const cinquine = stato.cinquinaFatta ? [] : info.filter(x => nuove.includes(`c${x.c.id}`));
  const chi = bingo.length ? bingo : cinquine;
  if (!chi.length) return;
  const f = $('festa');
  f.classList.toggle('bingo', bingo.length > 0);
  f.querySelector('strong').textContent = bingo.length ? 'BINGO!' : 'CINQUINA!';
  f.querySelector('span').textContent = `Cartella ${chi.map(x => x.i + 1).join(' e ')}. Controllala e chiama. Tocca per chiudere.`;
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  f.hidden = false;
  navigator.vibrate?.(bingo.length ? [500, 150, 500, 150, 900] : [400, 150, 400]);
}

function segna(numeri) {
  const nuovi = numeri.filter(n => !stato.usciti.includes(n));
  if (!nuovi.length) return;
  stato.usciti.push(...nuovi);
  disegna();
}

$('festa').onclick = () => { $('festa').hidden = true; };
$('annulla').onclick = () => { stato.usciti.pop(); disegna(); };
$('cinquinaFatta').onclick = () => { stato.cinquinaFatta = !stato.cinquinaFatta; disegna(); };
$('nuova').onclick = () => {
  if ((stato.cartelle.length || stato.usciti.length) && !confirm('Cancello cartelle e numeri e comincio una nuova partita?')) return;
  stato = vuoto();
  scartaInSospeso();
  disegna();
};

$('tabellone').innerHTML = Array.from({ length: 90 }, (_, i) => `<button data-n="${i + 1}">${i + 1}</button>`).join('');
$('tabellone').onclick = e => {
  const n = +e.target.dataset.n;
  if (!n) return;
  if (stato.usciti.includes(n)) { stato.usciti = stato.usciti.filter(x => x !== n); disegna(); } else segna([n]);
};
$('cartelle').onclick = e => {
  const { modifica, togli } = e.target.dataset;
  if (modifica) apriCorreggi(stato.cartelle.find(c => c.id === modifica).griglia, new Set(), modifica);
  if (togli && confirm('Tolgo questa cartella?')) { stato.cartelle = stato.cartelle.filter(c => c.id !== togli); disegna(); }
};
document.querySelectorAll('[data-chiudi]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

// ---------- Correzione cartella ----------
let inModifica = null;
let daFoto = false;

function apriCorreggi(griglia, dubbie, id = null, foto = false) {
  inModifica = id;
  daFoto = foto;
  $('correggi').innerHTML = griglia.flatMap((riga, r) => riga.map((n, c) =>
    `<div><input inputmode="numeric" maxlength="2" aria-label="Riga ${r + 1}, colonna ${c + 1}" class="${dubbie.has(`${r},${c}`) ? 'dubbia' : ''}" value="${n || ''}"></div>`)).join('');
  controllaGriglia();
  $('dCorreggi').showModal();
}
function grigliaScritta() {
  const v = [...$('correggi').querySelectorAll('input')].map(i => Number(i.value.replace(/\D/g, '')) || 0);
  return [v.slice(0, 9), v.slice(9, 18), v.slice(18)];
}
function controllaGriglia() {
  const g = grigliaScritta(), errori = erroriCartella(g);
  $('errori').textContent = errori.slice(0, 3).join('. ');
  $('salva').textContent = errori.length ? 'Salva lo stesso' : 'Salva';
  $('salva').disabled = !g.flat().some(Boolean);
}
$('correggi').oninput = e => { e.target.classList.remove('dubbia'); controllaGriglia(); };
$('salva').onclick = () => {
  const griglia = grigliaScritta();
  if (inModifica) stato.cartelle.find(c => c.id === inModifica).griglia = griglia;
  else stato.cartelle.push({ id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}`, griglia });
  $('dCorreggi').close();
  disegna();
  // Spesso più cartelle stanno sullo stesso foglio: si passa da sola alla prossima.
  if (daFoto) prossimaCartella();
};
$('aMano').onclick = () => apriCorreggi([0, 1, 2].map(() => Array(9).fill(0)), new Set());

// ---------- Foto ----------
let foto = null, angoli = [], trovate = [], quale = 0, tipoFoto = 'cartella', perRiga = 10, occupato = false;

function chiediFoto(tipo) {
  tipoFoto = tipo;
  $('file').value = '';
  $('file').click();
}
$('fotoCartella').onclick = () => { chiediFoto('cartella'); preparaLettore().catch(() => {}); };
$('fotoTabellone').onclick = () => chiediFoto('tabellone');
$('file').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try { foto = await caricaFoto(f); } catch { alert('Non riesco ad aprire questa foto. Prova a scattarne un\'altra.'); return; }
  const { width: w, height: h } = foto;
  angoli = [[.1, .25], [.9, .25], [.9, .75], [.1, .75]].map(([x, y]) => [x * w, y * h]);
  trovate = []; quale = 0;
  if (tipoFoto === 'cartella') {
    try { trovate = cercaCartelle(foto); } catch { /* restano i cerchi da spostare a mano */ }
    if (trovate.length) angoli = trovate[0].map(p => [...p]);
  }
  const tela = $('zona').querySelector('canvas');
  tela.width = w; tela.height = h;
  tela.getContext('2d').drawImage(foto, 0, 0);
  $('zona').querySelector('svg').setAttribute('viewBox', `0 0 ${w} ${h}`);
  $('titoloFoto').textContent = tipoFoto === 'cartella' ? 'Inquadra una cartella' : 'Inquadra il tabellone';
  $('formati').hidden = tipoFoto === 'cartella';
  $('statoFoto').textContent = tipoFoto !== 'cartella' ? ''
    : trovate.length ? dove() : 'Non ho trovato la griglia da solo: sposta i cerchi sugli angoli.';
  disegnaAngoli();
  $('dFoto').showModal();
};

const dove = () => (trovate.length > 1 ? `Trovate ${trovate.length} cartelle. Questa è la ${quale + 1}.` : 'Cartella trovata.')
  + ' Se la griglia gialla combacia, leggi i numeri.';

function prossimaCartella() {
  quale++;
  if (quale < trovate.length) {
    angoli = trovate[quale].map(p => [...p]);
    disegnaAngoli();
    $('statoFoto').textContent = dove();
  } else if (trovate.length) $('dFoto').close();
  else $('statoFoto').textContent = `Cartella ${stato.cartelle.length} salvata. Sposta i cerchi su un'altra, oppure chiudi.`;
}

function disegnaAngoli() {
  const zona = $('zona'), [a, b, c, d] = angoli;
  const tra = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const [col, rig] = tipoFoto === 'cartella' ? [9, 3] : [perRiga, 90 / perRiga];
  const linea = (p, q) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`;
  let s = `<polygon points="${angoli.map(p => p.join(',')).join(' ')}"/>`;
  for (let i = 1; i < col; i++) s += linea(tra(a, b, i / col), tra(d, c, i / col));
  for (let i = 1; i < rig; i++) s += linea(tra(a, d, i / rig), tra(b, c, i / rig));
  zona.querySelector('svg').innerHTML = s;
  document.querySelectorAll('[data-per]').forEach(x => x.classList.toggle('forte', +x.dataset.per === perRiga));
  angoli.forEach((p, i) => {
    let m = zona.querySelector(`[data-a="${i}"]`);
    if (!m) {
      m = document.createElement('div');
      m.className = 'angolo';
      m.dataset.a = i;
      m.onpointerdown = e => { if (!occupato) m.setPointerCapture(e.pointerId); };
      m.onpointermove = e => {
        if (!m.hasPointerCapture(e.pointerId)) return;
        const r = zona.getBoundingClientRect();
        const dentro = v => Math.max(0, Math.min(1, v));
        angoli[i] = [dentro((e.clientX - r.left) / r.width) * foto.width, dentro((e.clientY - r.top) / r.height) * foto.height];
        disegnaAngoli();
      };
      zona.append(m);
    }
    m.style.left = `${p[0] / foto.width * 100}%`;
    m.style.top = `${p[1] / foto.height * 100}%`;
  });
}
$('formati').onclick = e => { if (e.target.dataset.per) { perRiga = +e.target.dataset.per; disegnaAngoli(); } };

$('leggi').onclick = async () => {
  if (tipoFoto === 'tabellone') { apriAnteprima(leggiTabellone(foto, angoli, perRiga)); return; }
  const questa = foto; // se intanto si cambia foto, il risultato si butta
  occupato = true;
  $('leggi').disabled = true;
  $('statoFoto').textContent = 'Preparo la lettura…';
  try {
    const { griglia, dubbie } = await leggiFoto(foto, angoli, p => { if (foto === questa) $('statoFoto').textContent = `Leggo… ${Math.round(p * 100)}%`; });
    if (foto === questa) $('statoFoto').textContent = trovate.length ? dove() : '';
    if ($('dFoto').open && foto === questa) apriCorreggi(griglia, dubbie, null, true);
  } catch (e) {
    $('statoFoto').textContent = `Lettura non riuscita. ${e?.message ?? ''}`;
  } finally {
    occupato = false;
    $('leggi').disabled = false;
  }
};

let trovati = new Set();
function apriAnteprima(numeri) {
  trovati = new Set(numeri);
  disegnaAnteprima();
  $('dTabellone').showModal();
}
function disegnaAnteprima() {
  $('nTrovati').textContent = trovati.size;
  $('anteprima').innerHTML = Array.from({ length: 90 }, (_, i) => `<button data-n="${i + 1}" class="${trovati.has(i + 1) ? 'si' : ''}">${i + 1}</button>`).join('');
}
$('anteprima').onclick = e => {
  const n = +e.target.dataset.n;
  if (!n) return;
  if (!trovati.delete(n)) trovati.add(n);
  disegnaAnteprima();
};
$('inverti').onclick = () => {
  trovati = new Set(Array.from({ length: 90 }, (_, i) => i + 1).filter(n => !trovati.has(n)));
  disegnaAnteprima();
};
$('aggiungi').onclick = () => { $('dTabellone').close(); $('dFoto').close(); segna([...trovati]); };

// ---------- Voce ----------
const Riconoscimento = window.SpeechRecognition || window.webkitSpeechRecognition;
const android = /Android/i.test(navigator.userAgent);
let attivo = false, rec = null, sospeso = '', ultimoNumero = 0, schermo = null, problema = '';

function mostraVoce(titolo, male = false) {
  $('voce').querySelector('b').textContent = titolo;
  $('voce').classList.toggle('male', male);
}
function scartaInSospeso() {
  sospeso = '';
  if (rec) { const r = rec; rec = null; r.abort(); if (attivo) avvia(); }
}
function sentito(testo) {
  const numeri = numeriDaTesto(testo);
  if (!numeri.length) return;
  ultimoNumero = Date.now();
  segna(numeri);
}
function avvia() {
  const r = new Riconoscimento();
  rec = r;
  r.lang = 'it-IT';
  r.continuous = true;
  r.interimResults = true;
  r.onstart = () => { if (rec === r) { problema = ''; mostraVoce('In ascolto'); } };
  r.onresult = e => {
    if (rec !== r) return;
    sospeso = '';
    let ultimo = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const { transcript, confidence } = e.results[i][0];
      ultimo = transcript;
      // Chrome su Android segna come definitivi anche i provvisori, con fiducia 0.
      if (e.results[i].isFinal && !(android && confidence === 0)) sentito(transcript);
      else sospeso = transcript;
    }
    $('voce').querySelector('.sentito').textContent = ultimo;
  };
  r.onerror = e => {
    if (rec !== r) return;
    if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(e.error)) {
      ferma(e.error === 'audio-capture' ? 'Microfono non trovato' : e.error === 'language-not-supported' ? 'Italiano non disponibile qui' : 'Permesso microfono negato');
    } else if (e.error === 'network') problema = 'Senza internet non sento';
  };
  // Il browser chiude l'ascolto ogni tanto: si riparte da soli.
  r.onend = () => {
    if (rec !== r) return;
    rec = null;
    if (sospeso) { const t = sospeso; sospeso = ''; sentito(t); }
    if (!attivo) return;
    if (problema) mostraVoce(problema, true);
    setTimeout(() => { if (attivo && !rec) avvia(); }, problema ? 2000 : 150);
  };
  try { r.start(); } catch { rec = null; ferma('Ascolto non riuscito, riprova'); }
}
function ferma(messaggio) {
  attivo = false;
  const r = rec;
  rec = null;
  sospeso = '';
  r?.abort();
  schermo?.release().catch(() => {});
  schermo = null;
  $('ascolta').textContent = 'Ascolta';
  mostraVoce(messaggio ?? 'Microfono spento', !!messaggio);
}
async function tieniAcceso() {
  try { schermo = await navigator.wakeLock?.request('screen'); } catch { /* non supportato */ }
}
$('ascolta').onclick = () => {
  if (attivo) { ferma(); return; }
  attivo = true;
  problema = '';
  ultimoNumero = Date.now();
  $('ascolta').textContent = 'Ferma';
  mostraVoce('Accendo il microfono…');
  avvia();
  tieniAcceso();
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !attivo) return;
  tieniAcceso();
  if (!rec) avvia();
});
setInterval(() => {
  if (!attivo || problema || !rec) return;
  const muto = Date.now() - ultimoNumero > 45000;
  mostraVoce(muto ? 'Non sento numeri da un po\'' : 'In ascolto', muto);
}, 3000);
if (!Riconoscimento) {
  $('ascolta').disabled = true;
  mostraVoce('Questo browser non sa ascoltare. Usa Chrome su Android o Safari su iPhone.', true);
}

disegna();
