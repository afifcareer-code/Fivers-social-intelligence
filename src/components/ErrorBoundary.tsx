import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UripTani ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F0E8] text-[#0F2419] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#0F2419]/15 rounded-xl p-6 space-y-4">
            <h1 className="text-xl font-bold font-display">Workspace Recovery</h1>
            <p className="text-sm text-[#4A5D52] leading-relaxed">
              A component encountered an unexpected state. Your saved data remains intact.
            </p>
            <div className="bg-[#F5F0E8] border border-[#0F2419]/10 rounded-lg p-3 text-xs font-mono-num text-[#0F2419] break-words">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="px-4 py-2 bg-[#2D6A4F] text-white text-sm font-medium rounded-lg hover:bg-[#0F2419] transition-colors"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
