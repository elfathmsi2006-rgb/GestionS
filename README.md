# GSApp (React shell + original application)

    npm install
    npm run build
    npm run dev

- `src/` is the React + TypeScript shell.
- `public/legacy/` holds the application. `app.html` is its only application page:
  `app.html` (full version), `app.html?u=<workshop>`, `app.html?u=consolidation`.
  `index.html` is the menu; all code is in `shared/`.

## Moving your existing data
Browser data belongs to the address the app was opened from. In the old app, use
Fichiers > Exporter la base, then in this one use Fichiers > Importer la base.

## Limits
- Every page runs in local mode. The multi-user server code is still in `app-core.js`, but no server
  is included in this project.
- The bundled SheetJS library is old (CVE-2023-30533, CVE-2024-22363). Only import spreadsheets you trust.
- There is no real authentication: workshop restrictions are enforced in the browser only.

## Porting to native React
Move one screen at a time out of `public/legacy/`, reading the same IndexedDB database
(`stockOuate1`), and compare its results with the original before removing the old screen.
