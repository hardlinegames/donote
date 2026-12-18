import { useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Check, Eraser, Grid2x2, Shapes } from 'lucide-react';
import type { Board, BoardIcon, BoardTint } from '../lib/types';
import { BOARD_ICON_KEYS, BOARD_TINTS } from '../lib/types';
import { useAppStore } from '../store/useAppStore';
import { useT } from '../i18n/useT';
import { Modal } from './Modal';
import { BoardGlyph, BOARD_ICON_COMPONENTS, CUSTOM_ICON_SIZE, emptyCustomIcon, isValidCustomIcon } from './BoardGlyph';

export function IconEditorModal({ board, onClose }: { board: Board; onClose: () => void }) {
  const t = useT();
  const mutateBoard = useAppStore((state) => state.mutateBoard);
  const snapshot = useAppStore((state) => state.snapshot);
  const notify = useAppStore((state) => state.notify);

  const [title, setTitle] = useState(board.title);
  const [icon, setIcon] = useState<BoardIcon>(board.icon);
  const [tint, setTint] = useState<BoardTint>(board.tint);
  const [mode, setMode] = useState<'library' | 'draw'>(isValidCustomIcon(board.customIcon) ? 'draw' : 'library');
  const [grid, setGrid] = useState<string[]>(() =>
    isValidCustomIcon(board.customIcon) ? [...board.customIcon] : emptyCustomIcon(),
  );
  const [paintValue, setPaintValue] = useState<'1' | '0'>('1');

  const drawing = useMemo(() => grid.map((row) => row.split('')), [grid]);

  const setPixel = (x: number, y: number, value: '1' | '0') => {
    setGrid((previous) => {
      const rows = previous.map((row) => row.split(''));
      if (rows[y]?.[x] === undefined || rows[y][x] === value) return previous;
      rows[y][x] = value;
      return rows.map((row) => row.join(''));
    });
  };

  const cellFromEvent = (event: ReactPointerEvent<HTMLDivElement>): { x: number; y: number } | null => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * CUSTOM_ICON_SIZE);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * CUSTOM_ICON_SIZE);
    if (x < 0 || y < 0 || x >= CUSTOM_ICON_SIZE || y >= CUSTOM_ICON_SIZE) return null;
    return { x, y };
  };

  const onGridPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const cell = cellFromEvent(event);
    if (!cell) return;
    const current = grid[cell.y]?.[cell.x] === '1' ? '1' : '0';
    const next = event.button === 2 || event.altKey || current === '1' ? '0' : '1';
    setPaintValue(next);
    setPixel(cell.x, cell.y, next);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onGridPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.buttons !== 1 && event.buttons !== 2) return;
    const cell = cellFromEvent(event);
    if (!cell) return;
    setPixel(cell.x, cell.y, event.buttons === 2 || event.altKey ? '0' : paintValue);
  };

  const save = () => {
    snapshot();
    const cleanTitle = title.trim() || board.title;
    mutateBoard(board.id, (current) => ({
      ...current,
      title: cleanTitle,
      icon,
      tint,
      customIcon: mode === 'draw' && grid.some((row) => row.includes('1')) ? grid : null,
    }));
    notify(t('board.settingsSaved'));
    onClose();
  };

  const previewIcon = mode === 'draw' ? <BoardGlyph icon={icon} customIcon={grid} size={22} strokeWidth={2} /> : <BoardGlyph icon={icon} size={22} strokeWidth={2} />;

  return (
    <Modal onClose={onClose} label={t('iconEditor.title')} width={620} className="icon-editor-modal">
      <div className="modal-head">
        <span className="eyebrow">{t('boards.iconTitle')}</span>
        <h2 className="modal-title">{t('iconEditor.title')}</h2>
        <p className="modal-subtitle">{t('iconEditor.subtitle')}</p>
      </div>

      <div className="icon-editor-preview-row">
        <span className={`board-glyph board-glyph-xl tint-${tint}`}>{previewIcon}</span>
        <div className="icon-editor-preview-copy">
          <label className="field-label" htmlFor="icon-editor-title" style={{ marginTop: 0 }}>
            {t('iconEditor.name')}
          </label>
          <input
            id="icon-editor-title"
            className="text-input"
            value={title}
            maxLength={70}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.target instanceof HTMLInputElement && event.target.blur();
            }}
          />
        </div>
      </div>

      <div className="icon-editor-tint">
        <span className="inspector-label">{t('iconEditor.tint')}</span>
        <div className="tint-row" role="radiogroup" aria-label={t('iconEditor.tint')}>
          {BOARD_TINTS.map((id) => {
            const active = tint === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={t('iconEditor.tintAria', { name: id })}
                title={id}
                className={`tint-swatch tint-${id} ${active ? 'is-selected' : ''}`}
                onClick={() => setTint(id)}
              >
                {active && <Check size={13} strokeWidth={3} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="icon-editor-tabs" role="tablist" aria-label={t('iconEditor.title')}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'library'}
          className={`icon-editor-tab ${mode === 'library' ? 'is-active' : ''}`}
          onClick={() => setMode('library')}
        >
          <Shapes size={15} strokeWidth={1.9} aria-hidden="true" />
          {t('iconEditor.library')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'draw'}
          className={`icon-editor-tab ${mode === 'draw' ? 'is-active' : ''}`}
          onClick={() => {
            setMode('draw');
            if (!grid.some((row) => row.includes('1'))) setGrid(emptyCustomIcon());
          }}
        >
          <Grid2x2 size={15} strokeWidth={1.9} aria-hidden="true" />
          {t('iconEditor.custom')}
        </button>
      </div>

      {mode === 'library' ? (
        <div className="icon-library" role="radiogroup" aria-label={t('iconEditor.library')}>
          {BOARD_ICON_KEYS.map((key) => {
            const Icon = BOARD_ICON_COMPONENTS[key];
            const active = icon === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={t('iconEditor.iconAria', { name: key })}
                title={key}
                className={`icon-library-item ${active ? 'is-selected' : ''}`}
                onClick={() => setIcon(key)}
              >
                <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="icon-draw">
          <div
            className="icon-draw-grid"
            onPointerDown={onGridPointerDown}
            onPointerMove={onGridPointerMove}
            onContextMenu={(event) => event.preventDefault()}
            role="grid"
            aria-label={t('iconEditor.custom')}
          >
            {drawing.map((row, y) =>
              row.map((cell, x) => (
                <span
                  key={`${x}-${y}`}
                  className={`icon-draw-cell ${cell === '1' ? 'is-on' : ''}`}
                  style={{ gridColumn: x + 1, gridRow: y + 1 }}
                />
              )),
            )}
          </div>
          <div className="icon-draw-side">
            <p className="inspector-hint">{t('iconEditor.customHint')}</p>
            <p className="inspector-hint">{t('iconEditor.eraseHint')}</p>
            <span className="icon-draw-preview">
              <span className={`board-glyph board-glyph-xl tint-${tint}`}>
                <BoardGlyph icon={icon} customIcon={grid} size={30} strokeWidth={2} />
              </span>
            </span>
            <button type="button" className="btn btn-outline btn-block" onClick={() => setGrid(emptyCustomIcon())}>
              <Eraser size={15} strokeWidth={1.9} aria-hidden="true" />
              {t('iconEditor.clear')}
            </button>
          </div>
        </div>
      )}

      <div className="modal-actions icon-editor-actions">
        <button type="button" className="btn btn-outline" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="button" className="btn btn-primary" onClick={save}>
          {t('iconEditor.save')}
        </button>
      </div>
    </Modal>
  );
}
