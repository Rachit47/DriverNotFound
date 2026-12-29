import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  scopeLabel?: string;
}

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Dark-workshop React Error Boundary so an unexpected canvas or lab fault
 * never leaves the learner staring at a blank screen.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('DriverNotFound ErrorBoundary:', error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-[260px] flex items-center justify-center p-6 bg-[#07090d] text-[#f2f4f8]">
        <div className="reticle max-w-md w-full p-6 bg-[#121822]">
          <div className="font-mono-tab text-[10.5px] uppercase tracking-[0.09em] text-[#fda4af] flex items-center gap-1.5 mb-2">
            <AlertTriangle className="w-4 h-4" />
            {this.props.scopeLabel ?? 'Workshop Recovery'}
          </div>
          <h2 className="font-display text-[21px] font-bold m-0 mb-2">
            This view hit a snag
          </h2>
          <p className="prose-workshop text-[14px] m-0 mb-4">
            Your saved progress and trained models are safe in browser storage.{' '}
            <span className="font-mono-tab text-[12px] text-[#b6c2d4] block mt-1.5">
              {this.state.message}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={this.handleReset} className="dnf-btn dnf-btn-warm">
              <RotateCcw className="w-4 h-4" /> Reload View / Reset Lab
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="dnf-btn"
            >
              Refresh Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
