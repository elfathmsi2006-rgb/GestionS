import { useRef, useState } from 'react';

const PAGES = [
  ['suite.html', 'Suite unifiée'], ['consolidation.html', 'Consolidation'], ['index.html', 'Accueil'],
  ['atelier-ouate.html', 'Atelier ouate'], ['atelier-ouatinage.html', 'Atelier ouatinage'],
  ['atelier-fibre.html', 'Atelier fibre cardée'], ['atelier-blocs.html', 'Atelier blocs mousse'],
  ['atelier-decoupe_roule.html', 'Atelier découpe roulé'], ['atelier-decoupe_clients.html', 'Atelier découpe clients'],
  ['atelier-roule.html', 'Atelier roulé'], ['atelier-bande.html', 'Atelier découpe bande'],
  ['atelier-couture.html', 'Atelier couture'], ['atelier-mag_central.html', 'Magasin central'],
  ['atelier-mag_accessoires.html', 'Magasin accessoires'], ['atelier-mag_fibre.html', 'Magasin fibre'],
  ['atelier-mag_pf.html', 'Magasin produit fini'], ['atelier-mag_pf_roule.html', 'Magasin produit fini roulé'],
  ['stock_production_acces_utilisateurs.html', 'Version complète'],
] as const;

declare global { interface Window { I18N?: { set(l: string): void; readonly lang: string; t(s: string, l: string): string } } }

const BASE = `${import.meta.env.BASE_URL}legacy/`;

export default function App() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState('stock_production_acces_utilisateurs.html');

  const [lang, setLang] = useState(() => window.I18N?.lang ?? 'fr');
  const t = (s: string) => window.I18N?.t(s, lang) ?? s;
  const language = (l: string) => {
    setLang(l);
    window.I18N?.set(l);
    frame.current?.contentWindow?.I18N?.set(l);
  };

  const open = (file: string) => {
    setPage(file);
    frame.current?.contentWindow?.location.assign(BASE + file);
  };
  // Keeps the menu in step when a link inside the application changes page.
  const sync = () => {
    const file = frame.current?.contentWindow?.location.pathname.split('/').pop();
    if (file) setPage(file);
    frame.current?.contentWindow?.I18N?.set(lang);
  };

  return (
    <div className="shell">
      <header>
        <strong>GSApp</strong>
        <label>
          {t('Page')}{' '}
          <select value={page} onChange={e => open(e.target.value)}>
            {PAGES.map(([file, name]) => <option key={file} value={file}>{t(name)}</option>)}
          </select>
        </label>
        <div>
          {[['fr', 'FR'], ['ar', 'عربي'], ['en', 'EN']].map(([code, label]) => (
            <button key={code} type="button" aria-pressed={lang === code} onClick={() => language(code)}>{label}</button>
          ))}
        </div>
      </header>
      <iframe ref={frame} src={`${BASE}stock_production_acces_utilisateurs.html`} onLoad={sync} title="Stock et production" />
    </div>
  );
}
