import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع أثناء عرض الواجهة',
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, message: '' });
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Platform ErrorBoundary]', error, info.componentStack);
  }

  handleReturnHome = (): void => {
    this.setState({ hasError: false, message: '' });
    if (this.props.onGoHome) {
      this.props.onGoHome();
    } else {
      window.location.reload();
    }
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          style={{
            minHeight: this.props.onGoHome ? '55dvh' : '100dvh',
            backgroundColor: this.props.onGoHome ? 'transparent' : 'var(--bg-page)',
            color: 'var(--text-primary)',
          }}
          className="flex items-center justify-center p-4"
        >
          <div
            style={{
              background: 'var(--bg-card-elevated)',
              borderColor: 'var(--border-gold)',
              boxShadow: 'var(--shadow-card)',
            }}
            className="w-full max-w-md rounded-2xl border p-6 text-center space-y-4"
          >
            <div
              style={{
                backgroundColor: 'var(--error-bg)',
                borderColor: 'var(--error-border)',
                color: 'var(--error-badge)',
              }}
              className="w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto"
            >
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold">
              تعذّر عرض هذه الشاشة مؤقتاً
            </h1>
            <p
              style={{ color: 'var(--text-secondary)' }}
              className="text-xs leading-relaxed"
            >
              واجه المتصفح خطأً غير متوقع في هذا القسم. يمكنك العودة للرئيسية مباشرة دون فقدان تقدّمك.
            </p>
            {this.state.message && (
              <div
                style={{
                  backgroundColor: 'var(--error-bg)',
                  borderColor: 'var(--error-border)',
                  color: 'var(--error-text)',
                }}
                className="rounded-xl border px-3 py-2 text-[11px] break-words"
              >
                {this.state.message}
              </div>
            )}
            <div className="space-y-2">
              {this.props.onGoHome && (
                <button
                  type="button"
                  onClick={this.handleReturnHome}
                  style={{
                    background: 'var(--btn-emerald-bg)',
                    color: 'var(--btn-emerald-text)',
                  }}
                  className="tactile-press w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold"
                >
                  <Home className="w-4 h-4" />
                  <span>العودة للرئيسية</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  background: 'var(--btn-gold-bg)',
                  color: 'var(--btn-gold-text)',
                }}
                className="tactile-press w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة تحميل المنصة</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
