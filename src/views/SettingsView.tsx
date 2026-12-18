import { useState } from 'react';
import {
  Check,
  CloudDownload,
  Download,
  FolderOpen,
  Info,
  Languages,
  LayoutGrid,
  Loader2,
  Palette,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Type,
  User,
  type LucideIcon,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { CanvasPattern, Density, FontChoice, Language } from '../lib/types';
import { ACCENTS, THEMES, readableInk, resolveAccent } from '../data/themes';
import { openDataFolder, isDesktop } from '../lib/storage';
import { useT } from '../i18n/useT';

type SectionId = 'profile' | 'design' | 'language' | 'updates' | 'data' | 'about';

const SECTIONS: { id: SectionId; labelKey: string; Icon: LucideIcon }[] = [
  { id: 'profile', labelKey: 'settings.navProfile', Icon: User },
  { id: 'design', labelKey: 'settings.navDesign', Icon: Palette },
  { id: 'language', labelKey: 'settings.navLanguage', Icon: Languages },
  { id: 'updates', labelKey: 'settings.navUpdates', Icon: CloudDownload },
  { id: 'data', labelKey: 'settings.navData', Icon: ShieldCheck },
  { id: 'about', labelKey: 'settings.navAbout', Icon: Info },
];

const PATTERN_IDS: CanvasPattern[] = ['dots', 'grid', 'lines', 'plain'];
const FONT_IDS: FontChoice[] = ['sans', 'serif', 'mono'];
const DENSITY_IDS: Density[] = ['comfortable', 'compact'];
const LANGUAGES: { id: Language; hintKey: string; label: string }[] = [
  { id: 'de', hintKey: 'settings.languageDeHint', label: 'Deutsch' },
  { id: 'en', hintKey: 'settings.languageEnHint', label: 'English' },
];

function greetingKey(hour: number): string {
  if (hour >= 5 && hour < 12) return 'boards.greetMorning';
  if (hour >= 12 && hour < 18) return 'boards.greetDay';
  if (hour >= 18 && hour < 23) return 'boards.greetEvening';
  return 'boards.greetNight';
}

export function SettingsView() {
  const t = useT();
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const resetSettings = useAppStore((state) => state.resetSettings);
  const notify = useAppStore((state) => state.notify);
  const updateStatus = useAppStore((state) => state.updateStatus);
  const updateInfo = useAppStore((state) => state.updateInfo);
  const updateProgress = useAppStore((state) => state.updateProgress);
  const updateError = useAppStore((state) => state.updateError);
  const checkUpdates = useAppStore((state) => state.checkUpdates);
  const installUpdate = useAppStore((state) => state.installUpdate);
  const setOnboardingOpen = useAppStore((state) => state.setOnboardingOpen);

  const [section, setSection] = useState<SectionId>('profile');

  const accent = resolveAccent(settings);
  const isCustomAccent =
    settings.accent !== null &&
    settings.accent !== undefined &&
    !ACCENTS.some((item) => item.value.toLowerCase() === settings.accent?.toLowerCase());
  const defaultAccentForTheme = THEMES.find((theme) => theme.id === settings.theme)?.defaultAccent ?? accent;
  const cleanName = settings.username.trim();
  const greeting = cleanName
    ? `${t(greetingKey(new Date().getHours()))}, ${cleanName}`
    : `${t(greetingKey(new Date().getHours()))}, ${t('settings.noName')}`;

  const handleOpenFolder = async () => {
    const opened = await openDataFolder();
    if (!opened) notify(t('settings.dataFolderBrowser'));
  };

  const handleReset = () => {
    resetSettings();
    notify(t('settings.appearanceReset'));
  };

  const errorText = (error: string | null) => {
    if (!error) return '';
    if (error === 'desktopOnly') return t('settings.desktopOnly');
    return t('settings.updateError', { error });
  };

  const busy = updateStatus === 'checking' || updateStatus === 'downloading' || updateStatus === 'installing';

  return (
    <div className="page view-scroll settings-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">{t('settings.eyebrow')}</span>
          <h1 className="page-title">{t('settings.title')}</h1>
          <p className="page-subtitle">{t('settings.subtitle')}</p>
        </div>
      </header>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label={t('settings.navAria')}>
          {SECTIONS.map(({ id, labelKey, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                className={`settings-nav-item ${active ? 'is-active' : ''}`}
                onClick={() => setSection(id)}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                <span>{t(labelKey)}</span>
                {id === 'updates' && (updateStatus === 'available' || updateStatus === 'downloading' || updateStatus === 'installing') && (
                  <span className="settings-nav-dot" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="settings-panel">
          {section === 'profile' && (
            <>
              <section className="settings-card">
                <div className="settings-card-head">
                  <span className="settings-card-icon">
                    <User size={19} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <div>
                    <h2>{t('settings.profileTitle')}</h2>
                    <p>{t('settings.profileDesc')}</p>
                  </div>
                </div>
                <div className="setting-block">
                  <label className="inspector-label" htmlFor="settings-username">
                    {t('settings.nameLabel')}
                  </label>
                  <input
                    id="settings-username"
                    className="text-input"
                    value={settings.username}
                    onChange={(event) => updateSettings({ username: event.target.value })}
                    placeholder={t('settings.namePlaceholder')}
                    maxLength={40}
                    autoComplete="off"
                  />
                  <p className="inspector-hint">{t('settings.nameHint')}</p>
                </div>
                <div className="setting-block">
                  <span className="inspector-label">{t('settings.greetingPreview')}</span>
                  <div className="greeting-preview">{greeting}</div>
                </div>
              </section>
            </>
          )}

          {section === 'design' && (
            <div className="settings-stack">
              <section className="settings-card" aria-labelledby="settings-appearance">
                <div className="settings-card-head">
                  <span className="settings-card-icon">
                    <Palette size={19} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 id="settings-appearance">{t('settings.designAppearanceTitle')}</h2>
                    <p>{t('settings.designAppearanceDesc')}</p>
                  </div>
                </div>

                <div className="theme-grid" role="radiogroup" aria-label={t('settings.colorScheme')}>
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
                        <span className="theme-name">{t(`theme.${theme.id}.name`)}</span>
                        <span className="theme-hint">{t(`theme.${theme.id}.hint`)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="accent-row">
                  <span className="inspector-label">{t('accent.label')}</span>
                  <div className="accent-list">
                    <button
                      type="button"
                      className={`accent-option ${settings.accent === null ? 'is-selected' : ''}`}
                      onClick={() => updateSettings({ accent: null })}
                      aria-pressed={settings.accent === null}
                      title={t('settings.accentDefaultTitle')}
                    >
                      <span className="accent-swatch accent-default" style={{ background: `linear-gradient(135deg, ${defaultAccentForTheme} 50%, var(--panel-3) 50%)` }}>
                        {settings.accent === null && <Check size={13} strokeWidth={3} style={{ color: readableInk(defaultAccentForTheme) }} aria-hidden="true" />}
                      </span>
                      <span>{t('accent.default')}</span>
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
                          title={t(`accent.${item.key}`)}
                        >
                          <span className="accent-swatch" style={{ background: item.value }}>
                            {active && <Check size={13} strokeWidth={3} style={{ color: readableInk(item.value) }} aria-hidden="true" />}
                          </span>
                          <span>{t(`accent.${item.key}`)}</span>
                        </button>
                      );
                    })}
                    <label className={`accent-option accent-custom ${isCustomAccent ? 'is-selected' : ''}`} title={t('settings.accentCustomTitle')}>
                      <input
                        type="color"
                        value={settings.accent ?? accent}
                        onChange={(event) => updateSettings({ accent: event.target.value })}
                        aria-label={t('settings.accentCustomAria')}
                      />
                      <span className="accent-swatch accent-custom-swatch" style={{ background: isCustomAccent ? accent : 'conic-gradient(#ff8f6b, #f0b35b, #c8f169, #5fd4b0, #5aa9f8, #a78bfa, #f472b6, #ff8f6b)' }}>
                        {isCustomAccent && <Check size={13} strokeWidth={3} style={{ color: readableInk(accent) }} aria-hidden="true" />}
                      </span>
                      <span>{t('accent.custom')}</span>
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
                      <h2 id="settings-canvas">{t('settings.canvasTitle')}</h2>
                      <p>{t('settings.canvasDesc')}</p>
                    </div>
                  </div>

                  <div className="setting-block">
                    <span className="inspector-label">{t('settings.background')}</span>
                    <div className="pattern-grid" role="radiogroup" aria-label={t('settings.backgroundAria')}>
                      {PATTERN_IDS.map((id) => {
                        const active = settings.pattern === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={`pattern-option ${active ? 'is-selected' : ''}`}
                            onClick={() => updateSettings({ pattern: id })}
                          >
                            <span className={`pattern-preview pattern-preview-${id}`} aria-hidden="true" />
                            <span>{t(`pattern.${id}`)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="setting-block">
                    <div className="slider-head">
                      <label htmlFor="corners-range" className="inspector-label">
                        {t('settings.corners')}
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
                    <span className="inspector-label">{t('density.label')}</span>
                    <div className="segmented segmented-wide" role="group" aria-label={t('settings.densityAria')}>
                      {DENSITY_IDS.map((id) => {
                        const active = settings.density === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            className={active ? 'is-active' : ''}
                            onClick={() => updateSettings({ density: id })}
                            aria-pressed={active}
                          >
                            {t(`density.${id}`)}
                          </button>
                        );
                      })}
                    </div>
                    <p className="inspector-hint">{t('settings.densityHint')}</p>
                  </div>
                </section>

                <section className="settings-card" aria-labelledby="settings-type">
                  <div className="settings-card-head">
                    <span className="settings-card-icon">
                      <Type size={19} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                    <div>
                      <h2 id="settings-type">{t('settings.typeTitle')}</h2>
                      <p>{t('settings.typeDesc')}</p>
                    </div>
                  </div>

                  <div className="setting-block">
                    <span className="inspector-label">{t('font.label')}</span>
                    <div className="font-grid" role="radiogroup" aria-label={t('settings.fontAria')}>
                      {FONT_IDS.map((id) => {
                        const active = settings.font === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={`font-option font-option-${id} ${active ? 'is-selected' : ''}`}
                            onClick={() => updateSettings({ font: id })}
                          >
                            <span className="font-aa" aria-hidden="true">
                              Aa
                            </span>
                            <strong>{t(`font.${id}`)}</strong>
                            <span>{t(`font.${id}.hint`)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="setting-block">
                    <div className="slider-head">
                      <label htmlFor="font-scale-range" className="inspector-label">
                        {t('settings.fontSize')}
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
                    <p className="type-sample">{t('font.sansSample')}</p>
                  </div>

                  <div className="setting-block setting-toggle-row">
                    <div>
                      <span className="toggle-title">{t('settings.reduceMotion')}</span>
                      <p className="inspector-hint">{t('settings.reduceMotionHint')}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.reduceMotion}
                      aria-label={t('settings.reduceMotion')}
                      className={`switch ${settings.reduceMotion ? 'is-on' : ''}`}
                      onClick={() => updateSettings({ reduceMotion: !settings.reduceMotion })}
                    >
                      <span className="switch-thumb" />
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}

          {section === 'language' && (
            <section className="settings-card">
              <div className="settings-card-head">
                <span className="settings-card-icon">
                  <Languages size={19} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <h2>{t('settings.languageTitle')}</h2>
                  <p>{t('settings.languageDesc')}</p>
                </div>
              </div>
              <div className="language-grid" role="radiogroup" aria-label={t('settings.languageTitle')}>
                {LANGUAGES.map((language) => {
                  const active = settings.language === language.id;
                  return (
                    <button
                      key={language.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`language-option ${active ? 'is-selected' : ''}`}
                      onClick={() => updateSettings({ language: language.id })}
                    >
                      <span className="language-flag" aria-hidden="true">
                        {language.id === 'de' ? 'DE' : 'EN'}
                      </span>
                      <span className="language-copy">
                        <strong>{language.label}</strong>
                        <span>{t(language.hintKey)}</span>
                      </span>
                      {active && <Check size={16} strokeWidth={2.6} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <p className="inspector-hint language-hint">{t('settings.languageHint')}</p>
            </section>
          )}

          {section === 'updates' && (
            <section className="settings-card">
              <div className="settings-card-head">
                <span className="settings-card-icon">
                  <CloudDownload size={19} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <h2>{t('settings.updatesTitle')}</h2>
                  <p>{t('settings.updatesDesc')}</p>
                </div>
              </div>

              <div className="updates-layout">
                <dl className="meta-list updates-meta">
                  <div>
                    <dt>{t('settings.currentVersion')}</dt>
                    <dd>v{__APP_VERSION__}</dd>
                  </div>
                  {updateInfo && (
                    <div>
                      <dt>{t('settings.latestVersion')}</dt>
                      <dd>v{updateInfo.latest}</dd>
                    </div>
                  )}
                </dl>

                <div className="updates-status" role="status" aria-live="polite">
                  {updateStatus === 'idle' && <span>{isDesktop ? '' : t('settings.desktopOnly')}</span>}
                  {updateStatus === 'checking' && (
                    <span className="updates-line">
                      <Loader2 size={15} className="spin" aria-hidden="true" />
                      {t('settings.checking')}
                    </span>
                  )}
                  {updateStatus === 'uptodate' && (
                    <span className="updates-line is-ok">
                      <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                      {t('settings.upToDate')}
                    </span>
                  )}
                  {updateStatus === 'available' && updateInfo && (
                    <span className="updates-line is-new">
                      <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
                      {t('settings.available', { version: updateInfo.latest })}
                    </span>
                  )}
                  {updateStatus === 'downloading' && (
                    <span className="updates-line">
                      <Loader2 size={15} className="spin" aria-hidden="true" />
                      {t('settings.downloading', { percent: updateProgress })}
                    </span>
                  )}
                  {updateStatus === 'installing' && (
                    <span className="updates-line is-ok">
                      <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                      {t('settings.installDone')}
                    </span>
                  )}
                  {updateStatus === 'error' && <span className="updates-line is-error">{errorText(updateError)}</span>}
                </div>

                {updateStatus === 'available' && updateInfo?.notes && (
                  <div className="update-notes">
                    <span className="inspector-label">{t('settings.releaseNotes')}</span>
                    <p>{updateInfo.notes}</p>
                  </div>
                )}

                <div className="updates-actions">
                  <button type="button" className="btn btn-outline" onClick={() => void checkUpdates(true)} disabled={busy}>
                    {updateStatus === 'checking' ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <RefreshCw size={16} strokeWidth={1.9} aria-hidden="true" />}
                    {t('settings.checkNow')}
                  </button>
                  {updateStatus === 'available' && (
                    <button type="button" className="btn btn-primary" onClick={() => void installUpdate()} disabled={busy}>
                      <Download size={16} strokeWidth={2} aria-hidden="true" />
                      {t('settings.downloadInstall')}
                    </button>
                  )}
                </div>
              </div>

              {isDesktop && (
                <div className="setting-block setting-toggle-row">
                  <div>
                    <span className="toggle-title">{t('settings.autoCheck')}</span>
                    <p className="inspector-hint">{t('settings.autoCheckHint')}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.autoCheckUpdates}
                    aria-label={t('settings.autoCheck')}
                    className={`switch ${settings.autoCheckUpdates ? 'is-on' : ''}`}
                    onClick={() => updateSettings({ autoCheckUpdates: !settings.autoCheckUpdates })}
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>
              )}
            </section>
          )}

          {section === 'data' && (
            <section className="settings-card" aria-labelledby="settings-data">
              <div className="settings-card-head">
                <span className="settings-card-icon">
                  <ShieldCheck size={19} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="settings-data">{t('settings.dataTitle')}</h2>
                  <p>{t('settings.dataDesc')}</p>
                </div>
              </div>

              <div className="data-layout">
                <div className="data-facts">
                  <span>
                    <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                    {t('settings.dataFact1')}
                  </span>
                  <span>
                    <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                    {t('settings.dataFact2')}
                  </span>
                  <span>
                    <Check size={15} strokeWidth={2.4} aria-hidden="true" />
                    {t('settings.dataFact3')}
                  </span>
                  {!isDesktop && <span className="data-preview-note">{t('settings.dataPreview')}</span>}
                </div>
                <div className="data-actions">
                  {isDesktop && (
                    <button type="button" className="btn btn-outline" onClick={() => void handleOpenFolder()}>
                      <FolderOpen size={16} strokeWidth={1.9} aria-hidden="true" />
                      {t('settings.openDataFolder')}
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost" onClick={handleReset}>
                    <RotateCcw size={16} strokeWidth={1.9} aria-hidden="true" />
                    {t('settings.resetAppearance')}
                  </button>
                </div>
              </div>
              <p className="data-footnote">{t('settings.dataFootnote')}</p>
            </section>
          )}

          {section === 'about' && (
            <section className="settings-card about-card">
              <div className="settings-card-head">
                <span className="settings-card-icon">
                  <Info size={19} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <h2>{t('settings.aboutTitle')}</h2>
                  <p>{t('settings.aboutDesc')}</p>
                </div>
              </div>
              <div className="about-hero">
                <span className="about-name">donote</span>
                <span className="about-version">{t('settings.aboutVersion', { version: __APP_VERSION__ })}</span>
                <p>{t('settings.aboutOffline')}</p>
                <p className="about-by">{t('settings.aboutMadeBy')}</p>
              </div>
              <div className="setting-block setting-toggle-row">
                <div>
                  <span className="toggle-title">{t('settings.aboutTutorial')}</span>
                  <p className="inspector-hint">{t('settings.aboutTutorialHint')}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setOnboardingOpen(true);
                    useAppStore.getState().setView({ name: 'boards' });
                  }}
                >
                  <Sparkles size={15} strokeWidth={1.9} aria-hidden="true" />
                  {t('onboarding.start')}
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
