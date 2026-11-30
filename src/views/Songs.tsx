import { useDeferredValue, useMemo, useState } from 'react';
import { useApp } from '../app/AppContext';
import { FilterField, PageHeader, SortButton } from '../components/Collections';
import { EmptyState } from '../components/Controls';
import { Icon } from '../components/Icon';
import { TrackList } from '../components/TrackList';
import { ListSkeleton } from '../components/Skeletons';
import { useSort } from '../hooks/useSort';
import { sortItems } from '../lib/utils/sorting';
import { formatTotalDuration, plural } from '../lib/format';

export function Songs() {
  const { library, actions } = useApp();
  const [sort, setSort] = useSort('athu_sort_tracks', 'name_asc');
  const [filter, setFilter] = useState('');
  const deferred = useDeferredValue(filter);

  const sorted = useMemo(() => sortItems(library.tracks, sort), [library.tracks, sort]);
  const shown = useMemo(() => {
    const q = deferred.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((t) => `${t.title}\u0000${t.artist}\u0000${t.album}`.toLowerCase().includes(q));
  }, [sorted, deferred]);

  const total = useMemo(() => library.tracks.reduce((s, t) => s + t.duration, 0), [library.tracks]);
  const ids = useMemo(() => shown.map((t) => t.id), [shown]);

  if (library.loaded && library.tracks.length === 0) {
    return (
      <div className="page view-enter">
        <PageHeader title="Songs" />
        <EmptyState icon="note" title="No Songs Yet" description="Add a music folder and Athu will import everything inside it.">
          <button type="button" className="btn btn-filled" onClick={actions.chooseFolderAndScan}>
            <Icon name="folderPlus" size={16} /> Add Music Folder
          </button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page view-enter">
      <PageHeader
        title="Songs"
        subtitle={`${plural(library.tracks.length, 'song')} · ${formatTotalDuration(total)}`}
      >
        <FilterField value={filter} onChange={setFilter} placeholder="Filter songs" />
        <SortButton value={sort} onChange={setSort} />
      </PageHeader>
      <div className="hero-actions" style={{ marginTop: -6, marginBottom: 18 }}>
        <button type="button" className="btn btn-filled" onClick={() => actions.playList(ids, 0)} disabled={!ids.length}>
          <Icon name="play" size={15} /> Play
        </button>
        <button type="button" className="btn btn-tinted" onClick={() => actions.shuffleList(ids)} disabled={!ids.length}>
          <Icon name="shuffle" size={16} /> Shuffle
        </button>
        {filter && <span className="chip">{plural(shown.length, 'result')}</span>}
      </div>
      {library.loaded ? (
        <TrackList tracks={shown} variant="songs" virtualized emptyText={`No songs match “${filter}”`} />
      ) : (
        <ListSkeleton />
      )}
    </div>
  );
}
