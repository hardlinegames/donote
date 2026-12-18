import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  BoxSelect,
  Download,
  Hand,
  ImagePlus,
  Lightbulb,
  ListChecks,
  Loader2,
  Maximize,
  Minus,
  Move,
  MousePointer2,
  Plus,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Tag,
  Type,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type {
  Board,
  BoardItem,
  CanvasPattern,
  ChecklistItem,
  Connection,
  IdeaItem,
  ImageItem,
  ImportedImage,
  NoteColor,
  NoteItem,
  TagItem,
  TextItem,
  Viewport,
} from '../lib/types';
import { clamp, isEditingTarget, truncate, uid } from '../lib/format';
import { importDroppedFiles, pickImages } from '../lib/storage';
import { exportBoard } from '../lib/boards';
import { NOTE_COLORS } from '../data/noteColors';
import { ALL_UNLOCKED, buildIdea, rollSlots, slotsFromIdea } from '../lib/ideaGenerator';
import { useT } from '../i18n/useT';
import { BoardGlyph } from '../components/BoardGlyph';
import { IconEditorModal } from '../components/IconEditorModal';
import { BoardItemCard, type ItemPatch } from '../components/BoardItemCard';
import { Inspector } from '../components/Inspector';
import { Lightbox } from '../components/Lightbox';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const COLOR_CYCLE: NoteColor[] = ['butter', 'rose', 'sky', 'mint', 'lavender', 'tangerine', 'paper'];
const CANVAS_BACKGROUNDS: (string | null)[] = [
  null,
  '#0d1017',
  '#101a22',
  '#151020',
  '#0f1a14',
  '#f5f0e6',
  '#eef2f7',
  '#f7f1f5',
  '#1b1b1f',
];

type ToolId = 'select' | 'multi' | 'move' | 'pan';

const TOOLS: { id: ToolId; labelKey: string; hintKey: string; Icon: LucideIcon }[] = [
  { id: 'select', labelKey: 'tools.select', hintKey: 'tools.selectHint', Icon: MousePointer2 },
  { id: 'multi', labelKey: 'tools.multi', hintKey: 'tools.multiHint', Icon: BoxSelect },
  { id: 'move', labelKey: 'tools.move', hintKey: 'tools.moveHint', Icon: Move },
  { id: 'pan', labelKey: 'tools.pan', hintKey: 'tools.panHint', Icon: Hand },
];

const PATTERN_IDS: CanvasPattern[] = ['dots', 'grid', 'lines', 'plain'];

function roundZoom(value: number): number {
  return Math.round(clamp(value, MIN_ZOOM, MAX_ZOOM) * 1000) / 1000;
}

function edgeGeometry(from: BoardItem, to: BoardItem): { d: string; start: { x: number; y: number }; end: { x: number; y: number } } {
  const fc = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const tc = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  const dx = tc.x - fc.x;
  const dy = tc.y - fc.y;
  let start: { x: number; y: number };
  let end: { x: number; y: number };
  let c1: { x: number; y: number };
  let c2: { x: number; y: number };

  const sideBySide = to.x >= from.x + from.width || from.x >= to.x + to.width;
  const stacked = to.y >= from.y + from.height || from.y >= to.y + to.height;
  const useHorizontal = sideBySide || (!stacked && Math.abs(dx) > Math.abs(dy));

  if (!sideBySide && !stacked) {
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const exitPoint = (item: BoardItem, center: { x: number; y: number }, direction: number) => {
      const tx = Math.abs(ux) > 0.0001 ? item.width / 2 / Math.abs(ux) : Number.POSITIVE_INFINITY;
      const ty = Math.abs(uy) > 0.0001 ? item.height / 2 / Math.abs(uy) : Number.POSITIVE_INFINITY;
      const t = Math.min(tx, ty);
      return { x: center.x + direction * ux * t, y: center.y + direction * uy * t };
    };
    start = exitPoint(from, fc, 1);
    end = exitPoint(to, tc, -1);
    const k = clamp(length * 0.35, 20, 160);
    c1 = { x: start.x + ux * k, y: start.y + uy * k };
    c2 = { x: end.x - ux * k, y: end.y - uy * k };
  } else if (useHorizontal) {
    const dir = dx >= 0 ? 1 : -1;
    start = { x: dir > 0 ? from.x + from.width : from.x, y: fc.y };
    end = { x: dir > 0 ? to.x : to.x + to.width, y: tc.y };
    const k = clamp(Math.abs(end.x - start.x) * 0.45, 28, 180);
    c1 = { x: start.x + dir * k, y: start.y };
    c2 = { x: end.x - dir * k, y: end.y };
  } else {
    const dir = dy >= 0 ? 1 : -1;
    start = { x: fc.x, y: dir > 0 ? from.y + from.height : from.y };
    end = { x: tc.x, y: dir > 0 ? to.y : to.y + to.height };
    const k = clamp(Math.abs(end.y - start.y) * 0.45, 26, 160);
    c1 = { x: start.x, y: start.y + dir * k };
    c2 = { x: end.x, y: end.y - dir * k };
  }

  return {
    d: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
    start,
    end,
  };
}

interface ConnectingLine {
  fromId: string;
  side: 'left' | 'right';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface Marquee {
  x: number;
  y: number;
  w: number;
  h: number;
}

function MiniMap({
  board,
  canvasWidth,
  canvasHeight,
  onCenter,
}: {
  board: Board;
  canvasWidth: number;
  canvasHeight: number;
  onCenter: (worldX: number, worldY: number) => void;
}) {
  const t = useT();
  if (board.items.length === 0 || canvasWidth < 560 || canvasHeight < 10) return null;

  const vp = board.viewport;
  const viewLeft = (0 - vp.x) / vp.zoom;
  const viewTop = (0 - vp.y) / vp.zoom;
  const viewRight = (canvasWidth - vp.x) / vp.zoom;
  const viewBottom = (canvasHeight - vp.y) / vp.zoom;

  const minX = Math.min(viewLeft, ...board.items.map((item) => item.x));
  const minY = Math.min(viewTop, ...board.items.map((item) => item.y));
  const maxX = Math.max(viewRight, ...board.items.map((item) => item.x + item.width));
  const maxY = Math.max(viewBottom, ...board.items.map((item) => item.y + item.height));
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);

  const pct = (value: number, min: number, range: number) => `${((value - min) / range) * 100}%`;

  const jump = (clientX: number, clientY: number, rect: DOMRect) => {
    const fx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const fy = clamp((clientY - rect.top) / rect.height, 0, 1);
    onCenter(minX + fx * bw, minY + fy * bh);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    jump(event.clientX, event.clientY, rect);
    element.setPointerCapture(event.pointerId);
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId === event.pointerId) jump(moveEvent.clientX, moveEvent.clientY, rect);
    };
    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== event.pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div
      className="minimap"
      onPointerDown={onPointerDown}
      title={t('board.minimapTitle')}
      aria-label={t('board.minimapAria')}
      role="presentation"
    >
      <div className="minimap-inner">
        {board.items.map((item) => {
          const style: CSSProperties = {
            left: pct(item.x, minX, bw),
            top: pct(item.y, minY, bh),
            width: pct(item.width, 0, bw),
            height: pct(item.height, 0, bh),
          };
          if (item.type === 'image') return <div key={item.id} className="mini-item mini-image" style={style} />;
          if (item.type === 'text') return <div key={item.id} className="mini-item mini-text" style={style} />;
          return (
            <div
              key={item.id}
              className="mini-item mini-note"
              style={{ ...style, background: (NOTE_COLORS[item.color] ?? NOTE_COLORS.paper).bg }}
            />
          );
        })}
        <div
          className="minimap-viewport"
          style={{
            left: pct(viewLeft, minX, bw),
            top: pct(viewTop, minY, bh),
            width: pct(viewRight - viewLeft, 0, bw),
            height: pct(viewBottom - viewTop, 0, bh),
          }}
        />
      </div>
    </div>
  );
}

function BoardCanvas({ board }: { board: Board }) {
  const boardId = board.id;
  const t = useT();
  const settingsPattern = useAppStore((state) => state.settings.pattern);
  const canUndo = useAppStore((state) => state.past.length > 0);
  const canRedo = useAppStore((state) => state.future.length > 0);
  const saveState = useAppStore((state) => state.saveState);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);
  const notify = useAppStore((state) => state.notify);

  const [tool, setTool] = useState<ToolId>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const selectedIdsRef = useRef<string[]>([]);
  const selectedConnectionIdRef = useRef<string | null>(null);
  const toolRef = useRef<ToolId>('select');
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [connectingLine, setConnectingLine] = useState<ConnectingLine | null>(null);
  const [marquee, setMarquee] = useState<Marquee | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [importing, setImporting] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [iconEditorOpen, setIconEditorOpen] = useState(false);
  const [canvasPanelOpen, setCanvasPanelOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const spaceRef = useRef(false);
  const titleSessionRef = useRef(false);
  const initialFitDoneRef = useRef(false);

  toolRef.current = tool;
  const items = board.items;
  const connections = board.connections;
  const viewport = board.viewport;
  const selectedItem = selectedIds.length === 1 ? items.find((item) => item.id === selectedIds[0]) ?? null : null;
  const selectedConnection = selectedConnectionId ? connections.find((connection) => connection.id === selectedConnectionId) ?? null : null;
  const lightboxItem = lightboxId ? items.find((item) => item.id === lightboxId && item.type === 'image') ?? null : null;

  const effectivePattern: CanvasPattern =
    board.canvas?.pattern && board.canvas.pattern !== 'inherit' ? board.canvas.pattern : settingsPattern;
  const canvasBackground = board.canvas?.background ?? null;

  const getBoard = () => useAppStore.getState().workspace.boards.find((entry) => entry.id === boardId);
  const getViewport = (): Viewport => getBoard()?.viewport ?? { x: 0, y: 0, zoom: 1 };
  const snapshot = () => useAppStore.getState().snapshot();

  const setViewport = (patch: Partial<Viewport>) => {
    useAppStore.getState().mutateBoard(
      boardId,
      (current) => ({ ...current, viewport: { ...current.viewport, ...patch } }),
      { history: false, touch: false },
    );
  };

  const mutateItems = (
    updater: (current: Board, items: BoardItem[]) => BoardItem[],
    options?: { history?: boolean },
  ) => {
    useAppStore.getState().mutateBoard(
      boardId,
      (current) => ({ ...current, items: updater(current, current.items) }),
      { history: options?.history === true },
    );
  };

  const patchItem = (id: string, patch: ItemPatch, history = false) => {
    mutateItems((_, list) => list.map((item) => (item.id === id ? ({ ...item, ...patch } as BoardItem) : item)), { history });
  };

  selectedIdsRef.current = selectedIds;
  selectedConnectionIdRef.current = selectedConnectionId;

  const setSelection = (ids: string[]) => {
    selectedIdsRef.current = ids;
    selectedConnectionIdRef.current = null;
    setSelectedIds(ids);
    setSelectedConnectionId(null);
  };

  const selectItem = (id: string | null, mods?: { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }) => {
    if (!id) {
      setSelection([]);
      return;
    }
    const additive = toolRef.current === 'multi' || Boolean(mods?.shiftKey || mods?.metaKey || mods?.ctrlKey);
    if (additive) {
      const current = selectedIdsRef.current;
      setSelection(current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]);
    } else {
      setSelection([id]);
    }
  };

  const selectConnection = (id: string | null) => {
    selectedConnectionIdRef.current = id;
    selectedIdsRef.current = [];
    setSelectedConnectionId(id);
    setSelectedIds([]);
  };

  const centerOn = (worldX: number, worldY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const current = getViewport();
    setViewport({
      x: Math.round(rect.width / 2 - worldX * current.zoom),
      y: Math.round(rect.height / 2 - worldY * current.zoom),
    });
  };

  const zoomAboutPoint = (px: number, py: number, targetZoom: number) => {
    const current = getViewport();
    const nextZoom = roundZoom(targetZoom);
    const worldX = (px - current.x) / current.zoom;
    const worldY = (py - current.y) / current.zoom;
    setViewport({
      zoom: nextZoom,
      x: Math.round(px - worldX * nextZoom),
      y: Math.round(py - worldY * nextZoom),
    });
  };

  const zoomAboutCenter = (targetZoom: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    zoomAboutPoint(rect.width / 2, rect.height / 2, targetZoom);
  };

  const fitView = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    const current = getBoard();
    if (!rect || !current) return;
    if (current.items.length === 0) {
      setViewport({ x: Math.round(rect.width / 2), y: Math.round(rect.height / 2), zoom: 1 });
      return;
    }
    const topInset = 88;
    const sideInset = 90;
    const bottomInset = 66;
    const availW = Math.max(220, rect.width - sideInset * 2);
    const availH = Math.max(200, rect.height - topInset - bottomInset);
    const minX = Math.min(...current.items.map((item) => item.x));
    const minY = Math.min(...current.items.map((item) => item.y));
    const maxX = Math.max(...current.items.map((item) => item.x + item.width));
    const maxY = Math.max(...current.items.map((item) => item.y + item.height));
    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    const zoom = roundZoom(Math.min(availW / bw, availH / bh, 1.15));
    setViewport({
      zoom,
      x: Math.round(sideInset + (availW - bw * zoom) / 2 - minX * zoom),
      y: Math.round(topInset + (availH - bh * zoom) / 2 - minY * zoom),
    });
  };

  const itemDropOrigin = (width: number, height: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const current = getViewport();
    const cx = rect ? (rect.width / 2 - current.x) / current.zoom : 0;
    const cy = rect ? (rect.height / 2 - current.y) / current.zoom : 0;
    const offset = ((items.length % 5) - 2) * 26;
    return { x: Math.round(cx - width / 2 + offset), y: Math.round(cy - height / 2 + offset) };
  };

  const nextZ = () => items.reduce((max, item) => Math.max(max, item.z), 0) + 1;

  const addNoteAt = (center?: { x: number; y: number }) => {
    const current = getBoard();
    if (!current) return;
    const width = 310;
    const height = 200;
    let position: { x: number; y: number };
    if (center) {
      position = { x: Math.round(center.x - width / 2), y: Math.round(center.y - height / 2) };
    } else {
      position = itemDropOrigin(width, height);
    }
    const color = COLOR_CYCLE[current.items.length % COLOR_CYCLE.length];
    const note: NoteItem = {
      id: uid(),
      type: 'note',
      ...position,
      width,
      height,
      z: current.items.reduce((max, item) => Math.max(max, item.z), 0) + 1,
      createdAt: Date.now(),
      title: '',
      text: '',
      color,
    };
    mutateItems((_, list) => [...list, note], { history: true });
    selectItem(note.id);
  };

  const addText = () => {
    const width = 360;
    const height = 140;
    const position = itemDropOrigin(width, height);
    const textItem: TextItem = {
      id: uid(),
      type: 'text',
      ...position,
      width,
      height,
      z: nextZ(),
      createdAt: Date.now(),
      text: '',
      style: 'body',
    };
    mutateItems((_, list) => [...list, textItem], { history: true });
    selectItem(textItem.id);
  };

  const addChecklist = () => {
    const width = 300;
    const height = 240;
    const position = itemDropOrigin(width, height);
    const color = COLOR_CYCLE[(items.length + 3) % COLOR_CYCLE.length];
    const checklist: ChecklistItem = {
      id: uid(),
      type: 'checklist',
      ...position,
      width,
      height,
      z: nextZ(),
      createdAt: Date.now(),
      title: '',
      color,
      entries: [
        { id: uid(), text: '', done: false },
        { id: uid(), text: '', done: false },
        { id: uid(), text: '', done: false },
      ],
    };
    mutateItems((_, list) => [...list, checklist], { history: true });
    selectItem(checklist.id);
  };

  const addIdea = () => {
    const width = 420;
    const height = 470;
    const position = itemDropOrigin(width, height);
    const generated = buildIdea(rollSlots());
    const idea: IdeaItem = {
      id: uid(),
      type: 'idea',
      ...position,
      width,
      height,
      z: nextZ(),
      createdAt: Date.now(),
      ...generated,
      color: COLOR_CYCLE[(items.length + 1) % COLOR_CYCLE.length],
    };
    mutateItems((_, list) => [...list, idea], { history: true });
    selectItem(idea.id);
    notify(t('ideas.ideaCardAdded'));
  };

  const addTag = () => {
    const width = 190;
    const height = 46;
    const position = itemDropOrigin(width, height);
    const color = COLOR_CYCLE[(items.length + 5) % COLOR_CYCLE.length];
    const tag: TagItem = {
      id: uid(),
      type: 'tag',
      ...position,
      width,
      height,
      z: nextZ(),
      createdAt: Date.now(),
      text: '',
      color,
    };
    mutateItems((_, list) => [...list, tag], { history: true });
    selectItem(tag.id);
  };

  const addImportedImages = async (loader: () => Promise<ImportedImage[]>) => {
    if (importing) return;
    setImporting(true);
    try {
      const imported = await loader();
      if (imported.length === 0) return;
      const current = getBoard();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!current || !rect) return;
      const vp = current.viewport;
      const cx = (rect.width / 2 - vp.x) / vp.zoom;
      const cy = (rect.height / 2 - vp.y) / vp.zoom;
      const baseZ = current.items.reduce((max, item) => Math.max(max, item.z), 0) + 1;
      const now = Date.now();
      const newItems: ImageItem[] = imported.map((image, index) => {
        const ratio = image.width > 0 && image.height > 0 ? image.width / image.height : 1.6;
        let width: number;
        let height: number;
        if (ratio >= 1) {
          width = 460;
          height = Math.round(clamp(width / ratio, 230, 460));
        } else {
          height = 430;
          width = Math.round(clamp(height * ratio, 270, 520));
        }
        const shift = index * 36;
        return {
          id: uid(),
          type: 'image',
          x: Math.round(cx - width / 2 + shift),
          y: Math.round(cy - height / 2 + shift * 0.7),
          width,
          height,
          z: baseZ + index,
          createdAt: now,
          assetKey: image.key,
          name: image.name,
          naturalWidth: image.width,
          naturalHeight: image.height,
          bytes: image.bytes,
          caption: '',
          fit: 'cover',
        };
      });
      mutateItems((_, list) => [...list, ...newItems], { history: true });
      selectItem(newItems[newItems.length - 1].id);
      notify(imported.length === 1 ? t('board.imageAddedOne') : t('board.imageAddedMany', { n: imported.length }));
    } catch (error) {
      console.error('Bildimport fehlgeschlagen:', error);
      notify(t('board.imageFailed'));
    } finally {
      setImporting(false);
    }
  };

  const handlePickImages = () => {
    if (importing) return;
    void addImportedImages(() => pickImages());
  };

  const addConnection = (fromId: string, toId: string) => {
    const current = getBoard();
    if (!current || fromId === toId) return;
    const exists = current.connections.some(
      (connection) =>
        (connection.from === fromId && connection.to === toId) || (connection.from === toId && connection.to === fromId),
    );
    if (exists) return;
    const connection: Connection = { id: uid(), from: fromId, to: toId };
    useAppStore.getState().mutateBoard(
      boardId,
      (entry) => ({ ...entry, connections: [...entry.connections, connection] }),
      { history: true },
    );
  };

  const deleteSelected = () => {
    const activeConnectionId = selectedConnectionIdRef.current;
    if (activeConnectionId) {
      useAppStore.getState().mutateBoard(
        boardId,
        (current) => ({ ...current, connections: current.connections.filter((entry) => entry.id !== activeConnectionId) }),
        { history: true },
      );
      selectConnection(null);
      return;
    }
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    useAppStore.getState().mutateBoard(
      boardId,
      (current) => ({
        ...current,
        items: current.items.filter((entry) => !idSet.has(entry.id)),
        connections: current.connections.filter((entry) => !idSet.has(entry.from) && !idSet.has(entry.to)),
      }),
      { history: true },
    );
    setSelection([]);
  };

  const duplicateSelected = () => {
    const current = getBoard();
    const ids = selectedIdsRef.current;
    if (!current || ids.length === 0) return;
    const originals = current.items.filter((entry) => ids.includes(entry.id));
    if (originals.length === 0) return;
    let z = current.items.reduce((max, item) => Math.max(max, item.z), 0);
    const now = Date.now();
    const copies: BoardItem[] = originals.map((original) => {
      z += 1;
      const copyBase = { ...original, id: uid(), x: original.x + 36, y: original.y + 36, z, createdAt: now };
      return copyBase.type === 'checklist'
        ? { ...copyBase, entries: copyBase.entries.map((entry) => ({ ...entry, id: uid() })) }
        : copyBase;
    });
    mutateItems((_, list) => [...list, ...copies], { history: true });
    setSelection(copies.map((copy) => copy.id));
  };

  const bringToFront = () => {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    let z = nextZ();
    mutateItems(
      (_, list) => list.map((item) => (ids.includes(item.id) ? { ...item, z: z++ } : item)),
      { history: true },
    );
  };

  const sendToBack = () => {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    let z = items.reduce((min, item) => Math.min(min, item.z), 0) - ids.length;
    mutateItems(
      (_, list) => list.map((item) => (ids.includes(item.id) ? { ...item, z: z++ } : item)),
      { history: true },
    );
  };

  const rerollIdeaItem = (item: IdeaItem) => {
    const next = rollSlots(slotsFromIdea(item, rollSlots()), ALL_UNLOCKED);
    const built = buildIdea(next);
    snapshot();
    patchItem(item.id, {
      title: built.title,
      pitch: built.pitch,
      values: built.values,
      slotIds: built.slotIds,
      questions: built.questions,
    });
  };

  const startPan = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 && event.button !== 1) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = getViewport();
    let moved = false;
    setPanning(true);

    const onMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      setViewport({ x: Math.round(origin.x + dx), y: Math.round(origin.y + dy) });
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setPanning(false);
    };
    const onUp = () => cleanup();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startMove = (event: ReactPointerEvent<HTMLElement>, item: BoardItem) => {
    if (event.button !== 0 || spaceRef.current || toolRef.current === 'pan') return;
    event.preventDefault();
    event.stopPropagation();
    const activeTool = toolRef.current;
    let movingIds = selectedIdsRef.current;
    if (!movingIds.includes(item.id)) {
      if (activeTool === 'multi') {
        selectItem(item.id);
        movingIds = selectedIdsRef.current;
      } else {
        selectItem(item.id);
        movingIds = [item.id];
      }
    }
    const movingItems = items.filter((entry) => movingIds.includes(entry.id));
    const startX = event.clientX;
    const startY = event.clientY;
    const zoom = getViewport().zoom;
    let moved = false;

    const onMove = (moveEvent: PointerEvent) => {
      const dx = (moveEvent.clientX - startX) / zoom;
      const dy = (moveEvent.clientY - startY) / zoom;
      if (!moved && Math.hypot(dx * zoom, dy * zoom) < 3) return;
      if (!moved) {
        moved = true;
        snapshot();
      }
      const snap = moveEvent.shiftKey || activeTool === 'move';
      const idSet = new Set(movingIds);
      mutateItems(
        (_, list) =>
          list.map((entry) => {
            if (!idSet.has(entry.id)) return entry;
            const origin = movingItems.find((moving) => moving.id === entry.id);
            if (!origin) return entry;
            let nextX = origin.x + dx;
            let nextY = origin.y + dy;
            if (snap) {
              nextX = Math.round(nextX / 16) * 16;
              nextY = Math.round(nextY / 16) * 16;
            }
            return { ...entry, x: Math.round(nextX), y: Math.round(nextY) };
          }),
      );
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    const onUp = () => cleanup();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startResize = (event: ReactPointerEvent<HTMLElement>, item: BoardItem) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    selectItem(item.id);
    const startX = event.clientX;
    const startY = event.clientY;
    const zoom = getViewport().zoom;
    const startWidth = item.width;
    const startHeight = item.height;
    const minWidth = item.type === 'image' ? 180 : item.type === 'tag' ? 100 : 200;
    const minHeight = item.type === 'text' ? 72 : item.type === 'tag' ? 40 : 130;
    let moved = false;

    const onMove = (moveEvent: PointerEvent) => {
      const dx = (moveEvent.clientX - startX) / zoom;
      const dy = (moveEvent.clientY - startY) / zoom;
      if (!moved && Math.hypot(dx * zoom, dy * zoom) < 3) return;
      if (!moved) {
        moved = true;
        snapshot();
      }
      let width = clamp(startWidth + dx, minWidth, 4000);
      let height = clamp(startHeight + dy, minHeight, 4000);
      if (moveEvent.shiftKey && item.type === 'image' && item.naturalWidth > 0 && item.naturalHeight > 0) {
        const ratio = item.naturalWidth / item.naturalHeight;
        if (Math.abs(dx) >= Math.abs(dy)) {
          height = clamp(width / ratio, minHeight, 4000);
        } else {
          width = clamp(height * ratio, minWidth, 4000);
        }
      }
      patchItem(item.id, { width: Math.round(width), height: Math.round(height) });
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    const onUp = () => cleanup();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startConnect = (event: ReactPointerEvent<HTMLElement>, item: BoardItem, side: 'left' | 'right') => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    selectItem(item.id);
    const startX = side === 'right' ? item.x + item.width : item.x;
    const startY = item.y + item.height / 2;
    setConnectingLine({ fromId: item.id, side, x1: startX, y1: startY, x2: startX, y2: startY });

    const onMove = (moveEvent: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const current = getViewport();
      const worldX = (moveEvent.clientX - rect.left - current.x) / current.zoom;
      const worldY = (moveEvent.clientY - rect.top - current.y) / current.zoom;
      setConnectingLine((line) => (line ? { ...line, x2: worldX, y2: worldY } : line));
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    const onUp = (upEvent: PointerEvent) => {
      cleanup();
      setConnectingLine(null);
      const under = document.elementFromPoint(upEvent.clientX, upEvent.clientY) as HTMLElement | null;
      const target = under?.closest('[data-item-id]') as HTMLElement | null;
      const toId = target?.dataset.itemId;
      if (toId && toId !== item.id) addConnection(item.id, toId);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startMarquee = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const startX = event.clientX - rect.left;
    const startY = event.clientY - rect.top;
    const baseSelection = selectedIdsRef.current;
    let moved = false;
    setMarquee({ x: startX, y: startY, w: 0, h: 0 });

    const onMove = (moveEvent: PointerEvent) => {
      if (!moved && Math.hypot(moveEvent.clientX - event.clientX, moveEvent.clientY - event.clientY) < 3) return;
      moved = true;
      const currentX = moveEvent.clientX - rect.left;
      const currentY = moveEvent.clientY - rect.top;
      setMarquee({
        x: Math.min(startX, currentX),
        y: Math.min(startY, currentY),
        w: Math.abs(currentX - startX),
        h: Math.abs(currentY - startY),
      });
    };
    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setMarquee(null);
      if (!moved) {
        if (!upEvent.shiftKey) setSelection([]);
        return;
      }
      const vp = getViewport();
      const x1 = (Math.min(startX, upEvent.clientX - rect.left) - vp.x) / vp.zoom;
      const y1 = (Math.min(startY, upEvent.clientY - rect.top) - vp.y) / vp.zoom;
      const x2 = (Math.max(startX, upEvent.clientX - rect.left) - vp.x) / vp.zoom;
      const y2 = (Math.max(startY, upEvent.clientY - rect.top) - vp.y) / vp.zoom;
      const hits = items
        .filter((item) => item.x < x2 && item.x + item.width > x1 && item.y < y2 && item.y + item.height > y1)
        .map((item) => item.id);
      setSelection([...new Set([...baseSelection, ...hits])]);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = () => setCanvasSize({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const current = getBoard();
    if (!current?.needsFit || initialFitDoneRef.current || canvasSize.width < 10 || canvasSize.height < 10) return;
    initialFitDoneRef.current = true;
    fitView();
    useAppStore.getState().mutateBoard(boardId, (entry) => ({ ...entry, needsFit: false }), { history: false, touch: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasSize.width, canvasSize.height]);

  useEffect(() => {
    if (selectedIds.length === 0 || canvasSize.width < 10) return;
    const current = getBoard();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!current || !rect) return;
    const vp = current.viewport;
    const margin = 28;
    const topMargin = 76;
    const bottomMargin = 64;
    let dx = 0;
    let dy = 0;
    for (const id of selectedIds) {
      const item = current.items.find((entry) => entry.id === id);
      if (!item) continue;
      const left = item.x * vp.zoom + vp.x;
      const top = item.y * vp.zoom + vp.y;
      const right = left + item.width * vp.zoom;
      const bottom = top + item.height * vp.zoom;
      if (right > rect.width - margin) dx = Math.min(dx, rect.width - margin - right);
      if (left + dx < margin) dx = Math.max(dx, margin - left);
      if (bottom > rect.height - bottomMargin) dy = Math.min(dy, rect.height - bottomMargin - bottom);
      if (top + dy < topMargin) dy = Math.max(dy, topMargin - top);
    }
    if (dx !== 0 || dy !== 0) {
      setViewport({ x: Math.round(vp.x + dx), y: Math.round(vp.y + dy) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, selectedConnectionId, canvasSize.width, canvasSize.height]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const state = useAppStore.getState();
      const current = state.workspace.boards.find((entry) => entry.id === boardId);
      if (!current) return;
      const vp = current.viewport;
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * 0.0075);
        const px = event.clientX - rect.left;
        const py = event.clientY - rect.top;
        const nextZoom = roundZoom(vp.zoom * factor);
        const worldX = (px - vp.x) / vp.zoom;
        const worldY = (py - vp.y) / vp.zoom;
        state.mutateBoard(
          boardId,
          (entry) => ({
            ...entry,
            viewport: {
              zoom: nextZoom,
              x: Math.round(px - worldX * nextZoom),
              y: Math.round(py - worldY * nextZoom),
            },
          }),
          { history: false, touch: false },
        );
      } else {
        const dx = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
        const dy = event.shiftKey && event.deltaX === 0 ? 0 : event.deltaY;
        state.mutateBoard(
          boardId,
          (entry) => ({
            ...entry,
            viewport: { ...entry.viewport, x: Math.round(vp.x - dx), y: Math.round(vp.y - dy) },
          }),
          { history: false, touch: false },
        );
      }
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [boardId]);

  useEffect(() => {
    const valid = selectedIds.filter((id) => board.items.some((item) => item.id === id));
    if (valid.length !== selectedIds.length) {
      selectedIdsRef.current = valid;
      setSelectedIds(valid);
    }
  }, [board.items, selectedIds]);
  useEffect(() => {
    if (selectedConnectionId && !board.connections.some((connection) => connection.id === selectedConnectionId)) {
      selectedConnectionIdRef.current = null;
      setSelectedConnectionId(null);
    }
  }, [board.connections, selectedConnectionId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (lightboxId) return;
      if (document.querySelector('.modal-backdrop')) return;
      const editing = isEditingTarget(event.target);
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;

      if (!editing && mod && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (!editing && mod && key === 'y') {
        event.preventDefault();
        redo();
        return;
      }
      if (!editing && mod && key === 'd') {
        event.preventDefault();
        duplicateSelected();
        return;
      }
      if (!editing && mod && key === 'a') {
        event.preventDefault();
        setSelection(items.map((item) => item.id));
        setTool('multi');
        return;
      }
      if (mod && (key === '=' || key === '+')) {
        event.preventDefault();
        zoomAboutCenter(getViewport().zoom * 1.2);
        return;
      }
      if (mod && key === '-') {
        event.preventDefault();
        zoomAboutCenter(getViewport().zoom / 1.2);
        return;
      }
      if (mod && key === '0') {
        event.preventDefault();
        zoomAboutCenter(1);
        return;
      }
      if (!editing && !mod && key === 'v') {
        setTool('select');
        return;
      }
      if (!editing && !mod && key === 'h') {
        setTool('pan');
        return;
      }
      if (!editing && !mod && key === 'g') {
        setTool('move');
        return;
      }
      if (event.key === ' ' && !editing && activeTag !== 'BUTTON') {
        event.preventDefault();
        spaceRef.current = true;
        setSpaceHeld(true);
        return;
      }
      if (!editing && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault();
        deleteSelected();
        return;
      }
      if (event.key === 'Escape') {
        setSelection([]);
        setCanvasPanelOpen(false);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === ' ') {
        spaceRef.current = false;
        setSpaceHeld(false);
      }
    };
    const onBlur = () => {
      spaceRef.current = false;
      setSpaceHeld(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId, selectedIds, selectedConnectionId, lightboxId, undo, redo, items]);

  const patternStyle = useMemo<CSSProperties>(() => {
    const zoom = viewport.zoom;
    const px = viewport.x;
    const py = viewport.y;
    if (effectivePattern === 'dots') {
      const size = 24 * Math.max(zoom, 0.4);
      return {
        backgroundImage: 'radial-gradient(circle, var(--canvas-dot) 1.3px, transparent 1.5px)',
        backgroundSize: `${size}px ${size}px`,
        backgroundPosition: `${px}px ${py}px`,
      };
    }
    if (effectivePattern === 'grid') {
      const size = 24 * Math.max(zoom, 0.4);
      return {
        backgroundImage:
          'linear-gradient(to right, var(--canvas-dot) 1px, transparent 1px), linear-gradient(to bottom, var(--canvas-dot) 1px, transparent 1px)',
        backgroundSize: `${size}px ${size}px`,
        backgroundPosition: `${px}px ${py}px`,
      };
    }
    if (effectivePattern === 'lines') {
      const size = 28 * Math.max(zoom, 0.4);
      return {
        backgroundImage: 'linear-gradient(to bottom, var(--canvas-dot) 1px, transparent 1px)',
        backgroundSize: `100% ${size}px`,
        backgroundPosition: `0 ${py}px`,
      };
    }
    return {};
  }, [effectivePattern, viewport]);

  const connectionGeo = useMemo(() => {
    const byId = new Map(items.map((item) => [item.id, item]));
    return connections
      .map((connection) => {
        const from = byId.get(connection.from);
        const to = byId.get(connection.to);
        if (!from || !to) return null;
        return { connection, ...edgeGeometry(from, to) };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [connections, items]);

  const tempPath = useMemo(() => {
    if (!connectingLine) return null;
    const { x1, y1, x2, y2, side } = connectingLine;
    const dir = side === 'right' ? 1 : -1;
    const k = clamp(Math.abs(x2 - x1) * 0.45, 40, 180);
    return {
      d: `M ${x1} ${y1} C ${x1 + dir * k} ${y1}, ${x2 - dir * k} ${y2}, ${x2} ${y2}`,
      x2,
      y2,
    };
  }, [connectingLine]);

  const itemLabel = (item: BoardItem): string => {
    if (item.type === 'note') return item.title.trim() || t('items.noteTitleShort');
    if (item.type === 'text') return truncate(item.text.trim() || t('items.text'), 34);
    if (item.type === 'checklist') return item.title.trim() || t('items.checklist');
    if (item.type === 'tag') return item.text.trim() || t('items.tag');
    if (item.type === 'idea') return truncate(item.title || t('items.idea'), 34);
    return item.caption.trim() || item.name || t('inspector.image');
  };

  const selectedConnectionTitle = useMemo(() => {
    if (!selectedConnection) return null;
    const from = items.find((item) => item.id === selectedConnection.from);
    const to = items.find((item) => item.id === selectedConnection.to);
    if (!from || !to) return null;
    return { from: itemLabel(from), to: itemLabel(to) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, selectedConnection, t]);

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.button === 1) {
      startPan(event);
      return;
    }
    if (event.button !== 0) return;
    if (spaceRef.current || toolRef.current === 'pan') {
      startPan(event);
      return;
    }
    if (toolRef.current === 'multi') {
      startMarquee(event);
      return;
    }
    selectConnection(null);
    setSelection([]);
    startPan(event);
  };

  const onCanvasDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (toolRef.current !== 'select') return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const current = getViewport();
    addNoteAt({
      x: (event.clientX - rect.left - current.x) / current.zoom,
      y: (event.clientY - rect.top - current.y) / current.zoom,
    });
  };

  const onDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!dropActive) setDropActive(true);
  };

  const onDragLeave = (event: ReactDragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !event.currentTarget.contains(next)) setDropActive(false);
  };

  const onDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDropActive(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length === 0) return;
    void addImportedImages(() => importDroppedFiles(files));
  };

  const setBoardCanvas = (patch: Partial<{ pattern: CanvasPattern | 'inherit'; background: string | null }>) => {
    useAppStore.getState().mutateBoard(
      boardId,
      (current) => ({
        ...current,
        canvas: {
          pattern: current.canvas?.pattern ?? 'inherit',
          background: current.canvas?.background ?? null,
          ...patch,
        },
      }),
      { history: true },
    );
  };

  const handleExport = async () => {
    const current = getBoard();
    if (!current) return;
    const ok = await exportBoard(current);
    notify(ok ? t('boards.exportDone', { title: current.title }) : t('boards.exportError'));
  };

  const canvasClass = `canvas ${spaceHeld || tool === 'pan' ? 'is-space' : ''} ${panning ? 'is-panning' : ''} ${tool === 'move' ? 'is-move-tool' : ''}`;
  const canvasVars = canvasBackground ? ({ '--canvas': canvasBackground } as CSSProperties) : undefined;

  return (
    <div className="board-view">
      <header className="board-topbar">
        <div className="board-topbar-main">
          <button
            type="button"
            className={`board-glyph board-glyph-lg board-glyph-btn tint-${board.tint}`}
            onClick={() => setIconEditorOpen(true)}
            title={t('board.iconEditTitle')}
            aria-label={t('board.iconEditAria')}
          >
            <BoardGlyph icon={board.icon} customIcon={board.customIcon} size={16} strokeWidth={2} />
          </button>
          <input
            className="board-title-input"
            value={board.title}
            placeholder={t('board.namePlaceholder')}
            aria-label={t('board.nameAria')}
            maxLength={70}
            spellCheck={false}
            onFocus={() => {
              titleSessionRef.current = false;
            }}
            onChange={(event) => {
              if (!titleSessionRef.current) {
                titleSessionRef.current = true;
                snapshot();
              }
              const value = event.target.value;
              useAppStore.getState().mutateBoard(boardId, (current) => ({ ...current, title: value }));
            }}
            onBlur={() => {
              titleSessionRef.current = false;
              if (!getBoard()?.title.trim()) {
                useAppStore.getState().mutateBoard(boardId, (current) => ({ ...current, title: t('board.untitled') }));
              }
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
          <span className="board-topbar-count">
            {items.length} {items.length === 1 ? t('board.countOne', { n: items.length }) : t('board.countMany', { n: items.length })}
          </span>
        </div>
        <div className="board-topbar-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setCanvasPanelOpen((open) => !open)}
            title={t('board.canvasSettings')}
            aria-label={t('board.canvasSettings')}
            aria-expanded={canvasPanelOpen}
          >
            <SlidersHorizontal size={17} strokeWidth={1.9} />
          </button>
          <button type="button" className="icon-btn" onClick={() => void handleExport()} title={t('board.export')} aria-label={t('board.export')}>
            <Download size={17} strokeWidth={1.9} />
          </button>
          <span className="topbar-divider" aria-hidden="true" />
          <button
            type="button"
            className="icon-btn"
            onClick={() => undo()}
            disabled={!canUndo}
            title={`${t('common.undo')} (⌘Z)`}
            aria-label={t('common.undo')}
          >
            <Undo2 size={17} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => redo()}
            disabled={!canRedo}
            title={`${t('common.redo')} (⇧⌘Z)`}
            aria-label={t('common.redo')}
          >
            <Redo2 size={17} strokeWidth={1.9} />
          </button>
          <span className="topbar-divider" aria-hidden="true" />
          <span className={`save-pill is-${saveState}`} role="status" aria-live="polite">
            <span className="save-dot" aria-hidden="true" />
            {saveState === 'saved' ? t('common.saved') : saveState === 'saving' ? t('common.saving') : t('common.saveError')}
          </span>
        </div>
      </header>

      <div className="board-body">
        <div
          className="canvas-wrap"
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          style={canvasVars}
        >
          <div className="canvas-toolbox" data-tour="toolbar" role="toolbar" aria-label={t('tools.label')}>
            {TOOLS.map(({ id, labelKey, hintKey, Icon }) => (
              <button
                key={id}
                type="button"
                className={`toolset-btn ${tool === id ? 'is-active' : ''}`}
                onClick={() => setTool(id)}
                title={`${t(labelKey)} – ${t(hintKey)}`}
                aria-label={t(labelKey)}
                aria-pressed={tool === id}
              >
                <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                <span>{t(labelKey)}</span>
              </button>
            ))}
            {selectedIds.length > 0 && (
              <>
                <span className="toolset-divider" aria-hidden="true" />
                <span className="toolset-count">{t('board.selectedCount', { n: selectedIds.length })}</span>
                <button
                  type="button"
                  className="toolset-btn toolset-btn-icon"
                  onClick={() => setSelection([])}
                  title={t('inspector.deselect')}
                  aria-label={t('inspector.deselect')}
                >
                  <X size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          <div className="component-rail" data-tour="components" role="toolbar" aria-label={t('components.label')}>
            <span className="component-rail-label" aria-hidden="true">
              {t('components.label')}
            </span>
            <button
              type="button"
              className="rail-btn"
              data-tip={t('components.addNote')}
              aria-label={t('components.addNote')}
              onClick={(event) => {
                addNoteAt();
                event.currentTarget.blur();
              }}
            >
              <StickyNote size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="rail-btn"
              data-tip={t('components.addText')}
              aria-label={t('components.addText')}
              onClick={(event) => {
                addText();
                event.currentTarget.blur();
              }}
            >
              <Type size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="rail-btn"
              data-tip={t('components.addImage')}
              aria-label={t('components.addImage')}
              disabled={importing}
              onClick={(event) => {
                handlePickImages();
                event.currentTarget.blur();
              }}
            >
              {importing ? <Loader2 size={17} className="spin" aria-hidden="true" /> : <ImagePlus size={17} strokeWidth={1.9} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="rail-btn"
              data-tip={t('components.addChecklist')}
              aria-label={t('components.addChecklist')}
              onClick={(event) => {
                addChecklist();
                event.currentTarget.blur();
              }}
            >
              <ListChecks size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="rail-btn"
              data-tip={t('components.addIdea')}
              aria-label={t('components.addIdea')}
              onClick={(event) => {
                addIdea();
                event.currentTarget.blur();
              }}
            >
              <Lightbulb size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="rail-btn"
              data-tip={t('components.addTag')}
              aria-label={t('components.addTag')}
              onClick={(event) => {
                addTag();
                event.currentTarget.blur();
              }}
            >
              <Tag size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>

          {canvasPanelOpen && (
            <div className="canvas-settings-panel" role="dialog" aria-label={t('board.canvasSettingsTitle')}>
              <div className="canvas-settings-head">
                <strong>{t('board.canvasSettingsTitle')}</strong>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  onClick={() => setCanvasPanelOpen(false)}
                  aria-label={t('common.close')}
                  title={t('common.close')}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="setting-block">
                <span className="inspector-label">{t('board.canvasPattern')}</span>
                <div className="pattern-grid" role="radiogroup" aria-label={t('board.canvasPattern')}>
                  {(['inherit', ...PATTERN_IDS] as (CanvasPattern | 'inherit')[]).map((id) => {
                    const current = board.canvas?.pattern ?? 'inherit';
                    const active = current === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`pattern-option ${active ? 'is-selected' : ''}`}
                        onClick={() => setBoardCanvas({ pattern: id })}
                      >
                        <span className={`pattern-preview pattern-preview-${id === 'inherit' ? 'plain' : id}`} aria-hidden="true" />
                        <span>{t(`pattern.${id}`)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="setting-block">
                <span className="inspector-label">{t('board.canvasBackground')}</span>
                <div className="canvas-bg-row">
                  {CANVAS_BACKGROUNDS.map((color) => {
                    const active = (board.canvas?.background ?? null) === color;
                    return (
                      <button
                        key={color ?? 'default'}
                        type="button"
                        className={`canvas-bg-swatch ${active ? 'is-selected' : ''}`}
                        style={{ background: color ?? 'var(--panel-3)' }}
                        onClick={() => setBoardCanvas({ background: color })}
                        title={color ?? t('board.canvasBackgroundDefault')}
                        aria-label={color ?? t('board.canvasBackgroundDefault')}
                        aria-pressed={active}
                      >
                        {active && <span className="canvas-bg-check" />}
                      </button>
                    );
                  })}
                  <label className="canvas-bg-swatch canvas-bg-custom" title={t('accent.custom')}>
                    <input
                      type="color"
                      value={board.canvas?.background ?? (document.documentElement.dataset.theme === 'paper' ? '#f5f0e6' : '#0d1017')}
                      onChange={(event) => setBoardCanvas({ background: event.target.value })}
                      aria-label={t('board.canvasBackground')}
                    />
                  </label>
                </div>
                <p className="inspector-hint">{t('board.canvasBackgroundHint')}</p>
              </div>
            </div>
          )}

          <div
            ref={containerRef}
            className={canvasClass}
            style={{ ...patternStyle, ...(canvasBackground ? { backgroundColor: canvasBackground } : null) }}
            onPointerDown={onCanvasPointerDown}
            onDoubleClick={onCanvasDoubleClick}
            data-tour="canvas"
          >
            <div
              className="world"
              style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }}
            >
              <svg className="connections-layer" width="1" height="1" aria-hidden="true">
                {connectionGeo.map(({ connection, d, start, end }) => {
                  const selected = connection.id === selectedConnectionId;
                  return (
                    <g key={connection.id}>
                      <path
                        className="edge-hit"
                        d={d}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          selectConnection(connection.id);
                        }}
                      />
                      <path className={`edge-line ${selected ? 'is-selected' : ''}`} d={d} />
                      <circle className={`edge-end ${selected ? 'is-selected' : ''}`} cx={start.x} cy={start.y} r="4.2" />
                      <circle className={`edge-end ${selected ? 'is-selected' : ''}`} cx={end.x} cy={end.y} r="4.2" />
                    </g>
                  );
                })}
              </svg>

              {items.map((item) => (
                <BoardItemCard
                  key={item.id}
                  item={item}
                  selected={selectedIds.includes(item.id)}
                  onSelect={(mods) => selectItem(item.id, mods)}
                  onStartMove={(event) => startMove(event, item)}
                  onStartResize={(event) => startResize(event, item)}
                  onStartConnect={(event, side) => startConnect(event, item, side)}
                  onBeginEdit={snapshot}
                  onPatch={(patch, options) => patchItem(item.id, patch, options?.history === true)}
                  onOpenImage={() => {
                    if (item.type === 'image') {
                      selectItem(item.id);
                      setLightboxId(item.id);
                    }
                  }}
                />
              ))}

              {tempPath && (
                <svg className="connections-layer temp-connections" width="1" height="1" aria-hidden="true">
                  <path className="edge-temp" d={tempPath.d} />
                  <circle className="edge-temp-end" cx={tempPath.x2} cy={tempPath.y2} r="5" />
                </svg>
              )}
            </div>

            {marquee && (
              <div
                className="canvas-marquee"
                style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }}
                aria-hidden="true"
              />
            )}

            <div className="canvas-controls" onPointerDown={(event) => event.stopPropagation()}>
              <button
                type="button"
                className="canvas-ctrl-btn"
                onClick={() => zoomAboutCenter(getViewport().zoom / 1.2)}
                title={t('board.zoomOut')}
                aria-label={t('board.zoomOut')}
              >
                <Minus size={16} strokeWidth={2} />
              </button>
              <button
                type="button"
                className="canvas-ctrl-zoom"
                onClick={() => zoomAboutCenter(1)}
                title={t('board.zoomReset')}
                aria-label={t('board.zoomResetAria')}
              >
                {Math.round(viewport.zoom * 100)} %
              </button>
              <button
                type="button"
                className="canvas-ctrl-btn"
                onClick={() => zoomAboutCenter(getViewport().zoom * 1.2)}
                title={t('board.zoomIn')}
                aria-label={t('board.zoomIn')}
              >
                <Plus size={16} strokeWidth={2} />
              </button>
              <span className="canvas-ctrl-divider" aria-hidden="true" />
              <button type="button" className="canvas-ctrl-btn" onClick={fitView} title={t('board.fit')} aria-label={t('board.fit')}>
                <Maximize size={15} strokeWidth={2} />
              </button>
            </div>

            <MiniMap board={board} canvasWidth={canvasSize.width} canvasHeight={canvasSize.height} onCenter={centerOn} />

            <div className="canvas-hint" aria-hidden="true">
              {t('board.hint')}
            </div>

            {items.length === 0 && (
              <div className="canvas-empty">
                <span className="canvas-empty-icon">
                  <Sparkles size={26} strokeWidth={1.6} aria-hidden="true" />
                </span>
                <h2>{t('board.emptyTitle')}</h2>
                <p>{t('board.emptyBody')}</p>
                <div className="canvas-empty-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={(event) => {
                      addNoteAt();
                      event.currentTarget.blur();
                    }}
                  >
                    <StickyNote size={16} strokeWidth={2} aria-hidden="true" />
                    {t('board.firstNote')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={(event) => {
                      handlePickImages();
                      event.currentTarget.blur();
                    }}
                    disabled={importing}
                  >
                    {importing ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <ImagePlus size={16} strokeWidth={2} aria-hidden="true" />}
                    {t('board.addImage')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {dropActive && (
            <div className="drop-overlay" aria-hidden="true">
              <div className="drop-card">
                <ImagePlus size={28} strokeWidth={1.6} />
                <strong>{t('board.dropTitle')}</strong>
                <span>{t('board.dropBody')}</span>
              </div>
            </div>
          )}
        </div>

        {(selectedIds.length > 0 || selectedConnectionTitle) && (
          <Inspector
            item={selectedItem}
            selectedCount={selectedIds.length}
            connectionTitle={selectedConnectionTitle}
            onChange={(patch, history) => {
              if (selectedIds.length === 1) patchItem(selectedIds[0], patch, history === true);
            }}
            onDelete={deleteSelected}
            onDuplicate={duplicateSelected}
            onBringFront={bringToFront}
            onSendBack={sendToBack}
            onOpenImage={() => {
              if (selectedItem?.type === 'image') setLightboxId(selectedItem.id);
            }}
            onRerollIdea={() => {
              if (selectedItem?.type === 'idea') rerollIdeaItem(selectedItem);
            }}
            onClearSelection={() => setSelection([])}
            onClose={() => {
              setSelection([]);
              selectConnection(null);
            }}
          />
        )}
      </div>

      {lightboxItem && lightboxItem.type === 'image' && (
        <Lightbox item={lightboxItem} onClose={() => setLightboxId(null)} />
      )}

      {iconEditorOpen && <IconEditorModal board={board} onClose={() => setIconEditorOpen(false)} />}
    </div>
  );
}

export function BoardView({ boardId }: { boardId: string }) {
  const board = useAppStore((state) => state.workspace.boards.find((entry) => entry.id === boardId));
  if (!board) return null;
  return <BoardCanvas board={board} />;
}
