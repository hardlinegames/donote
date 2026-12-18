import { useEffect, useLayoutEffect, useRef } from 'react';
import { initApp, useAppStore } from './store/useAppStore';
import { applyAppearance } from './data/themes';
import { flushSave, startAutosave } from './lib/autosave';
import { isEditingTarget } from './lib/format';
import { useT } from './i18n/useT';
import { LogoMark } from './components/Logo';
import { Sidebar } from './components/Sidebar';
import { TemplateModal } from './components/TemplateModal';
import { Toast } from './components/Toast';
import { Onboarding } from './components/Onboarding';
import { Tour } from './components/Tour';
import { BoardsView } from './views/BoardsView';
import { BoardView } from './views/BoardView';
import { IdeasView } from './views/IdeasView';
import { SettingsView } from './views/SettingsView';

export default function App() {
  const t = useT();
  const hydrated = useAppStore((state) => state.hydrated);
  const settings = useAppStore((state) => state.settings);
  const view = useAppStore((state) => state.view);
  const boards = useAppStore((state) => state.workspace.boards);
  const setView = useAppStore((state) => state.setView);
  const onboardingOpen = useAppStore((state) => state.onboardingOpen);
  const tourActive = useAppStore((state) => state.tourActive);
  const checkedUpdatesRef = useRef(false);

  useEffect(() => {
    void initApp();
  }, []);

  useLayoutEffect(() => {
    applyAppearance(settings);
  }, [settings]);

  // Persist every change with a short debounce and flush before closing.
  useEffect(() => {
    if (!hydrated) return;
    const stopAutosave = startAutosave();
    const onBeforeUnload = () => {
      void flushSave();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.donote?.onFlush(flushSave);
    return () => {
      stopAutosave();
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [hydrated]);

  // Check GitHub for a newer release once per session (desktop only).
  useEffect(() => {
    if (!hydrated || checkedUpdatesRef.current) return;
    checkedUpdatesRef.current = true;
    const state = useAppStore.getState();
    if (state.settings.onboarded && state.settings.autoCheckUpdates && window.donote?.checkUpdates) {
      const timer = window.setTimeout(() => {
        void useAppStore.getState().checkUpdates(false);
      }, 2500);
      return () => window.clearTimeout(timer);
    }
  }, [hydrated]);

  // Global shortcuts for views outside the canvas.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      const state = useAppStore.getState();
      const editing = isEditingTarget(event.target);

      if (key === 'n' && !event.shiftKey && !event.altKey) {
        if (editing) return;
        event.preventDefault();
        state.setNewBoardOpen(true);
        return;
      }
      if (document.querySelector('.modal-backdrop')) return;
      if (state.view.name === 'board' || editing) return;
      if (key === 'z') {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // If undo removes the board that is currently open, fall back to the overview.
  useEffect(() => {
    if (view.name === 'board' && !boards.some((board) => board.id === view.boardId)) {
      setView({ name: 'boards' });
    }
  }, [boards, setView, view]);

  if (!hydrated) {
    return (
      <div className="splash">
        <LogoMark size={46} />
        <span className="splash-name">donote</span>
        <span className="splash-hint">{t('misc.splash')}</span>
      </div>
    );
  }

  if (onboardingOpen) {
    return <Onboarding />;
  }

  const activeBoard = view.name === 'board' ? boards.find((board) => board.id === view.boardId) : undefined;

  return (
    <div className="app">
      <div className="titlebar-drag" aria-hidden="true" />
      <Sidebar />
      <main className={`main ${view.name === 'board' ? 'is-board' : ''}`}>
        {view.name === 'boards' && <BoardsView />}
        {view.name === 'board' && activeBoard && <BoardView key={activeBoard.id} boardId={activeBoard.id} />}
        {view.name === 'board' && !activeBoard && <BoardsView />}
        {view.name === 'ideas' && <IdeasView />}
        {view.name === 'settings' && <SettingsView />}
      </main>
      <TemplateModal />
      <Tour />
      <Toast />
      {tourActive && <span className="sr-only" aria-live="polite">{t('onboarding.stepFinish')}</span>}
    </div>
  );
}
