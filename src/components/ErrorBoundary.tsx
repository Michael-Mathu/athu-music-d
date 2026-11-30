import React from 'react';

interface State {
  hasError: boolean;
  error: Error | null;
  showDetails: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, error: null, showDetails: false };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Athu Music crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        style={{
          height: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: 32,
          background: 'var(--bg, #0b0b0e)',
          color: 'var(--label-1, #fff)',
          fontFamily: 'var(--font-sans, system-ui)',
        }}
      >
        <div style={{ maxWidth: 520, textAlign: 'center' }}>
          <div
            style={{
              width: 72,
              height: 72,
              margin: '0 auto 22px',
              borderRadius: 22,
              display: 'grid',
              placeItems: 'center',
              background: 'color-mix(in srgb, var(--danger, #ff453a) 18%, transparent)',
              color: 'var(--danger, #ff453a)',
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            !
          </div>
          <h2 style={{ font: '700 24px/1.2 var(--font-display, system-ui)', letterSpacing: '-0.02em', margin: '0 0 10px' }}>Something went wrong</h2>
          <p style={{ color: 'var(--label-2, #aaa)', fontSize: 14, lineHeight: 1.5, margin: '0 0 24px' }}>
            Athu Music hit an unexpected problem. Your library and playlists are safe — reloading usually fixes it.
          </p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
            <button type="button" className="btn btn-filled btn-lg" onClick={() => window.location.reload()}>
              Reload Athu Music
            </button>
            <button type="button" className="btn btn-gray btn-lg" onClick={() => this.setState((s) => ({ showDetails: !s.showDetails }))}>
              {this.state.showDetails ? 'Hide Details' : 'Show Details'}
            </button>
          </div>
          {this.state.showDetails && (
            <pre
              style={{
                marginTop: 20,
                textAlign: 'left',
                padding: 16,
                borderRadius: 14,
                background: 'var(--surface-2, #222)',
                color: 'var(--label-2, #ccc)',
                fontSize: 11.5,
                maxHeight: 260,
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
                userSelect: 'text',
              }}
            >
              {this.state.error?.message}
              {'\n\n'}
              {this.state.error?.stack}
            </pre>
          )}
        </div>
      </div>
    );
  }
}
