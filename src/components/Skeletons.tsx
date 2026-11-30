/* Lightweight placeholders shown while the library loads from disk. */

export function HomeSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading">
      <div className="page-header">
        <div>
          <div className="skeleton" style={{ width: 110, height: 12, marginBottom: 12 }} />
          <div className="skeleton" style={{ width: 180, height: 30 }} />
        </div>
      </div>
      <div className="skeleton sk-feature" />
      <div className="stats">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton sk-stat" />
        ))}
      </div>
      <GridSkeleton count={6} title />
    </div>
  );
}

export function ListSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="sk-row" style={{ opacity: 1 - i * 0.07 }}>
          <div className="skeleton" />
          <div className="skeleton" style={{ width: `${70 - (i % 3) * 12}%` }} />
          <div className="skeleton" style={{ width: `${55 - (i % 4) * 8}%` }} />
          <div className="skeleton" style={{ width: 36, justifySelf: 'end' }} />
        </div>
      ))}
    </div>
  );
}

export function GridSkeleton({ count = 12, round = false, title = false }: { count?: number; round?: boolean; title?: boolean }) {
  return (
    <div className={title ? 'section' : undefined} aria-busy="true" aria-label="Loading">
      {title && <div className="skeleton" style={{ width: 160, height: 20, marginBottom: 16 }} />}
      <div className="card-grid" style={round ? { ['--card-min' as string]: '150px' } : undefined}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i}>
            <div className="skeleton sk-card" style={round ? { borderRadius: '50%' } : undefined} />
            <div className="skeleton sk-line" style={{ width: '75%', marginInline: round ? 'auto' : undefined }} />
            <div className="skeleton sk-line" style={{ width: '50%', marginTop: 8, marginInline: round ? 'auto' : undefined }} />
          </div>
        ))}
      </div>
    </div>
  );
}
