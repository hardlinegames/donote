import { useEffect, useLayoutEffect } from 'react';
import { initApp, useAppStore } from './store/useAppStore';
import { applyAppearance } from './data/themes';
import { flushSave, startAutosave } from './lib/autosave';
import { isEditingTarget } from './lib/format';
import { LogoMark } from './components/Logo';
import { Sidebar } from './components/Sidebar';
import { TemplateModal } from './components/TemplateModal';
import { Toast } from './components/Toast';
import { BoardsView } from './views/BoardsView';
import { BoardView } from './views/BoardView';
import { IdeasView } from './views/IdeasView';
import { SettingsView } from './views/SettingsView';

export default function App() {
  const hydrated = useAppStore((state) => state.hydrated);
  const settings = useAppStore((state) => state.settings);
  const view = useAppStore((state) => state.view);
  const boards = useAppStore((state) => state.workspace.boards);
  const setView = useAppStore((state) => state.setView);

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
        <span className="splash-hint">Denkraum wird vorbereitet …</span>
      </div>
    );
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
      <Toast />
    </div>
  );
}
