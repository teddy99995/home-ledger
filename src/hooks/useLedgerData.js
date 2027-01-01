import { useState, useEffect, useRef } from 'react';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from '../config/constants';
import {
  getLocalYYYYMM,
  getLocalYYYYMMDD,
  calculateDaysDiff
} from '../utils/formatters';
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
  setDoc
} from '../services/firebase';

const ACCOUNTS_CACHE_KEY = 'homeLedgerCachedAccounts';

const loadCachedAccounts = () => {
  try {
    const raw = localStorage.getItem(ACCOUNTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((a) => a && a.id && a.name) : [];
  } catch {
    return [];
  }
};

export function useLedgerData({ showToast }) {
  const [user, setUser] = useState(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [hasPendingWrites, setHasPendingWrites] = useState(false);

  const [data, setData] = useState(() => ({
    tx: [],
    trash: [],
    accounts: loadCachedAccounts(),
    bills: [],
    savings: [],
    notes: [],
    shopping: [],
    goals: [],
    events: [],
    tags: [],
    recurringRules: [],
    templates: [],
    fxReserves: [],
    categories: DEFAULT_CATEGORIES
  }));

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const processedRecurring = useRef(false);

  // 骨架屏載入逾時防護（離線或空帳本時不卡住）
  useEffect(() => {
    const fallbackTimer = setTimeout(() => setIsInitialLoading(false), 2500);
    return () => clearTimeout(fallbackTimer);
  }, []);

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
            savings: snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => a.dueDate - b.dueDate)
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
            const sortedAccounts = snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
            try {
              const cacheable = sortedAccounts.map((acc) => {
                const copy = { ...acc };
                delete copy.createdAt;
                delete copy.updatedAt;
                return copy;
              });
              localStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify(cacheable));
            } catch {
              // 忽略 storage 寫入例外
            }
            setData((prev) => ({
              ...prev,
              accounts: sortedAccounts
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
          setData((prev) => ({
            ...prev,
            tags: docSnap.exists() ? docSnap.data().tags || [] : []
          }));
        },
        onSnapErr('tags')
      ),
      onSnapshot(
        getCol('recurring_rules'),
        (snap) => {
          setData((prev) => ({
            ...prev,
            recurringRules: snap.docs.map((d) => ({ id: d.id, ...d.data() }))
          }));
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
            bills: snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => a.dueDate - b.dueDate)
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
      ),
      onSnapshot(
        getCol('shared_fx_reserves'),
        (snap) => {
          setData((p) => ({
            ...p,
            fxReserves: snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort(
                (a, b) =>
                  (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0) ||
                  String(a.code || a.id || '').localeCompare(String(b.code || b.id || ''))
              )
          }));
        },
        onSnapErr('fx_reserves')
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

  // 週期性自動記帳執行（自動跳過暫停中的規則，並避免重入與月底跳月）
  useEffect(() => {
    if (!user || data.recurringRules.length === 0 || processedRecurring.current) return;
    processedRecurring.current = true;
    const processRules = async () => {
      try {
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
              tags: [...new Set([...(rule.txData.tags || []), '週期性'])]
            };
            await addDoc(getCol('shared_ledger'), newTx);

            const next = new Date(dueDate);
            if (rule.frequency === 'monthly') {
              const targetMonth = next.getMonth() + (Number(rule.interval) || 1);
              const targetYear = next.getFullYear();
              const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
              next.setFullYear(targetYear, targetMonth, Math.min(dueDate.getDate(), maxDay));
            } else if (rule.frequency === 'weekly') {
              next.setDate(next.getDate() + (Number(rule.interval) || 1) * 7);
            }

            await updateDoc(getDocRef('recurring_rules', rule.id), { nextDueDate: next });
            processedCount++;
          }
        }
        if (processedCount > 0) showToast(`已自動建立 ${processedCount} 筆週期性記帳！`);
      } catch (err) {
        console.error('[RecurringRules]', err);
      }
    };
    processRules();
  }, [user, data.recurringRules, showToast]);

  return { user, data, settings, isInitialLoading, hasPendingWrites };
}
