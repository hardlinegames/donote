import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Check, GripHorizontal, Maximize2, Plus, X } from 'lucide-react';
import type {
  BoardItem,
  ChecklistItem,
  ImageItem,
  NoteItem,
  TextItem,
  TextStyle,
} from '../lib/types';
import { NOTE_COLORS } from '../data/noteColors';
import { uid } from '../lib/format';
import { AssetImage } from './AssetImage';

export type ItemPatch = Partial<Omit<NoteItem, 'type'>> &
  Partial<Omit<TextItem, 'type'>> &
  Partial<Omit<ImageItem, 'type'>> &
  Partial<Omit<ChecklistItem, 'type'>>;

interface BoardItemCardProps {
  item: BoardItem;
  selected: boolean;
  onSelect: () => void;
  onStartMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onStartResize: (event: ReactPointerEvent<HTMLElement>) => void;
  onStartConnect: (event: ReactPointerEvent<HTMLElement>, side: 'left' | 'right') => void;
  onBeginEdit: () => void;
  onPatch: (patch: ItemPatch, options?: { history?: boolean }) => void;
  onOpenImage: () => void;
}

const TEXT_PLACEHOLDERS: Record<TextStyle, string> = {
  heading: 'Große Überschrift',
  subheading: 'Untertitel',
  body: 'Schreibe einen Gedanken …',
  quote: 'Ein Zitat oder Leitsatz …',
};

function useEditSession(onBeginEdit: () => void) {
  const active = useRef(false);
  return {
    onFocus: () => {
      active.current = false;
    },
    onBlur: () => {
      active.current = false;
    },
    beforeChange: () => {
      if (!active.current) {
        active.current = true;
        onBeginEdit();
      }
    },
  };
}

function Frame({
  item,
  selected,
  onSelect,
  onStartMove,
  onStartResize,
  onStartConnect,
  className,
  style,
  children,
}: {
  item: BoardItem;
  selected: boolean;
  onSelect: () => void;
  onStartMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onStartResize: (event: ReactPointerEvent<HTMLElement>) => void;
  onStartConnect: (event: ReactPointerEvent<HTMLElement>, side: 'left' | 'right') => void;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      className={`board-item item-${item.type} item-kind-${className} ${selected ? 'is-selected' : ''}`}
      data-item-id={item.id}
      style={{ left: item.x, top: item.y, width: item.width, height: item.height, zIndex: item.z, ...style }}
      onPointerDown={onSelect}
    >
      {children}
      <button
        type="button"
        className="item-handle"
        onPointerDown={onStartMove}
        onClick={(event) => event.preventDefault()}
        title="Karte verschieben"
        aria-label="Karte verschieben"
      >
        <GripHorizontal size={15} strokeWidth={2.1} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="connect-port port-left"
        onPointerDown={(event) => {
          event.stopPropagation();
          onStartConnect(event, 'left');
        }}
        title="Verbindung ziehen"
        aria-label="Verbindung ziehen"
      />
      <button
        type="button"
        className="connect-port port-right"
        onPointerDown={(event) => {
          event.stopPropagation();
          onStartConnect(event, 'right');
        }}
        title="Verbindung ziehen"
        aria-label="Verbindung ziehen"
      />
      <button
        type="button"
        className="resize-handle"
        onPointerDown={(event) => {
          event.stopPropagation();
          onStartResize(event);
        }}
        title="Größe ändern"
        aria-label="Größe ändern"
      >
        <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
          <path d="M8 1 L1 8 M8 4.5 L4.5 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </svg>
      </button>
    </div>
  );
}

function NoteCard({
  item,
  selected,
  onSelect,
  onStartMove,
  onStartResize,
  onStartConnect,
  onBeginEdit,
  onPatch,
}: BoardItemCardProps & { item: NoteItem }) {
  const session = useEditSession(onBeginEdit);
  const colors = NOTE_COLORS[item.color] ?? NOTE_COLORS.paper;

  return (
    <Frame
      item={item}
      selected={selected}
      onSelect={onSelect}
      onStartMove={onStartMove}
      onStartResize={onStartResize}
      onStartConnect={onStartConnect}
      className="note"
      style={{ '--note-bg': colors.bg, '--note-ink': colors.ink } as CSSProperties}
    >
      <div className="item-surface note-surface">
        <input
          className="note-title"
          value={item.title}
          placeholder="Titel der Notiz"
          aria-label="Titel der Notiz"
          maxLength={90}
          spellCheck={false}
          onFocus={session.onFocus}
          onBlur={session.onBlur}
          onChange={(event) => {
            session.beforeChange();
            onPatch({ title: event.target.value });
          }}
        />
        <textarea
          className="note-text"
          value={item.text}
          placeholder="Schreibe deinen Gedanken …"
          aria-label="Inhalt der Notiz"
          spellCheck={false}
          onFocus={session.onFocus}
          onBlur={session.onBlur}
          onChange={(event) => {
            session.beforeChange();
            onPatch({ text: event.target.value });
          }}
        />
      </div>
    </Frame>
  );
}

function TextCard({
  item,
  selected,
  onSelect,
  onStartMove,
  onStartResize,
  onStartConnect,
  onBeginEdit,
  onPatch,
}: BoardItemCardProps & { item: TextItem }) {
  const session = useEditSession(onBeginEdit);
  return (
    <Frame
      item={item}
      selected={selected}
      onSelect={onSelect}
      onStartMove={onStartMove}
      onStartResize={onStartResize}
      onStartConnect={onStartConnect}
      className={`text text-${item.style}`}
    >
      <div className={`item-surface text-surface text-style-${item.style}`}>
        <textarea
          className="text-content"
          value={item.text}
          placeholder={TEXT_PLACEHOLDERS[item.style]}
          aria-label="Text"
          spellCheck={false}
          onFocus={session.onFocus}
          onBlur={session.onBlur}
          onChange={(event) => {
            session.beforeChange();
            onPatch({ text: event.target.value });
          }}
        />
      </div>
    </Frame>
  );
}

function ChecklistCard({
  item,
  selected,
  onSelect,
  onStartMove,
  onStartResize,
  onStartConnect,
  onBeginEdit,
  onPatch,
}: BoardItemCardProps & { item: ChecklistItem }) {
  const session = useEditSession(onBeginEdit);
  const colors = NOTE_COLORS[item.color] ?? NOTE_COLORS.paper;

  const updateEntries = (entries: ChecklistItem['entries'], history: boolean) => {
    if (history) onBeginEdit();
    onPatch({ entries });
  };

  return (
    <Frame
      item={item}
      selected={selected}
      onSelect={onSelect}
      onStartMove={onStartMove}
      onStartResize={onStartResize}
      onStartConnect={onStartConnect}
      className="note checklist"
      style={{ '--note-bg': colors.bg, '--note-ink': colors.ink } as CSSProperties}
    >
      <div className="item-surface note-surface checklist-surface">
        <input
          className="note-title"
          value={item.title}
          placeholder="Checkliste"
          aria-label="Titel der Checkliste"
          maxLength={80}
          spellCheck={false}
          onFocus={session.onFocus}
          onBlur={session.onBlur}
          onChange={(event) => {
            session.beforeChange();
            onPatch({ title: event.target.value });
          }}
        />
        <div className="check-entries">
          {item.entries.map((entry) => (
            <div className={`check-row ${entry.done ? 'is-done' : ''}`} key={entry.id}>
              <button
                type="button"
                className={`check-toggle ${entry.done ? 'is-checked' : ''}`}
                aria-label={entry.done ? 'Als offen markieren' : 'Als erledigt markieren'}
                aria-pressed={entry.done}
                onClick={() =>
                  updateEntries(
                    item.entries.map((current) => (current.id === entry.id ? { ...current, done: !current.done } : current)),
                    true,
                  )
                }
              >
                {entry.done && <Check size={12} strokeWidth={3} aria-hidden="true" />}
              </button>
              <input
                className="check-input"
                value={entry.text}
                placeholder="Punkt …"
                aria-label="Checklisten-Punkt"
                spellCheck={false}
                onFocus={session.onFocus}
                onBlur={session.onBlur}
                onChange={(event) => {
                  session.beforeChange();
                  updateEntries(
                    item.entries.map((current) => (current.id === entry.id ? { ...current, text: event.target.value } : current)),
                    false,
                  );
                }}
              />
              <button
                type="button"
                className="check-remove"
                title="Punkt entfernen"
                aria-label="Punkt entfernen"
                onClick={() => updateEntries(item.entries.filter((current) => current.id !== entry.id), true)}
              >
                <X size={12} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="check-add"
            onClick={() => updateEntries([...item.entries, { id: uid(), text: '', done: false }], true)}
          >
            <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
            Punkt hinzufügen
          </button>
        </div>
      </div>
    </Frame>
  );
}

function ImageCard({
  item,
  selected,
  onSelect,
  onStartMove,
  onStartResize,
  onStartConnect,
  onBeginEdit,
  onPatch,
  onOpenImage,
}: BoardItemCardProps & { item: ImageItem }) {
  const session = useEditSession(onBeginEdit);
  return (
    <Frame
      item={item}
      selected={selected}
      onSelect={onSelect}
      onStartMove={onStartMove}
      onStartResize={onStartResize}
      onStartConnect={onStartConnect}
      className="image"
    >
      <div className="item-surface image-surface" onDoubleClick={onOpenImage}>
        <AssetImage
          assetKey={item.assetKey}
          alt={item.caption || item.name}
          className={`image-el image-fit-${item.fit}`}
          onLoaded={(width, height) => {
            if (!item.naturalWidth || !item.naturalHeight) {
              onPatch({ naturalWidth: width, naturalHeight: height });
            }
          }}
        />
      </div>
      <button
        type="button"
        className="image-zoom-btn"
        onClick={(event) => {
          event.stopPropagation();
          onOpenImage();
        }}
        title="In voller Auflösung ansehen"
        aria-label="Bild in voller Auflösung ansehen"
      >
        <Maximize2 size={14} strokeWidth={2} aria-hidden="true" />
      </button>
      <div className="image-caption-bar">
        <input
          className="image-caption"
          value={item.caption}
          placeholder="Bildunterschrift …"
          aria-label="Bildunterschrift"
          maxLength={120}
          spellCheck={false}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
          onFocus={session.onFocus}
          onBlur={session.onBlur}
          onChange={(event) => {
            session.beforeChange();
            onPatch({ caption: event.target.value });
          }}
        />
      </div>
    </Frame>
  );
}

export function BoardItemCard(props: BoardItemCardProps) {
  switch (props.item.type) {
    case 'note':
      return <NoteCard {...props} item={props.item} />;
    case 'text':
      return <TextCard {...props} item={props.item} />;
    case 'checklist':
      return <ChecklistCard {...props} item={props.item} />;
    case 'image':
      return <ImageCard {...props} item={props.item} />;
    default:
      return null;
  }
}
