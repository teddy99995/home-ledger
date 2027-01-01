import React, { useState, useMemo, useEffect, useCallback, Suspense, lazy } from 'react';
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
  EyeOff
} from 'lucide-react';
import { getTheme } from './config/constants';
import { getLocalYYYYMM, getLocalYYYYMMDD, getLocalHHmm } from './utils/formatters';
import { deserializeValue } from './utils/backup';
import { hapticSuccess, hapticTap } from './utils/haptics';
import {
  getCol,
  getDocRef,
  addDoc,
  serverTimestamp,
  deleteDoc,
  updateDoc,
  setDoc,
  arrayUnion,
  commitInBatches
} from './services/firebase';
import { hasGeminiKey, generateFinancialAdvice, askFinancialAssistant } from './services/ai';

import { useAutoUpdate } from './hooks/useAutoUpdate';
import { useLedgerData } from './hooks/useLedgerData';
import { useLedgerStats } from './hooks/useLedgerStats';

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
      if (Object.prototype.hasOwnProperty.call(updates, 'filterAccount')) {
        localStorage.setItem('homeLedgerDefaultAccount', updates.filterAccount);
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

  // Escape 快速關閉 Modal & 清除 PWA 捷徑參數 & 鎖定背景滾動
  useEffect(() => {
    if (window.location.search.includes('action=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (ui.confirm) updateUi({ confirm: null });
        else if (ui.modal) updateUi({ modal: null, selectedTx: null });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ui.confirm, ui.modal, updateUi]);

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

  const t = useMemo(
    () => getTheme(ui.isDark, settings.travelMode, settings.themePalette),
    [ui.isDark, settings.travelMode, settings.themePalette]
  );

  // 同步 HTML dark class 與手機瀏覽器狀態列 theme-color
  useEffect(() => {
    document.documentElement.classList.toggle('dark', ui.isDark);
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

  // 標籤管理
  const handleAddGlobalTag = useCallback(
    async (tagName) => {
      if (!tagName.trim() || data.tags.includes(tagName)) return;
      try {
        await setDoc(getDocRef('shared_tags', 'main'), { tags: arrayUnion(tagName) }, { merge: true });
        showToast(`標籤 #${tagName} 已建立`);
      } catch {
        showToast('新增標籤失敗', 'error');
      }
    },
    [data.tags, showToast]
  );

  const handleDeleteGlobalTag = useCallback(
    (tag) => {
      confirmDel(`確定要刪除標籤 #${tag} 嗎？`, async () => {
        const newTags = data.tags.filter((tg) => tg !== tag);
        await setDoc(getDocRef('shared_tags', 'main'), { tags: newTags });
        updateUi({ filterTags: ui.filterTags.filter((tg) => tg !== tag) });
      });
    },
    [confirmDel, data.tags, ui.filterTags, updateUi]
  );

  // 一鍵繳費與存錢
  const handleOneClickTransfer = useCallback(
    (bill) => {
      promptAction(`請確認「${bill.name}」本期轉帳金額：`, bill.amount, 'number', (input) => {
        const actualAmount = Number(input);
        if (!actualAmount || actualAmount <= 0 || Number.isNaN(actualAmount)) {
          return showToast('請輸入有效的金額', 'error');
        }
        if (!bill.fromAccountId || !bill.toAccountId || bill.fromAccountId === bill.toAccountId) {
          return showToast('請先設定有效的轉出與轉入帳戶', 'error');
        }
        doAction(async () => {
          const today = new Date();
          let effectiveMonthStr = getLocalYYYYMM(today);
          if (today.getDate() >= 20 && bill.dueDate <= 15) {
            effectiveMonthStr = getLocalYYYYMM(new Date(today.getFullYear(), today.getMonth() + 1, 1));
          }
          await addDoc(getCol('shared_ledger'), {
            type: 'transfer',
            category: '固定轉帳',
            accountId: null,
            fromAccountId: bill.fromAccountId,
            toAccountId: bill.toAccountId,
            amount: actualAmount,
            note: bill.name,
            date: getLocalYYYYMMDD(today),
            month: getLocalYYYYMM(today),
            recordTime: getLocalHHmm(today),
            payer: activeAccounts.find((a) => a.id === bill.fromAccountId)?.type || 'joint',
            split: 'none',
            tags: ['固定轉帳'],
            createdAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          });
          await updateDoc(getDocRef('shared_bills', bill.id), {
            isPaid: true,
            lastPaidMonth: effectiveMonthStr,
            lastPaidDate: getLocalYYYYMMDD(today)
          });
        }, `「${bill.name}」已轉帳並寫入帳本`);
      });
    },
    [promptAction, showToast, doAction, activeAccounts, user]
  );

  const handleOneClickPay = useCallback(
    (bill) => {
      if (bill.kind === 'transfer') return handleOneClickTransfer(bill);
      promptAction(`請確認「${bill.name}」本期繳款金額：`, bill.amount, 'number', (input) => {
        const actualAmount = Number(input);
        if (!actualAmount || actualAmount <= 0 || Number.isNaN(actualAmount)) {
          return showToast('請輸入有效的金額', 'error');
        }
        doAction(async () => {
          const accIds =
            bill.accountIds && bill.accountIds.length > 0
              ? bill.accountIds
              : [activeAccounts[0]?.id].filter(Boolean);
          const splitAmount = Math.round(actualAmount / accIds.length);
          const today = new Date();
          let effectiveMonthStr = getLocalYYYYMM(today);
          if (today.getDate() >= 20 && bill.dueDate <= 15) {
            effectiveMonthStr = getLocalYYYYMM(new Date(today.getFullYear(), today.getMonth() + 1, 1));
          }
          for (const accId of accIds) {
            await addDoc(getCol('shared_ledger'), {
              type: 'expense',
              category: '居家',
              accountId: accId,
              amount: splitAmount,
              note: accIds.length > 1 ? `${bill.name} (共同分攤)` : bill.name,
              date: getLocalYYYYMMDD(today),
              month: getLocalYYYYMM(today),
              recordTime: getLocalHHmm(today),
              payer: activeAccounts.find((a) => a.id === accId)?.type || 'joint',
              split: 'none',
              tags: ['固定帳單'],
              createdAt: serverTimestamp(),
              createdBy: user ? user.uid : 'unknown'
            });
          }
          await updateDoc(getDocRef('shared_bills', bill.id), {
            isPaid: true,
            lastPaidMonth: effectiveMonthStr,
            lastPaidDate: getLocalYYYYMMDD(today)
          });
        }, `「${bill.name}」已繳費並寫入帳本`);
      });
    },
    [handleOneClickTransfer, promptAction, showToast, doAction, activeAccounts, user]
  );
  
  const handleOneClickSaving = useCallback(
    (saving) => {
      promptAction(`請確認「${saving.name}」本期存入金額：`, saving.amount, 'number', (input) => {
        const actualAmount = Number(input);
        if (!actualAmount || actualAmount <= 0 || Number.isNaN(actualAmount)) {
          return showToast('請輸入有效的金額', 'error');
        }
        doAction(async () => {
          const today = new Date();
          let effectiveMonthStr = getLocalYYYYMM(today);
          if (today.getDate() >= 20 && saving.dueDate <= 15) {
            effectiveMonthStr = getLocalYYYYMM(new Date(today.getFullYear(), today.getMonth() + 1, 1));
          }
          const fromAccId =
            activeAccounts.find((a) => a.id !== saving.accountId)?.id || activeAccounts[0]?.id || '';
          await addDoc(getCol('shared_ledger'), {
            type: 'transfer',
            category: '存錢計畫',
            accountId: null,
            toAccountId: saving.accountId,
            fromAccountId: fromAccId,
            amount: actualAmount,
            note: saving.name,
            date: getLocalYYYYMMDD(today),
            month: getLocalYYYYMM(today),
            recordTime: getLocalHHmm(today),
            payer: 'joint',
            split: 'none',
            tags: ['自動存錢'],
            createdAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          });
          await updateDoc(getDocRef('shared_savings', saving.id), {
            isSaved: true,
            lastSavedMonth: effectiveMonthStr,
            lastSavedDate: getLocalYYYYMMDD(today)
          });
        }, `「${saving.name}」已存入並寫入帳本`);
      });
    },
    [promptAction, showToast, doAction, activeAccounts, user]
  );
  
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

  // 代墊一鍵結清
  const handleSettleNow = useCallback(() => {
    if (settlement.status !== 'unsettled') return;
    const amt = Math.round(settlement.amt);
    const fromLabel = settlement.who === 'husband' ? '老公' : '老婆';
    const toLabel = settlement.to === 'husband' ? '老公' : '老婆';
    confirmAction(
      `確定執行「${fromLabel} 轉給 ${toLabel} $${amt.toLocaleString()}」並將本期 ${settlement.txIds?.length || 0} 筆代墊標記為已結清嗎？`,
      async () => {
        const fromAcc = activeAccounts.find((a) => a.type === settlement.who) || activeAccounts[0];
        const toAcc =
          activeAccounts.find((a) => a.type === settlement.to && a.id !== fromAcc?.id) ||
          activeAccounts.find((a) => a.id !== fromAcc?.id) ||
          fromAcc;

        const today = new Date();
        if (fromAcc && toAcc && fromAcc.id !== toAcc.id) {
          await addDoc(getCol('shared_ledger'), {
            type: 'transfer',
            category: '',
            fromAccountId: fromAcc.id,
            toAccountId: toAcc.id,
            accountId: null,
            amount: amt,
            note: `代墊結清 (${fromLabel}➔${toLabel})`,
            date: getLocalYYYYMMDD(today),
            month: getLocalYYYYMM(today),
            recordTime: getLocalHHmm(today),
            payer: settlement.who,
            split: 'none',
            tags: ['代墊結清'],
            createdAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          });
        }
        if (settlement.txIds?.length > 0) {
          await commitInBatches(
            settlement.txIds.map((id) => ({
              type: 'update',
              ref: getDocRef('shared_ledger', id),
              data: { isSettled: true, settledAt: serverTimestamp() }
            }))
          );
        }
        showToast('🎉 已完成代墊結清並建立轉帳紀錄！');
      }
    );
  }, [settlement, confirmAction, activeAccounts, user, showToast]);

  // 記帳儲存、購物轉記帳、AI 批次記帳
  const handleOpenTx = useCallback((tx = null) => updateUi({ modal: 'tx', selectedTx: tx }), [updateUi]);

  const handleShoppingToTx = useCallback(
    (item) => {
      const shopCat =
        data.categories.expense?.find((c) => c.name === '購物')?.name ||
        data.categories.expense?.[0]?.name ||
        '購物';
      updateUi({
        modal: 'tx',
        selectedTx: {
          _shoppingId: item.id,
          type: 'expense',
          category: shopCat,
          note: item.text,
          tags: ['採買清單']
        }
      });
    },
    [data.categories.expense, updateUi]
  );

  const handleBatchAiSave = useCallback(
    async (items) => {
      try {
        const fallbackAcc = activeAccounts[0];
        for (const item of items) {
          const { recordDate, recordTime, ...payload } = item;
          if (payload.type !== 'transfer' && !payload.accountId) {
            if (!fallbackAcc) {
              showToast('帳戶資料尚在載入中，請稍候一秒再儲存！', 'error');
              return;
            }
            payload.accountId = fallbackAcc.id;
            payload.payer = fallbackAcc.type || 'joint';
          }
          const dStr = recordDate || getLocalYYYYMMDD(new Date());
          await addDoc(getCol('shared_ledger'), {
            ...payload,
            date: dStr,
            month: dStr.substring(0, 7),
            recordTime: recordTime || getLocalHHmm(new Date()),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          });
        }
        hapticSuccess();
        showToast(`✨ 已批次寫入 ${items.length} 筆 AI 記帳！`);
        updateUi({ modal: null, selectedTx: null });
      } catch (err) {
        showToast(`批次入帳失敗: ${err.message}`, 'error');
      }
    },
    [activeAccounts, user, showToast, updateUi]
  );

  const handleSoftDeleteTx = useCallback(
    async (id) => {
      try {
        await updateDoc(getDocRef('shared_ledger', id), {
          isDeleted: true,
          deletedAt: serverTimestamp()
        });
        updateUi({ modal: null, confirm: null, selectedTx: null });
        showToast('已移至垃圾桶', 'success', {
          duration: 5000,
          actionLabel: '復原',
          onAction: async () => {
            try {
              await updateDoc(getDocRef('shared_ledger', id), {
                isDeleted: false,
                deletedAt: null
              });
              showToast('已復原紀錄');
            } catch (e) {
              showToast(`復原失敗: ${e.message}`, 'error');
            }
          }
        });
      } catch (e) {
        showToast(`刪除失敗: ${e.message}`, 'error');
      }
    },
    [showToast, updateUi]
  );

  const handleDuplicateTx = useCallback(
    (tx) => {
      const systemTags = ['代墊結清', '餘額校正'];
      const cleanedTags = (tx.tags || []).filter((tg) => !systemTags.includes(tg));
      const baseNote = (tx.note || '').replace(/\s*\(\d+\/\d+期\)$/, '');
      const hasForeignInTravel =
        settings.travelMode &&
        tx.foreignCurrency?.code &&
        (settings.travelCurrencies || []).some((c) => c.code === tx.foreignCurrency.code);

      const duplicated = {
        type: tx.type || 'expense',
        category: tx.category || '',
        accountId: tx.type === 'transfer' ? '' : tx.accountId || '',
        fromAccountId: tx.type === 'transfer' ? tx.fromAccountId || '' : '',
        toAccountId: tx.type === 'transfer' ? tx.toAccountId || '' : '',
        amount: hasForeignInTravel ? String(tx.foreignCurrency.amount) : String(tx.amount || ''),
        note: hasForeignInTravel
          ? baseNote.replace(/^\[[^\]]+\s[A-Z]{3}\s[\d.]+\]\s*/, '')
          : baseNote,
        tags: cleanedTags,
        isNonEssential: Boolean(tx.isNonEssential),
        split: tx.split || 'none',
        splitMode: tx.splitMode || 'ratio',
        splitRatio: tx.splitRatio || null,
        splitExact: tx.splitExact || null,
        date: getLocalYYYYMMDD(new Date()),
        recordTime: getLocalHHmm(new Date())
      };
      if (hasForeignInTravel) {
        duplicated._prefillCurrency = tx.foreignCurrency.code;
      }
      updateUi({ modal: 'tx', selectedTx: duplicated });
    },
    [settings.travelMode, settings.travelCurrencies, updateUi]
  );

  const handleTxSave = useCallback(
    async (txData) => {
      const {
        id,
        _shoppingId,
        _keepOpen = false,
        _onSaved = null,
        recordDate,
        recordTime,
        installment = 1,
        ...payload
      } = txData;
      if (payload.type !== 'transfer' && !payload.accountId) {
        const fallbackAcc =
          (ui.filterAccount && ui.filterAccount !== 'all'
            ? activeAccounts.find((a) => a.id === ui.filterAccount)
            : null) || activeAccounts[0];
        if (!fallbackAcc) {
          showToast('帳戶資料尚在載入中，請稍候一秒再儲存！', 'error');
          return;
        }
        payload.accountId = fallbackAcc.id;
        payload.payer = fallbackAcc.type || 'joint';
      }
      payload.updatedAt = serverTimestamp();
      const baseDateStr = recordDate || getLocalYYYYMMDD(ui.date);
      payload.recordTime = recordTime || getLocalHHmm(new Date());
      Object.keys(payload).forEach((key) => payload[key] === undefined && delete payload[key]);

      const saveActual = async () => {
        if (id) {
          payload.date = baseDateStr;
          payload.month = payload.date.substring(0, 7);
          await doAction(() => updateDoc(getDocRef('shared_ledger', id), payload), '修改成功');
        } else {
          const baseAmt = Math.round(payload.amount / installment);
          const firstAmt = payload.amount - baseAmt * (installment - 1);
          const [y, m, d] = baseDateStr.split('-').map(Number);

          try {
            for (let i = 0; i < installment; i++) {
              const maxDay = new Date(y, m + i, 0).getDate();
              const tDate = new Date(y, m - 1 + i, Math.min(d, maxDay));
              const dStr = getLocalYYYYMMDD(tDate);
              await addDoc(getCol('shared_ledger'), {
                ...payload,
                amount: i === 0 ? firstAmt : baseAmt,
                date: dStr,
                month: dStr.substring(0, 7),
                note: installment > 1 ? `${payload.note} (${i + 1}/${installment}期)`.trim() : payload.note,
                createdAt: serverTimestamp(),
                createdBy: user ? user.uid : 'unknown'
              });
            }
            if (_shoppingId) {
              await updateDoc(getDocRef('shared_shopping', _shoppingId), { completed: true }).catch(() => {});
            }
            hapticSuccess();
            if (_keepOpen) {
              showToast('已儲存！可繼續記下一筆');
              _onSaved?.();
              updateUi({ confirm: null });
              return;
            }
            showToast(`記帳成功${installment > 1 ? ` (已分 ${installment} 期自動入帳)` : ''}`);
          } catch {
            showToast('儲存失敗', 'error');
          }
          updateUi({ modal: null, confirm: null, selectedTx: null });
        }
      };

      if (payload.amount >= 1000000) {
        return confirmFlow('金額高達百萬！請確認解鎖', saveActual, {
          requireText: '確認解鎖',
          confirmText: '解鎖並儲存',
          tone: 'danger'
        });
      }
      if (baseDateStr > getLocalYYYYMMDD(new Date()) && installment === 1) {
        return confirmFlow('確定要記錄未來的帳務嗎？', saveActual, {
          confirmText: '確認記帳',
          tone: 'warning'
        });
      }
      const isDuplicate = data.tx.some(
        (tx) =>
          tx.amount === payload.amount &&
          tx.category === payload.category &&
          tx.date === baseDateStr &&
          tx.id !== id
      );
      if (isDuplicate && !id && installment === 1) {
        return confirmFlow('今天已有一筆一模一樣的紀錄，要重複記帳嗎？', saveActual, {
          confirmText: '仍要記帳',
          tone: 'warning'
        });
      }
      saveActual();
    },
    [ui.date, ui.filterAccount, activeAccounts, doAction, user, showToast, updateUi, confirmFlow, data.tx]
  );

  // 批次管理與備份還原
  const handleBatchDelete = useCallback(
    async (ids) => {
      await commitInBatches(
        ids.map((id) => ({
          type: 'update',
          ref: getDocRef('shared_ledger', id),
          data: { isDeleted: true, deletedAt: serverTimestamp() }
        }))
      );
      showToast(`已將 ${ids.length} 筆紀錄移至垃圾桶`, 'success', {
        duration: 5000,
        actionLabel: '復原',
        onAction: async () => {
          try {
            await commitInBatches(
              ids.map((id) => ({
                type: 'update',
                ref: getDocRef('shared_ledger', id),
                data: { isDeleted: false, deletedAt: null }
              }))
            );
            showToast(`已復原 ${ids.length} 筆紀錄`);
          } catch (e) {
            showToast(`復原失敗: ${e.message}`, 'error');
          }
        }
      });
    },
    [showToast]
  );

  const handleBatchUpdateCategory = useCallback(
    async (ids, category) => {
      await commitInBatches(
        ids.map((id) => ({
          type: 'update',
          ref: getDocRef('shared_ledger', id),
          data: { category, updatedAt: serverTimestamp() }
        }))
      );
      showToast(`已更新 ${ids.length} 筆分類為「${category}」`);
    },
    [showToast]
  );

  const handleBatchAddTag = useCallback(
    async (ids, tag) => {
      await commitInBatches(
        ids.map((id) => ({
          type: 'update',
          ref: getDocRef('shared_ledger', id),
          data: { tags: arrayUnion(tag), updatedAt: serverTimestamp() }
        }))
      );
      await handleAddGlobalTag(tag);
      showToast(`已為 ${ids.length} 筆紀錄加上標籤 #${tag}`);
    },
    [handleAddGlobalTag, showToast]
  );

  const handleRestoreJSON = useCallback(
    async (backup) => {
      try {
        const ops = [];
        if (backup.settings) {
          ops.push({
            type: 'set',
            ref: getDocRef('shared_settings', 'main'),
            data: deserializeValue(backup.settings),
            options: { merge: true }
          });
        }
        if (backup.categories) {
          ops.push({
            type: 'set',
            ref: getDocRef('shared_settings', 'categories'),
            data: deserializeValue(backup.categories)
          });
        }
        if (Array.isArray(backup.tags)) {
          ops.push({
            type: 'set',
            ref: getDocRef('shared_tags', 'main'),
            data: { tags: backup.tags },
            options: { merge: true }
          });
        }
        Object.entries(backup.collections || {}).forEach(([colName, docs]) => {
          if (!Array.isArray(docs)) return;
          docs.forEach((docItem) => {
            if (!docItem?.id) return;
            const { id, ...rest } = deserializeValue(docItem);
            ops.push({ type: 'set', ref: getDocRef(colName, id), data: rest, options: { merge: true } });
          });
        });
        await commitInBatches(ops);
        showToast(`備份還原完成！共寫入 ${ops.length} 筆資料`);
        updateUi({ modal: null });
      } catch (err) {
        showToast(`還原失敗：${err.message}`, 'error');
      }
    },
    [showToast, updateUi]
  );

  const handleImportCSV = useCallback(
    async (records) => {
      try {
        for (const rec of records) {
          await addDoc(getCol('shared_ledger'), {
            ...rec,
            createdAt: serverTimestamp(),
            createdBy: user ? user.uid : 'csv_import'
          });
        }
        showToast(`成功匯入 ${records.length} 筆 CSV 交易紀錄！`);
        updateUi({ modal: null });
      } catch (err) {
        showToast(`CSV 匯入失敗：${err.message}`, 'error');
      }
    },
    [user, showToast, updateUi]
  );

  // 外幣儲備管理（多次分批換匯 / 本身自有 / 即時匯率更新）
  const handleSaveFxReserve = useCallback(
    async (code, payload, { isNew = false, successMsg } = {}) => {
      const cleanCode = String(code || '').trim().toUpperCase();
      if (!cleanCode) return false;
      const sanitized = { ...payload, code: cleanCode };
      Object.keys(sanitized).forEach((k) => {
        if (sanitized[k] === undefined) delete sanitized[k];
      });
      try {
        await setDoc(
          getDocRef('shared_fx_reserves', cleanCode),
          {
            ...sanitized,
            ...(isNew ? { createdAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
        hapticSuccess();
        if (successMsg) showToast(successMsg);
        return true;
      } catch (err) {
        showToast(`外幣儲備儲存失敗：${err.message}`, 'error');
        return false;
      }
    },
    [showToast]
  );

  const handleDeleteFxReserve = useCallback(
    async (code) => {
      try {
        await deleteDoc(getDocRef('shared_fx_reserves', code));
        updateUi({ modal: null, selectedItem: null });
        showToast(`已刪除 ${code} 外幣儲備`);
      } catch (err) {
        showToast(`刪除失敗：${err.message}`, 'error');
      }
    },
    [showToast, updateUi]
  );

  const handleRefreshFxReserveRates = useCallback(async () => {
    const list = data.fxReserves || [];
    if (list.length === 0 || isRefreshingFxRates) return;
    setIsRefreshingFxRates(true);
    try {
      const todayStr = getLocalYYYYMMDD(new Date());
      const results = await Promise.all(
        list.map(async (r) => {
          const code = r.code || r.id;
          if (!code) return null;
          try {
            const res = await fetch(`https://open.er-api.com/v6/latest/${code}`);
            const json = await res.json();
            if (json.result === 'success' && json.rates?.TWD) {
              return {
                code,
                marketRate: Number(json.rates.TWD.toFixed(4))
              };
            }
          } catch {
            // 忽略單一幣別抓取失敗
          }
          return null;
        })
      );
      const valid = results.filter(Boolean);
      if (valid.length === 0) {
        showToast('取得即時匯率失敗，請檢查網路連線', 'error');
        return;
      }
      await commitInBatches(
        valid.map((item) => ({
          type: 'set',
          ref: getDocRef('shared_fx_reserves', item.code),
          data: {
            marketRate: item.marketRate,
            marketRateUpdatedAt: todayStr,
            updatedAt: serverTimestamp()
          },
          options: { merge: true }
        }))
      );
      hapticSuccess();
      showToast(`已更新 ${valid.length} 種外幣即時匯率`);
    } catch (err) {
      showToast(`更新匯率失敗：${err.message}`, 'error');
    } finally {
      setIsRefreshingFxRates(false);
    }
  }, [data.fxReserves, isRefreshingFxRates, showToast]);

  const handleEndTravelMode = useCallback(() => {
    confirmFlow(
      '確定結束旅行模式並回到日常帳本嗎？\n（外幣儲備剩餘金額已自動結算並保留）',
      async () => {
        try {
          await setDoc(getDocRef('shared_settings', 'main'), { travelMode: false }, { merge: true });
          showToast('已結束旅行模式，外幣儲備餘額已保留');
        } catch (err) {
          showToast(`操作失敗：${err.message}`, 'error');
        }
      },
      { confirmText: '結束旅程', tone: 'primary' }
    );
  }, [confirmFlow, showToast]);

  const handleSettleCreditCard = useCallback(
    async ({ card, mode, fromAccountId, amount, date, note, statementKey }) => {
      try {
        const dStr = date || getLocalYYYYMMDD(new Date());
        await addDoc(getCol('shared_ledger'), {
          type: 'transfer',
          category: '',
          accountId: null,
          fromAccountId: mode === 'account' ? fromAccountId : null,
          toAccountId: card.id,
          amount: Number(amount),
          note: note || `信用卡結清 (${card.name})`,
          date: dStr,
          month: dStr.substring(0, 7),
          recordTime: getLocalHHmm(new Date()),
          payer: card.type || 'joint',
          split: 'none',
          tags: ['信用卡結清'],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user ? user.uid : 'unknown'
        });
        await updateDoc(getDocRef('shared_accounts', card.id), {
          lastPaidStatement: statementKey,
          lastPaidDate: dStr,
          lastPaidAmount: Number(amount),
          updatedAt: serverTimestamp()
        });
        hapticSuccess();
        showToast(
          mode === 'account'
            ? `已轉帳結清「${card.name}」$${Number(amount).toLocaleString()}`
            : `已標記「${card.name}」外部繳款結清 $${Number(amount).toLocaleString()}`
        );
        updateUi({ modal: null, selectedItem: null });
      } catch (e) {
        showToast(`結清失敗: ${e.message}`, 'error');
      }
    },
    [user, showToast, updateUi]
  );

  const rootFontSize =
    settings.uiFontSize === 'sm' ? '14px' : settings.uiFontSize === 'lg' ? '18px' : '16px';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? '早安' : hour < 18 ? '午安' : '晚安';

  return (
    <React.Fragment>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        :root { font-size: ${rootFontSize} !important; color-scheme: ${ui.isDark ? 'dark' : 'light'}; }
        .pb-safe { padding-bottom: calc(1.5rem + env(safe-area-inset-bottom)); }
        .pt-safe { padding-top: calc(1rem + env(safe-area-inset-top)); }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        body {
          background-color: ${t.bgHex};
          ${
            !ui.isDark && !settings.travelMode
              ? 'background-image: radial-gradient(rgba(160,150,140,0.22) 1.25px, transparent 1.25px); background-size: 20px 20px;'
              : ''
          }
          margin: 0; padding: 0; transition: background-color 0.5s ease;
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
        @keyframes hl-glow { 0%, 100% { opacity: 0.35; transform: scale(1); } 50% { opacity: 0.6; transform: scale(1.12); } }
        .hl-sheet { animation: hl-sheet-up 0.38s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .hl-fade-up { animation: hl-fade-up 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .hl-glow { animation: hl-glow 2.8s ease-in-out infinite; }
        .hl-card { box-shadow: ${ui.isDark ? '0 1px 0 rgba(255,255,255,0.04) inset, 0 8px 24px -12px rgba(0,0,0,0.6)' : '0 1px 2px rgba(63,51,40,0.04), 0 8px 24px -14px rgba(63,51,40,0.18)'}; }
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
          className={`w-full max-w-md md:max-w-5xl lg:max-w-6xl mx-auto ${t.text} relative flex flex-col min-h-[100dvh] ${t.cardInner} md:border-x shadow-2xl ${t.border}`}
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

          {/* 頂部 Header */}
          <header
            className={`sticky top-0 px-3 sm:px-6 pt-safe pb-3.5 flex justify-between items-center gap-2 z-30 transition-all ${
              ui.isDark
                ? settings.travelMode
                  ? 'bg-gradient-to-b from-[#0E1522]/95 to-[#0E1522]/80 border-b border-[#38BDF8]/15 shadow-[0_4px_30px_rgba(0,0,0,0.5)]'
                  : 'bg-gradient-to-b from-[#14171F]/95 to-[#14171F]/80 border-b border-white/5 shadow-[0_4px_30px_rgba(0,0,0,0.5)]'
                : settings.travelMode
                  ? 'bg-gradient-to-b from-[#F0F7FC]/95 to-[#F0F7FC]/85 border-b border-[#D5E8F6]/80 shadow-[0_4px_30px_rgba(2,132,199,0.06)]'
                  : 'bg-gradient-to-b from-white/95 to-white/80 border-b border-white/50 shadow-[0_4px_30px_rgba(0,0,0,0.03)]'
            } backdrop-blur-2xl`}
          >
            {!ui.isDark && (
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#E3B59B]/30 to-transparent" />
            )}

            <div className="flex gap-1 sm:gap-2.5 shrink-0 sm:w-44 relative z-10">
              <button
                onClick={() => updateUi({ isDark: !ui.isDark })}
                aria-label="切換深淺色主題"
                className={`p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border ${t.border} ${
                  ui.isDark ? 'bg-white/[0.04] text-[#A3ADBF] hover:text-[#EBC2A9] hover:bg-white/[0.08]' : 'bg-white shadow-sm hover:shadow-md text-stone-500 hover:text-[#C96F05]'
                } active:scale-90 transition-all duration-200`}
              >
                {ui.isDark ? <Sun className="w-[17px] h-[17px] sm:w-5 sm:h-5" /> : <Moon className="w-[17px] h-[17px] sm:w-5 sm:h-5" />}
              </button>
              <button
                onClick={() => {
                  hapticTap();
                  updateUi({ isPrivacy: !ui.isPrivacy });
                }}
                aria-label={ui.isPrivacy ? '關閉隱私模式' : '開啟隱私模式'}
                title={ui.isPrivacy ? '關閉隱私模式（顯示金額）' : '開啟隱私模式（隱藏金額）'}
                className={`p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border ${
                  ui.isPrivacy
                    ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-sm`
                    : `${t.border} ${
                        ui.isDark ? 'bg-white/[0.04] text-[#A3ADBF] hover:text-[#EBC2A9] hover:bg-white/[0.08]' : 'bg-white shadow-sm hover:shadow-md text-stone-500 hover:text-[#C96F05]'
                      }`
                } active:scale-90 transition-all duration-200`}
              >
                {ui.isPrivacy ? (
                  <EyeOff className="w-[17px] h-[17px] sm:w-5 sm:h-5" />
                ) : (
                  <Eye className="w-[17px] h-[17px] sm:w-5 sm:h-5" />
                )}
              </button>
              <button
                onClick={() => updateUi({ modal: 'settings' })}
                aria-label="系統設定"
                className={`p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border ${t.border} ${
                  ui.isDark ? 'bg-white/[0.04] text-[#A3ADBF] hover:text-[#EBC2A9] hover:bg-white/[0.08]' : 'bg-white shadow-sm hover:shadow-md text-stone-500 hover:text-[#C96F05]'
                } active:scale-90 transition-all duration-200`}
              >
                <Settings className="w-[17px] h-[17px] sm:w-5 sm:h-5" />
              </button>
            </div>

            <div className="flex-1 min-w-0 text-center relative z-10 flex flex-col items-center">
              <h1 className="text-[14px] sm:text-xl font-black tracking-tight sm:tracking-wider flex items-center justify-center gap-1 whitespace-nowrap">
                {settings.travelMode && <Plane className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#0EA5E9] shrink-0" />}
                <span>Home Ledger</span>
                {!settings.travelMode && <span className="text-rose-500 animate-pulse text-xs sm:text-base">♡</span>}
              </h1>
              <div className="mt-0.5 flex items-center justify-center gap-1">
                <span className={`text-[10px] font-bold ${t.textM}`}>{greeting}</span>
                <NetworkStatusBadge
                  isOnline={isOnline}
                  hasPendingWrites={hasPendingWrites}
                  isDark={ui.isDark}
                />
              </div>
            </div>

            <div className="flex gap-1 sm:gap-2.5 shrink-0 sm:w-44 justify-end relative z-10">
              {settings.travelMode && (
                <button
                  onClick={() => updateUi({ modal: 'fx_calc' })}
                  aria-label="外匯計算機"
                  className="p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border border-[#0EA5E9]/30 bg-[#0EA5E9]/10 text-[#0EA5E9] active:scale-90 shadow-sm hover:shadow-md transition-all"
                >
                  <ArrowRightLeft className="w-[17px] h-[17px] sm:w-5 sm:h-5" />
                </button>
              )}
              <button
                onClick={() => updateUi({ modal: 'barcode' })}
                aria-label="發票載具"
                className={`p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border ${t.border} ${
                  ui.isDark ? 'bg-white/[0.04] text-[#A3ADBF] hover:text-[#EBC2A9] hover:bg-white/[0.08]' : 'bg-white shadow-sm hover:shadow-md text-stone-500 hover:text-[#C96F05]'
                } active:scale-90 transition-all duration-200`}
              >
                <Barcode className="w-[17px] h-[17px] sm:w-5 sm:h-5" />
              </button>
              <button
                onClick={() => updateUi({ modal: 'notify' })}
                aria-label="通知中心"
                className={`p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border ${t.border} ${
                  ui.isDark ? 'bg-white/[0.04] text-[#A3ADBF] hover:text-[#EBC2A9] hover:bg-white/[0.08]' : 'bg-white shadow-sm hover:shadow-md text-stone-500 hover:text-[#C96F05]'
                } active:scale-90 transition-all duration-200 relative`}
              >
                <Bell className="w-[17px] h-[17px] sm:w-5 sm:h-5" />
                {activeAlerts.length > 0 && (
                  <span
                    className={`absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 border-2 ${
                      ui.isDark ? 'border-[#1E2230]' : 'border-white'
                    } rounded-full animate-bounce shadow-sm`}
                  />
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

          {/* 懸浮膠囊導覽列 */}
          <div className="fixed bottom-6 pb-safe left-0 right-0 z-40 flex justify-center pointer-events-none px-4">
            <div className="w-full max-w-md md:max-w-lg relative pointer-events-auto">
              <div className="absolute -top-9 left-1/2 -translate-x-1/2 z-50 group">
                <div
                  className={`absolute -inset-1 rounded-full ${t.primary} blur-lg hl-glow pointer-events-none`}
                />
                <button
                  onClick={() => handleOpenTx(null)}
                  aria-label="新增記帳"
                  className={`relative h-[70px] w-[70px] ${t.primary} ${t.primaryBtnText} rounded-full flex items-center justify-center shadow-[0_12px_28px_-6px_rgba(0,0,0,0.35)] active:scale-90 transition-all duration-200 border-[5px] ${
                    ui.isDark
                      ? settings.travelMode
                        ? 'border-[#0E1522]'
                        : 'border-[#14171F]'
                      : settings.travelMode
                        ? 'border-[#F0F7FC]'
                        : 'border-[#FBF8F3]'
                  } hover:scale-105 hover:rotate-90 z-10 overflow-hidden`}
                >
                  <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/30 to-transparent rounded-t-full" />
                  <Plus className="w-9 h-9 relative z-10 transition-transform" strokeWidth={3} />
                </button>
              </div>

              <nav
                className={`w-full ${
                  ui.isDark
                    ? settings.travelMode
                      ? 'bg-[#162032]/85 border-[#38BDF8]/15 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.7)]'
                      : 'bg-[#1E2230]/80 border-white/[0.06] shadow-[0_20px_40px_-12px_rgba(0,0,0,0.7)]'
                    : settings.travelMode
                      ? 'bg-white/80 border-[#D5E8F6]/80 shadow-[0_20px_40px_-14px_rgba(2,132,199,0.14)]'
                      : 'bg-white/75 border-white/70 shadow-[0_20px_40px_-14px_rgba(63,51,40,0.25)]'
                } backdrop-blur-2xl backdrop-saturate-150 border px-3 sm:px-5 flex justify-between items-center h-[72px] rounded-[2.25rem] transition-all duration-500 relative overflow-hidden`}
              >
                <div
                  className={`absolute top-0 left-6 right-6 h-px bg-gradient-to-r from-transparent ${
                    ui.isDark ? 'via-white/15' : 'via-white'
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
                ].map((group, gi) =>
                  group === null ? (
                    <div key="fab-gap" className="w-[76px] shrink-0" />
                  ) : (
                    <div key={`g-${gi}`} className="flex flex-1 justify-around relative z-10">
                      {group.map(({ key, label, Icon }) => {
                        const active = ui.tab === key;
                        return (
                          <button
                            key={key}
                            onClick={() => updateUi({ tab: key })}
                            aria-label={label}
                            aria-current={active ? 'page' : undefined}
                            className={`relative flex flex-col items-center justify-center gap-1 w-14 h-14 rounded-2xl transition-all duration-300 active:scale-90 ${
                              active ? t.primaryText : `${t.textM} hover:opacity-80`
                            }`}
                          >
                            <span
                              className={`absolute inset-x-1 inset-y-1 rounded-2xl transition-all duration-300 ${
                                active
                                  ? `${t.primary} opacity-[0.14] scale-100`
                                  : 'opacity-0 scale-75'
                              }`}
                            />
                            <Icon
                              className={`w-[22px] h-[22px] relative transition-transform duration-300 ${
                                active ? '-translate-y-px' : ''
                              }`}
                              strokeWidth={active ? 2.6 : 2}
                            />
                            <span
                              className={`text-[10px] relative tracking-wider ${active ? 'font-black' : 'font-bold'}`}
                            >
                              {label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )
                )}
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
            handleSaveFxReserve={handleSaveFxReserve}
            handleDeleteFxReserve={handleDeleteFxReserve}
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
