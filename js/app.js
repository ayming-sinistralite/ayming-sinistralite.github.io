// ── App entry point ──

import { loadDataset, loadYearly, loadExtra, loadYearFile, loadedYearFile, getData, getStore, libelleOf } from './data.js?v=c5c175c';
import { nationalIndex, currentRoute, goTo, navigate, routePath, applyPageMeta, parseVs, writeVs, setLibelleLookup, initRouter, sectorFacts, verdict, showsVerdict, tradeName, SMALL_SAMPLE, VIEW_TITLES } from './route.js?v=c5c175c';
import { state, VIEW_CONFIG, VIEW_NOUN, DATA_YEAR, yearFor } from './state.js?v=c5c175c';
import { el, viewEl, splitCompareCodes, whenBandNear, trackEvent, isPlainClick, dataFailed, sendFailed } from './utils.js?v=c5c175c';
import { initNav, switchView, syncPageHeading, setHeaderYear } from './nav.js?v=c5c175c';
import { refreshSidebar } from './sidebar.js?v=c5c175c';
import { setupSearch, selectCode, setLevel, clearSelection } from './search.js?v=c5c175c';
import { renderKPIs, renderNationalState } from './kpi.js?v=c5c175c';
import { renderCausesChart, renderFunnelChart, renderPositionStrip, renderComparisonChart, setupCompToggle, renderDemographics, renderSizeChart, renderPanels, renderDiseaseTable, PANELS } from './charts.js?v=c5c175c';
import { renderHistory } from './history.js?v=c5c175c';
import { initAssistant, setAssistantContext, toggleAssistant, closeAssistant, isAssistantOpen } from './assistant.js?v=c5c175c';
import { computeDiagnostic, vs as benchState } from './compare.js?v=c5c175c';
import { initFlow, renderFlow, refreshFlow, prefillSector, prefillTest } from './flow.js?v=c5c175c';
import { initDiagnostic, renderDiagnostic, openReport, forgetSources } from './diagnostic.js?v=c5c175c';
import { listReports, restoreReport } from './reports.js?v=c5c175c';
import { initInlineCompare, renderInline, hideInlineBar, MAX_COMPARE } from './compare-inline.js?v=c5c175c';
import { SECTOR_COLORS } from './compare.js?v=c5c175c';
import { getProfile } from './profile.js?v=c5c175c';
import { initBadges, earn } from './badges.js?v=c5c175c';
import { initShare, openSectorShare } from './share.js?v=c5c175c';
import { initIdea } from './idea.js?v=c5c175c';
import { initConsult } from './consult.js?v=c5c175c';
import { renderTmsBody, renderSiegeBody } from './body.js?v=c5c175c';
import { nationalSum, resetFindings } from './findings.js?v=c5c175c';
import { renderYearFilter, loadYearView, readyYearView, yearEntry } from './year.js?v=c5c175c';
import { initTour } from './tour.js?v=c5c175c';
import { initHome, renderHome } from './home.js?v=c5c175c';
import { initChecklist, markStep } from './checklist.js?v=c5c175c';
import { renderAbsence, redrawAbsence } from './absence.js?v=c5c175c';

// Données "taille d'établissement" (AT uniquement, extrait des fiches PDF), à la demande : le graphique
// de taille d'une page AT et « Mon entreprise ». Passe par loadDataset pour que ce dernier la lise
// via getData('size'). Ne rejette pas : sans elle, le graphique et les tranches s'effacent.
function loadSize() {
  return loadDataset('size').catch(function() { return null; });
}

// Dimensions textuelles (siège des lésions, activité, modalité, maladies MP) par NAF5, à la demande
// (data.js, loadExtra). Ici seulement la référence nationale, calculée à leur arrivée.
var extraData = {};
var extraNational = null;
var extraIn = false;
function withExtra() {
  return loadExtra().then(function(json) {
    if (json && json !== extraData) {
      extraData = json;
      extraIn = true;
      // Le fichier couvre tous les NAF 5 sans case masquée : leur somme sert de référence nationale.
      extraNational = nationalSum(Object.keys(json).map(function(c) { return json[c]; }));
    }
    return json;
  });
}

// Les dimensions d'une autre année (extra-dimensions-<année>.json) : même forme, chargées au choix
// de l'année. La promesse ne rejette pas, un échec rend null et le choix suivant retente.
var extraYears = {};
function withExtraYear(year) {
  return loadYearFile('extra-dimensions', year).then(function(json) {
    extraYears[year] = { data: json, national: nationalSum(Object.keys(json).map(function(c) { return json[c]; })) };
    return extraYears[year];
  }).catch(function() { return null; });
}

// Les dimensions de l'année dessinée : { data, national }, null tant qu'elles ne sont pas arrivées.
function extraFor(year) {
  if (year !== DATA_YEAR) return extraYears[year] || null;
  return extraIn ? { data: extraData, national: extraNational } : null;
}

// Les dimensions d'un secteur, avec la référence nationale en dims.nat pour les graphiques.
function sectorDims(code, extra) {
  var d = extra && extra.data[code];
  return d ? Object.assign({ nat: extra.national }, d) : undefined;
}

// Event listeners for drawer buttons (all views)
function attachDrawerListeners() {
  // Les boutons « insights » (icône étincelles) ouvrent l'assistant Virginie.
  SECTOR_VIEWS.forEach(function(v) {
    var insights = viewEl(v, 'insightsBtn'), share = viewEl(v, 'shareBtn');
    if (insights) insights.addEventListener('click', toggleAssistant);
    if (share) share.addEventListener('click', function() { openSectorShare(v, (state.views[v] || {}).code); });
  });
  // Le badge « Une nouvelle amie », encore à gagner, ouvre Virginie (badges.js).
  window.addEventListener('openassistant', function() { if (!isAssistantOpen()) toggleAssistant(); });
}

// Le bloc que scripts/prerender.py écrit dans le HTML (titre, chiffres, voisins) sert aux visiteurs
// sans JavaScript et aux moteurs : le premier rendu de la vue le remplace, et le retirer deux fois ne coûte rien.
function removeStatic(viewId) {
  var block = el(viewId + '-static');
  if (block) block.remove();
}

// Le titre et le sous-titre d'un secteur NAF 5, repris des pages prérendues (même titre, même verdict que <title>).
function sectorHeading(viewId, code, entry, data, drawnYear) {
  var nb = '\u00a0';
  var title = tradeName(code, entry.libelle) + nb + ': ' + VIEW_TITLES[viewId];
  // Une autre année que la référence : le verdict du titre se calcule sur 2024, l'année dessinée le remplace.
  if (drawnYear !== DATA_YEAR) return { title: title, sub: 'Code NAF ' + code + ' · données de ' + drawnYear };
  var year = data.meta.years[data.meta.years.length - 1];
  var f = sectorFacts(data, viewId, code) || {};
  var sub = 'Code NAF ' + code;
  if ((f.events || 0) < SMALL_SAMPLE) sub += ' · moins de dix cas en ' + year;
  else if (showsVerdict(f)) sub += ' · ' + verdict(f.indice, f.national).replace(' %', nb + '%') + ' en ' + year;
  return { title: title, sub: sub };
}

// ── Render orchestration ──
// Le classement d'un niveau, trié une fois par (vue, niveau). Chaque vue charge son jeu une seule
// fois ; si le magasin change (autre objet), l'entrée est recalculée. Le résultat se lit sans le modifier.
var rankCache = {};
function rankedAtLevel(viewId, level, eventKey) {
  var store = getStore(viewId, level);
  var key = viewId + '|' + level;
  var hit = rankCache[key];
  if (hit && hit.store === store && hit.eventKey === eventKey) return hit.list;
  var list = Object.entries(store)
    .map(function(pair) { return { code: pair[0], count: pair[1].stats[eventKey] }; })
    .sort(function(a, b) { return b.count - a.count; });
  rankCache[key] = { store: store, eventKey: eventKey, list: list };
  return list;
}

// Le fil d'Ariane : Vue nationale, puis la division et le NAF 4 parents. Le NAF 4 n'a plus d'onglet : ce lien est
// sa seule entrée, et l'ouvrir gagne la carte secrète « Explorateur » (badges.js).
function renderBreadcrumb(viewId, code, level, data) {
  var bc = viewEl(viewId, 'breadcrumb');
  var crumbs = [];
  var naf2code = code.substring(0, 2);
  var naf4code = code.substring(0, 4);
  var naf2entry = data.by_naf2[naf2code];
  var naf4entry = data.by_naf4[naf4code];
  if (level === 'naf5') {
    if (naf2entry) crumbs.push({ code: naf2code, label: naf2code + ' ' + naf2entry.libelle, level: 'naf2' });
    if (naf4entry) crumbs.push({ code: naf4code, label: naf4code + ' ' + naf4entry.libelle, level: 'naf4' });
    crumbs.push({ label: code, current: true });
  } else if (level === 'naf4') {
    if (naf2entry) crumbs.push({ code: naf2code, label: naf2code + ' ' + naf2entry.libelle, level: 'naf2' });
    crumbs.push({ label: code, current: true });
  } else {
    crumbs.push({ label: code, current: true });
  }
  crumbs.unshift({ label: 'Vue nationale', root: true });
  bc.innerHTML = crumbs.map(function(c, i) {
    // Sur téléphone, le fil garde « Vue nationale » et les deux derniers niveaux : les parents plus
    // hauts (.crumb-far) restent dans le DOM, masqués à l'œil seulement (styles/search.css).
    var far = i >= 1 && i <= crumbs.length - 3 ? ' crumb-far' : '';
    var sep = i < crumbs.length - 1 ? '<span class="sep' + far + '" aria-hidden="true">&rsaquo;</span>' : '';
    // De vrais liens (clavier, nouvel onglet), que le clic simple garde dans la page.
    if (c.root) return '<a data-root="1" href="' + routePath(viewId) + '">' + c.label + '</a>' + sep;
    if (c.current) return '<span class="current">' + c.label + '</span>';
    return '<a' + (far ? ' class="crumb-far"' : '') + ' data-code="' + c.code + '" data-level="' + c.level + '" href="' + routePath(viewId, c.code, libelleOf(viewId, c.code)) + '">' + c.label + '</a>' + sep;
  }).join('');
  bc.querySelectorAll('a[data-code]').forEach(function(a) {
    a.addEventListener('click', function(e) {
      if (!isPlainClick(e)) return;
      e.preventDefault();
      setLevel(viewId, this.dataset.level);
      selectCode(viewId, this.dataset.code, this.dataset.level, render);
    });
  });
  var rootLink = bc.querySelector('a[data-root]');
  if (rootLink) rootLink.addEventListener('click', function(e) {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    goTo(viewId);
  });
}

// Une autre année que la référence attend ses fichiers (le jeu de l'année et les séries) puis
// redessine la vue ; sur un échec elle revient à l'année de référence et le filtre le dit.
function renderWhenYearReady(viewId, code, level, year) {
  var vs = state.views[viewId];
  var token = vs.yearToken = {};
  loadYearView(viewId, year).then(function() {
    if (vs.yearToken === token && vs.code === code && vs.level === level) render(viewId, code, level);
  }).catch(function() {
    if (vs.yearToken !== token || vs.code !== code || vs.level !== level) return;
    state.year = null;
    vs.yearFailed = year;
    render(viewId, code, level);
  });
}

function render(viewId, code, level) {
  clearDataAlert();
  var drawnYear = yearFor(viewId, level);
  var yv = drawnYear === DATA_YEAR ? null : readyYearView(viewId, drawnYear);
  if (drawnYear !== DATA_YEAR && !yv) { renderWhenYearReady(viewId, code, level, drawnYear); return; }
  state.views[viewId].yearView = yv;
  resetFindings(viewId);
  var data = getData(viewId);
  var cfg = VIEW_CONFIG[viewId];
  var store = getStore(viewId, level);
  var entry = store[code];
  if (!entry) return;

  removeStatic(viewId);
  syncPageHeading(true);
  setHeaderYear(drawnYear);
  viewEl(viewId, 'emptyState').style.display = 'none';
  // Un rendu annule toute sortie en cours, sinon .leaving masquerait ce rendu.
  viewEl(viewId, 'results').classList.remove('leaving');
  viewEl(viewId, 'results').classList.add('visible');
  var mapSec = viewEl(viewId, 'mapSection');
  // La carte des vues AT et Trajet suit le secteur (js/map.js), les autres la masquent.
  if (mapSec && !mapSec.hasAttribute('data-follows-sector')) mapSec.style.display = 'none';

  var s = entry.stats;
  // Même national que le titre : la somme des NAF 5 (route.js), pas la ligne méta.
  var natSum = nationalIndex(data, viewId);
  var nat = natSum == null ? data.meta.national : Object.assign({}, data.meta.national, { indice_frequence: natSum });

  var heading = level === 'naf5' ? sectorHeading(viewId, code, entry, data, drawnYear) : null;
  viewEl(viewId, 'selTitle').textContent = heading ? heading.title : code + ' // ' + entry.libelle;
  var levelLabel = level === 'naf5' ? 'Code NAF 5' : level === 'naf4' ? 'Code NAF 4' : level === 'naf2' ? 'Code NAF 2' : 'Section NAF';
  var subText = levelLabel;
  if (entry.codes_naf5) subText += ' // ' + entry.codes_naf5.length + ' codes NAF agrégés';
  if (entry.codes_naf2) subText += ' // ' + entry.codes_naf2.length + ' code' + (entry.codes_naf2.length > 1 ? 's' : '') + ' NAF 2';
  viewEl(viewId, 'selSub').textContent = heading ? heading.sub : subText;

  renderBreadcrumb(viewId, code, level, data);
  if (level === 'naf4') earn('explorateur');

  // Ranking by event count
  var allAtLevel = rankedAtLevel(viewId, level, cfg.eventKey);

  // Comparaison inline de secteurs : NAF5 uniquement. La liste est partagée par les trois
  // vues, donc on la lit sans la modifier : un secteur absent de cette vue reste comparé
  // dans les autres (Trajet couvre moins de secteurs que l'AT).
  var vstate = state.views[viewId];
  var compareCodes = [];
  if (level === 'naf5') {
    // Sélectionner un secteur qui était comparé le promeut secteur courant, il quitte
    // donc la liste des comparés, sinon le bouton d'ajout resterait bloqué à sa limite.
    state.compareCodes = state.compareCodes.filter(function(c) { return c !== code; });
    var split = splitCompareCodes(state.compareCodes, code, function(c) { return !!store[c]; });
    compareCodes = split.visible;
    renderInline(viewId, split.missing);
  } else {
    hideInlineBar(viewId);
  }
  // Trace de la comparaison effectivement dessinée, lue par loadFromRoute() pour savoir
  // si cette vue est à jour. La liste étant partagée, elle peut avoir changé pendant
  // qu'une autre vue était affichée.
  vstate.renderedCompare = state.compareCodes.join(',');
  // La comparaison suit dans l'adresse (?vs=), en replaceState : ni entrée d'historique ni routechange.
  writeVs(state.compareCodes);
  // Les fichiers du bas de page arrivent à la demande : une réponse tardive ne dessine que si ce
  // rendu est encore le dernier de la vue (autre secteur, autre comparaison, thème changé).
  var lazyToken = {};
  vstate.lazyToken = lazyToken;
  var current = function() { return vstate.lazyToken === lazyToken && state.activeView === viewId; };
  // Tant qu'un panneau du bas attend son fichier, ses bandes n'ont pas de hauteur et la carte
  // remonterait sous les yeux, donc se chargerait aussitôt : une réserve de place la tient à
  // distance et disparaît quand le dernier fichier est arrivé (pas de classe CSS pour cela, style en ligne).
  var space = lazySpace(viewId);
  space.style.display = 'none';
  var waiting = 0;
  var lazy = {
    hold: function() { waiting++; space.style.display = ''; },
    release: function() { if (current() && --waiting <= 0) space.style.display = 'none'; }
  };

  // Secteurs à afficher côte à côte (courant + comparés) dans toutes les cartes.
  // Le courant porte la couleur accent ; les comparés reprennent la palette des chips.
  var cmpSet = [code].concat(compareCodes);
  var colorOf = function(i) { return i === 0 ? 'var(--accent)' : SECTOR_COLORS[(i - 1) % SECTOR_COLORS.length]; };
  var store5 = getStore(viewId, 'naf5');
  // L'entrée d'un secteur pour l'année dessinée : celle de 2024, ou ses valeurs remplacées par celles de l'année.
  var entryOf = function(c) {
    var e = store[c] || store5[c];
    return yv && e ? yearEntry(viewId, e, c, yv) : e;
  };
  var sectorOf = function(c, i) { return { code: c, color: colorOf(i), entry: entryOf(c) }; };
  var sectors = cmpSet.map(sectorOf);

  var drawYear = function(ys, ynat, yrank, ycmp) { renderKPIs(viewId, ys, ynat, cfg, yrank, code, compareCodes, ycmp); };
  // Les graphiques que l'année change (positionnement et comparaison de l'indice de fréquence),
  // dessinés par le filtre d'année : yif décrit l'année choisie, null l'année de référence.
  var drawYearCharts = function(yif) {
    vstate.chartYear = yif ? yif.year : null;
    renderPositionStrip(viewId, code, level, yif ? yif.ifOf(code) : s.indice_frequence, render, compareCodes, yif);
    renderComparisonChart(viewId, code, level, render, compareCodes, yif);
  };
  var drawKPIs = function() {
    renderKPIs(viewId, s, nat, cfg, allAtLevel, code, compareCodes);
    renderYearFilter(viewId, cfg, level, code, compareCodes, drawYear, function() { render(viewId, code, level); }, drawYearCharts);
  };
  drawKPIs();
  // L'historique par année (data.js) ne sert qu'à Virginie : elle le demande à l'ouverture de son
  // panneau (loadTrend) et reçoit sa tendance à l'arrivée du fichier.
  var drawAssistant = function(loadTrend) { setAssistantContext(viewId, s, nat, entry.risk_causes || {}, cfg, entry.yearly, loadTrend); };
  drawAssistant(entry.yearly ? null : function() {
    return loadYearly(viewId).then(function() {
      if (entry.yearly && current()) drawAssistant(null);
    });
  });
  if (cfg.causesTitle) {
    renderCausesChart(viewId, sectors);
  }
  renderFunnelChart(viewId, sectors, cfg);

  renderDemographics(viewId, sectors);
  var sizeFor = function() { return yv ? loadedYearFile('size-data', drawnYear) : getData('size'); };
  var drawSize = function() {
    var sizeData = sizeFor() || {};
    renderSizeChart(viewId, cmpSet.map(function(c, i) {
      var sd = sizeData[c];
      var e = entryOf(c);
      return { code: c, color: colorOf(i), entry: e, bands: sd && sd.bands, sectorIF: e ? e.stats.indice_frequence || 0 : 0 };
    }));
  };
  // Les tranches de taille ne partent que lorsque leur section approche (AT seul en porte une).
  var sizeSection = viewEl(viewId, 'sizeSection');
  if (sizeFor() || !sizeSection) drawSize();
  else {
    // Une autre année ne laisse pas à l'écran les tranches de la précédente le temps du chargement.
    if (yv) sizeSection.style.display = 'none';
    lazy.hold();
    whenBandNear([sizeSection], function() {
      (yv ? loadYearFile('size-data', drawnYear).catch(function() { return null; }) : loadSize()).then(function(json) {
        if (!json && current()) dataFailed();
        if (current()) drawSize();
        lazy.release();
      });
    });
  }
  // La silhouette d'abord : elle décide si la rangée « nature » a une ou deux colonnes, et
  // un graphique Chart.js dessiné avant ce choix garde sa largeur provisoire et déborde.
  // Les dimensions (extra-dimensions.json) ne partent qu'à l'approche de leurs sections : la vue
  // garde de quoi les dessiner à leur arrivée, et un nouveau rendu les redessine sur-le-champ.
  vstate.drawDims = function() {
    renderSiegeBody(viewId, cmpSet.map(function(c, i) {
      return { code: c, color: colorOf(i), entry: entryOf(c), dims: sectorDims(c, extraFor(drawnYear)) };
    }), cfg.siegeKey, cfg.sinistreLabel);
    renderPanels(viewId, cfg.panels, cmpSet.map(function(c, i) {
      return { code: c, color: colorOf(i), entry: entryOf(c), dims: sectorDims(c, extraFor(drawnYear)) };
    }));
    var extra = extraFor(drawnYear);
    renderDiseaseTable(viewId, extra && extra.data[code]);
  };
  if (extraFor(drawnYear)) vstate.drawDims();
  else {
    var dimSections = ['siegeSection', 'diseaseSection'].concat((cfg.panels || []).map(function(id) { return PANELS[id].section; }));
    // Une autre année ne laisse pas à l'écran les dimensions de la précédente le temps du chargement.
    if (yv) dimSections.forEach(function(id) { var sec = viewEl(viewId, id); if (sec) sec.style.display = 'none'; });
    lazy.hold();
    whenBandNear(dimSections.map(function(id) { return viewEl(viewId, id); }), function() {
      (yv ? withExtraYear(drawnYear) : withExtra()).then(function(json) {
        if (!json && current()) dataFailed();
        if (current()) vstate.drawDims();
        lazy.release();
      });
    });
  }
  // Seul le volet MP porte une section silhouette, les autres vues sortent aussitôt. L'année des
  // TMS est celle de l'API Ameli : la référence la porte dans la méta du jeu, une autre année est la sienne.
  renderTmsBody(viewId, sectors, yv && data.meta.api_ameli ? Object.assign({}, data.meta, { api_ameli: { annee: drawnYear } }) : data.meta);
  // Séries sur dix ans, circonstances et structure : fichiers chargés à la demande (history.js).
  renderHistory(viewId, sectors, lazy);
  // Le bloc d'absence lit les trois jeux : il attend les deux autres et se redessine à leur arrivée.
  renderAbsence(viewId, level, code, yv && drawnYear);
  refreshSidebar();
}

// ── Chargement progressif des jeux de données ──
// La page s'affiche dès que le jeu de la vue d'entrée est lu, les deux autres arrivent
// à la demande (ensureDataset). Une vue sectorielle lit son propre jeu, « Mon entreprise » et le diagnostic
// partent de l'AT et ne lisent MP et Trajet que lorsque l'entreprise les renseigne.
var SECTOR_VIEWS = ['at', 'mp', 'trajet'];
var mpSettled = false;    // le jeu MP est arrivé ou a échoué, le diagnostic ne l'attend plus
var lastSectorShown = null;   // le secteur de la dernière vue sectorielle, que Mon entreprise reprend
var profileSectorUsed = false;   // le secteur de l'accueil a ouvert une vue sectorielle, une fois par page
var datasetReady = {};   // type -> promesse résolue quand la vue sectorielle est montée

function datasetFor(viewId) {
  return SECTOR_VIEWS.indexOf(viewId) >= 0 ? viewId : 'at';
}

// MP et Trajet ne se chargent qu'à la demande : leur onglet, Mon entreprise et le diagnostic, ou
// la lecture d'une vue sectorielle qui descend vers le bloc d'absence, seul à lire les trois jeux.
// Un échec ne reste pas en cache. La vue qui a besoin du jeu affiche l'erreur (showLoadError), les
// autres disent qu'une partie des chiffres manque.
function ensureDataset(viewId) {
  if (!datasetReady[viewId]) {
    datasetReady[viewId] = loadDataset(viewId).then(function() {
      mountSectorView(viewId);
      redrawAbsence();
      refreshSidebar();
      // Les chiffres MP des questions de « Mon entreprise » apparaissent avec leur jeu.
      refreshFlow();
    });
    datasetReady[viewId].catch(function() {
      delete datasetReady[viewId];
      if (datasetFor(currentRoute().view) !== viewId) dataFailed();
    });
  }
  return datasetReady[viewId];
}

// Le bloc d'absence est loin sous la ligne de flottaison : un écran de lecture suffit à charger
// les deux autres jeux avant qu'il n'arrive à l'écran.
function loadOthersOnScroll() {
  function onScroll() {
    if (window.scrollY < window.innerHeight * 0.8 || SECTOR_VIEWS.indexOf(state.activeView) < 0) return;
    window.removeEventListener('scroll', onScroll);
    SECTOR_VIEWS.forEach(ensureDataset);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
}

// Ce que « Mon entreprise » et le rapport lisent en plus des trois jeux : les dimensions (siège des
// lésions du rapport) et les tranches de taille. Lancées à l'entrée dans l'un des deux écrans, sans
// retenir « Mon entreprise » (la saisie dure plus longtemps que le chargement), mais le rapport les
// attend. Une arrivée tardive redessine l'écran ouvert. La promesse ne rejette pas.
var benchPromise = null;
var benchSettled = false;
function benchData() {
  if (!benchPromise) {
    benchPromise = Promise.all([withExtra(), loadSize()]).then(function(r) {
      benchSettled = true;
      if (!r[0] || !r[1]) { benchPromise = null; dataFailed(); }
      if (state.activeView === 'compare') refreshFlow();
      else if (state.activeView === 'diagnostic') renderDiagnostic();
    });
  }
  return benchPromise;
}

// La réserve de place sous la vue, créée au premier besoin.
function lazySpace(viewId) {
  var id = viewId + '-lazySpace';
  var space = el(id);
  if (!space) {
    space = document.createElement('div');
    space.id = id;
    space.className = 'lazy-space';
    space.setAttribute('aria-hidden', 'true');
    space.style.minHeight = Math.round(Math.min(Math.max(window.innerHeight * 2, 1400), 2600)) + 'px';
    el('view-' + viewId).appendChild(space);
  }
  return space;
}

function mountSectorView(viewId) {
  setupSearch(viewId, render);
  setupCompToggle(viewId);
  renderNationalState(viewId, getData, getStore, VIEW_CONFIG[viewId], setLevel, selectCode, render);
}

// Squelette de chargement, le temps qu'une vue ouverte trop tôt reçoive son jeu.
function setPending(on) {
  document.body.classList.toggle('data-pending', on);
  var skeleton = document.getElementById('loadingSkeleton');
  if (skeleton) skeleton.style.display = on ? '' : 'none';
  // Quitter une vue en échec pour une vue chargée efface son message d'erreur.
  var errorState = document.getElementById('errorState');
  if (errorState) errorState.style.display = 'none';
}

function showLoadError(err) {
  setPending(false);
  clearDataAlert();   // l'erreur de page entière la remplace
  var errorState = document.getElementById('errorState');
  var errorMsg = document.getElementById('errorMessage');
  if (errorState) errorState.style.display = 'flex';
  trackEvent('error_atmp', { step: 'data_load', view: currentRoute().view });
  // Message fixe : err.message est en anglais pour un échec réseau (« Failed to fetch »).
  console.warn(err);
  if (errorMsg) errorMsg.textContent = 'Vérifiez votre connexion puis réessayez.';
  var errorTitle = errorState && errorState.querySelector('h2');
  if (errorTitle) errorTitle.textContent = 'Les statistiques n\'ont pas pu se charger';
  var retryBtn = document.getElementById('retryBtn');
  if (retryBtn) retryBtn.addEventListener('click', function() {
    window.location.reload();
  });
}

// Une partie des chiffres de la page n'est pas arrivée (dataFailed, utils.js) : une seule alerte, quel
// que soit le nombre de blocs. « Réessayer » redessine la page, et l'alerte revient si l'échec dure.
var dataAlert = null;
function clearDataAlert() {
  if (dataAlert) dataAlert.remove();
  dataAlert = null;
}
function onDataFailed() {
  var view = currentRoute().view;
  if (el('sendAlert') || (SECTOR_VIEWS.indexOf(view) < 0 && view !== 'diagnostic')) return;
  trackEvent('error_atmp', { step: 'data_block', view: view });
  dataAlert = sendFailed('Une partie des chiffres n\'a pas pu se charger. Vérifiez votre connexion, puis réessayez.', function() {
    clearDataAlert();
    var sets = Promise.all(SECTOR_VIEWS.map(function(t) { return ensureDataset(t).catch(function() {}); }));
    if (view === 'diagnostic') {
      forgetSources();
      benchSettled = !!benchPromise;   // relus seulement s'ils ont manqué
      sets.then(loadFromRoute);
    } else {
      var vs = state.views[view];
      if (vs.code) render(view, vs.code, vs.level);
      window.dispatchEvent(new Event('dataretry'));   // la carte (js/map.js)
    }
    return sets.then(function() { return false; });   // l'alerte est déjà retirée, rien à remercier
  });
}
window.addEventListener('datafailed', onDataFailed);
window.addEventListener('routechange', clearDataAlert);

// ── Routage par adresse (js/route.js) ──

// Une adresse inconnue ouvre l'accueil avec un avis fermable ; l'adresse demandée entre par textContent.
function removeUnknownNotice() {
  var old = document.getElementById('unknownNotice');
  if (old && old.parentNode) old.parentNode.removeChild(old);
}
function showUnknownNotice(requested) {
  removeUnknownNotice();
  var host = document.getElementById('view-home');
  if (!host) return;
  var box = document.createElement('div');
  box.id = 'unknownNotice';
  box.className = 'unknown-notice';
  box.setAttribute('role', 'status');
  var text = document.createElement('p');
  text.textContent = 'Cette adresse n\'existe pas. Voici l\'accueil\u00a0: cherchez votre secteur ou lancez l\'autodiagnostic.';
  var path = document.createElement('code');
  path.textContent = requested || '';
  var body = document.createElement('div');
  body.appendChild(text);
  body.appendChild(path);
  var close = document.createElement('button');
  close.type = 'button';
  close.className = 'unknown-notice-close';
  close.setAttribute('aria-label', 'Fermer');
  close.textContent = '\u00d7';
  close.addEventListener('click', removeUnknownNotice);
  box.appendChild(body);
  box.appendChild(close);
  host.insertBefore(box, host.firstChild);
}
// Mon entreprise et le diagnostic personnalisé, les deux vues qui n'ont pas de secteur dans l'adresse.
function showCompanyView(route) {
  // Le diagnostic personnalisé se calcule depuis les saisies de « Mon entreprise ». Rechargé, il
  // rouvre le dernier rapport gardé sur l'appareil (reports.js), celui que l'écran montrait. Sans
  // rapport gardé (lien partagé, autre appareil, démonstration), il renvoie vers le calcul.
  if (route.view === 'diagnostic' && !computeDiagnostic(benchState())) {
    var last = listReports()[0];
    if (last) restoreReport(last.id);
  }
  var target = route.view === 'diagnostic' && !computeDiagnostic(benchState()) ? 'compare' : route.view;
  // Le secteur que l'utilisateur regardait, que Mon entreprise reprend quand rien n'y est encore saisi.
  var carried = target === 'compare' && !benchState().sector ? lastSectorShown || getProfile().sector || null : null;
  // Adresse canonique sans entrée d'historique : ancienne ancre, ?q= déjà lu, adresse inconnue.
  navigate(routePath(target), { replace: true });
  switchView(target, true);
  if (target === 'diagnostic') { renderDiagnostic(); return; }
  // Arrivée depuis la landing avec la saisie de secteur du hero (?q=<saisie>).
  if (route.query || carried) prefillSector(route.query || carried);
  else renderFlow();
  // ?test saute au rapport une seule fois : « Modifier mes réponses » doit pouvoir revenir aux questions.
  if (prefillTest()) openReport();
}

var vsRestored = false;
var lastViewTracked = null;   // la dernière vue sectorielle comptée dans GA4 (sector_view_atmp)
function loadFromRoute() {
  var route = currentRoute();

  // Jeu pas encore arrivé : on attend, puis on relit l'adresse, qui a pu changer entre-temps.
  var needed = datasetFor(route.view);
  // Mon entreprise et le diagnostic lisent MP et Trajet dès qu'on les renseigne, le rapport aussi.
  if (route.view === 'compare' || route.view === 'diagnostic') { SECTOR_VIEWS.forEach(ensureDataset); benchData(); }
  if (!getData(needed)) {
    setPending(true);
    ensureDataset(needed).then(loadFromRoute, showLoadError);
    return;
  }
  // Le diagnostic chiffre les MP déclarées : il attend leur jeu, ou son échec, que l'estimation signale.
  if (route.view === 'diagnostic' && !getData('mp') && datasetReady.mp && !mpSettled) {
    setPending(true);
    datasetReady.mp.catch(function() {}).then(function() { mpSettled = true; loadFromRoute(); });
    return;
  }
  // Le rapport lit le siège des lésions et les tranches de taille : le diagnostic attend leurs fichiers.
  if (route.view === 'diagnostic' && !benchSettled) {
    setPending(true);
    benchData().then(loadFromRoute);
    return;
  }
  setPending(false);
  applyPageMeta(route);

  if (route.view !== 'home') removeUnknownNotice();
  if (route.view === 'home') {
    navigate(routePath('home'), { replace: true });
    switchView('home', true);
    renderHome();
    if (route.unknown) showUnknownNotice(route.requested);
    return;
  }

  if (route.view === 'compare' || route.view === 'diagnostic') {
    showCompanyView(route);
    return;
  }

  var viewId = route.view;
  var code = route.code;
  lastSectorShown = code || null;
  setRouteNote(viewId, '');
  if (code) markStep('sector');
  // La première vue sectorielle ouverte sans secteur s'ouvre sur celui de l'accueil (profile.js).
  // Ensuite, une vue nue reste la vue nationale : vider la recherche y ramène.
  if (!code && !profileSectorUsed) {
    profileSectorUsed = true;
    var mine = getProfile().sector;
    if (mine && (getData(viewId).by_naf5 || {})[mine]) { goTo(viewId, mine); return; }
  }
  if (code) profileSectorUsed = true;
  // Une fois par vue et secteur affichés : selectCode() réécrit l'adresse et nous ramène ici.
  var viewKey = viewId + '|' + (code || 'national');
  if (viewKey !== lastViewTracked) {
    lastViewTracked = viewKey;
    trackEvent('sector_view_atmp', { view: viewId, sector: code || 'national' });
  }
  if (!code) {
    // Une vue sans secteur demande la vue nationale.
    var prevVs = state.views[state.activeView];
    if (prevVs) prevVs.code = null;
    navigate(routePath(viewId), { replace: true });
    if (viewId !== state.activeView) switchView(viewId, true);
    removeStatic(viewId);
    clearSelection(viewId);
    syncPageHeading(false);
    return;
  }

  // selectCode() écrit l'adresse, qui émet routechange et nous ramène ici.
  // Si la vue et le code demandés sont déjà affichés, le rendu a déjà eu lieu.
  // Évalué avant switchView(), qui aligne state.activeView sur viewId.
  // La comparaison compte dans « déjà affiché » : elle est partagée par les trois vues,
  // donc elle a pu changer pendant qu'une autre vue était à l'écran, et cette vue-ci
  // montrerait encore son rendu d'avant.
  // Une adresse ouverte avec ?vs= restaure la comparaison, une fois, à la première vue sectorielle.
  // Les codes que aucun jeu ne publie sont écartés ici ; le plafond et le secteur courant dans parseVs.
  if (!vsRestored) {
    // Un secteur comparé peut n'exister que dans une autre vue : les trois jeux sont lus avant de trier.
    if (parseVs(window.location.search, code, MAX_COMPARE).length && !SECTOR_VIEWS.every(function(t) { return getData(t); })) {
      setPending(true);
      Promise.all(SECTOR_VIEWS.map(ensureDataset)).then(loadFromRoute, showLoadError);
      return;
    }
    vsRestored = true;
    state.compareCodes = parseVs(window.location.search, code, MAX_COMPARE).filter(function(c) {
      return SECTOR_VIEWS.some(function(t) { var d = getData(t); return !!(d && d.by_naf5 && d.by_naf5[c]); });
    });
  }

  var vs = state.views[viewId];
  var alreadyShown = viewId === state.activeView && vs.code === code &&
    vs.renderedCompare === state.compareCodes.join(',');

  if (viewId !== state.activeView) switchView(viewId, true);

  // Déjà affiché : seule l'adresse peut encore porter un ancien libellé.
  if (alreadyShown) { goTo(viewId, code); return; }

  var data = getData(viewId);
  var levels = ['naf5', 'naf4', 'naf2', 'naf1'];
  for (var i = 0; i < levels.length; i++) {
    if ((data['by_' + levels[i]] || {})[code]) {
      setLevel(viewId, levels[i]);
      selectCode(viewId, code, levels[i], render);
      return;
    }
  }
  // Un code que cette vue ne publie pas (un secteur absent de Trajet, un code inconnu) : la vue
  // nationale, avec une ligne qui le dit plutôt qu'un retour muet.
  vs.code = null;
  navigate(routePath(viewId), { replace: true });
  // replace n'émet pas « routechange » (un rendu de plus) : la carte (js/map.js) suit cet événement-ci.
  window.dispatchEvent(new Event('routereplace'));
  removeStatic(viewId);
  clearSelection(viewId);
  syncPageHeading(false);
  setAssistantContext(viewId);   // Virginie quitte le secteur d'avant et repasse en accueil
  // Le libellé peut venir d'un autre jeu, encore en route sur une arrivée directe : on les attend.
  Promise.all(SECTOR_VIEWS.map(function(t) {
    return ensureDataset(t).then(function() { return true; }, function() { return false; });
  })).then(function(loaded) {
    var now = currentRoute();
    if (now.view !== viewId || now.code) return;   // la personne est déjà ailleurs
    var lib = libelleOf(viewId, code);
    setRouteNote(viewId, lib
      ? 'Le secteur ' + code + ' (' + lib + ') n\'a pas de données pour ' + VIEW_NOUN[viewId] + '. Voici la vue nationale.'
      : loaded.indexOf(false) >= 0
      ? 'Le code « ' + code + ' » n\'a pas de données pour ' + VIEW_NOUN[viewId] + '. Voici la vue nationale.'
      : 'Aucun secteur ne porte le code « ' + code + ' ». Voici la vue nationale, cherchez votre secteur ci-dessus.');
  });
}


// La ligne posée au-dessus de la vue nationale quand l'adresse demandait un secteur absent.
// Le code vient de l'adresse : posé par textContent, jamais en HTML.
function setRouteNote(viewId, text) {
  var id = viewId + '-routeNote';
  var note = el(id);
  if (!text) { if (note) note.remove(); return; }
  if (!note) {
    var anchor = viewEl(viewId, 'emptyState');
    if (!anchor) return;
    note = document.createElement('p');
    note.id = id;
    note.className = 'route-note';
    note.setAttribute('role', 'status');
    anchor.parentNode.insertBefore(note, anchor);
  }
  note.textContent = text;
}

// ── Init ──
setLibelleLookup(libelleOf);
document.addEventListener('DOMContentLoaded', async function() {
  // Sous <base href>, « #main-content » mènerait à la racine du site : le lien d'évitement
  // déplace donc le focus lui-même.
  var skip = document.querySelector('.skip-link');
  if (skip) skip.addEventListener('click', function(e) {
    e.preventDefault();
    var main = el('main-content');
    if (main) main.focus();
  });
  // Les icônes du squelette et du menu se dessinent sans attendre les données (l'état d'erreur en a besoin).
  lucide.createIcons();
  try {
    // Seul le jeu de la vue d'entrée retient l'affichage, le petit fichier des noms courts part
    // avec lui. Dimensions, tailles, historiques et cartes se chargent à l'approche de leurs
    // sections (render, map.js), jamais avec la page.
    var first = datasetFor(currentRoute().view);
    await loadDataset(first);
    // Le jeu d'entrée est là : ensureDataset ne doit ni le recharger ni remonter sa vue.
    datasetReady[first] = Promise.resolve();

    // Hide skeleton, reveal content
    var skeleton = document.getElementById('loadingSkeleton');
    if (skeleton) skeleton.style.display = 'none';

    // Init nav (pass render for theme toggle re-render)
    initNav(render);

    // Attach drawer button listeners
    attachDrawerListeners();

    // Setup the "Comparer" view
    initFlow();
    initDiagnostic();
    initHome();
    initChecklist();

    // Setup the Virginie assistant (floating launcher + conversation panel)
    initAssistant();

    // Setup inline sector comparison (NAF5) for each detail view
    initInlineCompare(render);

    // Monte la vue d'entrée. Les deux autres jeux attendent qu'on en ait besoin (ensureDataset).
    mountSectorView(first);
    loadOthersOnScroll();

    // Keyboard shortcuts
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        if (isAssistantOpen()) { closeAssistant(); return; }
      }
      // « / » n'est un raccourci que hors d'un champ de saisie.
      var t = e.target;
      var typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !typing) {
        var searchInput = viewEl(state.activeView, 'searchInput');
        if (!searchInput) return;   // « Mon entreprise » n'a pas de recherche de secteur principale
        if (document.activeElement !== searchInput) {
          e.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      }
    });

    // Routage par adresse : retour et avance du navigateur, liens internes, puis l'adresse d'entrée.
    initRouter();
    window.addEventListener('routechange', loadFromRoute);
    loadFromRoute();
    // La page est posée : js/map.js attendait ce signal pour mesurer sa distance à l'écran, car
    // avant, la page est courte et la carte paraît toute proche.
    document.documentElement.setAttribute('data-app-ready', '');
    window.dispatchEvent(new Event('appready'));

    // Init Lucide icons
    lucide.createIcons();

    // Visite guidée : départ automatique à la première visite, bouton « ? » sinon
    initTour();
    initBadges();
    initShare();
    initIdea();
    initConsult();
    // Un secteur choisi à l'accueil remplit le calcul s'il est à l'écran et encore vide.
    window.addEventListener('profilechange', function() {
      var mine = getProfile().sector;
      if (mine && state.activeView === 'compare' && !benchState().sector) prefillSector(mine);
    });

  } catch (err) {
    showLoadError(err);
  }
});
