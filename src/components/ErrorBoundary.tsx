import {Component, ErrorInfo, ReactNode} from 'react';
import {AlertTriangle, RefreshCw} from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

function isDynamicImportError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('chunkloaderror') ||
    lower.includes('importing a module script failed') ||
    lower.includes('failed to fetch')
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    isChunkError: false,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const rawMsg = error?.message || 'حدث خطأ غير متوقع في عرض هذا القسم.';
    const isChunk = isDynamicImportError(rawMsg);
    return {
      hasError: true,
      errorMessage: isChunk
        ? 'حدث تحديث جديد للمنصة أو انقطاع مؤقت أثناء تحميل هذا القسم. اضغط إعادة التحميل للمتابعة.'
        : rawMsg,
      isChunkError: isChunk,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('EHA Section ErrorBoundary caught:', error, info);
  }

  private handleRetry = async () => {
    if (this.state.isChunkError && typeof window !== 'undefined') {
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
        if (window.caches) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch {
        // ignore cache clear errors
      }
      window.location.reload();
      return;
    }
    this.setState({hasError: false, errorMessage: '', isChunkError: false});
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/30 p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] dark:bg-[#7F1D1D]/50 text-[#991B1B] dark:text-[#FCA5A5]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="font-display text-lg font-bold text-[#991B1B] dark:text-[#FCA5A5]">
            {this.props.fallbackTitle || 'تعذر تحميل هذا القسم مؤقتاً'}
          </h3>
          <p className="text-xs sm:text-sm text-[#7F1D1D] dark:text-[#FECACA] max-w-md mx-auto">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void this.handleRetry()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{this.state.isChunkError ? 'تحديث الصفحة والمتابعة' : 'إعادة المحاولة'}</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
