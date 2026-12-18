import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { ACCENTS, THEMES, readableInk, resolveAccent } from '../data/themes';
import { useT } from '../i18n/useT';
import { LogoMark } from './Logo';
import { createTutorialBoard } from '../lib/seed';

const STEP_KEYS = ['onboarding.stepProfile', 'onboarding.stepStyle', 'onboarding.stepLanguage', 'onboarding.stepFinish'];

export function Onboarding() {
  const t = useT();
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const [step, setStep] = useState(0);
  const accent = resolveAccent(settings);
  const isCustomAccent = settings.accent !== null && !ACCENTS.some((item) => item.value.toLowerCase() === settings.accent?.toLowerCase());

  const next = () => setStep((current) => Math.min(STEP_KEYS.length - 1, current + 1));
  const back = () => setStep((current) => Math.max(0, current - 1));

  const finish = () => {
    const state = useAppStore.getState();
    const tutorial = createTutorialBoard();
    state.updateSettings({ onboarded: true });
    useAppStore.setState({
      onboardingOpen: false,
      workspace: { ...state.workspace, boards: [tutorial, ...state.workspace.boards], updatedAt: Date.now() },
      past: [...state.past, state.workspace],
      future: [],
      view: { name: 'board', boardId: tutorial.id },
    });
    state.setTourActive(true);
  };

  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-label={t('onboarding.welcomeTitle')}>
      <div className="onboarding-shell">
        <aside className="onboarding-side">
          <div className="onboarding-brand">
            <LogoMark size={38} />
            <div>
              <span className="onboarding-wordmark">donote</span>
              <span className="onboarding-version">v{__APP_VERSION__}</span>
            </div>
          </div>
          <h1>{t('onboarding.welcomeTitle')}</h1>
          <p>{t('onboarding.welcomeBody')}</p>
          <ol className="onboarding-steps">
            {STEP_KEYS.map((key, index) => (
              <li key={key} className={`${index === step ? 'is-active' : ''} ${index < step ? 'is-done' : ''}`}>
                <span className="onboarding-step-num">{index < step ? <Check size={13} strokeWidth={3} /> : index + 1}</span>
                <span>{t(key)}</span>
              </li>
            ))}
          </ol>
          <div className="onboarding-side-foot">
            <span className="offline-pill">
              <span className="offline-dot" aria-hidden="true" />
              {t('settings.aboutOffline')}
            </span>
          </div>
        </aside>

        <section className="onboarding-main">
          {step === 0 && (
            <div className="onboarding-pane">
              <span className="eyebrow">{t('onboarding.stepProfile')}</span>
              <h2>{t('onboarding.nameTitle')}</h2>
              <p>{t('onboarding.nameBody')}</p>
              <label className="sr-only" htmlFor="onboarding-name">
                {t('onboarding.namePlaceholder')}
              </label>
              <input
                id="onboarding-name"
                className="text-input text-input-lg onboarding-name-input"
                value={settings.username}
                onChange={(event) => updateSettings({ username: event.target.value })}
                placeholder={t('onboarding.namePlaceholder')}
                maxLength={40}
                autoFocus
                autoComplete="off"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') next();
                }}
              />
              <p className="onboarding-greeting">{settings.username.trim() ? `${t('onboarding.stepProfile')}: ${settings.username.trim()}` : t('settings.nameHint')}</p>
            </div>
          )}

          {step === 1 && (
            <div className="onboarding-pane">
              <span className="eyebrow">{t('onboarding.stepStyle')}</span>
              <h2>{t('onboarding.styleTitle')}</h2>
              <p>{t('onboarding.styleBody')}</p>
              <div className="theme-grid onboarding-themes" role="radiogroup" aria-label={t('settings.colorScheme')}>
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
                      <span className="theme-preview" style={{ background: vars['--bg'], borderColor: vars['--border-strong'] }} aria-hidden="true">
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
                  >
                    <span className="accent-swatch accent-default" style={{ background: `linear-gradient(135deg, ${THEMES.find((theme) => theme.id === settings.theme)?.defaultAccent} 50%, var(--panel-3) 50%)` }}>
                      {settings.accent === null && <Check size={13} strokeWidth={3} style={{ color: readableInk(THEMES.find((theme) => theme.id === settings.theme)?.defaultAccent ?? accent) }} aria-hidden="true" />}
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
                      >
                        <span className="accent-swatch" style={{ background: item.value }}>
                          {active && <Check size={13} strokeWidth={3} style={{ color: readableInk(item.value) }} aria-hidden="true" />}
                        </span>
                        <span>{t(`accent.${item.key}`)}</span>
                      </button>
                    );
                  })}
                  <label className={`accent-option accent-custom ${isCustomAccent ? 'is-selected' : ''}`}>
                    <input type="color" value={settings.accent ?? accent} onChange={(event) => updateSettings({ accent: event.target.value })} aria-label={t('settings.accentCustomAria')} />
                    <span className="accent-swatch accent-custom-swatch" style={{ background: isCustomAccent ? accent : 'conic-gradient(#ff8f6b, #f0b35b, #c8f169, #5fd4b0, #5aa9f8, #a78bfa, #f472b6, #ff8f6b)' }} />
                    <span>{t('accent.custom')}</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="onboarding-pane">
              <span className="eyebrow">{t('onboarding.stepLanguage')}</span>
              <h2>{t('onboarding.languageTitle')}</h2>
              <p>{t('onboarding.languageBody')}</p>
              <div className="language-grid" role="radiogroup" aria-label={t('onboarding.languageTitle')}>
                {(['de', 'en'] as const).map((language) => {
                  const active = settings.language === language;
                  return (
                    <button
                      key={language}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`language-option ${active ? 'is-selected' : ''}`}
                      onClick={() => updateSettings({ language })}
                    >
                      <span className="language-flag" aria-hidden="true">
                        {language === 'de' ? 'DE' : 'EN'}
                      </span>
                      <span className="language-copy">
                        <strong>{language === 'de' ? 'Deutsch' : 'English'}</strong>
                        <span>{t(language === 'de' ? 'settings.languageDeHint' : 'settings.languageEnHint')}</span>
                      </span>
                      {active && <Check size={16} strokeWidth={2.6} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="onboarding-pane">
              <span className="eyebrow">{t('onboarding.stepFinish')}</span>
              <h2>{t('onboarding.finishTitle')}</h2>
              <p>{t('onboarding.finishBody')}</p>
              <div className="onboarding-summary">
                <div>
                  <span className="inspector-label">{t('settings.nameLabel')}</span>
                  <strong>{settings.username.trim() || t('settings.noName')}</strong>
                </div>
                <div>
                  <span className="inspector-label">{t('settings.colorScheme')}</span>
                  <strong>{t(`theme.${settings.theme}.name`)}</strong>
                </div>
                <div>
                  <span className="inspector-label">{t('settings.languageTitle')}</span>
                  <strong>{settings.language === 'de' ? 'Deutsch' : 'English'}</strong>
                </div>
              </div>
              <ul className="onboarding-tour-list">
                {(['nav', 'toolbar', 'components', 'canvas'] as const).map((key) => (
                  <li key={key}>
                    <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
                    {t(`onboarding.tour.${key}.title`)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <footer className="onboarding-footer">
            {step > 0 ? (
              <button type="button" className="btn btn-outline" onClick={back}>
                <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
                {t('onboarding.back')}
              </button>
            ) : (
              <span />
            )}
            {step < STEP_KEYS.length - 1 ? (
              <button type="button" className="btn btn-primary btn-lg" onClick={next}>
                {t('onboarding.next')}
                <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" onClick={finish} autoFocus>
                <Sparkles size={17} strokeWidth={2} aria-hidden="true" />
                {t('onboarding.start')}
              </button>
            )}
          </footer>
        </section>
      </div>
    </div>
  );
}
