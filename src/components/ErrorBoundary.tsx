import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed.error) {
          friendly = `${parsed.error}${parsed.path ? ` (${parsed.operationType} on ${parsed.path})` : ''}`;
        }
      } catch {
        // plain error string
      }

      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#141413] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#E5E3DC] bg-white p-8 space-y-4">
            <p className="text-xs uppercase tracking-[0.18em] text-[#5E5C56]">Notice</p>
            <h1 className="text-2xl font-editorial text-[#141413]">Something interrupted this view</h1>
            <p className="text-sm text-[#5E5C56] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-5 py-2.5 bg-[#141413] text-[#FAF9F6] text-xs font-medium tracking-wide hover:bg-[#2A2A28] transition-colors"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
