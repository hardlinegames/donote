import type { PersistedData } from './types';
import { savePersisted } from './storage';
import { useAppStore } from '../store/useAppStore';

const DEBOUNCE_MS = 500;
let timer: ReturnType<typeof setTimeout> | undefined;
let pending: PersistedData | null = null;

async function persist(data: PersistedData): Promise<void> {
  try {
    await savePersisted(data);
    useAppStore.getState().setSaveState('saved');
  } catch (error) {
    console.error('Speichern fehlgeschlagen:', error);
    useAppStore.getState().setSaveState('error');
  }
}

/** Debounced save whenever workspace or settings change. */
export function startAutosave(): () => void {
  const unsubscribe = useAppStore.subscribe((state, previous) => {
    if (!state.hydrated) return;
    if (state.workspace === previous.workspace && state.settings === previous.settings) return;
    pending = { version: 1, workspace: state.workspace, settings: state.settings };
    if (state.saveState !== 'saving') state.setSaveState('saving');
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const data = pending;
      pending = null;
      if (data) void persist(data);
    }, DEBOUNCE_MS);
  });
  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
  };
}

/** Writes the newest state right now (used before the window closes). */
export async function flushSave(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
  const state = useAppStore.getState();
  if (!state.hydrated) return;
  pending = null;
  await persist({ version: 1, workspace: state.workspace, settings: state.settings });
}
