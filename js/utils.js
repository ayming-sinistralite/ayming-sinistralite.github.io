// ── Helpers ──

// Échappe un texte qui ne vient pas de data/*.json avant de l'insérer par innerHTML.
export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Lien vers la page du compte AT/MP sur net-entreprises.fr, là où l'employeur trouve ses accidents et son taux.
var NET_ENTREPRISES_URL = 'https://www.net-entreprises.fr/declaration/compte-entreprise-service-de-depot-de-pj/#compte-at-mp';
export function netEntreprisesLink(label) {
  return '<a class="net-link" href="' + NET_ENTREPRISES_URL + '" target="_blank" rel="noopener">' + (label || 'net-entreprises.fr') + '</a>';
}

// ── Mesure : un événement GA4 par geste qui compte ──
// Poussé dans dataLayer, que GTM transmet à GA4 seulement après le consentement. Six paramètres, toujours
// les mêmes, que la propriété partagée avec ayming.fr enregistre une fois. Chaque push les remet tous,
// vides compris, car GTM garde la dernière valeur d'une clé d'un événement à l'autre. Aucun paramètre ne
// porte un chiffre, une réponse ni une coordonnée (FAQ « Mes données sont-elles enregistrées »).
var EVENT_PARAMS = ['view', 'sector', 'step', 'method', 'content_type', 'search_term'];
export function trackEvent(name, params) {
  if (typeof window === 'undefined') return;
  var push = { event: name };
  EVENT_PARAMS.forEach(function(k) { push[k] = params && params[k] != null ? String(params[k]) : undefined; });
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(push);
}

// Une recherche de secteur sans résultat : les mots tapés, une fois arrêtés 1,5 s, une seule fois par
// page, pour enrichir les synonymes (search-synonyms.js). `term` vide annule l'attente en cours.
var emptyTimer = null, emptySent = {};
export function trackEmptySearch(term, view) {
  clearTimeout(emptyTimer);
  var t = String(term || '').trim().toLowerCase().slice(0, 60);
  if (t.length < 3 || emptySent[t]) return;
  emptyTimer = setTimeout(function() {
    emptySent[t] = true;
    trackEvent('search_empty_atmp', { view: view, search_term: t });
  }, 1500);
}

// Nombres et euros à la française, arrondis à l'unité.
export function frNum(n) { return Math.round(n).toLocaleString('fr-FR'); }
export function fmt1(n) { return (n == null || isNaN(n)) ? '—' : n.toFixed(1).replace('.', ','); }
export function fmt2(n) { return (n == null || isNaN(n)) ? '—' : n.toFixed(2).replace('.', ','); }
// Le nombre à `digits` décimales exactement, séparateurs français ; vide quand il manque.
export function frDigits(n, digits) { return n == null || isNaN(n) ? '' : n.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits }); }

export function fmt(n) {
  if (n === undefined || n === null) return '-';
  return n.toLocaleString('fr-FR').replace(/[\u202F\u00A0 ]/g, '\u00A0');
}

// Sous un million le nombre s'écrit en entier (« 248 000 »), au-delà « 1,1 M » (espace insécable avant M).
export function fmtCompact(n) {
  if (n === undefined || n === null) return { text: '-', compact: false };
  if (n >= 1000000) return { text: (n / 1000000).toFixed(1).replace('.', ',').replace(/,0$/, '') + ' M', compact: true };
  return { text: fmt(n), compact: false };
}

export var KPI_HELP = {
  'Accidents avec arrêt (1er règlement)': 'Accidents du travail ayant donné lieu à un premier règlement (indemnisation) par la caisse primaire d\'assurance maladie (CPAM).',
  'Maladies reconnues (1er règlement)': 'Maladies professionnelles ayant donné lieu à un premier règlement (indemnisation) par la caisse primaire d\'assurance maladie (CPAM).',
  'Accidents de trajet': 'Accidents survenus pendant le trajet domicile-travail ou travail-restaurant.',
  'Indice de fréquence': 'Nombre d\'accidents avec arrêt pour 1 000 salariés. Permet de comparer des secteurs de tailles différentes.',
  'Journées perdues': 'Total des journées d\'incapacité temporaire (arrêts de travail) imputées au secteur.',
  'Incapacités permanentes': 'Nouvelles incapacités permanentes (IP) reconnues dans l\'année. Mesure la gravité des séquelles.',
  'Salariés': 'Nombre de salariés couverts par le régime général dans ce secteur.',
};

export function badgeHTML(secteur, national, invert) {
  if (!national || national === 0) return '';
  var pct = ((secteur - national) / national * 100);
  var sign = pct >= 0 ? '+' : '';
  var cls = pct > 5 ? 'up' : pct < -5 ? 'down' : 'neutral';
  if (invert) cls = cls === 'up' ? 'down' : cls === 'down' ? 'up' : 'neutral';
  return '<span class="badge ' + cls + '">' + sign + pct.toFixed(0) + '\u00a0% par rapport à la France</span>';
}

// Pourcentage à la française : virgule décimale et espace avant le signe. Les données
// arrivent en nombres JS, dont le rendu par défaut donne « 90.5 % ».
export function pctFr(n, digits) {
  if (n === undefined || n === null || isNaN(n)) return '-';
  var d = digits === undefined ? 1 : digits;
  return n.toFixed(d).replace(/\.0$/, '').replace('.', ',') + '\u00A0%';
}

// Sans accent, en minuscules, les ligatures d\u00e9pli\u00e9es (\u00ab \u0153uf \u00bb se cherche \u00ab oeuf \u00bb) et la
// ponctuation en espace (\u00ab boulangerie-p\u00e2tisserie \u00bb contient le mot \u00ab patisserie \u00bb).
export function normalize(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\u0153/g, 'oe').replace(/\u00e6/g, 'ae').replace(/[-'\u2019.,;:/()]/g, ' ');
}

// Une saisie qui commence par un chiffre est un code NAF : \u00ab 47.11D \u00bb et \u00ab 4711 d \u00bb valent 4711D.
export function codeQuery(raw) {
  var c = (raw || '').replace(/[\s.]/g, '').toUpperCase();
  return /^[0-9]/.test(c) ? c : null;
}

// Vrai quand chaque mot d'un des termes (expandQuery) se trouve dans le code ou le libell\u00e9,
// dans n'importe quel ordre.
export function matchesTerms(entry, terms) {
  var hay = normalize(entry.code) + ' ' + normalize(entry.libelle);
  return terms.some(function(t) {
    var words = t.split(/\s+/).filter(Boolean);
    return words.length > 0 && words.every(function(w) { return hay.indexOf(w) !== -1; });
  });
}

// Distance d'édition bornée entre deux mots : lettre changée, manquante, en trop ou deux lettres
// inversées comptent chacune pour un. S'arrête dès que max est dépassé (renvoie max + 1).
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  var prev2 = null, prev = [], cur, i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    cur = [i];
    var rowMin = i;
    for (j = 1; j <= b.length; j++) {
      var cost = a[i - 1] === b[j - 1] ? 0 : 1;
      var d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      cur[j] = d;
      if (d < rowMin) rowMin = d;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[b.length];
}

// Un mot tapé ressemble à un mot du libellé, ou à son début (la saisie peut être en cours) :
// une faute pour un mot de 4 à 7 lettres, deux au-delà. Les mots plus courts restent exacts.
function nearWord(w, hayWords) {
  if (w.length < 4) return hayWords.some(function(h) { return h.indexOf(w) !== -1; });
  var max = w.length >= 8 ? 2 : 1;
  return hayWords.some(function(h) {
    if (h.indexOf(w) !== -1) return true;
    for (var len = w.length - max; len <= w.length + max; len++) {
      if (len >= 3 && len <= h.length && editDistance(w, h.slice(0, len), max) <= max) return true;
    }
    return false;
  });
}

// Les secteurs d'un index qui répondent aux termes (expandQuery). Sans aucun résultat exact, une
// seconde passe tolère une faute de frappe par mot (« boulangrie » trouve la boulangerie) : elle
// ne s'ajoute jamais à des résultats exacts, qui restent seuls quand il y en a.
export function filterSectors(index, terms) {
  var exact = index.filter(function(e) { return matchesTerms(e, terms); });
  if (exact.length) return exact;
  var queries = terms.map(function(t) { return t.split(/\s+/).filter(Boolean); }).filter(function(ws) { return ws.length; });
  if (!queries.length) return exact;
  return index.filter(function(e) {
    var hayWords = (normalize(e.code) + ' ' + normalize(e.libelle)).split(/\s+/).filter(Boolean);
    return queries.some(function(ws) { return ws.every(function(w) { return nearWord(w, hayWords); }); });
  });
}

// ── Synonymes de recherche ──
// Les libellés NAF utilisent la terminologie officielle (« Activités hospitalières »,
// « Restauration »), pas le vocabulaire courant. Cette table relie un terme usuel
// à un ou plusieurs fragments qui matchent le libellé officiel. Les clés sont déjà
// normalisées (sans accent, minuscules) puisque la recherche compare des chaînes
// normalisées.
var SEARCH_SYNONYMS = {
  'hopital': ['hospital'],
  'clinique': ['hospital'],
  'resto': ['restauration'],
  'restau': ['restauration'],
  'batiment': ['construction'],
  'info': ['programmation'],
  'informatique': ['programmation'],
  'transport routier': ['transports routiers'],
  'interim': ['travail temporaire'],
  'ehpad': ['hebergement medicalise pour personnes agees'],
  'garage': ['reparation de vehicules']
};

// Étend une requête utilisateur en une liste de termes normalisés à tester contre
// un libellé. Le premier terme est toujours la requête normalisée elle-même,
// les suivants sont les synonymes dont la clé apparaît dans la requête.
export function expandQuery(q) {
  var nq = normalize(q || '');
  var terms = [nq];
  Object.keys(SEARCH_SYNONYMS).forEach(function(key) {
    if (nq.indexOf(key) !== -1) {
      SEARCH_SYNONYMS[key].forEach(function(term) {
        if (terms.indexOf(term) === -1) terms.push(term);
      });
    }
  });
  return terms;
}

// ── Comparaison de secteurs, partagée par les vues AT, MP et Trajet ──
// La liste des secteurs comparés est unique pour les trois vues, comme le secteur
// sélectionné. Chaque vue ne couvre pas le même périmètre (Trajet publie
// moins de secteurs que l'AT), donc on partage la liste sans jamais la modifier ici : un code
// que la vue courante ne couvre pas passe dans « missing » et reste comparé ailleurs.
// hasCode(code) dit si la vue courante connaît ce secteur.
export function splitCompareCodes(compareCodes, currentCode, hasCode) {
  var visible = [], missing = [];
  (compareCodes || []).forEach(function(c) {
    if (c === currentCode) return;
    if (hasCode(c)) visible.push(c);
    else missing.push(c);
  });
  return { visible: visible, missing: missing };
}

// Niveau NAF d'un code d'après sa longueur : une lettre est une section (NAF 1), deux chiffres
// une division, quatre une sous-classe, le reste un code NAF 5.
export function levelOfCode(code) {
  var n = String(code || '').length;
  return n === 1 ? 'naf1' : n === 2 ? 'naf2' : n === 4 ? 'naf4' : 'naf5';
}

// Section (lettre) d'une division : le jeu la porte sur chaque entrée NAF 2, sauf la division
// fantôme du fichier MP qui n'en a pas.
export function naf1Of(data, naf2) {
  var e = data && data.by_naf2 && data.by_naf2[naf2];
  return (e && e.naf1) || null;
}

// Code équivalent de `code` au niveau cible, ou null quand le jeu ne le couvre pas. Descendre
// d'une section prend sa première division, puis la logique habituelle s'applique.
export function adaptCodeToLevel(data, code, targetLevel) {
  var store = (data && data['by_' + targetLevel]) || {};
  if (store[code]) return code;
  if (levelOfCode(code) === 'naf1') {
    var section = (data && data.by_naf1 || {})[code];
    if (!section || !section.codes_naf2 || !section.codes_naf2.length) return null;
    code = section.codes_naf2[0];
    if (store[code]) return code;
  }
  if (targetLevel === 'naf1') {
    var letter = naf1Of(data, code.substring(0, 2));
    return letter && store[letter] ? letter : null;
  }
  if (targetLevel === 'naf4' && code.length >= 4) return store[code.substring(0, 4)] ? code.substring(0, 4) : null;
  if (targetLevel === 'naf2') return store[code.substring(0, 2)] ? code.substring(0, 2) : null;
  var match = Object.keys(store).find(function(k) { return k.startsWith(code); });
  return match || null;
}

// Palette de la charte, déclarée dans tokens.css et relue à chaque rendu pour suivre le thème.
// Ordonnée pour que deux parts voisines ne soient jamais deux bleus proches.
export function causeColors() {
  return ['--c-2', '--c-1', '--c-3', '--c-orange', '--c-6', '--c-7', '--c-5', '--c-8'].map(themeColor);
}

// Chart.js ne comprend pas var(--x) : on résout la variable au moment de dessiner.
export function cssColor(c) {
  var m = /^var\((--[\w-]+)\)$/.exec(c || '');
  return m ? themeColor(m[1]) : c;
}

// ── Le stockage du navigateur ──
// Chaque module lit et écrit ses clés sinistralite-* par ici. Un stockage refusé (navigation
// privée, données du site bloquées) rend la valeur par défaut et ignore l'écriture : l'outil
// marche sans, il oublie seulement à la fermeture.
export function readStored(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
export function writeStored(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* stockage refusé */ }
}
// Le stockage de la session : ce qui ne doit durer que le temps de l'onglet, comme la provenance d'une visite.
export function readSession(key) {
  try { return sessionStorage.getItem(key); } catch (e) { return null; }
}
export function writeSession(key, value) {
  try { sessionStorage.setItem(key, value); } catch (e) { /* stockage refusé */ }
}
// Une adresse e-mail plausible : quelque chose, un @, un domaine et une extension d'au moins deux lettres.
export function isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s); }

export function readJSON(key, fallback) {
  try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
}
export function writeJSON(key, value) { writeStored(key, JSON.stringify(value)); }

// Un clic principal sans modificateur : sinon (nouvel onglet, téléchargement) le lien suffit.
export function isPlainClick(e) { return e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey); }

// ── DOM helpers ──
export function el(id) { return document.getElementById(id); }

// Un envoi vers Ayming qui n'a pas quitté le navigateur (inscription, coordonnées du rapport) : le
// visiteur le voit et peut réessayer, au lieu d'un échec que seul GA4 apprenait (error_atmp).
// retry() renvoie une promesse, true quand l'envoi est parti. Une seule alerte à la fois. app.js s'en
// sert aussi pour des chiffres qui n'ont pas pu se charger.
export function sendFailed(text, retry) {
  var old = el('sendAlert');
  if (old) old.remove();
  var box = document.createElement('div');
  box.id = 'sendAlert';
  box.className = 'send-alert';
  box.setAttribute('role', 'alert');
  box.innerHTML = '<p class="send-alert-txt"></p>' +
    '<button type="button" class="send-alert-retry">Réessayer</button>' +
    '<button type="button" class="send-alert-x" aria-label="Fermer">×</button>';
  var txt = box.querySelector('.send-alert-txt');
  txt.textContent = text;
  var btn = box.querySelector('.send-alert-retry');
  btn.addEventListener('click', function() {
    btn.disabled = true;
    retry().then(function(ok) {
      btn.disabled = false;
      if (!ok) { txt.textContent = text; return; }
      txt.textContent = 'C\'est envoyé, merci.';
      btn.hidden = true;
      setTimeout(function() { box.remove(); }, 3000);
    });
  });
  box.querySelector('.send-alert-x').addEventListener('click', function() { box.remove(); });
  document.body.appendChild(box);
  return box;
}

// Un fichier demandé après l'affichage n'est pas arrivé : le bloc qui le lit reste masqué, et app.js le
// dit au visiteur avec un bouton « Réessayer ». Un bloc masqué faute de données publiées n'appelle pas ceci.
export function dataFailed() { window.dispatchEvent(new Event('datafailed')); }

export function viewEl(viewId, suffix) { return el(viewId + '-' + suffix); }

// ── Piège de focus (partagé par le tiroir Partager et le panneau assistant) ──
var FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

// La liste se relit à chaque Tab : un contenu ajouté après l'ouverture (les puces de Virginie)
// reste atteignable.
export function trapFocus(container) {
  container._trapHandler = function(e) {
    if (e.key !== 'Tab') return;
    var focusable = Array.prototype.filter.call(container.querySelectorAll(FOCUSABLE), function(n) {
      return n.offsetParent !== null || n === document.activeElement;
    });
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (!first) return;
    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last.focus(); }
    } else {
      if (document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  container.addEventListener('keydown', container._trapHandler);
}

export function releaseFocus(container) {
  if (container._trapHandler) container.removeEventListener('keydown', container._trapHandler);
}

export function themeColor(v) {
  return getComputedStyle(document.documentElement).getPropertyValue(v).trim();
}

// Luminance relative (WCAG) d'une couleur #rgb, #rrggbb ou var(--token) ; null si elle n'est pas lisible.
export function luminance(color) {
  var m = /^var\((--[\w-]+)\)$/.exec(color);
  var hex = m ? themeColor(m[1]) : color;
  if (/^#[0-9a-f]{3}$/i.test(hex)) hex = '#' + hex.slice(1).replace(/./g, '$&$&');
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  var lum = [1, 3, 5].map(function(i) {
    var c = parseInt(hex.substr(i, 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2];
}

// Encre d'une étiquette posée sur une tranche ou une barre de la palette --c-1..--c-8 : le blanc
// reste l'encre des teintes soutenues, le marine prend les teintes claires (le bleu pâle du mode sombre).
export function sliceInk(color) {
  var L = luminance(color);
  return L != null && L > 0.4 ? '#0f172a' : '#fff';
}

// Retarde fn de `ms` après le dernier appel ; .cancel() annule l'appel en attente.
export function debounce(fn, ms) {
  var timer;
  function wrapped() {
    var args = arguments, self = this;
    clearTimeout(timer);
    timer = setTimeout(function() { fn.apply(self, args); }, ms);
  }
  wrapped.cancel = function() { clearTimeout(timer); };
  return wrapped;
}

// Motif ARIA combobox d'un champ et de sa liste de suggestions. Les enfants porteurs de
// data-code sont les options, les autres (aide, compteur, message) sont de présentation.
export function comboAria(input, box) {
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', box.id);
  box.setAttribute('role', 'listbox');
  // Un appui sur la liste garde le focus au champ : sa perte fermerait la liste avant la fin d'un clic lent.
  box.addEventListener('mousedown', function(e) { e.preventDefault(); });
  return {
    opened: function() {
      Array.prototype.forEach.call(box.children, function(it, i) {
        if (!it.dataset.code) { it.setAttribute('role', 'presentation'); return; }
        it.setAttribute('role', 'option');
        it.setAttribute('aria-selected', 'false');
        it.id = box.id + '-opt' + i;
      });
      input.setAttribute('aria-expanded', 'true');
      input.removeAttribute('aria-activedescendant');
    },
    closed: function() {
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    },
    active: function(items, index) { comboActive(input, items, index); }
  };
}

function comboActive(input, items, index) {
  items.forEach(function(it, i) { it.setAttribute('aria-selected', i === index ? 'true' : 'false'); });
  if (items[index]) input.setAttribute('aria-activedescendant', items[index].id);
  else input.removeAttribute('aria-activedescendant');
}

// Clavier d'un champ de suggestions : flèches, Entrée, Échap. Ce qui change d'un champ à l'autre :
//   items()       les options courantes (tableau-like, déjà filtrées)
//   index() / setIndex(n)   où vit l'index actif
//   onEnter(items)   facultatif, appelé avant le clic par défaut, renvoie true s'il a tout traité
//   onEscape()    ce que fait Échap
// Entrée sans option active clique la première, et sans option ne fait rien.
export function comboKeys(input, opts) {
  input.addEventListener('keydown', function(e) {
    var items = Array.prototype.slice.call(opts.items());
    var idx;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      idx = e.key === 'ArrowDown' ? Math.min(opts.index() + 1, items.length - 1) : Math.max(opts.index() - 1, 0);
      opts.setIndex(idx);
      items.forEach(function(it, i) { it.classList.toggle('active', i === idx); });
      comboActive(input, items, idx);
      if (items[idx]) items[idx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (opts.onEnter && opts.onEnter(items)) return;
      if (items.length) items[opts.index() >= 0 ? opts.index() : 0].click();
    } else if (e.key === 'Escape') {
      opts.onEscape();
    }
  });
}

// Ferme la liste d'un champ à suggestions : classe, puis ARIA. Chaque appelant remet son propre index à -1.
export function closeCombo(box, aria) { box.classList.remove('open'); aria.closed(); }

// ── Liens sortants vers ayming.fr : la chaîne UTM est écrite ici, une seule fois ──
export var AYMING = 'https://www.ayming.fr/';
// opts surcharge source, medium et term (l'assistant : sinistralite-app, chatbot, le code NAF).
export function utmQuery(campaign, content, opts) {
  opts = opts || {};
  return '?utm_source=' + (opts.source || 'sinistralite') + '&utm_medium=' + (opts.medium || 'referral') +
    '&utm_campaign=' + campaign + '&utm_content=' + content +
    (opts.term != null ? '&utm_term=' + encodeURIComponent(opts.term) : '');
}
export function aymingUrl(path, campaign, content) {
  return AYMING + path + utmQuery(campaign, content || 'sidebar');
}

// Copie dans le presse-papiers. La promesse se résout si le texte est copié et se rejette sinon.
// L'API clipboard exige un contexte sécurisé et une permission (elle échoue en http:// et si
// l'utilisateur refuse), d'où le repli sur un textarea et execCommand.
export function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(function() { return copyViaTextarea(text); });
  }
  return copyViaTextarea(text);
}
function copyViaTextarea(text) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  var ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok ? Promise.resolve() : Promise.reject(new Error('copy'));
}

// ── Chargement à la demande ──

// Appelle fn une seule fois, quand el approche de l'écran (margin, 600px par défaut). Sans
// IntersectionObserver, ou sans élément, fn part tout de suite : mieux vaut charger que se taire.
export function whenVisible(el, fn, margin) {
  if (!el || typeof IntersectionObserver === 'undefined') { fn(); return; }
  var io = new IntersectionObserver(function(entries) {
    if (!entries.some(function(e) { return e.isIntersecting; })) return;
    io.disconnect();
    fn();
  }, { rootMargin: margin || '600px' });
  io.observe(el);
}

// Comme whenVisible, pour des sections de vue encore sans contenu : elles sont en display:none
// (et leur bande aussi, styles/base.css), donc invisibles à l'observateur. On observe la bande de
// la première section de la page, ou, si elle est cachée, la dernière bande visible avant elle :
// le chargement part un ou deux écrans avant que la section n'arrive.
export function whenBandNear(sections, fn, margin) {
  var first = null;
  sections.filter(Boolean).forEach(function(s) {
    if (!first || (first.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_PRECEDING)) first = s;
  });
  var band = first && first.closest('.band');
  var shown = function(b) { return b.classList.contains('band') && b.offsetParent !== null; };
  if (band && !shown(band)) {
    do { band = band.previousElementSibling; } while (band && !shown(band));
  }
  whenVisible(band, fn, margin);
}

// Ajoute une feuille de style une seule fois, par son adresse. La promesse se résout à la fin du
// chargement, réussi ou non : une page sans sa feuille reste utilisable.
var STYLES = {};
export function ensureStyle(href) {
  if (STYLES[href]) return STYLES[href];
  STYLES[href] = new Promise(function(resolve) {
    var existing = Array.prototype.filter.call(document.querySelectorAll('link[rel="stylesheet"]'), function(l) {
      return l.getAttribute('href') === href;
    })[0];
    if (existing) { resolve(); return; }
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = link.onerror = function() { resolve(); };
    document.head.appendChild(link);
  });
  return STYLES[href];
}

// Un libellé d'axe sur deux lignes au plus (Chart.js dessine un tableau ligne par ligne), « … » au-delà.
export function wrapLabel(label, max) {
  var words = String(label).split(' '), lines = [''];
  words.forEach(function(w) {
    var cur = lines[lines.length - 1];
    if (cur && (cur + ' ' + w).length > max) lines.push(w);
    else lines[lines.length - 1] = cur ? cur + ' ' + w : w;
  });
  if (lines.length <= 2) return lines;
  var rest = lines.slice(1).join(' ');
  return [lines[0], rest.length > max ? rest.slice(0, max - 1).trimEnd() + '…' : rest];
}
