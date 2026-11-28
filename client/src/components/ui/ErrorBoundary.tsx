import React, { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[ErrorBoundary caught an error]:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.hash = "#/";
    window.location.reload();
  };

  handleClearDataAndReload = () => {
    try {
      localStorage.removeItem("tp_auth_user");
      localStorage.removeItem("tp_auth_token");
    } catch {
      // ignore
    }
    this.setState({ hasError: false, error: null });
    window.location.hash = "#/";
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-sand/30 p-6 text-center text-navy font-sans">
          <div className="max-w-md w-full rounded-3xl bg-white p-8 shadow-card border border-navy/10">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-navy text-white text-2xl font-bold shadow-sm">
              ✈
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">Something went unexpected</h1>
            <p className="mt-2 text-xs leading-relaxed text-navy/70">
              The application encountered a temporary hiccup. You can refresh or return safely to the home landing page.
            </p>

            {this.state.error?.message && (
              <div className="my-4 max-h-32 overflow-y-auto rounded-xl bg-navy/[0.04] p-3 text-left font-mono text-[11px] text-navy/80">
                {this.state.error.message}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full rounded-full bg-navy py-3 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer shadow-sm"
              >
                Reload & Return to Landing Page
              </button>
              <button
                type="button"
                onClick={this.handleClearDataAndReload}
                className="w-full rounded-full border border-navy/15 bg-white py-2.5 text-xs font-semibold text-navy/80 transition hover:bg-navy/5 cursor-pointer"
              >
                Reset Session & Clean Cache
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
