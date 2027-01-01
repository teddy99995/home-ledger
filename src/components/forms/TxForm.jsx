import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Plus,
  X,
  Trash2,
  Sparkles,
  PieChart as PieChartIcon,
  Camera,
  CalendarClock,
  Wand2,
  Loader2,
  Save,
  Keyboard,
  Calendar,
  Link2
} from 'lucide-react';
import { getCurrencyName } from '../../config/constants';
import {
  getLocalYYYYMMDD,
  getLocalHHmm,
  safeEvaluateMath,
  resolveEffectiveTravelCurrencies
} from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';
import { hasGeminiKey, parseReceiptImage } from '../../services/ai';

const LAST_ACCOUNT_KEY = 'homeLedgerLastAccountId';

const resolveDefaultAccountId = (accounts, filterAccount) => {
  if (!accounts || accounts.length === 0) return '';
  if (filterAccount && filterAccount !== 'all' && accounts.some((a) => a.id === filterAccount)) {
    return filterAccount;
  }
  try {
    const saved = localStorage.getItem(LAST_ACCOUNT_KEY);
    if (saved && accounts.some((a) => a.id === saved)) return saved;
  } catch {
    // 忽略 storage 例外
  }
  return accounts[0].id;
};

const saveLastAccountId = (accId) => {
  if (!accId) return;
  try {
    localStorage.setItem(LAST_ACCOUNT_KEY, accId);
  } catch {
    // 忽略 storage 例外
  }
};

const TxForm = React.memo(
  ({
    accounts,
    cats,
    tags,
    initialData,
    templates,
    settings,
    allTxs = [],
    fxReserves = [],
    allowContinue = false,
    confirmFlow = null,
    promptAction = null,
    onAI,
    onAddTag,
    onSaveTemplate,
    onDeleteTemplate,
    onSave,
    onDeleteTx,
    showToast,
    t,
    ui,
    mTx
  }) => {
    const isEdit = Boolean(initialData?.id);
    const sortedAccounts = useMemo(() => {
      const banks = (accounts || []).filter((acc) => !acc.isCredit);
      const cards = (accounts || []).filter((acc) => acc.isCredit);
      return [...banks, ...cards];
    }, [accounts]);
    const safeTravelCurrencies = useMemo(
      () => resolveEffectiveTravelCurrencies(settings, fxReserves, allTxs),
      [settings, fxReserves, allTxs]
    );

    const [currency, setCurrency] = useState(() => {
      const targetType = initialData?.type || 'expense';
      if (initialData?._prefillCurrency) {
        if (
          initialData._prefillCurrency === 'TWD' ||
          safeTravelCurrencies.some((c) => c.code === initialData._prefillCurrency)
        ) {
          return initialData._prefillCurrency;
        }
      }
      if (isEdit && initialData?.foreignCurrency?.code) {
        if (
          settings.travelMode &&
          safeTravelCurrencies.some((c) => c.code === initialData.foreignCurrency.code)
        ) {
          return initialData.foreignCurrency.code;
        }
        return 'TWD';
      }
      if (!isEdit && settings.travelMode && targetType === 'expense' && safeTravelCurrencies.length > 0) {
        const initAccId = initialData?.accountId || resolveDefaultAccountId(accounts, ui?.filterAccount);
        const initAcc = accounts.find((a) => a.id === initAccId);
        if (initAcc?.isCredit) return 'TWD';
        try {
          const saved = localStorage.getItem('homeLedgerLastCurrency');
          if (saved === 'TWD' || safeTravelCurrencies.some((c) => c.code === saved)) {
            return saved;
          }
        } catch {
          // 忽略 storage 例外
        }
        return safeTravelCurrencies[0].code;
      }
      return 'TWD';
    });

    const [deductFromReserve, setDeductFromReserve] = useState(() => {
      if (isEdit) return Boolean(initialData?.foreignCurrency?.deductFromReserve);
      const target = safeTravelCurrencies.find((c) => c.code === currency);
      return Boolean(target?.linkedReserve);
    });

    const [data, setData] = useState(() => {
      const targetType = initialData?.type || 'expense';
      const editingForeignInTravel =
        isEdit &&
        settings.travelMode &&
        initialData?.foreignCurrency?.code &&
        safeTravelCurrencies.some((c) => c.code === initialData.foreignCurrency.code);

      const initAmount = editingForeignInTravel
        ? String(initialData.foreignCurrency.amount)
        : initialData?.amount
          ? String(initialData.amount)
          : '';

      const initNote = editingForeignInTravel
        ? (initialData?.note || '').replace(/^\[[^\]]+\s[A-Z]{3}\s[\d.]+\]\s*/, '')
        : initialData?.note || '';

      const baseTags = initialData?.tags || [];
      let initTags = baseTags;
      if (!isEdit && settings.travelMode && targetType === 'expense') {
        const travelTag = settings.travelTitle?.trim() || '旅遊';
        if (travelTag && !baseTags.includes(travelTag)) {
          initTags = [...baseTags, travelTag];
        }
      }

      const defaultAccId = resolveDefaultAccountId(accounts, ui?.filterAccount);
      const initFromId = initialData?.fromAccountId || defaultAccId;
      const initToId =
        initialData?.toAccountId || accounts.find((a) => a.id !== initFromId)?.id || '';

      return {
        id: initialData?.id,
        _shoppingId: initialData?._shoppingId,
        type: targetType,
        category: initialData?.category || (cats.expense?.[0]?.name || '餐飲'),
        accountId: initialData?.accountId || defaultAccId,
        fromAccountId: initFromId,
        toAccountId: initToId,
        amount: initAmount,
        note: initNote,
        tags: initTags,
        isNonEssential: initialData?.isNonEssential || false,
        recordDate: initialData?.date || getLocalYYYYMMDD(new Date()),
        recordTime: initialData?.recordTime || getLocalHHmm(new Date())
      };
    });

    // 若開啟表單時帳戶尚未自雲端載入完成，載入後立即自動補上預設帳戶
    useEffect(() => {
      if (!accounts || accounts.length === 0) return;
      setData((prev) => {
        const defaultAccId = resolveDefaultAccountId(accounts, ui?.filterAccount);
        const hasValidAcc = isEdit
          ? Boolean(prev.accountId)
          : Boolean(prev.accountId && accounts.some((a) => a.id === prev.accountId));
        const nextAccId = hasValidAcc ? prev.accountId : defaultAccId;

        const hasValidFrom = isEdit
          ? Boolean(prev.fromAccountId)
          : Boolean(prev.fromAccountId && accounts.some((a) => a.id === prev.fromAccountId));
        const nextFromId = hasValidFrom ? prev.fromAccountId : defaultAccId;

        const hasValidTo = isEdit
          ? Boolean(prev.toAccountId)
          : Boolean(
              prev.toAccountId &&
                prev.toAccountId !== nextFromId &&
                accounts.some((a) => a.id === prev.toAccountId)
            );
        const nextToId = hasValidTo
          ? prev.toAccountId
          : accounts.find((a) => a.id !== nextFromId)?.id || '';

        if (
          nextAccId === prev.accountId &&
          nextFromId === prev.fromAccountId &&
          nextToId === prev.toAccountId
        ) {
          return prev;
        }
        return {
          ...prev,
          accountId: nextAccId,
          fromAccountId: nextFromId,
          toAccountId: nextToId
        };
      });
    }, [accounts, isEdit, ui?.filterAccount]);

    const handleSelectCurrency = (code) => {
      setCurrency(code);
      if (!isEdit) {
        const target = safeTravelCurrencies.find((c) => c.code === code);
        setDeductFromReserve(Boolean(target?.linkedReserve));
      }
      try {
        localStorage.setItem('homeLedgerLastCurrency', code);
      } catch {
        // 忽略 storage 例外
      }
    };

    const [displayDate, setDisplayDate] = useState(() => {
      const dStr = initialData?.date || getLocalYYYYMMDD(new Date());
      const [y, m, d] = dStr.split('-');
      return `${d}/${m}/${y}`;
    });

    const handleDateSelect = (e) => {
      const val = e.target.value;
      setData((prev) => ({ ...prev, recordDate: val }));
      if (val) {
        const [y, m, d] = val.split('-');
        setDisplayDate(`${d}/${m}/${y}`);
      }
    };

    const [splitBill, setSplitBill] = useState(
      initialData?.split ? initialData.split !== 'none' : false
    );
    const [splitType, setSplitType] = useState(initialData?.splitMode || 'ratio');
    const [splitRatio, setSplitRatio] = useState(initialData?.splitRatio?.h ?? 50);
    const [splitExactH, setSplitExactH] = useState(initialData?.splitExact?.h ?? '');
    const [installment, setInstallment] = useState(1);

    const [showK, setShowK] = useState(false);
    const [newTag, setNewTag] = useState('');
    const [isOCR, setIsOCR] = useState(false);
    const fileInputRef = useRef(null);

    const notify = (msg, type = 'error') => {
      if (showToast) showToast(msg, type);
    };

    const noteSuggestions = useMemo(() => {
      if (data.type === 'transfer' || !data.category || !allTxs || allTxs.length === 0) {
        return [];
      }
      const counts = new Map();
      const todayMs = Date.now();
      allTxs.forEach((tx) => {
        if (tx.type !== data.type || tx.category !== data.category || !tx.note) return;
        const cleaned = String(tx.note)
          .replace(/^\[[^\]]+\s[A-Z]{3}\s[\d.]+\]\s*/, '')
          .replace(/\s*\(\d+\/\d+期\)$/, '')
          .trim();
        if (!cleaned || cleaned.length > 20 || cleaned === '餘額校正') return;
        const txMs = tx.date ? new Date(`${tx.date}T00:00:00`).getTime() : todayMs;
        const daysAgo = Number.isNaN(txMs) ? 30 : Math.max(0, (todayMs - txMs) / 86400000);
        const weight = 1 + (daysAgo <= 30 ? 0.6 : daysAgo <= 90 ? 0.25 : 0);
        counts.set(cleaned, (counts.get(cleaned) || 0) + weight);
      });
      return Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([label]) => label);
    }, [allTxs, data.type, data.category]);

    const currentTotalAmount = Number(safeEvaluateMath(data.amount)) || 0;
    const activeCurrencyObj =
      settings.travelMode && data.type === 'expense' && currency !== 'TWD'
        ? safeTravelCurrencies.find((x) => x.code === currency) || null
        : null;
    const previewTwdAmount = activeCurrencyObj ? Math.round(currentTotalAmount * activeCurrencyObj.rate) : null;
    const currentReserveHolding = activeCurrencyObj?.reserveSummary?.holding ?? 0;
    const editPrevDeducted =
      isEdit &&
      initialData?.type === 'expense' &&
      initialData?.foreignCurrency?.deductFromReserve === true &&
      String(initialData?.foreignCurrency?.code || '').toUpperCase() === activeCurrencyObj?.code
        ? Number(initialData.foreignCurrency.amount) || 0
        : 0;
    const reserveBeforeThisTx = Number((currentReserveHolding + editPrevDeducted).toFixed(2));
    const projectedReserveAfter = Number((reserveBeforeThisTx - currentTotalAmount).toFixed(2));

    const handleKey = (k) => {
      hapticTap();
      if (k === '=') setData((prev) => ({ ...prev, amount: safeEvaluateMath(prev.amount) }));
      else if (k === 'C') setData((prev) => ({ ...prev, amount: '' }));
      else if (k === '⌫') setData((prev) => ({ ...prev, amount: prev.amount.slice(0, -1) }));
      else setData((prev) => ({ ...prev, amount: prev.amount + k }));
    };

    const resetForNextEntry = () => {
      setData((prev) => ({
        ...prev,
        id: undefined,
        _shoppingId: undefined,
        amount: '',
        note: '',
        isNonEssential: false,
        recordTime: getLocalHHmm(new Date())
      }));
      setSplitBill(false);
      setSplitExactH('');
      setInstallment(1);
    };

    const submit = (keepOpen = false) => {
      let finalAmount = currentTotalAmount;

      if (!finalAmount || finalAmount <= 0 || Number.isNaN(finalAmount)) {
        notify('請點擊下方金額區塊輸入有效數字！');
        setShowK(true);
        return;
      }

      let effectiveAccountId = data.accountId;

      if (data.type === 'transfer') {
        if (!data.fromAccountId || !data.toAccountId) {
          notify('請選擇轉出與轉入帳戶（至少需要兩個啟用帳戶）！');
          return;
        }
        if (data.fromAccountId === data.toAccountId) {
          notify('轉出帳戶與轉入帳戶不能相同！');
          return;
        }
      } else {
        effectiveAccountId = data.accountId || resolveDefaultAccountId(accounts, ui?.filterAccount);
        if (!effectiveAccountId) {
          notify('帳戶資料尚在載入中，請稍候一秒再儲存！');
          return;
        }
      }

      let foreignCurrency = null;
      let nextNote = data.note;

      if (activeCurrencyObj && finalAmount > 0) {
        finalAmount = Math.round(finalAmount * activeCurrencyObj.rate);
        const cName = getCurrencyName(activeCurrencyObj.code);
        const amtStr = currentTotalAmount.toFixed(2);
        foreignCurrency = {
          code: activeCurrencyObj.code,
          amount: currentTotalAmount,
          rate: activeCurrencyObj.rate,
          twdAmount: finalAmount,
          deductFromReserve: Boolean(deductFromReserve && activeCurrencyObj.linkedReserve)
        };
        const cleanNote = (nextNote || '').replace(/^\[[^\]]+\s[A-Z]{3}\s[\d.]+\]\s*/, '');
        nextNote = `[${cName} ${activeCurrencyObj.code} ${amtStr}] ${cleanNote}`.trim();
      } else if (isEdit && initialData?.foreignCurrency && currency === 'TWD' && finalAmount === initialData.amount) {
        // 編輯歷史外幣紀錄（例如關閉旅行模式後修改備註或標籤）時保留原本外幣資訊
        foreignCurrency = initialData.foreignCurrency;
      }

      const finishSave = () => {
        if (finalAmount <= 0) return;
        const acc = accounts.find((a) => a.id === effectiveAccountId);
        const autoPayer = acc ? acc.type : 'joint';

        if (!isEdit && data.type !== 'transfer') {
          saveLastAccountId(effectiveAccountId);
        }

        const finalSplitType = splitBill ? 'custom' : 'none';
        const finalSplitMode = splitType;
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
          accountId: data.type === 'transfer' ? null : effectiveAccountId,
          fromAccountId: data.type === 'transfer' ? data.fromAccountId : null,
          toAccountId: data.type === 'transfer' ? data.toAccountId : null,
          note: nextNote,
          foreignCurrency,
          amount: finalAmount,
          payer: autoPayer,
          split: finalSplitType,
          splitMode: finalSplitMode,
          splitRatio: finalSplitRatio,
          splitExact: finalSplitExact,
          installment,
          _keepOpen: keepOpen && !isEdit,
          _onSaved: keepOpen && !isEdit ? resetForNextEntry : null
        });
      };

      const checkMonthlyLimit = () => {
        if (data.type === 'expense' && confirmFlow && mTx) {
          const selectedAccount = accounts.find((a) => a.id === effectiveAccountId);
          if (selectedAccount && selectedAccount.monthlyLimit > 0) {
            const currentAccMonthlyExp = mTx
              .filter(
                (tx) => tx.accountId === selectedAccount.id && tx.type === 'expense' && tx.id !== data.id
              )
              .reduce((sum, tx) => sum + tx.amount, 0);
            const projectedTotal = currentAccMonthlyExp + finalAmount;
            if (projectedTotal > selectedAccount.monthlyLimit) {
              return confirmFlow(
                `額度警示：「${selectedAccount.name}」本月累積消費將達 $${projectedTotal.toLocaleString()}，超過設定的每月上限 ($${selectedAccount.monthlyLimit.toLocaleString()})。\n\n確定仍要記這筆帳嗎？`,
                finishSave,
                { confirmText: '仍要記帳', tone: 'warning' }
              );
            }
          }
        }
        finishSave();
      };

      if (data.type === 'expense' && confirmFlow) {
        const selectedAccount = accounts.find((a) => a.id === effectiveAccountId);
        if (selectedAccount && selectedAccount.singleLimit > 0 && finalAmount > selectedAccount.singleLimit) {
          return confirmFlow(
            `額度警示：這筆金額 ($${finalAmount.toLocaleString()}) 超過「${selectedAccount.name}」設定的單筆上限 ($${selectedAccount.singleLimit.toLocaleString()})。\n\n確定仍要記這筆帳嗎？`,
            checkMonthlyLimit,
            { confirmText: '仍要記帳', tone: 'warning' }
          );
        }
      }

      checkMonthlyLimit();
    };

    const handleAddNewTag = () => {
      const trimmed = newTag.trim();
      if (trimmed && !tags.includes(trimmed)) {
        onAddTag(trimmed);
        setData((prev) => ({ ...prev, tags: [...prev.tags, trimmed] }));
        setNewTag('');
      }
    };

    const handleSaveTemplate = () => {
      if (!data.amount || !data.category) return notify('請先點擊下方輸入金額與選擇分類！');
      const saveWithName = (rawName) => {
        const name = (rawName || '').trim();
        if (!name) return;
        const acc = accounts.find((a) => a.id === data.accountId);
        const autoPayer = acc ? acc.type : 'joint';
        const autoSplit = splitBill ? 'custom' : 'none';
        const payloadSplitRatio =
          splitBill && splitType === 'ratio' ? { h: splitRatio, w: 100 - splitRatio } : null;
        const payloadSplitExact =
          splitBill && splitType === 'amount'
            ? {
                h: Number(splitExactH),
                w: Number(safeEvaluateMath(data.amount)) - Number(splitExactH)
              }
            : null;
        onSaveTemplate({
          name,
          txData: {
            ...data,
            amount: Number(safeEvaluateMath(data.amount)),
            payer: autoPayer,
            split: autoSplit,
            splitMode: splitType,
            splitRatio: payloadSplitRatio,
            splitExact: payloadSplitExact
          }
        });
      };
      if (promptAction) {
        promptAction('請為這個一鍵記帳範本命名：', '', 'text', saveWithName, '例如：買咖啡');
      } else {
        notify('目前模式不支援儲存範本');
      }
    };

    const handlePhotoUpload = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!hasGeminiKey()) return notify('尚未設定 Gemini API Key，無法辨識收據');

      setIsOCR(true);
      try {
        const base64Data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = () => reject(new Error('讀取圖片失敗'));
          reader.readAsDataURL(file);
        });
        const result = await parseReceiptImage({ mimeType: file.type, base64Data });
        setData((prev) => ({
          ...prev,
          amount: String(result.amount || prev.amount),
          note: result.note || prev.note
        }));
        if (showToast) showToast('收據辨識完成！', 'success');
      } catch (err) {
        notify(`照片解析失敗: ${err.message}`);
      } finally {
        setIsOCR(false);
        e.target.value = '';
      }
    };

    return (
      <div className="flex flex-col h-full bg-transparent overflow-hidden">
        {/* 滾動表單區域 */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 space-y-3 pb-6 hide-scrollbar relative">
          {/* 1. 頂部微縮列：AI & 範本 */}
          <div className="flex items-center gap-3 pt-3">
            {!isEdit && (
              <button
                onClick={onAI}
                className={`shrink-0 py-2.5 px-4 rounded-[1rem] text-xs font-bold flex justify-center items-center gap-1.5 ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95 transition-all hover:brightness-110`}
              >
                <Wand2 className="w-4 h-4" /> AI 記帳
              </button>
            )}
            <div className="flex-1 flex gap-2 overflow-x-auto hide-scrollbar items-center border-l border-dashed border-stone-200 dark:border-stone-700 pl-3">
              <button
                onClick={handleSaveTemplate}
                className={`shrink-0 flex items-center justify-center gap-1 px-3 py-2 border border-dashed ${t.border} rounded-[0.85rem] text-xs font-bold ${t.textM} ${t.hoverPrimaryText} transition-all`}
              >
                <Save className="w-3.5 h-3.5" /> 存範本
              </button>
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className={`relative flex items-center shrink-0 ${t.bg} border ${t.border} rounded-[0.85rem] pl-3 pr-7 py-2 shadow-sm group hover:shadow-md transition-all`}
                >
                  <span
                    onClick={() => {
                      const tplAccId =
                        tpl.txData?.accountId && accounts.some((a) => a.id === tpl.txData.accountId)
                          ? tpl.txData.accountId
                          : data.accountId || resolveDefaultAccountId(accounts, ui?.filterAccount);
                      setData({
                        ...data,
                        ...tpl.txData,
                        accountId: tplAccId,
                        amount: String(tpl.txData.amount)
                      });
                    }}
                    className={`font-bold text-xs cursor-pointer ${t.text}`}
                  >
                    {tpl.name}
                  </span>
                  <button
                    onClick={() => onDeleteTemplate(tpl.id)}
                    className="absolute right-1.5 text-stone-400 hover:text-red-500 transition-colors p-0.5"
                  >
                    <X className="w-3 h-3" strokeWidth={3} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 2. 核心選擇卡片：收支切換 + 帳戶 + 分類整合 */}
          <div className={`hl-card p-3.5 rounded-[1.65rem] border ${t.border} ${t.cardInner} space-y-3`}>
            <div className={`flex ${t.bg} p-1 rounded-2xl border ${t.border}`}>
              <button
                onClick={() => setData({ ...data, type: 'expense', category: cats.expense[0]?.name })}
                className={`flex-1 py-2 font-extrabold text-xs rounded-xl transition-all active:scale-95 ${
                  data.type === 'expense'
                    ? `${t.cardInner} shadow-sm text-rose-500 ring-1 ring-rose-500/15`
                    : t.textM
                }`}
              >
                支出
              </button>
              <button
                onClick={() => setData({ ...data, type: 'income', category: cats.income[0]?.name })}
                className={`flex-1 py-2 font-extrabold text-xs rounded-xl transition-all active:scale-95 ${
                  data.type === 'income'
                    ? `${t.cardInner} shadow-sm text-emerald-500 ring-1 ring-emerald-500/15`
                    : t.textM
                }`}
              >
                收入
              </button>
              <button
                onClick={() => setData({ ...data, type: 'transfer', category: '' })}
                className={`flex-1 py-2 font-extrabold text-xs rounded-xl transition-all active:scale-95 ${
                  data.type === 'transfer'
                    ? `${t.cardInner} shadow-sm text-indigo-500 ring-1 ring-indigo-500/15`
                    : t.textM
                }`}
              >
                轉帳
              </button>
            </div>

            {data.type === 'transfer' ? (
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex items-center gap-3">
                  <span className={`text-[10px] font-extrabold ${t.textM} w-8`}>轉出</span>
                  <div
                    className={`flex-1 flex p-1 rounded-xl border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1`}
                  >
                    {accounts.length === 0 ? (
                      <span className={`px-3 py-1.5 text-xs font-bold ${t.textM} animate-pulse`}>
                        帳戶載入中...
                      </span>
                    ) : (
                      sortedAccounts.map((a) => (
                        <button
                          key={`from-${a.id}`}
                          onClick={() =>
                            setData((prev) => {
                              const nextTo =
                                prev.toAccountId === a.id
                                  ? accounts.find((x) => x.id !== a.id)?.id || ''
                                  : prev.toAccountId;
                              return { ...prev, fromAccountId: a.id, toAccountId: nextTo };
                            })
                          }
                          className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-lg transition-all active:scale-95 ${
                            data.fromAccountId === a.id
                              ? `${t.cardInner} shadow-sm ${t.primaryText}`
                              : t.textM
                          }`}
                        >
                          {a.name}
                        </button>
                      ))
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-[10px] font-extrabold ${t.textM} w-8`}>轉入</span>
                  <div
                    className={`flex-1 flex p-1 rounded-xl border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1`}
                  >
                    {accounts.length === 0 ? (
                      <span className={`px-3 py-1.5 text-xs font-bold ${t.textM} animate-pulse`}>
                        帳戶載入中...
                      </span>
                    ) : (
                      sortedAccounts
                        .filter((a) => a.id !== data.fromAccountId)
                        .map((a) => (
                          <button
                            key={`to-${a.id}`}
                            onClick={() => setData({ ...data, toAccountId: a.id })}
                            className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-lg transition-all active:scale-95 ${
                              data.toAccountId === a.id
                                ? `${t.cardInner} shadow-sm ${t.primaryText}`
                                : t.textM
                            }`}
                          >
                            {a.name}
                          </button>
                        ))
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className={`p-1.5 rounded-xl border ${t.border} ${t.bg} space-y-1.5`}>
                  {accounts.length === 0 ? (
                    <span className={`px-3 py-1.5 text-xs font-bold ${t.textM} animate-pulse block`}>
                      帳戶載入中...
                    </span>
                  ) : (
                    (() => {
                      const banks = sortedAccounts.filter((a) => !a.isCredit);
                      const cards = sortedAccounts.filter((a) => a.isCredit);
                      const renderBtn = (a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setData({ ...data, accountId: a.id });
                            if (!isEdit) saveLastAccountId(a.id);
                            if (
                              !isEdit &&
                              settings.travelMode &&
                              data.type === 'expense' &&
                              safeTravelCurrencies.length > 0
                            ) {
                              if (a.isCredit) {
                                setCurrency('TWD');
                                setDeductFromReserve(false);
                              } else if (currency === 'TWD') {
                                let preferred = safeTravelCurrencies[0].code;
                                try {
                                  const saved = localStorage.getItem('homeLedgerLastCurrency');
                                  if (
                                    saved &&
                                    saved !== 'TWD' &&
                                    safeTravelCurrencies.some((c) => c.code === saved)
                                  ) {
                                    preferred = saved;
                                  }
                                } catch {
                                  // 忽略 storage 例外
                                }
                                setCurrency(preferred);
                                const target = safeTravelCurrencies.find((c) => c.code === preferred);
                                setDeductFromReserve(Boolean(target?.linkedReserve));
                              }
                            }
                          }}
                          className={`shrink-0 px-3 py-1.5 font-extrabold text-xs rounded-lg transition-all active:scale-95 ${
                            data.accountId === a.id
                              ? `${t.cardInner} shadow-sm ${t.primaryText}`
                              : t.textM
                          }`}
                        >
                          {a.name}
                        </button>
                      );

                      return (
                        <React.Fragment>
                          {banks.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5">
                              <span
                                className={`shrink-0 text-[10px] font-black px-2 py-1 rounded-md border-l-2 border-amber-500 ${
                                  ui.isDark
                                    ? 'bg-amber-500/10 text-amber-300'
                                    : 'bg-amber-50 text-amber-700 border-y border-r border-amber-200/70'
                                }`}
                              >
                                🏦 帳戶
                              </span>
                              {banks.map((a) => (
                                <button
                                  key={a.id}
                                  type="button"
                                  onClick={() => {
                                    setData({ ...data, accountId: a.id });
                                    if (!isEdit) saveLastAccountId(a.id);
                                    if (
                                      !isEdit &&
                                      settings.travelMode &&
                                      data.type === 'expense' &&
                                      safeTravelCurrencies.length > 0
                                    ) {
                                      if (currency === 'TWD') {
                                        let preferred = safeTravelCurrencies[0].code;
                                        try {
                                          const saved = localStorage.getItem('homeLedgerLastCurrency');
                                          if (
                                            saved &&
                                            saved !== 'TWD' &&
                                            safeTravelCurrencies.some((c) => c.code === saved)
                                          ) {
                                            preferred = saved;
                                          }
                                        } catch {
                                          // 忽略 storage 例外
                                        }
                                        setCurrency(preferred);
                                        const target = safeTravelCurrencies.find(
                                          (c) => c.code === preferred
                                        );
                                        setDeductFromReserve(Boolean(target?.linkedReserve));
                                      }
                                    }
                                  }}
                                  className={`shrink-0 px-3 py-1.5 font-extrabold text-xs rounded-lg transition-all active:scale-95 ${
                                    data.accountId === a.id
                                      ? `${t.cardInner} shadow-sm ${t.primaryText} ring-1 ring-amber-500/25`
                                      : `${t.textM} hover:bg-black/[0.03] dark:hover:bg-white/[0.04]`
                                  }`}
                                >
                                  {a.name}
                                </button>
                              ))}
                            </div>
                          )}
                          {cards.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pt-1.5 mt-0.5 border-t border-dashed border-indigo-500/20">
                              <span
                                className={`shrink-0 text-[10px] font-black px-2 py-1 rounded-md border-l-2 border-indigo-500 ${
                                  ui.isDark
                                    ? 'bg-indigo-500/15 text-indigo-300'
                                    : 'bg-indigo-50 text-indigo-600 border-y border-r border-indigo-200/70'
                                }`}
                              >
                                💳 信用卡
                              </span>
                              {cards.map((a) => (
                                <button
                                  key={a.id}
                                  type="button"
                                  onClick={() => {
                                    setData({ ...data, accountId: a.id });
                                    if (!isEdit) saveLastAccountId(a.id);
                                    if (
                                      !isEdit &&
                                      settings.travelMode &&
                                      data.type === 'expense' &&
                                      safeTravelCurrencies.length > 0
                                    ) {
                                      setCurrency('TWD');
                                      setDeductFromReserve(false);
                                    }
                                  }}
                                  className={`shrink-0 px-3 py-1.5 font-extrabold text-xs rounded-lg transition-all active:scale-95 ${
                                    data.accountId === a.id
                                      ? `${t.cardInner} shadow-sm text-indigo-500 ring-1 ring-indigo-500/30`
                                      : `${t.textM} hover:bg-indigo-500/[0.06]`
                                  }`}
                                >
                                  {a.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })()
                  )}
                </div>
                <div className="grid grid-cols-5 gap-2 pt-1">
                  {cats[data.type] &&
                    cats[data.type].map((c) => {
                      const active = data.category === c.name;
                      return (
                        <button
                          key={c.name}
                          onClick={() => setData({ ...data, category: c.name })}
                          className={`py-2 px-1 rounded-2xl border flex flex-col items-center justify-center transition-all duration-150 active:scale-90 ${
                            active
                              ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                              : `${t.bg} ${t.border} hover:border-[#E3B59B]/50`
                          }`}
                        >
                          <span className="text-xl mb-1 leading-none">{c.icon}</span>
                          <span className={`text-[10px] truncate max-w-full ${active ? 'font-black' : 'font-bold'}`}>
                            {c.name}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </>
            )}
          </div>

          {/* 3. 詳細設定與備註卡片 */}
          {data.type === 'transfer' && (
            <div className={`p-3.5 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm space-y-2`}>
              <div className="flex gap-2">
                <div
                  className={`flex items-center flex-1 p-2 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all relative`}
                >
                  <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5`} />
                  <span className={`font-bold text-xs ${displayDate ? t.text : t.textM}`}>
                    {displayDate || 'DD/MM/YYYY'}
                  </span>
                  <input
                    type="date"
                    value={data.recordDate}
                    onChange={handleDateSelect}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <div
                  className={`flex items-center w-24 p-2 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all relative justify-center`}
                >
                  <CalendarClock className={`w-3.5 h-3.5 ${t.textM} mr-1.5`} />
                  <span className={`font-bold text-xs ${data.recordTime ? t.text : t.textM}`}>
                    {data.recordTime || 'HH:mm'}
                  </span>
                  <input
                    type="time"
                    value={data.recordTime}
                    onChange={(e) => setData({ ...data, recordTime: e.target.value })}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
              <div
                className={`flex items-center p-1.5 rounded-xl ${t.bg} border ${t.border} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}
              >
                <input
                  placeholder="轉帳備註（如：繳卡費、家用補貼...）"
                  value={data.note}
                  onChange={(e) => setData({ ...data, note: e.target.value })}
                  className={`flex-1 bg-transparent px-2 py-1 outline-none font-bold text-sm ${t.text}`}
                />
              </div>
            </div>
          )}

          {data.type !== 'transfer' && (
            <div className={`p-4 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm space-y-3`}>
              {data.type === 'expense' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => setData({ ...data, isNonEssential: !data.isNonEssential })}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                      data.isNonEssential
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500 shadow-sm'
                        : `${t.border} ${t.bg} ${t.textM} hover:border-indigo-500/30`
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> 非必要開銷
                  </button>
                  <button
                    onClick={() => setSplitBill(!splitBill)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                      splitBill
                        ? 'border-rose-500 bg-rose-500/10 text-rose-500 shadow-sm'
                        : `${t.border} ${t.bg} ${t.textM} hover:border-rose-500/30`
                    }`}
                  >
                    <PieChartIcon className="w-3.5 h-3.5" /> 平分
                  </button>
                  {accounts.find((a) => a.id === data.accountId)?.isCredit && (
                    <div
                      className={`flex-1 flex items-center justify-center border ${t.border} rounded-xl ${t.bg} overflow-hidden shadow-sm`}
                    >
                      <span className={`text-[10px] font-bold ${t.textM} pl-2 pr-1`}>分期</span>
                      <select
                        value={installment}
                        onChange={(e) => setInstallment(Number(e.target.value))}
                        className={`w-full bg-transparent outline-none text-xs font-bold cursor-pointer ${
                          installment > 1 ? 'text-indigo-500' : t.textM
                        } py-2`}
                      >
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

              {splitBill && data.type === 'expense' && (
                <div className="p-3 rounded-[1rem] border border-rose-500/30 bg-rose-500/5 shadow-inner space-y-3 animate-in fade-in slide-in-from-top-2">
                  <div
                    className={`flex p-1 rounded-lg border border-rose-500/20 ${
                      ui.isDark ? 'bg-black/20' : 'bg-white/50'
                    }`}
                  >
                    <button
                      onClick={() => setSplitType('ratio')}
                      className={`flex-1 py-1.5 font-bold text-xs rounded-md transition-all ${
                        splitType === 'ratio' ? 'bg-rose-500 text-white shadow-sm' : t.textM
                      }`}
                    >
                      按比例 %
                    </button>
                    <button
                      onClick={() => setSplitType('amount')}
                      className={`flex-1 py-1.5 font-bold text-xs rounded-md transition-all ${
                        splitType === 'amount' ? 'bg-rose-500 text-white shadow-sm' : t.textM
                      }`}
                    >
                      按金額 $
                    </button>
                  </div>
                  {splitType === 'ratio' ? (
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-black px-1">
                        <span className={t.primaryText}>👨 老公 {splitRatio}%</span>
                        <span className="text-rose-500">👩 老婆 {100 - splitRatio}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={splitRatio}
                        onChange={(e) => setSplitRatio(Number(e.target.value))}
                        className="w-full accent-rose-500 cursor-pointer"
                      />
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <div
                        className={`flex-1 flex flex-col justify-center items-center p-2 rounded-lg ${
                          ui.isDark ? 'bg-black/20' : 'bg-white/50'
                        } border border-rose-500/20`}
                      >
                        <span className={`font-bold text-[9px] ${t.textM} mb-0.5`}>👨 老公出</span>
                        <div className="flex items-center gap-0.5 border-b border-rose-500/50">
                          <span className={`text-[10px] ${t.textM}`}>$</span>
                          <input
                            type="number"
                            placeholder="0"
                            value={splitExactH}
                            onChange={(e) => setSplitExactH(e.target.value)}
                            className={`w-14 text-center bg-transparent outline-none font-black text-sm ${t.primaryText}`}
                          />
                        </div>
                      </div>
                      <div
                        className={`flex-1 flex flex-col justify-center items-center p-2 rounded-lg ${
                          ui.isDark ? 'bg-black/20' : 'bg-white/50'
                        } border border-rose-500/20 opacity-80`}
                      >
                        <span className={`font-bold text-[9px] ${t.textM} mb-0.5`}>👩 老婆出</span>
                        <div className="flex items-center gap-0.5">
                          <span className={`text-[10px] ${t.textM}`}>$</span>
                          <span className="w-14 text-center font-black text-sm text-rose-500">
                            {Math.max(0, currentTotalAmount - (Number(splitExactH) || 0))}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div
                className={`space-y-2 ${
                  data.type === 'expense'
                    ? 'pt-2 border-t border-dashed border-stone-200 dark:border-stone-700'
                    : ''
                }`}
              >
                <div className="flex gap-2">
                  <div
                    className={`flex items-center flex-1 p-2 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all relative`}
                  >
                    <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5`} />
                    <span className={`font-bold text-xs ${displayDate ? t.text : t.textM}`}>
                      {displayDate || 'DD/MM/YYYY'}
                    </span>
                    <input
                      type="date"
                      value={data.recordDate}
                      onChange={handleDateSelect}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                  <div
                    className={`flex items-center w-24 p-2 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all relative justify-center`}
                  >
                    <CalendarClock className={`w-3.5 h-3.5 ${t.textM} mr-1.5`} />
                    <span className={`font-bold text-xs ${data.recordTime ? t.text : t.textM}`}>
                      {data.recordTime || 'HH:mm'}
                    </span>
                    <input
                      type="time"
                      value={data.recordTime}
                      onChange={(e) => setData({ ...data, recordTime: e.target.value })}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>

                <div
                  className={`flex items-center p-1.5 rounded-xl ${t.bg} border ${t.border} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}
                >
                  <input
                    placeholder="這筆錢花在哪了..."
                    value={data.note}
                    onChange={(e) => setData({ ...data, note: e.target.value })}
                    className={`flex-1 bg-transparent px-2 py-1 outline-none font-bold text-sm ${t.text}`}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isOCR}
                    title="拍照或上傳收據自動辨識"
                    className={`p-1.5 rounded-lg ${
                      isOCR
                        ? 'bg-indigo-50 text-indigo-500'
                        : `${t.cardInner} ${t.textM} hover:text-indigo-500 hover:shadow-sm`
                    } border ${t.border} transition-all active:scale-95`}
                  >
                    {isOCR ? <Loader2 className="animate-spin w-4 h-4" /> : <Camera className="w-4 h-4" />}
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                  />
                </div>

                {/* 智慧歷史備註快選 */}
                {data.type !== 'transfer' && noteSuggestions.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pt-0.5">
                    <span className={`shrink-0 text-[10px] font-bold ${t.textM} opacity-75 pr-0.5`}>
                      常用
                    </span>
                    {noteSuggestions.map((label) => {
                      const active = data.note === label;
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            hapticTap();
                            setData((prev) => ({ ...prev, note: label }));
                          }}
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all active:scale-95 ${
                            active
                              ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-sm`
                              : `${t.bg} ${t.border} ${t.textM} ${t.hoverPrimaryText}`
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Tags */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <div
                    className={`flex items-center gap-1 px-2 py-1 rounded-md ${t.bg} border ${t.border} shadow-inner shrink-0 focus-within:ring-1 ${t.ring} transition-all`}
                  >
                    <input
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddNewTag();
                        }
                      }}
                      placeholder="新標籤"
                      className={`bg-transparent w-12 outline-none text-[10px] font-bold ${t.text}`}
                    />
                    <button
                      onClick={handleAddNewTag}
                      disabled={!newTag.trim()}
                      className="text-white bg-indigo-500 rounded p-0.5 shadow-sm disabled:opacity-50 active:scale-95 transition-all"
                    >
                      <Plus size={10} />
                    </button>
                  </div>
                  {tags.map((tg) => (
                    <button
                      key={tg}
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          tags: prev.tags.includes(tg)
                            ? prev.tags.filter((x) => x !== tg)
                            : [...prev.tags, tg]
                        }))
                      }
                      className={`shrink-0 px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                        data.tags.includes(tg)
                          ? `${t.primary} ${t.primaryBtnText} shadow-md border-transparent`
                          : `${t.bg} border ${t.border} ${t.textM} hover:shadow-md`
                      }`}
                    >
                      #{tg}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {isEdit && (
            <div className="pt-2">
              <button
                onClick={(e) => {
                  e.preventDefault();
                  onDeleteTx(initialData.id);
                }}
                className={`w-full py-3 rounded-2xl font-bold text-sm text-rose-500 ${
                  ui.isDark
                    ? 'bg-red-950/30 border border-red-900/50 hover:bg-red-900/50'
                    : 'bg-red-50 border border-red-100 hover:bg-red-100'
                } active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-sm`}
              >
                <Trash2 className="w-4 h-4" /> 刪除紀錄
              </button>
            </div>
          )}
        </div>

        {/* 底部沉浸式面板：無縫計算機與金額顯示 */}
        <div
          className={`shrink-0 ${t.cardInner} shadow-[0_-12px_40px_-8px_rgba(0,0,0,0.16)] border-t ${t.border} z-20 pb-safe transition-all duration-300 rounded-t-[2rem] mt-2`}
        >
          <div className="w-full flex justify-center pt-2.5 pb-1 cursor-pointer" onClick={() => setShowK(!showK)}>
            <div className={`w-10 h-1.5 rounded-full transition-colors ${ui.isDark ? 'bg-white/15' : 'bg-stone-300'}`} />
          </div>

          {settings.travelMode && data.type === 'expense' && safeTravelCurrencies.length > 0 && (
            <div className="flex gap-2 overflow-x-auto hide-scrollbar px-5 pt-2">
              <button
                onClick={() => handleSelectCurrency('TWD')}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all active:scale-95 ${
                  currency === 'TWD'
                    ? `${t.primary} ${t.primaryBtnText} shadow-sm`
                    : `${t.bg} ${t.textM} border ${t.border}`
                }`}
              >
                台灣 (TWD)
              </button>
              {safeTravelCurrencies.map((c) => (
                <button
                  key={c.code}
                  onClick={() => handleSelectCurrency(c.code)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all active:scale-95 ${
                    currency === c.code
                      ? `${t.primary} ${t.primaryBtnText} shadow-sm`
                      : `${t.bg} ${t.textM} border ${t.border}`
                  }`}
                >
                  {getCurrencyName(c.code)} ({c.code})
                </button>
              ))}
            </div>
          )}

          {activeCurrencyObj?.linkedReserve && (
            <div className="px-5 pt-2">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setDeductFromReserve((v) => !v);
                }}
                className={`w-full px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between flex-wrap gap-x-2 gap-y-0.5 transition-all active:scale-[0.99] ${
                  deductFromReserve
                    ? projectedReserveAfter < 0
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                      : 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#0EA5E9]'
                    : `${t.bg} ${t.border} ${t.textM}`
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {deductFromReserve
                      ? `扣除 ${activeCurrencyObj.code} 儲備`
                      : `不扣除 ${activeCurrencyObj.code} 儲備（點此開啟）`}
                  </span>
                </span>
                {deductFromReserve && (
                  <span className="shrink-0 font-black">
                    {currentTotalAmount > 0
                      ? `剩餘 ${reserveBeforeThisTx.toLocaleString(undefined, { maximumFractionDigits: 2 })} → ${projectedReserveAfter.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${activeCurrencyObj.code}`
                      : `剩餘 ${reserveBeforeThisTx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${activeCurrencyObj.code}`}
                  </span>
                )}
              </button>
            </div>
          )}

          {/* 金額橫幅 */}
          <div
            className={`px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between cursor-pointer transition-colors border-b border-dashed ${
              ui.isDark ? 'border-white/10 hover:bg-white/[0.03]' : 'border-[#EAE2D6] hover:bg-stone-50/60'
            }`}
            onClick={() => setShowK((v) => !v)}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`p-2.5 rounded-2xl ${t.bg} border ${t.border} ${
                  showK ? t.primaryText : t.textM
                } transition-colors shrink-0`}
              >
                <Keyboard className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className={`font-extrabold text-sm block ${activeCurrencyObj ? t.primaryText : t.textM}`}>
                  {activeCurrencyObj ? `${getCurrencyName(currency)} (${currency})` : '台灣 (TWD)'}
                </span>
                {activeCurrencyObj ? (
                  <span className="text-[11px] font-bold text-[#0EA5E9] block truncate">
                    ≈ NT$ {(previewTwdAmount || 0).toLocaleString()} (匯率 {activeCurrencyObj.rate})
                  </span>
                ) : (
                  <span className={`text-[10px] font-bold ${t.textM} opacity-75 block`}>
                    {showK ? '點擊收合鍵盤' : '點擊輸入金額'}
                  </span>
                )}
              </div>
            </div>
            <span
              className={`text-[2.2rem] sm:text-[2.5rem] leading-none font-black tracking-tight ${
                activeCurrencyObj
                  ? t.primaryText
                  : data.type === 'income'
                    ? 'text-emerald-500'
                    : t.text
              } truncate max-w-[200px] text-right`}
            >
              {data.amount || '0'}
            </span>
          </div>

          {/* 沉浸式無縫鍵盤區 */}
          <div
            className={`transition-all duration-300 ease-in-out ${
              showK
                ? 'max-h-[420px] opacity-100 px-4 pb-4 pt-3'
                : 'max-h-0 opacity-0 overflow-hidden py-0 px-4 pt-0'
            }`}
          >
            <div className="grid grid-cols-4 gap-2">
              {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', 'C', '0', '.', '+', '⌫', '00', '=', 'OK'].map(
                (k, i) => {
                  const isOp = ['÷', '×', '-', '+', '='].includes(k);
                  const isC = k === 'C' || k === '⌫';
                  let btnClass;
                  if (ui.isDark) {
                    if (isOp) btnClass = 'bg-[#E3B59B]/10 text-[#EBC2A9] border border-[#E3B59B]/15 hover:bg-[#E3B59B]/20';
                    else if (isC) btnClass = 'bg-white/[0.03] text-[#A3ADBF] border border-white/[0.06] hover:bg-white/[0.08]';
                    else btnClass = 'bg-white/[0.06] text-[#F5F3EF] border border-white/[0.07] hover:bg-white/[0.11] shadow-sm';
                  } else {
                    if (isOp) btnClass = 'bg-[#FFF4E2] text-[#C96F05] border border-[#F5A623]/20 hover:bg-[#FDE8C8]';
                    else if (isC) btnClass = 'bg-[#F5F0E8] text-[#857C72] border border-[#EAE2D6] hover:bg-[#EDE5D9]';
                    else btnClass = 'bg-white text-[#3A2F25] border border-[#EFE8DC] hover:bg-[#FBF8F3] shadow-[0_2px_6px_-2px_rgba(63,51,40,0.12)]';
                  }
                  return (
                    <button
                      key={i}
                      onClick={(e) => {
                        e.stopPropagation();
                        k === 'OK' ? submit(false) : handleKey(k);
                      }}
                      className={`h-[50px] sm:h-[58px] rounded-2xl font-black text-[20px] sm:text-[22px] active:scale-90 transition-all duration-150 ${
                        k === 'OK'
                          ? `col-span-1 ${t.primary} ${t.primaryBtnText} shadow-md hover:brightness-105`
                          : btnClass
                      }`}
                    >
                      {k}
                    </button>
                  );
                }
              )}
            </div>
            {!isEdit && allowContinue && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  submit(true);
                }}
                className={`mt-2 w-full py-2.5 rounded-xl text-xs font-extrabold border ${t.border} ${t.bg} ${t.primaryText} hover:brightness-95 active:scale-[0.98] transition-all`}
              >
                儲存並繼續記下一筆
              </button>
            )}
          </div>

          {/* 鍵盤收合時顯示確認按鈕 */}
          <div
            className={`px-5 transition-all duration-300 ease-in-out ${
              !showK ? 'max-h-[100px] opacity-100 pb-5 pt-3' : 'max-h-0 opacity-0 overflow-hidden py-0'
            }`}
          >
            {!isEdit && allowContinue ? (
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => submit(true)}
                  className={`flex-[0.9] py-4 rounded-[1.35rem] font-extrabold text-sm sm:text-base border ${t.border} ${t.bg} ${t.primaryText} shadow-sm active:scale-[0.98] transition-all hover:brightness-95`}
                >
                  儲存並續記
                </button>
                <button
                  type="button"
                  onClick={() => submit(false)}
                  className={`flex-[1.3] py-4 rounded-[1.35rem] font-black text-base sm:text-lg ${t.primaryBtnText} shadow-lg active:scale-[0.98] transition-all hover:brightness-105 ${t.primary}`}
                >
                  確認記帳
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => submit(false)}
                className={`w-full py-4 rounded-[1.35rem] font-black text-lg ${t.primaryBtnText} shadow-lg active:scale-[0.98] transition-all hover:brightness-105 ${t.primary}`}
              >
                確認{isEdit ? '修改' : '記帳'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
);

export default TxForm;
