import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Check, Dices, GripHorizontal, Maximize2, Plus, X } from 'lucide-react';
import type {
  BoardItem,
  ChecklistItem,
  GeneratedIdea,
  IdeaItem,
  ImageItem,
  NoteItem,
  SlotCategory,
  TagItem,
  TextItem,
  TextStyle,
} from '../lib/types';
import { NOTE_COLORS } from '../data/noteColors';
import { SLOT_CATEGORIES, ALL_UNLOCKED, buildIdea, maskOnly, rollSlots, slotsFromIdea } from '../lib/ideaGenerator';
import { uid } from '../lib/format';
import { useT } from '../i18n/useT';
import { AssetImage } from './AssetImage';

export type ItemPatch = Partial<Omit<NoteItem, 'type'>> &
  Partial<Omit<TextItem, 'type'>> &
  Partial<Omit<ImageItem, 'type'>> &
  Partial<Omit<ChecklistItem, 'type'>> &
  Partial<Omit<IdeaItem, 'type'>> &
  Partial<Omit<TagItem, 'type'>>;

interface BoardItemCardProps {
  item: BoardItem;
  selected: boolean;
  onSelect: (event?: { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }) => void;
  onStartMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onStartResize: (event: ReactPointerEvent<HTMLElement>) => void;
  onStartConnect: (event: ReactPointerEvent<HTMLElement>, side: 'left' | 'right') => void;
  onBeginEdit: () => void;
  onPatch: (patch: ItemPatch, options?: { history?: boolean }) => void;
  onOpenImage: () => void;
}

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
  onSelect: (event?: { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }) => void;
  onStartMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onStartResize: (event: ReactPointerEvent<HTMLElement>) => void;
  onStartConnect: (event: ReactPointerEvent<HTMLElement>, side: 'left' | 'right') => void;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div
      className={`board-item item-${item.type} item-kind-${className} ${selected ? 'is-selected' : ''}`}
      data-item-id={item.id}
      style={{ left: item.x, top: item.y, width: item.width, height: item.height, zIndex: item.z, ...style }}
      onPointerDown={(event) => {
        if (event.button === 0 || event.button === 2) {
          onSelect({ shiftKey: event.shiftKey, metaKey: event.metaKey, ctrlKey: event.ctrlKey });
        }
      }}
    >
      {children}
      <button
        type="button"
        className="item-handle"
        onPointerDown={onStartMove}
        onClick={(event) => event.preventDefault()}
        title={t('items.move')}
        aria-label={t('items.move')}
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
        title={t('items.connect')}
        aria-label={t('items.connect')}
      />
      <button
        type="button"
        className="connect-port port-right"
        onPointerDown={(event) => {
          event.stopPropagation();
          onStartConnect(event, 'right');
        }}
        title={t('items.connect')}
        aria-label={t('items.connect')}
      />
      <button
        type="button"
        className="resize-handle"
        onPointerDown={(event) => {
          event.stopPropagation();
          onStartResize(event);
        }}
        title={t('items.resize')}
        aria-label={t('items.resize')}
      >
        <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
          <path d="M8 1 L1 8 M8 4.5 L4.5 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </svg>
      </button>
    </div>
  );
}

function NoteCard(props: BoardItemCardProps & { item: NoteItem }) {
  const { item, selected, onSelect, onStartMove, onStartResize, onStartConnect, onBeginEdit, onPatch } = props;
  const t = useT();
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
          placeholder={t('items.noteTitle')}
          aria-label={t('items.noteTitle')}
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
          placeholder={t('items.notePlaceholder')}
          aria-label={t('items.notePlaceholder')}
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

function TextCard(props: BoardItemCardProps & { item: TextItem }) {
  const { item, selected, onSelect, onStartMove, onStartResize, onStartConnect, onBeginEdit, onPatch } = props;
  const t = useT();
  const session = useEditSession(onBeginEdit);
  const placeholders: Record<TextStyle, string> = {
    heading: t('items.textHeading'),
    subheading: t('items.textSubheading'),
    body: t('items.textBody'),
    quote: t('items.textQuote'),
  };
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
          placeholder={placeholders[item.style]}
          aria-label={t('items.text')}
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

function ChecklistCard(props: BoardItemCardProps & { item: ChecklistItem }) {
  const { item, selected, onSelect, onStartMove, onStartResize, onStartConnect, onBeginEdit, onPatch } = props;
  const t = useT();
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
          placeholder={t('items.checklist')}
          aria-label={t('items.checklistTitle')}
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
                aria-label={entry.done ? t('items.markOpen') : t('items.markDone')}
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
                placeholder={t('items.checkPlaceholder')}
                aria-label={t('items.checkAria')}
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
                title={t('items.removePoint')}
                aria-label={t('items.removePoint')}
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
            {t('items.addPoint')}
          </button>
        </div>
      </div>
    </Frame>
  );
}

function ImageCard(props: BoardItemCardProps & { item: ImageItem }) {
  const { item, selected, onSelect, onStartMove, onStartResize, onStartConnect, onBeginEdit, onPatch, onOpenImage } = props;
  const t = useT();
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
        title={t('items.viewFull')}
        aria-label={t('items.viewFullAria')}
      >
        <Maximize2 size={14} strokeWidth={2} aria-hidden="true" />
      </button>
      <div className="image-caption-bar">
        <input
          className="image-caption"
          value={item.caption}
          placeholder={t('items.caption')}
          aria-label={t('items.captionAria')}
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

function TagCard(props: BoardItemCardProps & { item: TagItem }) {
  const { item, selected, onSelect, onStartMove, onStartResize, onStartConnect, onBeginEdit, onPatch } = props;
  const t = useT();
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
      className="tag"
      style={{ '--note-bg': colors.bg, '--note-ink': colors.ink } as CSSProperties}
    >
      <div className="item-surface tag-surface">
        <input
          className="tag-input"
          value={item.text}
          placeholder={t('items.tagPlaceholder')}
          aria-label={t('items.tagAria')}
          maxLength={40}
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

function IdeaCard(props: BoardItemCardProps & { item: IdeaItem }) {
  const { item, selected, onSelect, onStartMove, onStartResize, onStartConnect, onBeginEdit, onPatch } = props;
  const t = useT();
  const colors = NOTE_COLORS[item.color] ?? NOTE_COLORS.paper;

  const reroll = (category?: SlotCategory) => {
    const base = slotsFromIdea(item as GeneratedIdea, rollSlots());
    const next = rollSlots(base, category ? maskOnly(category) : ALL_UNLOCKED);
    const built = buildIdea(next);
    onBeginEdit();
    onPatch({
      title: built.title,
      pitch: built.pitch,
      values: built.values,
      slotIds: built.slotIds,
      questions: built.questions,
    });
  };

  return (
    <Frame
      item={item}
      selected={selected}
      onSelect={onSelect}
      onStartMove={onStartMove}
      onStartResize={onStartResize}
      onStartConnect={onStartConnect}
      className="idea"
      style={{ '--note-bg': colors.bg, '--note-ink': colors.ink } as CSSProperties}
    >
      <div className="item-surface idea-surface">
        <div className="idea-card-head">
          <span className="idea-card-eyebrow">{t('items.ideaSketch')}</span>
          <button
            type="button"
            className="idea-card-reroll"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              reroll();
            }}
            title={t('items.ideaRerollAll')}
            aria-label={t('items.ideaRerollAll')}
          >
            <Dices size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="idea-card-scroll">
          <h3 className="idea-card-title">{item.title}</h3>
          <p className="idea-card-pitch">{item.pitch}</p>
          <div className="idea-card-slots">
            {SLOT_CATEGORIES.map((category) => (
              <div key={category} className="idea-card-row">
                <div className="idea-card-row-copy">
                  <span className="idea-card-row-label">{t(`ideaSlots.${category}`)}</span>
                  <span className="idea-card-row-value">{item.values[category]}</span>
                </div>
                <button
                  type="button"
                  className="idea-card-dice"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    reroll(category);
                  }}
                  title={t('items.ideaReroll', { slot: t(`ideaSlots.${category}`) })}
                  aria-label={t('items.ideaReroll', { slot: t(`ideaSlots.${category}`) })}
                >
                  <Dices size={13} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          {item.questions.length > 0 && (
            <div className="idea-card-questions">
              <span className="idea-card-row-label">{t('inspector.ideaQuestions')}</span>
              <ul>
                {item.questions.slice(0, 2).map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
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
    case 'tag':
      return <TagCard {...props} item={props.item} />;
    case 'idea':
      return <IdeaCard {...props} item={props.item} />;
    default:
      return null;
  }
}
