import React, { useState, useMemo, useEffect, useRef, useCallback, Suspense, lazy, useDeferredValue } from 'react';
import {
  Plus,
  X,
  Trash2,
  ChevronLeft,
  Coins,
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
  Tag,
  ArchiveRestore,
  List,
  Target,
  Database
} from 'lucide-react';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SETTINGS,
  getTheme
} from './config/constants';
import {
  getLocalYYYYMM,
  getLocalYYYYMMDD,
  getLocalHHmm,
  calculateDaysDiff,
  isForeignTx,
  calcStats,
  calcPayerStats,
  calcCreditCardSummary
} from './utils/formatters';
import { deserializeValue } from './utils/backup';
import {
  auth,
  initFirebaseAuth,
  onAuthStateChanged,
  getCol,
  getDocRef,
  addDoc,
  onSnapshot,
  serverTimestamp,
  deleteDoc,
  updateDoc,
  setDoc,
  arrayUnion,
  commitInBatches
} from './services/firebase';
import { hasGeminiKey, generateFinancialAdvice, askFinancialAssistant } from './services/ai';

import {
  ToggleSwitch,
  NetworkStatusBadge,
  Toast,
  ConfirmModal,
  UpdateBanner,
  HomeSkeleton,
  ViewLoadingFallback
} from './components/common/UI';
import { useAutoUpdate } from './hooks/useAutoUpdate';
import { hapticSuccess } from './utils/haptics';
import TxForm from './components/forms/TxForm';
import {
  CategoryForm,
  DatePickerModal,
  BarcodeForm,
  RecurringForm,
  AccForm,
  BillForm,
  SavingForm,
  NoteForm,
  EventForm,
  GoalForm,
  FundForm,
  FxCalcModal
} from './components/forms/OtherForms';

import HomeView from './components/views/HomeView';

const AIForm = lazy(() => import('./components/forms/AIForm'));
const SettingsForm = lazy(() => import('./components/forms/SettingsForm'));
const CategoryBudgetModal = lazy(() => import('./components/forms/CategoryBudgetModal'));
const BackupRestoreModal = lazy(() => import('./components/forms/BackupRestoreModal'));
const MonthlySummaryCardModal = lazy(() => import('./components/forms/MonthlySummaryCardModal'));
const WalletsView = lazy(() => import('./components/views/WalletsView'));
const StatsView = lazy(() => import('./components/views/StatsView'));
const LifeView = lazy(() => import('./components/views/LifeView'));

const ITEMS_PER_PAGE = 15;

export default function App() {
  const [user, setUser] = useState(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasPendingWrites, setHasPendingWrites] = useState(false);

  const [data, setData] = useState({
    tx: [],
    trash: [],
    accounts: [],
    bills: [],
    savings: [],
    notes: [],
    shopping: [],
    goals: [],
    events: [],
    tags: [],
    recurringRules: [],
    templates: [],
    categories: DEFAULT_CATEGORIES
  });

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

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
      confirm: null,
      selectedItem: null,
      toast: null,
      selectedTx: null,
      isManageTags: false,
      expandedCat: null
    };
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [newGlobalTag, setNewGlobalTag] = useState('');
  const [dismissedAlerts, setDismissedAlerts] = useState([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [isAiQaLoading, setIsAiQaLoading] = useState(false);
  const [aiQaAnswer, setAiQaAnswer] = useState('');
  const processedRecurring = useRef(false);

  const updateUi = useCallback((updates) => {
    const pageResetKeys = [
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
    if (pageResetKeys.some((k) => Object.prototype.hasOwnProperty.call(updates, k))) {
      setCurrentPage(1);
    }
    setUi((prev) => {
      const next = { ...prev, ...updates };
      if (Object.prototype.hasOwnProperty.call(updates, 'isDark')) {
        localStorage.setItem('homeLedgerTheme', updates.isDark ? 'dark' : 'light');
      }
      if (Object.prototype.hasOwnProperty.call(updates, 'filterAccount')) {
        localStorage.setItem('homeLedgerDefaultAccount', updates.filterAccount);
      }
      return next;
    });
  }, []);

  const showToast = useCallback(
    (msg, type = 'success') => {
      updateUi({ toast: { msg, type, id: Date.now() } });
    },
    [updateUi]
  );

  useEffect(() => {
    if (!ui.toast) return;
    const timer = setTimeout(() => updateUi({ toast: null }), 3200);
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

  // 鍵盤 Escape 快速關閉 Modal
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

  // 清除 PWA 捷徑網址參數 & 骨架屏載入逾時防護
  useEffect(() => {
    if (window.location.search.includes('action=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    const fallbackTimer = setTimeout(() => setIsInitialLoading(false), 2500);
    return () => clearTimeout(fallbackTimer);
  }, []);

  // 雙引擎自動更新系統（version.json 版本比對 + Service Worker）
  const autoUpdate = useAutoUpdate({
    isBusy: Boolean(ui.modal || ui.confirm),
    showToast
  });

  // Firebase 匿名登入
  useEffect(() => {
    initFirebaseAuth().catch(() => showToast('登入失敗，請檢查網路', 'error'));
    return onAuthStateChanged(auth, setUser);
  }, [showToast]);

  // Firestore 即時監聽（含同步狀態追蹤與錯誤防護）
  useEffect(() => {
    if (!user) return;
    const onSnapErr = (label) => (err) => {
      console.error(`[Firestore ${label}]`, err);
    };

    const unsubs = [
      onSnapshot(
        getCol('shared_savings'),
        (snap) => {
          setData((p) => ({
            ...p,
            savings: snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.dueDate - b.dueDate)
          }));
        },
        onSnapErr('savings')
      ),
      onSnapshot(
        getCol('shared_accounts'),
        (snap) => {
          if (snap.empty) {
            const defaults = [
              { id: 'acc_joint', name: '共同帳戶', type: 'joint', icon: '🏦', isArchived: false },
              { id: 'acc_h', name: '老公帳戶', type: 'husband', icon: '👨', isArchived: false },
              { id: 'acc_w', name: '老婆帳戶', type: 'wife', icon: '👩', isArchived: false }
            ];
            defaults.forEach((d) =>
              setDoc(getDocRef('shared_accounts', d.id), { ...d, createdAt: serverTimestamp() })
            );
          } else {
            setData((prev) => ({
              ...prev,
              accounts: snap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0))
            }));
          }
        },
        onSnapErr('accounts')
      ),
      onSnapshot(
        getDocRef('shared_settings', 'categories'),
        (docSnap) => {
          if (docSnap.exists()) setData((prev) => ({ ...prev, categories: docSnap.data() }));
          else {
            setDoc(getDocRef('shared_settings', 'categories'), DEFAULT_CATEGORIES);
            setData((prev) => ({ ...prev, categories: DEFAULT_CATEGORIES }));
          }
        },
        onSnapErr('categories')
      ),
      onSnapshot(
        getDocRef('shared_settings', 'main'),
        (docSnap) => {
          if (docSnap.exists()) {
            const d = docSnap.data();
            if (!d.travelCurrencies && d.travelCurrency) {
              d.travelCurrencies = [{ code: d.travelCurrency, rate: d.travelRate || 1 }];
            }
            setSettings((prev) => ({ ...prev, ...d }));
          }
        },
        onSnapErr('settings')
      ),
      onSnapshot(
        getDocRef('shared_tags', 'main'),
        (docSnap) => {
          setData((prev) => ({ ...prev, tags: docSnap.exists() ? docSnap.data().tags || [] : [] }));
        },
        onSnapErr('tags')
      ),
      onSnapshot(
        getCol('recurring_rules'),
        (snap) => {
          setData((prev) => ({ ...prev, recurringRules: snap.docs.map((d) => ({ id: d.id, ...d.data() })) }));
        },
        onSnapErr('recurring')
      ),
      onSnapshot(
        getCol('shared_templates'),
        (snap) => {
          setData((prev) => ({
            ...prev,
            templates: snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
          }));
        },
        onSnapErr('templates')
      ),
      onSnapshot(
        getCol('shared_ledger'),
        { includeMetadataChanges: true },
        (snap) => {
          setIsInitialLoading(false);
          setHasPendingWrites(snap.metadata.hasPendingWrites);
          const allTxs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          const activeTxs = allTxs
            .filter((tx) => !tx.isDeleted)
            .sort((a, b) => {
              const dateA = a.date || '';
              const dateB = b.date || '';
              if (dateA !== dateB) return dateB.localeCompare(dateA);
              const timeA = a.recordTime || '';
              const timeB = b.recordTime || '';
              if (timeA !== timeB) return timeB.localeCompare(timeA);
              return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
            });
          const trashedTxs = allTxs
            .filter((tx) => tx.isDeleted)
            .sort((a, b) => (b.deletedAt?.toMillis?.() || 0) - (a.deletedAt?.toMillis?.() || 0));
          setData((p) => ({ ...p, tx: activeTxs, trash: trashedTxs }));
        },
        onSnapErr('ledger')
      ),
      onSnapshot(
        getCol('shared_bills'),
        (snap) => {
          setData((p) => ({
            ...p,
            bills: snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.dueDate - b.dueDate)
          }));
        },
        onSnapErr('bills')
      ),
      onSnapshot(
        getCol('shared_notes'),
        (snap) => {
          setData((p) => ({
            ...p,
            notes: snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0))
          }));
        },
        onSnapErr('notes')
      ),
      onSnapshot(
        getCol('shared_shopping'),
        (snap) => {
          setData((p) => ({
            ...p,
            shopping: snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) =>
                a.completed === b.completed
                  ? (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
                  : a.completed
                    ? 1
                    : -1
              )
          }));
        },
        onSnapErr('shopping')
      ),
      onSnapshot(
        getCol('shared_goals'),
        (snap) => {
          setData((p) => ({
            ...p,
            goals: snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0))
          }));
        },
        onSnapErr('goals')
      ),
      onSnapshot(
        getCol('shared_events'),
        (snap) => {
          setData((p) => ({
            ...p,
            events: snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => calculateDaysDiff(a.date) - calculateDaysDiff(b.date))
          }));
        },
        onSnapErr('events')
      )
    ];

    return () => unsubs.forEach((u) => u());
  }, [user]);

  // 垃圾桶超過 15 天自動清理
  useEffect(() => {
    if (!data.trash || data.trash.length === 0) return;
    const now = new Date();
    data.trash.forEach((tx) => {
      if (tx.deletedAt) {
        const delTime = tx.deletedAt.toDate ? tx.deletedAt.toDate() : new Date(tx.deletedAt);
        const diffDays = (now - delTime) / (1000 * 60 * 60 * 24);
        if (diffDays >= 15) {
          deleteDoc(getDocRef('shared_ledger', tx.id)).catch(() => {});
        }
      }
    });
  }, [data.trash]);

  // 跨月自動重置固定帳單與存錢計畫
  useEffect(() => {
    if (!user || (!data.bills.length && !data.savings.length)) return;
    const currentMonth = getLocalYYYYMM(new Date());
    const updates = [];

    data.bills.forEach((bill) => {
      if (bill.isPaid && (!bill.lastPaidMonth || bill.lastPaidMonth < currentMonth)) {
        updates.push(updateDoc(getDocRef('shared_bills', bill.id), { isPaid: false }).catch(() => {}));
      }
    });
    data.savings.forEach((saving) => {
      if (saving.isSaved && (!saving.lastSavedMonth || saving.lastSavedMonth < currentMonth)) {
        updates.push(updateDoc(getDocRef('shared_savings', saving.id), { isSaved: false }).catch(() => {}));
      }
    });
    if (updates.length > 0) Promise.all(updates);
  }, [user, data.bills, data.savings]);

  // 週期性自動記帳執行
  useEffect(() => {
    if (!user || data.recurringRules.length === 0 || processedRecurring.current) return;
    const processRules = async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let processedCount = 0;

      for (const rule of data.recurringRules) {
        if (rule.isPaused || !rule.nextDueDate) continue;
        const dueDate = rule.nextDueDate.toDate ? rule.nextDueDate.toDate() : new Date(rule.nextDueDate);
        dueDate.setHours(0, 0, 0, 0);

        if (dueDate <= today) {
          const newTx = {
            ...rule.txData,
            date: getLocalYYYYMMDD(dueDate),
            month: getLocalYYYYMM(dueDate),
            recordTime: '08:00',
            createdAt: serverTimestamp(),
            createdBy: user.uid,
            tags: [...(rule.txData.tags || []), '週期性']
          };
          await addDoc(getCol('shared_ledger'), newTx);

          const next = new Date(dueDate);
          if (rule.frequency === 'monthly') next.setMonth(next.getMonth() + rule.interval);
          else if (rule.frequency === 'weekly') next.setDate(next.getDate() + rule.interval * 7);

          await updateDoc(getDocRef('recurring_rules', rule.id), { nextDueDate: next });
          processedCount++;
        }
      }
      if (processedCount > 0) showToast(`已自動建立 ${processedCount} 筆週期性記帳！`);
      processedRecurring.current = true;
    };
    processRules();
  }, [user, data.recurringRules, showToast]);

  // 鎖定背景滾動
  useEffect(() => {
    document.body.style.overflow = ui.modal || ui.confirm ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [ui.modal, ui.confirm]);


  const activeAccounts = useMemo(() => data.accounts.filter((a) => !a.isArchived), [data.accounts]);

  const cMonth = getLocalYYYYMM(ui.date);
  const cYear = String(ui.date.getFullYear());

  const travelTxs = useMemo(() => {
    if (!settings.travelMode) return null;
    if (!settings.travelStartDate && !settings.travelEndDate) {
      return data.tx.filter((tx) => tx.month === cMonth);
    }
    return data.tx.filter((tx) => {
      const ds = !settings.travelStartDate || tx.date >= settings.travelStartDate;
      const de = !settings.travelEndDate || tx.date <= settings.travelEndDate;
      return ds && de;
    });
  }, [data.tx, settings.travelMode, settings.travelStartDate, settings.travelEndDate, cMonth]);

  const isSearching = Boolean(
    ui.search ||
      ui.filterTags.length > 0 ||
      ui.searchDateStart ||
      ui.searchDateEnd ||
      (ui.filterType && ui.filterType !== 'all') ||
      (ui.filterPayer && ui.filterPayer !== 'all') ||
      ui.filterMinAmount ||
      ui.filterMaxAmount
  );

  const mTx = useMemo(() => {
    if (settings.travelMode && travelTxs) return travelTxs;
    return data.tx.filter((tx) => tx.month === cMonth);
  }, [data.tx, cMonth, travelTxs, settings.travelMode]);

  const yTx = useMemo(() => data.tx.filter((tx) => tx.date?.startsWith(cYear)), [data.tx, cYear]);
  const cTx = useMemo(() => {
    if (!ui.dateRange.start || !ui.dateRange.end) return [];
    return data.tx.filter((tx) => tx.date >= ui.dateRange.start && tx.date <= ui.dateRange.end);
  }, [data.tx, ui.dateRange]);

  const baseTxs =
    ui.tab === 'stats' ? (ui.statsView === 'month' || ui.statsView === 'calendar' ? mTx : ui.statsView === 'year' ? yTx : cTx) : mTx;

  const filteredBaseTxs = useMemo(() => {
    let result = baseTxs;
    if (ui.filterAccount && ui.filterAccount !== 'all') {
      result = result.filter(
        (tx) =>
          tx.accountId === ui.filterAccount ||
          tx.fromAccountId === ui.filterAccount ||
          tx.toAccountId === ui.filterAccount
      );
    }
    if (ui.filterCurrency === 'twd') {
      result = result.filter((tx) => !isForeignTx(tx));
    } else if (ui.filterCurrency === 'foreign') {
      result = result.filter((tx) => isForeignTx(tx));
    }
    return result;
  }, [baseTxs, ui.filterAccount, ui.filterCurrency]);

  const deferredSearch = useDeferredValue(ui.search);

  const displayTx = useMemo(() => {
    let source = !settings.travelMode && isSearching ? data.tx : baseTxs;
    if (ui.filterAccount && ui.filterAccount !== 'all') {
      source = source.filter(
        (tx) =>
          tx.accountId === ui.filterAccount ||
          tx.fromAccountId === ui.filterAccount ||
          tx.toAccountId === ui.filterAccount
      );
    }
    if (ui.filterCurrency === 'twd') source = source.filter((tx) => !isForeignTx(tx));
    else if (ui.filterCurrency === 'foreign') source = source.filter((tx) => isForeignTx(tx));

    const minAmt = ui.filterMinAmount !== '' ? Number(ui.filterMinAmount) : null;
    const maxAmt = ui.filterMaxAmount !== '' ? Number(ui.filterMaxAmount) : null;
    const qLower = deferredSearch.trim().toLowerCase();

    return source.filter((tx) => {
      const q =
        !qLower ||
        tx.category?.toLowerCase().includes(qLower) ||
        tx.note?.toLowerCase().includes(qLower);
      const tg =
        ui.filterTags.length === 0 || ui.filterTags.every((tag) => tx.tags && tx.tags.includes(tag));
      const ds = !ui.searchDateStart || tx.date >= ui.searchDateStart;
      const de = !ui.searchDateEnd || tx.date <= ui.searchDateEnd;
      const tp = !ui.filterType || ui.filterType === 'all' || tx.type === ui.filterType;
      const py = !ui.filterPayer || ui.filterPayer === 'all' || (tx.payer || 'joint') === ui.filterPayer;
      const mn = minAmt === null || Number.isNaN(minAmt) || Number(tx.amount) >= minAmt;
      const mx = maxAmt === null || Number.isNaN(maxAmt) || Number(tx.amount) <= maxAmt;
      return q && tg && ds && de && tp && py && mn && mx;
    });
  }, [
    data.tx,
    baseTxs,
    settings.travelMode,
    isSearching,
    ui.filterAccount,
    ui.filterCurrency,
    deferredSearch,
    ui.filterTags,
    ui.searchDateStart,
    ui.searchDateEnd,
    ui.filterType,
    ui.filterPayer,
    ui.filterMinAmount,
    ui.filterMaxAmount
  ]);

  const paginatedTx = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return displayTx.slice(start, start + ITEMS_PER_PAGE);
  }, [displayTx, currentPage]);

  const totalPages = Math.max(1, Math.ceil(displayTx.length / ITEMS_PER_PAGE));

  const hStats = useMemo(
    () => calcStats(ui.tab === 'home' ? filteredBaseTxs : mTx),
    [ui.tab, filteredBaseTxs, mTx]
  );
  const tStats = useMemo(() => calcStats(filteredBaseTxs), [filteredBaseTxs]);
  const payerStats = useMemo(() => calcPayerStats(filteredBaseTxs), [filteredBaseTxs]);

  const chartData = useMemo(() => {
    const isExp = ui.chartView === 'expense';
    const targetTotal = isExp ? tStats.exp : tStats.inc;
    const targetCat = isExp ? tStats.expCat : tStats.incCat;
    const total = targetTotal || 1;
    const catList = isExp ? data.categories.expense : data.categories.income;

    return Object.entries(targetCat)
      .map(([name, value]) => {
        const catObj = catList.find((c) => c.name === name);
        const icon = catObj?.icon || '✨';
        return { name, value, percentage: Math.round((value / total) * 100), icon };
      })
      .sort((a, b) => b.value - a.value);
  }, [tStats, ui.chartView, data.categories]);

  const filteredAllTxs = useMemo(() => {
    let result = data.tx;
    if (ui.filterAccount && ui.filterAccount !== 'all') {
      result = result.filter(
        (tx) =>
          tx.accountId === ui.filterAccount ||
          tx.fromAccountId === ui.filterAccount ||
          tx.toAccountId === ui.filterAccount
      );
    }
    if (ui.filterCurrency === 'twd') {
      result = result.filter((tx) => !isForeignTx(tx));
    } else if (ui.filterCurrency === 'foreign') {
      result = result.filter((tx) => isForeignTx(tx));
    }
    return result;
  }, [data.tx, ui.filterAccount, ui.filterCurrency]);

  const yearTrendData = useMemo(() => {
    if (ui.statsView !== 'year') return [];
    return Array.from({ length: 12 }).map((_, i) => {
      const m = `${cYear}-${String(i + 1).padStart(2, '0')}`;
      const mmTx = filteredBaseTxs.filter((tx) => tx.month === m);
      const inc = mmTx.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0);
      const exp = mmTx.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0);
      return { month: i + 1, inc, exp };
    });
  }, [filteredBaseTxs, cYear, ui.statsView]);

  const rollover = useMemo(() => {
    if (!settings.enableRollover) return { enabled: false, amt: 0, budget: settings.monthlyBudget };
    const pMonth = getLocalYYYYMM(new Date(ui.date.getFullYear(), ui.date.getMonth() - 1, 1));
    const pExp = data.tx
      .filter((tx) => tx.month === pMonth && tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0);
    const amt = pExp < settings.monthlyBudget && pExp > 0 ? settings.monthlyBudget - pExp : 0;
    return { enabled: true, amt, budget: settings.monthlyBudget + amt };
  }, [settings, ui.date, data.tx]);

  const accBal = useMemo(() => {
    const map = {};
    data.accounts.forEach((a) => {
      map[a.id] = Number(a.balance) || 0;
    });
    data.tx.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'transfer') {
        if (tx.fromAccountId && map[tx.fromAccountId] !== undefined) map[tx.fromAccountId] -= amt;
        if (tx.toAccountId && map[tx.toAccountId] !== undefined) map[tx.toAccountId] += amt;
      } else if (tx.accountId && map[tx.accountId] !== undefined) {
        map[tx.accountId] += tx.type === 'expense' ? -amt : amt;
      }
    });
    return map;
  }, [data.accounts, data.tx]);

  const totalAssets = useMemo(
    () => Object.values(accBal).reduce((s, b) => s + b, 0),
    [accBal]
  );

  const prevMonthStats = useMemo(() => {
    const prevDate = new Date(ui.date.getFullYear(), ui.date.getMonth() - 1, 1);
    const pYm = getLocalYYYYMM(prevDate);
    const pTxs = filteredAllTxs.filter((tx) => tx.month === pYm);
    return calcStats(pTxs);
  }, [filteredAllTxs, ui.date]);

  const settlement = useMemo(() => {
    let hOwesW = 0;
    let wOwesH = 0;
    const txIds = [];

    baseTxs.forEach((tx) => {
      if (tx.type !== 'expense' || tx.split === 'none' || tx.isSettled) return;
      let ratioH = 0.5;
      let ratioW = 0.5;
      let exactH = null;
      let exactW = null;

      if (tx.split === 'custom') {
        if (tx.splitMode === 'amount' && tx.splitExact) {
          exactH = tx.splitExact.h;
          exactW = tx.splitExact.w;
        } else if (tx.splitRatio) {
          ratioH = tx.splitRatio.h / 100;
          ratioW = tx.splitRatio.w / 100;
        }
      }

      if (tx.payer === 'husband') {
        wOwesH += exactW !== null ? exactW : tx.amount * ratioW;
        txIds.push(tx.id);
      } else if (tx.payer === 'wife') {
        hOwesW += exactH !== null ? exactH : tx.amount * ratioH;
        txIds.push(tx.id);
      }
    });

    const netWifeOwesHusband = wOwesH - hOwesW;
    if (netWifeOwesHusband > 0.01) {
      return { status: 'unsettled', who: 'wife', to: 'husband', amt: netWifeOwesHusband, txIds };
    }
    if (netWifeOwesHusband < -0.01) {
      return {
        status: 'unsettled',
        who: 'husband',
        to: 'wife',
        amt: Math.abs(netWifeOwesHusband),
        txIds
      };
    }
    return { status: 'settled', txIds: [] };
  }, [baseTxs]);

  const rawAlerts = useMemo(() => {
    const a = [];
    const today = new Date().getDate();
    const notifyDays = settings.notifyAdvanceDays || 3;

    if (settings.notifyBillDue) {
      data.bills.forEach((b) => {
        if (!b.isPaid && b.dueDate - today >= 0 && b.dueDate - today <= notifyDays) {
          a.push({
            id: `b_${b.id}`,
            icon: b.icon || '🧾',
            title: '固定帳單到期提醒',
            desc: `${b.name} ($${Number(b.amount).toLocaleString()}) 將在 ${
              b.dueDate - today === 0 ? '今天' : `${b.dueDate - today} 天後`
            } 到期`,
            action: 'do_bill',
            bill: b,
            targetTab: 'life',
            targetSubTab: 'bills'
          });
        }
      });
      data.savings.forEach((s) => {
        if (!s.isSaved && s.dueDate - today >= 0 && s.dueDate - today <= notifyDays) {
          a.push({
            id: `s_${s.id}`,
            icon: s.icon || '💰',
            title: '存錢計畫提醒',
            desc: `${s.name} 將在 ${s.dueDate - today === 0 ? '今天' : `${s.dueDate - today} 天後`} 執行存入`,
            action: 'do_saving',
            saving: s,
            targetTab: 'life',
            targetSubTab: 'savings'
          });
        }
      });
      // 信用卡繳款日到期提醒
      activeAccounts
        .filter((acc) => acc.isCredit && acc.paymentDay)
        .forEach((card) => {
          const summary = calcCreditCardSummary(card, data.tx);
          if (
            summary.daysUntilPayment !== null &&
            summary.daysUntilPayment >= 0 &&
            summary.daysUntilPayment <= notifyDays &&
            summary.billedAmount > 0
          ) {
            a.push({
              id: `cc_${card.id}`,
              icon: card.icon || '💳',
              title: '信用卡繳款日提醒',
              desc: `${card.name} 本期已出帳 $${summary.billedAmount.toLocaleString()}，將在 ${
                summary.daysUntilPayment === 0 ? '今天' : `${summary.daysUntilPayment} 天後`
              } 繳款截止`,
              targetTab: 'wallets'
            });
          }
        });
    }

    if (settings.notifyEvents) {
      data.events.forEach((e) => {
        const d = calculateDaysDiff(e.date);
        if (d >= 0 && d <= notifyDays) {
          a.push({
            id: `e_${e.id}`,
            icon: e.icon || '🎉',
            title: '紀念日提醒',
            desc: `${e.title} 還有 ${d === 0 ? '今天' : `${d} 天`}`,
            targetTab: 'life',
            targetSubTab: 'events'
          });
        }
      });
    }

    if (settings.notifyLargeExpense) {
      mTx.slice(0, 15).forEach((tx) => {
        if (tx.type === 'expense' && tx.amount >= (settings.largeExpenseThreshold || 3000)) {
          a.push({
            id: `t_${tx.id}`,
            icon: '💸',
            title: '大額消費防護',
            desc: `${
              tx.payer === 'husband' ? '老公' : tx.payer === 'wife' ? '老婆' : '共同'
            } 記了一筆 $${tx.amount.toLocaleString()}`,
            tx
          });
        }
      });
    }

    // 分類預算超支警示
    Object.entries(settings.categoryBudgets || {}).forEach(([catName, limit]) => {
      const lim = Number(limit);
      const spent = Number(hStats.expCat?.[catName] || 0);
      if (lim > 0 && spent > lim) {
        a.push({
          id: `catbudget_${catName}`,
          icon: '🚨',
          title: '分類預算超支提醒',
          desc: `「${catName}」本月已花 $${spent.toLocaleString()}，超過上限 $${lim.toLocaleString()}`,
          targetTab: 'home'
        });
      }
    });

    return a;
  }, [data.bills, data.savings, data.events, data.tx, activeAccounts, settings, mTx, hStats.expCat]);

  const activeAlerts = useMemo(
    () => rawAlerts.filter((a) => !dismissedAlerts.includes(a.id)),
    [rawAlerts, dismissedAlerts]
  );

  const fourSteps = useMemo(() => {
    const calcForAccs = (accs) => {
      const total = accs.reduce((sum, a) => sum + Number(a.budget || 0), 0);
      const bills = data.bills
        .filter((b) => !b.isPaid)
        .reduce((sum, b) => {
          const accIds =
            b.accountIds && b.accountIds.length > 0 ? b.accountIds : [activeAccounts[0]?.id];
          const overlap = accIds.filter((id) => accs.some((sa) => sa.id === id)).length;
          if (overlap === 0) return sum;
          return sum + (Number(b.amount) / accIds.length) * overlap;
        }, 0);
      const savings = data.savings
        .filter((s) => !s.isSaved && accs.some((sa) => sa.id === s.accountId))
        .reduce((sum, s) => sum + Number(s.amount), 0);
      const exp = baseTxs
        .filter(
          (tx) =>
            tx.type === 'expense' &&
            accs.some((sa) => sa.id === tx.accountId) &&
            !tx.tags?.includes('固定帳單') &&
            !tx.tags?.includes('自動存錢')
        )
        .reduce((s, tx) => s + tx.amount, 0);
      const usable = total - bills - savings;
      const remain = usable - exp;
      return { total, bills, savings, usable, exp, remain };
    };

    const joint = calcForAccs(activeAccounts.filter((a) => a.type === 'joint'));
    const personal = calcForAccs(activeAccounts.filter((a) => a.type !== 'joint'));
    const all = calcForAccs(activeAccounts);

    if (all.total === 0) all.total = rollover.budget;
    if (joint.total === 0 && personal.total === 0 && all.total > 0) {
      joint.total = Math.round(all.total * 0.7);
      personal.total = all.total - joint.total;
      joint.usable = joint.total - joint.bills - joint.savings;
      joint.remain = joint.usable - joint.exp;
      personal.usable = personal.total - personal.bills - personal.savings;
      personal.remain = personal.usable - personal.exp;
    }

    const current =
      !ui.filterAccount || ui.filterAccount === 'all'
        ? all
        : calcForAccs(activeAccounts.filter((a) => a.id === ui.filterAccount));

    const todayDate = new Date();
    const lastDayOfMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
    const daysLeft = lastDayOfMonth - todayDate.getDate() + 1;
    const safeDailySpend = daysLeft > 0 ? Math.max(0, Math.floor(current.remain / daysLeft)) : 0;

    const monthlyNonEssential = filteredBaseTxs
      .filter((tx) => tx.type === 'expense' && tx.isNonEssential)
      .reduce((s, tx) => s + tx.amount, 0);
    const currentDayOfWeek = todayDate.getDay() === 0 ? 6 : todayDate.getDay() - 1;
    const startOfWeek = new Date(todayDate);
    startOfWeek.setDate(todayDate.getDate() - currentDayOfWeek);
    const weeklyNonEssential = filteredBaseTxs
      .filter(
        (tx) =>
          tx.type === 'expense' && tx.isNonEssential && tx.date >= getLocalYYYYMMDD(startOfWeek)
      )
      .reduce((s, tx) => s + tx.amount, 0);
    const weeklyBudget = Math.floor(current.usable / 4.3);

    return {
      joint,
      personal,
      current,
      safeDailySpend,
      monthlyNonEssential,
      weeklyNonEssential,
      weeklyBudget
    };
  }, [
    data.bills,
    data.savings,
    rollover.budget,
    baseTxs,
    filteredBaseTxs,
    ui.filterAccount,
    activeAccounts
  ]);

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

  const promptAction = useCallback(
    (msg, defaultValue = '', inputType = 'text', onSubmit) =>
      updateUi({
        confirm: {
          message: msg,
          isPrompt: true,
          inputType,
          inputText: String(defaultValue),
          onPromptSubmit: onSubmit
        }
      }),
    [updateUi]
  );

  const confirmDel = useCallback((msg, action) => confirmAction(msg, action), [confirmAction]);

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

  const handleOneClickPay = useCallback(
    (bill) => {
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
    [promptAction, showToast, doAction, activeAccounts, user]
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
          await addDoc(getCol('shared_ledger'), {
            type: 'transfer',
            category: '存錢計畫',
            accountId: saving.accountId,
            toAccountId: saving.accountId,
            fromAccountId: activeAccounts[0]?.id || '',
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

  // 代墊一鍵結清並自動建立轉帳紀錄
  const handleSettleNow = useCallback(() => {
    if (settlement.status !== 'unsettled') return;
    const amt = Math.round(settlement.amt);
    const fromLabel = settlement.who === 'husband' ? '老公' : '老婆';
    const toLabel = settlement.to === 'husband' ? '老公' : '老婆';
    confirmAction(
      `確定執行「${fromLabel} 轉給 ${toLabel} $${amt.toLocaleString()}」並將本期 ${settlement.txIds?.length || 0} 筆代墊標記為已結清嗎？`,
      async () => {
        const fromAcc =
          activeAccounts.find((a) => a.type === settlement.who) || activeAccounts[0];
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
            accountId: fromAcc.id,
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

        if (settlement.txIds && settlement.txIds.length > 0) {
          const ops = settlement.txIds.map((id) => ({
            type: 'update',
            ref: getDocRef('shared_ledger', id),
            data: { isSettled: true, settledAt: serverTimestamp() }
          }));
          await commitInBatches(ops);
        }
        showToast('🎉 已完成代墊結清並建立轉帳紀錄！');
      }
    );
  }, [settlement, confirmAction, activeAccounts, user, showToast]);

  const handleOpenTx = useCallback(
    (tx = null) => {
      updateUi({ modal: 'tx', selectedTx: tx });
    },
    [updateUi]
  );

  // 購物清單一鍵轉記帳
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

  // AI 語音多筆批次入帳
  const handleBatchAiSave = useCallback(
    async (items) => {
      try {
        for (const item of items) {
          const { recordDate, recordTime, ...payload } = item;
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
        showToast(`✨ 已批次寫入 ${items.length} 筆 AI 記帳！`);
        updateUi({ modal: null, selectedTx: null });
      } catch (err) {
        showToast(`批次入帳失敗: ${err.message}`, 'error');
      }
    },
    [user, showToast, updateUi]
  );

  const handleTxSave = useCallback(
    async (txData) => {
      const { id, _shoppingId, recordDate, recordTime, installment = 1, ...payload } = txData;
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
              const tDate = new Date(y, m - 1 + i, d);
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
            showToast(`記帳成功${installment > 1 ? ` (已分 ${installment} 期自動入帳)` : ''}`);
          } catch {
            showToast('儲存失敗', 'error');
          }
          updateUi({ modal: null, confirm: null, selectedTx: null });
        }
      };

      if (payload.amount >= 1000000) return confirmAction('金額高達百萬！請確認解鎖', saveActual, '確認解鎖');
      if (baseDateStr > getLocalYYYYMMDD(new Date()) && installment === 1) {
        return confirmAction('確定要記錄未來的帳務嗎？', saveActual);
      }

      const isDuplicate = data.tx.some(
        (tx) =>
          tx.amount === payload.amount &&
          tx.category === payload.category &&
          tx.date === baseDateStr &&
          tx.id !== id
      );
      if (isDuplicate && !id && installment === 1) {
        return confirmAction('今天已有一筆一模一樣的紀錄，要重複記帳嗎？', saveActual);
      }
      saveActual();
    },
    [ui.date, doAction, user, showToast, updateUi, confirmAction, data.tx]
  );

  // 批次操作處理器
  const handleBatchDelete = useCallback(
    async (ids) => {
      const ops = ids.map((id) => ({
        type: 'update',
        ref: getDocRef('shared_ledger', id),
        data: { isDeleted: true, deletedAt: serverTimestamp() }
      }));
      await commitInBatches(ops);
      showToast(`已將 ${ids.length} 筆紀錄移至垃圾桶`);
    },
    [showToast]
  );

  const handleBatchUpdateCategory = useCallback(
    async (ids, category) => {
      const ops = ids.map((id) => ({
        type: 'update',
        ref: getDocRef('shared_ledger', id),
        data: { category, updatedAt: serverTimestamp() }
      }));
      await commitInBatches(ops);
      showToast(`已更新 ${ids.length} 筆分類為「${category}」`);
    },
    [showToast]
  );

  const handleBatchAddTag = useCallback(
    async (ids, tag) => {
      const ops = ids.map((id) => ({
        type: 'update',
        ref: getDocRef('shared_ledger', id),
        data: { tags: arrayUnion(tag), updatedAt: serverTimestamp() }
      }));
      await commitInBatches(ops);
      await handleAddGlobalTag(tag);
      showToast(`已為 ${ids.length} 筆紀錄加上標籤 #${tag}`);
    },
    [handleAddGlobalTag, showToast]
  );

  // JSON 完整還原與 CSV 批次匯入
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
            ops.push({
              type: 'set',
              ref: getDocRef(colName, id),
              data: rest,
              options: { merge: true }
            });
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

  const t = useMemo(() => getTheme(ui.isDark, settings.travelMode), [ui.isDark, settings.travelMode]);
  const rootFontSize =
    settings.uiFontSize === 'sm' ? '14px' : settings.uiFontSize === 'lg' ? '18px' : '16px';

  const hour = new Date().getHours();
  const greeting = hour < 12 ? '早安' : hour < 18 ? '午安' : '晚安';

  const modalTitle =
    ui.modal === 'tx'
      ? ui.selectedTx?.id
        ? '修改紀錄'
        : '新增紀錄'
      : ui.modal === 'ai'
        ? 'AI 語音與智慧記帳'
        : ui.modal === 'summary_card'
          ? '家庭財務小結分享卡'
          : ui.modal === 'date'
            ? '選擇年份與月份'
            : ui.modal === 'fx_calc'
              ? '外匯計算機'
              : ui.modal === 'saving'
                ? '新增存錢計畫'
                : ui.modal === 'bill'
                  ? ui.selectedItem
                    ? '修改固定帳單'
                    : '新增固定帳單'
                  : ui.modal === 'account'
                    ? ui.selectedItem
                      ? '修改帳戶'
                      : '新增帳戶'
                    : ui.modal === 'note'
                      ? ui.selectedItem
                        ? '編輯記事'
                        : '新增記事'
                      : ui.modal === 'event'
                        ? '新增重要日子'
                        : ui.modal === 'goal'
                          ? '新增夢想目標'
                          : ui.modal === 'fund'
                            ? '存入夢想資金'
                            : ui.modal === 'tags'
                              ? '標籤篩選與管理'
                              : ui.modal === 'recurring'
                                ? '週期性自動記帳'
                                : ui.modal === 'settings'
                                  ? '設定與管理'
                                  : ui.modal === 'barcode'
                                    ? '發票載具'
                                    : ui.modal === 'notify'
                                      ? '推播與通知'
                                      : ui.modal === 'categories'
                                        ? '自訂分類管理'
                                        : ui.modal === 'category_budgets'
                                          ? '分類預算上限'
                                          : ui.modal === 'backup'
                                            ? '資料備份與匯入'
                                            : ui.modal === 'trash'
                                              ? '垃圾桶與還原'
                                              : '選單';

  return (
    <React.Fragment>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        :root { font-size: ${rootFontSize} !important; }
        .pb-safe { padding-bottom: calc(1.5rem + env(safe-area-inset-bottom)); }
        .pt-safe { padding-top: calc(1rem + env(safe-area-inset-top)); }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        body {
          background-color: ${
            settings.travelMode
              ? ui.isDark
                ? '#0B101E'
                : '#E0F2FE'
              : ui.isDark
                ? '#161925'
                : '#FDFBF7'
          };
          ${
            !ui.isDark && !settings.travelMode
              ? 'background-image: radial-gradient(#D6D3CD 1.5px, transparent 1.5px); background-size: 20px 20px;'
              : ''
          }
          margin: 0; padding: 0; transition: background-color 0.5s ease;
        }
        .donut-ring { stroke-linecap: round; transition: stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.5s ease; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 24px; height: 24px; border-radius: 50%; background: white; box-shadow: 0 2px 6px rgba(0,0,0,0.2); cursor: pointer; border: 2px solid ${
          ui.isDark ? '#E3B59B' : '#F5A623'
        }; margin-top: -8px; }
        input[type=range]::-webkit-slider-runnable-track { width: 100%; height: 8px; cursor: pointer; background: ${
          ui.isDark ? '#2D3348' : '#F0EBE1'
        }; border-radius: 4px; }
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
            className={`sticky top-0 px-4 sm:px-6 pt-safe pb-4 flex justify-between items-center z-30 transition-all ${
              ui.isDark
                ? 'bg-gradient-to-b from-[#161925]/95 to-[#161925]/80 border-b border-white/5 shadow-[0_4px_30px_rgba(0,0,0,0.5)]'
                : 'bg-gradient-to-b from-white/95 to-white/80 border-b border-white/50 shadow-[0_4px_30px_rgba(0,0,0,0.03)]'
            } backdrop-blur-2xl`}
          >
            {!ui.isDark && (
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#E3B59B]/30 to-transparent" />
            )}

            <div className="flex gap-2 sm:gap-3 w-28 sm:w-40 relative z-10">
              <button
                onClick={() => updateUi({ isDark: !ui.isDark })}
                aria-label="切換深淺色主題"
                className={`p-2.5 rounded-2xl border ${t.border} ${
                  ui.isDark ? 'bg-[#202536] shadow-inner' : 'bg-white shadow-sm hover:shadow-md'
                } active:scale-95 transition-all text-stone-500 hover:${t.primaryText}`}
              >
                {ui.isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button
                onClick={() => updateUi({ modal: 'settings' })}
                aria-label="系統設定"
                className={`p-2.5 rounded-2xl border ${t.border} ${
                  ui.isDark ? 'bg-[#202536] shadow-inner' : 'bg-white shadow-sm hover:shadow-md'
                } active:scale-95 transition-all text-stone-500 hover:${t.primaryText}`}
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 text-center shrink-0 relative z-10 flex flex-col items-center">
              <h1 className="text-lg sm:text-xl font-black tracking-wider flex items-center justify-center gap-1.5 drop-shadow-sm">
                <span className={`text-xs sm:text-sm font-bold ${t.textM}`}>{greeting}，</span>
                {settings.travelMode && <Plane className="w-5 h-5 text-[#0EA5E9]" />}
                Home Ledger
                {!settings.travelMode && <span className="text-rose-500 animate-pulse drop-shadow-md">♡</span>}
              </h1>
              <div className="mt-1">
                <NetworkStatusBadge
                  isOnline={isOnline}
                  hasPendingWrites={hasPendingWrites}
                  isDark={ui.isDark}
                />
              </div>
            </div>

            <div className="flex gap-2 sm:gap-3 w-28 sm:w-40 justify-end relative z-10">
              {settings.travelMode && (
                <button
                  onClick={() => updateUi({ modal: 'fx_calc' })}
                  aria-label="外匯計算機"
                  className="p-2.5 rounded-2xl border border-[#0EA5E9]/30 bg-[#0EA5E9]/10 text-[#0EA5E9] active:scale-95 shadow-sm hover:shadow-md transition-all"
                >
                  <ArrowRightLeft className="w-5 h-5" />
                </button>
              )}
              <button
                onClick={() => updateUi({ modal: 'barcode' })}
                aria-label="發票載具"
                className={`p-2.5 rounded-2xl border ${t.border} ${
                  ui.isDark ? 'bg-[#202536] shadow-inner' : 'bg-white shadow-sm hover:shadow-md'
                } active:scale-95 transition-all text-stone-500 hover:${t.primaryText}`}
              >
                <Barcode className="w-5 h-5" />
              </button>
              <button
                onClick={() => updateUi({ modal: 'notify' })}
                aria-label="通知中心"
                className={`p-2.5 rounded-2xl border ${t.border} ${
                  ui.isDark ? 'bg-[#202536] shadow-inner' : 'bg-white shadow-sm hover:shadow-md'
                } active:scale-95 transition-all relative text-stone-500 hover:${t.primaryText}`}
              >
                <Bell className="w-5 h-5" />
                {activeAlerts.length > 0 && (
                  <span
                    className={`absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 border-2 ${
                      ui.isDark ? 'border-[#202536]' : 'border-white'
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
                  hStats={hStats}
                  prevMonthStats={prevMonthStats}
                  fourSteps={fourSteps}
                  paginatedTx={paginatedTx}
                  totalFilteredCount={displayTx.length}
                  currentPage={currentPage}
                  totalPages={totalPages}
                  setCurrentPage={setCurrentPage}
                  handleOpenTx={handleOpenTx}
                  confirmDel={confirmDel}
                  onDeleteTx={(id) =>
                    updateDoc(getDocRef('shared_ledger', id), {
                      isDeleted: true,
                      deletedAt: serverTimestamp()
                    })
                  }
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
                  handleOneClickPay={handleOneClickPay}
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
                  scopedTotalAssets={
                    !ui.filterAccount || ui.filterAccount === 'all'
                      ? totalAssets
                      : accBal[ui.filterAccount] || 0
                  }
                  selectedAccountName={
                    !ui.filterAccount || ui.filterAccount === 'all'
                      ? null
                      : data.accounts.find((a) => a.id === ui.filterAccount)?.name || null
                  }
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
              <div className="absolute -top-10 left-1/2 -translate-x-1/2 z-50 group">
                <div
                  className={`absolute inset-0 rounded-full ${t.primary} opacity-30 blur-md group-hover:scale-125 transition-transform duration-500`}
                />
                <div
                  className={`absolute inset-1 rounded-full ${t.primary} opacity-40 animate-ping group-hover:animate-none duration-1000`}
                />
                <button
                  onClick={() => handleOpenTx(null)}
                  aria-label="新增記帳"
                  className={`relative h-[76px] w-[76px] ${t.primary} ${t.primaryBtnText} rounded-full flex items-center justify-center shadow-[0_10px_30px_rgba(0,0,0,0.3)] active:scale-95 transition-all border-[6px] ${
                    ui.isDark ? 'border-[#161925]' : 'border-[#FDFBF7]'
                  } hover:scale-105 z-10 overflow-hidden`}
                >
                  <div className="absolute top-0 left-0 w-full h-1/2 bg-white/20 rounded-full" />
                  <Plus className="w-10 h-10 relative z-10" strokeWidth={3} />
                </button>
              </div>

              <nav
                className={`w-full ${
                  ui.isDark ? 'bg-[#202536]/85 border-white/5' : 'bg-white/80 border-white/60'
                } backdrop-blur-2xl border px-6 py-4 flex justify-between items-center h-[76px] rounded-[2.5rem] shadow-[0_20px_40px_-10px_rgba(0,0,0,0.15)] transition-all duration-500 relative overflow-hidden`}
              >
                {!ui.isDark && (
                  <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white to-transparent opacity-80" />
                )}

                <div className="flex gap-7 sm:gap-10 relative z-10">
                  <button
                    onClick={() => updateUi({ tab: 'home' })}
                    className={`flex flex-col items-center gap-1.5 transition-all ${
                      ui.tab === 'home' ? `${t.primaryText} scale-110 drop-shadow-sm` : `${t.textM} hover:text-stone-400`
                    }`}
                  >
                    <Home className={`w-6 h-6 ${ui.tab === 'home' ? 'fill-current' : ''}`} strokeWidth={ui.tab === 'home' ? 2.5 : 2} />
                    <span className="text-[10px] font-black tracking-wider">首頁</span>
                  </button>
                  <button
                    onClick={() => updateUi({ tab: 'wallets' })}
                    className={`flex flex-col items-center gap-1.5 transition-all ${
                      ui.tab === 'wallets' ? `${t.primaryText} scale-110 drop-shadow-sm` : `${t.textM} hover:text-stone-400`
                    }`}
                  >
                    <Wallet className={`w-6 h-6 ${ui.tab === 'wallets' ? 'fill-current' : ''}`} strokeWidth={ui.tab === 'wallets' ? 2.5 : 2} />
                    <span className="text-[10px] font-black tracking-wider">帳戶</span>
                  </button>
                </div>

                <div className="w-20 shrink-0" />

                <div className="flex gap-7 sm:gap-10 relative z-10">
                  <button
                    onClick={() => updateUi({ tab: 'stats' })}
                    className={`flex flex-col items-center gap-1.5 transition-all ${
                      ui.tab === 'stats' ? `${t.primaryText} scale-110 drop-shadow-sm` : `${t.textM} hover:text-stone-400`
                    }`}
                  >
                    <PieChartIcon className={`w-6 h-6 ${ui.tab === 'stats' ? 'fill-current' : ''}`} strokeWidth={ui.tab === 'stats' ? 2.5 : 2} />
                    <span className="text-[10px] font-black tracking-wider">統計</span>
                  </button>
                  <button
                    onClick={() => updateUi({ tab: 'life' })}
                    className={`flex flex-col items-center gap-1.5 transition-all ${
                      ui.tab === 'life' ? `${t.primaryText} scale-110 drop-shadow-sm` : `${t.textM} hover:text-stone-400`
                    }`}
                  >
                    <ClipboardList className={`w-6 h-6 ${ui.tab === 'life' ? 'fill-current' : ''}`} strokeWidth={ui.tab === 'life' ? 2.5 : 2} />
                    <span className="text-[10px] font-black tracking-wider">生活</span>
                  </button>
                </div>
              </nav>
            </div>
          </div>

          {/* 彈出視窗 (Modals) Wrapper */}
          {ui.modal && (
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) updateUi({ modal: null, selectedTx: null });
              }}
              className="fixed inset-0 z-[50] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md animate-in fade-in duration-300"
            >
              <div
                className={`w-full max-w-md md:max-w-xl ${t.cardInner} rounded-t-[2.5rem] sm:rounded-[2.5rem] flex flex-col shadow-2xl overflow-hidden mt-10 sm:mt-0 h-[92vh] sm:h-auto sm:max-h-[92vh] border ${
                  ui.isDark ? 'border-white/10' : 'border-stone-200'
                }`}
              >
                <div className="flex justify-between items-center shrink-0 p-6 pb-4">
                  <h3 className="font-black text-2xl flex items-center gap-2">
                    {ui.modal === 'settings' && <Settings className={`w-6 h-6 ${t.textM}`} />}
                    {ui.modal === 'barcode' && <Barcode className={`w-6 h-6 ${t.textM}`} />}
                    {ui.modal === 'notify' && <Bell className={`w-6 h-6 ${t.textM}`} />}
                    {ui.modal === 'categories' && <List className={`w-6 h-6 ${t.textM}`} />}
                    {ui.modal === 'category_budgets' && <Target className="w-6 h-6 text-rose-500" />}
                    {ui.modal === 'backup' && <Database className="w-6 h-6 text-sky-500" />}
                    {ui.modal === 'trash' && <ArchiveRestore className={`w-6 h-6 ${t.textM}`} />}
                    {ui.modal === 'saving' && <Coins className={`w-6 h-6 ${t.textM}`} />}
                    {modalTitle}
                  </h3>
                  <button
                    onClick={() => updateUi({ modal: null, selectedTx: null })}
                    className={`p-2.5 ${t.bg} rounded-full active:scale-95 transition-colors hover:text-rose-500`}
                  >
                    <X className={`w-6 h-6 ${t.textM}`} />
                  </button>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col">
                  {ui.modal === 'tx' ? (
                    <TxForm
                      accounts={activeAccounts}
                      cats={data.categories}
                      tags={data.tags}
                      initialData={ui.selectedTx}
                      templates={data.templates}
                      settings={settings}
                      onAI={() => updateUi({ modal: 'ai' })}
                      onAddTag={handleAddGlobalTag}
                      onSaveTemplate={(tpl) =>
                        doAction(
                          () => addDoc(getCol('shared_templates'), { ...tpl, createdAt: serverTimestamp() }),
                          '範本已儲存'
                        )
                      }
                      onDeleteTemplate={(id) =>
                        confirmDel('確定要刪除範本嗎？', () => deleteDoc(getDocRef('shared_templates', id)))
                      }
                      onSave={handleTxSave}
                      onDeleteTx={(id) =>
                        confirmDel('確定要刪除這筆紀錄嗎？ (將移至垃圾桶保留 15 天)', () =>
                          updateDoc(getDocRef('shared_ledger', id), {
                            isDeleted: true,
                            deletedAt: serverTimestamp()
                          })
                        )
                      }
                      showToast={showToast}
                      t={t}
                      ui={ui}
                      mTx={mTx}
                    />
                  ) : (
                    <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-safe hide-scrollbar">
                      <Suspense fallback={<ViewLoadingFallback t={t} />}>
                      {ui.modal === 'ai' && (
                        <AIForm
                          cats={data.categories}
                          accounts={activeAccounts}
                          onBack={() => updateUi({ modal: 'tx' })}
                          onSave={handleTxSave}
                          onBatchSave={handleBatchAiSave}
                          showToast={showToast}
                          t={t}
                        />
                      )}
                      {ui.modal === 'summary_card' && (
                        <MonthlySummaryCardModal
                          periodLabel={
                            ui.statsView === 'year'
                              ? `${ui.date.getFullYear()}年 全年度`
                              : ui.statsView === 'custom'
                                ? `${ui.dateRange.start || '起'} ~ ${ui.dateRange.end || '迄'}`
                                : `${ui.date.getFullYear()}年${ui.date.getMonth() + 1}月`
                          }
                          scopeLabel={
                            !ui.filterAccount || ui.filterAccount === 'all'
                              ? null
                              : data.accounts.find((a) => a.id === ui.filterAccount)?.name || null
                          }
                          tStats={tStats}
                          prevStats={ui.statsView === 'month' ? prevMonthStats : null}
                          chartData={chartData}
                          settlement={settlement}
                          showToast={showToast}
                          t={t}
                        />
                      )}
                      {ui.modal === 'date' && (
                        <DatePickerModal
                          currentDate={ui.date}
                          onSelect={(d) => updateUi({ date: d, modal: null })}
                          t={t}
                        />
                      )}
                      {ui.modal === 'fx_calc' && (
                        <FxCalcModal currencies={settings.travelCurrencies || []} t={t} />
                      )}
                      {ui.modal === 'settings' && (
                        <SettingsForm
                          settings={settings}
                          onSave={(s) =>
                            doAction(() => setDoc(getDocRef('shared_settings', 'main'), s, { merge: true }), '設定已儲存')
                          }
                          onRecurring={() => updateUi({ modal: 'recurring' })}
                          onCategories={() => updateUi({ modal: 'categories' })}
                          onCategoryBudgets={() => updateUi({ modal: 'category_budgets' })}
                          onBackup={() => updateUi({ modal: 'backup' })}
                          onTrash={() => updateUi({ modal: 'trash' })}
                          autoUpdate={autoUpdate}
                          t={t}
                        />
                      )}
                      {ui.modal === 'category_budgets' && (
                        <CategoryBudgetModal
                          categories={data.categories}
                          categoryBudgets={settings.categoryBudgets}
                          currentMonthExpCat={hStats.expCat}
                          onSave={(categoryBudgets) =>
                            doAction(
                              () =>
                                setDoc(
                                  getDocRef('shared_settings', 'main'),
                                  { categoryBudgets },
                                  { merge: true }
                                ),
                              '分類預算已儲存'
                            )
                          }
                          onBack={() => updateUi({ modal: 'settings' })}
                          t={t}
                        />
                      )}
                      {ui.modal === 'backup' && (
                        <BackupRestoreModal
                          data={data}
                          settings={settings}
                          onRestoreJSON={handleRestoreJSON}
                          onImportCSV={handleImportCSV}
                          onBack={() => updateUi({ modal: 'settings' })}
                          showToast={showToast}
                          t={t}
                        />
                      )}
                      {ui.modal === 'trash' && (
                        <div className="space-y-4 pb-8 pt-2">
                          <button
                            onClick={() => updateUi({ modal: 'settings' })}
                            className={`text-sm font-bold ${t.textM} mb-2 flex items-center gap-1.5 hover:text-indigo-500 transition-colors`}
                          >
                            <ChevronLeft className="w-4 h-4" /> 返回設定
                          </button>
                          <p className={`text-xs font-bold ${t.textM} mb-4 bg-black/5 dark:bg-white/5 p-3 rounded-xl`}>
                            💡 垃圾桶內的紀錄會保留 15 天，系統將自動永久清除過期資料。
                          </p>
                          {data.trash && data.trash.length === 0 ? (
                            <div className={`text-center py-16 text-sm font-bold ${t.textM} bg-stone-50 dark:bg-[#161925]/50 rounded-2xl`}>
                              垃圾桶內目前沒有任何紀錄
                            </div>
                          ) : (
                            data.trash?.map((tx) => (
                              <div
                                key={tx.id}
                                className={`p-4 rounded-2xl border ${t.border} ${t.bg} shadow-sm flex items-center justify-between`}
                              >
                                <div className="truncate pr-4">
                                  <p className={`font-bold text-base truncate ${t.text}`}>
                                    {tx.category} <span className={`text-xs ${t.textM} ml-1`}>${tx.amount}</span>
                                  </p>
                                  <p className={`text-xs font-bold ${t.textM} truncate mt-1`}>
                                    {tx.date} {tx.note && `· ${tx.note}`}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    onClick={() =>
                                      doAction(
                                        () =>
                                          updateDoc(getDocRef('shared_ledger', tx.id), {
                                            isDeleted: false,
                                            deletedAt: null
                                          }),
                                        '已復原紀錄'
                                      )
                                    }
                                    className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 hover:bg-emerald-100 active:scale-95 transition-all"
                                    title="復原"
                                  >
                                    <ArchiveRestore className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() =>
                                      confirmDel('確定要永久刪除這筆紀錄嗎？(無法復原)', () =>
                                        deleteDoc(getDocRef('shared_ledger', tx.id))
                                      )
                                    }
                                    className="p-2 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-500 hover:bg-red-100 active:scale-95 transition-all"
                                    title="永久刪除"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                      {ui.modal === 'categories' && (
                        <CategoryForm
                          categories={data.categories}
                          onSave={(cats) =>
                            doAction(() => setDoc(getDocRef('shared_settings', 'categories'), cats), '分類已儲存')
                          }
                          onBack={() => updateUi({ modal: 'settings' })}
                          t={t}
                        />
                      )}
                      {ui.modal === 'recurring' && (
                        <RecurringForm
                          rules={data.recurringRules}
                          accounts={activeAccounts}
                          cats={data.categories}
                          onSave={(r) =>
                            doAction(() => addDoc(getCol('recurring_rules'), r), '自動記帳規則已建立')
                          }
                          onUpdate={(id, payload) =>
                            doAction(() => updateDoc(getDocRef('recurring_rules', id), payload), '規則已更新')
                          }
                          onTogglePause={(id, isPaused) =>
                            updateDoc(getDocRef('recurring_rules', id), { isPaused }).then(() =>
                              showToast(isPaused ? '已暫停自動記帳規則' : '已恢復自動記帳規則')
                            )
                          }
                          onDelete={(id) =>
                            confirmDel('刪除此規則？', () => deleteDoc(getDocRef('recurring_rules', id)))
                          }
                          onBack={() => updateUi({ modal: 'settings' })}
                          t={t}
                          ui={ui}
                        />
                      )}
                      {ui.modal === 'barcode' && (
                        <BarcodeForm
                          codes={{ h: settings.husbandBarcode, w: settings.wifeBarcode }}
                          onSave={(h, w) =>
                            doAction(
                              () =>
                                setDoc(
                                  getDocRef('shared_settings', 'main'),
                                  { husbandBarcode: h, wifeBarcode: w },
                                  { merge: true }
                                ),
                              '載具已儲存'
                            )
                          }
                          t={t}
                        />
                      )}
                      {ui.modal === 'notify' && (
                        <div className="space-y-4 pb-8">
                          {activeAlerts.length === 0 ? (
                            <div className={`flex flex-col items-center justify-center py-16 text-center ${t.textM}`}>
                              <Bell className="w-16 h-16 mb-4 opacity-50" />
                              <span className="font-bold text-lg">目前沒有任何新通知 🎉</span>
                            </div>
                          ) : (
                            activeAlerts.map((a) => (
                              <div
                                key={a.id}
                                onClick={() => {
                                  if (a.tx) return handleOpenTx(a.tx);
                                  if (a.targetTab)
                                    updateUi({
                                      tab: a.targetTab,
                                      subTab: a.targetSubTab || ui.subTab,
                                      modal: null
                                    });
                                }}
                                className={`flex items-start gap-4 p-5 rounded-3xl border ${t.border} ${t.bg} relative shadow-sm transition-all hover:shadow-md cursor-pointer`}
                              >
                                <div className={`w-14 h-14 rounded-full ${t.cardInner} flex items-center justify-center text-3xl shadow-inner shrink-0`}>
                                  {a.icon}
                                </div>
                                <div className="flex-1 pr-6">
                                  <h4 className="font-extrabold text-lg mb-1">{a.title}</h4>
                                  <p className={`text-sm font-bold ${t.textM}`}>{a.desc}</p>
                                  {a.action === 'do_bill' && a.bill && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOneClickPay(a.bill);
                                      }}
                                      className="mt-3 w-full py-2 bg-rose-500/10 text-rose-500 rounded-xl font-bold hover:bg-rose-500/20 active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5 border border-rose-500/20"
                                    >
                                      🧾 一鍵繳費並寫入帳本
                                    </button>
                                  )}
                                  {a.action === 'do_saving' && a.saving && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOneClickSaving(a.saving);
                                      }}
                                      className="mt-3 w-full py-2 bg-indigo-500/10 text-indigo-500 rounded-xl font-bold hover:bg-indigo-500/20 active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5 border border-indigo-500/20"
                                    >
                                      💰 一鍵執行並標記已存
                                    </button>
                                  )}
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDismissedAlerts((prev) => [...prev, a.id]);
                                  }}
                                  className="absolute top-5 right-5 text-stone-400 hover:text-rose-500 active:scale-95 transition-colors"
                                >
                                  <X className="w-5 h-5" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                      {ui.modal === 'account' && (
                        <AccForm
                          initialData={ui.selectedItem}
                          currentBalance={ui.selectedItem ? accBal[ui.selectedItem.id] || 0 : 0}
                          onSave={(d) => {
                            const { id, targetBalance, ...payload } = d;
                            if (id) {
                              const curBal = accBal[id] || 0;
                              const diff =
                                targetBalance !== null && targetBalance !== undefined
                                  ? targetBalance - curBal
                                  : 0;
                              doAction(async () => {
                                await updateDoc(getDocRef('shared_accounts', id), payload);
                                if (Math.abs(diff) > 0) {
                                  const today = new Date();
                                  await addDoc(getCol('shared_ledger'), {
                                    type: diff > 0 ? 'income' : 'expense',
                                    category: '其他',
                                    accountId: id,
                                    amount: Math.abs(diff),
                                    note: '餘額校正',
                                    date: getLocalYYYYMMDD(today),
                                    month: getLocalYYYYMM(today),
                                    recordTime: getLocalHHmm(today),
                                    payer: payload.type || 'joint',
                                    split: 'none',
                                    tags: ['餘額校正'],
                                    createdAt: serverTimestamp(),
                                    createdBy: user ? user.uid : 'unknown'
                                  });
                                }
                              }, diff !== 0 ? '帳戶已修改並完成餘額校正' : '帳戶已修改');
                            } else {
                              doAction(
                                () =>
                                  addDoc(getCol('shared_accounts'), {
                                    ...payload,
                                    createdAt: serverTimestamp(),
                                    isArchived: false
                                  }),
                                '帳戶已建立'
                              );
                            }
                          }}
                          t={t}
                        />
                      )}
                      {ui.modal === 'bill' && (
                        <BillForm
                          accounts={activeAccounts}
                          initialData={ui.selectedItem}
                          onSave={(d) => {
                            const { id, ...payload } = d;
                            if (id) doAction(() => updateDoc(getDocRef('shared_bills', id), payload), '帳單已修改');
                            else
                              doAction(
                                () =>
                                  addDoc(getCol('shared_bills'), {
                                    ...payload,
                                    isPaid: false,
                                    createdAt: serverTimestamp()
                                  }),
                                '帳單建立'
                              );
                          }}
                          t={t}
                        />
                      )}
                      {ui.modal === 'saving' && (
                        <SavingForm
                          accounts={activeAccounts}
                          onSave={(d) =>
                            doAction(
                              () =>
                                addDoc(getCol('shared_savings'), {
                                  ...d,
                                  isSaved: false,
                                  createdAt: serverTimestamp()
                                }),
                              '存錢計畫建立'
                            )
                          }
                          t={t}
                        />
                      )}
                      {ui.modal === 'note' && (
                        <NoteForm
                          data={ui.selectedItem}
                          onSave={(d) => {
                            const { id, ...payload } = d;
                            payload.updatedAt = serverTimestamp();
                            Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);
                            if (id) doAction(() => updateDoc(getDocRef('shared_notes', id), payload), '修改成功');
                            else {
                              payload.createdAt = serverTimestamp();
                              doAction(() => addDoc(getCol('shared_notes'), payload), '新增成功');
                            }
                          }}
                          onDelete={(id) =>
                            confirmDel('刪除筆記？', () => deleteDoc(getDocRef('shared_notes', id)))
                          }
                          t={t}
                        />
                      )}
                      {ui.modal === 'event' && (
                        <EventForm
                          onSave={(d) =>
                            doAction(() => addDoc(getCol('shared_events'), { ...d, createdAt: serverTimestamp() }), '建立成功')
                          }
                          t={t}
                        />
                      )}
                      {ui.modal === 'goal' && (
                        <GoalForm
                          onSave={(d) =>
                            doAction(
                              () =>
                                addDoc(getCol('shared_goals'), {
                                  ...d,
                                  currentAmount: 0,
                                  createdAt: serverTimestamp()
                                }),
                              '目標建立'
                            )
                          }
                          t={t}
                        />
                      )}
                      {ui.modal === 'fund' && (
                        <FundForm
                          goal={ui.selectedItem}
                          onSave={(amt) =>
                            doAction(
                              () =>
                                updateDoc(getDocRef('shared_goals', ui.selectedItem.id), {
                                  currentAmount: ui.selectedItem.currentAmount + amt
                                }),
                              '存入成功'
                            )
                          }
                          t={t}
                        />
                      )}
                      {ui.modal === 'tags' && (
                        <div className="space-y-5 pb-8 pt-2">
                          <div className="flex justify-between items-center px-1 mb-4">
                            <span className={`font-bold text-sm ${t.text}`}>管理與篩選標籤</span>
                            <div className="flex items-center gap-1.5">
                              <span className={`text-xs ${t.textM}`}>管理模式</span>
                              <ToggleSwitch
                                checked={ui.isManageTags}
                                onChange={(v) => updateUi({ isManageTags: v })}
                                isDark={ui.isDark}
                              />
                            </div>
                          </div>

                          <div
                            className={`flex items-center gap-2 p-1.5 rounded-[1.25rem] ${t.bg} border ${t.border} shadow-inner focus-within:ring-2 ${t.ring} transition-all mb-4`}
                          >
                            <Tag className={`w-5 h-5 ml-3 ${t.textM}`} />
                            <input
                              value={newGlobalTag}
                              onChange={(e) => setNewGlobalTag(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && newGlobalTag.trim()) {
                                  handleAddGlobalTag(newGlobalTag);
                                  setNewGlobalTag('');
                                }
                              }}
                              placeholder="輸入新標籤..."
                              className={`flex-1 bg-transparent px-2 py-3 outline-none font-bold text-base ${t.text}`}
                            />
                            <button
                              onClick={() => {
                                handleAddGlobalTag(newGlobalTag);
                                setNewGlobalTag('');
                              }}
                              disabled={!newGlobalTag.trim()}
                              className={`px-5 py-3 rounded-xl ${t.primary} ${t.primaryBtnText} font-bold text-sm shadow-md active:scale-95 disabled:opacity-50 transition-all`}
                            >
                              新增
                            </button>
                          </div>

                          {data.tags.length === 0 ? (
                            <div className={`text-center py-10 text-sm font-bold ${t.textM} bg-stone-50 dark:bg-[#161925]/50 rounded-2xl`}>
                              尚無建立任何標籤
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-3">
                              {data.tags.map((tag) => (
                                <div key={tag} className="relative group">
                                  <button
                                    onClick={() =>
                                      !ui.isManageTags &&
                                      updateUi({
                                        filterTags: ui.filterTags.includes(tag)
                                          ? ui.filterTags.filter((x) => x !== tag)
                                          : [...ui.filterTags, tag]
                                      })
                                    }
                                    className={`px-5 py-2.5 rounded-full text-sm font-bold border transition-all ${
                                      ui.isManageTags
                                        ? `${t.bg} ${t.border} pr-10 opacity-70 cursor-default`
                                        : ui.filterTags.includes(tag)
                                          ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                                          : `${t.bg} ${t.border} hover:shadow-md`
                                    }`}
                                  >
                                    #{tag}
                                  </button>
                                  {ui.isManageTags && (
                                    <button
                                      onClick={() => handleDeleteGlobalTag(tag)}
                                      className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-red-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-full transition-colors"
                                    >
                                      <X size={16} strokeWidth={3} />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                          {!ui.isManageTags && (
                            <button
                              onClick={() => updateUi({ filterTags: [], modal: null })}
                              className={`w-full py-4 mt-4 rounded-[1.25rem] font-bold text-lg ${t.bg} border ${t.border} active:scale-95 transition-all hover:brightness-95`}
                            >
                              清除篩選並關閉
                            </button>
                          )}
                        </div>
                      )}
                      </Suspense>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </React.Fragment>
  );
}
