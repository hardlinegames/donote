import { create } from 'zustand';
import type {
  Board,
  BoardItem,
  Connection,
  GeneratedIdea,
  NoteItem,
  PersistedData,
  SavedIdea,
  Settings,
  View,
  Workspace,
} from '../lib/types';
import { DEFAULT_SETTINGS } from '../lib/types';
import { clamp, uid } from '../lib/format';
import { createBoardFromTemplate, type TemplateId } from '../data/templates';
import { loadPersisted, savePersisted } from '../lib/storage';
import { createSeedWorkspace } from '../lib/seed';

export type SaveState = 'saved' | 'saving' | 'error';

export interface Toast {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface BoardUpdateOptions {
  history?: boolean;
  touch?: boolean;
}

export interface AppStore {
  workspace: Workspace;
  settings: Settings;
  hydrated: boolean;
  view: View;
  past: Workspace[];
  future: Workspace[];
  saveState: SaveState;
  sidebarCollapsed: boolean;
  newBoardOpen: boolean;
  toast: Toast | null;

  setView: (view: View) => void;
  openBoard: (boardId: string) => void;
  setNewBoardOpen: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setSaveState: (state: SaveState) => void;

  snapshot: () => void;
  mutateBoard: (boardId: string, updater: (board: Board) => Board, options?: BoardUpdateOptions) => void;
  undo: () => void;
  redo: () => void;

  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;

  createBoard: (title: string, template: TemplateId) => string;
  duplicateBoard: (boardId: string) => void;
  deleteBoard: (boardId: string) => void;

  saveIdea: (idea: GeneratedIdea) => boolean;
  deleteSavedIdea: (ideaId: string) => void;
  addIdeaToBoard: (boardId: string, idea: GeneratedIdea) => void;

  notify: (message: string, action?: { label: string; run: () => void }) => void;
  dismissToast: () => void;
}

const HISTORY_LIMIT = 50;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let toastCounter = 0;

function emptyWorkspace(): Workspace {
  const now = Date.now();
  return { version: 1, id: uid(), name: 'Mein Denkraum', boards: [], ideas: [], createdAt: now, updatedAt: now };
}

function normalizeWorkspace(input: Workspace): Workspace {
  const now = Date.now();
  return {
    version: 1,
    id: input.id || uid(),
    name: input.name || 'Mein Denkraum',
    boards: Array.isArray(input.boards) ? input.boards : [],
    ideas: Array.isArray(input.ideas) ? input.ideas : [],
    createdAt: input.createdAt || now,
    updatedAt: input.updatedAt || now,
  };
}

function withBoardChange(
  state: AppStore,
  boardId: string,
  updater: (board: Board) => Board,
  options?: BoardUpdateOptions,
): Partial<AppStore> | null {
  const previous = state.workspace;
  let changed = false;
  const now = Date.now();
  const touch = options?.touch !== false;
  const boards = previous.boards.map((board) => {
    if (board.id !== boardId) return board;
    const updated = updater(board);
    if (updated === board) return board;
    changed = true;
    return touch ? { ...updated, updatedAt: now } : updated;
  });
  if (!changed) return null;
  const workspace: Workspace = { ...previous, boards, updatedAt: touch ? now : previous.updatedAt };
  if (options?.history) {
    return { workspace, past: [...state.past.slice(-(HISTORY_LIMIT - 1)), previous], future: [] };
  }
  return { workspace };
}

export const useAppStore = create<AppStore>((set, get) => ({
  workspace: emptyWorkspace(),
  settings: { ...DEFAULT_SETTINGS },
  hydrated: false,
  view: { name: 'boards' },
  past: [],
  future: [],
  saveState: 'saved',
  sidebarCollapsed: false,
  newBoardOpen: false,
  toast: null,

  setView: (view) => set({ view }),
  openBoard: (boardId) => set({ view: { name: 'board', boardId } }),
  setNewBoardOpen: (newBoardOpen) => set({ newBoardOpen }),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  setSaveState: (saveState) => set({ saveState }),

  snapshot: () =>
    set((state) => ({
      past: [...state.past.slice(-(HISTORY_LIMIT - 1)), state.workspace],
      future: [],
    })),

  mutateBoard: (boardId, updater, options) =>
    set((state) => withBoardChange(state, boardId, updater, options) ?? {}),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return {};
      const previous = state.past[state.past.length - 1];
      return {
        workspace: previous,
        past: state.past.slice(0, -1),
        future: [state.workspace, ...state.future].slice(0, HISTORY_LIMIT),
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return {};
      const next = state.future[0];
      return {
        workspace: next,
        past: [...state.past.slice(-(HISTORY_LIMIT - 1)), state.workspace],
        future: state.future.slice(1),
      };
    }),

  updateSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
  resetSettings: () => set({ settings: { ...DEFAULT_SETTINGS } }),

  createBoard: (title, template) => {
    const board = createBoardFromTemplate(template, title);
    set((state) => ({
      workspace: { ...state.workspace, boards: [board, ...state.workspace.boards], updatedAt: Date.now() },
      past: [...state.past.slice(-(HISTORY_LIMIT - 1)), state.workspace],
      future: [],
      view: { name: 'board', boardId: board.id },
      newBoardOpen: false,
    }));
    return board.id;
  },

  duplicateBoard: (boardId) => {
    const state = get();
    const source = state.workspace.boards.find((board) => board.id === boardId);
    if (!source) return;
    const now = Date.now();
    const idMap = new Map<string, string>();
    for (const item of source.items) idMap.set(item.id, uid());
    const items: BoardItem[] = source.items.map((item) => ({
      ...item,
      id: idMap.get(item.id) ?? uid(),
      createdAt: now,
    }));
    const connections: Connection[] = source.connections
      .map((connection) => ({
        id: uid(),
        from: idMap.get(connection.from) ?? '',
        to: idMap.get(connection.to) ?? '',
      }))
      .filter((connection) => connection.from && connection.to);
    const copy: Board = {
      ...source,
      id: uid(),
      title: `${source.title} (Kopie)`,
      items,
      connections,
      viewport: { ...source.viewport },
      needsFit: false,
      createdAt: now,
      updatedAt: now,
    };
    set((current) => ({
      workspace: {
        ...current.workspace,
        boards: current.workspace.boards.flatMap((board) => (board.id === boardId ? [board, copy] : [board])),
        updatedAt: now,
      },
      past: [...current.past.slice(-(HISTORY_LIMIT - 1)), current.workspace],
      future: [],
    }));
    get().notify('Board dupliziert.');
  },

  deleteBoard: (boardId) => {
    const state = get();
    const board = state.workspace.boards.find((entry) => entry.id === boardId);
    if (!board) return;
    set((current) => ({
      workspace: {
        ...current.workspace,
        boards: current.workspace.boards.filter((entry) => entry.id !== boardId),
        updatedAt: Date.now(),
      },
      past: [...current.past.slice(-(HISTORY_LIMIT - 1)), current.workspace],
      future: [],
      view: current.view.name === 'board' && current.view.boardId === boardId ? { name: 'boards' } : current.view,
    }));
    const restore = get().undo;
    get().notify(`„${board.title}“ gelöscht.`, {
      label: 'Rückgängig',
      run: () => {
        restore();
      },
    });
  },

  saveIdea: (idea) => {
    const state = get();
    const exists = state.workspace.ideas.some(
      (saved) => saved.title === idea.title && saved.slotIds.genre === idea.slotIds.genre && saved.slotIds.world === idea.slotIds.world,
    );
    if (exists) return false;
    const saved: SavedIdea = { ...idea, id: uid(), createdAt: Date.now() };
    set((current) => ({
      workspace: {
        ...current.workspace,
        ideas: [saved, ...current.workspace.ideas],
        updatedAt: Date.now(),
      },
      past: [...current.past.slice(-(HISTORY_LIMIT - 1)), current.workspace],
      future: [],
    }));
    return true;
  },

  deleteSavedIdea: (ideaId) => {
    set((current) => ({
      workspace: {
        ...current.workspace,
        ideas: current.workspace.ideas.filter((idea) => idea.id !== ideaId),
        updatedAt: Date.now(),
      },
      past: [...current.past.slice(-(HISTORY_LIMIT - 1)), current.workspace],
      future: [],
    }));
  },

  addIdeaToBoard: (boardId, idea) => {
    const now = Date.now();
    set((current) => {
      const board = current.workspace.boards.find((entry) => entry.id === boardId);
      if (!board) return {};
      const { viewport, items } = board;
      const centerX = (520 - viewport.x) / viewport.zoom;
      const centerY = (390 - viewport.y) / viewport.zoom;
      const offset = (items.length % 4) * 28;
      const width = 390;
      const height = 420;
      const nextZ = items.reduce((max, item) => Math.max(max, item.z), 0) + 1;
      const note: NoteItem = {
        id: uid(),
        type: 'note',
        x: Math.round(centerX - width / 2 + offset),
        y: Math.round(centerY - height / 2 + offset),
        width,
        height,
        z: nextZ,
        createdAt: now,
        title: idea.title,
        text: `${idea.pitch}\n\nDer Dreh: ${idea.values.twist}\n\nWeiterdenken:\n• ${idea.questions.join('\n• ')}\n\nChallenge: ${idea.values.constraint}`,
        color: 'butter',
      };
      const nextBoard: Board = { ...board, items: [...items, note], updatedAt: now };
      const workspace: Workspace = {
        ...current.workspace,
        boards: current.workspace.boards.map((entry) => (entry.id === boardId ? nextBoard : entry)),
        updatedAt: now,
      };
      return {
        workspace,
        past: [...current.past.slice(-(HISTORY_LIMIT - 1)), current.workspace],
        future: [],
        view: { name: 'board', boardId },
      };
    });
  },

  notify: (message, action) => {
    toastCounter += 1;
    const toast: Toast = {
      id: toastCounter,
      message,
      actionLabel: action?.label,
      onAction: action?.run,
    };
    set({ toast });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (get().toast?.id === toast.id) set({ toast: null });
    }, action ? 5200 : 3000);
  },

  dismissToast: () => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: null });
  },
}));

let initPromise: Promise<void> | null = null;

export function initApp(): Promise<void> {
  if (!initPromise) initPromise = initAppInternal();
  return initPromise;
}

async function initAppInternal(): Promise<void> {
  try {
    const raw = await loadPersisted();
    const data = raw as PersistedData | null;
    if (data && data.workspace && Array.isArray(data.workspace.boards)) {
      useAppStore.setState({
        workspace: normalizeWorkspace(data.workspace),
        settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
        hydrated: true,
        view: { name: 'boards' },
        past: [],
        future: [],
        saveState: 'saved',
      });
      return;
    }
  } catch (error) {
    console.error('Workspace konnte nicht geladen werden:', error);
  }

  const seeded = await createSeedWorkspace();
  useAppStore.setState({
    workspace: seeded,
    settings: { ...DEFAULT_SETTINGS },
    hydrated: true,
    view: { name: 'boards' },
    past: [],
    future: [],
  });
  try {
    await savePersisted({ version: 1, workspace: seeded, settings: { ...DEFAULT_SETTINGS } } satisfies PersistedData);
  } catch (error) {
    console.error('Start-Workspace konnte nicht gespeichert werden:', error);
  }
}

export const clampZoom = (zoom: number): number => clamp(zoom, 0.25, 2.5);
