import React from 'react';

interface Props {
  /** Changing this key clears a previous error (e.g. when switching workspaces). */
  resetKey?: string;
  children: React.ReactNode;
}
interface State {
  error: Error | null;
}

/** Keeps one failing workspace from blanking the whole studio. */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[VibeStudio] view crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="vs-workspace vs-workspace-loading">
        <div className="vs-empty" role="alert">
          <h3>This view hit an error</h3>
          <p>{this.state.error.message}</p>
          <button type="button" className="vs-btn vs-btn-sm" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
        </div>
      </div>
    );
  }
}
