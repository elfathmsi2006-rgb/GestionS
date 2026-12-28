/* Suite multi-applications : une base commune (stockOuate1), catalogue d'articles commun,
   une application filtrée par atelier/magasin, et une consolidation automatique. */
const BASE_SCREENS = ['Stock', 'Inventaire', 'Transfert', 'Réception transfert interne',
  'Journal', 'Historique', 'À vérifier', 'Articles', 'Apparence'];

const UNITS = [
  { key: 'ouate', title: 'Atelier ouate', unit: 'Atelier ouate', sec: 'o', home: 'Production ouate', prod: true },
  { key: 'ouatinage', title: 'Atelier ouatinage', unit: 'Atelier ouatinage', sec: 'w', home: 'Production ouatinage', prod: true },
  { key: 'fibre', title: 'Atelier fibre cardée', unit: 'Atelier fibre cardée', sec: 'f', home: 'Fibre cardée', prod: true },
  { key: 'blocs', title: 'Atelier blocs mousse', unit: 'Atelier blocs mousse', sec: 'b', home: 'Production mousse atelier blocs', prod: true },
  { key: 'decoupe_roule', title: 'Atelier découpe roulé', unit: 'Atelier découpe roulé', sec: 'd1', home: 'Production mousse découpe roulé', prod: true },
  { key: 'decoupe_clients', title: 'Atelier découpe clients', unit: 'Atelier découpe clients', sec: 'd2', home: 'Production mousse découpe clients', prod: true },
  { key: 'roule', title: 'Atelier roulé', unit: 'Atelier roulé', sec: 'r', home: 'Production atelier roulé', screen: 'Production matelas roulé', prod: true },
  { key: 'bande', title: 'Atelier découpe bande', unit: 'Atelier découpe bande', sec: 'r', home: 'Production atelier roulé', screen: 'Production découpe bande', prod: true },
  { key: 'couture', title: 'Atelier couture', unit: 'Atelier couture', sec: 'r', home: 'Production atelier roulé', screen: 'Production couture', prod: true },
  { key: 'mag_central', title: 'Magasin central', unit: 'Magasin central', home: 'Stock', prod: false },
  { key: 'mag_accessoires', title: 'Magasin accessoires', unit: 'Magasin accessoires', home: 'Stock', prod: false },
  { key: 'mag_fibre', title: 'Magasin fibre', unit: 'Magasin fibre', home: 'Stock', prod: false },
  { key: 'mag_pf', title: 'Magasin produit fini', unit: 'Magasin produit fini', home: 'Stock', prod: false },
  { key: 'mag_pf_roule', title: 'Magasin produit fini roulé', unit: 'Magasin produit fini roulé', home: 'Stock', prod: false }
];

const UKEY = new URLSearchParams(location.search).get('u') || '';
let UNIT_CFG = UNITS.find(x => x.key === UKEY) || null;
let IS_CONSO = UKEY === 'consolidation';
const ATF_KEYS = ['bande', 'couture', 'roule'];

const SUITE = [
  ['index.html', 'Accueil'],
  ['app.html?u=consolidation', 'Consolidation'],
  ...UNITS.map(u => ['app.html?u=' + u.key, u.title]),
  ['app.html', 'Version complète']
];

const unitConfig = u => ({ localOnly: true, title: u.title, unit: u.unit, home: u.home,
  modules: [u.home, ...BASE_SCREENS] });
const CONSO_CONFIG = { localOnly: true, title: 'Consolidation', home: 'Tableau de bord',
  modules: ['Tableau de bord', 'Fournisseurs', 'Achats', 'Réception achats',
    'Production ouate', 'Production ouatinage', 'Fibre cardée', 'Production mousse atelier blocs',
    'Production mousse découpe roulé', 'Production mousse découpe clients', 'Production atelier roulé',
    'Transfert', 'Réception transfert interne', 'Clients', 'Commandes', 'Sortie', 'Factures',
    ...BASE_SCREENS, 'Contrôle', 'Rapport mensuel', 'États', 'Formules', 'Fichiers'] };

window.APP_CONFIG = UNIT_CFG ? unitConfig(UNIT_CFG) : IS_CONSO ? CONSO_CONFIG : { localOnly: true };

if (window.APP_CONFIG.title) document.title = window.APP_CONFIG.title + ' — Stock et production';
const HERE = 'app.html' + (UKEY ? '?u=' + UKEY : '');
document.getElementById('suite').innerHTML = SUITE
  .map(([href, label]) => '<a href="' + href + '"' + (href === HERE ? ' class="on"' : '') + '>' + label + '</a>')
  .join('');

/* Masque les boutons d'ateliers voisins injectés après le rendu par l'extension couture/bande/roulé. */
const filtrerAtf = () => {
  const key = UNIT_CFG && ATF_KEYS.includes(UNIT_CFG.key) ? UNIT_CFG.key : null;
  document.querySelectorAll('#nav button[id^="atf_"]')
    .forEach(b => { b.hidden = key ? b.id !== 'atf_' + key : false; });
  if (typeof SEC === 'undefined') return;
  const base = [...document.querySelectorAll('#nav button')].find(b => b.getAttribute('onclick') === `go('${SEC.r}')`);
  if (base) base.hidden = !!key;
};
new MutationObserver(filtrerAtf).observe(document.getElementById('nav'), { childList: true, subtree: true });
filtrerAtf();

/* Applique le périmètre de l'unité via le mécanisme de droits existant (mesL/aMoi/autorise). */
window.APP_INIT = function () {
  const nom = UNIT_CFG ? UNIT_CFG.unit : null;
  if (!nom) {
    if (!IS_CONSO) return;
    const manquants = [...new Set([...EMPL, ...MAGS, ...UNITS.map(u => u.unit)])]
      .filter(n => n !== 'Magasin central' && !lieux().some(l => cle(l.nom) === cle(n)));
    if (manquants.length) {
      db.at = db.at || [];
      manquants.forEach(n => db.at.push({ id: db.n++, nom: n }));
      save();
    }
    return;
  }
  if (nom !== 'Magasin central' && !lieux().some(l => cle(l.nom) === cle(nom))) {
    db.at = db.at || [];
    db.at.push({ id: db.n++, nom: nom });
    save();
  }
  const loc = lieux().find(l => cle(l.nom) === cle(nom));
  const id = loc ? loc.id : 0;
  const user = '@unite_' + UNIT_CFG.key;
  db.acc = db.acc || {};
  db.acc[cle(user)] = { l: [id], e: window.APP_CONFIG.modules };
  moi = { nom: user, admin: false };
  if (UNIT_CFG.sec) sec = UNIT_CFG.sec;
  if (ATF_KEYS.includes(UNIT_CFG.key)) atf = UNIT_CFG.key;
};

/* Consolidation automatique : synthèse temps réel de toutes les unités sur le tableau de bord. */
window.APP_AFTER_RENDER = function () {
  if (UNIT_CFG && ATF_KEYS.includes(UNIT_CFG.key) && tab === 'Production') {
    mmVue(UNIT_CFG.key);
  }
  if (!IS_CONSO || tab !== 'Tableau de bord') return;
  const mois = auj().slice(0, 7);
  const rows = UNITS.map(u => {
    const loc = lieux().find(l => cle(l.nom) === cle(u.unit));
    const lid = loc ? loc.id : (u.unit === 'Magasin central' ? 0 : null);
    if (lid === null) return null;
    let val = 0;
    db.art.forEach(a => {
      const q = stock(a.id, lid)[{ r: 0, k: 1, m: 2 }[un(a)]];
      val += q * cu(a.id);
    });
    let prod = 0, nBons = 0;
    db.doc.forEach(d => {
      if (d.date && d.date.startsWith(mois) && d.l.some(x => +x.l === lid)) {
        nBons++;
        if (d.type === 'Production') prod += d.l.filter(x => x.s > 0).reduce((s, x) => s + (x.v || 0), 0);
      }
    });
    const att = db.doc.filter(d => enAttente(d) && d.att && +d.att.to === lid).length;
    return '<tr><td>' + esc(u.title) + '</td><td>' + da(val) + '</td><td>' + da(prod) +
      '</td><td>' + nBons + '</td><td>' + att + '</td><td><a href="app.html?u=' + u.key + '">Ouvrir</a></td></tr>';
  }).filter(Boolean).join('');
  const el = document.createElement('section');
  el.id = 'conso_auto';
  el.innerHTML = '<h3>Consolidation automatique par unité (' + esc(mois) + ')</h3>' +
    '<p>Catalogue commun : <b>' + db.art.length + '</b> articles · <b>' + db.doc.length + '</b> bons · <b>' +
    db.doc.filter(enAttente).length + '</b> transferts en attente.</p>' +
    table(['Unité', 'Stock (DA)', 'Production du mois (DA)', 'Bons du mois', 'À réceptionner', 'Accès'], [rows]);
  document.getElementById('app').appendChild(el);
};

/* Changement d'unité à chaud (consolidation) : même document, même base en mémoire. */
window.APPSUITE = {
  switchTo(key) {
    const u = UNITS.find(x => x.key === key);
    if (!u && key !== 'consolidation') return;
    UNIT_CFG = u || null; IS_CONSO = !u;
    _ACFG = window.APP_CONFIG = u ? unitConfig(u) : CONSO_CONFIG;
    _APP_MODULES = new Set(_ACFG.modules);
    if (u) {
      window.APP_INIT();
      if (u.sec) sec = u.sec;
      if (ATF_KEYS.includes(u.key)) atf = u.key;
      go(u.sec ? SEC[u.sec] : u.home);
    } else {
      moi = null;
      go('Tableau de bord');
    }
    document.querySelectorAll('#unitbar button').forEach(a => a.classList.toggle('on', a.dataset.key === key));
    document.title = _ACFG.title + ' — Stock et production';
    filtrerAtf();
  }
};
