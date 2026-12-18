import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Copy, Download, Import, Palette, Plus, Search, Trash2, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { Board, BoardItem } from '../lib/types';
import { truncate } from '../lib/format';
import { useT } from '../i18n/useT';
import { BoardGlyph } from '../components/BoardGlyph';
import { AssetImage } from '../components/AssetImage';
import { ConfirmModal } from '../components/ConfirmModal';
import { IconEditorModal } from '../components/IconEditorModal';
import { NOTE_COLORS } from '../data/noteColors';
import { exportBoard, importBoardFile } from '../lib/boards';

function itemText(item: BoardItem): string {
  if (item.type === 'note') return `${item.title} ${item.text}`;
  if (item.type === 'text') return item.text;
  if (item.type === 'checklist') return `${item.title} ${item.entries.map((entry) => entry.text).join(' ')}`;
  if (item.type === 'idea') return `${item.title} ${item.pitch}`;
  if (item.type === 'tag') return item.text;
  return `${item.name} ${item.caption}`;
}

function BoardPreview({ board, emptyText }: { board: Board; emptyText: string }) {
  const items = useMemo(() => [...board.items].sort((a, b) => a.z - b.z), [board.items]);

  if (items.length === 0) {
    return (
      <div className={`board-cover tint-${board.tint} is-empty`}>
        <div className="cover-orb" aria-hidden="true" />
        <div className="cover-empty">
          <span className="cover-empty-icon">
            <BoardGlyph icon={board.icon} customIcon={board.customIcon} size={28} strokeWidth={1.7} />
          </span>
          <span className="cover-empty-text">{truncate(board.description || emptyText, 72)}</span>
        </div>
      </div>
    );
  }

  const minX = Math.min(...items.map((item) => item.x));
  const minY = Math.min(...items.map((item) => item.y));
  const maxX = Math.max(...items.map((item) => item.x + item.width));
  const maxY = Math.max(...items.map((item) => item.y + item.height));
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const viewW = 320;
  const viewH = 180;
  const pad = 14;
  const scale = Math.min((viewW - pad * 2) / bw, (viewH - pad * 2) / bh);
  const offsetX = (viewW - bw * scale) / 2 - minX * scale;
  const offsetY = (viewH - bh * scale) / 2 - minY * scale;

  const rectStyle = (item: BoardItem): CSSProperties => ({
    left: `${((item.x * scale + offsetX) / viewW) * 100}%`,
    top: `${((item.y * scale + offsetY) / viewH) * 100}%`,
    width: `${((item.width * scale) / viewW) * 100}%`,
    height: `${((item.height * scale) / viewH) * 100}%`,
  });

  return (
    <div className={`board-cover tint-${board.tint}`}>
      <div className="cover-orb" aria-hidden="true" />
      <div className="preview-canvas" aria-hidden="true">
        {items.map((item) => {
          if (item.type === 'image') {
            return (
              <div key={item.id} className="pv pv-image" style={rectStyle(item)}>
                <AssetImage assetKey={item.assetKey} alt="" className="pv-image-el" />
              </div>
            );
          }
          if (item.type === 'text') {
            return (
              <div key={item.id} className={`pv pv-text pv-text-${item.style}`} style={rectStyle(item)}>
                <span />
                <span />
              </div>
            );
          }
          const colors = NOTE_COLORS[item.color] ?? NOTE_COLORS.paper;
          if (item.type === 'tag') {
            return <div key={item.id} className="pv pv-tag" style={{ ...rectStyle(item), background: colors.bg }} />;
          }
          if (item.type === 'idea') {
            return (
              <div key={item.id} className="pv pv-note pv-idea" style={{ ...rectStyle(item), background: colors.bg }}>
                <i style={{ background: colors.ink, opacity: 0.85 }} />
                <i style={{ background: colors.ink, opacity: 0.36 }} />
                <i style={{ background: colors.ink, opacity: 0.36 }} />
                <i style={{ background: colors.ink, opacity: 0.36 }} />
                <i style={{ background: colors.ink, opacity: 0.36 }} />
              </div>
            );
          }
          if (item.type === 'checklist') {
            return (
              <div key={item.id} className="pv pv-note pv-checklist" style={{ ...rectStyle(item), background: colors.bg }}>
                <i style={{ background: colors.ink }} />
                <i style={{ background: colors.ink, opacity: 0.38 }} />
                <i style={{ background: colors.ink, opacity: 0.38 }} />
                <i style={{ background: colors.ink, opacity: 0.38 }} />
              </div>
            );
          }
          return (
            <div key={item.id} className="pv pv-note" style={{ ...rectStyle(item), background: colors.bg }}>
              <i style={{ background: colors.ink, opacity: 0.8 }} />
              <i style={{ background: colors.ink, opacity: 0.32 }} />
              <i style={{ background: colors.ink, opacity: 0.32 }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function greetingKey(hour: number): string {
  if (hour >= 5 && hour < 12) return 'boards.greetMorning';
  if (hour >= 12 && hour < 18) return 'boards.greetDay';
  if (hour >= 18 && hour < 23) return 'boards.greetEvening';
  return 'boards.greetNight';
}

export function BoardsView() {
  const t = useT();
  const boards = useAppStore((state) => state.workspace.boards);
  const username = useAppStore((state) => state.settings.username);
  const language = useAppStore((state) => state.settings.language);
  const openBoard = useAppStore((state) => state.openBoard);
  const setNewBoardOpen = useAppStore((state) => state.setNewBoardOpen);
  const duplicateBoard = useAppStore((state) => state.duplicateBoard);
  const deleteBoard = useAppStore((state) => state.deleteBoard);
  const importBoard = useAppStore((state) => state.importBoard);
  const notify = useAppStore((state) => state.notify);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent' | 'name'>('recent');
  const [deleteTarget, setDeleteTarget] = useState<Board | null>(null);
  const [iconTarget, setIconTarget] = useState<Board | null>(null);
  const [importing, setImporting] = useState(false);

  const totalItems = useMemo(() => boards.reduce((sum, board) => sum + board.items.length, 0), [boards]);
  const totalImages = useMemo(
    () => boards.reduce((sum, board) => sum + board.items.filter((item) => item.type === 'image').length, 0),
    [boards],
  );

  const visibleBoards = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? boards.filter((board) => {
          const haystack = `${board.title} ${board.description} ${board.items.map(itemText).join(' ')}`.toLowerCase();
          return haystack.includes(needle);
        })
      : boards;
    return [...filtered].sort((a, b) => (sort === 'name' ? a.title.localeCompare(b.title, language) : b.updatedAt - a.updatedAt));
  }, [boards, query, sort, language]);

  const openWithKeyboard = (event: KeyboardEvent<HTMLElement>, boardId: string) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openBoard(boardId);
    }
  };

  const handleImport = async () => {
    if (importing) return;
    setImporting(true);
    try {
      const result = await importBoardFile();
      if (!result.ok) {
        if (result.error === 'invalid') notify(t('boards.importInvalid'));
        return;
      }
      importBoard(result.board);
      notify(t('boards.importDone', { title: result.board.title }));
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async (board: Board) => {
    const ok = await exportBoard(board);
    if (ok) notify(t('boards.exportDone', { title: board.title }));
    else notify(t('boards.exportError'));
  };

  const cleanName = username.trim();
  const title = cleanName ? `${t(greetingKey(new Date().getHours()))}, ${cleanName}` : t('boards.title');
  const subtitle =
    boards.length === 0
      ? t('boards.subtitleEmpty')
      : t('boards.subtitleCount', {
          boards: `${boards.length} ${boards.length === 1 ? t('nav.boards') : t('nav.boards')}`,
          cards: totalItems === 1 ? t('boards.cardsOne', { n: totalItems }) : t('boards.cardsMany', { n: totalItems }),
          images:
            totalImages > 0
              ? ` · ${totalImages === 1 ? t('boards.imagesOne', { n: totalImages }) : t('boards.imagesMany', { n: totalImages })}`
              : '',
        });

  return (
    <div className="page boards-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">{t('boards.eyebrow')}</span>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <div className="page-head-actions">
          {boards.length > 0 && (
            <div className="search-box">
              <Search size={16} strokeWidth={1.9} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('boards.searchPlaceholder')}
                aria-label={t('boards.searchAria')}
              />
              {query && (
                <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label={t('boards.searchClear')}>
                  <X size={14} />
                </button>
              )}
            </div>
          )}
          <button type="button" className="btn btn-outline" onClick={() => void handleImport()} disabled={importing} title={t('boards.importHint')}>
            <Import size={16} strokeWidth={1.9} aria-hidden="true" />
            {t('boards.importBoard')}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setNewBoardOpen(true)}>
            <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
            {t('nav.newBoard')}
          </button>
        </div>
      </header>

      {boards.length === 0 ? (
        <div className="empty-hero">
          <div className="empty-hero-art" aria-hidden="true">
            <span className="empty-note note-a" />
            <span className="empty-note note-b" />
            <span className="empty-note note-c" />
            <span className="empty-line" />
          </div>
          <h2>{t('boards.emptyTitle')}</h2>
          <p>{t('boards.emptyBody')}</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => setNewBoardOpen(true)}>
            <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
            {t('boards.firstBoard')}
          </button>
        </div>
      ) : (
        <>
          <div className="boards-toolbar">
            <span className="result-count">
              {query.trim()
                ? t('boards.resultOf', { shown: visibleBoards.length, total: boards.length })
                : t('boards.resultRecent')}
            </span>
            <label className="sort-select">
              <span className="sr-only">{t('boards.sortLabel')}</span>
              <select value={sort} onChange={(event) => setSort(event.target.value as 'recent' | 'name')} aria-label={t('boards.sortAria')}>
                <option value="recent">{t('boards.sortRecent')}</option>
                <option value="name">{t('boards.sortName')}</option>
              </select>
            </label>
          </div>

          {visibleBoards.length === 0 ? (
            <div className="empty-inline">
              <Search size={22} strokeWidth={1.6} aria-hidden="true" />
              <h3>{t('boards.noResultTitle')}</h3>
              <p>{t('boards.noResultBody', { query: query.trim() })}</p>
              <button type="button" className="btn btn-outline" onClick={() => setQuery('')}>
                {t('boards.resetSearch')}
              </button>
            </div>
          ) : (
            <div className="boards-grid">
              {visibleBoards.map((board) => (
                <article
                  key={board.id}
                  className="board-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => openBoard(board.id)}
                  onKeyDown={(event) => openWithKeyboard(event, board.id)}
                  aria-label={t('boards.openAria', { title: board.title })}
                >
                  <BoardPreview board={board} emptyText={t('boards.descEmpty')} />
                  <div className="board-card-body">
                    <div className="board-card-title-row">
                      <span className={`board-glyph board-glyph-lg tint-${board.tint}`}>
                        <BoardGlyph icon={board.icon} customIcon={board.customIcon} size={16} strokeWidth={2} />
                      </span>
                      <h2 className="board-card-title">{board.title}</h2>
                    </div>
                    <p className="board-card-desc">{board.description || t('boards.descEmpty')}</p>
                    <div className="board-card-meta">
                      <span>
                        {board.items.length === 1
                          ? t('board.countOne', { n: board.items.length })
                          : t('board.countMany', { n: board.items.length })}
                      </span>
                      <span className="meta-dot" aria-hidden="true" />
                      <span>{board.items.some((item) => item.type === 'image') ? t('boards.metaImages') : t('boards.metaText')}</span>
                    </div>
                  </div>
                  <div className="board-card-actions">
                    <button
                      type="button"
                      className="card-action-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        setIconTarget(board);
                      }}
                      title={t('boards.iconTitle')}
                      aria-label={t('boards.iconAria', { title: board.title })}
                    >
                      <Palette size={15} strokeWidth={1.9} />
                    </button>
                    <button
                      type="button"
                      className="card-action-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        void handleExport(board);
                      }}
                      title={t('boards.exportBoard')}
                      aria-label={t('boards.exportAria', { title: board.title })}
                    >
                      <Download size={15} strokeWidth={1.9} />
                    </button>
                    <button
                      type="button"
                      className="card-action-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        duplicateBoard(board.id);
                      }}
                      title={t('boards.duplicateTitle')}
                      aria-label={t('boards.duplicateAria', { title: board.title })}
                    >
                      <Copy size={15} strokeWidth={1.9} />
                    </button>
                    <button
                      type="button"
                      className="card-action-btn is-danger"
                      onClick={(event) => {
                        event.stopPropagation();
                        setDeleteTarget(board);
                      }}
                      title={t('boards.deleteTitle')}
                      aria-label={t('boards.deleteAria', { title: board.title })}
                    >
                      <Trash2 size={15} strokeWidth={1.9} />
                    </button>
                  </div>
                </article>
              ))}

              {!query.trim() && (
                <button type="button" className="new-board-card" onClick={() => setNewBoardOpen(true)}>
                  <span className="new-board-card-icon">
                    <Plus size={24} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className="new-board-card-title">{t('boards.newCardTitle')}</span>
                  <span className="new-board-card-sub">{t('boards.newCardSub')}</span>
                </button>
              )}
            </div>
          )}
        </>
      )}

      {deleteTarget && (
        <ConfirmModal
          title={t('boards.confirmTitle', { title: deleteTarget.title })}
          body={t('boards.confirmBody')}
          confirmLabel={t('boards.confirmDelete')}
          cancelLabel={t('common.cancel')}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => deleteBoard(deleteTarget.id)}
        />
      )}

      {iconTarget && <IconEditorModal board={iconTarget} onClose={() => setIconTarget(null)} />}
    </div>
  );
}
