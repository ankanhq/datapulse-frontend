import { Component } from "react";

/** If a screen breaks, say so and offer a way on, instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div role="alert" className="panel mx-auto mt-10 max-w-md p-6 text-center">
        <h2 className="font-display text-xl font-semibold text-slate-50">This page stopped working</h2>
        <p className="mt-2 text-sm text-slate-300">Your file is not changed. Reload to try again.</p>
        <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-4">Reload</button>
      </div>
    );
  }
}
