import React, { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] text-[#2A1416] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5DAC8] p-8 text-center">
            <h1 className="font-display text-3xl font-semibold text-[#4A1219] mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-[#6B5650] mb-6 leading-relaxed">
              We encountered an unexpected issue while loading this page. Please reload to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#4A1219] text-[#FAF7F2] text-sm font-medium hover:bg-[#380D12] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
