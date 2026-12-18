# AGENTS.md – Hinweise für Agents

Dieses Repository enthält **Donote**, eine lokale macOS-Desktop-App für Gamedevs zum Sammeln und Anordnen von Ideen auf freien Boards. Clean, fokussiert, auf Deutsch und Englisch, 100 % offline (einzige Netzwerkfunktion ist die optionale Update-Prüfung auf GitHub).

## Pflichtlektüre vor jeder Arbeit: die Roadmap

**Lies zuerst die Roadmap: [Issue #1 – ROADMAP](https://github.com/hardlinegames/donote/issues/1)** (und die dort verlinkten Issues).

- Die Roadmap ist die Quelle für alle geplanten Features. Sie wird in GitHub gepflegt, nicht im Code.
- **ASAP**-Einträge haben die höchste Priorität.
- **UNSORTED**-Einträge sind nachrangig.
- **WONTFIX**-Einträge nicht umsetzen – Donote ist ausschließlich für macOS (kein Linux, kein Windows).
- Die Roadmap nicht neu schreiben und nicht schließen. Erledigte Einträge dürfen von `[ ]` auf `[x]` gesetzt werden, sonst nichts.
- Vor dem Umsetzen eines Features das zugehörige Issue lesen. Gehört eine Aufgabe nicht zur Roadmap, erst mit dem Nutzer klären, ob sie aufgenommen werden soll.

Abruf über die GitHub-API (Token liegt als `GITHUB_TOKEN` bereit):

```bash
curl -sS -H "Authorization: Bearer $GITHUB_TOKEN" \
  https://api.github.com/repos/hardlinegames/donote/issues/1
```

## Projektüberblick

- **Plattform:** macOS-Desktop-App mit Electron 45 (Apple Silicon und Intel), dazu eine Browser-Vorschau über Vite.
- **Stack:** React 19, TypeScript 7, Vite 8, Zustand 5, lucide-react, electron-builder 26.
- **Sprachen:** Oberfläche auf Deutsch und Englisch über ein flaches Wörterbuch in `src/i18n/index.ts` und den Hook `src/i18n/useT.ts`. Neue Texte immer in beiden Sprachen ergänzen. Die Texte im Ideenfinder sind vorerst nur auf Deutsch.
- **Version:** steht in `package.json` und wird über Vite-`define` als `__APP_VERSION__` eingebunden. Bei jedem Release Version in `package.json`, `package-lock.json` (Root-Paket) und `README.md` erhöhen.
- **Daten:** Alles bleibt lokal. Desktop: `~/Library/Application Support/Donote/` (`workspace.json`, `media/`). Browser-Vorschau: `localStorage` und `IndexedDB`. Keine Konten, keine Cloud, keine externen Schriften oder Skripte.

## Aufbau

```
electron/main.cjs      Fenster, Menü, IPC, atomares Speichern, Medienprotokoll, Bildimport, Board-Dateien, Updates
electron/preload.cjs   sichere Bridge (contextIsolation, sandbox)
src/components/        Sidebar, Inspector, Karten, Icon-Editor, Onboarding, Tour, Modals, Toast, Logo …
src/data/              Themes, Ideen-Bausteine, Vorlagen, Notizfarben
src/i18n/              Wörterbuch DE/EN und useT()
src/lib/               Typen, Speicher, Autosave, Seed/Tutorial, Formatierung, Ideengenerator, Board-Import/Export, Updates
src/store/             Zustand-Store mit Historie
src/views/             Boards-, Board-, Ideen- und Einstellungsansicht
src/styles.css         Designsystem über CSS-Variablen
```

## Befehle

```bash
npm install
npm run dev        # Vite-Entwicklungsserver auf http://localhost:3000 (Browser-Vorschau)
npm run build      # TypeScript-Prüfung + Produktions-Build (die wichtigste Prüfung)
npm run desktop    # gebaute App in Electron starten (nach npm run build)
npm run dist:mac   # DMG + ZIP bauen (am besten auf macOS)
node --check electron/main.cjs && node --check electron/preload.cjs
```

## Konventionen

- Vorhandene Dateien ändern statt neue anlegen. Neue Logik in die bestehenden Module in `src/lib/` einordnen.
- Bestehende Bibliotheken verwenden; keine neuen Abhängigkeiten ohne klaren Grund.
- Alle sichtbaren Texte über `t('…')` lokalisieren, inklusive `title`, `aria-label` und Tooltips.
- Desktop-Funktionen (Dateidialoge, Update-Prüfung, Datenordner) über IPC in `electron/main.cjs` und `electron/preload.cjs` anbinden und im Browser mit sinnvollem Fallback abfangen.
- Keine sicherheitsrelevanten Einstellungen aufweichen: `contextIsolation`, `sandbox`, deaktiviertes `nodeIntegration`, strenge CSP, keine Navigation nach außen.
- Board-Exportformat nicht brechen: `{ format: 'donote-board', version: 1, board, assets }`.
- Keine Secrets, Tokens oder Zugangsdaten in Dateien, Commits oder Antworten schreiben.
- Commits nur mit den geänderten Dateien; Workflow-Dateien in `.github/workflows/` nicht ohne ausdrücklichen Auftrag ändern.

## Releases

- Ein Release auf GitHub (`vX.Y.Z` veröffentlichen, nicht nur Entwurf) startet `.github/workflows/release.yml` und baut DMG + ZIP für `arm64` und `x64`.
- Der Update-Checker liest `releases/latest` der GitHub-API und kann das passende Paket herunterladen und installieren.
- Vor dem Push: `npm run build` und die Syntaxprüfung der Electron-Dateien müssen durchlaufen.

## Roadmap-Issues

Die folgenden Issues gehören zur Roadmap. Den aktuellen Status (offen/erledigt) immer in GitHub prüfen:

- [#1 – ROADMAP](https://github.com/hardlinegames/donote/issues/1)
- [#2 – Remove the "Components" Text from the Components bar at the side](https://github.com/hardlinegames/donote/issues/2)
- [#3 – Add a `AGENTS.md` File so Agents know what this repo is and what to do/code (also link to this issue)](https://github.com/hardlinegames/donote/issues/3)
- [#4 – Add Recordings to the README](https://github.com/hardlinegames/donote/issues/4)

Wenn ein neues Issue zur Roadmap hinzukommt, hier ergänzen und in der Roadmap nachlesen.
