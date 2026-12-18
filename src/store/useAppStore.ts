import { create } from 'zustand';
import type {
  Board,
  BoardItem,
  Connection,
  GeneratedIdea,
  IdeaItem,
  PersistedData,
  SavedIdea,
  Settings,
  UpdateInfo,
  View,
  Workspace,
} from '../lib/types';
import { DEFAULT_SETTINGS } from '../lib/types';
import { clamp, uid } from '../lib/format';
import { createBoardFromTemplate, type TemplateId } from '../data/templates';
import { loadPersisted, savePersisted } from '../lib/storage';
import { createSeedWorkspace } from '../lib/seed';
import { buildIdea, rollSlots } from '../lib/ideaGenerator';
import { translate } from '../i18n';
import { checkForUpdate, downloadAndInstallUpdate } from '../lib/updates';

export type SaveState = 'saved' | 'saving' | 'error';
export type UpdateStatus = 'idle' | 'checking' | 'uptodate' | 'available' | 'downloading' | 'installing' | 'error';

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
  updateStatus: UpdateStatus;
  updateInfo: UpdateInfo | null;
  updateProgress: number;
  updateError: string | null;
  tourActive: boolean;
  onboardingOpen: boolean;

  setView: (view: View) => void;
  openBoard: (boardId: string) => void;
  setNewBoardOpen: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setSaveState: (state: SaveState) => void;
  setTourActive: (active: boolean) => void;
  setOnboardingOpen: (open: boolean) => void;

  snapshot: () => void;
  mutateBoard: (boardId: string, updater: (board: Board) => Board, options?: BoardUpdateOptions) => void;
  undo: () => void;
  redo: () => void;

  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;

  createBoard: (title: string, template: TemplateId) => string;
  duplicateBoard: (boardId: string) => void;
  deleteBoard: (boardId: string) => void;
  importBoard: (board: Omit<Board, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => string;

  saveIdea: (idea: GeneratedIdea) => boolean;
  deleteSavedIdea: (ideaId: string) => void;
  addIdeaToBoard: (boardId: string, idea: GeneratedIdea) => void;

  checkUpdates: (manual?: boolean) => Promise<void>;
  installUpdate: () => Promise<void>;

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

export const useAppStore = create<AppStore>((set, get) => {
  const tr = (key: string, vars?: Record<string, string | number>) => translate(get().settings.language, key, vars);

  return {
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
    updateStatus: 'idle',
    updateInfo: null,
    updateProgress: 0,
    updateError: null,
    tourActive: false,
    onboardingOpen: false,

    setView: (view) => set({ view }),
    openBoard: (boardId) => set({ view: { name: 'board', boardId } }),
    setNewBoardOpen: (newBoardOpen) => set({ newBoardOpen }),
    setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
    setSaveState: (saveState) => set({ saveState }),
    setTourActive: (tourActive) => set({ tourActive }),
    setOnboardingOpen: (onboardingOpen) => set({ onboardingOpen }),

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
    resetSettings: () =>
      set((state) => ({
        settings: {
          ...DEFAULT_SETTINGS,
          username: state.settings.username,
          language: state.settings.language,
          onboarded: state.settings.onboarded,
          autoCheckUpdates: state.settings.autoCheckUpdates,
        },
      })),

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
        title: `${source.title} (${get().settings.language === 'en' ? 'copy' : 'Kopie'})`,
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
      get().notify(tr('boards.duplicated'));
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
      get().notify(tr('boards.deleted', { title: board.title }), {
        label: tr('common.undo'),
        run: () => {
          restore();
        },
      });
    },

    importBoard: (input) => {
      const now = Date.now();
      const idMap = new Map<string, string>();
      const rawItems = Array.isArray(input.items) ? input.items : [];
      for (const item of rawItems) idMap.set(item.id, uid());
      const items: BoardItem[] = rawItems.map((item) => ({
        ...item,
        id: idMap.get(item.id) ?? uid(),
        createdAt: now,
      }));
      const connections: Connection[] = (Array.isArray(input.connections) ? input.connections : [])
        .map((connection) => ({
          id: uid(),
          from: idMap.get(connection.from) ?? '',
          to: idMap.get(connection.to) ?? '',
        }))
        .filter((connection) => connection.from && connection.to);
      const board: Board = {
        id: uid(),
        title: input.title || tr('board.untitled'),
        description: input.description || '',
        icon: input.icon || 'sparkles',
        tint: input.tint || 'indigo',
        customIcon: input.customIcon ?? null,
        canvas: input.canvas,
        items,
        connections,
        viewport: { x: 54, y: 26, zoom: 0.8 },
        needsFit: true,
        createdAt: now,
        updatedAt: now,
      };
      set((current) => ({
        workspace: { ...current.workspace, boards: [board, ...current.workspace.boards], updatedAt: now },
        past: [...current.past.slice(-(HISTORY_LIMIT - 1)), current.workspace],
        future: [],
        view: { name: 'board', boardId: board.id },
      }));
      return board.id;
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
        const width = 420;
        const height = 470;
        const nextZ = items.reduce((max, item) => Math.max(max, item.z), 0) + 1;
        const ideaItem: IdeaItem = {
          id: uid(),
          type: 'idea',
          x: Math.round(centerX - width / 2 + offset),
          y: Math.round(centerY - height / 2 + offset),
          width,
          height,
          z: nextZ,
          createdAt: now,
          title: idea.title,
          pitch: idea.pitch,
          values: idea.values,
          slotIds: idea.slotIds,
          questions: idea.questions,
          color: 'butter',
        };
        const nextBoard: Board = { ...board, items: [...items, ideaItem], updatedAt: now };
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

    checkUpdates: async (manual = false) => {
      if (get().updateStatus === 'checking' || get().updateStatus === 'downloading' || get().updateStatus === 'installing') return;
      set({ updateStatus: 'checking', updateError: null });
      const result = await checkForUpdate();
      if (!result.ok) {
        if (manual) set({ updateStatus: 'error', updateError: result.error });
        else set({ updateStatus: 'idle' });
        return;
      }
      const info = result.info;
      set({
        updateInfo: info,
        updateStatus: info.hasUpdate ? 'available' : 'uptodate',
      });
    },

    installUpdate: async () => {
      const info = get().updateInfo;
      if (!info?.hasUpdate) return;
      set({ updateStatus: 'downloading', updateProgress: 0, updateError: null });
      const ok = await downloadAndInstallUpdate(info, (fraction) => {
        set({ updateProgress: Math.round(fraction * 100) });
      });
      if (!ok) {
        set({ updateStatus: 'error', updateError: 'Install failed' });
        return;
      }
      set({ updateStatus: 'installing' });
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
  };
});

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
      const settings: Settings = { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) };
      useAppStore.setState({
        workspace: normalizeWorkspace(data.workspace),
        settings,
        hydrated: true,
        view: { name: 'boards' },
        past: [],
        future: [],
        saveState: 'saved',
        onboardingOpen: !settings.onboarded,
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
    onboardingOpen: true,
  });
  try {
    await savePersisted({ version: 1, workspace: seeded, settings: { ...DEFAULT_SETTINGS } } satisfies PersistedData);
  } catch (error) {
    console.error('Start-Workspace konnte nicht gespeichert werden:', error);
  }
}

export const clampZoom = (zoom: number): number => clamp(zoom, 0.25, 2.5);

/** Creates a fresh random idea item (used by the component bar). */
export function createIdeaItemData(): GeneratedIdea {
  return buildIdea(rollSlots());
}
