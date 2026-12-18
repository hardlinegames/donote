import { Check, FolderOpen, LayoutGrid, Palette, RotateCcw, ShieldCheck, Type } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { CanvasPattern, Density, FontChoice } from '../lib/types';
import { ACCENTS, THEMES, readableInk, resolveAccent } from '../data/themes';
import { openDataFolder, isDesktop } from '../lib/storage';

const PATTERNS: { id: CanvasPattern; label: string }[] = [
  { id: 'dots', label: 'Punkte' },
  { id: 'grid', label: 'Raster' },
  { id: 'lines', label: 'Linien' },
  { id: 'plain', label: 'Ruhig' },
];

const FONTS: { id: FontChoice; label: string; hint: string }[] = [
  { id: 'sans', label: 'Sans', hint: 'SF Pro · klar & schnell' },
  { id: 'serif', label: 'Serif', hint: 'New York · redaktionell' },
  { id: 'mono', label: 'Mono', hint: 'SF Mono · technisch' },
];

const DENSITIES: { id: Density; label: string }[] = [
  { id: 'comfortable', label: 'Komfortabel' },
  { id: 'compact', label: 'Kompakt' },
];

export function SettingsView() {
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const resetSettings = useAppStore((state) => state.resetSettings);
  const notify = useAppStore((state) => state.notify);

  const accent = resolveAccent(settings);
  const isCustomAccent =
    settings.accent !== null &&
    settings.accent !== undefined &&
    !ACCENTS.some((item) => item.value.toLowerCase() === settings.accent?.toLowerCase());
  const defaultAccentForTheme = THEMES.find((theme) => theme.id === settings.theme)?.defaultAccent ?? accent;

  const handleOpenFolder = async () => {
    const opened = await openDataFolder();
    if (!opened) notify('Datenordner ist nur in der Desktop-App verfügbar.');
  };

  const handleReset = () => {
    resetSettings();
    notify('Darstellung auf Standard zurückgesetzt.');
  };

  return (
    <div className="page view-scroll settings-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">Anpassen</span>
          <h1 className="page-title">Dein Arbeitsraum</h1>
          <p className="page-subtitle">Farbe, Canvas und Schrift – so, wie du am besten denkst. Jede Änderung gilt sofort.</p>
        </div>
      </header>

      <div className="settings-stack">
        <section className="settings-card" aria-labelledby="settings-appearance">
          <div className="settings-card-head">
            <span className="settings-card-icon">
              <Palette size={19} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h2 id="settings-appearance">Erscheinungsbild</h2>
              <p>Wähle eine Stimmung für den ganzen Arbeitsraum.</p>
            </div>
          </div>

          <div className="theme-grid" role="radiogroup" aria-label="Farbschema">
            {THEMES.map((theme) => {
              const active = settings.theme === theme.id;
              const vars = theme.vars;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`theme-option ${active ? 'is-selected' : ''}`}
                  onClick={() => updateSettings({ theme: theme.id, accent: null })}
                >
                  <span
                    className="theme-preview"
                    style={{ background: vars['--bg'], borderColor: vars['--border-strong'] }}
                    aria-hidden="true"
                  >
                    <span className="tp-sidebar" style={{ background: vars['--bg-soft'] }}>
                      <i style={{ background: vars['--muted'] }} />
                      <i style={{ background: vars['--muted'] }} />
                      <i style={{ background: vars['--muted'] }} />
                    </span>
                    <span className="tp-main">
                      <span className="tp-panel" style={{ background: vars['--panel'], borderColor: vars['--border'] }}>
                        <i style={{ background: vars['--text'], opacity: 0.78 }} />
                        <i style={{ background: vars['--muted'], opacity: 0.5 }} />
                        <i style={{ background: vars['--muted'], opacity: 0.5 }} />
                      </span>
                      <span className="tp-panel tp-panel-small" style={{ background: vars['--panel-2'], borderColor: vars['--border'] }}>
                        <i style={{ background: theme.defaultAccent }} />
                      </span>
                    </span>
                    {active && (
                      <span className="theme-check" style={{ background: vars['--text'], color: vars['--bg'] }}>
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className="theme-name">{theme.name}</span>
                  <span className="theme-hint">{theme.hint}</span>
                </button>
              );
            })}
          </div>

          <div className="accent-row">
            <span className="inspector-label">Akzentfarbe</span>
            <div className="accent-list">
              <button
                type="button"
                className={`accent-option ${settings.accent === null ? 'is-selected' : ''}`}
                onClick={() => updateSettings({ accent: null })}
                aria-pressed={settings.accent === null}
                title="Akzentfarbe des Themes verwenden"
              >
                <span className="accent-swatch accent-default" style={{ background: `linear-gradient(135deg, ${defaultAccentForTheme} 50%, var(--panel-3) 50%)` }}>
                  {settings.accent === null && <Check size={13} strokeWidth={3} style={{ color: readableInk(defaultAccentForTheme) }} aria-hidden="true" />}
                </span>
                <span>Standard</span>
              </button>
              {ACCENTS.map((item) => {
                const active = settings.accent?.toLowerCase() === item.value.toLowerCase();
                return (
                  <button
                    key={item.value}
                    type="button"
                    className={`accent-option ${active ? 'is-selected' : ''}`}
                    onClick={() => updateSettings({ accent: item.value })}
                    aria-pressed={active}
                    title={item.name}
                  >
                    <span className="accent-swatch" style={{ background: item.value }}>
                      {active && <Check size={13} strokeWidth={3} style={{ color: readableInk(item.value) }} aria-hidden="true" />}
                    </span>
                    <span>{item.name}</span>
                  </button>
                );
              })}
              <label className={`accent-option accent-custom ${isCustomAccent ? 'is-selected' : ''}`} title="Eigene Akzentfarbe wählen">
                <input
                  type="color"
                  value={settings.accent ?? accent}
                  onChange={(event) => updateSettings({ accent: event.target.value })}
                  aria-label="Eigene Akzentfarbe wählen"
                />
                <span className="accent-swatch accent-custom-swatch" style={{ background: isCustomAccent ? accent : 'conic-gradient(#ff8f6b, #f0b35b, #c8f169, #5fd4b0, #5aa9f8, #a78bfa, #f472b6, #ff8f6b)' }}>
                  {isCustomAccent && <Check size={13} strokeWidth={3} style={{ color: readableInk(accent) }} aria-hidden="true" />}
                </span>
                <span>Eigene</span>
              </label>
            </div>
          </div>
        </section>

        <div className="settings-cols">
          <section className="settings-card" aria-labelledby="settings-canvas">
            <div className="settings-card-head">
              <span className="settings-card-icon">
                <LayoutGrid size={19} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <div>
                <h2 id="settings-canvas">Canvas &amp; Karten</h2>
                <p>Bestimme, wie sich deine Denkfläche anfühlt.</p>
              </div>
            </div>

            <div className="setting-block">
              <span className="inspector-label">Hintergrund</span>
              <div className="pattern-grid" role="radiogroup" aria-label="Canvas-Hintergrund">
                {PATTERNS.map((item) => {
                  const active = settings.pattern === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`pattern-option ${active ? 'is-selected' : ''}`}
                      onClick={() => updateSettings({ pattern: item.id })}
                    >
                      <span className={`pattern-preview pattern-preview-${item.id}`} aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="setting-block">
              <div className="slider-head">
                <label htmlFor="corners-range" className="inspector-label">
                  Eckenrundung
                </label>
                <span className="slider-value">{settings.corners} px</span>
              </div>
              <div className="slider-row">
                <input
                  id="corners-range"
                  type="range"
                  min={6}
                  max={28}
                  step={1}
                  value={settings.corners}
                  onChange={(event) => updateSettings({ corners: Number(event.target.value) })}
                />
                <span className="corner-sample" style={{ borderRadius: settings.corners }} aria-hidden="true" />
              </div>
            </div>

            <div className="setting-block">
              <span className="inspector-label">Dichte</span>
              <div className="segmented segmented-wide" role="group" aria-label="Dichte der Oberfläche">
                {DENSITIES.map((item) => {
                  const active = settings.density === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={active ? 'is-active' : ''}
                      onClick={() => updateSettings({ density: item.id })}
                      aria-pressed={active}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <p className="inspector-hint">Kompakt zeigt mehr Boards und Karten auf einmal.</p>
            </div>
          </section>

          <section className="settings-card" aria-labelledby="settings-type">
            <div className="settings-card-head">
              <span className="settings-card-icon">
                <Type size={19} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <div>
                <h2 id="settings-type">Typografie &amp; Bewegung</h2>
                <p>Schrift, Größe und Ruhe für lange Denksitzungen.</p>
              </div>
            </div>

            <div className="setting-block">
              <span className="inspector-label">Schrift</span>
              <div className="font-grid" role="radiogroup" aria-label="Schriftart">
                {FONTS.map((font) => {
                  const active = settings.font === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`font-option font-option-${font.id} ${active ? 'is-selected' : ''}`}
                      onClick={() => updateSettings({ font: font.id })}
                    >
                      <span className="font-aa" aria-hidden="true">
                        Aa
                      </span>
                      <strong>{font.label}</strong>
                      <span>{font.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="setting-block">
              <div className="slider-head">
                <label htmlFor="font-scale-range" className="inspector-label">
                  Schriftgröße
                </label>
                <span className="slider-value">{Math.round(settings.fontScale * 100)} %</span>
              </div>
              <input
                id="font-scale-range"
                type="range"
                min={0.9}
                max={1.15}
                step={0.05}
                value={settings.fontScale}
                onChange={(event) => updateSettings({ fontScale: Number(event.target.value) })}
              />
              <p className="type-sample">Ideen brauchen Raum.</p>
            </div>

            <div className="setting-block setting-toggle-row">
              <div>
                <span className="toggle-title">Ruhige Oberfläche</span>
                <p className="inspector-hint">Blendet Übergänge und Würfel-Animationen aus.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.reduceMotion}
                aria-label="Ruhige Oberfläche"
                className={`switch ${settings.reduceMotion ? 'is-on' : ''}`}
                onClick={() => updateSettings({ reduceMotion: !settings.reduceMotion })}
              >
                <span className="switch-thumb" />
              </button>
            </div>
          </section>
        </div>

        <section className="settings-card settings-data" aria-labelledby="settings-data">
          <div className="settings-card-head">
            <span className="settings-card-icon">
              <ShieldCheck size={19} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h2 id="settings-data">Daten &amp; Offline</h2>
              <p>Alles bleibt auf diesem Mac. Keine Konten, keine Cloud, keine Netzwerkanfragen.</p>
            </div>
          </div>

          <div className="data-layout">
            <div className="data-facts">
              <span>
                <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                Boards, Notizen und Ideen liegen in einer lokalen Datei.
              </span>
              <span>
                <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                Bilder werden als Originaldateien im lokalen Medienordner gespeichert.
              </span>
              <span>
                <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                Jede Änderung wird automatisch und verzögerungsfrei gespeichert.
              </span>
              {!isDesktop && (
                <span className="data-preview-note">
                  Vorschau im Browser: Daten liegen in diesem Browserprofil. Die fertige App speichert im lokalen Datenordner.
                </span>
              )}
            </div>
            <div className="data-actions">
              {isDesktop && (
                <button type="button" className="btn btn-outline" onClick={() => void handleOpenFolder()}>
                  <FolderOpen size={16} strokeWidth={1.9} aria-hidden="true" />
                  Datenordner öffnen
                </button>
              )}
              <button type="button" className="btn btn-ghost" onClick={handleReset}>
                <RotateCcw size={16} strokeWidth={1.9} aria-hidden="true" />
                Darstellung zurücksetzen
              </button>
            </div>
          </div>
          <p className="data-footnote">Tastenkürzel: ⌘N neues Board · ⌘Z rückgängig · ⌘↵ neue Idee kombinieren.</p>
        </section>
      </div>
    </div>
  );
}
