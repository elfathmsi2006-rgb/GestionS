/* Interface simple et sécurisée pour les utilisateurs d'atelier :
   thème clair/sombre, guidage contextuel, confirmation avant action sensible,
   contrôles de saisie et messages d'erreur visibles. */
(() => {
  const $ = i => document.getElementById(i);
  if (!$('app') || !$('msg')) return;

  /* ---------- 1. Boutons d'en-tête : thème et aide ---------- */
  const syncTheme = () => {
    const d = typeof estSombre === 'function' ? estSombre()
      : matchMedia('(prefers-color-scheme: dark)').matches;
    const b = $('uitheme');
    if (b) b.textContent = d ? '☀ Clair' : '☾ Sombre';
    document.documentElement.dataset.uiTheme = d ? 'dark' : 'light';
  };
  const ensureTools = () => {
    if (!$('uitools')) {
      const tools = document.createElement('div');
      tools.id = 'uitools';
      tools.innerHTML = '<button type="button" id="uitheme" title="Basculer l’affichage clair / sombre"></button>' +
        '<button type="button" id="uiaide" title="Règles de saisie">? Aide</button>';
      document.querySelector('h1').appendChild(tools);
      $('uitheme').addEventListener('click', () => {
        if (typeof setTheme === 'function') setTheme('mode', estSombre() ? 'clair' : 'sombre');
        else {
          const cur = document.documentElement.dataset.uiTheme;
          document.documentElement.dataset.uiTheme = cur === 'dark' ? 'light' : 'dark';
        }
        syncTheme();
      });
      $('uiaide').addEventListener('click', () => {
        modal({
          kind: 'info',
          title: 'Règles de saisie — éviter les erreurs',
          html: '<ol class="ui-rules">' +
            '<li><b>Vérifiez le bandeau d’unité</b> : vous ne travaillez que sur l’atelier ou le magasin indiqué.</li>' +
            '<li><b>Le catalogue d’articles est commun</b> : choisissez la bonne référence, ne créez pas de doublon.</li>' +
            '<li><b>Contrôlez la date, la quantité et le magasin</b> avant de confirmer la sauvegarde.</li>' +
            '<li><b>Un transfert se fait en deux temps</b> : envoi par l’expéditeur, puis réception par le destinataire.</li>' +
            '<li><b>En cas de doute, annulez</b> : aucune donnée de la base partagée n’est modifiée sans confirmation.</li>' +
            '</ol>',
          ok: 'Compris', hideCancel: true
        });
      });
    }
    syncTheme();
  };
  ensureTools();

  /* ---------- 2. Bandeau de guidage contextuel ---------- */
  const GUIDES = {
    'Tableau de bord': 'Vue d’ensemble et consolidation automatique. Cliquez sur une unité pour ouvrir son tableau de bord.',
    'Stock': 'Quantités et valeur du stock de cette unité uniquement. Vérifiez le magasin sélectionné.',
    'Inventaire': 'Saisissez les quantités relevées, puis validez le comptage.',
    'Transfert interne': 'Étape 1 : préparez l’envoi vers une autre unité. L’expéditeur et le destinataire doivent être exacts.',
    'Réception transfert interne': 'Étape 2 : le destinataire confirme la réception pour mettre à jour les deux stocks.',
    'Journal': 'Historique des bons enregistrés pour cette unité.',
    'Historique': 'Consultation des mouvements passés.',
    'À vérifier': 'Bons ou écarts à corriger avant clôture.',
    'Articles': 'Catalogue commun à toutes les unités : une référence créée ici est visible partout.',
    'Contrôle': 'Signaux d’erreur et d’écarts à traiter.'
  };
  const guideText = () => {
    const t = typeof tab !== 'undefined' ? tab : '';
    const s = t === 'Production' && typeof SEC !== 'undefined' ? SEC[sec] : t;
    if (GUIDES[s]) return GUIDES[s];
    if (s && /^Production|^Fibre cardée/.test(s))
      return 'Vérifiez la date, l’article produit et les matières consommées, puis confirmez l’enregistrement.';
    return 'Vérifiez les informations affichées avant de valider. La base est partagée avec les autres unités.';
  };
  const injectGuide = () => {
    if ($('guide')) $('guide').remove();
    const unit = window.APP_CONFIG && window.APP_CONFIG.unit;
    const el = document.createElement('div');
    el.id = 'guide';
    el.innerHTML = '<div class="ui-badges">' +
      '<span class="ui-badge ui-badge-unit">' + esc(unit || 'Vue globale') + '</span>' +
      '<span class="ui-badge">Catalogue commun</span>' +
      '<span class="ui-badge">Base partagée</span>' +
      (document.getElementById('unitbar') ? '<span class="ui-badge ui-badge-suite">Changez d’unité avec la barre ci-dessus</span>' : '') +
      '</div><div class="ui-guide-line"><b>' + esc(guideText()) + '</b></div>';
    $('app').insertBefore(el, $('app').firstChild);
  };
  const prevHook = window.APP_AFTER_RENDER;
  window.APP_AFTER_RENDER = function () {
    if (prevHook) prevHook.apply(this, arguments);
    ensureTools();
    injectGuide();
  };
  injectGuide();

  /* ---------- 3. Messages d'erreur / succès très visibles ---------- */
  const toast = document.createElement('div');
  toast.id = 'ui-toast';
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  let toastTimer = 0;
  const showToast = (text, ok) => {
    toast.textContent = text;
    toast.className = 'on ' + (ok ? 'ok' : 'err');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.className = ''; }, 4200);
  };
  const ERR_RE = /impossible|erreur|manque|invalide|vide|négatif|obligatoire|attention|annul|introuvable|déjà|vérif|échec|incorrect|dépass|stock insuffisant|doit/i;
  const OK_RE = /enregistré|ajouté|supprimé|validé|créé|mis à jour|sauvegard|confirmé|envoyé|reçu|effectué|ok\b/i;
  let lastMsg = '';
  new MutationObserver(() => {
    const t = $('msg').textContent.trim();
    if (t === lastMsg) return;
    lastMsg = t;
    $('msg').className = !t ? '' : ERR_RE.test(t) ? 'ui-msg err' : OK_RE.test(t) ? 'ui-msg ok' : 'ui-msg info';
    if (t) {
      $('msg').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (!ERR_RE.test(t)) showToast(t, true);
    }
  }).observe($('msg'), { childList: true, characterData: true, subtree: true });

  /* ---------- 4. Fenêtre de confirmation et contrôles ---------- */
  const SENSITIVE_RE = /\b(?:valider|bonProd|enregistrer(?:Ach|Cmd)?|ajouter(?:Ach|Cmd)|creerFacture|livrerCmd|confirmErTr|receptionner|retourTr|reemployer|ajusterDR|annuler(?:Ach|Cmd|Fa)|supprimer(?:Ach|Cmd)|del(?:Art|At|Cl|Fr|F|Doc|Gest)|add(?:Art|At|Cl|Fr|F)|pDel(?:NR)?|importer|charger)\s*\(/;
  const DELETE_RE = /\b(?:del(?:Art|At|Cl|Fr|F|Doc|Gest)|supprimer(?:Ach|Cmd)|annuler(?:Ach|Cmd|Fa))\s*\(/;
  let pendingBtn = null;
  let armed = false;

  const labelOf = el => {
    const lab = el.closest('label');
    if (lab) return lab.textContent.replace(/\s+/g, ' ').trim().slice(0, 60);
    const td = el.closest('td');
    if (td && td.dataset.l) return td.dataset.l;
    return el.id || el.name || el.getAttribute('aria-label') || 'Champ';
  };
  const fieldSummary = () => {
    const rows = [];
    const els = [...$('app').querySelectorAll('input,select,textarea')];
    for (const el of els) {
      if (el.type === 'hidden' || el.type === 'file' || el.classList.contains('q')) continue;
      if (!el.offsetParent && el.offsetHeight === 0) continue;
      const v = el.type === 'checkbox' ? (el.checked ? 'Oui' : 'Non')
        : el.tagName === 'SELECT' ? (el.selectedOptions[0]?.textContent.trim() || '—')
        : el.value.trim();
      if (v === '') continue;
      rows.push([labelOf(el), v.length > 48 ? v.slice(0, 48) + '…' : v]);
      if (rows.length >= 10) break;
    }
    if (!rows.length) return '<p class="ui-muted">Aucun champ à vérifier.</p>';
    return '<table class="ui-summary"><tbody>' + rows.map(([k, v]) =>
      '<tr><th>' + esc(k) + '</th><td>' + esc(v) + '</td></tr>').join('') + '</tbody></table>';
  };
  const checkFields = () => {
    const problems = [];
    for (const el of $('app').querySelectorAll('input[type=number]')) {
      if (!el.offsetParent && el.offsetHeight === 0) continue;
      if (el.disabled || el.readOnly || el.value.trim() === '') continue;
      if (Number(el.value) < 0) problems.push('Valeur négative dans « ' + labelOf(el) + ' » : corrigez-la.');
    }
    for (const el of $('app').querySelectorAll('input[type=date]')) {
      if ((el.id === 'date' || el.id === 'rdt' || el.id === 'mdt') && !el.value) problems.push('La date est obligatoire.');
    }
    return problems;
  };

  function modal({ kind = 'info', title, html, ok = 'Confirmer', hideCancel = false, danger = false, onOk }) {
    const back = document.createElement('div');
    back.id = 'ui-modal';
    back.className = 'ui-overlay';
    back.innerHTML = '<div class="ui-dialog" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="ui-dialog-head ' + kind + '"><span class="ui-dialog-icon">' +
      (danger ? '⚠' : kind === 'warn' ? '⚠' : '✓') + '</span><b>' + esc(title) + '</b>' +
      '<button type="button" class="ui-close" title="Fermer">✕</button></div>' +
      '<div class="ui-dialog-body">' + html + '</div>' +
      '<div class="ui-dialog-foot">' +
      (hideCancel ? '' : '<button type="button" class="ui-cancel">Annuler</button>') +
      '<button type="button" class="ui-ok ' + (danger ? 'danger' : 'primary') + '">' + esc(ok) + '</button>' +
      '</div></div>';
    document.body.appendChild(back);
    const close = () => back.remove();
    back.querySelector('.ui-close').onclick = close;
    if (!hideCancel) back.querySelector('.ui-cancel').onclick = close;
    back.addEventListener('click', e => { if (e.target === back) close(); });
    const onKey = e => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
    document.addEventListener('keydown', onKey);
    back.querySelector('.ui-ok').onclick = () => { close(); document.removeEventListener('keydown', onKey); if (onOk) onOk(); };
    back.querySelector('.ui-ok').focus();
    return back;
  }

  document.addEventListener('click', e => {
    if (armed) { armed = false; return; }
    const btn = e.target.closest('button');
    if (!btn || btn.disabled || btn.closest('#ui-modal')) return;
    const expr = btn.getAttribute('onclick') || '';
    if (!SENSITIVE_RE.test(expr)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    pendingBtn = btn;
    const del = DELETE_RE.test(expr);
    const problems = del ? [] : checkFields();
    const unit = window.APP_CONFIG && window.APP_CONFIG.unit;
    const screen = typeof tab !== 'undefined' ? (tab === 'Production' && typeof SEC !== 'undefined' ? SEC[sec] : tab) : '';
    const html = '<p class="ui-context">Unité : <b>' + esc(unit || 'Vue globale') + '</b> · Écran : <b>' + esc(screen) + '</b></p>' +
      (del ? '<p class="ui-warn"><b>Attention : suppression définitive</b> dans la base partagée. Vérifiez l’élément concerné avant de continuer.</p>'
        : '<p class="ui-hint">Vérifiez les informations ci-dessous avant d’enregistrer :</p>' + fieldSummary()) +
      (problems.length ? '<div class="ui-warn"><b>Corrigez avant de continuer :</b><ul>' +
        problems.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul></div>' : '');
    const box = modal({
      kind: problems.length ? 'warn' : del ? 'danger' : 'ok',
      title: del ? 'Confirmer la suppression' : problems.length ? 'Données à corriger' : 'Vérifier avant d’enregistrer',
      html,
      ok: del ? 'Oui, supprimer' : problems.length ? 'Corriger' : 'Confirmer et enregistrer',
      danger: del,
      onOk: () => {
        if (problems.length) return;
        const b = pendingBtn;
        armed = true;
        setTimeout(() => b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })), 0);
      }
    });
    if (problems.length) box.querySelector('.ui-ok').className = 'ui-ok primary';
  }, true);
})();

/* Barre latérale hors écran : bouton hamburger pour ouvrir / fermer le menu */
(() => {
  const body = document.body;
  const nav = document.getElementById('nav');
  if (!nav || document.getElementById('navtoggle')) return;
  const btn = document.createElement('button');
  btn.id = 'navtoggle'; btn.type = 'button'; btn.className = 'navtoggle';
  btn.setAttribute('aria-label', 'Ouvrir le menu');
  btn.setAttribute('aria-controls', 'nav');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<span></span><span></span><span></span>';
  const back = document.createElement('div');
  back.id = 'navback'; back.className = 'navback';
  body.insertBefore(btn, body.firstChild);
  nav.parentNode.insertBefore(back, nav);
  const isOpen = () => body.classList.contains('nav-open');
  const set = open => {
    if (open && !nav.querySelector('button')) open = false;
    body.classList.toggle('nav-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  };
  btn.addEventListener('click', () => set(!isOpen()));
  back.addEventListener('click', () => set(false));
  nav.addEventListener('click', e => { if (e.target.closest('button')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) set(false); });
  window.toggleNav = () => set(!isOpen());
})();
