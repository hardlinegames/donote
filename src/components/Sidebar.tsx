import { LayoutGrid, Lightbulb, PanelLeftClose, PanelLeftOpen, Plus, SlidersHorizontal } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Brand } from './Logo';
import { BoardGlyph } from './BoardGlyph';

export function Sidebar() {
  const workspace = useAppStore((state) => state.workspace);
  const view = useAppStore((state) => state.view);
  const collapsed = useAppStore((state) => state.sidebarCollapsed);
  const openBoard = useAppStore((state) => state.openBoard);
  const setView = useAppStore((state) => state.setView);
  const setNewBoardOpen = useAppStore((state) => state.setNewBoardOpen);
  const setCollapsed = useAppStore((state) => state.setSidebarCollapsed);

  return (
    <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label="Navigation">
      <div className="sidebar-top">
        <Brand compact={collapsed} />
      </div>

      <button
        type="button"
        className={`new-board-btn ${collapsed ? 'is-icon' : ''}`}
        onClick={() => setNewBoardOpen(true)}
        title="Neues Board erstellen (⌘N)"
      >
        <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
        {!collapsed && (
          <>
            <span>Neues Board</span>
            <kbd>⌘N</kbd>
          </>
        )}
      </button>

      <nav className="sidebar-nav" aria-label="Hauptnavigation">
        {!collapsed && <div className="nav-label">Arbeitsfläche</div>}
        <button
          type="button"
          className={`nav-item ${view.name === 'boards' ? 'is-active' : ''}`}
          onClick={() => setView({ name: 'boards' })}
          title="Alle Boards"
          aria-current={view.name === 'boards' ? 'page' : undefined}
        >
          <LayoutGrid size={17} strokeWidth={1.9} aria-hidden="true" />
          {!collapsed && (
            <>
              <span className="nav-text">Boards</span>
              <span className="nav-count">{workspace.boards.length}</span>
            </>
          )}
        </button>
        <button
          type="button"
          className={`nav-item ${view.name === 'ideas' ? 'is-active' : ''}`}
          onClick={() => setView({ name: 'ideas' })}
          title="Ideenfinder"
          aria-current={view.name === 'ideas' ? 'page' : undefined}
        >
          <Lightbulb size={17} strokeWidth={1.9} aria-hidden="true" />
          {!collapsed && (
            <>
              <span className="nav-text">Ideenfinder</span>
              {workspace.ideas.length > 0 && <span className="nav-count">{workspace.ideas.length}</span>}
            </>
          )}
        </button>

        {!collapsed && <div className="nav-label nav-label-boards">Deine Boards</div>}
        <div className={`sidebar-boards ${collapsed ? 'is-collapsed' : ''}`}>
          {workspace.boards.map((board) => {
            const active = view.name === 'board' && view.boardId === board.id;
            return (
              <button
                key={board.id}
                type="button"
                className={`board-link ${active ? 'is-active' : ''}`}
                onClick={() => openBoard(board.id)}
                title={board.title}
                aria-current={active ? 'page' : undefined}
              >
                <span className={`board-glyph tint-${board.tint}`}>
                  <BoardGlyph icon={board.icon} size={13} strokeWidth={2} />
                </span>
                {!collapsed && <span className="board-link-title">{board.title}</span>}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className={`nav-item ${view.name === 'settings' ? 'is-active' : ''}`}
          onClick={() => setView({ name: 'settings' })}
          title="Anpassen"
          aria-current={view.name === 'settings' ? 'page' : undefined}
        >
          <SlidersHorizontal size={17} strokeWidth={1.9} aria-hidden="true" />
          {!collapsed && <span className="nav-text">Anpassen</span>}
        </button>
        {!collapsed && (
          <div className="offline-pill" title="Alle Daten bleiben auf diesem Mac.">
            <span className="offline-dot" aria-hidden="true" />
            <span>Offline · Lokal gespeichert</span>
          </div>
        )}
        <button
          type="button"
          className={`nav-item collapse-btn ${collapsed ? 'is-icon' : ''}`}
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'}
          aria-label={collapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'}
        >
          {collapsed ? <PanelLeftOpen size={17} strokeWidth={1.9} /> : <PanelLeftClose size={17} strokeWidth={1.9} />}
          {!collapsed && <span className="nav-text">Einklappen</span>}
        </button>
      </div>
    </aside>
  );
}
