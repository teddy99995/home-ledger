import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Plus, X, Trash2, Sparkles, ChevronLeft, ChevronRight, Target, Coins, 
  PieChart as PieChartIcon, ArrowRightLeft, Home, Search, Settings, CheckCircle2, AlertTriangle,
  Barcode, Camera, ClipboardList, StickyNote, Edit3, CalendarHeart, Mic, MicOff,
  Wallet, CalendarClock, Check, ShoppingCart, DownloadCloud, ChevronDown, ChevronUp, Moon, Sun, Filter, Wand2, Bell, Repeat, Loader2, Save, Plane, ArrowRight, Tag, ReceiptText, Keyboard, Calendar, TrendingUp, TrendingDown, Globe, Lock, Archive, ArchiveRestore, List, RefreshCw
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
// 🌟 已更新為最新版 Firebase Firestore API
import { 
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, addDoc, onSnapshot, serverTimestamp, doc, 
  deleteDoc, updateDoc, setDoc, arrayUnion
} from 'firebase/firestore';

// ==========================================
// 1. 核心設定與資料庫初始化 (加入離線記帳支援)
// ==========================================
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: "our-home-ledger-2254a.firebaseapp.com",
  projectId: "our-home-ledger-2254a",
  storageBucket: "our-home-ledger-2254a.firebasestorage.app",
  messagingSenderId: "862648863577",
  appId: "1:862648863577:web:c72fe356874881ce429a48"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// 🌟 啟動無縫離線記帳模式 (Firebase 最新標準寫法，完美支援多開分頁與快取)
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

// 🔑 Gemini API Key (依使用者需求還原環境變數設定)
const apiKey = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) || 
               (typeof process !== 'undefined' && process.env?.REACT_APP_GEMINI_API_KEY) || 
               ""; 

// 全球常用貨幣與國家對照表
const POPULAR_CURRENCIES = [
  { code: 'JPY', name: '日本' }, { code: 'USD', name: '美國' }, { code: 'EUR', name: '歐洲' },
  { code: 'KRW', name: '韓國' }, { code: 'HKD', name: '香港' }, { code: 'THB', name: '泰國' },
  { code: 'GBP', name: '英國' }, { code: 'AUD', name: '澳洲' }, { code: 'CNY', name: '中國' },
  { code: 'SGD', name: '新加坡' }, { code: 'MYR', name: '馬來西亞' }, { code: 'VND', name: '越南' },
  { code: 'AED', name: '阿聯酋' }, { code: 'EGP', name: '埃及' } // 新增埃及
];

const getCurrencyName = (code) => POPULAR_CURRENCIES.find(c => c.code === code)?.name || code;
const getCurrencyLabel = (code) => {
  if (code === 'TWD') return '台灣 (TWD)';
  const name = getCurrencyName(code);
  return name && name !== code ? `${name} (${code})` : code;
};

// 🌟 預設家庭帳本分類設定
const DEFAULT_CATEGORIES = {
  expense: [
    { name: '餐飲', icon: '🍽️', color: '#D4A373' }, { name: '飲料', icon: '🧋', color: '#E9C46A' }, 
    { name: '購物', icon: '🛍️', color: '#F4A261' }, { name: '電話費', icon: '📱', color: '#2A9D8F' }, 
    { name: '居家', icon: '🏠', color: '#CCD5AE' }, { name: '娛樂', icon: '🍿', color: '#E76F51' },
    { name: '交通', icon: '🚗', color: '#A3B18A' }, { name: '教育', icon: '📚', color: '#264653' }, 
    { name: '醫療', icon: '💊', color: '#E07A5F' }, { name: '其他', icon: '✨', color: '#EAE0D5' }
  ],
  income: [ 
    { name: '薪資', icon: '💰', color: '#A3B18A' },  { name: '投資', icon: '📈', color: '#D4A373' }, { name: '獎金', icon: '🎁', color: '#F4A261' }, 
    { name: '其他', icon: '✨', color: '#EAE0D5' } 
  ]
};

const getLocalYYYYMM = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const getLocalYYYYMMDD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const getLocalHHmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const calculateDaysDiff = (target) => Math.ceil((new Date(target).setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 86400000);
// 🛡️ 純安全四則運算解析器（完全取代 new Function / eval，支援加減乘除與括號）
const safeEvaluateMath = (str) => {
  if (!str) return '';
  const cleaned = String(str).replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!/^[0-9+\-*/.()]+$/.test(cleaned)) return String(str);
  try {
    const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/()])/g);
    if (!tokens) return String(str);
    let pos = 0;

    const parseExpr = () => {
      let val = parseTerm();
      while (tokens[pos] === '+' || tokens[pos] === '-') {
        const op = tokens[pos++];
        const right = parseTerm();
        val = op === '+' ? val + right : val - right;
      }
      return val;
    };

    const parseTerm = () => {
      let val = parseFactor();
      while (tokens[pos] === '*' || tokens[pos] === '/') {
        const op = tokens[pos++];
        const right = parseFactor();
        if (op === '/' && right === 0) return NaN;
        val = op === '*' ? val * right : val / right;
      }
      return val;
    };

    const parseFactor = () => {
      if (tokens[pos] === '+') { pos++; return parseFactor(); }
      if (tokens[pos] === '-') { pos++; return -parseFactor(); }
      if (tokens[pos] === '(') {
        pos++;
        const val = parseExpr();
        if (tokens[pos] === ')') pos++;
        return val;
      }
      const num = parseFloat(tokens[pos++]);
      return Number.isNaN(num) ? NaN : num;
    };

    const result = parseExpr();
    if (pos !== tokens.length || Number.isNaN(result) || !Number.isFinite(result)) return String(str);
    return String(Math.round(result * 100) / 100);
  } catch {
    return String(str);
  }
};

const isCanvas = typeof __app_id !== 'undefined';
const safeAppId = isCanvas ? String(__app_id) : ''; 

const getCol = (colName) => {
  return isCanvas 
    ? collection(db, 'artifacts', safeAppId, 'public', 'data', String(colName))
    : collection(db, String(colName)); 
};

const getDocRef = (colName, docId) => {
  if (!docId) throw new Error("無效的資料 ID");
  return isCanvas
    ? doc(db, 'artifacts', safeAppId, 'public', 'data', String(colName), String(docId))
    : doc(db, String(colName), String(docId)); 
};

const fetchWithBackoff = async (url, options, retries = 3) => {
  const delays = [1000, 2000, 4000];
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, options);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP error! status: ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise(r => setTimeout(r, delays[i]));
    }
  }
};

const ToggleSwitch = ({ checked, onChange, isDark, activeClass = 'bg-[#0EA5E9]' }) => (
  <div 
    onClick={() => onChange(!checked)} 
    className={`w-14 h-8 rounded-full cursor-pointer relative transition-all duration-300 ease-in-out shadow-inner ${checked ? activeClass : (isDark ? 'bg-black/40' : 'bg-stone-300')}`}
  >
    <div className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-300 ease-in-out ${checked ? 'translate-x-6' : 'translate-x-0'}`} />
  </div>
);

const ArrowDownIconSVG = ({className}) => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 5v14M19 12l-7 7-7-7"/></svg>;

// 🌟 年度趨勢折線圖組件
const LineChart = ({ data, t }) => {
  if (!data || data.length === 0) return null;
  const maxVal = Math.max(...data.map(d => Math.max(d.inc, d.exp, 1)));
  const h = 180, w = 320, pad = 25;
  const pointsInc = data.map((d, i) => `${pad + (i * (w - 2 * pad)) / 11},${h - pad - (d.inc / maxVal) * (h - 2 * pad)}`).join(' ');
  const pointsExp = data.map((d, i) => `${pad + (i * (w - 2 * pad)) / 11},${h - pad - (d.exp / maxVal) * (h - 2 * pad)}`).join(' ');
  
  return (
    <div className={`w-full overflow-x-auto hide-scrollbar ${t.cardInner} rounded-3xl p-5 border ${t.border} shadow-sm`}>
      <h4 className={`font-bold text-sm mb-3 flex items-center gap-2 ${t.text}`}><TrendingUp className="w-5 h-5 text-emerald-500"/>年度收支趨勢</h4>
      <div className="flex gap-4 mb-4 justify-center text-xs font-bold">
        <span className="flex items-center gap-1.5 text-emerald-500"><div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm"></div>收入</span>
        <span className="flex items-center gap-1.5 text-rose-500"><div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm"></div>支出</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible drop-shadow-sm">
        <line x1={pad} y1={h-pad} x2={w-pad} y2={h-pad} stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
        <line x1={pad} y1={pad} x2={w-pad} y2={pad} stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
        <polyline points={pointsInc} fill="none" stroke="#10B981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="drop-shadow-md animate-in fade-in duration-1000" />
        <polyline points={pointsExp} fill="none" stroke="#F43F5E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="drop-shadow-md animate-in fade-in duration-1000 delay-150" />
        {data.map((d, i) => {
           const cx = pad + (i * (w - 2 * pad)) / 11;
           return (
             <g key={i}>
                <circle cx={cx} cy={h - pad - (d.inc / maxVal) * (h - 2 * pad)} r="4" fill="#10B981" stroke={t.bg.includes('16') || t.bg.includes('0B') ? "#202536" : "#FFF"} strokeWidth="2" />
                <circle cx={cx} cy={h - pad - (d.exp / maxVal) * (h - 2 * pad)} r="4" fill="#F43F5E" stroke={t.bg.includes('16') || t.bg.includes('0B') ? "#202536" : "#FFF"} strokeWidth="2" />
                <text x={cx} y={h - 5} fontSize="10" fill="currentColor" opacity="0.5" textAnchor="middle" fontWeight="bold">{d.month}</text>
             </g>
           );
        })}
      </svg>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState(null);
  const [data, setData] = useState({ 
    tx: [], trash: [], accounts: [], bills: [], savings: [], notes: [], shopping: [], goals: [], events: [], tags: [], recurringRules: [], templates: [], categories: DEFAULT_CATEGORIES 
  });
  
  const [settings, setSettings] = useState({ 
    monthlyBudget: 50000, husbandBarcode: '', wifeBarcode: '',
    enableRollover: true, notifyLargeExpense: true, largeExpenseThreshold: 3000, 
    notifyBillDue: true, notifyEvents: true, notifyAdvanceDays: 3,
    travelMode: false, travelCurrencies: [], travelStartDate: '', travelEndDate: '', 
    uiFontSize: 'md' 
  });
  
  const [ui, setUi] = useState(() => {
    // 日夜記憶存在本機 (讓老公深色、老婆淺色彼此不干擾)
    const savedIsDark = localStorage.getItem('homeLedgerTheme') === 'dark';
    return {
      date: new Date(), dateRange: { start: '', end: '' },
      tab: 'home', subTab: 'bills', statsView: 'month', chartView: 'expense', modal: null, search: '', filterTags: [], filterAccount: localStorage.getItem('homeLedgerDefaultAccount') || 'all',
      isDark: savedIsDark, confirm: null, selectedItem: null, toast: null, selectedTx: null, isManageTags: false, filterStartDate: '', filterEndDate: '', filterCurrency: 'all', expandedCat: null
    };
  });

  // 🌟 分頁功能狀態
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 15;
  const [newGlobalTag, setNewGlobalTag] = useState(''); 
  
  const [dismissedAlerts, setDismissedAlerts] = useState([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const processedRecurring = useRef(false);

  const updateUi = (updates) => {
    setUi(prev => {
      const next = { ...prev, ...updates };
      if (updates.hasOwnProperty('isDark')) {
        localStorage.setItem('homeLedgerTheme', updates.isDark ? 'dark' : 'light');
      }
      // 👇 自動記住這台手機最後選的帳戶
      if (updates.hasOwnProperty('filterAccount')) {
        localStorage.setItem('homeLedgerDefaultAccount', updates.filterAccount);
      }
      return next;
    });
  };
  
  const showToast = (msg, type = 'success') => { 
    updateUi({ toast: { msg, type } }); 
    setTimeout(() => updateUi({ toast: null }), 3000); 
  };

  // 🌟 PWA App 背景偵測新版並安全自動重整機制
  const [hasPendingUpdate, setHasPendingUpdate] = useState(false);
  const activeModalRef = useRef(ui.modal);
  useEffect(() => {
    if (hasPendingUpdate && !ui.modal && !ui.confirm) {
      localStorage.setItem('app_updated_flag', 'true');
      window.location.reload();
    }
  }, [hasPendingUpdate, ui.modal, ui.confirm]);
  useEffect(() => { activeModalRef.current = ui.modal; }, [ui.modal]);

  useEffect(() => {
    if (localStorage.getItem('app_updated_flag')) {
      setTimeout(() => showToast("🎉 系統已成功更新至最新版本！"), 800);
      localStorage.removeItem('app_updated_flag');
    }

    if (!('serviceWorker' in navigator)) return;

    let isReloading = false;

    const executeReload = () => {
      if (isReloading) return;
      isReloading = true;
      localStorage.setItem('app_updated_flag', 'true');
      window.location.reload();
    };

    const triggerSafeReload = () => {
      if (activeModalRef.current) {
        setHasPendingUpdate(true);
      } else {
        executeReload();
      }
    };

    const activateWaitingWorker = (reg) => {
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', triggerSafeReload);

    const checkUpdate = async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) return;

        // 若已有下載好在排隊的新版，直接喚醒接管
        activateWaitingWorker(reg);

        // 監聽新版本下載完成狀態
        reg.addEventListener('updatefound', () => {
          const installingWorker = reg.installing;
          if (!installingWorker) return;
          installingWorker.addEventListener('statechange', () => {
            if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
              activateWaitingWorker(reg);
            }
          });
        });

        await reg.update();
        activateWaitingWorker(reg);
      } catch (e) {
        console.warn("自動更新檢查失敗:", e);
      }
    };

    checkUpdate();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkUpdate();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 每 15 分鐘背景檢查一次，若發現新版且目前沒在開 Modal/表單就自動重整
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') {
        checkUpdate();
      }
    }, 15 * 60 * 1000);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      navigator.serviceWorker.removeEventListener('controllerchange', triggerSafeReload);
    };
  }, []);

  // 🌟 Firebase 匿名登入（有登入 user 才會啟動 Firestore 資料監聽）
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        showToast("登入失敗，請檢查網路", "error");
      }
    };
    initAuth();
    return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubs = [
      onSnapshot(getCol('shared_savings'), snap => {
        setData(p => ({ ...p, savings: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.dueDate - b.dueDate) }))
      }),
      onSnapshot(getCol('shared_accounts'), snap => {
        if (snap.empty) {
          const defaults = [
            { id: 'acc_joint', name: '共同帳戶', type: 'joint', icon: '🏦', isArchived: false }, 
            { id: 'acc_h', name: '老公帳戶', type: 'husband', icon: '👨', isArchived: false }, 
            { id: 'acc_w', name: '老婆帳戶', type: 'wife', icon: '👩', isArchived: false }
          ];
          defaults.forEach(d => setDoc(getDocRef('shared_accounts', d.id), { ...d, createdAt: serverTimestamp() }));
        } else {
          setData(prev => ({ ...prev, accounts: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.createdAt?.toMillis() - b.createdAt?.toMillis()) }));
        }
      }),
      onSnapshot(getDocRef('shared_settings', 'categories'), doc => {
        if (doc.exists()) setData(prev => ({ ...prev, categories: doc.data() }));
        else { setDoc(getDocRef('shared_settings', 'categories'), DEFAULT_CATEGORIES); setData(prev => ({ ...prev, categories: DEFAULT_CATEGORIES })); }
      }),
      onSnapshot(getDocRef('shared_settings', 'main'), doc => { 
        if (doc.exists()) {
          const d = doc.data();
          if (!d.travelCurrencies && d.travelCurrency) d.travelCurrencies = [{code: d.travelCurrency, rate: d.travelRate || 1}];
          setSettings(prev => ({ ...prev, ...d })); 
        }
      }),
      onSnapshot(getDocRef('shared_tags', 'main'), doc => {
        setData(prev => ({ ...prev, tags: doc.exists() ? doc.data().tags : [] }))
      }),
      onSnapshot(getCol('recurring_rules'), snap => {
        setData(prev => ({ ...prev, recurringRules: snap.docs.map(d => ({ id: d.id, ...d.data() })) }))
      }),
      onSnapshot(getCol('shared_templates'), snap => {
        setData(prev => ({ ...prev, templates: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis()) }))
      }),
      onSnapshot(getCol('shared_ledger'), snap => {
        // 🌟 區分正常資料與垃圾桶 (Soft Delete) 資料
        const allTxs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        const activeTxs = allTxs.filter(t => !t.isDeleted).sort((a, b) => {
          const dateA = a.date || ''; const dateB = b.date || '';
          if (dateA !== dateB) return dateB.localeCompare(dateA);
          const timeA = a.recordTime || ''; const timeB = b.recordTime || '';
          if (timeA !== timeB) return timeB.localeCompare(timeA);
          return b.createdAt?.toMillis() - a.createdAt?.toMillis();
        });
        const trashedTxs = allTxs.filter(t => t.isDeleted).sort((a, b) => b.deletedAt?.toMillis() - a.deletedAt?.toMillis());
        setData(p => ({ ...p, tx: activeTxs, trash: trashedTxs }));
      }),
      onSnapshot(getCol('shared_bills'), snap => {
        setData(p => ({ ...p, bills: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.dueDate - b.dueDate) }))
      }),
      onSnapshot(getCol('shared_notes'), snap => {
        setData(p => ({ ...p, notes: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.updatedAt?.toMillis() - a.updatedAt?.toMillis()) }))
      }),
      onSnapshot(getCol('shared_shopping'), snap => {
        setData(p => ({ ...p, shopping: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.completed === b.completed ? (b.createdAt?.toMillis() - a.createdAt?.toMillis()) : (a.completed ? 1 : -1)) }))
      }),
      onSnapshot(getCol('shared_goals'), snap => {
        setData(p => ({ ...p, goals: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.createdAt?.toMillis() - b.createdAt?.toMillis()) }))
      }),
      onSnapshot(getCol('shared_events'), snap => {
        setData(p => ({ ...p, events: snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => calculateDaysDiff(a.date) - calculateDaysDiff(b.date)) }))
      })
    ];
    return () => unsubs.forEach(u => u());
  }, [user]);

  // 🌟 後悔藥垃圾桶自動清理機制 (超過 15 天永久刪除)
  useEffect(() => {
    if (!data.trash || data.trash.length === 0) return;
    const now = new Date();
    data.trash.forEach(tx => {
        if (tx.deletedAt) {
            const delTime = tx.deletedAt.toDate ? tx.deletedAt.toDate() : new Date(tx.deletedAt);
            const diffDays = (now - delTime) / (1000 * 60 * 60 * 24);
            if (diffDays >= 15) {
                deleteDoc(getDocRef('shared_ledger', tx.id));
            }
        }
    });
  }, [data.trash]);

  // 🌟 跨月自動重置固定帳單 (支援提前繳費防護)
  useEffect(() => {
    if (!user || (!data.bills.length && !data.savings.length)) return;
    
    const currentMonth = getLocalYYYYMM(new Date());
    
    const checkAndReset = async () => {
      const updates = [];

      data.bills.forEach((bill) => {
        // 🌟 核心修改：只有當「最後繳款月份 < 當前月份」時才重置。若提前繳了下個月(未來)，則絕對不重置！
        if (bill.isPaid && (!bill.lastPaidMonth || bill.lastPaidMonth < currentMonth)) {
          updates.push(updateDoc(getDocRef('shared_bills', bill.id), { isPaid: false }).catch(e => console.error(e)));
        }
      });
      
      data.savings.forEach((saving) => {
        if (saving.isSaved && (!saving.lastSavedMonth || saving.lastSavedMonth < currentMonth)) {
          updates.push(updateDoc(getDocRef('shared_savings', saving.id), { isSaved: false }).catch(e => console.error(e)));
        }
      });

      if (updates.length > 0) await Promise.all(updates);
    };

    checkAndReset();
  }, [user, data.bills, data.savings]);

  useEffect(() => {
    if (!user || data.recurringRules.length === 0 || processedRecurring.current) return;
    const processRules = async () => {
      const today = new Date(); 
      today.setHours(0, 0, 0, 0);
      let processedCount = 0;

      for (const rule of data.recurringRules) {
        if (!rule.nextDueDate) continue;
        const dueDate = rule.nextDueDate.toDate(); 
        dueDate.setHours(0, 0, 0, 0);

        if (dueDate <= today) {
          const newTx = { 
            ...rule.txData, 
            date: getLocalYYYYMMDD(dueDate), 
            month: getLocalYYYYMM(dueDate), 
            recordTime: "08:00", 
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
  }, [user, data.recurringRules]);

  // 🌟 鎖定背景滾動 (避免 Modal 開啟時，背後的首頁跟著滑動)
  useEffect(() => {
    if (ui.modal || ui.confirm) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [ui.modal, ui.confirm]);

// 🌟 重設分頁器
  useEffect(() => {
    setCurrentPage(1);
  }, [ui.search, ui.filterTags, ui.filterAccount, ui.date, ui.dateRange, ui.statsView, ui.tab, settings.travelMode, settings.travelStartDate, settings.travelEndDate, ui.searchDateStart, ui.searchDateEnd, ui.filterCurrency]);

  const activeAccounts = useMemo(() => data.accounts.filter(a => !a.isArchived), [data.accounts]);

  const cMonth = getLocalYYYYMM(ui.date);
  const cYear = String(ui.date.getFullYear());
  
  // 🌟 終極旅行過濾器：只要旅行模式開著，強制鎖定區段內的記帳明細！
  const travelTxs = useMemo(() => {
    if (!settings.travelMode) return null;
    
    // 🚀 效能修復：如果還沒設定旅行日期，預設只抓「當月」資料，避免載入歷史全庫導致卡頓！
    if (!settings.travelStartDate && !settings.travelEndDate) {
      return data.tx.filter(t => t.month === cMonth);
    }
    
    return data.tx.filter(t => {
      const ds = !settings.travelStartDate || t.date >= settings.travelStartDate;
      const de = !settings.travelEndDate || t.date <= settings.travelEndDate;
      return ds && de;
    });
  }, [data.tx, settings.travelMode, settings.travelStartDate, settings.travelEndDate, cMonth]);

  // 🌟 判斷是否正在搜尋 (輸入關鍵字、標籤、或選擇搜尋日期區間)
  const isSearching = Boolean(ui.search || ui.filterTags.length > 0 || ui.searchDateStart || ui.searchDateEnd);

  // 🌟 mTx 永遠穩定代表「當月」或「旅行區間」，不受搜尋框影響
  const mTx = useMemo(() => {
    if (settings.travelMode && travelTxs) return travelTxs;
    return data.tx.filter(t => t.month === cMonth);
  }, [data.tx, cMonth, travelTxs, settings.travelMode]);

  const yTx = useMemo(() => data.tx.filter(t => t.date.startsWith(cYear)), [data.tx, cYear]);
  const cTx = useMemo(() => {
      if (!ui.dateRange.start || !ui.dateRange.end) return [];
      return data.tx.filter(t => t.date >= ui.dateRange.start && t.date <= ui.dateRange.end);
  }, [data.tx, ui.dateRange]);
  
  const baseTxs = ui.tab === 'stats' ? (ui.statsView === 'month' ? mTx : ui.statsView === 'year' ? yTx : cTx) : mTx;

  // 🌟 統一判斷是否為外幣交易 (優先讀取結構化欄位，並相容舊資料備註正則)
  const isForeignTx = (tx) => Boolean(tx.foreignCurrency?.code) || Boolean(tx.note && tx.note.match(/\[.*? [A-Z]{3} [\d.]+\]/));

  // 🌟 支援帳戶與「幣別」的多重過濾器 (供統計與總覽使用)
  const filteredBaseTxs = useMemo(() => {
    let result = baseTxs;
    if (ui.filterAccount && ui.filterAccount !== 'all') {
      result = result.filter(t => t.accountId === ui.filterAccount || t.fromAccountId === ui.filterAccount || t.toAccountId === ui.filterAccount);
    }
    if (ui.filterCurrency === 'twd') {
      result = result.filter(t => !isForeignTx(t));
    } else if (ui.filterCurrency === 'foreign') {
      result = result.filter(t => isForeignTx(t));
    }
    return result;
  }, [baseTxs, ui.filterAccount, ui.filterCurrency]);

  // 🌟 搜尋明細專用資料源：非旅行模式下若正在搜尋，則從全庫搜尋；否則沿用當期明細
  const displayTx = useMemo(() => {
    let source = (!settings.travelMode && isSearching) ? data.tx : baseTxs;
    if (ui.filterAccount && ui.filterAccount !== 'all') {
      source = source.filter(t => t.accountId === ui.filterAccount || t.fromAccountId === ui.filterAccount || t.toAccountId === ui.filterAccount);
    }
    if (ui.filterCurrency === 'twd') {
      source = source.filter(t => !isForeignTx(t));
    } else if (ui.filterCurrency === 'foreign') {
      source = source.filter(t => isForeignTx(t));
    }
    return source.filter(t => {
      const q = !ui.search || t.category?.includes(ui.search) || t.note?.includes(ui.search);
      const tg = ui.filterTags.length === 0 || ui.filterTags.every(tag => t.tags && t.tags.includes(tag));
      const ds = !ui.searchDateStart || t.date >= ui.searchDateStart;
      const de = !ui.searchDateEnd || t.date <= ui.searchDateEnd;
      return q && tg && ds && de;
    });
  }, [data.tx, baseTxs, settings.travelMode, isSearching, ui.filterAccount, ui.filterCurrency, ui.search, ui.filterTags, ui.searchDateStart, ui.searchDateEnd]);

  // 🌟 分頁切片邏輯
  const paginatedTx = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return displayTx.slice(start, start + ITEMS_PER_PAGE);
  }, [displayTx, currentPage]);
  const totalPages = Math.max(1, Math.ceil(displayTx.length / ITEMS_PER_PAGE));

  const calcStats = (txs) => txs.reduce((s, t) => {
    if (t.type === 'transfer') return s;
    if (t.type === 'expense') {
      s.exp += t.amount; 
      s.expCat[t.category] = (s.expCat[t.category] || 0) + t.amount;
    } else if (t.type === 'income') { 
      s.inc += t.amount; 
      s.incCat[t.category] = (s.incCat[t.category] || 0) + t.amount;
    }
    return s;
  }, { exp: 0, inc: 0, expCat: {}, incCat: {} });

  const hStats = calcStats(ui.tab === 'home' ? filteredBaseTxs : mTx); 
  const tStats = calcStats(filteredBaseTxs); 

  const chartData = useMemo(() => {
    const isExp = ui.chartView === 'expense';
    const targetTotal = isExp ? tStats.exp : tStats.inc;
    const targetCat = isExp ? tStats.expCat : tStats.incCat;
    const total = targetTotal || 1;
    const catList = isExp ? data.categories.expense : data.categories.income;

    return Object.entries(targetCat).map(([name, value]) => {
      const catObj = catList.find(c => c.name === name);
      const icon = catObj?.icon || '✨';
      return { name, value, percentage: Math.round((value / total) * 100), icon };
    }).sort((a, b) => b.value - a.value);
  }, [tStats, ui.chartView, data.categories]);

  const yearTrendData = useMemo(() => {
      if (ui.statsView !== 'year') return [];
      return Array.from({length: 12}).map((_, i) => {
          const m = `${cYear}-${String(i+1).padStart(2, '0')}`;
          const mmTx = yTx.filter(t => t.month === m);
          const inc = mmTx.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
          const exp = mmTx.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
          return { month: i+1, inc, exp };
      });
  }, [yTx, cYear, ui.statsView]);

  const rollover = useMemo(() => {
    if (!settings.enableRollover) return { enabled: false, amt: 0, budget: settings.monthlyBudget };
    const pMonth = getLocalYYYYMM(new Date(ui.date.getFullYear(), ui.date.getMonth() - 1, 1));
    const pExp = data.tx.filter(t => t.month === pMonth && t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const amt = (pExp < settings.monthlyBudget && pExp > 0) ? settings.monthlyBudget - pExp : 0;
    return { enabled: true, amt, budget: settings.monthlyBudget + amt };
  }, [settings, ui.date, data.tx]);

  const accBal = data.accounts.reduce((acc, a) => {
    const balance = data.tx.reduce((sum, t) => {
      if (t.type === 'transfer') {
        if (t.fromAccountId === a.id) return sum - t.amount;
        if (t.toAccountId === a.id) return sum + t.amount;
      } else if (t.accountId === a.id) {
        return t.type === 'expense' ? sum - t.amount : sum + t.amount;
      }
      return sum;
    }, a.balance || 0);
    return { ...acc, [a.id]: balance };
  }, {});
  const totalAssets = Object.values(accBal).reduce((s, b) => s + b, 0);

  const settlement = useMemo(() => {
    const activeTxs = baseTxs; 
    let hOwesW = 0; let wOwesH = 0; 

    activeTxs.forEach(t => {
      if (t.type !== 'expense') return;
      if (t.split === 'none') return; 
      
      let ratioH = 0.5; let ratioW = 0.5;
      let exactH = null; let exactW = null;
      
      if (t.split === 'custom') {
         if (t.splitMode === 'amount' && t.splitExact) {
            exactH = t.splitExact.h;
            exactW = t.splitExact.w;
         } else if (t.splitRatio) {
            ratioH = t.splitRatio.h / 100;
            ratioW = t.splitRatio.w / 100;
         }
      }

      if (t.payer === 'husband') wOwesH += exactW !== null ? exactW : (t.amount * ratioW);
      else if (t.payer === 'wife') hOwesW += exactH !== null ? exactH : (t.amount * ratioH);
    });

    const netWifeOwesHusband = wOwesH - hOwesW;

    if (netWifeOwesHusband > 0.01) return { status: 'unsettled', who: 'wife', to: 'husband', amt: netWifeOwesHusband };
    if (netWifeOwesHusband < -0.01) return { status: 'unsettled', who: 'husband', to: 'wife', amt: Math.abs(netWifeOwesHusband) };
    return { status: 'settled' };
  }, [baseTxs]);

  const rawAlerts = useMemo(() => {
    const a = []; 
    const today = new Date().getDate(); 
    const notifyDays = settings.notifyAdvanceDays || 3;
    
    if (settings.notifyBillDue) {
      data.bills.forEach(b => {
        if (!b.isPaid && b.dueDate - today >= 0 && b.dueDate - today <= notifyDays) {
          a.push({
            id: `b_${b.id}`, icon: b.icon || '🧾', title: '固定帳單到期提醒',
            desc: `${b.name} ($${Number(b.amount).toLocaleString()}) 將在 ${b.dueDate - today === 0 ? '今天' : `${b.dueDate - today} 天後`} 到期`,
            action: 'do_bill', bill: b, targetTab: 'life', targetSubTab: 'bills'
          });
        }
      });
      data.savings.forEach(s => { 
        if (!s.isSaved && s.dueDate - today >= 0 && s.dueDate - today <= notifyDays) {
          a.push({ 
            id: `s_${s.id}`, icon: s.icon || '💰', title: '存錢計畫提醒', 
            desc: `${s.name} 將在 ${s.dueDate - today === 0 ? '今天' : `${s.dueDate - today} 天後`} 執行存入`,
            action: 'do_saving', saving: s, targetTab: 'life', targetSubTab: 'savings'
          }); 
        }
      });
    }
    
    if (settings.notifyEvents) {
      data.events.forEach(e => { 
        const d = calculateDaysDiff(e.date); 
        if (d >= 0 && d <= notifyDays) {
          a.push({ id: `e_${e.id}`, icon: e.icon || '🎉', title: '紀念日提醒', desc: `${e.title} 還有 ${d === 0 ? '今天' : `${d} 天`}`, targetTab: 'life', targetSubTab: 'events' }); 
        }
      });
    }

    if (settings.notifyLargeExpense) {
      mTx.slice(0, 15).forEach(t => { 
        if (t.type === 'expense' && t.amount >= (settings.largeExpenseThreshold || 3000)) {
          a.push({ id: `t_${t.id}`, icon: '💸', title: '大額消費防護', desc: `${t.payer === 'husband' ? '老公' : t.payer === 'wife' ? '老婆' : '共同'} 記了一筆 $${t.amount.toLocaleString()}`, tx: t }); 
        }
      });
    }

    return a;
  }, [data, settings, mTx]);

  const activeAlerts = rawAlerts.filter(a => !dismissedAlerts.includes(a.id));

  const doAction = async (action, successMsg) => {
    try { 
      await action(); 
      if (successMsg) showToast(successMsg); 
    } catch (e) { 
      showToast(`操作失敗: ${e.message}`, "error"); 
    } finally {
      updateUi({ modal: null, confirm: null, selectedTx: null }); 
    }
  };
  
  // 🌟 危險操作文字鎖 & 自訂輸入框支援（取代原生 window.prompt）
  const confirmAction = (msg, action, requireText = null) => 
    updateUi({ confirm: { message: msg, onConfirm: () => doAction(action, "操作成功"), requireText, inputText: '' } });

  const promptAction = (msg, defaultValue = '', inputType = 'text', onSubmit) =>
    updateUi({
      confirm: {
        message: msg,
        isPrompt: true,
        inputType,
        inputText: String(defaultValue),
        onPromptSubmit: onSubmit
      }
    });

  const confirmDel = (msg, action) => confirmAction(msg, action);

  const handleAddGlobalTag = async (tagName) => {
    if (!tagName.trim() || data.tags.includes(tagName)) return;
    try { await setDoc(getDocRef('shared_tags', 'main'), { tags: arrayUnion(tagName) }, { merge: true }); showToast(`標籤 #${tagName} 已建立`); } catch (err) {}
  };

  const handleDeleteGlobalTag = (tag) => {
    confirmDel(`確定要刪除標籤 #${tag} 嗎？`, async () => {
      const newTags = data.tags.filter(t => t !== tag);
      await setDoc(getDocRef('shared_tags', 'main'), { tags: newTags });
      updateUi({ filterTags: ui.filterTags.filter(t => t !== tag) });
    });
  };

// 🌟 帳單一鍵入帳功能 (支援提前繳費智慧判斷與日期紀錄)
  const handleOneClickPay = (bill) => {
    promptAction(`請確認「${bill.name}」本期繳款金額：`, bill.amount, 'number', (input) => {
      const actualAmount = Number(input);
      if (!actualAmount || actualAmount <= 0 || Number.isNaN(actualAmount)) {
        return showToast('請輸入有效的金額', 'error');
      }
      doAction(async () => {
        const accIds = bill.accountIds && bill.accountIds.length > 0 ? bill.accountIds : [activeAccounts[0]?.id].filter(Boolean);
        const splitAmount = Math.round(actualAmount / accIds.length); 

        const today = new Date();
        let effectiveMonthStr = getLocalYYYYMM(today);
        if (today.getDate() >= 20 && bill.dueDate <= 15) {
            const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
            effectiveMonthStr = getLocalYYYYMM(nextMonth);
        }

        for (const accId of accIds) {
            const txPayload = {
                type: 'expense', category: '居家', accountId: accId, amount: splitAmount,
                note: accIds.length > 1 ? `${bill.name} (共同分攤)` : bill.name,
                date: getLocalYYYYMMDD(today), month: getLocalYYYYMM(today), recordTime: getLocalHHmm(today),
                payer: activeAccounts.find(a => a.id === accId)?.type || 'joint', 
                split: 'none', tags: ['固定帳單'], createdAt: serverTimestamp(), createdBy: user ? user.uid : 'unknown'
            };
            await addDoc(getCol('shared_ledger'), txPayload);
        }
        await updateDoc(getDocRef('shared_bills', bill.id), { isPaid: true, lastPaidMonth: effectiveMonthStr, lastPaidDate: getLocalYYYYMMDD(today) });
      }, `「${bill.name}」已繳費並寫入帳本`);
    });
  };

  // 🌟 存錢一鍵入帳功能 (支援提前存入智慧判斷與日期紀錄)
  const handleOneClickSaving = (saving) => {
    promptAction(`請確認「${saving.name}」本期存入金額：`, saving.amount, 'number', (input) => {
      const actualAmount = Number(input);
      if (!actualAmount || actualAmount <= 0 || Number.isNaN(actualAmount)) {
        return showToast('請輸入有效的金額', 'error');
      }
      doAction(async () => {
        const today = new Date();
        let effectiveMonthStr = getLocalYYYYMM(today);
        if (today.getDate() >= 20 && saving.dueDate <= 15) {
            const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
            effectiveMonthStr = getLocalYYYYMM(nextMonth);
        }

        const txPayload = {
            type: 'transfer', category: '存錢計畫', accountId: saving.accountId, toAccountId: saving.accountId,
            fromAccountId: activeAccounts[0]?.id || '', amount: actualAmount, note: saving.name,
            date: getLocalYYYYMMDD(today), month: getLocalYYYYMM(today), recordTime: getLocalHHmm(today),
            payer: 'joint', split: 'none', tags: ['自動存錢'], createdAt: serverTimestamp(), createdBy: user ? user.uid : 'unknown'
        };
        await addDoc(getCol('shared_ledger'), txPayload);
        await updateDoc(getDocRef('shared_savings', saving.id), { isSaved: true, lastSavedMonth: effectiveMonthStr, lastSavedDate: getLocalYYYYMMDD(today) });
      }, `「${saving.name}」已存入並寫入帳本`);
    });
  };
  // 🌟 還原為原本的 AI API 設定 (X-goog-api-key)
  const handleCallAI = async () => {
    if (!apiKey) return showToast("請先在程式碼最上方設定您的 Gemini API Key", "error");
    setIsAiLoading(true); setAiAnalysis('');
    try {
      const topExpCats = Object.entries(tStats.expCat).map(([n,v]) => ({name:n, val:v})).sort((a,b)=>b.val-a.val).slice(0,3).map(c => `${c.name}(${Math.round(c.val/(tStats.exp||1)*100)}%)`).join('、');
      let stext = settlement.status === 'settled' ? "無欠款" : (settlement.who === 'husband' ? `老婆需給老公${Math.round(settlement.amt)}` : `老公需給老婆${Math.round(settlement.amt)}`);
      const prompt = `這是家庭帳本本期紀錄：支出${tStats.exp}元。前三花費:${topExpCats || '無'}。結算:${stext}。請用溫馨朋友語氣給一段50字理財建議(不列點)。`;
      
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`;
      const options = {
        method: 'POST', 
        headers: { 'Content-Type': 'application/json', 'X-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      };

      const resData = await fetchWithBackoff(url, options);
      if (!resData || !resData.candidates) throw new Error("API 回傳格式錯誤或遭拒絕，請確認金鑰權限");
      setAiAnalysis(resData.candidates[0].content.parts[0].text);
    } catch (err) { setAiAnalysis(`AI 服務連線異常：${err.message}`); } finally { setIsAiLoading(false); }
  };

  const handleExportToSheets = () => {
    if (data.tx.length === 0) return showToast("目前沒有資料可以匯出喔！", "error"); 
    const BOM = "\uFEFF"; 
    const headers = ['日期', '時間', '類型', '分類/轉出', '帳戶/轉入', '金額', '備註', '付款人', '結算', '標籤'];
    const rows = data.tx.map(tx => {
      const typeLabel = tx.type === 'expense' ? '支出' : tx.type === 'income' ? '收入' : '轉帳';
      const catOrFrom = tx.type === 'transfer' ? data.accounts.find(a => a.id === tx.fromAccountId)?.name : tx.category;
      const accOrTo = tx.type === 'transfer' ? data.accounts.find(a => a.id === tx.toAccountId)?.name : data.accounts.find(a => a.id === tx.accountId)?.name;
      const payerLabel = tx.payer === 'husband' ? '老公' : tx.payer === 'wife' ? '老婆' : '共同';
      const splitLabel = tx.type === 'expense' ? (tx.split === 'none' ? '不平分' : (tx.split === 'custom' ? `男${tx.splitRatio?.h}女${tx.splitRatio?.w}` : '平分')) : '-';
      return [tx.date, tx.recordTime || '', typeLabel, catOrFrom || '', accOrTo || '', tx.amount, `"${tx.note || ''}"`, payerLabel, splitLabel, tx.tags ? `"${tx.tags.join(';')}"` : ''].join(",");
    });
    
    const csvContent = BOM + headers.join(",") + "\n" + rows.join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); 
    link.href = url; link.setAttribute('download', `HomeLedger_${getLocalYYYYMMDD(new Date())}.csv`);
    document.body.appendChild(link); link.click(); document.body.removeChild(link); 
    showToast("匯出成功！請直接匯入 Google Sheets");
  };

  // 🌞 🌙 日夜與旅遊四態主題引擎 (老公：智理工作室深色 / 老婆：暖奶油淺色)
  let t = ui.isDark ? { 
    bg: 'bg-[#161925]', cardInner: 'bg-[#202536]', text: 'text-[#F8FAFC]', textM: 'text-[#94A3B8]', primary: 'bg-[#E3B59B]', primaryText: 'text-[#E3B59B]', primaryBtnText: 'text-[#161925]', border: 'border-[#2D3348]', input: 'bg-[#161925] text-white', ring: 'focus:ring-[#E3B59B]'
  } : {
    bg: 'bg-[#FDFBF7]', cardInner: 'bg-[#FFFFFF]', text: 'text-[#3F3328]', textM: 'text-[#8C857D]', primary: 'bg-[#F5A623]', primaryText: 'text-[#D97706]', primaryBtnText: 'text-white', border: 'border-[#F0EBE1]', input: 'bg-[#FDFBF7] text-[#3F3328]', ring: 'focus:ring-[#F5A623]'
  };

  // 🌟 修復：只要旅行模式開啟，自動化身為旅行藍色主題，免去手動切換！
  if (settings.travelMode) {
     t = { ...t, 
       bg: ui.isDark ? 'bg-[#0B101E]' : 'bg-[#E0F2FE]', 
       cardInner: ui.isDark ? 'bg-[#172033]' : 'bg-[#FFFFFF]',
       primary: ui.isDark ? 'bg-[#0EA5E9]' : 'bg-[#0284C7]', 
       primaryText: ui.isDark ? 'text-[#0EA5E9]' : 'text-[#0284C7]', 
       primaryBtnText: 'text-white',
       border: ui.isDark ? 'border-[#1E293B]' : 'border-[#BAE6FD]'
     }
  }

 // 🌟 四步驟實踐法：核心計算引擎 (升級：公私預算雙軌制)
  const fourSteps = useMemo(() => {
    const calcForAccs = (accs) => {
      let total = accs.reduce((sum, a) => sum + Number(a.budget || 0), 0);
      const bills = data.bills.filter(b => !b.isPaid).reduce((sum, b) => {
         const accIds = b.accountIds && b.accountIds.length > 0 ? b.accountIds : [activeAccounts[0]?.id];
         const overlap = accIds.filter(id => accs.some(sa => sa.id === id)).length;
         if (overlap === 0) return sum;
         return sum + (Number(b.amount) / accIds.length) * overlap;
      }, 0);
      const savings = data.savings.filter(s => !s.isSaved && accs.some(sa => sa.id === s.accountId)).reduce((sum, s) => sum + Number(s.amount), 0);
      // 注意：雙軌制需計算整體，所以改用 baseTxs，而非已經被 ui.filterAccount 過濾過的 filteredBaseTxs
      const exp = baseTxs.filter(t => t.type === 'expense' && accs.some(sa => sa.id === t.accountId) && !t.tags?.includes('固定帳單') && !t.tags?.includes('自動存錢')).reduce((s, t) => s + t.amount, 0);
      const usable = total - bills - savings;
      const remain = usable - exp;
      return { total, bills, savings, usable, exp, remain };
    };

    const joint = calcForAccs(activeAccounts.filter(a => a.type === 'joint'));
    const personal = calcForAccs(activeAccounts.filter(a => a.type !== 'joint'));
    const all = calcForAccs(activeAccounts);
    
    // 智慧防呆：如果都沒設帳戶預算，採用總設定的預算，並自動 70% 歸家用、30% 歸個人
    if (all.total === 0) all.total = rollover.budget; 
    if (joint.total === 0 && personal.total === 0 && all.total > 0) {
       joint.total = Math.round(all.total * 0.7);
       personal.total = all.total - joint.total;
       joint.usable = joint.total - joint.bills - joint.savings; joint.remain = joint.usable - joint.exp;
       personal.usable = personal.total - personal.bills - personal.savings; personal.remain = personal.usable - personal.exp;
    }

    const current = (!ui.filterAccount || ui.filterAccount === 'all') ? all : calcForAccs(activeAccounts.filter(a => a.id === ui.filterAccount));

    const todayDate = new Date();
    const lastDayOfMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
    const daysLeft = lastDayOfMonth - todayDate.getDate() + 1;
    const safeDailySpend = daysLeft > 0 ? Math.max(0, Math.floor(current.remain / daysLeft)) : 0;

    const monthlyNonEssential = filteredBaseTxs.filter(t => t.type === 'expense' && t.isNonEssential).reduce((s, t) => s + t.amount, 0);
    const currentDayOfWeek = todayDate.getDay() === 0 ? 6 : todayDate.getDay() - 1; 
    const startOfWeek = new Date(todayDate); startOfWeek.setDate(todayDate.getDate() - currentDayOfWeek);
    const weeklyNonEssential = filteredBaseTxs.filter(t => t.type === 'expense' && t.isNonEssential && t.date >= getLocalYYYYMMDD(startOfWeek)).reduce((s, t) => s + t.amount, 0);
    const weeklyBudget = Math.floor(current.usable / 4.3); 

    return { joint, personal, current, safeDailySpend, monthlyNonEssential, weeklyNonEssential, weeklyBudget };
  }, [data.bills, data.savings, rollover.budget, baseTxs, filteredBaseTxs, ui.filterAccount, activeAccounts]);
   
// 🌟 負責開啟記帳彈出視窗的函數
  const handleOpenTx = (tx = null) => {
    try { updateUi({ modal: 'tx', selectedTx: tx }); } catch (e) { showToast("系統載入異常，請重試", "error"); }
  };

  // 🌟 負責儲存記帳資料與防呆攔截的函數 (升級：支援信用卡自動分期)
  const handleTxSave = async (txData) => { 
      const { id, recordDate, recordTime, installment = 1, ...payload } = txData;
      payload.updatedAt = serverTimestamp();
      const baseDateStr = recordDate || getLocalYYYYMMDD(ui.date);
      payload.recordTime = recordTime || getLocalHHmm(new Date());
      Object.keys(payload).forEach(key => payload[key] === undefined && delete payload[key]);
      
      const saveActual = async () => {
          if (id) {
             payload.date = baseDateStr;
             payload.month = payload.date.substring(0, 7);
             await doAction(() => updateDoc(getDocRef('shared_ledger', id), payload), '修改成功'); 
          } else { 
             const baseAmt = Math.round(payload.amount / installment);
             const firstAmt = payload.amount - (baseAmt * (installment - 1));
             const [y, m, d] = baseDateStr.split('-').map(Number);
             
             try {
               // 🌟 核心分期引擎：自動跨月產生多筆帳單
               for (let i = 0; i < installment; i++) {
                 const tDate = new Date(y, m - 1 + i, d);
                 const dStr = getLocalYYYYMMDD(tDate);
                 const p = { 
                   ...payload, 
                   amount: i === 0 ? firstAmt : baseAmt, // 確保除不盡的餘數放在第一期
                   date: dStr, month: dStr.substring(0, 7),
                   note: installment > 1 ? `${payload.note} (${i+1}/${installment}期)`.trim() : payload.note,
                   createdAt: serverTimestamp(), createdBy: user ? user.uid : 'unknown'
                 };
                 await addDoc(getCol('shared_ledger'), p);
               }
               showToast(`記帳成功${installment > 1 ? ` (已分 ${installment} 期自動入帳)` : ''}`);
             } catch(e) { showToast("儲存失敗", "error"); }
             updateUi({ modal: null, confirm: null, selectedTx: null });
          }
      };

      if (payload.amount >= 1000000) return confirmAction('金額高達百萬！請確認解鎖', saveActual, '確認解鎖');
      if (baseDateStr > getLocalYYYYMMDD(new Date()) && installment === 1) return confirmAction('確定要記錄未來的帳務嗎？', saveActual);
      
      const isDuplicate = data.tx.some(t => t.amount === payload.amount && t.category === payload.category && t.date === baseDateStr && t.id !== id);
      if (isDuplicate && !id && installment === 1) return confirmAction('今天已有一筆一模一樣的紀錄，要重複記帳嗎？', saveActual);

      saveActual();
  };

  // 🌟 控制系統字體大小的變數
  const rootFontSize = settings.uiFontSize === 'sm' ? '14px' : settings.uiFontSize === 'lg' ? '18px' : '16px';

  return (
    <React.Fragment>
      <style dangerouslySetInnerHTML={{__html: `
        :root { font-size: ${rootFontSize} !important; }
        .pb-safe { padding-bottom: calc(1.5rem + env(safe-area-inset-bottom)); }
        .pt-safe { padding-top: calc(1rem + env(safe-area-inset-top)); }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        body { 
  background-color: ${settings.travelMode ? (ui.isDark ? '#0B101E' : '#E0F2FE') : (ui.isDark ? '#161925' : '#FDFBF7')}; 
  ${!ui.isDark && !settings.travelMode ? 'background-image: radial-gradient(#D6D3CD 1.5px, transparent 1.5px); background-size: 20px 20px;' : ''}
  margin: 0; padding: 0; transition: background-color 0.5s ease; 
}
        .donut-ring { stroke-linecap: round; transition: stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.5s ease; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 24px; height: 24px; border-radius: 50%; background: white; box-shadow: 0 2px 6px rgba(0,0,0,0.2); cursor: pointer; border: 2px solid ${ui.isDark ? '#E3B59B' : '#F5A623'}; margin-top: -8px; }
        input[type=range]::-webkit-slider-runnable-track { width: 100%; height: 8px; cursor: pointer; background: ${ui.isDark ? '#2D3348' : '#F0EBE1'}; border-radius: 4px; }
      `}} />

      <div className={`min-h-[100dvh] w-full flex justify-center ${t.bg} transition-colors duration-500 overflow-x-hidden font-sans`}>
        {/* 🌟 解除寬度限制，升級為類平板/桌機的寬闊對帳模式 */}
        <div className={`w-full max-w-md md:max-w-5xl lg:max-w-6xl mx-auto ${t.text} relative flex flex-col min-h-[100dvh] ${t.cardInner} md:border-x shadow-2xl ${t.border}`}>
          
          {/* 🔥 刪除/確認文字鎖 Modal */}
          {ui.confirm && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <div className={`${t.cardInner} rounded-[2rem] p-8 w-full max-w-sm shadow-[0_20px_50px_rgba(0,0,0,0.3)] text-center border ${t.border} relative overflow-hidden`}>
                <div className={`absolute inset-0 bg-gradient-to-b ${ui.confirm.requireText ? 'from-rose-500/10' : 'from-red-500/10'} to-transparent opacity-50 pointer-events-none`}></div>
                
                <div className="relative z-10">
                  {ui.confirm.requireText ? <Lock className="w-16 h-16 text-rose-500 mx-auto mb-5 bg-rose-500/10 p-3 rounded-full" /> : <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-5 bg-red-500/10 p-3 rounded-full" />}
                  <h3 className={`text-xl font-bold ${t.text} mb-4`}>{ui.confirm.message}</h3>
                  
                  {ui.confirm.requireText && (
                    <div className="mb-6 text-left">
                      <p className={`text-sm ${t.textM} mb-2`}>請輸入 <span className="font-bold text-red-500">{ui.confirm.requireText}</span> 以解鎖執行：</p>
                      <input 
                        name="confirmLockInput"
                        type="text" 
                        value={ui.confirm.inputText || ''} 
                        onChange={e => updateUi({ confirm: { ...ui.confirm, inputText: e.target.value } })}
                        className={`w-full p-4 rounded-xl border ${t.border} ${t.bg} focus:ring-2 focus:ring-red-500 outline-none font-bold text-center tracking-widest transition-all`}
                        placeholder={ui.confirm.requireText}
                      />
                    </div>
                  )}

                  {ui.confirm.isPrompt && (
                    <div className="mb-6">
                      <input 
                        name="customPromptInput"
                        type={ui.confirm.inputType || 'text'}
                        inputMode={ui.confirm.inputType === 'number' ? 'decimal' : 'text'}
                        autoFocus
                        value={ui.confirm.inputText ?? ''} 
                        onChange={e => updateUi({ confirm: { ...ui.confirm, inputText: e.target.value } })}
                        className={`w-full p-4 rounded-xl border ${t.border} ${t.bg} focus:ring-2 ${t.ring} outline-none font-black text-2xl text-center transition-all`}
                      />
                    </div>
                  )}
                  
                  <div className="flex gap-4 mt-6">
                    <button onClick={() => updateUi({confirm: null})} className={`flex-1 py-4 rounded-xl font-bold text-base ${t.textM} ${t.bg} active:scale-95 transition-all hover:brightness-95`}>取消</button>
                    <button 
                      onClick={() => {
                        const currentVal = ui.confirm.inputText;
                        if (ui.confirm.isPrompt) {
                          const handler = ui.confirm.onPromptSubmit;
                          updateUi({ confirm: null });
                          if (handler) handler(currentVal);
                        } else {
                          ui.confirm.onConfirm();
                        }
                      }} 
                      disabled={ui.confirm.requireText && ui.confirm.inputText !== ui.confirm.requireText}
                      className={`flex-1 py-4 rounded-xl font-bold text-base text-white ${ui.confirm.isPrompt ? t.primary : 'bg-red-500 hover:bg-red-600'} shadow-md active:scale-95 disabled:opacity-50 disabled:grayscale transition-all`}
                    >
                      確認執行
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Toast 提示 (完美修復：包含錯誤時的紅色警示) */}
          {ui.toast && (
            <div className="fixed top-6 left-0 right-0 z-[100] flex justify-center px-4 animate-in slide-in-from-top-4 duration-300 pointer-events-none">
              <div className={`flex items-center gap-3 px-6 py-4 rounded-full shadow-2xl border ${t.cardInner} ${t.border} ${t.text} backdrop-blur-md bg-opacity-90`}>
                <CheckCircle2 className={`w-6 h-6 ${ui.toast.type === 'error' ? 'text-red-500' : 'text-emerald-500'}`} />
                <span className="font-bold text-base truncate max-w-xs">{ui.toast.msg}</span>
              </div>
            </div>
          )}

          {/* 🌟 頂部 Header：絕美漸層與立體光影升級版 */}
          {(() => {
            const hour = new Date().getHours();
            const greeting = hour < 12 ? '早安' : hour < 18 ? '午安' : '晚安';
            return (
              <header className={`sticky top-0 px-6 pt-safe pb-4 flex justify-between items-center z-30 transition-all ${ui.isDark ? 'bg-gradient-to-b from-[#161925]/95 to-[#161925]/80 border-b border-white/5 shadow-[0_4px_30px_rgba(0,0,0,0.5)]' : 'bg-gradient-to-b from-white/95 to-white/80 border-b border-white/50 shadow-[0_4px_30px_rgba(0,0,0,0.03)]'} backdrop-blur-2xl`}>
                
                {/* 裝飾性頂部光線 (僅亮色模式明顯) */}
                {!ui.isDark && <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#E3B59B]/30 to-transparent"></div>}
                
                <div className="flex gap-3 w-40 relative z-10">
                   <button onClick={() => updateUi({ isDark: !ui.isDark })} className={`p-2.5 rounded-2xl border ${t.border} ${ui.isDark ? 'bg-[#202536] shadow-inner' : 'bg-white shadow-sm hover:shadow-md'} active:scale-95 transition-all text-stone-500 hover:${t.primaryText}`}>
                     {ui.isDark ? <Sun className="w-5 h-5"/> : <Moon className="w-5 h-5"/>}
                   </button>
                   <button onClick={() => updateUi({ modal: 'settings' })} className={`p-2.5 rounded-2xl border ${t.border} ${ui.isDark ? 'bg-[#202536] shadow-inner' : 'bg-white shadow-sm hover:shadow-md'} active:scale-95 transition-all text-stone-500 hover:${t.primaryText}`}>
                     <Settings className="w-5 h-5"/>
                   </button>
                </div>
                
                <div className="flex-1 text-center shrink-0 relative z-10">
                  <h1 className="text-xl font-black tracking-wider flex items-center justify-center gap-1.5 drop-shadow-sm">
                    <span className={`text-sm font-bold ${t.textM} mr-1`}>{greeting}，</span>
                    {settings.travelMode && <Plane className="w-5 h-5 text-[#0EA5E9]" />} 
                    Home Ledger 
                    {!settings.travelMode && <span className="text-rose-500 animate-pulse drop-shadow-md">♡</span>}
                  </h1>
                </div>
                
                <div className="flex gap-3 w-40 justify-end relative z-10">
                  {settings.travelMode && (
                    <button onClick={() => updateUi({ modal: 'fx_calc' })} className={`p-2.5 rounded-2xl border border-[#0EA5E9]/30 bg-[#0EA5E9]/10 text-[#0EA5E9] active:scale-95 shadow-sm hover:shadow-md transition-all`}>
                      <ArrowRightLeft className="w-5 h-5"/>
                    </button>
                  )}
                  <button onClick={() => updateUi({ modal: 'barcode' })} className={`p-2.5 rounded-2xl border ${t.border} ${ui.isDark ? 'bg-[#202536] shadow-inner' : 'bg-white shadow-sm hover:shadow-md'} active:scale-95 transition-all text-stone-500 hover:${t.primaryText}`}>
                    <Barcode className="w-5 h-5"/>
                  </button>
                  <button onClick={() => updateUi({ modal: 'notify' })} className={`p-2.5 rounded-2xl border ${t.border} ${ui.isDark ? 'bg-[#202536] shadow-inner' : 'bg-white shadow-sm hover:shadow-md'} active:scale-95 transition-all relative text-stone-500 hover:${t.primaryText}`}>
                    <Bell className="w-5 h-5"/>
                    {activeAlerts.length > 0 && <span className={`absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 border-2 ${ui.isDark ? 'border-[#202536]' : 'border-white'} rounded-full animate-bounce shadow-sm`}></span>}
                  </button>
                </div>
              </header>
            );
          })()}

          {/* 主畫面 */}
          <main className={`px-6 space-y-8 flex-1 overflow-y-auto pb-40 pt-4 hide-scrollbar ${t.bg}`}>
            
          {/* ================= 首頁 Tab (四步驟雙欄對帳模式) ================= */}
            {ui.tab === 'home' && (
              <div className="flex flex-col md:flex-row gap-6 animate-in fade-in duration-300">
                
                {/* 📱 左欄 (控制台與預算分配) - 佔據桌機 35% 寬度 */}
                <div className="w-full md:w-[35%] flex flex-col gap-6 shrink-0">
                  
                  {/* 首頁原本的旅行模式切換與日期標題 */}
                  <div className={`flex justify-between items-center p-6 rounded-[2rem] border ${t.border} ${t.cardInner} shadow-sm relative overflow-hidden`}>
                     <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${ui.isDark ? 'from-indigo-500/10' : 'from-[#E3B59B]/20'} to-transparent rounded-full blur-[40px] pointer-events-none`}></div>
                     <button onClick={() => !settings.travelMode && updateUi({ modal: 'date' })} className={`flex items-center gap-2 font-black text-2xl ${t.text} active:scale-95 transition-all z-10`}>
                       {settings.travelMode
                         ? `${settings.travelStartDate?.substring(5) || '起'} ~ ${settings.travelEndDate?.substring(5) || '迄'}`
                         : `${ui.date.getFullYear()}年${ui.date.getMonth() + 1}月`
                       } 
                       {!settings.travelMode && <ChevronDown className="w-6 h-6" />}
                     </button>
                  </div>

                  {/* 🌟 總收入與總支出 (極簡琉璃質感升級版) */}
                  <div className="grid grid-cols-2 gap-3 mb-6 relative z-10 px-1">
                      <div className={`p-4 sm:p-5 rounded-[2rem] border ${ui.isDark ? 'border-[#10B981]/20 bg-gradient-to-br from-[#10B981]/10 to-transparent' : 'border-[#10B981]/30 bg-gradient-to-br from-[#10B981]/5 to-transparent'} shadow-sm relative overflow-hidden flex flex-col justify-center items-center transition-all hover:shadow-md`}>
                          {/* 柔和發光背景 */}
                          <div className={`absolute -right-4 -bottom-4 w-24 h-24 ${ui.isDark ? 'bg-[#10B981]/20' : 'bg-[#10B981]/10'} rounded-full blur-[20px] pointer-events-none`}></div>
                          
                          <p className={`text-xs font-bold ${ui.isDark ? 'text-[#10B981]/90' : 'text-[#10B981]/80'} mb-2 flex items-center gap-1.5 z-10`}><TrendingUp className="w-4 h-4"/> 總收入</p>
                          <h2 className={`text-[1.75rem] leading-none font-extrabold ${ui.isDark ? 'text-[#10B981]' : 'text-[#22C55E]'} drop-shadow-sm tracking-tight z-10`}>${hStats.inc.toLocaleString()}</h2>
                      </div>
                      
                      <div className={`p-4 sm:p-5 rounded-[2rem] border ${ui.isDark ? 'border-[#F43F5E]/20 bg-gradient-to-br from-[#F43F5E]/10 to-transparent' : 'border-[#F43F5E]/20 bg-gradient-to-br from-[#F43F5E]/5 to-transparent'} shadow-sm relative overflow-hidden flex flex-col justify-center items-center transition-all hover:shadow-md`}>
                          {/* 柔和發光背景 */}
                          <div className={`absolute -right-4 -bottom-4 w-24 h-24 ${ui.isDark ? 'bg-[#F43F5E]/20' : 'bg-[#F43F5E]/10'} rounded-full blur-[20px] pointer-events-none`}></div>
                          
                          <p className={`text-xs font-bold ${ui.isDark ? 'text-[#F43F5E]/90' : 'text-[#F43F5E]/70'} mb-2 flex items-center gap-1.5 z-10`}><TrendingDown className="w-4 h-4"/> 總支出</p>
                          <h2 className={`text-[1.75rem] leading-none font-extrabold ${ui.isDark ? 'text-[#F43F5E]' : 'text-[#FB7185]'} drop-shadow-sm tracking-tight z-10`}>${hStats.exp.toLocaleString()}</h2>
                      </div>
                  </div>
                  
                  {/* 實際結餘大字 (極簡排版) */}
                  <div className="flex flex-col mb-8 px-2 relative z-10">
                    <span className={`text-[11px] font-extrabold ${t.textM} mb-1 opacity-70`}>實際餘額</span>
                    <div className="flex items-baseline gap-3">
                      <h2 className={`text-[3.5rem] sm:text-[4rem] leading-none font-black tracking-tighter drop-shadow-sm ${hStats.inc - hStats.exp >= 0 ? t.text : 'text-[#F43F5E]'}`}>
                        ${(hStats.inc - hStats.exp).toLocaleString()}
                      </h2>
                    </div>
                  </div>

                  {/* 🌟 旅程專屬外幣儀表板 (旅行模式開啟時顯示) */}
                  {settings.travelMode && (
                     <div className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} shadow-sm relative overflow-hidden bg-gradient-to-br ${ui.isDark ? 'from-[#0EA5E9]/10' : 'from-[#E0F2FE]'} to-transparent mb-6`}>
                        <div className="flex justify-between items-center mb-5 relative z-10">
                           <h3 className="font-extrabold text-sm flex items-center gap-2 tracking-wider text-[#0EA5E9]"><Plane className="w-4 h-4"/> 旅程外幣儀表板</h3>
                           <button onClick={() => updateUi({ modal: 'settings' })} className={`text-[10px] font-bold px-2 py-1 rounded bg-[#0EA5E9]/10 text-[#0EA5E9] border border-[#0EA5E9]/20 active:scale-95 transition-all`}>設定匯率</button>
                        </div>
                        <div className="space-y-4 relative z-10">
                          <div className="flex justify-between items-end border-b border-dashed border-[#0EA5E9]/30 pb-4">
                            <span className={`text-xs font-bold ${t.textM}`}>旅程總支出 (TWD)</span>
                            <span className="font-black text-3xl text-[#0EA5E9] drop-shadow-sm">${hStats.exp.toLocaleString()}</span>
                          </div>
                          
                          {/* 動態解析並加總外幣消費 (優先讀取結構化欄位，並相容舊備註格式) */}
                          {(() => {
                            const fxStats = {};
                            (mTx || []).forEach(tx => {
                               if (tx.type === 'expense') {
                                  if (tx.foreignCurrency?.code && tx.foreignCurrency?.amount) {
                                    fxStats[tx.foreignCurrency.code] = (fxStats[tx.foreignCurrency.code] || 0) + Number(tx.foreignCurrency.amount);
                                  } else if (tx.note) {
                                    const m = tx.note.match(/\[.*? ([A-Z]{3}) ([\d.]+)\]/);
                                    if (m) fxStats[m[1]] = (fxStats[m[1]] || 0) + Number(m[2]);
                                  }
                               }
                            });
                            if (Object.keys(fxStats).length === 0) return <div className={`text-center text-xs font-bold ${t.textM} py-4`}>尚無外幣消費紀錄</div>;
                            
                            // 🌍 改用 FlagCDN 取得真實國旗圖片 (完美解決 Windows 只顯示 US/EG 字母的問題)
                            const getCountryCode = (code) => ({ USD: 'us', EGP: 'eg', JPY: 'jp', KRW: 'kr', EUR: 'eu', THB: 'th', HKD: 'hk', GBP: 'gb', AUD: 'au', CNY: 'cn', SGD: 'sg', MYR: 'my', VND: 'vn', AED: 'ae' }[code] || 'un');

                            return Object.entries(fxStats).map(([code, amt]) => {
                               const countryName = getCurrencyName(code);
                               const countryCode = getCountryCode(code);
                               const flagUrl = `https://flagcdn.com/w80/${countryCode}.png`;
                               
                               return (
                                 <div key={code} className={`relative p-4 sm:p-5 rounded-[1.5rem] ${ui.isDark ? 'bg-[#172033]/80 border-white/5' : 'bg-white/70 border-white/80'} shadow-[0_8px_30px_rgb(0,0,0,0.06)] backdrop-blur-xl overflow-hidden flex items-center group hover:scale-[1.02] transition-all mb-3 last:mb-0`}>
                                    
                                    {/* 🌟 裝飾性背景光斑 (Bubbles) */}
                                    <div className="absolute top-3 left-6 w-3 h-3 bg-[#0EA5E9] rounded-full blur-[3px] opacity-40 group-hover:scale-150 transition-transform duration-700"></div>
                                    <div className="absolute bottom-3 right-16 w-5 h-5 bg-[#0EA5E9] rounded-full blur-[5px] opacity-20 group-hover:-translate-y-2 transition-transform duration-700"></div>
                                    <div className="absolute top-8 left-24 w-2 h-2 bg-indigo-400 rounded-full blur-[2px] opacity-40"></div>
                                    <div className="absolute top-4 right-8 w-2.5 h-2.5 bg-blue-300 rounded-full blur-[2px] opacity-50 group-hover:translate-x-2 transition-transform duration-700"></div>

                                    {/* 左側：國旗圓圈與資訊 */}
                                    <div className="flex items-center gap-3 sm:gap-4 flex-1 relative z-10">
                                       <div className={`w-14 h-14 rounded-full ${ui.isDark ? 'bg-[#0B101E]' : 'bg-white'} flex items-center justify-center shadow-md border ${ui.isDark ? 'border-white/10' : 'border-[#E0F2FE]'} shrink-0 overflow-hidden p-0.5`}>
                                          <img src={flagUrl} alt={code} className="w-full h-full object-cover rounded-full opacity-90" />
                                       </div>
                                       
                                       <div className="flex flex-col items-start">
                                          <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full ${ui.isDark ? 'bg-[#0EA5E9]/20 text-[#38BDF8] border-[#0EA5E9]/30' : 'bg-[#E0F2FE] text-[#0284C7] border-[#0EA5E9]/20'} text-[9px] font-black mb-1.5 border shadow-sm`}>
                                             <img src={flagUrl} alt="flag" className="w-3 h-2 object-cover rounded-[1px]" /> {countryName}
                                          </div>
                                          <span className={`font-black text-xl leading-none mb-1 ${t.text}`}>{code}</span>
                                          <span className={`text-[10px] font-bold leading-tight ${t.textM}`}>累積花費</span>
                                       </div>
                                    </div>
                                    
                                    {/* 中間虛線分隔線 */}
                                    <div className="h-12 border-l-2 border-dashed border-[#0EA5E9]/30 mx-3 sm:mx-5 relative z-10"></div>
                                    
                                    {/* 右側：總金額 */}
                                    <div className="text-right shrink-0 relative z-10">
                                       <span className="font-black text-3xl sm:text-4xl text-[#0EA5E9] drop-shadow-sm tracking-tighter">
                                          $ {amt.toLocaleString(undefined, {minimumFractionDigits: 0, maximumFractionDigits: 2})}
                                       </span>
                                    </div>
                                 </div>
                               );
                            });
                          })()}
                        </div>
                     </div>
                  )}

                  {/* 🌟 步驟一與四：預算分配與彈性調整面板 (旅行時自動隱藏) */}
                  <div className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} shadow-sm relative overflow-hidden ${settings.travelMode ? 'hidden' : 'block'}`}>
                     
                     {/* 如果選全部帳戶，顯示雙軌；否則顯示單一帳戶詳細拆解 */}
                     {(!ui.filterAccount || ui.filterAccount === 'all') ? (
                       <div className="space-y-4 relative z-10">
                         {/* 🏠 家庭共同預算 (美化升級版) */}
                         <div className={`relative p-5 rounded-[1.5rem] border ${ui.isDark ? 'border-indigo-500/20 bg-indigo-500/5' : 'border-indigo-100 bg-gradient-to-br from-indigo-50 to-white'} overflow-hidden shadow-sm group transition-all hover:shadow-md`}>
                            {/* 角落環境光暈 */}
                            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl -mr-4 -mt-4 pointer-events-none group-hover:scale-110 transition-transform duration-500"></div>
                            
                            <div className="flex justify-between items-center mb-3 relative z-10">
                               <div className="flex items-center gap-3">
                                  <div className="p-2 bg-indigo-500/10 rounded-[0.85rem] text-indigo-600 dark:text-indigo-400 shadow-inner">
                                     <Home className="w-4 h-4"/>
                                  </div>
                                  <span className={`text-[15px] font-extrabold ${t.text}`}>共同家用</span>
                               </div>
                               <div className="text-right">
                                  <span className={`text-[9px] font-bold ${t.textM} block mb-0.5`}>總可用分配</span>
                                  <span className="font-black text-sm text-indigo-600 dark:text-indigo-400 drop-shadow-sm">${fourSteps.joint.usable.toLocaleString()}</span>
                               </div>
                            </div>
                            
                            <div className={`flex justify-between items-end relative z-10 pt-3 border-t border-dashed ${ui.isDark ? 'border-indigo-500/20' : 'border-indigo-200'}`}>
                               <span className={`text-[11px] font-bold ${t.textM}`}>剩餘可運用</span>
                               <span className={`font-black text-[1.75rem] leading-none drop-shadow-sm tracking-tight ${fourSteps.joint.remain < 0 ? 'text-rose-500' : t.text}`}>
                                  ${fourSteps.joint.remain.toLocaleString()}
                               </span>
                            </div>
                         </div>

                         {/* 👤 個人零用預算 (美化升級版) */}
                         <div className={`relative p-5 rounded-[1.5rem] border ${ui.isDark ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-emerald-100 bg-gradient-to-br from-emerald-50 to-white'} overflow-hidden shadow-sm group transition-all hover:shadow-md`}>
                            {/* 角落環境光暈 */}
                            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl -mr-4 -mt-4 pointer-events-none group-hover:scale-110 transition-transform duration-500"></div>
                            
                            <div className="flex justify-between items-center mb-3 relative z-10">
                               <div className="flex items-center gap-3">
                                  <div className="p-2 bg-emerald-500/10 rounded-[0.85rem] text-emerald-600 dark:text-emerald-400 shadow-inner">
                                     <Wallet className="w-4 h-4"/>
                                  </div>
                                  <span className={`text-[15px] font-extrabold ${t.text}`}>個人零用</span>
                               </div>
                               <div className="text-right">
                                  <span className={`text-[9px] font-bold ${t.textM} block mb-0.5`}>總可用分配</span>
                                  <span className="font-black text-sm text-emerald-600 dark:text-emerald-400 drop-shadow-sm">${fourSteps.personal.usable.toLocaleString()}</span>
                               </div>
                            </div>
                            
                            <div className={`flex justify-between items-end relative z-10 pt-3 border-t border-dashed ${ui.isDark ? 'border-emerald-500/20' : 'border-emerald-200'}`}>
                               <span className={`text-[11px] font-bold ${t.textM}`}>剩餘可運用</span>
                               <span className={`font-black text-[1.75rem] leading-none drop-shadow-sm tracking-tight ${fourSteps.personal.remain < 0 ? 'text-rose-500' : t.text}`}>
                                  ${fourSteps.personal.remain.toLocaleString()}
                               </span>
                            </div>
                         </div>
                       </div>
                     ) : (
                       <div className="space-y-4 relative z-10">
                         <div className="flex justify-between items-end">
                           <span className={`text-xs font-bold ${t.textM}`}>帳戶總預算</span>
                           <span className="font-black text-lg">${fourSteps.current.total.toLocaleString()}</span>
                         </div>
                         <div className="flex justify-between items-end text-rose-500">
                           <span className="text-xs font-bold">已扣固定帳單</span>
                           <span className="font-black text-lg">-${fourSteps.current.bills.toLocaleString()}</span>
                         </div>
                         <div className="flex justify-between items-end text-emerald-500 border-b border-dashed border-stone-200 dark:border-stone-700 pb-4">
                           <span className="text-xs font-bold">已扣目標存款</span>
                           <span className="font-black text-lg">-${fourSteps.current.savings.toLocaleString()}</span>
                         </div>
                         <div className="flex justify-between items-end pt-2">
                           <span className={`text-sm font-bold ${t.text}`}>分配日常可用</span>
                           <span className="font-black text-3xl text-indigo-500 drop-shadow-sm">${fourSteps.current.usable.toLocaleString()}</span>
                         </div>
                       </div>
                     )}

                     {/* 步驟四：彈性調整 (共通) */}
                     <div className={`mt-4 p-5 rounded-2xl ${t.bg} border ${t.border} shadow-inner relative z-10`}>
                       <div className="flex justify-between items-center mb-3">
                          <span className={`text-xs font-bold ${t.textM}`}>目前帳戶總剩餘</span>
                          <span className={`font-black text-2xl ${fourSteps.current.remain < 0 ? 'text-rose-500' : t.text}`}>${fourSteps.current.remain.toLocaleString()}</span>
                       </div>
                       <div className="flex justify-between items-center">
                          <span className={`text-xs font-bold ${t.textM}`}>建議每日安全額度</span>
                          <span className="font-black text-xl text-emerald-500">${fourSteps.safeDailySpend.toLocaleString()}</span>
                       </div>
                     </div>
                  </div>

                  {/* 帳戶與幣別篩選器 (作為側邊控制台) */}
                  <div className="flex flex-col gap-2">
                    <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.cardInner} overflow-x-auto hide-scrollbar gap-1 shadow-sm`}>
                       <button onClick={() => updateUi({ filterAccount: 'all' })} className={`shrink-0 px-4 py-2 font-bold text-sm rounded-xl transition-all ${(!ui.filterAccount || ui.filterAccount === 'all') ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>全部帳戶</button>
                       {activeAccounts.map(a => (
                          <button key={a.id} onClick={() => updateUi({ filterAccount: a.id })} className={`shrink-0 px-4 py-2 font-bold text-sm rounded-xl transition-all ${ui.filterAccount === a.id ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>{a.name}</button>
                       ))}
                    </div>
                    {/* 🌟 只有開啟旅行模式時，才顯示外幣明細過濾按鈕 */}
                    {settings.travelMode && (
                      <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm animate-in fade-in slide-in-from-top-2`}>
                         <button onClick={() => updateUi({ filterCurrency: 'all' })} className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${(!ui.filterCurrency || ui.filterCurrency === 'all') ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>全幣別</button>
                         <button onClick={() => updateUi({ filterCurrency: 'twd' })} className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${ui.filterCurrency === 'twd' ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>台幣明細</button>
                         <button onClick={() => updateUi({ filterCurrency: 'foreign' })} className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${ui.filterCurrency === 'foreign' ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>外幣明細</button>
                      </div>
                    )}
                  </div>

                </div>

                {/* 🖥️ 右欄 (交易明細與操作區) - 佔據桌機 65% 寬度 */}
                <div className="w-full md:w-[65%] flex flex-col gap-6">
                  
                  {/* 🌟 步驟二：每日記錄 (降低阻力面板) */}
                  <div className={`p-2 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex gap-2 items-center`}>
                    <button onClick={() => updateUi({ modal: 'ai' })} className={`flex-1 py-4 rounded-xl font-bold text-sm ${t.primary} ${t.primaryBtnText} flex items-center justify-center gap-2 active:scale-95 shadow-md transition-all hover:brightness-110`}>
                       <Mic className="w-5 h-5"/> 語音隨手記 (推薦)
                    </button>
                    <button onClick={() => handleOpenTx(null)} className={`flex-1 py-4 rounded-xl font-bold text-sm ${t.bg} border ${t.border} flex items-center justify-center gap-2 active:scale-95 shadow-sm transition-all hover:text-indigo-500`}>
                       <Plus className="w-5 h-5"/> 手動精細輸入
                    </button>
                  </div>

                  {/* 對帳模式搜尋與過濾器 */}
                  <div className="flex flex-col gap-3">
                    <div className="flex gap-3">
                      <div className="relative flex-1 group">
                        <Search className={`w-6 h-6 ${t.textM} absolute left-5 top-1/2 -translate-y-1/2 transition-colors`} />
                        <input type="text" value={ui.search} onChange={e => updateUi({ search: e.target.value })} placeholder="搜尋對帳明細、備註..." className={`w-full ${t.cardInner} font-bold py-4 pl-14 pr-5 text-base rounded-2xl border ${t.border} shadow-sm focus:outline-none focus:ring-2 ${t.ring} transition-all`} />
                      </div>
                      <button onClick={() => updateUi({ modal: 'tags' })} className={`p-4 rounded-2xl border ${ui.filterTags.length > 0 ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md` : `${t.cardInner} ${t.textM} ${t.border}`} shadow-sm active:scale-95 transition-all`}>
                        <Filter className="w-6 h-6" />
                      </button>
                    </div>
                    
                    <div className="flex items-center gap-2">
                       {/* 開始日期 */}
                       <div className={`relative flex items-center flex-1 p-3 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm focus-within:ring-2 ${t.ring} transition-all`}>
                         <Calendar className={`w-4 h-4 ${t.textM} mr-2 shrink-0`} />
                         <span className={`w-full font-bold text-sm ${ui.searchDateStart ? t.text : t.textM}`}>
                           {ui.searchDateStart ? ui.searchDateStart.replace(/-/g, '/') : '開始日期'}
                         </span>
                         <input type="date" value={ui.searchDateStart || ''} onChange={e => updateUi({ searchDateStart: e.target.value })} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                       </div>
                       
                       <span className={`font-bold text-sm ${t.textM}`}>至</span>
                       
                       {/* 結束日期 */}
                       <div className={`relative flex items-center flex-1 p-3 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm focus-within:ring-2 ${t.ring} transition-all`}>
                         <Calendar className={`w-4 h-4 ${t.textM} mr-2 shrink-0`} />
                         <span className={`w-full font-bold text-sm ${ui.searchDateEnd ? t.text : t.textM}`}>
                           {ui.searchDateEnd ? ui.searchDateEnd.replace(/-/g, '/') : '結束日期'}
                         </span>
                         <input type="date" value={ui.searchDateEnd || ''} onChange={e => updateUi({ searchDateEnd: e.target.value })} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                       </div>
                       
                       {/* 清除按鈕 */}
                       {(ui.searchDateStart || ui.searchDateEnd) && (
                         <button onClick={() => updateUi({ searchDateStart: '', searchDateEnd: '' })} className={`relative z-10 p-3 rounded-2xl ${t.cardInner} border ${t.border} shadow-sm active:scale-95 text-rose-500 hover:bg-rose-500/10 transition-all`}><X className="w-5 h-5" /></button>
                       )}
                    </div>
                  </div>

                  {/* 🌟 步驟三：週與月結算檢視卡片 (旅行模式下自動隱藏) */}
                  {!settings.travelMode && (
                    <div className={`p-5 flex flex-col gap-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-500`}>
                       <div className="flex justify-between items-center">
                         <span className="font-bold text-sm flex items-center gap-2"><Target className="w-5 h-5"/> 本月非必要開銷</span>
                         <div className="text-right">
                            <span className="font-black text-xl">${(fourSteps.monthlyNonEssential || 0).toLocaleString()}</span>
                            <span className="text-xs font-bold opacity-70 ml-1">/ 月可用 ${(fourSteps.current?.usable || 0).toLocaleString()}</span>
                         </div>
                       </div>
                       <div className="border-t border-indigo-500/20"></div>
                       <div className="flex justify-between items-center">
                         <span className="font-bold text-sm flex items-center gap-2"><Calendar className="w-5 h-5"/> 本週非必要開銷</span>
                         <div className="text-right">
                            <span className="font-black text-xl">${(fourSteps.weeklyNonEssential || 0).toLocaleString()}</span>
                            <span className="text-xs font-bold opacity-70 ml-1">/ 週限額 ${(fourSteps.weeklyBudget || 0).toLocaleString()}</span>
                         </div>
                       </div>
                    </div>
                  )}

                  {/* 對帳模式明細列表 (優化為緊湊列表感) */}
                  <div className={`p-5 rounded-[2rem] border ${t.border} ${t.cardInner} shadow-sm flex-1 space-y-4`}>
                    <div className="flex justify-between items-center px-1 mb-2 border-b border-dashed border-stone-200 dark:border-stone-700 pb-3">
                      <h3 className="text-lg font-black tracking-wider">交易明細核實</h3>
                      <div className="flex gap-2 items-center">
                        <span className={`text-xs font-bold ${t.textM} mr-1`}>{currentPage} / {totalPages}</span>
                        <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className={`p-1.5 rounded-full ${t.bg} border ${t.border} shadow-sm active:scale-95 disabled:opacity-30 disabled:hover:text-inherit`}><ChevronLeft className={`w-4 h-4 ${t.textM}`}/></button>
                        <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0} className={`p-1.5 rounded-full ${t.bg} border ${t.border} shadow-sm active:scale-95 disabled:opacity-30 disabled:hover:text-inherit`}><ChevronRight className={`w-4 h-4 ${t.textM}`}/></button>
                      </div>
                    </div>
                    
                    {paginatedTx.length === 0 ? (
                      <div className={`text-center py-16 font-bold text-lg ${t.textM} bg-black/5 dark:bg-white/5 rounded-3xl border border-dashed ${t.border}`}>目前尚無交易紀錄</div>
                    ) : paginatedTx.map(tx => {
                      const catObj = data.categories.expense.find(c=>c.name===tx.category) || data.categories.income.find(c=>c.name===tx.category);
                      const icon = catObj ? catObj.icon : '📝';
                      
                      return (
                        <div key={tx.id} onClick={() => handleOpenTx(tx)} className={`p-4 rounded-2xl flex items-center gap-4 border border-transparent cursor-pointer active:scale-[0.99] ${ui.isDark ? 'bg-[#1C2130] hover:border-[#2D3348]' : 'bg-stone-50 hover:bg-white hover:border-[#F0EBE1] hover:shadow-md'} relative overflow-hidden transition-all group`}>
                          
                          <div className={`flex flex-col items-center justify-center shrink-0 w-12 h-12 rounded-xl ${t.bg} border ${t.border} shadow-inner`}>
                             <span className={`text-[9px] font-black ${t.primaryText} uppercase`}>{new Date(tx.date).toLocaleDateString('en-US', {month:'short'})}</span>
                             <span className="text-lg font-black leading-none">{tx.date.split('-')[2]}</span>
                          </div>

                          <div className="flex-1 truncate pr-2">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-lg">{icon}</span>
                              <p className="font-extrabold text-base truncate">{tx.type === 'transfer' ? '轉帳' : tx.category}</p>
                            </div>
                            <div className="flex gap-1.5 flex-wrap items-center">
                            {tx.recordTime && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${t.bg} border ${t.border} ${t.textM}`}>{tx.recordTime}</span>}
                            {tx.isNonEssential && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-500`}>非必要</span>}
                            {tx.note && <span className={`text-[11px] font-bold ${t.textM} truncate max-w-[120px]`}>{tx.note}</span>}
                            {tx.tags?.map(tg => <span key={tg} className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold bg-[#E3B59B]/10 ${t.primaryText}`}>#{tg}</span>)}
                          </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 pl-2 border-l border-dashed border-stone-200 dark:border-stone-700">
                            <span className={`font-black text-lg drop-shadow-sm ${tx.type === 'expense' ? t.text : tx.type === 'income' ? 'text-emerald-500' : t.textM}`}>
                              {tx.type === 'expense' ? '-' : tx.type === 'income' ? '+' : ''}${tx.amount.toLocaleString()}
                            </span>
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-lg ${t.bg} border ${t.border} ${t.textM}`}>
                               {tx.type === 'transfer' ? `${data.accounts.find(a=>a.id===tx.fromAccountId)?.name}➔` : data.accounts.find(a=>a.id===tx.accountId)?.name}
                            </span>
                          </div>

                          {/* 桌機 hover 快速刪除鈕（手機可直接點卡片進編輯頁面刪除） */}
                          <div className={`hidden sm:flex absolute right-0 inset-y-0 items-center justify-center gap-1.5 pl-6 pr-3 bg-gradient-to-l ${ui.isDark ? 'from-[#1C2130] via-[#1C2130]' : 'from-white via-white'} to-transparent translate-x-full group-hover:translate-x-0 transition-transform duration-300`}>
                             <button onClick={(e) => { e.stopPropagation(); handleOpenTx(tx); }} className={`p-2 rounded-full ${t.bg} border ${t.border} text-stone-500 hover:${t.primaryText} shadow-sm active:scale-95`}><Edit3 size={14} /></button>
                             <button onClick={(e) => { e.stopPropagation(); confirmDel('確定刪除？', () => updateDoc(getDocRef('shared_ledger', tx.id), {isDeleted: true, deletedAt: serverTimestamp()})); }} className={`p-2 rounded-full bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/50 text-red-500 shadow-sm active:scale-95`}><Trash2 size={14} /></button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                </div>
              </div>
            )}
            
           {/* ================= 帳戶 Tab ================= */}
            {ui.tab === 'wallets' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                
                {/* 🌟 全帳號：三分離資產與實際可用現金儀表板 */}
                <div className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} shadow-sm relative overflow-hidden space-y-5`}>
                  <div className="flex justify-between items-end relative z-10 border-b border-dashed border-stone-200 dark:border-stone-700 pb-5">
                    <div>
                      <p className={`text-sm font-bold ${t.textM} mb-1`}>全帳號總資產</p>
                      <h2 className="text-3xl font-black drop-shadow-sm">${totalAssets.toLocaleString()}</h2>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${t.textM} mb-1 flex items-center justify-end gap-1`}>實際可動資金 <Sparkles className="w-3 h-3 text-amber-500"/></p>
                      <h2 className={`text-4xl font-black drop-shadow-sm ${t.primaryText}`}>
                        ${(() => {
                           // 1. 活存總額 (排除設定為不可動用的帳戶)
                           const usableBal = activeAccounts.filter(a => !a.isUntouchable).reduce((sum, a) => sum + (accBal[a.id] || 0), 0);
                           // 2. 扣除本月待繳帳單與待存計畫
                           const unpaidBills = data.bills.filter(b => !b.isPaid).reduce((sum, b) => sum + Number(b.amount), 0);
                           const unpaidSavings = data.savings.filter(s => !s.isSaved).reduce((sum, s) => sum + Number(s.amount), 0);
                           return (usableBal - unpaidBills - unpaidSavings).toLocaleString();
                        })()}
                      </h2>
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center relative z-10 pt-1">
                    <div className="flex gap-6">
                      <div>
                        <p className={`text-[10px] font-bold ${t.textM} uppercase tracking-wider`}>待繳固定開銷</p>
                        <p className="text-lg font-black text-rose-500">${data.bills.filter(b => !b.isPaid).reduce((sum, b) => sum + Number(b.amount), 0).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className={`text-[10px] font-bold ${t.textM} uppercase tracking-wider`}>待存不可動資金</p>
                        <p className="text-lg font-black text-emerald-500">${data.savings.filter(s => !s.isSaved).reduce((sum, s) => sum + Number(s.amount), 0).toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                  <div className={`absolute -bottom-10 -right-10 w-40 h-40 bg-gradient-to-tl ${ui.isDark ? 'from-[#E3B59B]/10' : 'from-indigo-500/10'} to-transparent rounded-full blur-[30px] pointer-events-none`}></div>
                </div>

                {/* 🌟 待處理快捷清單 (升級 iOS 聚合式列表) */}
                {(data.bills.filter(b => !b.isPaid).length > 0 || data.savings.filter(s => !s.isSaved).length > 0) && (
                   <div className="space-y-2">
                     <h3 className={`font-bold text-xs ${t.textM} px-2 flex items-center gap-1.5`}><AlertTriangle className="w-3.5 h-3.5 text-amber-500"/> 本月待處理事項</h3>
                     <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex flex-col overflow-hidden`}>
                       {data.bills.filter(b => !b.isPaid).map((b, i, arr) => (
                          <div key={b.id} className={`p-3.5 flex justify-between items-center ${(i !== arr.length - 1 || data.savings.filter(s => !s.isSaved).length > 0) ? `border-b ${t.border}` : ''} hover:bg-black/5 dark:hover:bg-white/5 transition-all`}>
                            <div className="flex gap-3 items-center">
                              <div className={`text-xl ${t.bg} w-10 h-10 flex justify-center items-center rounded-full shadow-inner`}>{b.icon}</div>
                              <div>
                                <div className="font-bold text-sm">{b.name}</div>
                                <div className={`text-[10px] font-bold text-rose-500 mt-0.5`}>待繳 ${b.amount.toLocaleString()}</div>
                              </div>
                            </div>
                            <button onClick={() => handleOneClickPay(b)} className={`px-4 py-2 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 active:scale-95 transition-all flex items-center gap-1`}>
                              <Check className="w-3.5 h-3.5"/> 繳費
                            </button>
                          </div>
                       ))}
                       {data.savings.filter(s => !s.isSaved).map((s, i, arr) => (
                          <div key={s.id} className={`p-3.5 flex justify-between items-center ${i !== arr.length - 1 ? `border-b ${t.border}` : ''} hover:bg-black/5 dark:hover:bg-white/5 transition-all`}>
                            <div className="flex gap-3 items-center">
                              <div className={`text-xl ${t.bg} w-10 h-10 flex justify-center items-center rounded-full shadow-inner`}>{s.icon}</div>
                              <div>
                                <div className="font-bold text-sm">{s.name}</div>
                                <div className={`text-[10px] font-bold text-emerald-500 mt-0.5`}>待存 ${s.amount.toLocaleString()}</div>
                              </div>
                            </div>
                            <button onClick={() => handleOneClickSaving(s)} className={`px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 active:scale-95 transition-all flex items-center gap-1`}>
                              <Check className="w-3.5 h-3.5"/> 存入
                            </button>
                          </div>
                       ))}
                     </div>
                   </div>
                )}
                
                <div className="space-y-4">
                    <h3 className={`font-bold text-sm ${t.textM} px-2`}>活動帳戶</h3>
                    
                    {/* 🌟 改回 grid-cols-2 (雙排)，並採用微縮極簡設計 */}
                    <div className="grid grid-cols-2 gap-3 sm:gap-4">
                      {activeAccounts.map(a => (
                        <div key={a.id} className={`p-4 rounded-[1.5rem] ${t.cardInner} shadow-sm border ${t.border} relative flex flex-col justify-between hover:shadow-md transition-all group`}>
                          
                          {/* 🌟 上半部：圖示與名稱縮排 */}
                          <div className="flex items-center gap-2 mb-2">
                            <div className="text-3xl drop-shadow-sm shrink-0">{a.icon}</div>
                            <div className="flex-1 min-w-0">
                              <span className="font-extrabold text-sm truncate block">{a.name}</span>
                            </div>
                          </div>
                          
                          {/* 🌟 中間：總金額 */}
                          <div className="text-xl font-black drop-shadow-sm mb-1 truncate">
                            ${(accBal[a.id] || 0).toLocaleString()}
                          </div>

                          {/* 🌟 限額微型字體 (無設定時保留高度避免跳動) */}
                          <div className={`text-[9px] font-bold ${t.textM} h-3 truncate mb-2`}>
                            {(a.singleLimit > 0 || a.monthlyLimit > 0) ? (
                              a.monthlyLimit > 0 ? `月限 $${a.monthlyLimit.toLocaleString()}` : `單筆 $${a.singleLimit.toLocaleString()}`
                            ) : ''}
                          </div>
                          
                          {/* 🌟 下半部：極致微縮按鈕區，保證絕不破版 */}
                          <div className={`flex items-center justify-end gap-1.5 pt-2 border-t border-dashed ${ui.isDark ? 'border-stone-700' : 'border-stone-200'}`}>
                            <button 
                              onClick={() => updateUi({ modal: 'account', selectedItem: a })} 
                              className={`p-1.5 rounded-full ${t.bg} ${t.textM} hover:${t.primaryText} transition-colors`}
                            ><Edit3 className="w-3.5 h-3.5"/></button>
                            <button 
                              onClick={() => confirmAction('確定要封存此帳戶嗎？', () => updateDoc(getDocRef('shared_accounts', a.id), {isArchived: true}))} 
                              className={`p-1.5 rounded-full ${t.bg} ${t.textM} hover:${t.primaryText} transition-colors`}
                            ><Archive className="w-3.5 h-3.5"/></button>
                            <button 
                              onClick={() => confirmDel('危險操作：確定要刪除帳戶嗎？', () => deleteDoc(getDocRef('shared_accounts', a.id)))} 
                              className={`p-1.5 rounded-full ${t.bg} ${t.textM} hover:text-red-500 transition-colors`}
                            ><Trash2 className="w-3.5 h-3.5"/></button>
                          </div>
                        </div>
                      ))}
                      
                      {/* 新增帳戶按鈕也配合變小巧 */}
                      <div onClick={() => updateUi({ modal: 'account' })} className={`bg-transparent border-2 border-dashed ${t.border} rounded-[1.5rem] p-4 flex flex-col items-center justify-center ${t.textM} cursor-pointer min-h-[130px] hover:border-[#E3B59B] hover:${t.primaryText} hover:bg-[#E3B59B]/10 transition-all active:scale-95`}>
                        <Plus className="w-8 h-8 mb-2"/>
                        <span className="text-sm font-bold">新增帳戶</span>
                      </div>
                    </div>
                </div>

                {data.accounts.filter(a => a.isArchived).length > 0 && (
                   <div className="space-y-4 pt-6">
                      <h3 className={`font-bold text-sm ${t.textM} px-2 flex items-center gap-2`}><Archive className="w-4 h-4"/>已封存帳戶</h3>
                      <div className="grid grid-cols-2 gap-4 opacity-60 hover:opacity-100 transition-opacity grayscale hover:grayscale-0">
                         {data.accounts.filter(a => a.isArchived).map(a => (
                           <div key={a.id} className={`p-6 rounded-3xl ${t.cardInner} shadow-sm border ${t.border} relative group flex flex-col`}>
                             <div className="flex items-center gap-3 mb-4">
                               <span className="text-4xl">{a.icon}</span>
                               <span className="font-bold text-lg truncate">{a.name}</span>
                             </div>
                             <div className="text-3xl font-black">${(accBal[a.id] || 0).toLocaleString()}</div>
                             <div className="flex justify-end mt-4 pt-4 border-t border-transparent group-hover:border-stone-100 dark:group-hover:border-[#2D3348] gap-2 opacity-0 group-hover:opacity-100 transition-all">
                                <button onClick={() => updateDoc(getDocRef('shared_accounts', a.id), {isArchived: false})} className={`p-2.5 rounded-full ${t.bg} ${t.textM} hover:text-emerald-500 transition-colors shadow-sm`} title="解除封存">
                                  <ArchiveRestore className="w-4 h-4"/>
                                </button>
                                <button onClick={() => confirmDel('危險操作：確定要刪除帳戶嗎？', () => deleteDoc(getDocRef('shared_accounts', a.id)))} className={`p-2.5 rounded-full ${t.bg} ${t.textM} hover:text-red-500 transition-colors shadow-sm`}>
                                  <Trash2 className="w-4 h-4"/>
                                </button>
                             </div>
                           </div>
                         ))}
                      </div>
                   </div>
                )}
              </div>
            )}

            {/* ================= 統計 Tab ================= */}
            {ui.tab === 'stats' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                
                {/* 🌟 帳戶與幣別雙層篩選器 */}
                 <div className="flex flex-col gap-2">
                   <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.cardInner} overflow-x-auto hide-scrollbar gap-1 shadow-sm`}>
                      <button onClick={() => updateUi({ filterAccount: 'all' })} className={`shrink-0 px-4 py-2 font-bold text-sm rounded-xl transition-all ${(!ui.filterAccount || ui.filterAccount === 'all') ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>全部帳戶</button>
                      {activeAccounts.map(a => (
                         <button key={a.id} onClick={() => updateUi({ filterAccount: a.id })} className={`shrink-0 px-4 py-2 font-bold text-sm rounded-xl transition-all ${ui.filterAccount === a.id ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>{a.name}</button>
                      ))}
                   </div>
                   
                   {/* 🌟 只有開啟旅行模式時，才顯示幣別切換按鈕 */}
                   {settings.travelMode && (
                     <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm animate-in fade-in slide-in-from-top-2`}>
                        <button onClick={() => updateUi({ filterCurrency: 'all' })} className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${(!ui.filterCurrency || ui.filterCurrency === 'all') ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>全幣別</button>
                        <button onClick={() => updateUi({ filterCurrency: 'twd' })} className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${ui.filterCurrency === 'twd' ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>台幣明細</button>
                        <button onClick={() => updateUi({ filterCurrency: 'foreign' })} className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${ui.filterCurrency === 'foreign' ? `${t.bg} shadow-md ${t.primaryText}` : t.textM}`}>外幣明細</button>
                     </div>
                   )}
                 </div>

                 {/* 🌟 日期模式切換 (加入行事曆) */}
                 <div className={`flex ${t.cardInner} p-1.5 rounded-2xl border ${t.border} shadow-sm overflow-x-auto hide-scrollbar gap-1`}>
                   <button onClick={() => updateUi({ statsView: 'month' })} className={`shrink-0 flex-1 px-2 py-3 rounded-xl text-sm font-bold transition-all ${ui.statsView === 'month' ? `${t.bg} ${t.text} shadow-md` : t.textM}`}>當月分析</button>
                   <button onClick={() => updateUi({ statsView: 'calendar' })} className={`shrink-0 flex-1 px-2 py-3 rounded-xl text-sm font-bold transition-all ${ui.statsView === 'calendar' ? `${t.bg} ${t.text} shadow-md` : t.textM}`}>行事曆</button>
                   <button onClick={() => updateUi({ statsView: 'year' })} className={`shrink-0 flex-1 px-2 py-3 rounded-xl text-sm font-bold transition-all ${ui.statsView === 'year' ? `${t.bg} ${t.text} shadow-md` : t.textM}`}>年度總結</button>
                   <button onClick={() => updateUi({ statsView: 'custom' })} className={`shrink-0 flex-1 px-2 py-3 rounded-xl text-sm font-bold transition-all ${ui.statsView === 'custom' ? `${t.bg} ${t.text} shadow-md` : t.textM}`}>自訂區間</button>
                 </div>
                 
                 <div className="flex justify-between items-center px-2 pt-2 mb-2">
                   {ui.statsView === 'custom' ? (
                      <div className="flex gap-2 w-full items-center">
                         <div className="relative flex-1 group">
                           <div className={`flex items-center justify-between p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm group-focus-within:ring-2 ${t.ring} transition-all`}>
                             <div className="flex items-center gap-2">
                               <Calendar className={`w-5 h-5 ${t.textM}`} />
                               <span className={`font-bold text-sm ${ui.dateRange.start ? t.text : t.textM}`}>{ui.dateRange.start ? ui.dateRange.start.replace(/-/g, '/') : 'mm/dd/yyyy'}</span>
                             </div>
                             <Calendar className={`w-4 h-4 ${t.textM} opacity-50`} />
                           </div>
                           <input type="date" value={ui.dateRange.start} onChange={e=>updateUi({dateRange:{...ui.dateRange, start: e.target.value}})} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                         </div>
                         <span className={`self-center ${t.textM} font-bold`}>至</span>
                         <div className="relative flex-1 group">
                           <div className={`flex items-center justify-between p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm group-focus-within:ring-2 ${t.ring} transition-all`}>
                             <div className="flex items-center gap-2">
                               <Calendar className={`w-5 h-5 ${t.textM}`} />
                               <span className={`font-bold text-sm ${ui.dateRange.end ? t.text : t.textM}`}>{ui.dateRange.end ? ui.dateRange.end.replace(/-/g, '/') : 'mm/dd/yyyy'}</span>
                             </div>
                             <Calendar className={`w-4 h-4 ${t.textM} opacity-50`} />
                           </div>
                           <input type="date" value={ui.dateRange.end} onChange={e=>updateUi({dateRange:{...ui.dateRange, end: e.target.value}})} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                         </div>
                      </div>
                   ) : (
                      <button onClick={() => updateUi({ modal: 'date' })} className={`flex items-center gap-1.5 font-bold text-lg ${t.cardInner} px-5 py-2.5 rounded-xl shadow-sm border ${t.border} active:scale-95 transition-all`}>
                        {ui.date.getFullYear()}年{ui.statsView === 'month' ? `${ui.date.getMonth() + 1}月` : '全年度'} <ChevronDown className="w-5 h-5 ml-1" />
                      </button>
                   )}
                 </div>

                 {/* 🌟 趨勢折線圖 (僅年度顯示) */}
                 {ui.statsView === 'year' && <LineChart data={yearTrendData} t={t} />}

                 {/* 🌟 行事曆視角 (Calendar View) */}
                 {ui.statsView === 'calendar' && (
                   <div className={`${t.cardInner} p-4 sm:p-5 rounded-[2.5rem] border ${t.border} shadow-sm animate-in fade-in zoom-in-95 duration-300 mt-4`}>
                      <div className="grid grid-cols-7 gap-1 text-center mb-4">
                         {['日','一','二','三','四','五','六'].map(d => <div key={d} className={`text-xs font-black ${t.textM}`}>{d}</div>)}
                      </div>
                      <div className="grid grid-cols-7 gap-1.5">
                         {(() => {
                            const year = ui.date.getFullYear();
                            const month = ui.date.getMonth();
                            const firstDay = new Date(year, month, 1).getDay();
                            const daysInMonth = new Date(year, month + 1, 0).getDate();
                            const days = Array(firstDay).fill(null).concat(Array.from({length: daysInMonth}, (_, i) => i + 1));
                            
                            const dailyData = {};
                            filteredBaseTxs.forEach(tx => {
                               const day = parseInt(tx.date.split('-')[2], 10);
                               if (!dailyData[day]) dailyData[day] = { exp: 0, inc: 0 };
                               if (tx.type === 'expense') dailyData[day].exp += tx.amount;
                               if (tx.type === 'income') dailyData[day].inc += tx.amount;
                            });

                            return days.map((d, i) => (
                               <div key={i} onClick={() => d && updateUi({ searchDateStart: `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`, searchDateEnd: `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`, tab: 'home' })} 
                                    className={`min-h-[75px] p-1.5 sm:p-2 rounded-2xl border ${d ? `${t.border} ${t.bg} hover:shadow-md cursor-pointer transition-all active:scale-95 flex flex-col` : 'border-transparent'}`}>
                                  {d && (
                                    <>
                                      <span className={`text-[11px] font-black w-6 h-6 flex items-center justify-center rounded-full mb-1 ${new Date().getDate() === d && new Date().getMonth() === month && new Date().getFullYear() === year ? 'bg-indigo-500 text-white shadow-sm' : t.textM}`}>{d}</span>
                                      <div className="mt-auto space-y-1 w-full overflow-hidden">
                                        {dailyData[d]?.inc > 0 && <p className="text-[9px] font-black text-emerald-500 bg-emerald-500/10 rounded px-1 py-0.5 truncate border border-emerald-500/20 w-full text-right">+{dailyData[d].inc}</p>}
                                        {dailyData[d]?.exp > 0 && <p className="text-[9px] font-black text-rose-500 bg-rose-500/10 rounded px-1 py-0.5 truncate border border-rose-500/20 w-full text-right">-{dailyData[d].exp}</p>}
                                      </div>
                                    </>
                                  )}
                               </div>
                            ));
                         })()}
                      </div>
                   </div>
                 )}

                 {/* 🌟 收支動態切換按鈕 */}
                 <div className={`flex ${t.cardInner} p-1.5 rounded-2xl border ${t.border} shadow-sm mb-4`}>
                   <button onClick={() => updateUi({ chartView: 'expense' })} className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${ui.chartView === 'expense' ? `bg-rose-500/10 text-rose-500 shadow-sm` : t.textM}`}>支出分析</button>
                   <button onClick={() => updateUi({ chartView: 'income' })} className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${ui.chartView === 'income' ? `bg-emerald-500/10 text-emerald-500 shadow-sm` : t.textM}`}>收入分析</button>
                 </div>

                 {/* 🌟 雙同心圓環儀表板 */}
                 <div className={`${t.cardInner} rounded-[2.5rem] p-8 border ${t.border} shadow-sm flex flex-col items-center relative overflow-hidden`}>
                 
                  {/* 背景裝飾光暈 */}
                  <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-[80px] opacity-20 pointer-events-none transition-colors duration-1000 ${ui.chartView === 'expense' ? 'bg-rose-500' : 'bg-emerald-500'}`}></div>

                  <div className="relative w-64 h-64 flex items-center justify-center mb-8 z-10">
                    <svg className="w-full h-full transform -rotate-90 drop-shadow-xl" viewBox="0 0 100 100">
                      {/* 外圈：總收入 (翡翠綠) - 半徑 42 */}
                      <circle cx="50" cy="50" r="42" fill="transparent" stroke={ui.isDark ? "#2D3348" : "#F4F4F5"} strokeWidth="8" />
                      <circle cx="50" cy="50" r="42" fill="transparent" stroke="#10B981" strokeWidth="8" 
                              strokeDasharray="263.89" 
                              strokeDashoffset={263.89 * (1 - (tStats.inc / (Math.max(tStats.inc, tStats.exp) || 1)))} 
                              className={`donut-ring ${ui.chartView === 'expense' ? 'opacity-30' : 'opacity-100'}`} />
                      
                      {/* 內圈：總支出 (玫瑰紅) - 半徑 30 */}
                      <circle cx="50" cy="50" r="30" fill="transparent" stroke={ui.isDark ? "#2D3348" : "#F4F4F5"} strokeWidth="8" />
                      <circle cx="50" cy="50" r="30" fill="transparent" stroke="#F43F5E" strokeWidth="8" 
                              strokeDasharray="188.49" 
                              strokeDashoffset={188.49 * (1 - (tStats.exp / (Math.max(tStats.inc, tStats.exp) || 1)))} 
                              className={`donut-ring ${ui.chartView === 'income' ? 'opacity-30' : 'opacity-100'}`} />
                    </svg>

                    <div className="absolute flex flex-col items-center justify-center text-center">
                      <span className={`text-[10px] font-black px-3 py-1 rounded-full mb-1 tracking-widest ${ui.chartView === 'expense' ? 'bg-rose-500/20 text-rose-500' : 'bg-emerald-500/20 text-emerald-500'}`}>
                        {ui.chartView === 'expense' ? '內圈：總支出' : '外圈：總收入'}
                      </span>
                      <span className={`text-4xl font-black mt-1 ${t.text} drop-shadow-sm`}>
                        ${(ui.chartView === 'expense' ? tStats.exp : tStats.inc).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className={`w-full relative z-10 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex flex-col overflow-hidden mt-4`}>
                    {chartData.length === 0 ? <div className={`text-center text-sm font-bold ${t.textM} py-8`}>目前沒有資料</div> : chartData.map((item, idx, arr) => (
                      <React.Fragment key={idx}>
                        {/* 分類標題 (加入點擊展開功能) */}
                        <div onClick={() => updateUi({ expandedCat: ui.expandedCat === item.name ? null : item.name })} className={`flex justify-between items-center p-4 cursor-pointer ${idx !== arr.length - 1 && ui.expandedCat !== item.name ? `border-b ${t.border}` : ''} hover:bg-black/5 dark:hover:bg-white/5 transition-colors`}>
                          <div className="flex gap-3 font-bold text-sm items-center">
                             <span className="text-xl drop-shadow-sm">{item.icon}</span> {item.name} 
                             <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform ${ui.expandedCat === item.name ? 'rotate-180' : ''}`}/>
                          </div>
                          <div className="font-black text-base">${item.value.toLocaleString()} <span className={`text-xs font-bold ${t.textM} ml-1`}>({item.percentage}%)</span></div>
                        </div>
                        
                        {/* 展開後的明細列表 */}
                        {ui.expandedCat === item.name && (
                           <div className={`px-4 pb-4 pt-1 bg-black/5 dark:bg-white/5 space-y-2 ${idx !== arr.length - 1 ? `border-b ${t.border}` : ''}`}>
                              {filteredBaseTxs.filter(tx => tx.category === item.name && tx.type === ui.chartView).map(tx => (
                                 <div key={tx.id} className="flex justify-between items-center text-xs py-1.5 border-b border-dashed border-stone-200 dark:border-stone-700 last:border-0">
                                    <div className="flex gap-2 items-center">
                                       <span className={`font-bold ${t.textM}`}>{tx.date.substring(5).replace('-','/')}</span> 
                                       <span className={`font-bold ${t.text} truncate max-w-[120px]`}>{tx.note || tx.category}</span>
                                    </div>
                                    <span className={`font-black ${ui.chartView === 'expense' ? 'text-rose-500' : 'text-emerald-500'}`}>${tx.amount.toLocaleString()}</span>
                                 </div>
                              ))}
                           </div>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className={`${t.cardInner} rounded-[2.5rem] p-7 border ${t.border} shadow-sm`}>
                  <h3 className="font-extrabold text-lg mb-6 flex items-center gap-2"><ArrowRightLeft className="w-6 h-6 text-indigo-500"/> {ui.statsView === 'month' ? '本月' : ui.statsView === 'year' ? '年度' : '區間'}代墊結算</h3>
                  <p className={`text-xs ${t.textM} font-bold mb-5 -mt-4 bg-black/5 dark:bg-white/5 p-2 rounded-lg`}>💡 結算為當前區間內之整體資料</p>
                  {settlement.status === 'settled' ? (
                    <div className={`p-5 text-center font-bold text-emerald-500 bg-emerald-500/10 rounded-2xl text-base flex items-center justify-center gap-2`}>🎉 帳目完全算清！</div>
                  ) : (
                    <div className={`flex items-center justify-between ${t.bg} rounded-2xl p-5 border ${t.border} shadow-inner`}>
                      <div className="flex flex-col items-center">
                        <div className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-sm ${settlement.who === 'husband' ? 'bg-[#EAE0D5]' : 'bg-[#FEF0C7]'}`}>
                          {settlement.who === 'husband' ? '👨' : '👩'}
                        </div>
                        <span className={`text-xs font-bold mt-2 ${t.textM}`}>{settlement.who === 'husband' ? '老公' : '老婆'} (欠款)</span>
                      </div>
                      
                      <div className="flex flex-col items-center flex-1 px-2 relative">
                        <div className="flex items-center justify-center w-full text-rose-500">
                          <ArrowRight className="w-5 h-5 mr-1 animate-pulse" strokeWidth={3} />
                          <span className="text-3xl font-black mx-1 drop-shadow-sm">${Math.round(settlement.amt).toLocaleString()}</span>
                          <ArrowRight className="w-5 h-5 ml-1 animate-pulse" strokeWidth={3} />
                        </div>
                      </div>

                      <div className="flex flex-col items-center">
                        <div className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-sm ${settlement.to === 'husband' ? 'bg-[#EAE0D5]' : 'bg-[#FEF0C7]'}`}>
                          {settlement.to === 'husband' ? '👨' : '👩'}
                        </div>
                        <span className={`text-xs font-bold mt-2 ${t.textM}`}>{settlement.to === 'husband' ? '老公' : '老婆'} (代墊)</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className={`${t.cardInner} rounded-[2.5rem] p-6 border ${t.border} shadow-sm`}>
                  <button onClick={handleCallAI} disabled={isAiLoading} className={`w-full ${t.primary} ${t.primaryBtnText} py-5 rounded-2xl font-bold text-lg flex justify-center items-center gap-2 active:scale-95 shadow-lg disabled:opacity-50 transition-all`}>
                    {isAiLoading ? <Loader2 className="animate-spin w-5 h-5"/> : <Sparkles className="w-5 h-5"/>} 產生理財顧問分析
                  </button>
                  {aiAnalysis && <p className={`mt-5 p-6 ${t.bg} rounded-3xl text-base font-bold leading-relaxed border ${t.border} shadow-inner`}>{aiAnalysis}</p>}
                </div>
              </div>
            )}

            {/* ================= 生活 Tab ================= */}
            {ui.tab === 'life' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* 🌟 生活導覽列 (升級緊湊網格) */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {[
                    { id: 'savings', label: '存錢計畫', icon: <Coins className="w-4 h-4"/> },
                    { id: 'bills', label: '固定帳單', icon: <CalendarClock className="w-4 h-4"/> }, 
                    { id: 'shopping', label: '購物清單', icon: <ShoppingCart className="w-4 h-4"/> }, 
                    { id: 'notes', label: '共同記事', icon: <StickyNote className="w-4 h-4"/> }, 
                    { id: 'events', label: '重要日子', icon: <CalendarHeart className="w-4 h-4"/> },
                    { id: 'goals', label: '夢想撲滿', icon: <Target className="w-4 h-4"/> }
                  ].map(item => (
                    <button key={item.id} onClick={() => updateUi({ subTab: item.id })} className={`py-2.5 rounded-[1rem] text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all border ${ui.subTab === item.id ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md scale-105` : `${t.bg} ${t.border} ${t.textM} hover:shadow-sm`}`}>
                      {item.icon} {item.label}
                    </button>
                  ))}
                </div>
                
                                                  {ui.subTab === 'savings' && (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center px-1 mb-2">
                      <h3 className="text-lg font-black tracking-wider">每月存錢計畫</h3>
                      <button onClick={() => updateUi({ modal: 'saving' })} className={`px-4 py-2 ${t.cardInner} border ${t.border} rounded-xl text-xs font-bold shadow-sm active:scale-95 transition-all`}>+ 新增</button>
                    </div>
                    <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex flex-col overflow-hidden`}>
                      {data.savings.length === 0 ? (
                        <div className={`py-12 text-center text-xs font-bold ${t.textM}`}>沒有設定任何存錢計畫</div>
                      ) : data.savings.map((s, i, arr) => (
                        <div key={s.id} className={`p-4 flex justify-between items-center ${i !== arr.length - 1 ? `border-b ${t.border}` : ''} transition-all ${s.isSaved ? 'opacity-50 grayscale bg-black/5' : 'hover:bg-black/5 dark:hover:bg-white/5'}`}>
                          <div className="flex gap-3 items-center">
                            <div className={`text-2xl ${t.bg} w-12 h-12 flex justify-center items-center rounded-full shadow-inner`}>{s.icon}</div>
                            <div>
                              <div className="font-bold text-base">{s.name}</div>
                              <div className={`text-[10px] font-bold ${t.textM} mt-1`}>{s.isSaved ? `${s.lastSavedMonth > getLocalYYYYMM(new Date()) ? '下期' : '本期'}已${s.lastSavedDate ? `於 ${s.lastSavedDate.substring(5).replace('-', '/')}` : ''}存入` : `每月 ${s.dueDate} 號`} · {activeAccounts.find(a=>a.id===s.accountId)?.name||'未指定'}</div>
                            </div>
                          </div>
                          <div className="flex gap-3 items-center">
                            <span className="font-black text-xl text-indigo-500 drop-shadow-sm">${s.amount}</span>
                            {!s.isSaved && <button onClick={() => doAction(() => updateDoc(getDocRef('shared_savings', s.id), {isSaved: true, lastSavedMonth: getLocalYYYYMM(new Date())}), "已標記為存入")} className={`p-2 rounded-full ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95`}><Check className="w-4 h-4"/></button>}
                            <Trash2 onClick={() => confirmDel('刪除計畫？', () => deleteDoc(getDocRef('shared_savings', s.id)))} className={`w-4 h-4 ${t.textM} hover:text-red-500 cursor-pointer`}/>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {ui.subTab === 'bills' && (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center px-1 mb-2">
                      <h3 className="text-lg font-black tracking-wider">每月固定帳單</h3>
                      <div className="flex gap-2">
                        <button onClick={() => confirmAction('重置所有狀態？', async () => { for(const b of data.bills) if(b.isPaid) await updateDoc(getDocRef('shared_bills', b.id), { isPaid: false, lastPaidMonth: null }); for(const s of data.savings) if(s.isSaved) await updateDoc(getDocRef('shared_savings', s.id), { isSaved: false, lastSavedMonth: null }); })} className={`px-3 py-2 border border-red-500/30 text-red-500 rounded-xl text-[10px] font-bold shadow-sm active:scale-95`}>重置</button>
                        <button onClick={() => updateUi({ modal: 'bill' })} className={`px-4 py-2 ${t.cardInner} border ${t.border} rounded-xl text-xs font-bold shadow-sm active:scale-95`}>+ 新增</button>
                      </div>
                    </div>
                    <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex flex-col overflow-hidden`}>
                      {data.bills.length === 0 ? (
                        <div className={`py-12 text-center text-xs font-bold ${t.textM}`}>沒有固定帳單</div>
                      ) : data.bills.map((b, i, arr) => (
                        <div key={b.id} className={`p-4 flex justify-between items-center ${i !== arr.length - 1 ? `border-b ${t.border}` : ''} transition-all ${b.isPaid ? 'opacity-50 grayscale bg-black/5' : 'hover:bg-black/5 dark:hover:bg-white/5'}`}>
                          <div className="flex gap-3 items-center">
                            <div className={`text-2xl ${t.bg} w-12 h-12 flex justify-center items-center rounded-full shadow-inner`}>{b.icon}</div>
                            <div>
                              <div className="font-bold text-base">{b.name}</div>
                              <div className={`text-[10px] font-bold ${t.textM} mt-1`}>{b.isPaid ? `${b.lastPaidMonth > getLocalYYYYMM(new Date()) ? '下期' : '本期'}已${b.lastPaidDate ? `於 ${b.lastPaidDate.substring(5).replace('-', '/')}` : ''}繳款` : `每月 ${b.dueDate} 號`}</div>
                            </div>
                          </div>
                          <div className="flex gap-2 items-center">
                            <span className="font-black text-xl drop-shadow-sm pr-1">${b.amount}</span>
                            {!b.isPaid && <button onClick={() => handleOneClickPay(b)} className={`p-2 rounded-full ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95`}><Check className="w-4 h-4"/></button>}
                            <button onClick={() => updateUi({ modal: 'bill', selectedItem: b })} className={`p-1.5 rounded-full ${t.bg} ${t.textM} hover:${t.primaryText} shadow-sm`}><Edit3 className="w-3.5 h-3.5"/></button>
                            <Trash2 onClick={() => confirmDel('刪除帳單？', () => deleteDoc(getDocRef('shared_bills', b.id)))} className={`w-4 h-4 ${t.textM} hover:text-red-500 cursor-pointer`}/>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {ui.subTab === 'shopping' && (
                  <div className="space-y-4">
                    <form onSubmit={e => { e.preventDefault(); const v = e.target.item.value.trim(); if(v) doAction(() => addDoc(getCol('shared_shopping'), {text: v, completed: false, createdAt: serverTimestamp()})); e.target.reset(); }} className="flex gap-3 mb-6">
                      <input name="item" placeholder="新增待買物品..." className={`flex-1 px-5 py-4 rounded-2xl border ${t.border} ${t.cardInner} font-bold text-base shadow-sm focus:outline-none focus:ring-2 ${t.ring} transition-all`}/>
                      <button type="submit" className={`px-6 rounded-2xl ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95 transition-all`}><Plus className="w-6 h-6"/></button>
                    </form>
                    
                    {data.shopping.length === 0 ? (
                      <div className={`py-16 text-center text-sm font-bold ${t.textM} ${t.cardInner} rounded-3xl border ${t.border} shadow-sm`}>購物清單空空如也！</div>
                    ) : data.shopping.map(s => (
                      <div key={s.id} className={`p-5 rounded-2xl flex justify-between items-center border ${t.border} ${t.cardInner} shadow-sm hover:shadow-md transition-all`}>
                        <div className="flex gap-4 items-center flex-1 cursor-pointer group" onClick={() => updateDoc(getDocRef('shared_shopping', s.id), {completed: !s.completed})}>
                          <CheckCircle2 className={`w-6 h-6 transition-colors ${s.completed ? 'text-emerald-500' : `${t.textM} group-hover:text-indigo-400`}`}/>
                          <span className={`font-bold text-base transition-all ${s.completed ? 'line-through opacity-50' : ''}`}>{s.text}</span>
                        </div>
                        <Trash2 onClick={() => confirmDel('刪除物品？', () => deleteDoc(getDocRef('shared_shopping', s.id)))} className={`w-5 h-5 ${t.textM} hover:text-red-500 cursor-pointer transition-colors`}/>
                      </div>
                    ))}
                  </div>
                )}

                {ui.subTab === 'notes' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center mb-6 px-2">
                      <div>
                        <h3 className="text-xl font-black">共同記事</h3>
                        <p className={`text-xs font-bold ${t.textM} mt-1`}>記錄生活大小事</p>
                      </div>
                      <button onClick={() => updateUi({ modal: 'note', selectedItem: null })} className={`px-5 py-2.5 ${t.primary} ${t.primaryBtnText} rounded-full text-sm font-bold shadow-md active:scale-95 transition-all`}>
                        + 新增筆記
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      {data.notes.map(n => (
                        <div key={n.id} onClick={() => updateUi({ selectedItem: n, modal: 'note' })} className={`${t.cardInner} border ${t.border} rounded-3xl p-5 cursor-pointer min-h-[160px] relative shadow-sm hover:shadow-md hover:border-indigo-500/30 transition-all group`}>
                          <h4 className={`font-extrabold text-lg mb-2 truncate ${t.text} group-hover:text-indigo-500 transition-colors`}>{n.title}</h4>
                          <p className={`text-xs opacity-80 line-clamp-4 font-bold ${t.textM} leading-relaxed`}>{n.content}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {ui.subTab === 'events' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center mb-6 px-2">
                      <div>
                        <h3 className="text-xl font-black">重要日子倒數</h3>
                        <p className={`text-xs font-bold ${t.textM} mt-1`}>紀念日與行程</p>
                      </div>
                      <button onClick={() => updateUi({ modal: 'event' })} className={`px-5 py-2.5 bg-pink-500/10 text-pink-500 border border-pink-500/20 rounded-full text-sm font-bold shadow-sm active:scale-95 transition-all hover:bg-pink-500/20`}>
                        + 新增日子
                      </button>
                    </div>

                    {data.events.length === 0 ? (
                       <div className={`py-16 text-center text-sm font-bold ${t.textM} ${t.cardInner} rounded-3xl border ${t.border} shadow-sm`}>還沒有設定重要的日子喔！</div>
                    ) : data.events.map(e => { 
                      const d = calculateDaysDiff(e.date); 
                      return (
                        <div key={e.id} className={`p-5 rounded-3xl flex justify-between items-center border ${t.border} ${t.cardInner} shadow-sm hover:shadow-md transition-all`}>
                          <div className="flex gap-4 items-center">
                            <div className="text-3xl bg-pink-500/10 w-14 h-14 flex items-center justify-center rounded-full shadow-inner">{e.icon}</div>
                            <div>
                              <div className="font-bold text-lg">{e.title}</div>
                              <div className={`text-xs font-bold ${t.textM} mt-1`}>{e.date}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-black text-2xl text-pink-500 drop-shadow-sm">{d === 0 ? '今天' : d}</span>
                            <Trash2 onClick={() => confirmDel('刪除日子？', () => deleteDoc(getDocRef('shared_events', e.id)))} className={`w-5 h-5 ${t.textM} hover:text-red-500 cursor-pointer transition-colors`}/>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {ui.subTab === 'goals' && (
                  <div className="space-y-6 animate-in fade-in duration-300">
                 <div className="flex justify-between items-center px-2">
                   <h2 className="text-xl font-black">夢想撲滿</h2>
                   <button onClick={() => updateUi({ modal: 'goal' })} className={`text-sm font-bold ${t.cardInner} border ${t.border} px-5 py-2.5 rounded-full shadow-sm active:scale-95 transition-all hover:border-indigo-500/30`}>+ 新增願望</button>
                 </div>
                 <div className="grid grid-cols-1 gap-5">
                  {data.goals.length === 0 ? (
                    <div className={`${t.cardInner} p-12 rounded-[2rem] border ${t.border} text-center shadow-sm font-bold`}>
                      <Target className={`w-14 h-14 ${t.textM} mx-auto mb-4 opacity-50`} />
                      <p className={`text-base ${t.textM}`}>還沒有設定存錢目標喔！</p>
                    </div>
                  ) : data.goals.map(g => {
                    const prog = Math.min((g.currentAmount / g.targetAmount) * 100, 100); 
                    const isOk = prog >= 100;
                    return (
                      <div key={g.id} className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} shadow-sm relative overflow-hidden transition-all hover:shadow-md`}>
                        <div className="flex justify-between items-center mb-5 pr-8 relative z-10">
                          <div className="font-extrabold text-xl flex items-center gap-2">{isOk ? '🎉' : '🎯'} {g.title}</div>
                          <div className={`text-xs font-black ${t.primaryText} ${t.bg} px-2.5 py-1 rounded-lg border ${t.border}`}>{prog.toFixed(0)}%</div>
                        </div>
                        <div className="flex justify-between items-end mb-3 relative z-10">
                          <span className="text-4xl font-black drop-shadow-sm">${g.currentAmount.toLocaleString()}</span>
                          <span className={`text-sm font-bold ${t.textM}`}>/ ${g.targetAmount.toLocaleString()}</span>
                        </div>
                        <div className={`h-3 w-full ${t.bg} rounded-full overflow-hidden mb-5 shadow-inner relative z-10`}>
                          <div className={`h-full rounded-full transition-all duration-1000 ease-out ${isOk ? 'bg-emerald-500' : t.primary}`} style={{ width: `${prog}%` }}></div>
                        </div>
                        {!isOk && (
                          <button onClick={() => updateUi({ modal: 'fund', selectedItem: g })} className={`w-full py-4 ${t.bg} font-bold text-sm rounded-xl flex justify-center items-center gap-2 active:scale-95 border ${t.border} transition-all hover:text-indigo-500 relative z-10`}>
                            <Coins className={`w-5 h-5 ${t.primaryText}`} /> 存入資金
                          </button>
                        )}
                        <Trash2 onClick={() => confirmDel('刪除目標？', () => deleteDoc(getDocRef('shared_goals', g.id)))} className={`absolute top-7 right-6 w-5 h-5 ${t.textM} hover:text-red-500 cursor-pointer z-20 transition-colors`}/>
                      </div>
                    )
                  })}
                 </div>
              </div>
                )}
              </div>
            )}
          </main>

          {/* ================= 懸浮膠囊導覽列 (旗艦琉璃質感) ================= */}
          <div className="fixed bottom-6 pb-safe left-0 right-0 z-40 flex justify-center pointer-events-none px-4">
            <div className="w-full max-w-md md:max-w-lg relative pointer-events-auto">
              
              {/* 🌟 巨型發光記帳按鈕 (懸浮於中央) */}
              <div className="absolute -top-10 left-1/2 -translate-x-1/2 z-50 group">
                {/* 脈衝發光層 */}
                <div className={`absolute inset-0 rounded-full ${t.primary} opacity-30 blur-md group-hover:scale-125 transition-transform duration-500`}></div>
                <div className={`absolute inset-1 rounded-full ${t.primary} opacity-40 animate-ping group-hover:animate-none duration-1000`}></div>
                
                <button onClick={() => handleOpenTx(null)} className={`relative h-[76px] w-[76px] ${t.primary} ${t.primaryBtnText} rounded-full flex items-center justify-center shadow-[0_10px_30px_rgba(0,0,0,0.3)] active:scale-95 transition-all border-[6px] ${ui.isDark ? 'border-[#161925]' : 'border-[#FDFBF7]'} hover:scale-105 z-10 overflow-hidden`}>
                  {/* 按鈕內部高光反光 */}
                  <div className="absolute top-0 left-0 w-full h-1/2 bg-white/20 rounded-full"></div>
                  <Plus className="w-10 h-10 relative z-10" strokeWidth={3} />
                </button>
              </div>
              
              {/* 🌟 導覽列主體 (厚玻璃材質) */}
              <nav className={`w-full ${ui.isDark ? 'bg-[#202536]/85 border-white/5' : 'bg-white/80 border-white/60'} backdrop-blur-2xl border px-6 py-4 flex justify-between items-center h-[76px] rounded-[2.5rem] shadow-[0_20px_40px_-10px_rgba(0,0,0,0.15)] transition-all duration-500 relative overflow-hidden`}>
                
                {/* 導覽列內部頂部打光 */}
                {!ui.isDark && <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white to-transparent opacity-80"></div>}

                <div className="flex gap-7 sm:gap-10 relative z-10">
                  <button onClick={() => updateUi({ tab: 'home' })} className={`flex flex-col items-center gap-1.5 transition-all ${ui.tab === 'home' ? `${t.primaryText} scale-110 drop-shadow-sm` : `${t.textM} hover:text-stone-400`}`}>
                    <Home className={`w-6 h-6 ${ui.tab === 'home' ? 'fill-current' : ''}`} strokeWidth={ui.tab === 'home' ? 2.5 : 2} />
                    <span className="text-[10px] font-black tracking-wider">首頁</span>
                  </button>
                  <button onClick={() => updateUi({ tab: 'wallets' })} className={`flex flex-col items-center gap-1.5 transition-all ${ui.tab === 'wallets' ? `${t.primaryText} scale-110 drop-shadow-sm` : `${t.textM} hover:text-stone-400`}`}>
                    <Wallet className={`w-6 h-6 ${ui.tab === 'wallets' ? 'fill-current' : ''}`} strokeWidth={ui.tab === 'wallets' ? 2.5 : 2} />
                    <span className="text-[10px] font-black tracking-wider">帳戶</span>
                  </button>
                </div>
                
                {/* 替中間大按鈕預留空間 */}
                <div className="w-20 shrink-0"></div> 
                
                <div className="flex gap-7 sm:gap-10 relative z-10">
                  <button onClick={() => updateUi({ tab: 'stats' })} className={`flex flex-col items-center gap-1.5 transition-all ${ui.tab === 'stats' ? `${t.primaryText} scale-110 drop-shadow-sm` : `${t.textM} hover:text-stone-400`}`}>
                    <PieChartIcon className={`w-6 h-6 ${ui.tab === 'stats' ? 'fill-current' : ''}`} strokeWidth={ui.tab === 'stats' ? 2.5 : 2} />
                    <span className="text-[10px] font-black tracking-wider">統計</span>
                  </button>
                  <button onClick={() => updateUi({ tab: 'life' })} className={`flex flex-col items-center gap-1.5 transition-all ${ui.tab === 'life' ? `${t.primaryText} scale-110 drop-shadow-sm` : `${t.textM} hover:text-stone-400`}`}>
                    <ClipboardList className={`w-6 h-6 ${ui.tab === 'life' ? 'fill-current' : ''}`} strokeWidth={ui.tab === 'life' ? 2.5 : 2} />
                    <span className="text-[10px] font-black tracking-wider">生活</span>
                  </button>
                </div>
              </nav>
            </div>
          </div>

          {/* ================= 彈出視窗 (Modals) Wrapper ================= */}
          {ui.modal && (
            <div className="fixed inset-0 z-[50] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
              {/* 🌟 改造 Modal 高度與結構，消除計算機巨大空隙 */}
              <div className={`w-full max-w-md md:max-w-xl ${t.cardInner} rounded-t-[2.5rem] sm:rounded-[2.5rem] flex flex-col shadow-2xl overflow-hidden mt-10 sm:mt-0 h-[92vh] sm:h-auto sm:max-h-[92vh] border ${ui.isDark ? 'border-white/10' : 'border-stone-200'}`}>
                <div className="flex justify-between items-center shrink-0 p-6 pb-4">
                  <h3 className="font-black text-2xl flex items-center gap-2">
                    {ui.modal === 'settings' && <Settings className={`w-6 h-6 ${t.textM}`}/>}
                    {ui.modal === 'barcode' && <Barcode className={`w-6 h-6 ${t.textM}`}/>}
                    {ui.modal === 'notify' && <Bell className={`w-6 h-6 ${t.textM}`}/>}
                    {ui.modal === 'categories' && <List className={`w-6 h-6 ${t.textM}`}/>}
                    {ui.modal === 'trash' && <ArchiveRestore className={`w-6 h-6 ${t.textM}`}/>}
                    {ui.modal === 'saving' && <Coins className={`w-6 h-6 ${t.textM}`}/>}
                    {ui.modal === 'tx' ? (ui.selectedTx ? '修改紀錄' : '新增紀錄') : 
                     ui.modal === 'ai' ? 'AI 語音與智慧記帳' :
                     ui.modal === 'date' ? '選擇月份' :
                     ui.modal === 'fx_calc' ? '外匯計算機' : 
                     ui.modal === 'saving' ? '新增存錢計畫' : 
                     ui.modal === 'bill' ? (ui.selectedItem ? '修改固定帳單' : '新增固定帳單') : 
                     ui.modal === 'account' ? (ui.selectedItem ? '修改帳戶' : '新增帳戶') :
                     ui.modal === 'note' ? (ui.selectedItem ? '編輯記事' : '新增記事') :
                     ui.modal === 'event' ? '新增重要日子' :
                     ui.modal === 'goal' ? '新增夢想目標' :
                     ui.modal === 'fund' ? '存入夢想資金' :
                     ui.modal === 'tags' ? '標籤篩選與管理' :
                     ui.modal === 'recurring' ? '週期性自動記帳' :
                     ui.modal === 'settings' ? '設定與管理' : 
                     ui.modal === 'barcode' ? '發票載具' : 
                     ui.modal === 'notify' ? '推播與通知' : 
                     ui.modal === 'categories' ? '自訂分類管理' : 
                     ui.modal === 'trash' ? '垃圾桶與還原' : '選單'}
                  </h3>
                  <button onClick={() => updateUi({ modal: null, selectedTx: null })} className={`p-2.5 ${t.bg} rounded-full active:scale-95 transition-colors hover:text-rose-500`}>
                    <X className={`w-6 h-6 ${t.textM}`}/>
                  </button>
                </div>
                
                <div className="flex-1 overflow-hidden flex flex-col">
                  {ui.modal === 'tx' && (
                    <TxForm 
                      accounts={activeAccounts} cats={data.categories} tags={data.tags} initialData={ui.selectedTx} 
                      templates={data.templates} settings={settings}
                      onAI={() => updateUi({ modal: 'ai' })} onAddTag={handleAddGlobalTag}
                      onSaveTemplate={(tpl) => doAction(() => addDoc(getCol('shared_templates'), {...tpl, createdAt: serverTimestamp()}), '範本已儲存')}
                      onDeleteTemplate={(id) => confirmDel('確定要刪除範本嗎？', () => deleteDoc(getDocRef('shared_templates', id)))}
                      onSave={handleTxSave}
                      onDeleteTx={(id) => confirmDel('確定要刪除這筆紀錄嗎？ (將移至垃圾桶保留 15 天)', () => updateDoc(getDocRef('shared_ledger', id), {isDeleted: true, deletedAt: serverTimestamp()}))} 
                      t={t} ui={ui} mTx={mTx}
                    />
                  )}

                  {/* 其他表單放置於可滾動區塊中 */}
                  {ui.modal !== 'tx' && (
                  <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-safe hide-scrollbar">
                    {ui.modal === 'ai' && (
                      <AIForm 
                        cats={data.categories} accounts={activeAccounts} onBack={() => updateUi({ modal: 'tx' })} 
                        onSave={handleTxSave} 
                        showToast={showToast} t={t} ui={ui} 
                      />
                    )}
                    {ui.modal === 'date' && (
                      <div className="grid grid-cols-3 gap-3 pb-8 pt-4">
                        {Array.from({length:12}).map((_,i) => (
                          <button key={i} onClick={() => { updateUi({ date: new Date(ui.date.getFullYear(), i, 1), modal: null }); }} className={`py-5 rounded-2xl font-bold border text-lg active:scale-95 transition-all ${ui.date.getMonth()===i ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md` : `${t.bg} ${t.border} hover:border-[#E3B59B]/30`}`}>
                            {i+1}月
                          </button>
                        ))}
                      </div>
                    )}
                    {ui.modal === 'fx_calc' && (
                      <FxCalcModal currencies={settings.travelCurrencies || []} t={t} />
                    )}
                    
                    {ui.modal === 'settings' && (
                      <SettingsForm 
                        settings={settings}
                        onSave={(s) => doAction(() => setDoc(getDocRef('shared_settings', 'main'), s, {merge:true}), '設定已儲存')} 
                        onExport={handleExportToSheets} 
                        onRecurring={() => updateUi({ modal: 'recurring' })} 
                        onCategories={() => updateUi({ modal: 'categories' })}
                        onTrash={() => updateUi({ modal: 'trash' })}
                        t={t} 
                      />
                    )}
                    {ui.modal === 'trash' && (
                      <div className="space-y-4 pb-8 pt-2">
                        <button onClick={() => updateUi({ modal: 'settings' })} className={`text-sm font-bold ${t.textM} mb-2 flex items-center gap-1.5 shrink-0 hover:text-indigo-500 transition-colors`}><ChevronLeft className="w-4 h-4"/> 返回設定</button>
                        <p className={`text-xs font-bold ${t.textM} mb-4 bg-black/5 dark:bg-white/5 p-3 rounded-xl`}>💡 垃圾桶內的紀錄會保留 15 天，系統將自動永久清除過期資料。</p>
                        {data.trash && data.trash.length === 0 ? (
                           <div className={`text-center py-16 text-sm font-bold ${t.textM} bg-stone-50 dark:bg-[#161925]/50 rounded-2xl`}>垃圾桶內目前沒有任何紀錄</div>
                        ) : data.trash?.map(tx => (
                           <div key={tx.id} className={`p-4 rounded-2xl border ${t.border} ${t.bg} shadow-sm flex items-center justify-between`}>
                             <div className="truncate pr-4">
                                <p className={`font-bold text-base truncate ${t.text}`}>{tx.category} <span className={`text-xs ${t.textM} ml-1`}>${tx.amount}</span></p>
                                <p className={`text-xs font-bold ${t.textM} truncate mt-1`}>{tx.date} {tx.note && `· ${tx.note}`}</p>
                             </div>
                             <div className="flex items-center gap-2 shrink-0">
                                <button onClick={() => doAction(() => updateDoc(getDocRef('shared_ledger', tx.id), {isDeleted: false, deletedAt: null}), '已復原紀錄')} className={`p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 hover:bg-emerald-100 active:scale-95 transition-all`} title="復原">
                                  <ArchiveRestore className="w-4 h-4" />
                                </button>
                                <button onClick={() => confirmDel('確定要永久刪除這筆紀錄嗎？(無法復原)', () => deleteDoc(getDocRef('shared_ledger', tx.id)))} className={`p-2 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-500 hover:bg-red-100 active:scale-95 transition-all`} title="永久刪除">
                                  <Trash2 className="w-4 h-4" />
                                </button>
                             </div>
                           </div>
                        ))}
                      </div>
                    )}
                    {ui.modal === 'categories' && (
                      <CategoryForm 
                         categories={data.categories} 
                         onSave={cats => doAction(() => setDoc(getDocRef('shared_settings', 'categories'), cats), '分類已儲存')} 
                         onBack={() => updateUi({ modal: 'settings' })}
                         t={t} 
                      />
                    )}
                    {ui.modal === 'recurring' && (
                      <RecurringForm 
                        rules={data.recurringRules} accounts={activeAccounts} cats={data.categories} 
                        onSave={r => doAction(() => addDoc(getCol('recurring_rules'), r), '自動記帳規則已建立')} 
                        onDelete={id => confirmDel('刪除此規則？', () => deleteDoc(getDocRef('recurring_rules', id)))} 
                        onBack={() => updateUi({ modal: 'settings' })}
                        t={t} ui={ui}
                      />
                    )}
                    {ui.modal === 'barcode' && (
                      <BarcodeForm codes={{h:settings.husbandBarcode, w:settings.wifeBarcode}} onSave={(h, w) => doAction(() => setDoc(getDocRef('shared_settings', 'main'), {husbandBarcode:h, wifeBarcode:w}, {merge:true}), '載具已儲存')} t={t} />
                    )}
                    {ui.modal === 'notify' && (
                      <div className="space-y-4 pb-8">
                        {activeAlerts.length === 0 ? (
                          <div className={`flex flex-col items-center justify-center py-16 text-center ${t.textM}`}>
                            <Bell className="w-16 h-16 mb-4 opacity-50" />
                            <span className="font-bold text-lg">目前沒有任何新通知 🎉</span>
                          </div>
                        ) : activeAlerts.map(a => (
                          <div 
                            key={a.id} 
                            onClick={() => {
                              if (a.tx) return handleOpenTx(a.tx);
                              if (a.targetTab) updateUi({ tab: a.targetTab, subTab: a.targetSubTab || ui.subTab, modal: null });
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
                                  onClick={(e) => { e.stopPropagation(); handleOneClickPay(a.bill); }} 
                                  className="mt-3 w-full py-2 bg-rose-500/10 text-rose-500 rounded-xl font-bold hover:bg-rose-500/20 active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5 border border-rose-500/20"
                                >
                                  🧾 一鍵繳費並寫入帳本
                                </button>
                              )}
                              {a.action === 'do_saving' && a.saving && (
                                <button 
                                  onClick={(e) => { e.stopPropagation(); handleOneClickSaving(a.saving); }} 
                                  className="mt-3 w-full py-2 bg-indigo-500/10 text-indigo-500 rounded-xl font-bold hover:bg-indigo-500/20 active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5 border border-indigo-500/20"
                                >
                                  💰 一鍵執行並標記已存
                                </button>
                              )}
                            </div>
                            <button 
                              onClick={(e) => { e.stopPropagation(); setDismissedAlerts(prev => [...prev, a.id]); }} 
                              className={`absolute top-5 right-5 text-stone-400 hover:text-rose-500 active:scale-95 transition-colors`}
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {ui.modal === 'account' && (
  <AccForm 
    initialData={ui.selectedItem}
    currentBalance={ui.selectedItem ? (accBal[ui.selectedItem.id] || 0) : 0}
    onSave={d => {
      const { id, targetBalance, ...payload } = d;
      if (id) {
        const curBal = accBal[id] || 0;
        const diff = targetBalance !== null && targetBalance !== undefined ? targetBalance - curBal : 0;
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
        doAction(() => addDoc(getCol('shared_accounts'), { ...payload, createdAt: serverTimestamp(), isArchived: false }), '帳戶已建立');
      }
    }} 
    t={t} 
  />
)}
                    {ui.modal === 'bill' && (
  <BillForm 
    accounts={activeAccounts} 
    initialData={ui.selectedItem} 
    onSave={d => {
      const { id, ...payload } = d;
      if (id) {
        // 如果有 ID 代表是修改現有帳單
        doAction(() => updateDoc(getDocRef('shared_bills', id), payload), '帳單已修改');
      } else {
        // 沒有 ID 代表是新增
        doAction(() => addDoc(getCol('shared_bills'), {...payload, isPaid: false, createdAt: serverTimestamp()}), '帳單建立');
      }
    }} 
    t={t} 
  />
)}
                    {ui.modal === 'saving' && (
  <SavingForm accounts={activeAccounts} onSave={d => doAction(() => addDoc(getCol('shared_savings'), {...d, isSaved: false, createdAt: serverTimestamp()}), '存錢計畫建立')} t={t} />
)}
                    {ui.modal === 'note' && (
                      <NoteForm 
                        data={ui.selectedItem} 
                        onSave={d => {
                          const { id, ...payload } = d;
                          payload.updatedAt = serverTimestamp();
                          Object.keys(payload).forEach(key => payload[key] === undefined && delete payload[key]);
                          if (id) doAction(() => updateDoc(getDocRef('shared_notes', id), payload), '修改成功');
                          else { payload.createdAt = serverTimestamp(); doAction(() => addDoc(getCol('shared_notes'), payload), '新增成功'); }
                        }} 
                        onDelete={id => confirmDel('刪除筆記？', () => deleteDoc(getDocRef('shared_notes', id)))} 
                        t={t} 
                      />
                    )}
                    {ui.modal === 'event' && (
                      <EventForm onSave={d => doAction(() => addDoc(getCol('shared_events'), {...d, createdAt: serverTimestamp()}), '建立成功')} t={t} />
                    )}
                    {ui.modal === 'goal' && (
                      <GoalForm onSave={d => doAction(() => addDoc(getCol('shared_goals'), {...d, currentAmount: 0, createdAt: serverTimestamp()}), '目標建立')} t={t} />
                    )}
                    {ui.modal === 'fund' && (
                      <FundForm goal={ui.selectedItem} onSave={amt => doAction(() => updateDoc(getDocRef('shared_goals', ui.selectedItem.id), {currentAmount: ui.selectedItem.currentAmount + amt}), '存入成功')} t={t} />
                    )}
                    {/* 🌟 支援刪除功能的全域標籤過濾面板 */}
                    {ui.modal === 'tags' && (
                      <div className="space-y-5 pb-8 pt-2">
                        <div className="flex justify-between items-center px-1 mb-4">
                           <span className={`font-bold text-sm ${t.text}`}>管理與篩選標籤</span>
                           <div className="flex items-center gap-1.5">
                             <span className={`text-xs ${t.textM}`}>管理模式</span>
                             <ToggleSwitch checked={ui.isManageTags} onChange={(v) => updateUi({isManageTags: v})} isDark={ui.isDark} />
                           </div>
                        </div>

                        {/* 新增全域標籤輸入區塊 */}
                        <div className={`flex items-center gap-2 p-1.5 rounded-[1.25rem] ${t.bg} border ${t.border} shadow-inner focus-within:ring-2 ${t.ring} transition-all mb-4`}>
                           <Tag className={`w-5 h-5 ml-3 ${t.textM}`} />
                           <input 
                             value={newGlobalTag} 
                             onChange={e => setNewGlobalTag(e.target.value)} 
                             placeholder="輸入新標籤..." 
                             className={`flex-1 bg-transparent px-2 py-3 outline-none font-bold text-base ${t.text}`}
                           />
                           <button 
                             onClick={() => { handleAddGlobalTag(newGlobalTag); setNewGlobalTag(''); }} 
                             disabled={!newGlobalTag.trim()} 
                             className={`px-5 py-3 rounded-xl ${t.primary} ${t.primaryBtnText} font-bold text-sm shadow-md active:scale-95 disabled:opacity-50 transition-all`}
                           >
                             新增
                           </button>
                        </div>
                        
                        {data.tags.length === 0 ? (
                           <div className={`text-center py-10 text-sm font-bold ${t.textM} bg-stone-50 dark:bg-[#161925]/50 rounded-2xl`}>尚無建立任何標籤</div>
                        ) : (
                          <div className="flex flex-wrap gap-3">
                            {data.tags.map(tag => (
                              <div key={tag} className="relative group">
                                <button onClick={() => !ui.isManageTags && updateUi({filterTags: ui.filterTags.includes(tag) ? ui.filterTags.filter(x=>x!==tag) : [...ui.filterTags,tag]})} className={`px-5 py-2.5 rounded-full text-sm font-bold border transition-all ${ui.isManageTags ? `${t.bg} ${t.border} pr-10 opacity-70 cursor-default` : ui.filterTags.includes(tag) ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md` : `${t.bg} ${t.border} hover:shadow-md`}`}>
                                  #{tag}
                                </button>
                                {ui.isManageTags && (
                                  <button onClick={() => handleDeleteGlobalTag(tag)} className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-red-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-full transition-colors">
                                    <X size={16} strokeWidth={3} />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {!ui.isManageTags && <button onClick={() => updateUi({filterTags:[], modal:null})} className={`w-full py-4 mt-4 rounded-[1.25rem] font-bold text-lg ${t.bg} border ${t.border} active:scale-95 transition-all hover:brightness-95`}>清除篩選並關閉</button>}
                      </div>
                    )}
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

// ==========================================
// 4. 獨立子組件庫 (Forms & Modals)
// ==========================================

// 🌟 記帳表單 (旗艦升級：多幣別選擇 + 彈性比例拆帳 + 沉浸無縫計算機 + 優化標籤與相機)
const TxForm = ({ accounts, cats, tags, initialData, templates, settings, onAI, onAddTag, onSaveTemplate, onDeleteTemplate, onSave, onDeleteTx, t, ui, mTx }) => {
  const [data, setData] = useState({ 
    id: initialData?.id || null, 
    type: initialData?.type || 'expense', 
    category: initialData?.category || cats.expense[0]?.name || '餐飲', 
    accountId: initialData?.accountId || (accounts[0]?.id || ''), 
    fromAccountId: initialData?.fromAccountId || (accounts[0]?.id || ''),
    toAccountId: initialData?.toAccountId || (accounts[1]?.id || ''), 
    amount: initialData ? String(initialData.amount) : '', 
    note: initialData?.note || '', 
    tags: initialData?.tags || [],
    isNonEssential: initialData?.isNonEssential || false,
    recordDate: initialData?.date || getLocalYYYYMMDD(new Date()),
    recordTime: initialData?.recordTime || getLocalHHmm(new Date())
  });

  const [displayDate, setDisplayDate] = useState(() => {
    const dStr = initialData?.date || getLocalYYYYMMDD(new Date());
    const [y, m, d] = dStr.split('-');
    return `${d}/${m}/${y}`;
  });

  const handleDateType = (e) => {
    let val = e.target.value.replace(/\D/g, ''); 
    if (val.length > 8) val = val.slice(0, 8);
    let formatted = val;
    if (val.length >= 5) formatted = `${val.slice(0,2)}/${val.slice(2,4)}/${val.slice(4)}`;
    else if (val.length >= 3) formatted = `${val.slice(0,2)}/${val.slice(2)}`;
    setDisplayDate(formatted);
    if (val.length === 8) {
      const d = val.slice(0,2); const m = val.slice(2,4); const y = val.slice(4);
      setData(prev => ({...prev, recordDate: `${y}-${m}-${d}`}));
    }
  };

  const handleDateSelect = (e) => {
    const val = e.target.value;
    setData(prev => ({...prev, recordDate: val}));
    if (val) {
      const [y, m, d] = val.split('-');
      setDisplayDate(`${d}/${m}/${y}`);
    }
  };
  
  const [splitBill, setSplitBill] = useState(initialData ? (initialData.split !== 'none') : false);
  const [splitType, setSplitType] = useState(initialData?.splitMode || 'ratio'); // 'ratio' or 'amount'
  const [splitRatio, setSplitRatio] = useState(initialData?.splitRatio?.h || 50);
  const [splitExactH, setSplitExactH] = useState(initialData?.splitExact?.h || '');
  const [installment, setInstallment] = useState(1); // 🌟 新增分期狀態

  const safeTravelCurrencies = settings.travelCurrencies || (settings.travelCurrency ? [{code: settings.travelCurrency, rate: settings.travelRate}] : []);
  const [currency, setCurrency] = useState('TWD');

  const [showK, setShowK] = useState(false); // 🌟 預設收合計算機
  const [newTag, setNewTag] = useState('');
  const [isOCR, setIsOCR] = useState(false);
  const fileInputRef = useRef(null);
  
  const evaluateMath = safeEvaluateMath;

  const currentTotalAmount = Number(evaluateMath(data.amount)) || 0;

  const handleKey = (k) => {
    if (k === '=') setData({...data, amount: evaluateMath(data.amount)});
    else if (k === 'C') setData({...data, amount: ''});
    else if (k === '⌫') setData({...data, amount: data.amount.slice(0, -1)});
    else setData({...data, amount: data.amount + k});
  };

const submit = () => { 
    let finalAmount = currentTotalAmount;
    
    if (!finalAmount || finalAmount <= 0 || isNaN(finalAmount)) {
       alert("請點擊下方金額區塊輸入有效數字！");
       setShowK(true);
       return;
    }

    // 🌟 轉帳防呆驗證
    if (data.type === 'transfer') {
      if (!data.fromAccountId || !data.toAccountId) {
        alert("請選擇轉出與轉入帳戶（至少需要兩個啟用帳戶）！");
        return;
      }
      if (data.fromAccountId === data.toAccountId) {
        alert("轉出帳戶與轉入帳戶不能相同！");
        return;
      }
    }

    // -------------------------------------------------------------
    // 🌟 帳戶額度提醒檢查邏輯 (單筆、每月總額)
    // -------------------------------------------------------------
    if (data.type === 'expense') {
      const selectedAccount = accounts.find(a => a.id === data.accountId);
      if (selectedAccount) {
        const { singleLimit, monthlyLimit, name } = selectedAccount;
  
        if (singleLimit > 0 && finalAmount > singleLimit) {
          const confirmSingle = window.confirm(
            `⚠️ 額度警示：這筆金額 ($${finalAmount.toLocaleString()}) 超過「${name}」設定的單筆上限 ($${singleLimit.toLocaleString()})！\n\n確定仍要記這筆帳嗎？`
          );
          if (!confirmSingle) return;
        }
  
        if (monthlyLimit > 0) {
          const currentAccMonthlyExp = mTx
            ? mTx
                .filter(t => t.accountId === selectedAccount.id && t.type === 'expense' && t.id !== data.id)
                .reduce((sum, t) => sum + t.amount, 0)
            : 0;
  
          const projectedTotal = currentAccMonthlyExp + finalAmount;
  
          if (projectedTotal > monthlyLimit) {
            const confirmMonthly = window.confirm(
              `⚠️ 額度警示：「${name}」本月累積消費將達 $${projectedTotal.toLocaleString()}，超過設定的每月上限 ($${monthlyLimit.toLocaleString()})！\n\n確定仍要記這筆帳嗎？`
            );
            if (!confirmMonthly) return;
          }
        }
      } 
    }
    // -------------------------------------------------------------
  
    let foreignCurrency = null;
    let nextNote = data.note;

    if (settings.travelMode && currency !== 'TWD' && finalAmount > 0) {
      const c = safeTravelCurrencies.find(x => x.code === currency);
      if (c) {
        finalAmount = Math.round(finalAmount * c.rate);
        const cName = getCurrencyName(c.code);
        const amtStr = currentTotalAmount.toFixed(2);
        foreignCurrency = { code: c.code, amount: currentTotalAmount, rate: c.rate, twdAmount: finalAmount };
        if (!nextNote.includes(`[${cName} ${c.code}`)) {
          nextNote = `[${cName} ${c.code} ${amtStr}] ${nextNote}`.trim();
        }
      }
    }
  
    if (finalAmount > 0) {
      const acc = accounts.find(a => a.id === data.accountId);
      const autoPayer = acc ? acc.type : 'joint'; 
      
      let finalSplitType = splitBill ? 'custom' : 'none';
      let finalSplitMode = splitType;
      let finalSplitRatio = null;
      let finalSplitExact = null;
  
      if (splitBill) {
          if (splitType === 'amount') {
              const hAmt = Number(splitExactH) || 0;
              const wAmt = finalAmount - hAmt;
              finalSplitExact = { h: hAmt, w: wAmt };
          } else {
              finalSplitRatio = { h: splitRatio, w: 100 - splitRatio };
          }
      }

      onSave({
        ...data,
        note: nextNote,
        foreignCurrency,
        amount: finalAmount,
        payer: autoPayer,
        split: finalSplitType,
        splitMode: finalSplitMode,
        splitRatio: finalSplitRatio,
        splitExact: finalSplitExact,
        installment
      });
    }
  };
  
  const handleAddNewTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      onAddTag(newTag.trim()); 
      setData(prev => ({ ...prev, tags: [...prev.tags, newTag.trim()] })); 
      setNewTag('');
    }
  };

  const handleSaveTemplate = () => {
    if (!data.amount || !data.category) return alert("請先點擊下方輸入金額與選擇分類！");
    const name = window.prompt("請為這個一鍵記帳範本命名 (例如：買咖啡)：");
    if (name) {
      const acc = accounts.find(a => a.id === data.accountId);
      const autoPayer = acc ? acc.type : 'joint';
      let autoSplit = splitBill ? 'custom' : 'none';
      let payloadSplitRatio = splitBill && splitType === 'ratio' ? { h: splitRatio, w: 100 - splitRatio } : null;
      let payloadSplitExact = splitBill && splitType === 'amount' ? { h: Number(splitExactH), w: Number(evaluateMath(data.amount)) - Number(splitExactH) } : null;
      onSaveTemplate({ 
        name, 
        txData: { 
          ...data, 
          amount: Number(evaluateMath(data.amount)), 
          payer: autoPayer, 
          split: autoSplit, 
          splitMode: splitType,
          splitRatio: payloadSplitRatio,
          splitExact: payloadSplitExact
        } 
      });
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !apiKey) return alert("請先在程式碼最上方設定您的 Gemini API Key");
    
    setIsOCR(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
        const base64Data = reader.result.split(',')[1];
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`;
        const options = {
          method: 'POST', 
          headers: { 
            'Content-Type': 'application/json',
            'X-goog-api-key': apiKey
          },
          body: JSON.stringify({
            contents: [{ parts: [
              { text: `請分析這張收據/發票，並回傳 JSON 格式。包含：amount (數字，總金額), note (字串，商店名稱或購買品項)。若無法辨識則留空。` },
              { inlineData: { mimeType: file.type, data: base64Data } }
            ]}],
            generationConfig: { responseMimeType: "application/json" }
          })
        };
        const resData = await fetchWithBackoff(url, options);
        if (resData.candidates) {
          const rawText = resData.candidates[0].content.parts[0].text;
          const jsonMatch = rawText.match(/\{[\s\S]*\}/);
          const result = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
          setData(prev => ({ ...prev, amount: String(result.amount || prev.amount), note: result.note || prev.note }));
        }
        setIsOCR(false);
      };
    } catch (err) {
      console.error(err); 
      alert(`照片解析失敗: ${err.message}`); 
      setIsOCR(false);
    }
  };

  const isDark = ui.isDark;
  return (
    <div className="flex flex-col h-full bg-transparent overflow-hidden">
      
      {/* 🌟 滾動表單區域 (iOS 整合卡片與膠囊按鈕風格，極致縮短長度) */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 space-y-3 pb-6 hide-scrollbar relative">
        
        {/* 1. 頂部微縮列：AI & 範本 */}
        <div className="flex items-center gap-3 pt-3">
          {!initialData && (
            <button onClick={onAI} className={`shrink-0 py-2.5 px-4 rounded-[1rem] text-xs font-bold flex justify-center items-center gap-1.5 ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95 transition-all hover:brightness-110`}>
              <Wand2 className="w-4 h-4" /> AI 記帳
            </button>
          )}
          <div className="flex-1 flex gap-2 overflow-x-auto hide-scrollbar items-center border-l border-dashed border-stone-200 dark:border-stone-700 pl-3">
             <button onClick={handleSaveTemplate} className={`shrink-0 flex items-center justify-center gap-1 px-3 py-2 border border-dashed ${t.border} rounded-[0.85rem] text-xs font-bold ${t.textM} hover:${t.primaryText} transition-all`}>
                <Save className="w-3.5 h-3.5" /> 存範本
             </button>
             {templates.map(tpl => (
               <div key={tpl.id} className={`relative flex items-center shrink-0 ${t.bg} border ${t.border} rounded-[0.85rem] pl-3 pr-7 py-2 shadow-sm group hover:shadow-md transition-all`}>
                  <span onClick={() => setData({ ...data, ...tpl.txData, amount: String(tpl.txData.amount) })} className={`font-bold text-xs cursor-pointer ${t.text}`}>{tpl.name}</span>
                  <button onClick={() => onDeleteTemplate(tpl.id)} className="absolute right-1.5 text-stone-400 hover:text-red-500 transition-colors p-0.5"><X className="w-3 h-3" strokeWidth={3} /></button>
               </div>
             ))}
          </div>
        </div>

        {/* 2. 核心選擇卡片：收支切換 + 帳戶 + 分類整合 */}
        <div className={`p-3 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm space-y-3`}>
          <div className={`flex ${t.bg} p-1 rounded-xl border ${t.border} shadow-inner`}>
            <button onClick={() => setData({...data, type:'expense', category:cats.expense[0]?.name})} className={`flex-1 py-1.5 font-bold text-xs rounded-lg transition-all ${data.type === 'expense' ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>支出</button>
            <button onClick={() => setData({...data, type:'income', category:cats.income[0]?.name})} className={`flex-1 py-1.5 font-bold text-xs rounded-lg transition-all ${data.type === 'income' ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>收入</button>
            <button onClick={() => setData({...data, type:'transfer', category:''})} className={`flex-1 py-1.5 font-bold text-xs rounded-lg transition-all ${data.type === 'transfer' ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>轉帳</button>
          </div>
          
          {data.type === 'transfer' ? (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-3">
                 <span className={`text-[10px] font-bold ${t.textM} w-8`}>轉出</span>
                 <div className={`flex-1 flex p-1 rounded-xl border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1 shadow-inner`}>
                    {accounts.map(a => <button key={`from-${a.id}`} onClick={() => setData({...data, fromAccountId: a.id})} className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${data.fromAccountId === a.id ? `${t.cardInner} shadow-md ${t.primaryText}` : t.textM}`}>{a.name}</button>)}
                 </div>
              </div>
              <div className="flex items-center gap-3">
                 <span className={`text-[10px] font-bold ${t.textM} w-8`}>轉入</span>
                 <div className={`flex-1 flex p-1 rounded-xl border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1 shadow-inner`}>
                    {accounts.filter(a => a.id !== data.fromAccountId).map(a => <button key={`to-${a.id}`} onClick={() => setData({...data, toAccountId: a.id})} className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${data.toAccountId === a.id ? `${t.cardInner} shadow-md ${t.primaryText}` : t.textM}`}>{a.name}</button>)}
                 </div>
              </div>
            </div>
          ) : (
            <>
              {/* 將帳戶選擇收攏進來，視覺更集中 */}
              <div className={`flex p-1 rounded-[0.85rem] border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1 shadow-inner`}>
                 {accounts.map(a => (
                   <button key={a.id} onClick={() => setData({...data, accountId: a.id})} className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-md transition-all ${data.accountId === a.id ? `${t.cardInner} shadow-md ${t.primaryText}` : t.textM}`}>
                     {a.name}
                   </button>
                 ))}
              </div>
              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {cats[data.type] && cats[data.type].map(c => (
                  <button key={c.name} onClick={() => setData({...data, category: c.name})} className={`py-1.5 rounded-xl border ${data.category === c.name ? t.primary + ' ' + t.primaryBtnText + ' border-transparent shadow-md scale-105' : `${t.bg} ${t.border} hover:shadow-sm`} flex flex-col items-center justify-center transition-all active:scale-95`}>
                    <span className="text-xl mb-1 drop-shadow-sm">{c.icon}</span><span className="text-[9px] font-bold">{c.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* 3. 詳細設定與備註卡片 (整合膠囊按鈕與所有輸入框) */}
        {data.type !== 'transfer' && (
          <div className={`p-4 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm space-y-3`}>
            
            {/* 🌟 創新：將冗長的開關變成超直覺的「膠囊按鈕 (Chips)」 */}
            {data.type === 'expense' && (
              <div className="flex gap-2">
                 <button onClick={() => setData({...data, isNonEssential: !data.isNonEssential})} className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${data.isNonEssential ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500 shadow-sm' : `${t.border} ${t.bg} ${t.textM} hover:border-indigo-500/30`}`}>
                   <Sparkles className="w-3.5 h-3.5"/> 非必要開銷
                 </button>
                 <button onClick={() => setSplitBill(!splitBill)} className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${splitBill ? 'border-rose-500 bg-rose-500/10 text-rose-500 shadow-sm' : `${t.border} ${t.bg} ${t.textM} hover:border-rose-500/30`}`}>
                   <PieChartIcon className="w-3.5 h-3.5"/> 平分
                 </button>
                 {/* 🌟 只有選到信用卡，才會出現分期選單 */}
                 {accounts.find(a => a.id === data.accountId)?.isCredit && (
                   <div className={`flex-1 flex items-center justify-center border ${t.border} rounded-xl ${t.bg} overflow-hidden shadow-sm`}>
                     <span className={`text-[10px] font-bold ${t.textM} pl-2 pr-1`}>分期</span>
                     <select value={installment} onChange={e => setInstallment(Number(e.target.value))} className={`w-full bg-transparent outline-none text-xs font-bold cursor-pointer ${installment > 1 ? 'text-indigo-500' : t.textM} py-2`}>
                        <option value="1">無</option>
                        <option value="3">3 期</option>
                        <option value="6">6 期</option>
                        <option value="12">12 期</option>
                        <option value="24">24 期</option>
                     </select>
                   </div>
                 )}
              </div>
            )}

            {/* 拆帳詳細設定 (展開時) */}
            {splitBill && data.type === 'expense' && (
              <div className={`p-3 rounded-[1rem] border border-rose-500/30 bg-rose-500/5 shadow-inner space-y-3 animate-in fade-in slide-in-from-top-2`}>
                 <div className={`flex p-1 rounded-lg border border-rose-500/20 ${ui.isDark ? 'bg-black/20' : 'bg-white/50'}`}>
                    <button onClick={() => setSplitType('ratio')} className={`flex-1 py-1.5 font-bold text-xs rounded-md transition-all ${splitType === 'ratio' ? `bg-rose-500 text-white shadow-sm` : t.textM}`}>按比例 %</button>
                    <button onClick={() => setSplitType('amount')} className={`flex-1 py-1.5 font-bold text-xs rounded-md transition-all ${splitType === 'amount' ? `bg-rose-500 text-white shadow-sm` : t.textM}`}>按金額 $</button>
                 </div>
                 {splitType === 'ratio' ? (
                    <div className="space-y-2">
                       <div className="flex justify-between text-xs font-black px-1">
                         <span className={t.primaryText}>👨 老公 {splitRatio}%</span><span className="text-rose-500">👩 老婆 {100 - splitRatio}%</span>
                       </div>
                       <input type="range" min="0" max="100" step="5" value={splitRatio} onChange={e => setSplitRatio(Number(e.target.value))} className="w-full accent-rose-500 cursor-pointer" />
                    </div>
                 ) : (
                    <div className="flex gap-2">
                       <div className={`flex-1 flex flex-col justify-center items-center p-2 rounded-lg ${ui.isDark ? 'bg-black/20' : 'bg-white/50'} border border-rose-500/20`}>
                          <span className={`font-bold text-[9px] ${t.textM} mb-0.5`}>👨 老公出</span>
                          <div className="flex items-center gap-0.5 border-b border-rose-500/50">
                             <span className={`text-[10px] ${t.textM}`}>$</span>
                             <input type="number" placeholder="0" value={splitExactH} onChange={e => setSplitExactH(e.target.value)} className={`w-14 text-center bg-transparent outline-none font-black text-sm ${t.primaryText}`} />
                          </div>
                       </div>
                       <div className={`flex-1 flex flex-col justify-center items-center p-2 rounded-lg ${ui.isDark ? 'bg-black/20' : 'bg-white/50'} border border-rose-500/20 opacity-80`}>
                          <span className={`font-bold text-[9px] ${t.textM} mb-0.5`}>👩 老婆出</span>
                          <div className="flex items-center gap-0.5">
                             <span className={`text-[10px] ${t.textM}`}>$</span>
                             <span className={`w-14 text-center font-black text-sm text-rose-500`}>{Math.max(0, currentTotalAmount - (Number(splitExactH) || 0))}</span>
                          </div>
                       </div>
                    </div>
                 )}
              </div>
            )}

            {/* 緊湊的輸入欄位區 */}
            <div className={`space-y-2 ${data.type === 'expense' ? 'pt-2 border-t border-dashed border-stone-200 dark:border-stone-700' : ''}`}>
               <div className="flex gap-2">
                  <div className={`flex items-center flex-1 p-2 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all relative`}>
                    <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5`} />
                    <span className={`font-bold text-xs ${displayDate ? t.text : t.textM}`}>{displayDate || 'DD/MM/YYYY'}</span>
                    <input type="date" value={data.recordDate} onChange={handleDateSelect} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                  </div>
                  <div className={`flex items-center w-24 p-2 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all relative justify-center`}>
                    <CalendarClock className={`w-3.5 h-3.5 ${t.textM} mr-1.5`} />
                    <span className={`font-bold text-xs ${data.recordTime ? t.text : t.textM}`}>{data.recordTime || 'HH:mm'}</span>
                    <input type="time" value={data.recordTime} onChange={e => setData({...data, recordTime: e.target.value})} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                  </div>
               </div>

               <div className={`flex items-center p-1.5 rounded-xl ${t.bg} border ${t.border} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}>
                  <input placeholder="這筆錢花在哪了..." value={data.note} onChange={e => setData({...data, note: e.target.value})} className={`flex-1 bg-transparent px-2 py-1 outline-none font-bold text-sm ${t.text}`} />
                  <button onClick={() => fileInputRef.current.click()} disabled={isOCR} className={`p-1.5 rounded-lg ${isOCR ? 'bg-indigo-50 text-indigo-500' : `${t.cardInner} ${t.textM} hover:text-indigo-500 hover:shadow-sm`} border ${t.border} transition-all active:scale-95`}>
                     {isOCR ? <Loader2 className="animate-spin w-4 h-4"/> : <Camera className="w-4 h-4"/>}
                  </button>
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handlePhotoUpload} />
               </div>

               {/* Tags */}
               <div className="flex flex-wrap gap-1.5 pt-1">
                 <div className={`flex items-center gap-1 px-2 py-1 rounded-md ${t.bg} border ${t.border} shadow-inner shrink-0 focus-within:ring-1 ${t.ring} transition-all`}>
                    <input value={newTag} onChange={e=>setNewTag(e.target.value)} placeholder="新標籤" className={`bg-transparent w-10 outline-none text-[10px] font-bold ${t.text} placeholder-${t.textM}`} />
                    <button onClick={handleAddNewTag} disabled={!newTag.trim()} className={`text-white bg-indigo-500 rounded p-0.5 shadow-sm disabled:opacity-50 active:scale-95 transition-all`}><Plus size={10}/></button>
                 </div>
                 {tags.map(tg => (
                    <button key={tg} onClick={() => setData(prev => ({...prev, tags: prev.tags.includes(tg) ? prev.tags.filter(x=>x!==tg) : [...prev.tags, tg]}))} className={`shrink-0 px-2 py-1 rounded-md text-[10px] font-bold transition-all ${data.tags.includes(tg) ? `${t.primary} ${t.primaryBtnText} shadow-md border-transparent` : `${t.bg} border ${t.border} ${t.textM} hover:shadow-md`}`}>
                      #{tg}
                    </button>
                 ))}
               </div>
            </div>
          </div>
        )}

        {/* 🌟 編輯模式的刪除按鈕 */}
        {initialData && (
           <div className="pt-2">
             <button onClick={(e) => { e.preventDefault(); onDeleteTx(initialData.id); }} className={`w-full py-3 rounded-2xl font-bold text-sm text-rose-500 ${ui.isDark ? 'bg-red-950/30 border border-red-900/50 hover:bg-red-900/50' : 'bg-red-50 border border-red-100 hover:bg-red-100'} active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-sm`}>
               <Trash2 className="w-4 h-4" /> 刪除紀錄
             </button>
           </div>
        )}
      </div>
      
      {/* ======================================= */}
      {/* 🌟 底部沉浸式面板：無縫計算機與金額顯示 */}
      {/* ======================================= */}
      <div className={`shrink-0 ${t.cardInner} shadow-[0_-10px_40px_rgba(0,0,0,0.06)] border-t ${t.border} z-20 pb-safe transition-all duration-300 rounded-t-[2.5rem] mt-2`}>
        
        {/* iOS-style Pull Handle */}
        <div className="w-full flex justify-center pt-3 pb-1 cursor-pointer" onClick={() => setShowK(!showK)}>
            <div className={`w-12 h-1.5 rounded-full transition-colors ${ui.isDark ? 'bg-white/10' : 'bg-[#D4D4D8]'}`}></div>
        </div>

        {/* 🌟 旅遊外幣切換器 (若開啟) */}
        {settings.travelMode && data.type === 'expense' && safeTravelCurrencies.length > 0 && (
          <div className="flex gap-2 overflow-x-auto hide-scrollbar px-6 pt-2">
             <button 
               onClick={() => setCurrency('TWD')} 
               className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${currency === 'TWD' ? `${t.primary} ${t.primaryBtnText} shadow-sm` : `${t.bg} ${t.textM} border ${t.border}`}`}
             >
               台灣 (TWD)
             </button>
             {safeTravelCurrencies.map(c => {
               const label = `${getCurrencyName(c.code)} (${c.code})`;
               return (
                 <button 
                   key={c.code} 
                   onClick={() => setCurrency(c.code)} 
                   className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${currency === c.code ? `${t.primary} ${t.primaryBtnText} shadow-sm` : `${t.bg} ${t.textM} border ${t.border}`}`}
                 >
                   {label}
                 </button>
               )
             })}
          </div>
        )}

        {/* 🌟 金額橫幅 */}
        <div 
           className={`p-6 flex items-center justify-between cursor-pointer transition-colors border-b border-dashed ${ui.isDark ? 'border-white/5 hover:bg-white/5' : 'border-[#E4E4E7] hover:bg-stone-50/50'}`}
           onClick={() => !showK && setShowK(true)}
        >
           <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${t.bg} shadow-inner border ${t.border} ${showK ? 'text-indigo-500' : t.textM} transition-colors`}>
                 <Keyboard className="w-5 h-5" />
              </div>
              <span className={`font-bold text-sm ${currency !== 'TWD' ? t.primaryText : t.textM}`}>
                {currency !== 'TWD' ? `${getCurrencyName(currency)} (${currency})` : '台灣 (TWD)'}
              </span>
           </div>
           <span className={`text-[2.5rem] leading-none font-black tracking-tighter ${currency !== 'TWD' ? t.primaryText : t.text} truncate max-w-[200px] text-right drop-shadow-sm`}>
              {data.amount || '0'}
           </span>
        </div>

        {/* 🌟 沉浸式無縫鍵盤區 */}
        <div className={`transition-all duration-300 ease-in-out ${showK ? 'max-h-[350px] opacity-100 px-4 pb-4 pt-3' : 'max-h-0 opacity-0 overflow-hidden py-0 px-4 pt-0'}`}>
          <div className="grid grid-cols-4 gap-2">
            {['7','8','9','÷', '4','5','6','×', '1','2','3','-', 'C','0','.','+', '⌫','00','=','OK'].map((k, i) => {
              const isOp = ['÷','×','-','+','='].includes(k);
              const isC = k === 'C' || k === '⌫';
              let btnClass = '';
              if (ui.isDark) {
                if (isOp) btnClass = 'bg-black/20 text-rose-400 border border-white/5 hover:bg-black/40 shadow-sm'; 
                else if (isC) btnClass = 'bg-black/20 text-[#A1A1AA] border border-white/5 hover:bg-black/40 shadow-sm'; 
                else btnClass = 'bg-white/5 text-white shadow-sm hover:bg-white/10 border border-white/5'; 
              } else {
                if (isOp) btnClass = 'bg-stone-50 text-rose-500 border border-[#E4E4E7] hover:bg-stone-100 shadow-sm'; 
                else if (isC) btnClass = 'bg-stone-100 text-[#71717A] border border-[#E4E4E7] hover:bg-stone-200 shadow-sm'; 
                else btnClass = 'bg-white text-[#09090B] shadow-md border border-[#E4E4E7] hover:bg-stone-50'; 
              }
              return (
                <button 
                  key={i} 
                  onClick={(e) => { e.stopPropagation(); k === 'OK' ? submit() : handleKey(k); }} 
                  className={`h-[56px] sm:h-[64px] rounded-[1rem] font-black text-[22px] active:scale-95 transition-all duration-150 ${k === 'OK' ? `col-span-1 ${t.primary} ${t.primaryBtnText} shadow-lg hover:brightness-110` : btnClass}`}
                >
                  {k}
                </button>
              )
            })}
          </div>
        </div>

        {/* 🌟 鍵盤收合時，顯示單一確認按鈕 (無縫過渡) */}
        <div className={`px-5 transition-all duration-300 ease-in-out ${!showK ? 'max-h-[100px] opacity-100 pb-6 pt-3' : 'max-h-0 opacity-0 overflow-hidden py-0'}`}>
           <button onClick={submit} className={`w-full py-4 rounded-[1.25rem] font-black text-xl ${t.primaryBtnText} shadow-lg active:scale-95 transition-all hover:brightness-110 ${t.primary}`}>
             確認{initialData ? '修改' : '記帳'}
           </button>
        </div>

      </div>
    </div>
  );
};

// ==========================================
// 🌟 AI 語音記帳表單
// ==========================================
const AIForm = ({ cats, accounts, onBack, onSave, showToast, t, ui }) => {
  const [text, setText] = useState(''); 
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.lang = 'zh-TW';
      recognitionRef.current.interimResults = false;
      recognitionRef.current.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        setText(prev => prev ? `${prev} ${transcript}` : transcript);
      };
      recognitionRef.current.onend = () => setIsListening(false);
      recognitionRef.current.onerror = () => setIsListening(false);
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return showToast("您的瀏覽器不支援語音功能，請用打字的", "error");
    if (isListening) recognitionRef.current.stop();
    else { recognitionRef.current.start(); setIsListening(true); }
  };
  
  // 🌟 還原為原本的 AI API 設定
  const handleParse = async () => {
    if (!apiKey) return showToast("請先在程式碼最上方設定您的 Gemini API Key", "error");
    if (!text.trim()) return; 
    setLoading(true);
    try {
       const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`;
       const options = {
          method: 'POST', 
          headers: { 
            'Content-Type': 'application/json',
            'X-goog-api-key': apiKey
          },
          body: JSON.stringify({ 
            contents: [{ parts: [{ text: `請將以下語言記帳轉換為JSON。語言：「${text}」。這是家庭帳本。必填欄位：amount(數字), category(從[${cats?.expense?.map(c=>c.name).join(',')}]選), type('expense'/'income'/'transfer'), accountId(請挑選最合理的帳戶 ID: [${accounts.map(a=>`${a.name}:${a.id}`).join(',')}]), note(備註)。若無法判斷則填預設值。` }] }]
          })
       };

       const resData = await fetchWithBackoff(url, options);
       if(!resData || !resData.candidates) throw new Error("API 回傳異常，請再試一次");
       
       const rawText = resData.candidates[0].content.parts[0].text;
       const jsonMatch = rawText.match(/\{[\s\S]*\}/);
       const result = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
       
       const acc = accounts.find(a => a.id === result.accountId) || accounts[0];
       const autoPayer = acc ? acc.type : 'joint';
       const autoSplit = 'none';

       onSave({ 
         amount: result.amount || 0, category: result.category || cats?.expense?.[0]?.name, type: result.type || 'expense', 
         accountId: acc.id, payer: autoPayer, split: autoSplit, splitRatio: null, note: result.note || '', tags: ['AI記帳'],
         recordDate: getLocalYYYYMMDD(new Date()), recordTime: getLocalHHmm(new Date())
       });
    } catch (e) { showToast(`AI 解析失敗: ${e.message}`, "error"); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-4 flex flex-col h-full pb-8">
      <button onClick={onBack} className={`text-sm font-bold ${t.textM} mb-2 flex items-center gap-1.5 shrink-0 hover:text-indigo-500 transition-colors`}><ChevronLeft className="w-4 h-4"/> 返回手動記帳</button>
      <div className="relative flex-1">
        <textarea 
          value={text} 
          onChange={e => setText(e.target.value)} 
          placeholder="點擊右下角麥克風說話，例如：「昨天去全聯買便當花了 200，老婆付的...」" 
          className={`w-full h-full p-6 rounded-[2rem] font-bold text-xl resize-none focus:ring-2 ${t.ring} ${t.bg} border ${t.border} outline-none shadow-inner transition-all`} 
        />
        <button 
          onClick={toggleListening} 
          className={`absolute bottom-6 right-6 p-5 rounded-full shadow-[0_10px_25px_rgba(0,0,0,0.15)] transition-all ${isListening ? 'bg-rose-500 text-white animate-pulse scale-110' : `${t.primary} ${t.primaryBtnText} hover:scale-105 active:scale-95`}`}
        >
          {isListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
        </button>
      </div>
      <button 
        onClick={handleParse} 
        disabled={loading || !text} 
        className={`w-full py-5 rounded-2xl font-black text-xl ${t.primary} ${t.primaryBtnText} flex justify-center items-center gap-2 mt-3 shrink-0 shadow-lg disabled:opacity-50 active:scale-95 transition-all hover:brightness-110`}
      >
        {loading ? <Loader2 className="animate-spin w-6 h-6"/> : <Sparkles className="w-6 h-6"/>} 交給 AI 自動解析
      </button>
    </div>
  );
};

// ==========================================
// 🌟 自訂分類管理表單 CategoryForm
// ==========================================
const CategoryForm = ({ categories, onSave, onBack, t }) => {
  const [cats, setCats] = useState({ 
     expense: [...categories.expense], 
     income: [...categories.income] 
  });
  const [tab, setTab] = useState('expense');
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('✨');
  
  const handleAdd = () => {
    if (!newName.trim() || cats[tab].find(c => c.name === newName.trim())) return alert("分類名稱不能重複或空白！");
    const newCategory = { name: newName.trim(), icon: newIcon, color: '#A3B18A' };
    setCats(prev => ({ ...prev, [tab]: [...prev[tab], newCategory] }));
    setNewName('');
  };

  const handleRemove = (name) => {
    setCats(prev => ({ ...prev, [tab]: prev[tab].filter(c => c.name !== name) }));
  };

  return (
    <div className="space-y-6 flex flex-col h-full pb-8 pt-2">
       <button onClick={onBack} className={`text-sm font-bold ${t.textM} flex items-center gap-1.5 shrink-0 hover:text-indigo-500 transition-colors`}><ChevronLeft className="w-4 h-4"/> 返回設定</button>
       <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.bg} shadow-sm`}>
         <button onClick={() => setTab('expense')} className={`flex-1 py-3 font-bold text-sm rounded-xl transition-all ${tab === 'expense' ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>支出分類</button>
         <button onClick={() => setTab('income')} className={`flex-1 py-3 font-bold text-sm rounded-xl transition-all ${tab === 'income' ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>收入分類</button>
       </div>
       
       <div className={`p-5 rounded-3xl border ${t.border} ${t.bg} space-y-4 shadow-sm`}>
         <label className={`font-bold text-sm ${t.textM} px-1`}>新增分類</label>
         <div className="flex gap-3">
            <input 
               value={newIcon} 
               onChange={e => setNewIcon(e.target.value)} 
               maxLength={2}
               className={`w-16 p-4 rounded-xl font-bold text-center text-2xl ${t.cardInner} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-sm`} 
            />
            <input 
               value={newName} 
               onChange={e => setNewName(e.target.value)} 
               placeholder="分類名稱"
               className={`flex-1 p-4 rounded-xl font-bold text-base ${t.cardInner} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-sm`} 
            />
            <button onClick={handleAdd} disabled={!newName} className={`px-6 rounded-xl font-bold ${t.primaryBtnText} shadow-md disabled:opacity-50 active:scale-95 transition-all ${t.primary}`}><Plus className="w-6 h-6"/></button>
         </div>
       </div>

       <div className="flex-1 overflow-y-auto hide-scrollbar pt-2">
         <div className="grid grid-cols-2 gap-3">
           {cats[tab].map(c => (
             <div key={c.name} className={`flex items-center justify-between p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm hover:shadow-md transition-shadow group`}>
                <div className="flex items-center gap-3">
                   <span className="text-2xl drop-shadow-sm">{c.icon}</span>
                   <span className="font-bold text-sm group-hover:text-indigo-500 transition-colors">{c.name}</span>
                </div>
                <Trash2 onClick={() => handleRemove(c.name)} className={`w-5 h-5 text-stone-400 hover:text-red-500 cursor-pointer transition-colors`} />
             </div>
           ))}
         </div>
       </div>

       <button onClick={() => onSave(cats)} className={`w-full py-5 rounded-[1.5rem] font-bold text-lg ${t.primaryBtnText} shadow-lg mt-auto active:scale-95 transition-all hover:brightness-110 ${t.primary}`}>
          儲存分類設定
       </button>
    </div>
  );
};

// ==========================================
// 🌟 聚合式高質感設定表單 (極致緊縮空間)
// ==========================================
const SettingsForm = ({ settings, onSave, onExport, onRecurring, onCategories, onTrash, t }) => {
  const [s, setS] = useState(() => ({
    monthlyBudget: 50000, enableRollover: true, notifyLargeExpense: true,
    largeExpenseThreshold: 3000, notifyBillDue: true, notifyEvents: true,
    notifyAdvanceDays: 3, travelMode: false, travelCurrencies: [],
    travelStartDate: '', travelEndDate: '', uiFontSize: 'md', ...settings
  }));
  const [newCurr, setNewCurr] = useState('');
  const [isFetchingRate, setIsFetchingRate] = useState(false);
  const isDark = t?.bg?.includes('16') || t?.bg?.includes('0B') || false; 

  const handleAddCurrency = async () => { /* 保留原本的貨幣抓取邏輯 (省略內部實作，但這裡給您完整程式防報錯) */ 
    let targetCurrency = newCurr.trim().toUpperCase();
    if (!targetCurrency) return;
    const currencyMap = { '日': 'JPY', 'jpy': 'JPY', '韓': 'KRW', 'krw': 'KRW', '美': 'USD', 'usd': 'USD', '歐': 'EUR', 'eur': 'EUR', '泰': 'THB', 'thb': 'THB', '埃': 'EGP', 'egp': 'EGP' };
    for (const [key, value] of Object.entries(currencyMap)) { if (targetCurrency.includes(key)) { targetCurrency = value; break; } }
    setIsFetchingRate(true);
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${targetCurrency}`);
      const data = await res.json();
      if (data.result === 'success' && data.rates.TWD) {
        setS(prev => ({...prev, travelCurrencies: [...(prev.travelCurrencies||[]), {code: targetCurrency, rate: Number(data.rates.TWD.toFixed(4))}]}));
        setNewCurr('');
      } else alert("找不到該幣別");
    } catch (e) {}
    setIsFetchingRate(false);
  };
  const handleRemoveCurrency = (code) => setS(prev => ({...prev, travelCurrencies: (prev.travelCurrencies||[]).filter(x => x.code !== code)}));

  return (
    <div className="space-y-4 pb-6 pt-2">
      
      {/* 群組 1：系統與預算核心 */}
      <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm overflow-hidden flex flex-col`}>
        {/* 字體大小 */}
        <div className={`px-4 py-3 flex justify-between items-center border-b ${t.border}`}>
           <span className={`font-bold text-sm ${t.text}`}>系統字體大小</span>
           <div className={`flex p-0.5 rounded-lg border ${t.border} ${t.bg} shadow-inner`}>
             {['sm:小', 'md:標準', 'lg:大'].map(size => {
               const [k, l] = size.split(':');
               return <button key={k} onClick={() => setS({...s, uiFontSize: k})} className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${s.uiFontSize === k ? `${t.cardInner} shadow-sm ${t.primaryText}` : t.textM}`}>{l}</button>;
             })}
           </div>
        </div>
        {/* 預算設定 */}
        <div className={`px-4 py-3 flex justify-between items-center border-b ${t.border}`}>
           <span className={`font-bold text-sm ${t.text}`}>家庭總預算</span>
           <div className="flex items-center gap-1">
             <span className={`font-bold text-sm ${t.textM}`}>$</span>
             <input type="number" value={s.monthlyBudget} onChange={e => setS({...s, monthlyBudget: Number(e.target.value)})} className={`w-20 text-right bg-transparent font-black text-base outline-none ${t.primaryText}`} />
           </div>
        </div>
        <div className={`px-4 py-3 flex justify-between items-center`}>
           <span className={`font-bold text-sm ${t.text}`}>預算結轉機制</span>
           <ToggleSwitch checked={s.enableRollover} onChange={val => setS({...s, enableRollover: val})} isDark={isDark} activeClass="bg-emerald-500" />
        </div>
      </div>

      {/* 群組 2：旅行模式 */}
      <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm overflow-hidden flex flex-col transition-all`}>
         <div className="px-4 py-3 flex justify-between items-center">
           <span className={`font-bold text-sm flex items-center gap-2 ${s.travelMode ? 'text-[#0EA5E9]' : t.text}`}><Globe className="w-4 h-4"/> 多點旅行模式</span>
           <ToggleSwitch checked={s.travelMode} onChange={val => setS({...s, travelMode: val})} isDark={isDark} activeClass="bg-[#0EA5E9]" />
         </div>
         {s.travelMode && (
           <div className={`px-4 pb-4 pt-1 bg-black/5 dark:bg-white/5 space-y-3`}>
             <div className="flex gap-2">
                <input type="date" value={s.travelStartDate || ''} onChange={e => setS({...s, travelStartDate: e.target.value})} className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`} />
                <span className={`self-center text-xs font-bold ${t.textM}`}>至</span>
                <input type="date" value={s.travelEndDate || ''} onChange={e => setS({...s, travelEndDate: e.target.value})} className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`} />
             </div>
             <div className="flex gap-2">
               <input value={newCurr} onChange={e => setNewCurr(e.target.value)} className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`} placeholder="輸入國家或幣別..." />
               <button onClick={handleAddCurrency} disabled={!newCurr || isFetchingRate} className={`px-3 rounded-lg text-xs font-bold text-white bg-[#0EA5E9] active:scale-95 transition-all`}>
                 {isFetchingRate ? <Loader2 className="animate-spin w-4 h-4"/> : <Plus className="w-4 h-4"/>}
               </button>
             </div>
             {(s.travelCurrencies || []).map(c => (
               <div key={c.code} className={`flex justify-between items-center p-2 rounded-lg border ${t.border} ${t.cardInner} shadow-sm`}>
                 <span className={`font-bold text-xs ${t.text} w-16 truncate`}>{c.code}</span>
                 <input type="number" step="0.01" value={c.rate} onChange={e => setS({...s, travelCurrencies: s.travelCurrencies.map(x => x.code === c.code ? {...x, rate: Number(e.target.value)} : x)})} className={`w-16 bg-transparent text-xs font-bold text-center border-b ${t.border} outline-none text-[#0EA5E9]`} />
                 <Trash2 onClick={() => handleRemoveCurrency(c.code)} className="w-3.5 h-3.5 text-stone-400 hover:text-red-500 cursor-pointer"/>
               </div>
             ))}
           </div>
         )}
      </div>

      {/* 群組 3：推播防護網 */}
      <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm overflow-hidden flex flex-col`}>
         <div className={`px-4 py-3 flex justify-between items-center border-b ${t.border}`}>
           <span className={`font-bold text-sm ${t.text}`}>大額消費防護 (超過 $ {s.largeExpenseThreshold})</span>
           <ToggleSwitch checked={s.notifyLargeExpense} onChange={val => setS({...s, notifyLargeExpense: val})} isDark={isDark} activeClass="bg-rose-500" />
         </div>
         <div className={`px-4 py-3 flex justify-between items-center border-b ${t.border}`}>
           <span className={`font-bold text-sm ${t.text}`}>帳單與存錢到期提醒</span>
           <ToggleSwitch checked={s.notifyBillDue} onChange={val => setS({...s, notifyBillDue: val, notifyEvents: val})} isDark={isDark} activeClass="bg-indigo-500" />
         </div>
      </div>

      {/* 快捷管理按鈕區 */}
      <div className="grid grid-cols-3 gap-2 pt-2">
        <button onClick={onCategories} className={`py-3 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex flex-col items-center gap-1 shadow-sm active:scale-95`}><List className="w-5 h-5 text-indigo-500" /> 分類</button>
        <button onClick={onRecurring} className={`py-3 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex flex-col items-center gap-1 shadow-sm active:scale-95`}><Repeat className="w-5 h-5 text-emerald-500" /> 週期</button>
        <button onClick={onTrash} className={`py-3 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex flex-col items-center gap-1 shadow-sm active:scale-95`}><ArchiveRestore className="w-5 h-5 text-amber-500"/> 資源</button>
      </div>

      <div className="flex gap-2 mt-2">
        <button onClick={() => onSave(s)} className={`flex-1 py-3.5 rounded-[1rem] font-bold text-sm text-white shadow-md ${t.primary} active:scale-95 transition-all`}>儲存設定</button>
        <button onClick={onExport} className={`px-4 py-3.5 rounded-[1rem] font-bold text-sm border ${t.border} ${t.bg} shadow-sm text-emerald-500 active:scale-95 transition-all`}><DownloadCloud className="w-5 h-5"/></button>
      </div>
    </div>
  );
};

const BarcodeDisplay = ({ code, t }) => {
  const safeCode = code ? encodeURIComponent(code) : '';
  const barcodeUrl = safeCode ? `https://bwipjs-api.metafloor.com/?bcid=code39&text=${safeCode}&scale=3&height=12&includetext=false` : null;
  return (
    <div className="mb-4">
      <div className={`bg-white border-2 border-stone-200 rounded-3xl p-6 flex flex-col items-center justify-center shadow-sm min-h-[140px] relative overflow-hidden`}>
         {barcodeUrl ? (
           <img src={barcodeUrl} alt="Barcode" className="w-full h-24 object-contain mb-4 mix-blend-multiply relative z-10" />
         ) : (
           <div className="flex gap-1.5 h-16 mb-4 w-full justify-center opacity-30 relative z-10">
             {[1,0,1,1,0,1,0,0,1,1,1,0,1,0,1,1,0,0,1,0,1,1].map((v,i) => <div key={i} className={`w-1.5 h-full ${v ? 'bg-[#2A2623]' : 'bg-transparent'}`}></div>)}
           </div>
         )}
         <span className="font-mono font-black text-2xl text-[#2A2623] tracking-[0.2em] relative z-10">{code || '尚未設定'}</span>
         <div className="absolute inset-0 bg-gradient-to-b from-transparent to-stone-50/50 pointer-events-none"></div>
      </div>
    </div>
  );
};

const BarcodeForm = ({ codes, onSave, t }) => {
  const [tab, setTab] = useState('h');
  const [h, setH] = useState(codes.h || ''); 
  const [w, setW] = useState(codes.w || ''); 
  const [mode, setMode] = useState('view'); 

  // 🗑️ 已經將原本這裡那一大段 useEffect (包含 showPOS, showHistoryModal...) 刪除了！

  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className={`flex ${t.bg} p-1.5 rounded-2xl shadow-sm`}>
        <button onClick={() => setTab('h')} className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all ${tab === 'h' ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>👨 老公</button>
        <button onClick={() => setTab('w')} className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all ${tab === 'w' ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>👩 老婆</button>
      </div>
      {mode === 'view' ? (
        <div className={`p-6 rounded-[2rem] ${t.bg} border ${t.border} space-y-6 shadow-sm`}>
          <BarcodeDisplay code={tab === 'h' ? h : w} t={t} />
          <button onClick={() => setMode('edit')} className={`w-full py-4 rounded-[1.25rem] font-bold text-sm border ${t.border} ${t.cardInner} ${t.text} shadow-sm active:scale-95 transition-all hover:border-indigo-500/30`}>設定 / 修改條碼</button>
        </div>
      ) : (
        <div className={`p-6 rounded-[2rem] ${t.bg} border ${t.border} space-y-6 shadow-sm`}>
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-1`}>{tab === 'h' ? '老公' : '老婆'} 手機條碼</label>
            <input value={tab === 'h' ? h : w} onChange={e => tab === 'h' ? setH(e.target.value.toUpperCase()) : setW(e.target.value.toUpperCase())} className={`w-full p-4 rounded-xl uppercase font-mono text-lg font-bold ${t.cardInner} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} placeholder="/..." />
          </div>
          <button onClick={() => { onSave(h, w); setMode('view'); }} className={`w-full py-4 rounded-[1.25rem] font-bold text-base text-white shadow-md ${t.primary} mt-2 active:scale-95 transition-all hover:brightness-110`}>儲存設定</button>
        </div>
      )}
    </div>
  );
};

const RecurringForm = ({ rules, accounts, cats, onSave, onDelete, onBack, t, ui }) => {
  const [view, setView] = useState('list');
  const [step, setStep] = useState(1);
  const [r, setR] = useState({ 
    name: '', frequency: 'monthly', interval: 1, 
    txData: { type: 'expense', category: cats.expense[0].name, accountId: accounts[0]?.id||'', amount: '', note: '' } 
  });

  if (view === 'list') return (
    <div className="space-y-5 h-full flex flex-col pb-8 pt-2">
      <button onClick={onBack} className={`text-sm font-bold ${t.textM} mb-1 flex items-center gap-1.5 shrink-0 hover:text-indigo-500 transition-colors`}><ChevronLeft className="w-4 h-4"/> 返回設定</button>
      <button onClick={() => setView('add')} className={`w-full py-5 rounded-2xl border-2 border-dashed ${t.border} ${t.textM} font-bold text-base flex justify-center items-center gap-2 hover:border-indigo-500 hover:text-indigo-500 transition-colors active:scale-95`}>
        + 新增自動記帳規則
      </button>
      <div className="flex-1 overflow-y-auto space-y-4 scrollbar-hide">
        {rules.length === 0 ? <div className={`text-center py-16 text-sm ${t.textM} font-bold border ${t.border} rounded-[2rem] ${t.bg} shadow-sm`}>尚無自動記帳規則</div> : rules.map(rule => (
          <div key={rule.id} className={`p-5 rounded-3xl border ${t.border} ${t.cardInner} flex justify-between items-center relative shadow-sm hover:shadow-md transition-shadow`}>
            <div>
              <h4 className="font-extrabold text-base">{rule.name}</h4>
              <p className={`text-xs font-bold ${t.textM} mt-1.5`}>每 {rule.interval} {rule.frequency === 'monthly' ? '個月' : '週'}</p>
            </div>
            <div className="text-right pr-8">
              <span className="font-black text-xl drop-shadow-sm">${rule.txData.amount}</span>
              <p className={`text-xs font-bold ${t.textM} mt-1`}>{rule.txData.type === 'transfer' ? '轉帳' : rule.txData.category}</p>
            </div>
            <button onClick={() => onDelete(rule.id)} className={`absolute top-5 right-4 ${t.textM} hover:text-red-500 p-1 transition-colors`}>
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-5 h-full flex flex-col pb-8 pt-2">
      <div className="flex items-center gap-3 mb-2">
        <button onClick={() => { setView('list'); setStep(1); }} className={`p-2.5 rounded-full border ${t.border} active:scale-95 transition-all hover:shadow-sm`}><ChevronLeft className={`w-5 h-5 ${t.textM}`}/></button>
        <span className="font-bold text-base">步驟 {step}/3: {step === 1 ? '基本設定' : step === 2 ? '記帳內容' : '確認規則'}</span>
      </div>
      {step === 1 && (
        <div className="space-y-6 flex-1 animate-in slide-in-from-right-2">
          <input value={r.name} onChange={e => setR({ ...r, name: e.target.value })} placeholder="規則名稱 (如: 每月房租)" className={`w-full p-5 rounded-2xl font-bold text-xl ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} />
          <div className="space-y-3">
            <label className={`font-bold text-sm ${t.textM} px-1`}>多久發生一次？</label>
            <div className="flex gap-4 items-center">
              <span className="font-bold text-lg px-2">每</span>
              <input type="number" min="1" value={r.interval} onChange={e => setR({ ...r, interval: Number(e.target.value) })} className={`w-24 p-4 rounded-xl font-bold text-xl text-center ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} />
              <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.bg} flex-1 shadow-sm`}>
                {['monthly:個月', 'weekly:週'].map(i => { 
                  const [k, l] = i.split(':'); 
                  return <button key={k} onClick={() => setR({ ...r, frequency: k })} className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${r.frequency === k ? `${t.cardInner} shadow-md ${t.primaryText}` : t.textM}`}>{l}</button> 
                })}
              </div>
            </div>
          </div>
          <button onClick={() => setStep(2)} disabled={!r.name} className={`w-full py-5 rounded-2xl font-bold text-lg ${t.primary} text-white shadow-md disabled:opacity-50 mt-auto active:scale-95 transition-all`}>下一步</button>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-5 flex-1 flex flex-col animate-in slide-in-from-right-2">
          <p className={`font-bold text-xs ${t.textM} px-1`}>設定時間到了要自動記下的內容：</p>
          <TxForm accounts={accounts} cats={cats} tags={[]} initialData={null} templates={[]} settings={{}} onAI={()=>{}} onAddTag={()=>{}} onSaveTemplate={()=>{}} onDeleteTemplate={()=>{}} onSave={(txData) => { setR({ ...r, txData }); setStep(3); }} t={t} ui={ui} />
        </div>
      )}
      {step === 3 && (
        <div className="space-y-6 text-center flex-1 flex flex-col justify-center items-center animate-in zoom-in-95">
          <Repeat className={`w-20 h-20 mb-4 ${t.primaryText} opacity-80`} />
          <h3 className="font-black text-3xl mb-4">確認建立規則？</h3>
          <div className={`p-6 rounded-[2rem] border ${t.border} ${t.bg} w-full text-left space-y-4 shadow-sm`}>
            <p className="flex justify-between items-center"><span className={`text-sm ${t.textM} font-bold`}>名稱：</span><span className="font-black text-lg">{r.name}</span></p>
            <p className="flex justify-between items-center"><span className={`text-sm ${t.textM} font-bold`}>頻率：</span><span className="font-bold text-base bg-indigo-500/10 text-indigo-500 px-3 py-1 rounded-lg">每 {r.interval} {r.frequency === 'monthly' ? '個月' : '週'}</span></p>
            <hr className={t.border} />
            <p className="flex justify-between items-center"><span className={`text-sm ${t.textM} font-bold`}>內容：</span><span className="font-black text-2xl drop-shadow-sm">{r.txData.type === 'transfer' ? '轉帳' : r.txData.category} ${r.txData.amount}</span></p>
          </div>
          <button onClick={() => { onSave({ ...r, nextDueDate: new Date(), createdAt: serverTimestamp() }); setView('list'); }} className={`w-full py-5 rounded-2xl font-black text-lg ${t.primary} text-white shadow-lg mt-auto active:scale-95 transition-all hover:brightness-110`}>確認建立</button>
        </div>
      )}
    </div>
  );
};

const AccForm = ({ onSave, initialData, currentBalance = 0, t }) => {
  const [n, setN] = useState(initialData?.name || ''); 
  const [i, setI] = useState(initialData?.icon || '💳');
  const [actualBal, setActualBal] = useState(initialData ? String(currentBalance) : '');
  const [budget, setBudget] = useState(initialData?.budget || ''); 
  const [singleLimit, setSingleLimit] = useState(initialData?.singleLimit || '');
  const [monthlyLimit, setMonthlyLimit] = useState(initialData?.monthlyLimit || '');
  const [isUntouchable, setIsUntouchable] = useState(initialData?.isUntouchable || false);
  
  // 🌟 新增信用卡專屬設定
  const [isCredit, setIsCredit] = useState(initialData?.isCredit || false);
  const [billingDay, setBillingDay] = useState(initialData?.billingDay || '');
  const [paymentDay, setPaymentDay] = useState(initialData?.paymentDay || '');

  return (
    <div className="space-y-6 pb-8 pt-4">
      <div className={`flex ${t.bg} p-1.5 rounded-2xl shadow-sm mb-2`}>
        <button onClick={() => setIsCredit(false)} className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${!isCredit ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>一般帳戶</button>
        <button onClick={() => setIsCredit(true)} className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${isCredit ? `${t.cardInner} shadow-md ${t.text}` : t.textM}`}>💳 信用卡</button>
      </div>

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>{isCredit ? '卡片名稱' : '帳戶名稱'}</label>
        <input value={n} onChange={e => setN(e.target.value)} placeholder={isCredit ? "例如：國泰CUBE卡" : "例如：中信戶頭"} className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-inner transition-all`} />
      </div>

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>{initialData ? '校正目前實際餘額 ($)' : '初始餘額 ($)'}</label>
        <input type="number" value={actualBal} onChange={e => setActualBal(e.target.value)} placeholder="0" className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-inner transition-all`} />
        {initialData && actualBal !== '' && Number(actualBal) !== currentBalance && (
          <p className="text-xs font-bold text-indigo-500 px-2">
            將自動補一筆「餘額校正」{Number(actualBal) > currentBalance ? `收入 +$${(Number(actualBal) - currentBalance).toLocaleString()}` : `支出 -$${(currentBalance - Number(actualBal)).toLocaleString()}`}
          </p>
        )}
      </div>

      {!isCredit ? (
        <>
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-2`}>此帳戶每月初始總預算 ($)</label>
            <input type="number" value={budget} onChange={e => setBudget(e.target.value)} placeholder="例如：30000" className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-inner transition-all`} />
          </div>
          <div className={`flex justify-between items-center p-4 rounded-xl border ${t.border} ${t.bg} shadow-sm`}>
            <div>
               <p className={`font-bold text-sm ${t.text}`}>設為「不可動用資金」</p>
               <p className={`text-xs ${t.textM} mt-1`}>開啟後，金額不計入可用資金</p>
            </div>
            <ToggleSwitch checked={isUntouchable} onChange={setIsUntouchable} isDark={t.bg.includes('16')} />
          </div>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-2`}>每月結帳日</label>
            <input type="number" min="1" max="31" value={billingDay} onChange={e => setBillingDay(e.target.value)} placeholder="如: 5" className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`} />
          </div>
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-2`}>每月繳款日</label>
            <input type="number" min="1" max="31" value={paymentDay} onChange={e => setPaymentDay(e.target.value)} placeholder="如: 20" className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className={`text-xs font-bold ${t.textM} px-2`}>單筆消費上限 ($)</label>
          <input type="number" value={singleLimit} onChange={e => setSingleLimit(e.target.value)} placeholder="不限制" className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`} />
        </div>
        <div className="space-y-2">
          <label className={`text-xs font-bold ${t.textM} px-2`}>{isCredit ? '信用卡額度' : '每月累積上限'} ($)</label>
          <input type="number" value={monthlyLimit} onChange={e => setMonthlyLimit(e.target.value)} placeholder="不限制" className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`} />
        </div>
      </div>

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>圖示</label>
        <div className="flex gap-2 text-3xl overflow-x-auto py-2 hide-scrollbar">
          {['💳','🏦','💼','💎', '✈️', '🪙', '🛍️', '🍎'].map(x => (
            <button key={x} type="button" onClick={() => setI(x)} className={`p-4 border rounded-2xl shrink-0 transition-all ${i === x ? `${t.primaryText} ${t.bg} border-transparent shadow-md scale-105` : `${t.border} ${t.cardInner}`}`}>{x}</button>
          ))}
        </div>
      </div>

      <button type="button" onClick={() => onSave({ id: initialData?.id, name: n, type: initialData?.type || 'joint', icon: i, balance: initialData ? (initialData.balance || 0) : (Number(actualBal) || 0), targetBalance: initialData && actualBal !== '' ? Number(actualBal) : null, budget: budget !== '' ? Number(budget) : 0, singleLimit: singleLimit !== '' ? Number(singleLimit) : 0, monthlyLimit: monthlyLimit !== '' ? Number(monthlyLimit) : 0, isUntouchable: !isCredit ? isUntouchable : false, isCredit, billingDay: Number(billingDay)||'', paymentDay: Number(paymentDay)||'' })} disabled={!n} className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg ${t.primary} disabled:opacity-50 mt-4 active:scale-95 transition-all`}>
        {initialData ? '儲存修改' : '建立帳戶'}
      </button>
    </div>
  );
};

// 🌟 瘦身版：帳單表單
const BillForm = ({ accounts, onSave, initialData, t }) => {
  const [n, setN] = useState(initialData?.name || ''); 
  const [a, setA] = useState(initialData ? String(initialData.amount) : ''); 
  const [d, setD] = useState(initialData?.dueDate || 1);
  const [accIds, setAccIds] = useState(initialData?.accountIds?.length > 0 ? initialData.accountIds : [accounts[0]?.id]);

  const toggleAcc = (id) => setAccIds(accIds.includes(id) && accIds.length > 1 ? accIds.filter(x => x !== id) : [...new Set([...accIds, id])]);

  return (
    <div className="space-y-3 pb-6 pt-2">
      <div className={`flex items-center p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}>
         <span className={`text-[11px] font-bold ${t.textM} w-16 shrink-0`}>帳單名稱</span>
         <input value={n} onChange={e => setN(e.target.value)} placeholder="例如: 網路費" className={`flex-1 bg-transparent outline-none font-bold text-sm ${t.text}`} />
      </div>

      <div className={`p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner space-y-2`}>
         <span className={`text-[11px] font-bold ${t.textM}`}>扣款帳戶 (可複選平分)</span>
         <div className="flex overflow-x-auto hide-scrollbar gap-1.5">
           {accounts.map(acc => (
             <button key={acc.id} type="button" onClick={() => toggleAcc(acc.id)} className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${accIds.includes(acc.id) ? `${t.cardInner} shadow-sm text-indigo-500 border border-indigo-500/20` : `border ${t.border} ${t.textM}`}`}>{acc.name}</button>
           ))}
         </div>
      </div>

      <div className="flex gap-3">
        <div className={`flex items-center flex-1 p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}>
          <span className={`text-[11px] font-bold ${t.textM} w-10 shrink-0`}>金額 $</span>
          <input type="number" value={a} onChange={e => setA(e.target.value)} placeholder="0" className={`flex-1 bg-transparent outline-none font-bold text-sm ${t.primaryText}`} />
        </div>
        <div className={`flex items-center flex-1 p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}>
          <span className={`text-[11px] font-bold ${t.textM} w-16 shrink-0`}>每月繳款日</span>
          <input type="number" min="1" max="31" value={d} onChange={e => setD(e.target.value)} className={`w-12 bg-transparent text-center outline-none font-bold text-sm ${t.text}`} />
        </div>
      </div>

      <button type="button" onClick={() => onSave({ id: initialData?.id, name: n, amount: Number(a), dueDate: Number(d), accountIds: accIds, icon: initialData?.icon || '🧾' })} disabled={!n || !a || accIds.length === 0} className={`w-full py-3.5 mt-2 rounded-[1rem] font-bold text-sm text-white shadow-md ${t.primary} disabled:opacity-50 active:scale-95 transition-all`}>
        {initialData ? '儲存修改' : '建立帳單'}
      </button>
    </div>
  );
};
// 🌟 存錢計畫表單 (美化升級版)
const SavingForm = ({ accounts, onSave, t }) => {
  const [n, setN] = useState(''); 
  const [a, setA] = useState(''); 
  const [d, setD] = useState(1);
  const [accId, setAccId] = useState(accounts[0]?.id || '');
  const [i, setI] = useState('💰'); // 🌟 新增圖示狀態

  return (
    <div className="space-y-6 pb-8 pt-4">
      {/* 計畫名稱 */}
      <div className="space-y-2">
         <label className={`text-xs font-bold ${t.textM} px-2`}>存錢計畫名稱</label>
         <input 
           value={n} onChange={e => setN(e.target.value)} placeholder="例如: 買房基金、台股定存" 
           className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} 
         />
      </div>

      {/* 🌟 新增：圖示選擇器 */}
      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>代表圖示</label>
        <div className="flex gap-2 text-3xl overflow-x-auto py-2 hide-scrollbar">
          {['💰', '🐷', '🏠', '🚗', '✈️', '📈', '💍', '🎓'].map(x => (
            <button 
              key={x} 
              type="button"
              onClick={() => setI(x)} 
              className={`p-4 border rounded-2xl shrink-0 transition-all ${i === x ? `${t.primaryText} ${t.bg} border-transparent shadow-md scale-105` : `${t.border} ${t.cardInner} hover:bg-stone-50 dark:hover:bg-slate-800`}`}
            >
              {x}
            </button>
          ))}
        </div>
      </div>

      {/* 帳戶選擇 */}
      <div className="space-y-2">
         <label className={`text-xs font-bold ${t.textM} px-2`}>存入目標帳戶</label>
         <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1 shadow-inner`}>
           {accounts.map(acc => (
             <button
               key={acc.id} 
               type="button"
               onClick={() => setAccId(acc.id)}
               className={`shrink-0 px-5 py-3 font-bold text-sm rounded-xl transition-all ${accId === acc.id ? `${t.cardInner} shadow-md text-indigo-500` : t.textM}`}
             >
               {acc.name}
             </button>
           ))}
         </div>
      </div>

      {/* 金額與日期改為並排 Grid 佈局，更節省空間 */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className={`text-xs font-bold ${t.textM} px-2`}>每月金額 ($)</label>
          <input type="number" value={a} onChange={e => setA(e.target.value)} placeholder="0" className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} />
        </div>
        <div className="space-y-2">
          <label className={`text-xs font-bold ${t.textM} px-2`}>每月幾號存？</label>
          <input type="number" min="1" max="31" value={d} onChange={e => setD(e.target.value)} className={`w-full p-4 rounded-xl font-bold text-base text-center ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} />
        </div>
      </div>

      <button 
        type="button"
        onClick={() => onSave({name: n, amount: Number(a), dueDate: Number(d), accountId: accId, icon: i})} 
        disabled={!n || !a || !accId} 
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg bg-indigo-500 disabled:opacity-50 mt-4 active:scale-95 transition-all hover:bg-indigo-600`}
      >
        建立存錢計畫
      </button>
    </div>
  );
};

const NoteForm = ({ data, onSave, onDelete, t }) => {
  const [ti, setTi] = useState(data?.title || ''); 
  const [c, setC] = useState(data?.content || '');
  
  return (
    <div className={`space-y-4 flex flex-col h-full ${t.bg} p-6 rounded-[2rem] border ${t.border} shadow-inner mb-8 mt-4`}>
      <div className={`flex justify-between items-center mb-2 border-b ${t.border} pb-4`}>
        <input 
          value={ti} 
          onChange={e => setTi(e.target.value)} 
          placeholder="標題..." 
          className={`w-full p-2 font-black text-2xl bg-transparent border-none focus:outline-none ${t.text}`} 
        />
        {data && <Trash2 onClick={() => onDelete(data.id)} className={`${t.textM} hover:text-red-500 cursor-pointer w-5 h-5 shrink-0 transition-colors`}/>}
      </div>
      <textarea 
        value={c} 
        onChange={e => setC(e.target.value)} 
        placeholder="內容..." 
        className={`flex-1 w-full p-2 resize-none min-h-[300px] font-bold text-base bg-transparent border-none focus:outline-none ${t.textM} leading-relaxed`} 
      />
      <button 
        onClick={() => onSave({id:data?.id, title:ti, content:c})} 
        disabled={!ti && !c} 
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg ${t.primary} disabled:opacity-50 mt-4 active:scale-95 transition-all hover:brightness-110`}
      >
        儲存筆記
      </button>
    </div>
  );
};

const EventForm = ({ onSave, t }) => {
  const today = new Date();
  const [ti, setTi] = useState(''); 
  const [dateStr, setDateStr] = useState(getLocalYYYYMMDD(today));
  const [displayDate, setDisplayDate] = useState(`${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`);
  
  const handleDateType = (e) => {
    let val = e.target.value.replace(/\D/g, ''); 
    if (val.length > 8) val = val.slice(0, 8);
    let formatted = val;
    if (val.length >= 5) formatted = `${val.slice(0,2)}/${val.slice(2,4)}/${val.slice(4)}`;
    else if (val.length >= 3) formatted = `${val.slice(0,2)}/${val.slice(2)}`;
    setDisplayDate(formatted);
    if (val.length === 8) { 
      const d = val.slice(0,2); const m = val.slice(2,4); const y = val.slice(4); 
      setDateStr(`${y}-${m}-${d}`); 
    }
  };
  
  const handleDateSelect = (e) => {
    const val = e.target.value; 
    setDateStr(val);
    if (val) { 
      const [y, m, d] = val.split('-'); 
      setDisplayDate(`${d}/${m}/${y}`); 
    }
  };
  
  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className="space-y-2">
        <label className={`block text-xs font-bold ${t.textM} px-1`}>名稱</label>
        <input 
          value={ti} 
          onChange={e => setTi(e.target.value)} 
          placeholder="名稱 (例如: 結婚紀念日)" 
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} 
        />
      </div>
      <div className="space-y-2">
        <label className={`block text-xs font-bold ${t.textM} px-1`}>日期 (DD/MM/YYYY)</label>
        <div className="relative">
          <input 
            type="text" 
            value={displayDate} 
            onChange={handleDateType} 
            placeholder="DD/MM/YYYY" 
            maxLength={10} 
            className={`w-full p-4 pr-12 rounded-xl ${t.bg} border ${t.border} shadow-inner font-bold text-base outline-none focus:ring-2 ${t.ring} transition-all`} 
          />
          <div className="absolute right-0 top-0 bottom-0 w-12 flex items-center justify-center overflow-hidden pointer-events-none">
            <Calendar className={`w-5 h-5 ${t.textM}`} />
          </div>
          <input 
            type="date" 
            value={dateStr} 
            onChange={handleDateSelect} 
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
          />
        </div>
      </div>
      <button 
        onClick={() => onSave({title:ti, date:dateStr, icon:'🎉'})} 
        disabled={!ti || !dateStr || displayDate.length !== 10} 
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg bg-pink-500/90 disabled:opacity-50 mt-4 active:scale-95 transition-all hover:bg-pink-500`}
      >
        新增日子
      </button>
    </div>
  );
};

const GoalForm = ({ onSave, t }) => {
  const [ti, setTi] = useState(''); 
  const [a, setA] = useState('');
  
  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className="space-y-2">
         <label className={`block text-xs font-bold ${t.textM} px-1`}>目標名稱</label>
         <input 
           value={ti} 
           onChange={e => setTi(e.target.value)} 
           placeholder="例如: 歐洲旅遊" 
           className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} 
         />
      </div>
      <div className="space-y-2">
         <label className={`block text-xs font-bold ${t.textM} px-1`}>目標金額</label>
         <input 
           type="number" 
           value={a} 
           onChange={e => setA(e.target.value)} 
           placeholder="$0" 
           className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`} 
         />
      </div>
      <button 
        onClick={() => onSave({title:ti, targetAmount:Number(a)})} 
        disabled={!ti || !a} 
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg ${t.primary} disabled:opacity-50 mt-4 active:scale-95 transition-all hover:brightness-110`}
      >
        建立願望
      </button>
    </div>
  );
};

const FundForm = ({ goal, onSave, t }) => {
  const [a, setA] = useState('');
  
  return (
    <div className="space-y-6 text-center pb-8 pt-4">
      <p className={`font-bold text-lg ${t.textM} mb-6`}>存入資金到 <span className={`${t.primaryText} ml-1`}>{goal?.title}</span></p>
      <input 
        type="number" 
        value={a} 
        onChange={e => setA(e.target.value)} 
        autoFocus 
        placeholder="$0" 
        className={`w-full py-8 text-center font-black text-6xl bg-transparent border-b-2 ${t.border} ${t.text} focus:outline-none focus:border-indigo-500 transition-colors drop-shadow-sm`} 
      />
      <button 
        onClick={() => onSave(Number(a))} 
        disabled={!a} 
        className={`w-full py-5 rounded-[1.5rem] font-black text-xl text-white shadow-lg ${t.primary} disabled:opacity-50 mt-10 active:scale-95 transition-all hover:brightness-110`}
      >
        確認存入
      </button>
    </div>
  );

}; 

// 🌟 獨立外匯計算機 (升級完整數字鍵盤)
const FxCalcModal = ({ currencies, t }) => {
  const [amt, setAmt] = useState('');
  const [curr, setCurr] = useState(currencies[0]?.code || '');
  const activeRate = currencies.find(c => c.code === curr)?.rate || 1;

  // 🌟 防呆：如果還沒在設定加入任何外幣，顯示提示
  if (!currencies || currencies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
        <span className="text-6xl mb-2 drop-shadow-sm">🌍</span>
        <p className={`font-bold text-lg ${t.text}`}>尚未加入任何外幣</p>
        <p className={`text-sm ${t.textM}`}>請先前往「設定 &gt; 多點跨國旅行模式」加入您要使用的國家幣別喔！</p>
      </div>
    );
  }

  // 計算機邏輯引擎
  const evaluateMath = safeEvaluateMath;

  const handleKey = (k) => {
    if (k === '=') setAmt(evaluateMath(amt));
    else if (k === 'C') setAmt('');
    else if (k === '⌫') setAmt(amt.slice(0, -1));
    else setAmt(amt + k);
  };

  const currentTotalAmount = Number(evaluateMath(amt)) || 0;
  const isDark = t.bg.includes('16') || t.bg.includes('0B');

  return (
    <div className="space-y-4 pb-4 pt-2 flex flex-col h-full overflow-hidden">
      {/* 幣別切換列 */}
      <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-2 shrink-0">
        {currencies.map(c => (
          <button key={c.code} onClick={() => setCurr(c.code)} className={`shrink-0 px-5 py-2.5 rounded-full font-bold text-sm transition-all ${curr === c.code ? `${t.primary} ${t.primaryBtnText} shadow-md` : `${t.bg} ${t.textM} border ${t.border}`}`}>
            {c.code} ({c.rate})
          </button>
        ))}
      </div>
      
      {/* 沉浸式金額顯示器 */}
      <div className={`p-5 sm:p-6 rounded-[2rem] ${t.bg} border ${t.border} shadow-inner space-y-4 shrink-0`}>
         <div className="flex justify-between items-end gap-4">
           <span className={`text-sm font-bold ${t.textM} shrink-0`}>輸入 {curr}</span>
           <span className={`bg-transparent outline-none font-black text-4xl sm:text-5xl ${t.primaryText} drop-shadow-sm truncate text-right`}>
             {amt || '0'}
           </span>
         </div>
         <hr className={`border-dashed ${t.border}`} />
         <div className="flex justify-between items-end gap-4">
           <span className={`text-sm font-bold ${t.textM} shrink-0`}>換算台幣 TWD</span>
           <span className={`font-black text-3xl sm:text-4xl ${t.text} truncate text-right`}>
             ${currentTotalAmount ? Math.round(currentTotalAmount * activeRate).toLocaleString() : '0'}
           </span>
         </div>
      </div>
      
      {/* 實體數字鍵盤區 */}
      <div className="flex-1 flex flex-col justify-end pt-2">
        <div className="grid grid-cols-4 gap-2">
          {['7','8','9','÷', '4','5','6','×', '1','2','3','-', 'C','0','.','+', '⌫','00','='].map((k, i) => {
            const isOp = ['÷','×','-','+','='].includes(k);
            const isC = k === 'C' || k === '⌫';
            let btnClass = '';
            
            if (isDark) {
              if (isOp) btnClass = 'bg-black/20 text-rose-400 border border-white/5 hover:bg-black/40 shadow-sm'; 
              else if (isC) btnClass = 'bg-black/20 text-[#A1A1AA] border border-white/5 hover:bg-black/40 shadow-sm'; 
              else btnClass = 'bg-white/5 text-white shadow-sm hover:bg-white/10 border border-white/5'; 
            } else {
              if (isOp) btnClass = 'bg-stone-50 text-rose-500 border border-[#E4E4E7] hover:bg-stone-100 shadow-sm'; 
              else if (isC) btnClass = 'bg-stone-100 text-[#71717A] border border-[#E4E4E7] hover:bg-stone-200 shadow-sm'; 
              else btnClass = 'bg-white text-[#09090B] shadow-md border border-[#E4E4E7] hover:bg-stone-50'; 
            }
            
            return (
              <button 
                key={i} 
                onClick={(e) => { e.stopPropagation(); handleKey(k); }} 
                className={`h-[56px] sm:h-[64px] rounded-[1rem] font-black text-[22px] active:scale-95 transition-all duration-150 ${k === '=' ? `col-span-2 ${t.primary} ${t.primaryBtnText} shadow-lg hover:brightness-110` : btnClass}`}
              >
                {k}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  );
};
