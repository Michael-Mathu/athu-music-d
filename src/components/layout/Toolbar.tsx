import { useApp } from '../../app/AppContext';
import { IconButton } from '../Controls';
import { altKey } from '../../lib/platform';

export function Toolbar({
  title,
  scrolled,
  sidebarCollapsed,
  onToggleSidebar,
}: {
  title: string;
  scrolled: boolean;
  sidebarCollapsed: boolean;
  onToggleSidebar?: () => void;
}) {
  const { back, forward, canBack, canForward, openSearch } = useApp();
  return (
    <div className={`toolbar ${scrolled ? 'is-scrolled' : ''}`} data-tauri-drag-region>
      <div className="toolbar-bg" />
      {onToggleSidebar && (
        <IconButton icon="sidebar" label={sidebarCollapsed ? 'Show Sidebar' : 'Hide Sidebar'} onClick={onToggleSidebar} iconSize={18} />
      )}
      <div className="nav-arrows">
        <IconButton icon="chevronLeft" label={`Back (${altKey} ←)`} onClick={back} disabled={!canBack} iconSize={18} />
        <IconButton icon="chevronRight" label={`Forward (${altKey} →)`} onClick={forward} disabled={!canForward} iconSize={18} />
      </div>
      <div className="toolbar-drag" data-tauri-drag-region />
      <div className="toolbar-title" aria-hidden>
        {title}
      </div>
      <IconButton icon="search" label="Search" onClick={openSearch} iconSize={18} />
    </div>
  );
}
