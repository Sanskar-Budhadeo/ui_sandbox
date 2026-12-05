import { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, Copy, Home } from "lucide-react";
import { crashReporter } from "@/lib/crashReporter";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  componentStack?: string;
  route?: string;
}

// Map common minified React error codes to human-readable hints so users
// (and we) immediately know what's going on.
const REACT_ERROR_HINTS: Record<string, string> = {
  "300":
    "Rendered fewer hooks than expected. A component returned early before calling all its hooks.",
  "301": "A hook was called outside of a React component or custom hook.",
  "310": "Rendered more hooks than during the previous render.",
  "321": "Invalid hook call. Hooks can only be called inside the body of a function component.",
  "418": "Hydration failed — the server-rendered HTML didn't match the client.",
  "423": "There was an error while hydrating but React was able to recover.",
  "425": "Text content did not match between server and client.",
};

const extractReactErrorCode = (msg: string): string | null => {
  const m = msg.match(/Minified React error #(\d+)/);
  return m ? m[1] : null;
};

export class GlobalErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      route: typeof window !== "undefined" ? window.location.pathname : undefined,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ componentStack: errorInfo.componentStack || undefined });

    // Verbose console log so the offending component is easy to find in
    // the preview's console — minified prod errors otherwise hide this.
    // eslint-disable-next-line no-console
    console.error(
      "[GlobalErrorBoundary] Caught render error\n",
      "Route:", typeof window !== "undefined" ? window.location.pathname : "?", "\n",
      "Message:", error?.message, "\n",
      "Stack:", error?.stack, "\n",
      "ComponentStack:", errorInfo.componentStack
    );

    crashReporter.captureError(error, {
      componentStack: errorInfo.componentStack,
      source: "react-error-boundary",
    });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ hasError: false, error: undefined, componentStack: undefined });
  };

  handleGoHome = () => {
    window.location.href = "/";
  };

  handleCopy = () => {
    const text = [
      `Route: ${this.state.route ?? "?"}`,
      `Message: ${this.state.error?.message ?? "?"}`,
      "",
      "Stack:",
      this.state.error?.stack ?? "(none)",
      "",
      "Component stack:",
      this.state.componentStack ?? "(none)",
    ].join("\n");
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      /* ignore */
    }
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const msg = this.state.error?.message ?? "";
    const isChunkError =
      /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|error loading dynamically imported module/i.test(
        msg
      );

    // Transient / network / chunk errors are usually just lag — silently
    // recover instead of showing a scary full-screen error to the user.
    const isTransient =
      isChunkError ||
      /NetworkError|Load failed|Failed to fetch|timeout|aborted|The operation was aborted/i.test(
        msg
      );

    if (isTransient) {
      // Auto-reset on next tick so the tree re-renders; main.tsx handles
      // one-shot reload for genuine stale-chunk cases.
      queueMicrotask(() =>
        this.setState({ hasError: false, error: undefined, componentStack: undefined })
      );
      return this.props.children;
    }

    const reactCode = extractReactErrorCode(msg);
    const hint = reactCode ? REACT_ERROR_HINTS[reactCode] : null;

    return (
      <div className="min-h-screen w-full flex items-start sm:items-center justify-center bg-background px-4 py-8 overflow-y-auto">
        <div className="max-w-lg w-full text-center space-y-5">
          <div className="mx-auto h-14 w-14 rounded-full bg-scoring-poor/10 flex items-center justify-center">
            <AlertTriangle className="h-7 w-7 text-scoring-poor" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-foreground">
              Something went wrong
            </h1>
            <p className="text-sm text-muted-foreground">
              {hint
                ? hint
                : "We've logged the error. You can reload the page or try again."}
            </p>
            {this.state.route ? (
              <p className="text-xs text-muted-foreground/80">
                on <span className="font-mono">{this.state.route}</span>
              </p>
            ) : null}
          </div>

          {/* Scrollable diagnostics so the message is never clipped */}
          {this.state.error?.message ? (
            <div className="text-left rounded-lg border border-border bg-muted/40 p-3 max-h-48 overflow-y-auto">
              <p className="text-[11px] font-mono text-muted-foreground whitespace-pre-wrap break-all">
                {this.state.error.message}
              </p>
              {this.state.componentStack ? (
                <details className="mt-2">
                  <summary className="text-[11px] text-muted-foreground cursor-pointer">
                    Component stack
                  </summary>
                  <pre className="text-[10px] font-mono text-muted-foreground/80 whitespace-pre-wrap break-all mt-1">
                    {this.state.componentStack.trim()}
                  </pre>
                </details>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 justify-center">
            <Button variant="outline" size="sm" onClick={this.handleReset}>
              Try again
            </Button>
            <Button variant="outline" size="sm" onClick={this.handleGoHome}>
              <Home className="h-4 w-4 mr-1.5" />
              Go home
            </Button>
            <Button variant="outline" size="sm" onClick={this.handleCopy}>
              <Copy className="h-4 w-4 mr-1.5" />
              Copy details
            </Button>
            <Button size="sm" onClick={this.handleReload}>
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Reload
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default GlobalErrorBoundary;
