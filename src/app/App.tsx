import { useRef, useState } from 'react';

const START = 'app.html';
const PAGES = [
  ['index.html', 'Accueil'], ['app.html?u=consolidation', 'Consolidation'],
  ['app.html?u=ouate', 'Atelier ouate'], ['app.html?u=ouatinage', 'Atelier ouatinage'],
  ['app.html?u=fibre', 'Atelier fibre cardée'], ['app.html?u=blocs', 'Atelier blocs mousse'],
  ['app.html?u=decoupe_roule', 'Atelier découpe roulé'], ['app.html?u=decoupe_clients', 'Atelier découpe clients'],
  ['app.html?u=roule', 'Atelier roulé'], ['app.html?u=bande', 'Atelier découpe bande'],
  ['app.html?u=couture', 'Atelier couture'], ['app.html?u=mag_central', 'Magasin central'],
  ['app.html?u=mag_accessoires', 'Magasin accessoires'], ['app.html?u=mag_fibre', 'Magasin fibre'],
  ['app.html?u=mag_pf', 'Magasin produit fini'], ['app.html?u=mag_pf_roule', 'Magasin produit fini roulé'],
  [START, 'Version complète'],
] as const;

declare global { interface Window { I18N?: { set(l: string): void; readonly lang: string; t(s: string, l: string): string } } }

const BASE = `${import.meta.env.BASE_URL}legacy/`;

export default function App() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<string>(START);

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
    const location = frame.current?.contentWindow?.location;
    const file = location?.pathname.split('/').pop();
    if (file) setPage(file + location!.search);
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
      <iframe ref={frame} src={BASE + START} onLoad={sync} title="Stock et production" />
    </div>
  );
}
