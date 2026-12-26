import { Component, type ReactNode } from "react";

/** Last resort for a crash while drawing the page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <main className="mx-auto grid max-w-lg justify-items-start gap-4 p-6" role="alert">
        <h1 className="text-2xl font-bold">This page stopped working</h1>
        <p>Your bookings and shifts are safe. Reload to carry on.</p>
        <button
          type="button"
          className="min-h-12 rounded-button bg-primary px-4 font-semibold text-on-primary"
          onClick={() => window.location.reload()}
        >
          Reload page
        </button>
      </main>
    );
  }
}
