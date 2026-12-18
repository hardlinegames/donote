import { LayoutGrid, Lightbulb, PanelLeftClose, PanelLeftOpen, Plus, Settings, ArrowUpCircle } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useT } from '../i18n/useT';
import { Brand } from './Logo';
import { BoardGlyph } from './BoardGlyph';

export function Sidebar() {
  const t = useT();
  const workspace = useAppStore((state) => state.workspace);
  const view = useAppStore((state) => state.view);
  const collapsed = useAppStore((state) => state.sidebarCollapsed);
  const openBoard = useAppStore((state) => state.openBoard);
  const setView = useAppStore((state) => state.setView);
  const setNewBoardOpen = useAppStore((state) => state.setNewBoardOpen);
  const setCollapsed = useAppStore((state) => state.setSidebarCollapsed);
  const updateAvailable = useAppStore((state) => state.updateStatus === 'available' || state.updateStatus === 'downloading' || state.updateStatus === 'installing');

  return (
    <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label={t('nav.label')}>
      <div className="sidebar-top">
        <Brand compact={collapsed} />
      </div>

      <button
        type="button"
        className={`new-board-btn ${collapsed ? 'is-icon' : ''}`}
        onClick={() => setNewBoardOpen(true)}
        title={t('nav.newBoardTitle')}
        data-tour="new-board"
      >
        <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
        {!collapsed && (
          <>
            <span>{t('nav.newBoard')}</span>
            <kbd>⌘N</kbd>
          </>
        )}
      </button>

      <nav className="sidebar-nav" aria-label={t('nav.main')}>
        {!collapsed && <div className="nav-label">{t('nav.workspace')}</div>}
        <button
          type="button"
          className={`nav-item ${view.name === 'boards' ? 'is-active' : ''}`}
          onClick={() => setView({ name: 'boards' })}
          title={t('nav.boards')}
          aria-current={view.name === 'boards' ? 'page' : undefined}
        >
          <LayoutGrid size={17} strokeWidth={1.9} aria-hidden="true" />
          {!collapsed && (
            <>
              <span className="nav-text">{t('nav.boards')}</span>
              <span className="nav-count">{workspace.boards.length}</span>
            </>
          )}
        </button>
        <button
          type="button"
          className={`nav-item ${view.name === 'ideas' ? 'is-active' : ''}`}
          onClick={() => setView({ name: 'ideas' })}
          title={t('nav.ideas')}
          aria-current={view.name === 'ideas' ? 'page' : undefined}
          data-tour="ideas"
        >
          <Lightbulb size={17} strokeWidth={1.9} aria-hidden="true" />
          {!collapsed && (
            <>
              <span className="nav-text">{t('nav.ideas')}</span>
              {workspace.ideas.length > 0 && <span className="nav-count">{workspace.ideas.length}</span>}
            </>
          )}
        </button>

        {!collapsed && <div className="nav-label nav-label-boards">{t('nav.yourBoards')}</div>}
        <div className={`sidebar-boards ${collapsed ? 'is-collapsed' : ''}`} data-tour="board-list">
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
                  <BoardGlyph icon={board.icon} customIcon={board.customIcon} size={13} strokeWidth={2} />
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
          title={t('nav.settings')}
          aria-current={view.name === 'settings' ? 'page' : undefined}
          data-tour="settings"
        >
          <Settings size={17} strokeWidth={1.9} aria-hidden="true" />
          {!collapsed && <span className="nav-text">{t('nav.settings')}</span>}
          {updateAvailable && <span className="nav-update-dot" title={t('updates.title')} aria-hidden="true"><ArrowUpCircle size={14} strokeWidth={2} /></span>}
        </button>
        {!collapsed && (
          <div className="offline-pill" title={t('nav.offlineTitle')}>
            <span className="offline-dot" aria-hidden="true" />
            <span>{t('nav.offline')}</span>
          </div>
        )}
        <button
          type="button"
          className={`nav-item collapse-btn ${collapsed ? 'is-icon' : ''}`}
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? t('nav.expand') : t('nav.collapse')}
          aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
        >
          {collapsed ? <PanelLeftOpen size={17} strokeWidth={1.9} /> : <PanelLeftClose size={17} strokeWidth={1.9} />}
          {!collapsed && <span className="nav-text">{t('nav.collapse')}</span>}
        </button>
        <div className="sidebar-version" title={`${t('common.version')} ${__APP_VERSION__}`}>
          {collapsed ? `v${__APP_VERSION__}` : `Donote v${__APP_VERSION__}`}
        </div>
      </div>
    </aside>
  );
}
