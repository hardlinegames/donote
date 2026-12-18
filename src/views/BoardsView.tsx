import { useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Copy, Plus, Search, Trash2, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { Board, BoardItem } from '../lib/types';
import { truncate } from '../lib/format';
import { BoardGlyph } from '../components/BoardGlyph';
import { AssetImage } from '../components/AssetImage';
import { ConfirmModal } from '../components/ConfirmModal';
import { NOTE_COLORS } from '../data/noteColors';

function itemText(item: BoardItem): string {
  if (item.type === 'note') return `${item.title} ${item.text}`;
  if (item.type === 'text') return item.text;
  if (item.type === 'checklist') return `${item.title} ${item.entries.map((entry) => entry.text).join(' ')}`;
  return `${item.name} ${item.caption}`;
}

function BoardPreview({ board }: { board: Board }) {
  const items = useMemo(() => [...board.items].sort((a, b) => a.z - b.z), [board.items]);

  if (items.length === 0) {
    return (
      <div className={`board-cover tint-${board.tint} is-empty`}>
        <div className="cover-orb" aria-hidden="true" />
        <div className="cover-empty">
          <span className="cover-empty-icon">
            <BoardGlyph icon={board.icon} size={28} strokeWidth={1.7} />
          </span>
          <span className="cover-empty-text">{truncate(board.description || 'Eine leere Fläche wartet auf dich.', 72)}</span>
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

export function BoardsView() {
  const boards = useAppStore((state) => state.workspace.boards);
  const openBoard = useAppStore((state) => state.openBoard);
  const setNewBoardOpen = useAppStore((state) => state.setNewBoardOpen);
  const duplicateBoard = useAppStore((state) => state.duplicateBoard);
  const deleteBoard = useAppStore((state) => state.deleteBoard);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent' | 'name'>('recent');
  const [deleteTarget, setDeleteTarget] = useState<Board | null>(null);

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
    return [...filtered].sort((a, b) => (sort === 'name' ? a.title.localeCompare(b.title, 'de') : b.updatedAt - a.updatedAt));
  }, [boards, query, sort]);

  const openWithKeyboard = (event: KeyboardEvent<HTMLElement>, boardId: string) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openBoard(boardId);
    }
  };

  return (
    <div className="page boards-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">Dein Denkraum</span>
          <h1 className="page-title">Deine Boards</h1>
          <p className="page-subtitle">
            {boards.length === 0
              ? 'Noch ist es hier still. Starte mit einem Board.'
              : `${boards.length} ${boards.length === 1 ? 'Board' : 'Boards'} · ${totalItems} ${totalItems === 1 ? 'Karte' : 'Karten'}${totalImages > 0 ? ` · ${totalImages} ${totalImages === 1 ? 'Bild' : 'Bilder'}` : ''} · Alles lokal auf deinem Mac`}
          </p>
        </div>
        <div className="page-head-actions">
          {boards.length > 0 && (
            <div className="search-box">
              <Search size={16} strokeWidth={1.9} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Boards durchsuchen …"
                aria-label="Boards durchsuchen"
              />
              {query && (
                <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Suche leeren">
                  <X size={14} />
                </button>
              )}
            </div>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setNewBoardOpen(true)}>
            <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
            Neues Board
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
          <h2>Gib deinen Ideen einen Ort.</h2>
          <p>Starte mit einem leeren Board oder einer Vorlage für Spielkonzept, Level oder Mechanik.</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => setNewBoardOpen(true)}>
            <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
            Erstes Board erstellen
          </button>
        </div>
      ) : (
        <>
          <div className="boards-toolbar">
            <span className="result-count">
              {query.trim()
                ? `${visibleBoards.length} von ${boards.length} ${boards.length === 1 ? 'Board' : 'Boards'}`
                : 'Zuletzt bearbeitet zuerst'}
            </span>
            <label className="sort-select">
              <span className="sr-only">Sortierung</span>
              <select value={sort} onChange={(event) => setSort(event.target.value as 'recent' | 'name')} aria-label="Boards sortieren">
                <option value="recent">Zuletzt bearbeitet</option>
                <option value="name">Alphabetisch</option>
              </select>
            </label>
          </div>

          {visibleBoards.length === 0 ? (
            <div className="empty-inline">
              <Search size={22} strokeWidth={1.6} aria-hidden="true" />
              <h3>Keine Boards gefunden</h3>
              <p>Für „{query.trim()}“ gibt es noch keinen Treffer.</p>
              <button type="button" className="btn btn-outline" onClick={() => setQuery('')}>
                Suche zurücksetzen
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
                  aria-label={`Board ${board.title} öffnen`}
                >
                  <BoardPreview board={board} />
                  <div className="board-card-body">
                    <div className="board-card-title-row">
                      <span className={`board-glyph board-glyph-lg tint-${board.tint}`}>
                        <BoardGlyph icon={board.icon} size={16} strokeWidth={2} />
                      </span>
                      <h2 className="board-card-title">{board.title}</h2>
                    </div>
                    <p className="board-card-desc">{board.description || 'Kein Beschreibungstext'}</p>
                    <div className="board-card-meta">
                      <span>
                        {board.items.length} {board.items.length === 1 ? 'Karte' : 'Karten'}
                      </span>
                      <span className="meta-dot" aria-hidden="true" />
                      <span>{board.items.some((item) => item.type === 'image') ? 'Mit Bildern' : 'Nur Text & Notizen'}</span>
                    </div>
                  </div>
                  <div className="board-card-actions">
                    <button
                      type="button"
                      className="card-action-btn"
                      onClick={(event) => {
                        event.stopPropagation();
                        duplicateBoard(board.id);
                      }}
                      title="Board duplizieren"
                      aria-label={`Board ${board.title} duplizieren`}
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
                      title="Board löschen"
                      aria-label={`Board ${board.title} löschen`}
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
                  <span className="new-board-card-title">Neues Board</span>
                  <span className="new-board-card-sub">Leer oder mit Vorlage starten</span>
                </button>
              )}
            </div>
          )}
        </>
      )}

      {deleteTarget && (
        <ConfirmModal
          title={`„${deleteTarget.title}“ löschen?`}
          body="Das Board und alle Karten darauf werden entfernt. Direkt danach kannst du die Aktion noch rückgängig machen."
          confirmLabel="Board löschen"
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => deleteBoard(deleteTarget.id)}
        />
      )}
    </div>
  );
}
