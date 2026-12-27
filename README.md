# GSApp (React shell + original application)

    npm install
    npm run build
    npm run dev

- `src/` is the React + TypeScript shell.
- `public/legacy/` holds the original application. "Version complète" (the start page) is the newer standalone file, with two workshop names repaired and local mode forced. The other pages still use the older `shared/` code.

## Moving your existing data
Browser data belongs to the address the app was opened from. In the old app, use
Fichiers > Exporter la base, then in this one use Fichiers > Importer la base.

## Limits
- "Version complète" runs in local mode. For the multi-user server, restore `location.protocol.startsWith('http')` in place of `false/* local mode: no server */`.
- The bundled SheetJS library is old (CVE-2023-30533, CVE-2024-22363). Only import spreadsheets you trust.
- There is no real authentication: workshop restrictions are enforced in the browser only.

## Porting to native React
Move one screen at a time out of `public/legacy/`, reading the same IndexedDB database
(`stockOuate1`), and compare its results with the original before removing the old screen.
