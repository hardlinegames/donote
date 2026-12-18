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
  ImagePlus,
  ListChecks,
  Loader2,
  Maximize,
  Minus,
  Plus,
  Redo2,
  Sparkles,
  StickyNote,
  Type,
  Undo2,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type {
  Board,
  BoardItem,
  ChecklistItem,
  Connection,
  ImageItem,
  ImportedImage,
  NoteColor,
  NoteItem,
  TextItem,
  Viewport,
} from '../lib/types';
import { clamp, isEditingTarget, truncate, uid } from '../lib/format';
import { importDroppedFiles, pickImages } from '../lib/storage';
import { NOTE_COLORS } from '../data/noteColors';
import { BoardGlyph } from '../components/BoardGlyph';
import { BoardItemCard, type ItemPatch } from '../components/BoardItemCard';
import { Inspector } from '../components/Inspector';
import { Lightbox } from '../components/Lightbox';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const COLOR_CYCLE: NoteColor[] = ['butter', 'rose', 'sky', 'mint', 'lavender', 'tangerine', 'paper'];

function roundZoom(value: number): number {
  return Math.round(clamp(value, MIN_ZOOM, MAX_ZOOM) * 1000) / 1000;
}

function itemLabel(item: BoardItem): string {
  if (item.type === 'note') return item.title.trim() || 'Notiz';
  if (item.type === 'text') return truncate(item.text.trim() || 'Text', 34);
  if (item.type === 'checklist') return item.title.trim() || 'Checkliste';
  return item.caption.trim() || item.name || 'Bild';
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

  // Prefer the side where the cards actually have free space. This avoids
  // wide loops when two cards overlap on one axis.
  const sideBySide = to.x >= from.x + from.width || from.x >= to.x + to.width;
  const stacked = to.y >= from.y + from.height || from.y >= to.y + to.height;
  const useHorizontal = sideBySide || (!stacked && Math.abs(dx) > Math.abs(dy));

  if (!sideBySide && !stacked) {
    // Overlapping cards: connect the facing edges along the center line, so
    // the line stays short instead of looping around the cards.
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
      title="Klicken oder ziehen, um den Ausschnitt zu verschieben"
      aria-label="Minikarte: Ausschnitt verschieben"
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
  const pattern = useAppStore((state) => state.settings.pattern);
  const canUndo = useAppStore((state) => state.past.length > 0);
  const canRedo = useAppStore((state) => state.future.length > 0);
  const saveState = useAppStore((state) => state.saveState);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);
  const notify = useAppStore((state) => state.notify);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  // Refs mirror the selection synchronously so keyboard shortcuts act on the
  // item that was just clicked, even before the next render commits.
  const selectedIdRef = useRef<string | null>(null);
  const selectedConnectionIdRef = useRef<string | null>(null);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [connectingLine, setConnectingLine] = useState<ConnectingLine | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [importing, setImporting] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  const containerRef = useRef<HTMLDivElement>(null);
  const spaceRef = useRef(false);
  const titleSessionRef = useRef(false);
  const initialFitDoneRef = useRef(false);

  const items = board.items;
  const connections = board.connections;
  const viewport = board.viewport;
  const selectedItem = selectedId ? items.find((item) => item.id === selectedId) ?? null : null;
  const selectedConnection = selectedConnectionId ? connections.find((connection) => connection.id === selectedConnectionId) ?? null : null;
  const lightboxItem = lightboxId ? items.find((item) => item.id === lightboxId && item.type === 'image') ?? null : null;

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

  selectedIdRef.current = selectedId;
  selectedConnectionIdRef.current = selectedConnectionId;

  const selectItem = (id: string | null) => {
    selectedIdRef.current = id;
    selectedConnectionIdRef.current = null;
    setSelectedId(id);
    setSelectedConnectionId(null);
  };

  const selectConnection = (id: string | null) => {
    selectedConnectionIdRef.current = id;
    selectedIdRef.current = null;
    setSelectedConnectionId(id);
    setSelectedId(null);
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
    const sideInset = 30;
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
      notify(imported.length === 1 ? 'Bild hinzugefügt – Originalqualität bleibt erhalten.' : `${imported.length} Bilder hinzugefügt.`);
    } catch (error) {
      console.error('Bildimport fehlgeschlagen:', error);
      notify('Bild konnte nicht importiert werden.');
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
    if (exists) {
      notify('Diese Karten sind schon verbunden.');
      return;
    }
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
    const activeId = selectedIdRef.current;
    if (!activeId) return;
    useAppStore.getState().mutateBoard(
      boardId,
      (current) => ({
        ...current,
        items: current.items.filter((entry) => entry.id !== activeId),
        connections: current.connections.filter((entry) => entry.from !== activeId && entry.to !== activeId),
      }),
      { history: true },
    );
    selectItem(null);
  };

  const duplicateSelected = () => {
    const current = getBoard();
    const activeId = selectedIdRef.current;
    if (!current || !activeId) return;
    const original = current.items.find((entry) => entry.id === activeId);
    if (!original) return;
    const copyBase = {
      ...original,
      id: uid(),
      x: original.x + 36,
      y: original.y + 36,
      z: current.items.reduce((max, item) => Math.max(max, item.z), 0) + 1,
      createdAt: Date.now(),
    };
    const copy: BoardItem =
      copyBase.type === 'checklist'
        ? { ...copyBase, entries: copyBase.entries.map((entry) => ({ ...entry, id: uid() })) }
        : copyBase;
    mutateItems((_, list) => [...list, copy], { history: true });
    selectItem(copy.id);
  };

  const bringToFront = () => {
    const activeId = selectedIdRef.current;
    if (!activeId) return;
    patchItem(activeId, { z: nextZ() }, true);
  };

  const sendToBack = () => {
    const activeId = selectedIdRef.current;
    if (!activeId) return;
    const minZ = items.reduce((min, item) => Math.min(min, item.z), 0);
    patchItem(activeId, { z: minZ - 1 }, true);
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
    if (event.button !== 0 || spaceRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    selectItem(item.id);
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
      let nextX = item.x + dx;
      let nextY = item.y + dy;
      if (moveEvent.shiftKey) {
        nextX = Math.round(nextX / 16) * 16;
        nextY = Math.round(nextY / 16) * 16;
      }
      patchItem(item.id, { x: Math.round(nextX), y: Math.round(nextY) });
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
    const minWidth = item.type === 'image' ? 180 : 200;
    const minHeight = item.type === 'text' ? 72 : 130;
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

  // Keep the canvas size in sync for the minimap and fit-to-view.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = () => setCanvasSize({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // New boards open with all cards in view, whatever the window size is.
  useEffect(() => {
    const current = getBoard();
    if (!current?.needsFit || initialFitDoneRef.current || canvasSize.width < 10 || canvasSize.height < 10) return;
    initialFitDoneRef.current = true;
    fitView();
    useAppStore.getState().mutateBoard(boardId, (entry) => ({ ...entry, needsFit: false }), { history: false, touch: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasSize.width, canvasSize.height]);

  // When the docked inspector opens (or the window resizes), keep the selected
  // card inside the visible canvas by nudging the viewport if needed.
  useEffect(() => {
    if (!selectedId || canvasSize.width < 10) return;
    const current = getBoard();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!current || !rect) return;
    const item = current.items.find((entry) => entry.id === selectedId);
    if (!item) return;
    const vp = current.viewport;
    const margin = 28;
    const topMargin = 76;
    const bottomMargin = 64;
    const left = item.x * vp.zoom + vp.x;
    const top = item.y * vp.zoom + vp.y;
    const right = left + item.width * vp.zoom;
    const bottom = top + item.height * vp.zoom;
    let dx = 0;
    let dy = 0;
    if (right > rect.width - margin) dx = rect.width - margin - right;
    if (left + dx < margin) dx = margin - left;
    if (bottom > rect.height - bottomMargin) dy = rect.height - bottomMargin - bottom;
    if (top + dy < topMargin) dy = topMargin - top;
    if (dx !== 0 || dy !== 0) {
      setViewport({ x: Math.round(vp.x + dx), y: Math.round(vp.y + dy) });
    }
    // Only react to selection and canvas-size changes, not to manual panning.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selectedConnectionId, canvasSize.width, canvasSize.height]);

  // Zoom with Cmd/Ctrl + wheel, pan with the trackpad or mouse wheel.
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

  // Drop stale selections after undo or a delete.
  useEffect(() => {
    if (selectedId && !board.items.some((item) => item.id === selectedId)) selectItem(null);
  }, [board.items, selectedId]);
  useEffect(() => {
    if (selectedConnectionId && !board.connections.some((connection) => connection.id === selectedConnectionId)) {
      selectedConnectionIdRef.current = null;
      setSelectedConnectionId(null);
    }
  }, [board.connections, selectedConnectionId]);

  // Keyboard shortcuts on the canvas.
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
        selectItem(null);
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
  }, [boardId, selectedId, selectedConnectionId, lightboxId, undo, redo]);

  const patternStyle = useMemo<CSSProperties>(() => {
    const zoom = viewport.zoom;
    const px = viewport.x;
    const py = viewport.y;
    if (pattern === 'dots') {
      const size = 24 * Math.max(zoom, 0.4);
      return {
        backgroundImage: 'radial-gradient(circle, var(--canvas-dot) 1.3px, transparent 1.5px)',
        backgroundSize: `${size}px ${size}px`,
        backgroundPosition: `${px}px ${py}px`,
      };
    }
    if (pattern === 'grid') {
      const size = 24 * Math.max(zoom, 0.4);
      return {
        backgroundImage:
          'linear-gradient(to right, var(--canvas-dot) 1px, transparent 1px), linear-gradient(to bottom, var(--canvas-dot) 1px, transparent 1px)',
        backgroundSize: `${size}px ${size}px`,
        backgroundPosition: `${px}px ${py}px`,
      };
    }
    if (pattern === 'lines') {
      const size = 28 * Math.max(zoom, 0.4);
      return {
        backgroundImage: 'linear-gradient(to bottom, var(--canvas-dot) 1px, transparent 1px)',
        backgroundSize: `100% ${size}px`,
        backgroundPosition: `0 ${py}px`,
      };
    }
    return {};
  }, [pattern, viewport]);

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

  const selectedConnectionTitle = useMemo(() => {
    if (!selectedConnection) return null;
    const from = items.find((item) => item.id === selectedConnection.from);
    const to = items.find((item) => item.id === selectedConnection.to);
    if (!from || !to) return null;
    return { from: itemLabel(from), to: itemLabel(to) };
  }, [items, selectedConnection]);

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button === 1) {
      startPan(event);
      return;
    }
    if (event.button !== 0) return;
    if (spaceRef.current) {
      startPan(event);
      return;
    }
    if (event.target === event.currentTarget) {
      selectItem(null);
      startPan(event);
    }
  };

  const onCanvasDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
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

  const canvasClass = `canvas ${spaceHeld ? 'is-space' : ''} ${panning ? 'is-panning' : ''}`;

  return (
    <div className="board-view">
      <header className="board-topbar">
        <div className="board-topbar-main">
          <span className={`board-glyph board-glyph-lg tint-${board.tint}`}>
            <BoardGlyph icon={board.icon} size={16} strokeWidth={2} />
          </span>
          <input
            className="board-title-input"
            value={board.title}
            placeholder="Board-Name"
            aria-label="Board-Name"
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
                useAppStore.getState().mutateBoard(boardId, (current) => ({ ...current, title: 'Unbenanntes Board' }));
              }
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
          <span className="board-topbar-count">
            {items.length} {items.length === 1 ? 'Karte' : 'Karten'}
          </span>
        </div>
        <div className="board-topbar-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => undo()}
            disabled={!canUndo}
            title="Rückgängig (⌘Z)"
            aria-label="Rückgängig"
          >
            <Undo2 size={17} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => redo()}
            disabled={!canRedo}
            title="Wiederholen (⇧⌘Z)"
            aria-label="Wiederholen"
          >
            <Redo2 size={17} strokeWidth={1.9} />
          </button>
          <span className="topbar-divider" aria-hidden="true" />
          <span className={`save-pill is-${saveState}`} role="status" aria-live="polite">
            <span className="save-dot" aria-hidden="true" />
            {saveState === 'saved' ? 'Gespeichert' : saveState === 'saving' ? 'Speichert …' : 'Speichern fehlgeschlagen'}
          </span>
        </div>
      </header>

      <div className="board-body">
      <div
        className="canvas-wrap"
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <div
          ref={containerRef}
          className={canvasClass}
          style={patternStyle}
          onPointerDown={onCanvasPointerDown}
          onDoubleClick={onCanvasDoubleClick}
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
                selected={item.id === selectedId}
                onSelect={() => selectItem(item.id)}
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

          <div className="canvas-controls" onPointerDown={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="canvas-ctrl-btn"
              onClick={() => zoomAboutCenter(getViewport().zoom / 1.2)}
              title="Verkleinern (⌘−)"
              aria-label="Verkleinern"
            >
              <Minus size={16} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="canvas-ctrl-zoom"
              onClick={() => zoomAboutCenter(1)}
              title="Auf 100 % setzen (⌘0)"
              aria-label="Auf 100 Prozent setzen"
            >
              {Math.round(viewport.zoom * 100)} %
            </button>
            <button
              type="button"
              className="canvas-ctrl-btn"
              onClick={() => zoomAboutCenter(getViewport().zoom * 1.2)}
              title="Vergrößern (⌘+)"
              aria-label="Vergrößern"
            >
              <Plus size={16} strokeWidth={2} />
            </button>
            <span className="canvas-ctrl-divider" aria-hidden="true" />
            <button type="button" className="canvas-ctrl-btn" onClick={fitView} title="Alles einpassen" aria-label="Alles einpassen">
              <Maximize size={15} strokeWidth={2} />
            </button>
          </div>

          <MiniMap
            board={board}
            canvasWidth={canvasSize.width}
            canvasHeight={canvasSize.height}
            onCenter={centerOn}
          />

          <div className="canvas-hint" aria-hidden="true">
            Doppelklick: Notiz · Leertaste + Ziehen: Verschieben · ⌘ + Scrollen: Zoomen
          </div>

          {items.length === 0 && (
            <div className="canvas-empty">
              <span className="canvas-empty-icon">
                <Sparkles size={26} strokeWidth={1.6} aria-hidden="true" />
              </span>
              <h2>Noch ist hier Platz.</h2>
              <p>Füge deine erste Notiz hinzu, schreibe einen Gedanken oder ziehe Bilder aus dem Finder hierher.</p>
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
                  Erste Notiz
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
                  Bild hinzufügen
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="canvas-toolbar" role="toolbar" aria-label="Karten hinzufügen" onPointerDown={(event) => event.stopPropagation()}>
          <button
            type="button"
            className="tool-btn"
            onClick={(event) => {
              addNoteAt();
              event.currentTarget.blur();
            }}
            title="Notiz hinzufügen"
          >
            <StickyNote size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>Notiz</span>
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={(event) => {
              addText();
              event.currentTarget.blur();
            }}
            title="Text hinzufügen"
          >
            <Type size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>Text</span>
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={(event) => {
              handlePickImages();
              event.currentTarget.blur();
            }}
            disabled={importing}
            title="Bild in Originalqualität hinzufügen"
          >
            {importing ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <ImagePlus size={16} strokeWidth={1.9} aria-hidden="true" />}
            <span>Bild</span>
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={(event) => {
              addChecklist();
              event.currentTarget.blur();
            }}
            title="Checkliste hinzufügen"
          >
            <ListChecks size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>Checkliste</span>
          </button>
        </div>

        {dropActive && (
          <div className="drop-overlay" aria-hidden="true">
            <div className="drop-card">
              <ImagePlus size={28} strokeWidth={1.6} />
              <strong>Bilder hier ablegen</strong>
              <span>Originaldateien bleiben in voller Auflösung erhalten.</span>
            </div>
          </div>
        )}
      </div>

      {(selectedItem || selectedConnectionTitle) && (
        <Inspector
          item={selectedItem}
          connectionTitle={selectedConnectionTitle}
          onChange={(patch, history) => {
            if (selectedId) patchItem(selectedId, patch, history === true);
          }}
          onDelete={deleteSelected}
          onDuplicate={duplicateSelected}
          onBringFront={bringToFront}
          onSendBack={sendToBack}
          onOpenImage={() => {
            if (selectedItem?.type === 'image') setLightboxId(selectedItem.id);
          }}
          onClose={() => {
            selectItem(null);
          }}
        />
      )}
      </div>

      {lightboxItem && lightboxItem.type === 'image' && (
        <Lightbox item={lightboxItem} onClose={() => setLightboxId(null)} />
      )}
    </div>
  );
}

export function BoardView({ boardId }: { boardId: string }) {
  const board = useAppStore((state) => state.workspace.boards.find((entry) => entry.id === boardId));
  if (!board) return null;
  return <BoardCanvas board={board} />;
}
