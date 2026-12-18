import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Dices,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  ListChecks,
  Maximize2,
  Scaling,
  StickyNote,
  Tag,
  Trash2,
  Type,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { BoardItem, TextStyle } from '../lib/types';
import { NOTE_COLORS, NOTE_COLOR_KEYS } from '../data/noteColors';
import { clamp, formatBytes, formatDimensions, truncate } from '../lib/format';
import { useT } from '../i18n/useT';
import type { ItemPatch } from './BoardItemCard';

interface InspectorProps {
  item: BoardItem | null;
  selectedCount?: number;
  connectionTitle: { from: string; to: string } | null;
  onChange: (patch: ItemPatch, history?: boolean) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onBringFront: () => void;
  onSendBack: () => void;
  onOpenImage: () => void;
  onRerollIdea?: () => void;
  onClearSelection?: () => void;
  onClose: () => void;
}

const TYPE_ICONS: Record<BoardItem['type'], { key: string; Icon: LucideIcon }> = {
  note: { key: 'note', Icon: StickyNote },
  text: { key: 'text', Icon: Type },
  image: { key: 'image', Icon: ImageIcon },
  checklist: { key: 'checklist', Icon: ListChecks },
  idea: { key: 'idea', Icon: Lightbulb },
  tag: { key: 'tag', Icon: Tag },
};

const TEXT_STYLES: { key: TextStyle; labelKey: string }[] = [
  { key: 'heading', labelKey: 'inspector.heading' },
  { key: 'subheading', labelKey: 'inspector.subheading' },
  { key: 'body', labelKey: 'inspector.body' },
  { key: 'quote', labelKey: 'inspector.quote' },
];

export function Inspector({
  item,
  selectedCount = 0,
  connectionTitle,
  onChange,
  onDelete,
  onDuplicate,
  onBringFront,
  onSendBack,
  onOpenImage,
  onRerollIdea,
  onClearSelection,
  onClose,
}: InspectorProps) {
  const t = useT();

  if (connectionTitle) {
    return (
      <aside className="inspector" aria-label={t('inspector.connectionEdit')}>
        <div className="inspector-head">
          <span className="inspector-type">
            <Link2 size={15} strokeWidth={1.9} aria-hidden="true" />
            {t('inspector.connection')}
          </span>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label={t('inspector.deselect')} title={t('inspector.deselect')}>
            <X size={16} />
          </button>
        </div>
        <div className="inspector-section">
          <div className="connection-copy">
            <span>{truncate(connectionTitle.from, 42)}</span>
            <Link2 size={14} strokeWidth={2} aria-hidden="true" />
            <span>{truncate(connectionTitle.to, 42)}</span>
          </div>
          <p className="inspector-hint">{t('inspector.connectionHint')}</p>
        </div>
        <button type="button" className="btn btn-danger-ghost btn-block" onClick={onDelete}>
          <Trash2 size={15} strokeWidth={1.9} aria-hidden="true" />
          {t('inspector.deleteConnection')}
        </button>
      </aside>
    );
  }

  if (!item && selectedCount > 1) {
    return (
      <aside className="inspector" aria-label={t('inspector.multiTitle', { n: selectedCount })}>
        <div className="inspector-head">
          <span className="inspector-type">
            <Copy size={15} strokeWidth={1.9} aria-hidden="true" />
            {t('board.selectedCount', { n: selectedCount })}
          </span>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label={t('inspector.deselect')} title={t('inspector.deselect')}>
            <X size={16} />
          </button>
        </div>
        <div className="inspector-section">
          <div className="inspector-label">{t('inspector.arrange')}</div>
          <div className="inspector-actions inspector-actions-2">
            <button type="button" className="inspector-action" onClick={onBringFront} title={t('inspector.bringFrontTitle')}>
              <ArrowUp size={15} strokeWidth={1.9} aria-hidden="true" />
              {t('inspector.bringFront')}
            </button>
            <button type="button" className="inspector-action" onClick={onSendBack} title={t('inspector.sendBackTitle')}>
              <ArrowDown size={15} strokeWidth={1.9} aria-hidden="true" />
              {t('inspector.sendBack')}
            </button>
          </div>
          <p className="inspector-hint">{t('inspector.multiHint')}</p>
        </div>
        {onClearSelection && (
          <button type="button" className="btn btn-outline btn-block" onClick={onClearSelection}>
            {t('inspector.deselect')}
          </button>
        )}
        <button type="button" className="btn btn-danger-ghost btn-block" onClick={onDelete}>
          <Trash2 size={15} strokeWidth={1.9} aria-hidden="true" />
          {t('inspector.deleteCards', { n: selectedCount })}
        </button>
      </aside>
    );
  }

  if (!item) return null;
  const meta = TYPE_ICONS[item.type];
  const label = t(`items.${meta.key}`);
  const Icon = meta.Icon;
  const color = item.type === 'note' || item.type === 'checklist' || item.type === 'tag' || item.type === 'idea' ? item.color : null;
  const naturalWidth = item.type === 'image' ? item.naturalWidth : 0;
  const naturalHeight = item.type === 'image' ? item.naturalHeight : 0;

  const applyOriginalSize = () => {
    if (item.type !== 'image' || !naturalWidth || !naturalHeight) return;
    const width = clamp(naturalWidth, 220, 1600);
    const height = Math.max(140, Math.round((width * naturalHeight) / naturalWidth));
    onChange({ width, height }, true);
  };

  return (
    <aside className="inspector" aria-label={t('inspector.edit', { type: label })}>
      <div className="inspector-head">
        <span className="inspector-type">
          <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
          {label}
        </span>
        <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label={t('inspector.deselect')} title={t('inspector.deselect')}>
          <X size={16} />
        </button>
      </div>

      {color && (
        <div className="inspector-section">
          <div className="inspector-label">{t('inspector.color')}</div>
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
                  title={t(`noteColors.${key}`)}
                  aria-label={t('inspector.colorAria', { name: t(`noteColors.${key}`) })}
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
          <div className="inspector-label">{t('inspector.textStyle')}</div>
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
                  {t(style.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {item.type === 'tag' && (
        <div className="inspector-section">
          <div className="inspector-label">{t('inspector.tagText')}</div>
          <input
            className="text-input"
            value={item.text}
            onChange={(event) => onChange({ text: event.target.value })}
            maxLength={40}
          />
        </div>
      )}

      {item.type === 'idea' && (
        <div className="inspector-section">
          <p className="inspector-hint">{t('inspector.ideaHint')}</p>
          {onRerollIdea && (
            <button type="button" className="btn btn-outline btn-block" onClick={onRerollIdea}>
              <Dices size={15} strokeWidth={1.9} aria-hidden="true" />
              {t('inspector.ideaRerollAll')}
            </button>
          )}
          {item.questions.length > 0 && (
            <>
              <div className="inspector-label">{t('inspector.ideaQuestions')}</div>
              <ul className="inspector-questions">
                {item.questions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {item.type === 'image' && (
        <>
          <div className="inspector-section">
            <div className="inspector-label">{t('inspector.fit')}</div>
            <div className="segmented" role="group" aria-label={t('inspector.fit')}>
              <button
                type="button"
                className={item.fit === 'cover' ? 'is-active' : ''}
                onClick={() => onChange({ fit: 'cover' }, true)}
                aria-pressed={item.fit === 'cover'}
              >
                {t('inspector.cover')}
              </button>
              <button
                type="button"
                className={item.fit === 'contain' ? 'is-active' : ''}
                onClick={() => onChange({ fit: 'contain' }, true)}
                aria-pressed={item.fit === 'contain'}
              >
                {t('inspector.contain')}
              </button>
            </div>
          </div>
          <div className="inspector-section">
            <div className="inspector-label">{t('inspector.original')}</div>
            <dl className="meta-list">
              <div>
                <dt>{t('inspector.resolution')}</dt>
                <dd>{formatDimensions(naturalWidth, naturalHeight)}</dd>
              </div>
              <div>
                <dt>{t('inspector.file')}</dt>
                <dd title={item.name}>{truncate(item.name, 26)}</dd>
              </div>
              <div>
                <dt>{t('inspector.size')}</dt>
                <dd>{formatBytes(item.bytes)}</dd>
              </div>
            </dl>
            <button type="button" className="btn btn-outline btn-block" onClick={onOpenImage}>
              <Maximize2 size={15} strokeWidth={1.9} aria-hidden="true" />
              {t('inspector.viewFull')}
            </button>
            {naturalWidth > 0 && naturalHeight > 0 && (
              <button type="button" className="btn btn-ghost btn-block" onClick={applyOriginalSize} title={t('inspector.originalSizeTitle')}>
                <Scaling size={15} strokeWidth={1.9} aria-hidden="true" />
                {t('inspector.originalSize')}
              </button>
            )}
          </div>
        </>
      )}

      {item.type === 'checklist' && (
        <div className="inspector-section">
          <div className="inspector-label">{t('inspector.progress')}</div>
          <p className="inspector-hint">
            {t('inspector.progressText', {
              done: item.entries.filter((entry) => entry.done).length,
              total: item.entries.length,
            })}
          </p>
        </div>
      )}

      <div className="inspector-section">
        <div className="inspector-label">{t('inspector.arrange')}</div>
        <div className="inspector-actions">
          <button type="button" className="inspector-action" onClick={onDuplicate} title={t('inspector.duplicateTitle')}>
            <Copy size={15} strokeWidth={1.9} aria-hidden="true" />
            {t('common.duplicate')}
          </button>
          <button type="button" className="inspector-action" onClick={onBringFront} title={t('inspector.bringFrontTitle')}>
            <ArrowUp size={15} strokeWidth={1.9} aria-hidden="true" />
            {t('inspector.bringFront')}
          </button>
          <button type="button" className="inspector-action" onClick={onSendBack} title={t('inspector.sendBackTitle')}>
            <ArrowDown size={15} strokeWidth={1.9} aria-hidden="true" />
            {t('inspector.sendBack')}
          </button>
        </div>
      </div>

      <button type="button" className="btn btn-danger-ghost btn-block" onClick={onDelete}>
        <Trash2 size={15} strokeWidth={1.9} aria-hidden="true" />
        {t('inspector.deleteCard')}
      </button>
    </aside>
  );
}
