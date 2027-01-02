import React, { useState, useMemo, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import {
  Plus,
  PieChart as PieChartIcon,
  ArrowRightLeft,
  Home,
  Settings,
  Barcode,
  ClipboardList,
  Wallet,
  Moon,
  Sun,
  Bell,
  Plane,
  Eye,
  EyeOff,
  Mic,
  Calculator,
  Share2,
  ChevronLeft
} from 'lucide-react';
import { getTheme } from './config/constants';
import { getLocalYYYYMM, getLocalYYYYMMDD } from './utils/formatters';
import { hapticTap } from './utils/haptics';
import {
  getCol,
  getDocRef,
  addDoc,
  serverTimestamp,
  deleteDoc,
  updateDoc
} from './services/firebase';
import { hasGeminiKey, generateFinancialAdvice, askFinancialAssistant } from './services/ai';

import { useAutoUpdate } from './hooks/useAutoUpdate';
import { useBackNavigation } from './hooks/useBackNavigation';
import { useLedgerData } from './hooks/useLedgerData';
import { useLedgerStats } from './hooks/useLedgerStats';
import { useLedgerActions } from './hooks/useLedgerActions';

import {
  NetworkStatusBadge,
  Toast,
  ConfirmModal,
  UpdateBanner,
  HomeSkeleton,
  ViewLoadingFallback
} from './components/common/UI';
import HomeView from './components/views/HomeView';
import AppModals from './components/modals/AppModals';

const WalletsView = lazy(() => import('./components/views/WalletsView'));
const StatsView = lazy(() => import('./components/views/StatsView'));
const LifeView = lazy(() => import('./components/views/LifeView'));

const PAGE_RESET_KEYS = [
  'search',
  'filterTags',
  'filterAccount',
  'filterCurrency',
  'filterType',
  'filterPayer',
  'filterMinAmount',
  'filterMaxAmount',
  'date',
  'dateRange',
  'statsView',
  'tab',
  'searchDateStart',
  'searchDateEnd'
];

export default function App() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [ui, setUi] = useState(() => {
    const savedIsDark = localStorage.getItem('homeLedgerTheme') === 'dark';
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const action = params?.get('action');
    const initialModal = ['barcode', 'ai', 'tx'].includes(action) ? action : null;
    return {
      date: new Date(),
      dateRange: { start: '', end: '' },
      tab: 'home',
      subTab: 'bills',
      walletTab: 'accounts',
      statsView: 'month',
      chartView: 'expense',
      modal: initialModal,
      search: '',
      filterTags: [],
      filterAccount: localStorage.getItem('homeLedgerDefaultAccount') || 'all',
      filterCurrency: 'all',
      filterType: 'all',
      filterPayer: 'all',
      filterMinAmount: '',
      filterMaxAmount: '',
      searchDateStart: '',
      searchDateEnd: '',
      isDark: savedIsDark,
      isPrivacy: localStorage.getItem('homeLedgerPrivacy') === 'true',
      isCompactHome: localStorage.getItem('homeLedgerCompactHome') === 'true',
      previewThemePalette: null,
      previewFontSize: null,
      confirm: null,
      selectedItem: null,
      toast: null,
      selectedTx: null,
      isManageTags: false,
      expandedCat: null
    };
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [dismissedAlerts, setDismissedAlerts] = useState([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [isAiQaLoading, setIsAiQaLoading] = useState(false);
  const [aiQaAnswer, setAiQaAnswer] = useState('');
  const [isRefreshingFxRates, setIsRefreshingFxRates] = useState(false);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);
  const fabPressTimerRef = useRef(null);
  const fabLongPressedRef = useRef(false);

  const updateUi = useCallback((updates) => {
    if (PAGE_RESET_KEYS.some((k) => Object.prototype.hasOwnProperty.call(updates, k))) {
      setCurrentPage(1);
    }
    setUi((prev) => {
      const next = { ...prev, ...updates };
      if (Object.prototype.hasOwnProperty.call(updates, 'isDark')) {
        localStorage.setItem('homeLedgerTheme', updates.isDark ? 'dark' : 'light');
      }
      if (Object.prototype.hasOwnProperty.call(updates, 'isPrivacy')) {
        localStorage.setItem('homeLedgerPrivacy', updates.isPrivacy ? 'true' : 'false');
      }
      if (Object.prototype.hasOwnProperty.call(updates, 'isCompactHome')) {
        localStorage.setItem('homeLedgerCompactHome', updates.isCompactHome ? 'true' : 'false');
      }
      if (Object.prototype.hasOwnProperty.call(updates, 'filterAccount')) {
        localStorage.setItem('homeLedgerDefaultAccount', updates.filterAccount);
      }
      if (
        Object.prototype.hasOwnProperty.call(updates, 'modal') &&
        updates.modal !== 'settings'
      ) {
        next.previewThemePalette = null;
        next.previewFontSize = null;
      }
      return next;
    });
  }, []);

  const showToast = useCallback(
    (msg, type = 'success', options = {}) => {
      updateUi({
        toast: {
          msg,
          type,
          id: Date.now(),
          duration: options.duration || (options.onAction ? 5000 : 3200),
          actionLabel: options.actionLabel || null,
          onAction: options.onAction || null
        }
      });
    },
    [updateUi]
  );

  // Toast 自動消失
  useEffect(() => {
    if (!ui.toast) return;
    const timer = setTimeout(() => updateUi({ toast: null }), ui.toast.duration || 3200);
    return () => clearTimeout(timer);
  }, [ui.toast, updateUi]);

  // 網路連線狀態監聽
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      showToast('已恢復網路連線，正在同步雲端資料');
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('目前處於離線模式，記帳將暫存本機', 'error');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showToast]);

  // 側滑返回上一頁導覽（Android popstate + iOS/iPadOS 左側邊緣滑動 + 首頁二次返回防護）
  const { edgeSwipeProgress } = useBackNavigation({
    ui,
    updateUi,
    fabMenuOpen,
    setFabMenuOpen,
    showToast
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (ui.confirm) updateUi({ confirm: null });
        else if (fabMenuOpen) setFabMenuOpen(false);
        else if (ui.modal) updateUi({ modal: null, selectedTx: null });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ui.confirm, fabMenuOpen, ui.modal, updateUi]);

  useEffect(() => {
    document.body.style.overflow = ui.modal || ui.confirm ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [ui.modal, ui.confirm]);

  // 核心資料、統計、自動更新 Hooks
  const { user, data, settings, isInitialLoading, hasPendingWrites } = useLedgerData({ showToast });
  const stats = useLedgerStats({ data, settings, ui, currentPage, dismissedAlerts });
  const autoUpdate = useAutoUpdate({ isBusy: Boolean(ui.modal || ui.confirm), showToast });

  const activeThemePalette = ui.previewThemePalette ?? settings.themePalette;
  const t = useMemo(
    () => getTheme(ui.isDark, settings.travelMode, activeThemePalette),
    [ui.isDark, settings.travelMode, activeThemePalette]
  );

  // 同步 HTML dark class 與手機瀏覽器狀態列 theme-color
  useEffect(() => {
    document.documentElement.classList.toggle('dark', ui.isDark);
    document.documentElement.style.backgroundColor = t.bgHex;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', t.bgHex);
    }
  }, [ui.isDark, t.bgHex]);

  const {
    activeAccounts,
    mTx,
    filteredBaseTxs,
    filteredAllTxs,
    displayTx,
    paginatedTx,
    totalPages,
    hStats,
    tStats,
    payerStats,
    prevMonthStats,
    chartData,
    yearTrendData,
    accBal,
    totalAssets,
    scopedTotalAssets,
    selectedAccountName,
    settlement,
    activeAlerts,
    fourSteps
  } = stats;

  // 通用動作包裝器
  const doAction = useCallback(
    async (action, successMsg) => {
      try {
        await action();
        if (successMsg) showToast(successMsg);
      } catch (e) {
        showToast(`操作失敗: ${e.message}`, 'error');
      } finally {
        updateUi({ modal: null, confirm: null, selectedTx: null });
      }
    },
    [showToast, updateUi]
  );

  const confirmAction = useCallback(
    (msg, action, requireText = null) =>
      updateUi({
        confirm: {
          message: msg,
          onConfirm: () => doAction(action, '操作成功'),
          requireText,
          inputText: ''
        }
      }),
    [doAction, updateUi]
  );

  const confirmFlow = useCallback(
    (msg, onProceed, { requireText = null, confirmText = '確認繼續', tone = 'warning' } = {}) =>
      updateUi({
        confirm: {
          message: msg,
          requireText,
          confirmText,
          tone,
          inputText: '',
          onConfirm: () => {
            updateUi({ confirm: null });
            onProceed();
          }
        }
      }),
    [updateUi]
  );

  const promptAction = useCallback(
    (msg, defaultValue = '', inputType = 'text', onSubmit, placeholder = '') =>
      updateUi({
        confirm: {
          message: msg,
          isPrompt: true,
          inputType,
          placeholder,
          inputText: String(defaultValue),
          onPromptSubmit: onSubmit
        }
      }),
    [updateUi]
  );

  const confirmDel = useCallback((msg, action) => confirmAction(msg, action), [confirmAction]);

  const {
    handleAddGlobalTag,
    handleDeleteGlobalTag,
    handleOneClickTransfer,
    handleOneClickPay,
    handleOneClickSaving,
    handleSettleNow,
    handleOpenTx,
    handleShoppingToTx,
    handleBatchAiSave,
    handleSoftDeleteTx,
    handleRestoreTrashTx,
    handleBatchRestoreTrash,
    handleBatchHardDeleteTrash,
    handleDuplicateTx,
    handleTxSave,
    handleBatchDelete,
    handleBatchUpdateCategory,
    handleBatchAddTag,
    handleRenameCategoryData,
    handleRestoreJSON,
    handleImportCSV,
    handleSaveFxReserve,
    handleLogFxExchangeTwd,
    handleDeleteFxReserve,
    handleSwapFxReserve,
    handleDeleteFxSwapGroup,
    handleRefreshFxReserveRates,
    handleEndTravelMode,
    handleSettleCreditCard,
    handleCashWithdraw
  } = useLedgerActions({
    user,
    data,
    settings,
    ui,
    updateUi,
    activeAccounts,
    settlement,
    showToast,
    confirmAction,
    confirmFlow,
    promptAction,
    doAction,
    isRefreshingFxRates,
    setIsRefreshingFxRates
  });
  
  // AI 財務總評 & 自然語言問答
  const handleCallAI = useCallback(async () => {
    if (!hasGeminiKey()) return showToast('尚未設定 VITE_GEMINI_API_KEY 環境變數', 'error');
    setIsAiLoading(true);
    setAiAnalysis('');
    try {
      const advice = await generateFinancialAdvice({ tStats, settlement, prevStats: prevMonthStats });
      setAiAnalysis(advice);
    } catch (err) {
      setAiAnalysis(`AI 服務連線異常：${err.message}`);
    } finally {
      setIsAiLoading(false);
    }
  }, [showToast, tStats, settlement, prevMonthStats]);

  const handleAskAI = useCallback(
    async (question) => {
      if (!hasGeminiKey()) return showToast('尚未設定 VITE_GEMINI_API_KEY 環境變數', 'error');
      setIsAiQaLoading(true);
      setAiQaAnswer('');
      try {
        const answer = await askFinancialAssistant({
          question,
          allTxs: filteredAllTxs,
          accounts: activeAccounts,
          settings
        });
        setAiQaAnswer(answer);
      } catch (err) {
        setAiQaAnswer(`AI 助理回覆失敗：${err.message}`);
      } finally {
        setIsAiQaLoading(false);
      }
    },
    [showToast, filteredAllTxs, activeAccounts, settings]
  );



  const activeFontSize = ui.previewFontSize ?? settings.uiFontSize;
  const rootFontSize =
    activeFontSize === 'sm' ? '14px' : activeFontSize === 'lg' ? '18px' : '16px';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? '早安' : hour < 18 ? '午安' : '晚安';

  return (
    <React.Fragment>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        :root {
          font-size: ${rootFontSize} !important;
          color-scheme: ${ui.isDark ? 'dark' : 'light'};
          --hl-bg: ${t.bgHex};
          --hl-surface: ${t.cardHex};
          --hl-border: ${t.borderHex};
          --hl-accent: ${t.accentHex};
          --hl-card-shadow: ${ui.isDark ? '0 1px 0 rgba(255,255,255,0.045) inset, 0 8px 22px -12px rgba(0,0,0,0.58)' : '0 1px 2px rgba(32,26,20,0.035), 0 8px 22px -14px rgba(32,26,20,0.12)'};
          --hl-hero-shadow: ${ui.isDark ? '0 1px 0 rgba(255,255,255,0.06) inset, 0 18px 40px -18px rgba(0,0,0,0.72)' : '0 1px 2px rgba(32,26,20,0.04), 0 18px 36px -18px rgba(32,26,20,0.16)'};
          --hl-dock-shadow: ${ui.isDark ? '0 1px 0 rgba(255,255,255,0.08) inset, 0 22px 44px -14px rgba(0,0,0,0.78)' : '0 1px 0 rgba(255,255,255,0.9) inset, 0 20px 40px -14px rgba(32,26,20,0.18)'};
        }
        .pb-safe { padding-bottom: calc(1.5rem + env(safe-area-inset-bottom)); }
        .pt-safe { padding-top: calc(1rem + env(safe-area-inset-top)); }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        body {
          background-color: var(--hl-bg);
          background-image: radial-gradient(ellipse 90% 340px at 50% -40px, color-mix(in srgb, var(--hl-accent) ${ui.isDark ? '9%' : '8%'}, transparent), transparent 72%);
          background-repeat: no-repeat;
          margin: 0; padding: 0; transition: background-color 0.45s ease;
          font-family: "Plus Jakarta Sans", "Noto Sans TC", -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang TC", "Microsoft JhengHei", "Segoe UI", Roboto, sans-serif;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          -webkit-tap-highlight-color: transparent;
          text-rendering: optimizeLegibility;
        }
        h1, h2, h3, .font-black, .font-extrabold { font-feature-settings: "tnum" 1, "lnum" 1; }
        ::selection { background: ${t.accentHex}44; }
        button, [role="button"] { -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
        button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
          outline: 2px solid ${t.accentHex};
          outline-offset: 2px;
        }
        input::placeholder, textarea::placeholder { color: ${ui.isDark ? '#64748B' : '#B5ADA3'}; opacity: 1; }
        input[type=number]::-webkit-outer-spin-button, input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=number] { -moz-appearance: textfield; }
        input[type=date]::-webkit-calendar-picker-indicator, input[type=month]::-webkit-calendar-picker-indicator, input[type=time]::-webkit-calendar-picker-indicator {
          cursor: pointer; opacity: 0.85; border-radius: 6px; padding: 2px;
          ${ui.isDark ? 'filter: invert(0.85) sepia(0.2) saturate(2) hue-rotate(345deg);' : ''}
        }
        input[type=date]::-webkit-calendar-picker-indicator:hover { opacity: 1; background: ${ui.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'}; }
        @keyframes hl-sheet-up { from { transform: translateY(32px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes hl-fade-up { from { transform: translateY(8px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .hl-sheet { animation: hl-sheet-up 0.36s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .hl-fade-up { animation: hl-fade-up 0.32s cubic-bezier(0.22, 1, 0.36, 1) both; }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
        }
        .donut-ring { stroke-linecap: round; transition: stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.5s ease; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 24px; height: 24px; border-radius: 50%; background: white; box-shadow: 0 2px 6px rgba(0,0,0,0.2); cursor: pointer; border: 2px solid ${t.accentHex}; margin-top: -8px; }
        input[type=range]::-webkit-slider-runnable-track { width: 100%; height: 8px; cursor: pointer; background: ${t.borderHex}; border-radius: 4px; }
      `
        }}
      />

      <div
        className={`min-h-[100dvh] w-full flex justify-center ${t.bg} transition-colors duration-500 overflow-x-hidden font-sans`}
      >
        <div
          className={`w-full max-w-md md:max-w-5xl lg:max-w-6xl mx-auto ${t.text} relative flex flex-col min-h-[100dvh] ${t.bg} md:border-x shadow-2xl ${t.border}`}
          style={{
            backgroundImage: `radial-gradient(ellipse 85% 280px at 50% -20px, ${t.accentHex}${ui.isDark ? '1E' : '16'}, transparent 72%)`,
            backgroundRepeat: 'no-repeat'
          }}
        >
          <ConfirmModal confirm={ui.confirm} updateUi={updateUi} t={t} />
          <Toast toast={ui.toast} t={t} />
          <UpdateBanner
            visible={autoUpdate.updateAvailable}
            countdown={autoUpdate.countdown}
            onUpdate={autoUpdate.applyUpdate}
            onDismiss={autoUpdate.dismissUpdate}
            t={t}
          />
          {edgeSwipeProgress > 0.12 && (
            <div
              aria-hidden="true"
              style={{
                opacity: Math.min(1, edgeSwipeProgress * 1.15),
                transform: `translate(${Math.round(edgeSwipeProgress * 18) - 8}px, -50%) scale(${0.86 + edgeSwipeProgress * 0.14})`
              }}
              className={`fixed left-2 top-1/2 z-[110] pointer-events-none flex items-center gap-0.5 pl-2 pr-3 py-2 rounded-full border shadow-xl backdrop-blur-xl transition-colors duration-150 ${
                edgeSwipeProgress >= 0.85
                  ? `${t.primary} ${t.primaryBtnText} border-transparent`
                  : `${t.cardInner} ${t.border} ${t.text}`
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="text-[11px] font-black whitespace-nowrap">返回</span>
            </div>
          )}

          {/* 頂部 Header */}
          <header
            className={`sticky top-0 px-3 sm:px-6 pt-safe pb-3 flex justify-between items-center gap-2 z-30 transition-all hl-glass-header border-b ${t.border}`}
          >
            <div
              className="absolute top-0 left-0 right-0 h-[1px] pointer-events-none"
              style={{
                background: `linear-gradient(to right, transparent, color-mix(in srgb, var(--hl-accent) 25%, transparent), transparent)`
              }}
            />

            <div className="flex gap-1.5 sm:gap-2 shrink-0 sm:w-44 relative z-10">
              <button
                onClick={() => updateUi({ isDark: !ui.isDark })}
                aria-label="切換深淺色主題"
                className={`hl-icon-btn p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border ${t.border} ${
                  ui.isDark ? 'text-[#A3ADBF]' : 'text-stone-500'
                } ${t.hoverPrimaryText} active:scale-90 transition-all duration-200`}
              >
                {ui.isDark ? <Sun className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" /> : <Moon className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" />}
              </button>
              <button
                onClick={() => {
                  hapticTap();
                  updateUi({ isPrivacy: !ui.isPrivacy });
                }}
                aria-label={ui.isPrivacy ? '關閉隱私模式' : '開啟隱私模式'}
                title={ui.isPrivacy ? '關閉隱私模式（顯示金額）' : '開啟隱私模式（隱藏金額）'}
                className={`p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border ${
                  ui.isPrivacy
                    ? `${t.primary} ${t.primaryBtnText} hl-primary-btn border-transparent shadow-sm`
                    : `hl-icon-btn ${t.border} ${ui.isDark ? 'text-[#A3ADBF]' : 'text-stone-500'} ${t.hoverPrimaryText}`
                } active:scale-90 transition-all duration-200`}
              >
                {ui.isPrivacy ? (
                  <EyeOff className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" />
                ) : (
                  <Eye className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" />
                )}
              </button>
              <button
                onClick={() => updateUi({ modal: 'settings' })}
                aria-label="系統設定"
                className={`hl-icon-btn p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border ${t.border} ${
                  ui.isDark ? 'text-[#A3ADBF]' : 'text-stone-500'
                } ${t.hoverPrimaryText} active:scale-90 transition-all duration-200`}
              >
                <Settings className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" />
              </button>
            </div>

            <div className="flex-1 min-w-0 text-center relative z-10 flex flex-col items-center">
              <h1 className="text-[14px] sm:text-lg font-black tracking-tight sm:tracking-wide flex items-center justify-center gap-1 whitespace-nowrap">
                {settings.travelMode && <Plane className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0EA5E9] shrink-0" />}
                <span>Home Ledger</span>
                {!settings.travelMode && <span className={`text-xs sm:text-sm ${t.primaryText}`}>♡</span>}
              </h1>
              <div className="mt-0.5 flex items-center justify-center gap-1.5">
                <span className={`text-[10px] font-bold ${t.textM}`}>{greeting}</span>
                <NetworkStatusBadge
                  isOnline={isOnline}
                  hasPendingWrites={hasPendingWrites}
                  isDark={ui.isDark}
                />
              </div>
            </div>

            <div className="flex gap-1.5 sm:gap-2 shrink-0 sm:w-44 justify-end relative z-10">
              {settings.travelMode && (
                <button
                  onClick={() => updateUi({ modal: 'fx_calc' })}
                  aria-label="外匯計算機"
                  className="p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border border-[#0EA5E9]/30 bg-[#0EA5E9]/10 text-[#0EA5E9] active:scale-90 shadow-sm transition-all"
                >
                  <ArrowRightLeft className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" />
                </button>
              )}
              <button
                onClick={() => updateUi({ modal: 'barcode' })}
                aria-label="發票載具"
                className={`hl-icon-btn p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border ${t.border} ${
                  ui.isDark ? 'text-[#A3ADBF]' : 'text-stone-500'
                } ${t.hoverPrimaryText} active:scale-90 transition-all duration-200`}
              >
                <Barcode className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" />
              </button>
              <button
                onClick={() => updateUi({ modal: 'notify' })}
                aria-label="通知中心"
                className={`hl-icon-btn p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border ${t.border} ${
                  ui.isDark ? 'text-[#A3ADBF]' : 'text-stone-500'
                } ${t.hoverPrimaryText} active:scale-90 transition-all duration-200 relative`}
              >
                <Bell className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" />
                {activeAlerts.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span
                      style={{ borderColor: t.cardHex }}
                      className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 border-2"
                    />
                  </span>
                )}
              </button>
            </div>
          </header>

          {/* 主畫面 */}
          <main className={`px-4 sm:px-6 space-y-8 flex-1 overflow-y-auto pb-44 pt-4 hide-scrollbar ${t.bg}`}>
            {ui.tab === 'home' &&
              (isInitialLoading && data.tx.length === 0 ? (
                <HomeSkeleton t={t} />
              ) : (
                <HomeView
                  ui={ui}
                  updateUi={updateUi}
                  settings={settings}
                  data={data}
                  activeAccounts={activeAccounts}
                  mTx={mTx}
                  filteredBaseTxs={filteredBaseTxs}
                  hStats={hStats}
                  prevMonthStats={prevMonthStats}
                  fourSteps={fourSteps}
                  paginatedTx={paginatedTx}
                  totalFilteredCount={displayTx.length}
                  currentPage={currentPage}
                  totalPages={totalPages}
                  setCurrentPage={setCurrentPage}
                  handleOpenTx={handleOpenTx}
                  onDuplicateTx={handleDuplicateTx}
                  onEndTravelMode={handleEndTravelMode}
                  confirmDel={confirmDel}
                  confirmFlow={confirmFlow}
                  onDeleteTx={handleSoftDeleteTx}
                  onBatchDelete={handleBatchDelete}
                  onBatchUpdateCategory={handleBatchUpdateCategory}
                  onBatchAddTag={handleBatchAddTag}
                  t={t}
                />
              ))}

            <Suspense fallback={<ViewLoadingFallback t={t} />}>
              {ui.tab === 'wallets' && (
                <WalletsView
                  ui={ui}
                  updateUi={updateUi}
                  data={data}
                  activeAccounts={activeAccounts}
                  accBal={accBal}
                  totalAssets={totalAssets}
                  fxReserves={data.fxReserves}
                  onRefreshFxRates={handleRefreshFxReserveRates}
                  isRefreshingFxRates={isRefreshingFxRates}
                  handleOneClickPay={handleOneClickPay}
                  handleOneClickTransfer={handleOneClickTransfer}
                  handleOneClickSaving={handleOneClickSaving}
                  confirmAction={confirmAction}
                  confirmDel={confirmDel}
                  onArchiveAccount={(id, archived) =>
                    updateDoc(getDocRef('shared_accounts', id), { isArchived: archived })
                  }
                  onDeleteAccount={(id) => deleteDoc(getDocRef('shared_accounts', id))}
                  t={t}
                />
              )}

              {ui.tab === 'stats' && (
                <StatsView
                  ui={ui}
                  updateUi={updateUi}
                  settings={settings}
                  activeAccounts={activeAccounts}
                  filteredBaseTxs={filteredBaseTxs}
                  filteredAllTxs={filteredAllTxs}
                  tStats={tStats}
                  prevMonthStats={prevMonthStats}
                  chartData={chartData}
                  yearTrendData={yearTrendData}
                  payerStats={payerStats}
                  scopedTotalAssets={scopedTotalAssets}
                  selectedAccountName={selectedAccountName}
                  settlement={settlement}
                  onSettleNow={handleSettleNow}
                  isAiLoading={isAiLoading}
                  aiAnalysis={aiAnalysis}
                  handleCallAI={handleCallAI}
                  onAskAI={handleAskAI}
                  aiQaAnswer={aiQaAnswer}
                  isAiQaLoading={isAiQaLoading}
                  handleOpenTx={handleOpenTx}
                  t={t}
                />
              )}

              {ui.tab === 'life' && (
                <LifeView
                  ui={ui}
                  updateUi={updateUi}
                  data={data}
                  activeAccounts={activeAccounts}
                  handleOneClickPay={handleOneClickPay}
                  handleOneClickTransfer={handleOneClickTransfer}
                  onMarkSavingDone={(id) =>
                    doAction(
                      () =>
                        updateDoc(getDocRef('shared_savings', id), {
                          isSaved: true,
                          lastSavedMonth: getLocalYYYYMM(new Date()),
                          lastSavedDate: getLocalYYYYMMDD(new Date())
                        }),
                      '已標記為存入'
                    )
                  }
                  onResetAllBillsAndSavings={async () => {
                    for (const b of data.bills) {
                      if (b.isPaid) {
                        await updateDoc(getDocRef('shared_bills', b.id), {
                          isPaid: false,
                          lastPaidMonth: null
                        });
                      }
                    }
                    for (const s of data.savings) {
                      if (s.isSaved) {
                        await updateDoc(getDocRef('shared_savings', s.id), {
                          isSaved: false,
                          lastSavedMonth: null
                        });
                      }
                    }
                  }}
                  onAddShoppingItem={(text) =>
                    doAction(() =>
                      addDoc(getCol('shared_shopping'), {
                        text,
                        completed: false,
                        createdAt: serverTimestamp()
                      })
                    )
                  }
                  onToggleShoppingItem={(id, completed) =>
                    updateDoc(getDocRef('shared_shopping', id), { completed })
                  }
                  onShoppingToTx={handleShoppingToTx}
                  onDeleteItem={(col, id) => deleteDoc(getDocRef(col, id))}
                  confirmAction={confirmAction}
                  confirmDel={confirmDel}
                  t={t}
                />
              )}
            </Suspense>
          </main>

          {/* 長按 + 快捷氣泡背景遮罩 */}
          {fabMenuOpen && (
            <div
              onClick={() => setFabMenuOpen(false)}
              className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[2px] animate-in fade-in duration-150"
            />
          )}

          {/* 懸浮膠囊導覽列 */}
          <div className="fixed bottom-5 pb-safe left-0 right-0 z-40 flex justify-center pointer-events-none px-4">
            <div className="w-full max-w-md md:max-w-lg relative pointer-events-auto">
              {/* 長按 + 展開之 4 快捷氣泡 */}
              {fabMenuOpen && (
                <div className="absolute bottom-[88px] left-1/2 -translate-x-1/2 z-50 w-[min(320px,calc(100vw-2rem))] grid grid-cols-2 gap-2">
                  {[
                    {
                      label: '語音記帳',
                      Icon: Mic,
                      color: t.primaryText,
                      onClick: () => updateUi({ modal: 'ai' })
                    },
                    {
                      label: '發票載具',
                      Icon: Barcode,
                      color: 'text-emerald-500',
                      onClick: () => updateUi({ modal: 'barcode' })
                    },
                    {
                      label: '帳戶互轉',
                      Icon: ArrowRightLeft,
                      color: 'text-sky-500',
                      onClick: () => updateUi({ modal: 'tx', selectedTx: { type: 'transfer' } })
                    },
                    settings.travelMode
                      ? {
                          label: '外匯計算',
                          Icon: Calculator,
                          color: 'text-[#0EA5E9]',
                          onClick: () => updateUi({ modal: 'fx_calc' })
                        }
                      : {
                          label: '月結分享卡',
                          Icon: Share2,
                          color: 'text-amber-500',
                          onClick: () => updateUi({ modal: 'summary_card' })
                        }
                  ].map(({ label, Icon, color, onClick }, idx) => (
                    <button
                      key={label}
                      type="button"
                      style={{ animationDelay: `${idx * 35}ms` }}
                      onClick={() => {
                        hapticTap();
                        setFabMenuOpen(false);
                        onClick();
                      }}
                      className={`hl-pop-in hl-card hl-sheen flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border ${t.border} ${
                        ui.isDark ? 'bg-[#1B202D]/90' : 'bg-white/92'
                      } backdrop-blur-xl ${t.text} active:scale-95 transition-transform shadow-xl`}
                    >
                      <span className={`w-8 h-8 rounded-xl ${t.bg} border ${t.border} flex items-center justify-center shrink-0 ${color} shadow-inner`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-black whitespace-nowrap">{label}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-50 group">
                <div
                  aria-hidden="true"
                  className={`absolute -inset-1.5 rounded-full ${t.primary} blur-lg hl-glow pointer-events-none`}
                />
                <button
                  type="button"
                  onPointerDown={() => {
                    fabLongPressedRef.current = false;
                    clearTimeout(fabPressTimerRef.current);
                    fabPressTimerRef.current = setTimeout(() => {
                      fabLongPressedRef.current = true;
                      hapticTap();
                      setFabMenuOpen((prev) => !prev);
                    }, 340);
                  }}
                  onPointerUp={() => clearTimeout(fabPressTimerRef.current)}
                  onPointerCancel={() => clearTimeout(fabPressTimerRef.current)}
                  onPointerLeave={() => clearTimeout(fabPressTimerRef.current)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    hapticTap();
                    setFabMenuOpen((prev) => !prev);
                  }}
                  onClick={() => {
                    if (fabLongPressedRef.current) {
                      fabLongPressedRef.current = false;
                      return;
                    }
                    if (fabMenuOpen) {
                      setFabMenuOpen(false);
                      return;
                    }
                    handleOpenTx(null);
                  }}
                  aria-label="新增記帳（長按開啟快捷選單）"
                  title="短按手動記帳 · 長按開啟快捷選單"
                  className={`hl-fab relative h-[66px] w-[66px] ${t.primary} ${t.primaryBtnText} rounded-full flex items-center justify-center active:scale-90 transition-all duration-200 border-[4px] hover:scale-105 z-10 overflow-hidden select-none`}
                >
                  <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/32 to-transparent rounded-t-full" />
                  <Plus
                    className={`w-8 h-8 relative z-10 transition-transform duration-300 ${
                      fabMenuOpen ? 'rotate-45' : 'group-hover:rotate-90'
                    }`}
                    strokeWidth={2.8}
                  />
                </button>
              </div>

              <nav
                className={`hl-glass-dock w-full border ${t.border} px-3 sm:px-5 flex justify-between items-center h-[68px] rounded-[2rem] transition-all duration-500 relative overflow-hidden`}
              >
                <div
                  className={`absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent ${
                    ui.isDark ? 'via-white/20' : 'via-white/95'
                  } to-transparent`}
                />
                {[
                  [
                    { key: 'home', label: '首頁', Icon: Home },
                    { key: 'wallets', label: '帳戶', Icon: Wallet }
                  ],
                  null,
                  [
                    { key: 'stats', label: '統計', Icon: PieChartIcon },
                    { key: 'life', label: '生活', Icon: ClipboardList }
                  ]
                ].map((group, gi) => {
                  if (group === null) {
                    return <div key="fab-gap" className="w-[74px] shrink-0" />;
                  }
                  const activeIdx = group.findIndex((item) => item.key === ui.tab);
                  return (
                    <div key={`g-${gi}`} className="relative flex-1 grid grid-cols-2 items-center z-10">
                      {/* 平滑滑動膠囊指示器 */}
                      <div
                        aria-hidden="true"
                        style={{
                          transform: `translateX(${activeIdx === 1 ? '100%' : '0%'}) scale(${activeIdx >= 0 ? 1 : 0.78})`,
                          opacity: activeIdx >= 0 ? 1 : 0
                        }}
                        className="pointer-events-none absolute inset-y-0 my-auto left-0 w-1/2 h-[52px] px-1 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      >
                        <div
                          className="w-full h-full rounded-2xl"
                          style={{
                            background: `linear-gradient(180deg, ${t.accentHex}2A 0%, ${t.accentHex}14 100%)`,
                            boxShadow: `inset 0 0 0 1px ${t.accentHex}38, 0 4px 12px -6px ${t.accentHex}66`
                          }}
                        />
                      </div>
                      {group.map(({ key, label, Icon }) => {
                        const active = ui.tab === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              hapticTap();
                              setFabMenuOpen(false);
                              updateUi({ tab: key });
                            }}
                            aria-label={label}
                            aria-current={active ? 'page' : undefined}
                            className={`relative z-10 flex flex-col items-center justify-center gap-0.5 w-full h-[52px] rounded-2xl transition-all duration-200 active:scale-90 ${
                              active ? t.primaryText : `${t.textM} hover:opacity-80`
                            }`}
                          >
                            <Icon
                              className={`w-[21px] h-[21px] relative transition-transform duration-200 ${
                                active ? '-translate-y-px scale-105' : ''
                              }`}
                              strokeWidth={active ? 2.5 : 1.9}
                            />
                            <span
                              className={`text-[10px] relative tracking-wide ${active ? 'font-black' : 'font-bold'}`}
                            >
                              {label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* 全域彈出視窗路由 */}
          <AppModals
            ui={ui}
            updateUi={updateUi}
            user={user}
            data={data}
            settings={settings}
            stats={stats}
            autoUpdate={autoUpdate}
            doAction={doAction}
            confirmDel={confirmDel}
            confirmFlow={confirmFlow}
            promptAction={promptAction}
            onSoftDeleteTx={handleSoftDeleteTx}
            showToast={showToast}
            handleTxSave={handleTxSave}
            handleBatchAiSave={handleBatchAiSave}
            handleOpenTx={handleOpenTx}
            handleAddGlobalTag={handleAddGlobalTag}
            handleDeleteGlobalTag={handleDeleteGlobalTag}
            handleOneClickPay={handleOneClickPay}
            handleOneClickSaving={handleOneClickSaving}
            handleSettleCreditCard={handleSettleCreditCard}
            handleCashWithdraw={handleCashWithdraw}
            handleSaveFxReserve={handleSaveFxReserve}
            handleLogFxExchangeTwd={handleLogFxExchangeTwd}
            handleDeleteFxReserve={handleDeleteFxReserve}
            handleSwapFxReserve={handleSwapFxReserve}
            handleDeleteFxSwapGroup={handleDeleteFxSwapGroup}
            handleRenameCategoryData={handleRenameCategoryData}
            handleRestoreTrashTx={handleRestoreTrashTx}
            handleBatchRestoreTrash={handleBatchRestoreTrash}
            handleBatchHardDeleteTrash={handleBatchHardDeleteTrash}
            handleRestoreJSON={handleRestoreJSON}
            handleImportCSV={handleImportCSV}
            setDismissedAlerts={setDismissedAlerts}
            t={t}
          />
        </div>
      </div>
    </React.Fragment>
  );
}
