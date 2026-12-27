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

const UKEY = document.body.dataset.unit || '';
let UNIT_CFG = UNITS.find(x => x.key === UKEY) || null;
let IS_CONSO = document.body.dataset.consolidation === '1';

const SUITE = [
  ['index.html', 'Accueil'],
  ['suite.html', 'Suite unifiée'],
  ['consolidation.html', 'Consolidation'],
  ...UNITS.filter(u => u.prod).map(u => ['atelier-' + u.key + '.html', u.title]),
  ...UNITS.filter(u => !u.prod).map(u => ['atelier-' + u.key + '.html', u.title]),
  ['stock_production_acces_utilisateurs.html', 'Version complète']
];

if (UNIT_CFG) {
  window.APP_CONFIG = {
    localOnly: true,
    title: UNIT_CFG.title,
    unit: UNIT_CFG.unit,
    home: UNIT_CFG.home,
    screen: UNIT_CFG.screen || UNIT_CFG.home,
    modules: [UNIT_CFG.home, ...BASE_SCREENS]
  };
} else if (IS_CONSO) {
  window.APP_CONFIG = {
    localOnly: true,
    title: 'Consolidation',
    home: 'Tableau de bord',
    modules: ['Tableau de bord', 'Fournisseurs', 'Achats', 'Réception achats',
      ...Object.values({ o: 'Production ouate', w: 'Production ouatinage', f: 'Fibre cardée',
        b: 'Production mousse atelier blocs', d1: 'Production mousse découpe roulé',
        d2: 'Production mousse découpe clients', r: 'Production atelier roulé' }),
      'Transfert', 'Réception transfert interne', 'Clients', 'Commandes', 'Sortie', 'Factures',
      ...BASE_SCREENS, 'Contrôle', 'Rapport mensuel', 'États', 'Formules', 'Fichiers']
  };
} else {
  window.APP_CONFIG = {};
}

const CONSO_MODULES = (IS_CONSO && window.APP_CONFIG.modules) ? window.APP_CONFIG.modules.slice() : [];

if (window.APP_CONFIG.title) document.title = window.APP_CONFIG.title + ' — Stock et production';
document.querySelector('h1').innerHTML =
  '<span>' + (window.APP_CONFIG.title || 'Stock et production') + '</span>' +
  '<small>' + (UNIT_CFG ? 'Unité : ' + UNIT_CFG.unit : IS_CONSO ? 'Vue globale automatique' : 'Base partagée') + '</small>';
document.getElementById('suite').innerHTML = SUITE
  .map(([href, label]) => '<a href="' + href + '"' +
    (location.pathname.endsWith('/' + href) ? ' class="on"' : '') + '>' + label + '</a>')
  .join('');

/* Masque les boutons d'ateliers voisins injectés après le rendu par l'extension couture/bande/roulé. */
const filtrerAtf = () => {
  const key = UNIT_CFG && ['bande', 'couture', 'roule'].includes(UNIT_CFG.key) ? UNIT_CFG.key : null;
  document.querySelectorAll('#nav button[id^="atf_"]')
    .forEach(b => { b.hidden = !key || b.id !== 'atf_' + key; });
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
  if (['bande', 'couture', 'roule'].includes(UNIT_CFG.key)) atf = UNIT_CFG.key;
};

/* Consolidation automatique : synthèse temps réel de toutes les unités sur le tableau de bord. */
window.APP_AFTER_RENDER = function () {
  if (UNIT_CFG && ['bande', 'couture', 'roule'].includes(UNIT_CFG.key) && tab === 'Production') {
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
      '</td><td>' + nBons + '</td><td>' + att + '</td><td><a href="atelier-' + u.key + '.html">Ouvrir</a></td></tr>';
  }).filter(Boolean).join('');
  const el = document.createElement('section');
  el.id = 'conso_auto';
  el.innerHTML = '<h3>Consolidation automatique par unité (' + esc(mois) + ')</h3>' +
    '<p>Catalogue commun : <b>' + db.art.length + '</b> articles · <b>' + db.doc.length + '</b> bons · <b>' +
    db.doc.filter(enAttente).length + '</b> transferts en attente.</p>' +
    table(['Unité', 'Stock (DA)', 'Production du mois (DA)', 'Bons du mois', 'À réceptionner', 'Accès'], [rows]);
  document.getElementById('app').appendChild(el);
};

/* Changement d'unité à chaud dans suite.html : même document, même base en mémoire. */
window.APPSUITE = {
  switchTo(key) {
    if (key === 'consolidation') {
      UNIT_CFG = null; IS_CONSO = true;
      _ACFG = { localOnly: true, title: 'Consolidation', home: 'Tableau de bord', modules: CONSO_MODULES };
      _APP_MODULES = new Set(_ACFG.modules);
      moi = null;
      tab = 'Tableau de bord'; lines = [];
      go('Tableau de bord');
    } else {
      const u = UNITS.find(x => x.key === key);
      if (!u) return;
      UNIT_CFG = u; IS_CONSO = false;
      _ACFG = { localOnly: true, title: u.title, unit: u.unit, home: u.home,
        screen: u.screen || u.home, modules: [u.home, ...BASE_SCREENS] };
      _APP_MODULES = new Set(_ACFG.modules);
      window.APP_CONFIG = _ACFG;
      window.APP_INIT();
      if (u.sec) sec = u.sec;
      if (['bande', 'couture', 'roule'].includes(u.key)) atf = u.key;
      const k = u.sec || null;
      const target = k ? SEC[k] : u.home;
      go(target);
    }
    document.querySelector('h1').innerHTML = '<span>' + esc(_ACFG.title) + '</span><small>' +
      (UNIT_CFG ? 'Unité : ' + esc(UNIT_CFG.unit) : 'Vue globale automatique') + '</small>';
    document.querySelectorAll('#unitbar button').forEach(a => a.classList.toggle('on', a.dataset.key === key));
    document.title = _ACFG.title + ' — Stock et production';
    filtrerAtf();
  }
};
