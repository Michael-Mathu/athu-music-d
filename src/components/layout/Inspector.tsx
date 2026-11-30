import { useEffect, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { IconButton, Segmented } from '../Controls';
import { LyricsView, QueueView } from '../NowPlayingPanels';
import type { InspectorTab } from '../../types/library';

export function Inspector() {
  const { inspector, setInspector } = useApp();
  const [tab, setTab] = useState<InspectorTab>(inspector ?? 'lyrics');
  const [mounted, setMounted] = useState(!!inspector);

  useEffect(() => {
    if (inspector) {
      setTab(inspector);
      setMounted(true);
      return;
    }
    const t = window.setTimeout(() => setMounted(false), 520);
    return () => window.clearTimeout(t);
  }, [inspector]);

  return (
    <div className={`inspector-wrap ${inspector ? 'is-open' : ''}`} aria-hidden={!inspector}>
      <aside className="inspector glass" aria-label={tab === 'lyrics' ? 'Lyrics' : 'Up Next'}>
        <div className="inspector-head" data-tauri-drag-region>
          <Segmented
            ariaLabel="Panel"
            value={tab}
            onChange={(v) => setInspector(v)}
            options={[
              { value: 'lyrics', label: 'Lyrics' },
              { value: 'queue', label: 'Up Next' },
            ]}
          />
          <IconButton icon="close" label="Close Panel" size="sm" iconSize={15} noTip onClick={() => setInspector(null)} />
        </div>
        <div className="inspector-body">{mounted && (tab === 'lyrics' ? <LyricsView /> : <QueueView />)}</div>
      </aside>
    </div>
  );
}
