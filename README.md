# Baukasten

Ein visueller Drag-and-Drop Website-Baukasten — orientiert an Webflow, Framer und Figma. Erstelle Seiten per Drag & Drop, bearbeite sie inline, speichere automatisch in SQLite und veröffentliche als statisches HTML.

![Stack](https://img.shields.io/badge/React-19-61dafb) ![Vite](https://img.shields.io/badge/Vite-8-646cff) ![Tailwind](https://img.shields.io/badge/Tailwind-3-38bdf8) ![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003b57) ![Express](https://img.shields.io/badge/Express-5-000)

## Features

### Editor

- **Dreispaltiges Layout** — Komponenten-Bibliothek (links), Live-Canvas (mitte), Eigenschaften-Panel (rechts), beide Seiten einklappbar
- **Drag & Drop** mit HTML5-API, Snap-to-Grid (8 px), Drop-Indicator zwischen Siblings, Nesting in Containern
- **Inline-Bearbeitung** per Doppelklick — Multiline mit Enter, ESC bricht ab
- **Eigenschaften-Tabs** — Stil · Inhalt · Layout · Effekte · Code (Custom CSS / JSON)
- **Responsive Breakpoints** — Basis / Tablet / Mobile mit eigenen Style-Overrides pro Viewport, automatischer Spalten-Kollaps
- **Layer-Panel** wie in Figma, ein-/ausklappbare Hierarchie
- **Globale Design-Tokens** — Primärfarbe, Text-/BG-Farben, Schriften, Spacing-Einheit
- **Mehrseiten-Support** mit Page-Switcher und Seiten-Verwaltung
- **Versions-Historie** mit Auto-Save (debounced) und Wiederherstellung
- **Keyboard-Shortcuts** — `⌘Z`, `⇧⌘Z`, `⌘D`, `⌘[/]`, `⌘P`, `⌘/`, `Esc`, `Entf`
- **Hell- & Dunkler Modus** persistent in `localStorage`

### Komponenten

Struktur · Inhalt · Medien · Marketing · Formulare:

- **Struktur:** Navbar, Hero, Footer, Section, Container, Spalten, Spacer
- **Inhalt:** Heading, Text, Button, Trenner, Karte, Icon-Liste
- **Medien:** Bild, Video, Galerie
- **Marketing:** FAQ, Testimonial, Pricing
- **Formulare:** Eingabefeld, Formular, Bewertung

### Backend (SQLite + Express)

- **Auto-Save** zu SQLite (`projects`, `pages`, `versions`)
- **Asset-Upload** als Base64 in `assets`-Tabelle, ausgeliefert als Binary über `/api/asset/:id`
- **Echte Veröffentlichung** — schreibt statisches HTML pro Seite nach `server/published/<slug>.html`, mit eingebetteten Media-Queries, Hover/Entry-Animationen und Inter-Schrift von Google Fonts
- Vite proxied `/api` und `/published` zum Express-Server

### Sonstiges

- **Code-Export** als HTML oder React
- **SEO-Einstellungen** pro Seite mit Google-Vorschau
- **A/B-Test-Modus** (UI-Indikator, vorbereitet)

## Quickstart

```bash
npm install
npm run dev
```

Beides startet gleichzeitig:

- Frontend: <http://localhost:5173>
- API: <http://localhost:3001>

Beim ersten Start wird automatisch ein Default-Projekt mit einer Start-Seite angelegt. Auto-Save speichert nach ~1 s Inaktivität.

## Scripts

| Befehl | Beschreibung |
| --- | --- |
| `npm run dev` | Startet Frontend (Vite) und Backend (Express) parallel |
| `npm run web` | Nur Frontend |
| `npm run server` | Nur Backend |
| `npm run build` | Produktions-Build des Frontends nach `dist/` |
| `npm run preview` | Preview des Builds |
| `npm run lint` | ESLint |

## Projektstruktur

```
baukasten/
├── server/
│   ├── index.js            # Express + better-sqlite3
│   ├── baukasten.db        # SQLite (gitignored, wird zur Laufzeit erstellt)
│   └── published/          # Veröffentlichte HTML-Dateien (gitignored)
├── src/
│   ├── App.jsx             # Editor (Toolbar, Canvas, Panels, Renderer, Overlays)
│   ├── data.js             # Komponenten-Bibliothek, Defaults, Templates
│   ├── index.css           # Tailwind + globale Effekte
│   └── main.jsx            # React-Entry
├── tailwind.config.js
├── vite.config.js          # Mit /api + /published Proxy
└── package.json
```

## API-Endpunkte

| Methode | Pfad | Zweck |
| --- | --- | --- |
| `GET` | `/api/project/:id` | Projekt + Seiten-Liste laden |
| `POST` | `/api/project/:id` | Projekt-Metadaten + Tokens speichern |
| `GET/POST` | `/api/project/:id/pages` | Seiten auflisten / neue anlegen |
| `GET/PUT/DELETE` | `/api/page/:pid` | Einzelne Seite (Nodes + SEO) |
| `GET` | `/api/page/:pid/versions` | Versions-Historie einer Seite |
| `GET` | `/api/version/:vid` | Einzelne Version laden (zum Wiederherstellen) |
| `GET/POST` | `/api/project/:id/assets` | Assets auflisten / hochladen |
| `GET/DELETE` | `/api/asset/:aid` | Asset-Binary / löschen |
| `POST` | `/api/publish/:id` | Alle Seiten als statisches HTML schreiben |
| `GET` | `/published/<slug>.html` | Veröffentlichte Seite |

## Datenmodell

```
projects(id, name, tokens, updated_at)
  └─ pages(id, project_id, name, slug, is_home, seo, nodes, position, updated_at)
        └─ versions(id, page_id, payload, created_at)
publications(slug, project_id, html, published_at)
assets(id, project_id, name, mime, data, created_at)
```

## Lizenz

Apache
