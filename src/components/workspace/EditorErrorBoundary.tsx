'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  resetKey: string;
}

interface State {
  hasError: boolean;
}

/** Keeps a CodeMirror crash contained inside the editor pane so unsaved challenge state survives. */
export class EditorErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CodeEditor crashed:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex h-full flex-col items-center justify-center gap-3 bg-canvas p-6 text-center text-sm text-foreground"
        >
          <AlertCircle className="h-6 w-6 text-status-fail" aria-hidden="true" />
          <p className="font-semibold">The code editor ran into a problem</p>
          <p className="max-w-sm text-xs leading-relaxed text-secondary">
            Your challenge is still open and your recent edits were kept. Reload the editor to keep working.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-control bg-surface px-4 text-xs font-medium text-foreground hover:bg-surface-hover cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reload editor</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
