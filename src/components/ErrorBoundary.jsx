import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || '未知錯誤'
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[HomeLedger ErrorBoundary]', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] flex items-center justify-center bg-[#FBF8F3] dark:bg-[#14171F] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1E2230] border border-[#EFE8DC] dark:border-[#2B3142] rounded-[2rem] p-8 text-center shadow-2xl space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
              <AlertTriangle className="w-9 h-9" />
            </div>
            <h2 className="text-2xl font-black text-[#3A2F25] dark:text-[#F5F3EF]">
              系統遇到一點小狀況
            </h2>
            <p className="text-sm font-bold text-[#857C72] dark:text-[#A3ADBF] leading-relaxed">
              別擔心，您的所有帳務資料都安全儲存在雲端與本機快取中。請點擊下方按鈕重新載入頁面。
            </p>
            {this.state.errorMessage && (
              <div className="text-xs font-mono bg-black/5 dark:bg-white/5 p-3 rounded-xl text-rose-500 break-all">
                {this.state.errorMessage}
              </div>
            )}
            <button
              onClick={this.handleReload}
              className="w-full py-4 rounded-2xl bg-[#F5A623] text-white font-black text-base shadow-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-all hover:brightness-105"
            >
              <RefreshCw className="w-5 h-5" /> 重新整理系統
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
