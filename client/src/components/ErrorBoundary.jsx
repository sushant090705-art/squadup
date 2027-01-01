import { Component } from 'react';

// If a page crashes while rendering, show a way out instead of a blank
// screen (in the Android app there is no address bar to reload from).
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#0b0418] p-6 text-center text-white">
        <div className="max-w-sm">
          <h1 className="text-3xl">Something went wrong</h1>
          <p className="mt-3 text-sm text-gray-300">
            This page hit an error. Reloading usually fixes it.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-purple-600 px-5 py-2.5 text-sm font-bold hover:bg-purple-500"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="rounded-lg border border-white/25 px-5 py-2.5 text-sm font-bold hover:bg-white/10"
            >
              Go home
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
