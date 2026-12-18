# Donote

Der lokale Denkraum für Spielideen. Donote ist eine macOS-Desktop-App für Gamedevs: Ideen sammeln, auf freien Boards anordnen, mit Bildern in Originalqualität denken und mit dem Ideenfinder neue Kombinationen finden. Clean, fokussiert, auf Deutsch und Englisch und **100 % offline** (bis auf die optionale Update-Prüfung auf GitHub).

Aktuelle Version: **1.1.1** – die Version steht in der Seitenleiste und unter **Einstellungen → Über**.

Die Roadmap mit geplanten Features und offenen Issues steht in [Issue #1](https://github.com/hardlinegames/donote/issues/1).

## Funktionen

- **Boards** – freie Canvas mit Pan & Zoom, Minimap, Auto-Fit beim ersten Öffnen, Verbindungen zwischen Karten und Inspector.
- **Komponenten** – Notizen, Textblöcke, Checklisten, Bilder in Originalqualität, Ideen-Karten und Labels. Die Icon-Leiste links am Canvas fügt sie mit einem Klick hinzu.
- **Werkzeugleiste** – oben am Canvas: Auswählen, Mehrfachauswahl (mit Umschalt oder Rahmen), Verschieben (am Raster ausgerichtet) und Canvas bewegen.
- **Bilder in Originalqualität** – Import per Dateidialog oder Drag & Drop. Die Originaldatei wird bytegenau in den Medienordner kopiert, nichts wird heruntergerechnet. Vollbild-Lightbox mit Zoom bis 500 %, 1:1-Ansicht und Verschieben.
- **Ideenfinder** – sechs gamedev-Bausteine (Genre, Welt, Kernmechanik, Wendung, Look & Gefühl, Challenge). Bausteine sperren, einzeln oder alles neu würfeln, Ideen speichern und als **interaktive Ideen-Karte** auf ein Board legen. Auf dem Board lässt sich jeder Baustein einzeln neu würfeln.
- **Board-Icon-Editor** – Icon aus einer Bibliothek mit 28 Icons wählen, Farbton setzen, Board umbenennen oder ein eigenes 12 × 12-Pixel-Icon zeichnen.
- **Canvas-Einstellungen pro Board** – Hintergrundmuster (Standard, Punkte, Raster, Linien, Ruhig) und Flächenfarbe pro Board.
- **Board importieren & exportieren** – eine Board-Datei (`.donote.json`) enthält das ganze Board inklusive Bilder in Originalqualität.
- **Einführung & Tutorial** – beim ersten Start fragt ein Einführungsscreen Name, Theme, Akzentfarbe und Sprache ab. Danach öffnet sich ein Tutorial-Board, durch das ein Spotlight führt (Navigation, Werkzeuge, Komponenten, Canvas). Über **Einstellungen → Über** lässt sich die Einführung erneut starten.
- **Einstellungen mit Untermenüs** – Profil (Name für Begrüßungen wie „Guten Abend, Alex“), Design, Sprache, Updates, Daten & Offline und Über.
- **Deutsch & Englisch** – die Oberfläche wechselt sofort. Die Texte im Ideenfinder bleiben vorerst auf Deutsch.
- **Umfassende Personalisierung** – fünf Themes (Mitternacht, Papier, Nebel, Wald, Glut), Akzentfarben inklusive eigener Farbe, Canvas-Muster, Eckenrundung, Dichte, Schriftart (Sans/Serif/Mono), Schriftgröße und ruhige Oberfläche.
- **Update-Checker** – sucht auf GitHub nach neueren Releases (`hardlinegames/donote`) und kann das passende ZIP/DMG für die eigene Architektur herunterladen und installieren (nur in der macOS-App). Optional beim Start.
- **Undo/Redo & Autosave** – jede Änderung wird automatisch lokal gespeichert; Schließen wartet auf den letzten Speichervorgang.

## Installation (macOS)

Fertige Builds entstehen automatisch über GitHub Actions (siehe unten) und liegen unter **Releases** sowie als Workflow-Artifact (`Donote-macOS-arm64`, `Donote-macOS-x64`).

1. Passende Datei herunterladen: `Donote-<version>-arm64.dmg` für Apple Silicon, `Donote-<version>-x64.dmg` für Intel-Macs.
2. DMG öffnen und `Donote.app` in den Programme-Ordner ziehen.

> **Hinweis:** Die Builds sind nicht signiert und nicht notarisiert. macOS blockiert sie beim ersten Start deshalb möglicherweise. Rechtsklick auf die App → **Öffnen** → **Öffnen** bestätigen. Alternativ einmalig im Terminal:
>
> ```bash
> xattr -dr com.apple.quarantine /Applications/Donote.app
> ```

Voraussetzung ist eine von Electron 45 unterstützte macOS-Version – für Apple Silicon (`arm64`) bzw. Intel (`x64`).

## Entwicklung

Voraussetzungen: Node.js 22 oder neuer und npm.

```bash
npm install
npm run dev        # Vite-Entwicklungsserver auf http://localhost:3000 (Browser-Vorschau)
npm run desktop    # gebaute App in Electron starten (benötigt vorher npm run build)
npm run build      # TypeScript-Prüfung + Produktions-Build nach dist/
npm run dist:dir   # entpackte macOS-App nach release/ (ohne DMG/ZIP)
npm run dist:mac   # DMG + ZIP für den Mac bauen (am besten auf macOS ausführen)
npm run icons      # App-Icon aus scripts/make-icon.mjs neu erzeugen
```

Im Browser dient der Dev-Server nur als Vorschau. Die Daten liegen dort in `localStorage` und `IndexedDB`; die Desktop-App speichert im lokalen Datenordner. Update-Prüfung, Update-Installation, Datenordner und Dateidialoge gibt es nur in der Desktop-App.

## Automatischer macOS-Build

Der Workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) baut bei jedem veröffentlichten GitHub-Release automatisch beide Architekturen:

- **Trigger:** `release: [published]` sowie manuell über `workflow_dispatch`.
- **Matrix:** `macos-15` für `arm64` und `macos-15-intel` für `x64`.
- **Schritte:** `npm ci`, `npm run build`, `npx electron-builder --mac --<arch> --publish never`.
- **Ergebnis:** DMG und ZIP (`Donote-<version>-<arch>.dmg|zip`) als Workflow-Artifact und – bei einem Release – als Release-Asset.
- **Signierung:** bewusst deaktiviert (`CSC_IDENTITY_AUTO_DISCOVERY=false`, `identity: null` in der electron-builder-Konfiguration). Es werden keine Secrets benötigt.

Ein neues Release anlegen: Tag erstellen und auf GitHub ein Release veröffentlichen (nicht nur als Entwurf speichern) – der Workflow startet danach automatisch. Bei einem manuellen Lauf entstehen nur die Artifacts, kein Release. Der Update-Checker liest `releases/latest` der GitHub-API und vergleicht die Version mit der App-Version.

## Daten & Offline

Donote sendet keine Daten an Dritte, nutzt keine Konten und keine Cloud. Einzige Netzwerkverbindung ist die optionale Update-Prüfung gegen die GitHub-API (abschaltbar unter **Einstellungen → Updates**).

- **Desktop-App (macOS):** `~/Library/Application Support/Donote/`
  - `workspace.json` – Boards, Notizen, Verbindungen, gespeicherte Ideen und Einstellungen (atomar geschrieben über temporäre Datei + Umbenennen).
  - `media/` – importierte Bilder als unveränderte Originaldateien.
  - Der Datenordner lässt sich in der App unter **Einstellungen → Daten & Offline** öffnen (nur in der Desktop-App).
- **Browser-Vorschau:** `localStorage` (`donote:workspace:v1`) und `IndexedDB` (`donote-media`).
- **Beim Schließen** wird ein anstehender Speichervorgang über IPC abgeschlossen, bevor das Fenster schließt.

## Bedienung & Tastenkürzel

| Aktion | Kürzel / Geste |
| --- | --- |
| Neues Board | `⌘N` |
| Rückgängig / Wiederholen | `⌘Z` / `⇧⌘Z` (oder `⌘Y`) |
| Karte(n) duplizieren | `⌘D` |
| Alles auswählen | `⌘A` |
| Werkzeuge | `V` Auswählen · `G` Verschieben · `H` Canvas bewegen |
| Auswahl löschen | `Delete` oder `Backspace` |
| Auswahl aufheben | `Esc` |
| Mehrfachauswahl | Werkzeug „Mehrfachauswahl“ + Klicken oder Rahmen ziehen, oder `⇧` + Klick |
| Canvas verschieben | Leertaste + Ziehen, Werkzeug „Canvas bewegen“ oder Ziehen auf freier Fläche |
| Zoomen | `⌘+` / `⌘−` / `⌘0`, Trackpad-Pinch, `⌘` + Mausrad |
| Verbindung ziehen | Maus auf eine Karte → runder Port am linken/rechten Rand |
| Bild in Vollbild öffnen | Doppelklick auf das Bild oder Lupen-Button |
| Idee neu kombinieren | `⌘↵` im Ideenfinder |
| Tutorial-Schritte | `←` / `→`, `Esc` beendet die Einführung |

## Architektur

```
electron/            Electron-Hauptprozess und Preload (CommonJS)
  main.cjs           Fenster, Menü, IPC, atomares Speichern, Medienprotokoll, Bildimport, Board-Dateien, Updates
  preload.cjs        sichere Bridge (contextIsolation, sandbox)
src/
  components/        Sidebar, Inspector, Lightbox, Karten, Icon-Editor, Onboarding, Tour, Modals, Toast, Logo …
  data/              Themes, Ideen-Bausteine, Vorlagen, Notizfarben
  i18n/              Wörterbücher Deutsch/Englisch und useT()
  lib/               Speicher, Autosave, Seed/Tutorial, Typen, Formatierung, Ideengenerator, Board-Import/Export, Updates
  store/             Zustand-Store mit Historie
  views/             Boards-, Board-, Ideen- und Einstellungsansicht
  styles.css         komplettes Designsystem über CSS-Variablen
public/samples/      Demo-Bilder (echte JPEGs)
scripts/make-icon.mjs erzeugt App-Icon (PNG/ICNS) und Favicon
build/               Icon-Ressourcen für electron-builder
```

- **Stack:** Electron 45, React 19, TypeScript 7, Vite 8, Zustand 5, lucide-react, electron-builder 26.
- **Sicherheit:** `contextIsolation`, `sandbox`, deaktiviertes `nodeIntegration`, strenge CSP, keine externen Skripte oder Fonts, blockierte Navigation und Fensteröffnung, Medienzugriff nur über das eigene Protokoll `donote-asset://media/<key>` mit Pfadprüfung.
- **Fenster:** `hiddenInset`-Titelleiste auf macOS mit 32 px Drag-Streifen, eigenes Menü, Mindestgröße 1020 × 680.
- **Speicherung:** Im Desktop schreibt der Hauptprozess `workspace.json` atomar; Bilder werden beim Import in `media/` kopiert und über das eigene Protokoll geladen. Im Browser übernimmt ein Fallback mit `localStorage` und `IndexedDB` dieselbe Aufgabe.
- **Board-Format:** `{ format: "donote-board", version: 1, board, assets }` – Bilder liegen als Base64 in `assets` und werden beim Import wieder als Originaldateien in `media/` abgelegt.
- **Updates:** `main.cjs` fragt die GitHub-API ab, lädt das passende ZIP (oder DMG), entpackt es mit `ditto` und ersetzt das laufende App-Bundle über ein kurzes Shell-Skript, danach startet Donote neu.

## Lizenz

UNLICENSED – internes Projekt von Hardline Games.
