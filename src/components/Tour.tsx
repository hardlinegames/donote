import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useT } from '../i18n/useT';

interface TourStep {
  target: string;
  titleKey: string;
  bodyKey: string;
}

const STEPS: TourStep[] = [
  { target: '[data-tour="canvas"]', titleKey: 'onboarding.tour.welcome.title', bodyKey: 'onboarding.tour.welcome.body' },
  { target: '.sidebar-nav', titleKey: 'onboarding.tour.nav.title', bodyKey: 'onboarding.tour.nav.body' },
  { target: '[data-tour="new-board"]', titleKey: 'onboarding.tour.newBoard.title', bodyKey: 'onboarding.tour.newBoard.body' },
  { target: '[data-tour="board-list"]', titleKey: 'onboarding.tour.boardList.title', bodyKey: 'onboarding.tour.boardList.body' },
  { target: '[data-tour="ideas"]', titleKey: 'onboarding.tour.ideas.title', bodyKey: 'onboarding.tour.ideas.body' },
  { target: '[data-tour="settings"]', titleKey: 'onboarding.tour.settings.title', bodyKey: 'onboarding.tour.settings.body' },
  { target: '[data-tour="toolbar"]', titleKey: 'onboarding.tour.toolbar.title', bodyKey: 'onboarding.tour.toolbar.body' },
  { target: '[data-tour="components"]', titleKey: 'onboarding.tour.components.title', bodyKey: 'onboarding.tour.components.body' },
  { target: '[data-tour="canvas"]', titleKey: 'onboarding.tour.canvas.title', bodyKey: 'onboarding.tour.canvas.body' },
];

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const TOOLTIP_WIDTH = 340;
const TOOLTIP_HEIGHT = 250;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function Tour() {
  const t = useT();
  const active = useAppStore((state) => state.tourActive);
  const setActive = useAppStore((state) => state.setTourActive);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [tip, setTip] = useState<{ top: number; left: number } | null>(null);
  const [stepIndexes, setStepIndexes] = useState<number[]>(() => STEPS.map((_, stepIdx) => stepIdx));
  const frameRef = useRef<number | null>(null);

  const finish = useCallback(() => {
    setActive(false);
    setIndex(0);
  }, [setActive]);

  // Skip steps whose target is not on the page right now.
  useEffect(() => {
    if (!active) return;
    const available = STEPS.map((_, stepIdx) => stepIdx).filter((stepIdx) => document.querySelector(STEPS[stepIdx].target));
    setStepIndexes(available.length > 0 ? available : [0]);
    setIndex(0);
  }, [active]);

  const step = STEPS[stepIndexes[Math.min(index, stepIndexes.length - 1)] ?? 0];

  useLayoutEffect(() => {
    if (!active || !step) return;
    const measure = () => {
      const element = document.querySelector(step.target) as HTMLElement | null;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const pad = 6;
      const boxValue: Box = {
        top: Math.max(0, rect.top - pad),
        left: Math.max(0, rect.left - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      };
      setBox(boxValue);

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const inSidebar = Boolean(element.closest('.sidebar'));
      const wide = rect.width > vw * 0.45;
      let top: number;
      let left: number;
      if (inSidebar) {
        // Sidebar target: show the tooltip to the right of the sidebar.
        left = Math.min(boxValue.left + boxValue.width + 18, vw - TOOLTIP_WIDTH - 16);
        top = clamp(boxValue.top, 16, Math.max(16, vh - TOOLTIP_HEIGHT - 16));
      } else if (wide) {
        // Large surface (canvas): place the tooltip inside the surface near the top.
        left = clamp(boxValue.left + 40, 16, Math.max(16, vw - TOOLTIP_WIDTH - 16));
        top = clamp(boxValue.top + 90, 16, Math.max(16, vh - TOOLTIP_HEIGHT - 16));
      } else {
        left = boxValue.left + boxValue.width + 18;
        if (left + TOOLTIP_WIDTH > vw - 16) left = boxValue.left - TOOLTIP_WIDTH - 18;
        left = clamp(left, 16, Math.max(16, vw - TOOLTIP_WIDTH - 16));
        top = clamp(boxValue.top, 16, Math.max(16, vh - TOOLTIP_HEIGHT - 16));
      }
      setTip({ top, left });
    };
    measure();
    const schedule = () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    const timer = window.setTimeout(schedule, 120);
    return () => {
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      window.clearTimeout(timer);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [active, step]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish();
      } else if (event.key === 'ArrowRight') {
        setIndex((current) => Math.min(stepIndexes.length - 1, current + 1));
      } else if (event.key === 'ArrowLeft') {
        setIndex((current) => Math.max(0, current - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, finish, stepIndexes.length]);

  if (!active || !step) return null;
  const total = stepIndexes.length;
  const last = index >= total - 1;

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={t('onboarding.stepFinish')}>
      <div className="tour-backdrop" onPointerDown={finish} />
      {box && (
        <div
          className="tour-spotlight"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
          aria-hidden="true"
        />
      )}
      {tip && (
        <div className="tour-tip" style={{ top: tip.top, left: tip.left, width: TOOLTIP_WIDTH }} role="document">
          <div className="tour-tip-head">
            <span className="eyebrow">
              {t('onboarding.stepOf', { n: Math.min(index + 1, total), total })}
            </span>
            <button type="button" className="icon-btn icon-btn-sm" onClick={finish} aria-label={t('common.close')} title={t('onboarding.skipTour')}>
              <X size={15} />
            </button>
          </div>
          <h3>{t(step.titleKey)}</h3>
          <p>{t(step.bodyKey)}</p>
          <div className="tour-tip-foot">
            <button type="button" className="text-btn" onClick={finish}>
              {t('onboarding.skipTour')}
            </button>
            <div className="tour-tip-nav">
              {index > 0 && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setIndex((current) => Math.max(0, current - 1))}>
                  <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
                  {t('onboarding.tourBack')}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  if (last) finish();
                  else setIndex((current) => Math.min(total - 1, current + 1));
                }}
                autoFocus
              >
                {last ? t('onboarding.tourDone') : t('onboarding.tourNext')}
                {!last && <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <div className="tour-dots" aria-hidden="true">
            {stepIndexes.map((_, dotIndex) => (
              <span key={dotIndex} className={dotIndex === index ? 'is-active' : ''} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
