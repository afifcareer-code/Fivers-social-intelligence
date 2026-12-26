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
        <div className="min-h-screen bg-[#F3F5F8] text-slate-900 flex items-center justify-center p-6">
          <div className="max-w-lg w-full studio-card p-6 space-y-4">
            <h1 className="text-xl font-bold font-display text-slate-900">
              Pemulihan Workspace
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              Terjadi kendala pada salah satu tampilan. Data tersimpan kamu tetap aman.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono-num text-slate-700 break-words">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="px-4 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 transition-colors"
            >
              Muat Ulang Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
