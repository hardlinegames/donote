import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Image as ImageIcon,
  Link2,
  ListChecks,
  Maximize2,
  Scaling,
  StickyNote,
  Trash2,
  Type,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { BoardItem, TextStyle } from '../lib/types';
import { NOTE_COLORS, NOTE_COLOR_KEYS } from '../data/noteColors';
import { clamp, formatBytes, formatDimensions, truncate } from '../lib/format';
import type { ItemPatch } from './BoardItemCard';

interface InspectorProps {
  item: BoardItem | null;
  connectionTitle: { from: string; to: string } | null;
  onChange: (patch: ItemPatch, history?: boolean) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onBringFront: () => void;
  onSendBack: () => void;
  onOpenImage: () => void;
  onClose: () => void;
}

const TYPE_META: Record<BoardItem['type'], { label: string; Icon: LucideIcon }> = {
  note: { label: 'Notiz', Icon: StickyNote },
  text: { label: 'Text', Icon: Type },
  image: { label: 'Bild', Icon: ImageIcon },
  checklist: { label: 'Checkliste', Icon: ListChecks },
};

const TEXT_STYLES: { key: TextStyle; label: string }[] = [
  { key: 'heading', label: 'Überschrift' },
  { key: 'subheading', label: 'Untertitel' },
  { key: 'body', label: 'Fließtext' },
  { key: 'quote', label: 'Zitat' },
];

export function Inspector({
  item,
  connectionTitle,
  onChange,
  onDelete,
  onDuplicate,
  onBringFront,
  onSendBack,
  onOpenImage,
  onClose,
}: InspectorProps) {
  if (connectionTitle) {
    return (
      <aside className="inspector" aria-label="Verbindung bearbeiten">
        <div className="inspector-head">
          <span className="inspector-type">
            <Link2 size={15} strokeWidth={1.9} aria-hidden="true" />
            Verbindung
          </span>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Auswahl aufheben" title="Auswahl aufheben">
            <X size={16} />
          </button>
        </div>
        <div className="inspector-section">
          <div className="connection-copy">
            <span>{truncate(connectionTitle.from, 42)}</span>
            <Link2 size={14} strokeWidth={2} aria-hidden="true" />
            <span>{truncate(connectionTitle.to, 42)}</span>
          </div>
          <p className="inspector-hint">Verbindungen zeigen, wie deine Gedanken zusammenhängen. Ziehe an den Punkten einer Karte, um neue zu ziehen.</p>
        </div>
        <button type="button" className="btn btn-danger-ghost btn-block" onClick={onDelete}>
          <Trash2 size={15} strokeWidth={1.9} aria-hidden="true" />
          Verbindung löschen
        </button>
      </aside>
    );
  }

  if (!item) return null;
  const { label, Icon } = TYPE_META[item.type];
  const color = item.type === 'note' || item.type === 'checklist' ? item.color : null;
  const naturalWidth = item.type === 'image' ? item.naturalWidth : 0;
  const naturalHeight = item.type === 'image' ? item.naturalHeight : 0;

  const applyOriginalSize = () => {
    if (item.type !== 'image' || !naturalWidth || !naturalHeight) return;
    const width = clamp(naturalWidth, 220, 1600);
    const height = Math.max(140, Math.round((width * naturalHeight) / naturalWidth));
    onChange({ width, height }, true);
  };

  return (
    <aside className="inspector" aria-label={`${label} bearbeiten`}>
      <div className="inspector-head">
        <span className="inspector-type">
          <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
          {label}
        </span>
        <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Auswahl aufheben" title="Auswahl aufheben">
          <X size={16} />
        </button>
      </div>

      {color && (
        <div className="inspector-section">
          <div className="inspector-label">Farbe</div>
          <div className="color-row">
            {NOTE_COLOR_KEYS.map((key) => {
              const palette = NOTE_COLORS[key];
              const active = color === key;
              return (
                <button
                  key={key}
                  type="button"
                  className={`color-swatch ${active ? 'is-selected' : ''}`}
                  style={{ background: palette.bg }}
                  onClick={() => onChange({ color: key }, true)}
                  title={palette.label}
                  aria-label={`Farbe ${palette.label}`}
                  aria-pressed={active}
                >
                  {active && <Check size={13} strokeWidth={3} style={{ color: palette.ink }} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {item.type === 'text' && (
        <div className="inspector-section">
          <div className="inspector-label">Textstil</div>
          <div className="style-grid">
            {TEXT_STYLES.map((style) => {
              const active = item.style === style.key;
              return (
                <button
                  key={style.key}
                  type="button"
                  className={`style-option style-option-${style.key} ${active ? 'is-selected' : ''}`}
                  onClick={() => onChange({ style: style.key }, true)}
                  aria-pressed={active}
                >
                  {style.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {item.type === 'image' && (
        <>
          <div className="inspector-section">
            <div className="inspector-label">Bildausschnitt</div>
            <div className="segmented" role="group" aria-label="Bildausschnitt">
              <button
                type="button"
                className={item.fit === 'cover' ? 'is-active' : ''}
                onClick={() => onChange({ fit: 'cover' }, true)}
                aria-pressed={item.fit === 'cover'}
              >
                Füllen
              </button>
              <button
                type="button"
                className={item.fit === 'contain' ? 'is-active' : ''}
                onClick={() => onChange({ fit: 'contain' }, true)}
                aria-pressed={item.fit === 'contain'}
              >
                Ganz zeigen
              </button>
            </div>
          </div>
          <div className="inspector-section">
            <div className="inspector-label">Original</div>
            <dl className="meta-list">
              <div>
                <dt>Auflösung</dt>
                <dd>{formatDimensions(naturalWidth, naturalHeight)}</dd>
              </div>
              <div>
                <dt>Datei</dt>
                <dd title={item.name}>{truncate(item.name, 26)}</dd>
              </div>
              <div>
                <dt>Größe</dt>
                <dd>{formatBytes(item.bytes)}</dd>
              </div>
            </dl>
            <button type="button" className="btn btn-outline btn-block" onClick={onOpenImage}>
              <Maximize2 size={15} strokeWidth={1.9} aria-hidden="true" />
              Volle Auflösung ansehen
            </button>
            {naturalWidth > 0 && naturalHeight > 0 && (
              <button type="button" className="btn btn-ghost btn-block" onClick={applyOriginalSize} title="Setzt die Karte auf die Originalgröße (maximal 1600 px breit)">
                <Scaling size={15} strokeWidth={1.9} aria-hidden="true" />
                Originalgröße einsetzen
              </button>
            )}
          </div>
        </>
      )}

      {item.type === 'checklist' && (
        <div className="inspector-section">
          <div className="inspector-label">Fortschritt</div>
          <p className="inspector-hint">
            {item.entries.filter((entry) => entry.done).length} von {item.entries.length} Punkten erledigt.
          </p>
        </div>
      )}

      <div className="inspector-section">
        <div className="inspector-label">Anordnen</div>
        <div className="inspector-actions">
          <button type="button" className="inspector-action" onClick={onDuplicate} title="Karte duplizieren (⌘D)">
            <Copy size={15} strokeWidth={1.9} aria-hidden="true" />
            Duplikat
          </button>
          <button type="button" className="inspector-action" onClick={onBringFront} title="Nach vorne holen">
            <ArrowUp size={15} strokeWidth={1.9} aria-hidden="true" />
            Nach vorn
          </button>
          <button type="button" className="inspector-action" onClick={onSendBack} title="Nach hinten legen">
            <ArrowDown size={15} strokeWidth={1.9} aria-hidden="true" />
            Nach hinten
          </button>
        </div>
      </div>

      <button type="button" className="btn btn-danger-ghost btn-block" onClick={onDelete}>
        <Trash2 size={15} strokeWidth={1.9} aria-hidden="true" />
        Karte löschen
      </button>
    </aside>
  );
}
