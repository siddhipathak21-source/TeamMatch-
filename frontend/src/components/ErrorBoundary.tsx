'use client';

import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="pg" style={{ margin: '60px auto', maxWidth: 560 }}>
          <div className="pn">
            <h2>Something went wrong</h2>
            <p className="mu" style={{ marginTop: 8 }}>
              {this.state.message}
            </p>
            <button
              type="button"
              className="btn pri sm"
              style={{ marginTop: 16 }}
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
            >
              Reload workspace
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
