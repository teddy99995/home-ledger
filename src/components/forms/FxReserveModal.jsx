import React, { useState, useMemo } from 'react';
import {
  Plus,
  RefreshCw,
  Trash2,
  Edit3,
  ArrowUpRight,
  ArrowDownLeft,
  Coins,
  Wallet,
  Calendar,
  Loader2,
  X,
  TrendingUp,
  TrendingDown,
  Link2,
  AlertTriangle
} from 'lucide-react';
import {
  CURRENCY_COUNTRY_CODE,
  getCurrencyUnitName,
  resolveCurrencyCode
} from '../../config/constants';
import {
  calcFxReserveSummary,
  getLocalYYYYMMDD,
  maskAmount
} from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';

const RESERVE_CHIPS = [
  { code: 'JPY', label: '日圓' },
  { code: 'USD', label: '美元' },
  { code: 'EUR', label: '歐元' },
  { code: 'KRW', label: '韓元' },
  { code: 'HKD', label: '港幣' },
  { code: 'THB', label: '泰銖' },
  { code: 'GBP', label: '英鎊' },
  { code: 'AUD', label: '澳幣' },
  { code: 'CNY', label: '人民幣' },
  { code: 'SGD', label: '新幣' },
  { code: 'CHF', label: '瑞郎' },
  { code: 'CAD', label: '加幣' }
];

const getFlagUrl = (code) =>
  `https://flagcdn.com/w80/${CURRENCY_COUNTRY_CODE[code] || 'un'}.png`;

const FxReserveModal = React.memo(
  ({
    reserve,
    allReserves = [],
    allTxs = [],
    onSelectReserve,
    onSaveReserve,
    onDeleteReserve,
    confirmFlow,
    showToast,
    t,
    ui
  }) => {
    const isPrivacy = Boolean(ui?.isPrivacy);
    const mAmt = (val) => maskAmount(`$${val}`, isPrivacy);
    const todayStr = getLocalYYYYMMDD(new Date());

    // 新增幣別模式狀態
    const [selectedCode, setSelectedCode] = useState('');
    const [customCodeInput, setCustomCodeInput] = useState('');
    const [fetchedMarketRate, setFetchedMarketRate] = useState('');
    const [isFetchingRate, setIsFetchingRate] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [historyTab, setHistoryTab] = useState('all');

    // 紀錄編輯/新增表單狀態（兩模式共用）
    const [kind, setKind] = useState('exchange');
    const [editingRecordId, setEditingRecordId] = useState(null);
    const [autoField, setAutoField] = useState(null);
    const [draft, setDraft] = useState({
      foreignAmt: '',
      rate: '',
      twdAmt: '',
      date: todayStr,
      note: ''
    });

    const resetDraft = (nextKind = 'exchange', nextRate = '') => {
      setEditingRecordId(null);
      setAutoField(null);
      setKind(nextKind);
      setDraft({
        foreignAmt: '',
        rate: nextRate,
        twdAmt: '',
        date: getLocalYYYYMMDD(new Date()),
        note: ''
      });
    };

    const fetchLiveRate = async (code) => {
      const clean = String(code || '').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(clean)) return null;
      setIsFetchingRate(true);
      try {
        const res = await fetch(`https://open.er-api.com/v6/latest/${clean}`);
        const json = await res.json();
        if (json.result === 'success' && json.rates?.TWD) {
          return Number(json.rates.TWD.toFixed(4));
        }
        return null;
      } catch {
        return null;
      } finally {
        setIsFetchingRate(false);
      }
    };

    // 完整 3 向即時連動：任填兩欄自動計算第三欄（台幣 = 外幣 × 匯率；外幣 = 台幣 ÷ 匯率；匯率 = 台幣 ÷ 外幣）
    const handleForeignChange = (val) => {
      const fNum = Number(val);
      const rNum = Number(draft.rate);
      const tNum = Number(draft.twdAmt);
      let nextTwd = draft.twdAmt;
      let nextRate = draft.rate;
      let nextAuto = autoField === 'foreignAmt' ? null : autoField;

      if (!val) {
        if (nextAuto === 'twdAmt') {
          nextTwd = '';
          nextAuto = null;
        } else if (nextAuto === 'rate') {
          nextRate = '';
          nextAuto = null;
        }
      } else if (fNum > 0) {
        if (rNum > 0 && nextAuto !== 'rate') {
          nextTwd = String(Math.round(fNum * rNum));
          nextAuto = 'twdAmt';
        } else if (tNum > 0) {
          nextRate = String(Number((tNum / fNum).toFixed(4)));
          nextAuto = 'rate';
        }
      }
      setAutoField(nextAuto);
      setDraft((prev) => ({ ...prev, foreignAmt: val, rate: nextRate, twdAmt: nextTwd }));
    };

    const handleRateChange = (val) => {
      const rNum = Number(val);
      const fNum = Number(draft.foreignAmt);
      const tNum = Number(draft.twdAmt);
      let nextTwd = draft.twdAmt;
      let nextForeign = draft.foreignAmt;
      let nextAuto = autoField === 'rate' ? null : autoField;

      if (!val) {
        if (nextAuto === 'twdAmt') {
          nextTwd = '';
          nextAuto = null;
        } else if (nextAuto === 'foreignAmt') {
          nextForeign = '';
          nextAuto = null;
        }
      } else if (rNum > 0) {
        if (tNum > 0 && (nextAuto === 'foreignAmt' || fNum <= 0)) {
          nextForeign = String(Number((tNum / rNum).toFixed(2)));
          nextAuto = 'foreignAmt';
        } else if (fNum > 0) {
          nextTwd = String(Math.round(fNum * rNum));
          nextAuto = 'twdAmt';
        }
      }
      setAutoField(nextAuto);
      setDraft((prev) => ({ ...prev, rate: val, foreignAmt: nextForeign, twdAmt: nextTwd }));
    };

    const handleTwdChange = (val) => {
      const tNum = Number(val);
      const fNum = Number(draft.foreignAmt);
      const rNum = Number(draft.rate);
      let nextRate = draft.rate;
      let nextForeign = draft.foreignAmt;
      let nextAuto = autoField === 'twdAmt' ? null : autoField;

      if (!val) {
        if (nextAuto === 'foreignAmt') {
          nextForeign = '';
          nextAuto = null;
        } else if (nextAuto === 'rate') {
          nextRate = '';
          nextAuto = null;
        }
      } else if (tNum > 0) {
        if (rNum > 0 && (nextAuto === 'foreignAmt' || fNum <= 0)) {
          nextForeign = String(Number((tNum / rNum).toFixed(2)));
          nextAuto = 'foreignAmt';
        } else if (fNum > 0) {
          nextRate = String(Number((tNum / fNum).toFixed(4)));
          nextAuto = 'rate';
        }
      }
      setAutoField(nextAuto);
      setDraft((prev) => ({ ...prev, twdAmt: val, foreignAmt: nextForeign, rate: nextRate }));
    };

    const existingCodes = useMemo(
      () => new Set((allReserves || []).map((r) => String(r.code || r.id || '').toUpperCase())),
      [allReserves]
    );

    const summary = useMemo(
      () => (reserve ? calcFxReserveSummary(reserve, allTxs) : null),
      [reserve, allTxs]
    );

    const sortedRecords = useMemo(() => {
      if (!reserve?.records) return [];
      return [...reserve.records].sort((a, b) => {
        const da = a?.date || '';
        const db = b?.date || '';
        if (da !== db) return db.localeCompare(da);
        return (Number(b?.createdAt) || 0) - (Number(a?.createdAt) || 0);
      });
    }, [reserve]);

    const allHistoryItems = useMemo(() => {
      const spends = summary?.linkedSpends || [];
      return [...sortedRecords, ...spends].sort((a, b) => {
        const da = a?.date || '';
        const db = b?.date || '';
        if (da !== db) return db.localeCompare(da);
        return (Number(b?.createdAt) || 0) - (Number(a?.createdAt) || 0);
      });
    }, [sortedRecords, summary]);

    // 預覽新增／修改後的均匯率（僅換匯買入／有填成本之自有）
    const projectedAvg = useMemo(() => {
      if (!reserve || !summary || kind === 'withdraw') return null;
      const fAmt = Number(draft.foreignAmt) || 0;
      const rNum = Number(draft.rate) || 0;
      let tAmt = Number(draft.twdAmt) || 0;
      if (tAmt <= 0 && fAmt > 0 && rNum > 0) tAmt = Math.round(fAmt * rNum);
      if (fAmt <= 0 || tAmt <= 0) return null;

      const simulatedRec = {
        id: editingRecordId || '__preview__',
        kind,
        foreignAmt: fAmt,
        rate: rNum > 0 ? Number(rNum.toFixed(4)) : Number((tAmt / fAmt).toFixed(4)),
        twdAmt: Math.round(tAmt),
        date: draft.date || getLocalYYYYMMDD(new Date()),
        createdAt: Date.now()
      };
      const baseRecords = editingRecordId
        ? (reserve.records || []).map((r) => (r.id === editingRecordId ? { ...r, ...simulatedRec } : r))
        : [...(reserve.records || []), simulatedRec];
      const nextSum = calcFxReserveSummary({ ...reserve, records: baseRecords }, allTxs);
      return nextSum.avgRate > 0 ? nextSum.avgRate : null;
    }, [reserve, summary, kind, draft, editingRecordId, allTxs]);

    const handlePickNewCode = async (code) => {
      hapticTap();
      const upper = code.toUpperCase();
      if (existingCodes.has(upper)) {
        onSelectReserve?.(upper);
        resetDraft('exchange', '');
        return;
      }
      setSelectedCode(upper);
      setCustomCodeInput('');
      setFetchedMarketRate('');
      const rate = await fetchLiveRate(upper);
      if (rate) {
        setFetchedMarketRate(String(rate));
        if (kind === 'exchange') {
          setDraft((prev) => {
            const fNum = Number(prev.foreignAmt);
            return {
              ...prev,
              rate: String(rate),
              twdAmt: fNum > 0 ? String(Math.round(fNum * rate)) : prev.twdAmt
            };
          });
        }
      } else {
        showToast?.('暫時無法取得即時匯率，可手動輸入匯率', 'error');
      }
    };

    const handleApplyCustomCode = async () => {
      const code = resolveCurrencyCode(customCodeInput);
      if (!/^[A-Z]{3}$/.test(code)) {
        return showToast?.('請輸入有效的三碼幣別（如 JPY、USD）或中文名稱', 'error');
      }
      await handlePickNewCode(code);
    };

    const handleCreateReserve = async () => {
      const code = selectedCode || resolveCurrencyCode(customCodeInput);
      if (!/^[A-Z]{3}$/.test(code)) {
        return showToast?.('請先選擇或輸入一個幣別！', 'error');
      }
      if (existingCodes.has(code)) {
        onSelectReserve?.(code);
        return;
      }

      const fAmt = Number(draft.foreignAmt) || 0;
      let rNum = Number(draft.rate) || 0;
      let tAmt = Number(draft.twdAmt) || 0;
      let initialRecord = null;

      if (fAmt > 0) {
        if (kind === 'exchange') {
          if (tAmt <= 0 && rNum > 0) tAmt = Math.round(fAmt * rNum);
          else if (rNum <= 0 && tAmt > 0) rNum = Number((tAmt / fAmt).toFixed(4));
          if (rNum <= 0 || tAmt <= 0) {
            return showToast?.('換匯買入請填寫「成交匯率」或「台幣成本」', 'error');
          }
          initialRecord = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'exchange',
            foreignAmt: Number(fAmt.toFixed(2)),
            rate: Number(rNum.toFixed(4)),
            twdAmt: Math.round(tAmt),
            date: draft.date || getLocalYYYYMMDD(new Date()),
            note: (draft.note || '').trim(),
            createdAt: Date.now()
          };
        } else {
          // 本身自有：匯率與台幣成本皆可選填
          if (tAmt <= 0 && rNum > 0) tAmt = Math.round(fAmt * rNum);
          else if (rNum <= 0 && tAmt > 0) rNum = Number((tAmt / fAmt).toFixed(4));
          initialRecord = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'owned',
            foreignAmt: Number(fAmt.toFixed(2)),
            rate: rNum > 0 ? Number(rNum.toFixed(4)) : 0,
            twdAmt: tAmt > 0 ? Math.round(tAmt) : 0,
            date: draft.date || getLocalYYYYMMDD(new Date()),
            note: (draft.note || '').trim(),
            createdAt: Date.now()
          };
        }
      }

      setIsSubmitting(true);
      try {
        let mRate = Number(fetchedMarketRate) || 0;
        if (mRate <= 0) {
          const live = await fetchLiveRate(code);
          if (live) mRate = live;
        }
        const ok = await onSaveReserve(
          code,
          {
            code,
            marketRate: mRate,
            marketRateUpdatedAt: mRate > 0 ? getLocalYYYYMMDD(new Date()) : '',
            records: initialRecord ? [initialRecord] : []
          },
          {
            isNew: true,
            successMsg: initialRecord
              ? `已建立 ${getCurrencyUnitName(code)} 儲備並寫入首筆紀錄`
              : `已建立 ${getCurrencyUnitName(code)} 儲備`
          }
        );
        if (ok) {
          onSelectReserve?.(code);
          resetDraft('exchange', mRate > 0 ? String(mRate) : '');
        }
      } finally {
        setIsSubmitting(false);
      }
    };

    const handleRefreshSingleRate = async () => {
      if (!reserve) return;
      const rate = await fetchLiveRate(reserve.code);
      if (!rate) {
        return showToast?.('取得即時匯率失敗，請檢查網路連線', 'error');
      }
      await onSaveReserve(
        reserve.code,
        {
          marketRate: rate,
          marketRateUpdatedAt: getLocalYYYYMMDD(new Date())
        },
        { successMsg: `${reserve.code} 即時匯率已更新為 ${rate}` }
      );
    };

    const handleSaveRecord = async () => {
      if (!reserve) return;
      const fAmt = Number(draft.foreignAmt);
      if (!fAmt || fAmt <= 0 || Number.isNaN(fAmt)) {
        return showToast?.('請輸入大於 0 的外幣金額', 'error');
      }

      let recordPayload;
      if (kind === 'withdraw') {
        if (!editingRecordId && summary && fAmt > summary.holding + 1e-6) {
          return showToast?.(
            `提取金額超過目前持有 (${summary.holding.toLocaleString()} ${reserve.code})`,
            'error'
          );
        }
        recordPayload = {
          kind: 'withdraw',
          foreignAmt: Number(fAmt.toFixed(2)),
          rate: 0,
          twdAmt: 0,
          date: draft.date || getLocalYYYYMMDD(new Date()),
          note: (draft.note || '').trim()
        };
      } else {
        let rNum = Number(draft.rate) || 0;
        let tAmt = Number(draft.twdAmt) || 0;
        if (tAmt <= 0 && rNum > 0) tAmt = Math.round(fAmt * rNum);
        else if (rNum <= 0 && tAmt > 0) rNum = Number((tAmt / fAmt).toFixed(4));

        if (kind === 'exchange' && (rNum <= 0 || tAmt <= 0)) {
          return showToast?.('換匯買入請填寫「成交匯率」或「台幣成本」', 'error');
        }
        recordPayload = {
          kind,
          foreignAmt: Number(fAmt.toFixed(2)),
          rate: rNum > 0 ? Number(rNum.toFixed(4)) : 0,
          twdAmt: tAmt > 0 ? Math.round(tAmt) : 0,
          date: draft.date || getLocalYYYYMMDD(new Date()),
          note: (draft.note || '').trim()
        };
      }

      const prevRecords = Array.isArray(reserve.records) ? reserve.records : [];
      const nextRecords = editingRecordId
        ? prevRecords.map((r) => (r.id === editingRecordId ? { ...r, ...recordPayload } : r))
        : [
            ...prevRecords,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              createdAt: Date.now(),
              ...recordPayload
            }
          ];

      setIsSubmitting(true);
      try {
        const msg = editingRecordId
          ? '已更新外幣紀錄'
          : kind === 'exchange'
            ? `已新增換匯紀錄（+${fAmt.toLocaleString()} ${reserve.code}）`
            : kind === 'owned'
              ? `已登記本身自有（+${fAmt.toLocaleString()} ${reserve.code}）`
              : `已記錄提取使用（−${fAmt.toLocaleString()} ${reserve.code}）`;
        const ok = await onSaveReserve(reserve.code, { records: nextRecords }, { successMsg: msg });
        if (ok) {
          resetDraft(kind, kind === 'exchange' && recordPayload.rate > 0 ? String(recordPayload.rate) : '');
        }
      } finally {
        setIsSubmitting(false);
      }
    };

    const handleStartEdit = (rec) => {
      hapticTap();
      setEditingRecordId(rec.id);
      setKind(rec.kind || 'exchange');
      setDraft({
        foreignAmt: String(rec.foreignAmt || ''),
        rate: rec.rate > 0 ? String(rec.rate) : '',
        twdAmt: rec.twdAmt > 0 ? String(rec.twdAmt) : '',
        date: rec.date || getLocalYYYYMMDD(new Date()),
        note: rec.note || ''
      });
    };

    const handleDeleteRecord = (rec) => {
      if (!reserve) return;
      const label =
        rec.kind === 'exchange' ? '換匯買入' : rec.kind === 'owned' ? '本身自有' : '提取／使用';
      const doRemove = async () => {
        const nextRecords = (reserve.records || []).filter((r) => r.id !== rec.id);
        await onSaveReserve(reserve.code, { records: nextRecords }, { successMsg: '已刪除該筆紀錄' });
        if (editingRecordId === rec.id) resetDraft('exchange', '');
      };
      if (confirmFlow) {
        confirmFlow(
          `確定刪除這筆「${label} ${Number(rec.foreignAmt).toLocaleString()} ${reserve.code}」紀錄嗎？`,
          doRemove,
          { confirmText: '刪除紀錄', tone: 'danger' }
        );
      } else {
        doRemove();
      }
    };

    const handleDeleteWholeReserve = () => {
      if (!reserve) return;
      const msg = `確定刪除「${getCurrencyUnitName(reserve.code)} (${reserve.code})」外幣儲備與其全部 ${reserve.records?.length || 0} 筆紀錄嗎？`;
      if (confirmFlow) {
        confirmFlow(msg, () => onDeleteReserve(reserve.code), {
          confirmText: '刪除儲備',
          tone: 'danger'
        });
      } else {
        onDeleteReserve(reserve.code);
      }
    };

    // ===== Mode A：新增外幣儲備 =====
    if (!reserve) {
      return (
        <div className="space-y-5 pb-10 pt-2">
          <div className="space-y-2.5">
            <label className={`text-xs font-extrabold ${t.textM} px-1`}>選擇儲備幣別</label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {RESERVE_CHIPS.map((pc) => {
                const exists = existingCodes.has(pc.code);
                const active = selectedCode === pc.code;
                return (
                  <button
                    key={pc.code}
                    type="button"
                    onClick={() => handlePickNewCode(pc.code)}
                    className={`p-2.5 rounded-2xl border flex items-center gap-2 transition-all active:scale-95 ${
                      active
                        ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                        : exists
                          ? 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#0EA5E9]'
                          : `${t.bg} ${t.border} ${t.text} hover:border-[#0EA5E9]/60`
                    }`}
                  >
                    <img
                      src={getFlagUrl(pc.code)}
                      alt={pc.code}
                      className="w-6 h-6 rounded-full object-cover shrink-0 ring-1 ring-black/10"
                    />
                    <div className="min-w-0 text-left">
                      <span className="font-black text-xs block leading-tight">{pc.code}</span>
                      <span className="text-[10px] font-bold opacity-80 block truncate">
                        {exists ? '✓ 查看' : pc.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                value={customCodeInput}
                onChange={(e) => setCustomCodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyCustomCode();
                }}
                placeholder="或輸入其他幣別（如 VND、NZD）"
                className={`flex-1 px-3.5 py-2.5 rounded-xl border ${t.border} ${t.bg} text-xs font-bold outline-none focus:ring-2 ${t.ring}`}
              />
              <button
                type="button"
                onClick={handleApplyCustomCode}
                disabled={!customCodeInput.trim() || isFetchingRate}
                className="px-4 py-2.5 rounded-xl text-xs font-black text-white bg-[#0EA5E9] disabled:opacity-40 active:scale-95 transition-all"
              >
                {isFetchingRate ? <Loader2 className="w-4 h-4 animate-spin" /> : '查詢匯率'}
              </button>
            </div>
          </div>

          {selectedCode && (
            <div className={`hl-card p-4 rounded-[1.65rem] border ${t.border} ${t.bg} space-y-3.5 animate-in fade-in slide-in-from-bottom-2`}>
              <div className="flex justify-between items-center gap-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={getFlagUrl(selectedCode)}
                    alt={selectedCode}
                    className="w-9 h-9 rounded-full object-cover ring-1 ring-black/10"
                  />
                  <div>
                    <p className={`font-black text-sm ${t.text}`}>
                      {getCurrencyUnitName(selectedCode)} · {selectedCode}
                    </p>
                    <p className="text-[11px] font-bold text-[#0EA5E9]">
                      {isFetchingRate
                        ? '抓取即時匯率中...'
                        : fetchedMarketRate
                          ? `即時參考匯率：${fetchedMarketRate}`
                          : '可手動輸入匯率'}
                    </p>
                  </div>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${t.cardInner} ${t.textM} border ${t.border}`}>
                  首筆選填
                </span>
              </div>

              <div className={`flex p-1 rounded-xl border ${t.border} ${t.cardInner} gap-1`}>
                {[
                  { id: 'exchange', label: '換匯買入' },
                  { id: 'owned', label: '本身自有' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setKind(tab.id);
                      if (tab.id === 'owned') {
                        setDraft((prev) => ({ ...prev, rate: '', twdAmt: '' }));
                      } else if (fetchedMarketRate && !draft.rate) {
                        handleRateChange(fetchedMarketRate);
                      }
                    }}
                    className={`flex-1 py-2 rounded-lg text-xs font-extrabold transition-all ${
                      kind === tab.id ? `${t.primary} ${t.primaryBtnText} shadow-sm` : t.textM
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold ${t.textM} px-1`}>外幣 ({selectedCode})</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="如 50000"
                    value={draft.foreignAmt}
                    onChange={(e) => handleForeignChange(e.target.value)}
                    className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none focus:ring-1 ${t.ring}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold ${t.textM} px-1`}>
                    {kind === 'owned' ? '均匯率 (選填)' : '成交匯率'}
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    placeholder={kind === 'owned' ? '留空不稀釋' : '匯率'}
                    value={draft.rate}
                    onChange={(e) => handleRateChange(e.target.value)}
                    className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none text-[#0EA5E9] focus:ring-1 ${t.ring}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold ${t.textM} px-1`}>
                    {kind === 'owned' ? '成本 (選填)' : '台幣成本'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="NT$"
                    value={draft.twdAmt}
                    onChange={(e) => handleTwdChange(e.target.value)}
                    className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none focus:ring-1 ${t.ring}`}
                  />
                </div>
              </div>

              {kind === 'owned' ? (
                <p className={`text-[11px] font-bold ${t.textM} px-1`}>
                  💡 匯率與台幣成本留空時，僅計入持有數量，不會稀釋之後分批換匯的平均匯率。
                </p>
              ) : (
                <div className={`text-[10px] font-bold ${t.textM} px-2.5 py-2 rounded-xl ${t.cardInner} border ${t.border} space-y-0.5 leading-relaxed`}>
                  <p>💡 拿台幣換外幣看銀行「<span className="text-[#0EA5E9] font-black">賣出</span>」匯率（領現看現金賣出、網銀看即期賣出）</p>
                  <p>✨ 任填兩欄自動算第三欄：台幣 = 外幣 × 匯率 ｜ 外幣 = 台幣 ÷ 匯率</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className={`flex items-center px-2.5 py-2 rounded-xl border ${t.border} ${t.cardInner}`}>
                  <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5 shrink-0`} />
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                    className={`w-full bg-transparent text-xs font-bold outline-none ${t.text}`}
                  />
                </div>
                <input
                  value={draft.note}
                  onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                  placeholder={kind === 'owned' ? '備註（如：上次旅遊剩餘）' : '備註（如：玉山網銀）'}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border ${t.border} ${t.cardInner} outline-none ${t.text}`}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!selectedCode || isSubmitting}
            onClick={handleCreateReserve}
            className={`w-full py-4 rounded-[1.35rem] font-black text-base ${t.primary} ${t.primaryBtnText} shadow-lg active:scale-[0.98] disabled:opacity-40 transition-all hover:brightness-105 flex items-center justify-center gap-2`}
          >
            {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
            建立外幣儲備
          </button>
        </div>
      );
    }

    // ===== Mode B：單一幣別儲備詳情與多筆紀錄管理 =====
    const hasPnl = summary.unrealizedDiffTwd !== null;
    const isProfit = (summary.unrealizedDiffTwd || 0) >= 0;

    return (
      <div className="space-y-4 pb-10 pt-1">
        {/* 持有總覽卡片 */}
        <div
          className={`hl-card p-5 rounded-[1.85rem] border ${t.border} ${t.bg} relative overflow-hidden space-y-4`}
        >
          <div
            className={`absolute -top-12 -right-12 w-36 h-36 rounded-full blur-[38px] pointer-events-none ${
              ui?.isDark ? 'bg-[#0EA5E9]/15' : 'bg-[#0EA5E9]/10'
            }`}
          />
          <div className="flex justify-between items-start gap-2 relative z-10">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={getFlagUrl(reserve.code)}
                alt={reserve.code}
                className="w-11 h-11 rounded-full object-cover shadow-md ring-2 ring-white/80 dark:ring-white/10 shrink-0"
              />
              <div className="min-w-0">
                <h4 className={`font-black text-base ${t.text} truncate`}>
                  {getCurrencyUnitName(reserve.code)} · {reserve.code}
                </h4>
                <p className={`text-[11px] font-bold ${t.textM}`}>
                  {reserve.marketRateUpdatedAt
                    ? `匯率更新 ${reserve.marketRateUpdatedAt}`
                    : '尚未抓取即時匯率'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleRefreshSingleRate}
                disabled={isFetchingRate}
                aria-label="更新即時匯率"
                title="更新即時匯率"
                className={`p-2 rounded-xl border ${t.border} ${t.cardInner} text-[#0EA5E9] hover:brightness-95 active:scale-90 transition-all disabled:opacity-50`}
              >
                <RefreshCw className={`w-4 h-4 ${isFetchingRate ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleDeleteWholeReserve}
                aria-label="刪除此儲備"
                title="刪除此儲備"
                className={`p-2 rounded-xl border ${t.border} ${t.cardInner} ${t.textM} hover:text-rose-500 active:scale-90 transition-all`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative z-10 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <span
                className={`text-3xl font-black tracking-tight ${
                  summary.isOverdrawn ? 'text-rose-500' : t.text
                }`}
              >
                {summary.isOverdrawn && !isPrivacy ? '−' : ''}
                {maskAmount(
                  Math.abs(summary.holding).toLocaleString(undefined, { maximumFractionDigits: 2 }),
                  isPrivacy
                )}{' '}
                <span className={`text-base font-extrabold ${t.textM}`}>{reserve.code}</span>
              </span>
              {hasPnl && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full ${
                    isProfit ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                  }`}
                >
                  {isProfit ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {isPrivacy
                    ? `•••• (${isProfit ? '+' : ''}${summary.unrealizedDiffPct}%)`
                    : `${isProfit ? '+' : '−'}NT$${Math.abs(summary.unrealizedDiffTwd).toLocaleString()} (${isProfit ? '+' : ''}${summary.unrealizedDiffPct}%)`}
                </span>
              )}
            </div>
            {summary.estTwdValue > 0 && (
              <p className="text-xs font-extrabold text-[#0EA5E9]">
                約合 {isPrivacy ? 'NT$••••' : `NT$${summary.estTwdValue.toLocaleString()}`}
                {summary.marketRate > 0 ? '（依即時參考匯率估算）' : '（依換匯均價估算）'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 relative z-10">
            <div className={`p-2.5 rounded-2xl ${t.cardInner} border ${t.border} text-center`}>
              <span className={`text-[10px] font-bold ${t.textM} block`}>目前均匯率</span>
              <span className={`text-sm font-black ${t.primaryText} mt-0.5 block`}>
                {summary.avgRate > 0 ? summary.avgRate : '自有'}
              </span>
            </div>
            <div className={`p-2.5 rounded-2xl ${t.cardInner} border ${t.border} text-center`}>
              <span className={`text-[10px] font-bold ${t.textM} block`}>換匯成本</span>
              <span className={`text-sm font-black ${t.text} mt-0.5 block truncate`}>
                {summary.costTwd > 0 ? (isPrivacy ? '••••' : mAmt(summary.costTwd.toLocaleString())) : '—'}
              </span>
            </div>
            <div className={`p-2.5 rounded-2xl ${t.cardInner} border ${t.border} text-center`}>
              <span className={`text-[10px] font-bold ${t.textM} block`}>即時匯率</span>
              <span className="text-sm font-black text-[#0EA5E9] mt-0.5 block">
                {summary.marketRate > 0 ? summary.marketRate : '未更新'}
              </span>
            </div>
          </div>

          {summary.txSpendCount > 0 && (
            <div className="relative z-10 text-[11px] font-bold px-3 py-1.5 rounded-xl bg-[#0EA5E9]/10 text-[#0EA5E9] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                旅遊／記帳已自動扣除{' '}
                {maskAmount(
                  summary.spentFromTx.toLocaleString(undefined, { maximumFractionDigits: 2 }),
                  isPrivacy
                )}{' '}
                {reserve.code}（{summary.txSpendCount} 筆）
              </span>
            </div>
          )}

          {summary.isOverdrawn && (
            <div className="relative z-10 text-[11px] font-bold px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>儲備餘額不足，請補記換匯買入或本身自有</span>
            </div>
          )}

          {summary.ownedFreeQty > 0 && (
            <div className="relative z-10 text-[11px] font-bold px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span>
                含無成本本身自有{' '}
                {maskAmount(
                  summary.ownedFreeQty.toLocaleString(undefined, { maximumFractionDigits: 2 }),
                  isPrivacy
                )}{' '}
                {reserve.code}（不稀釋換匯均價）
              </span>
            </div>
          )}
        </div>

        {/* 新增 / 編輯異動紀錄卡片 */}
        <div className={`hl-card p-4 rounded-[1.65rem] border ${t.border} ${t.bg} space-y-3`}>
          {editingRecordId && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-bold">
              <span>正在編輯異動紀錄</span>
              <button
                type="button"
                onClick={() => resetDraft('exchange', reserve.marketRate ? String(reserve.marketRate) : '')}
                className="flex items-center gap-1 hover:underline"
              >
                <X className="w-3.5 h-3.5" /> 取消
              </button>
            </div>
          )}

          <div className={`flex p-1 rounded-xl border ${t.border} ${t.cardInner} gap-1`}>
            {[
              { id: 'exchange', label: '換匯買入' },
              { id: 'owned', label: '本身自有' },
              { id: 'withdraw', label: '提取／使用' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  setKind(tab.id);
                  if (tab.id === 'owned') {
                    setDraft((prev) => ({ ...prev, rate: '', twdAmt: '' }));
                  } else if (tab.id === 'exchange' && !draft.rate && reserve.marketRate > 0) {
                    setDraft((prev) => ({ ...prev, rate: String(reserve.marketRate) }));
                  }
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-extrabold transition-all ${
                  kind === tab.id
                    ? tab.id === 'withdraw'
                      ? 'bg-rose-500 text-white shadow-sm'
                      : `${t.primary} ${t.primaryBtnText} shadow-sm`
                    : t.textM
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {kind === 'withdraw' ? (
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step="any"
                placeholder={`輸入提取 ${reserve.code} 數量`}
                value={draft.foreignAmt}
                onChange={(e) => setDraft((prev) => ({ ...prev, foreignAmt: e.target.value }))}
                className={`flex-1 p-2.5 rounded-xl text-sm font-black border ${t.border} ${t.cardInner} outline-none focus:ring-1 ${t.ring}`}
              />
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    foreignAmt: summary.holding > 0 ? String(summary.holding) : ''
                  }))
                }
                disabled={summary.holding <= 0}
                className="shrink-0 px-3.5 py-2.5 rounded-xl text-xs font-black bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 disabled:opacity-40 active:scale-95 transition-all"
              >
                全部
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold ${t.textM} px-1`}>
                    {kind === 'owned' ? `自有 ${reserve.code}` : `換入 ${reserve.code}`}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="外幣金額"
                    value={draft.foreignAmt}
                    onChange={(e) => handleForeignChange(e.target.value)}
                    className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none focus:ring-1 ${t.ring}`}
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-1 gap-1">
                    <label className={`text-[10px] font-bold ${t.textM} truncate`}>
                      {kind === 'owned' ? '均匯率(選)' : '成交匯率'}
                    </label>
                    {kind === 'exchange' && reserve.marketRate > 0 && (
                      <button
                        type="button"
                        onClick={() => handleRateChange(String(reserve.marketRate))}
                        className="text-[9px] font-black text-[#0EA5E9] hover:underline shrink-0"
                      >
                        帶入即時
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.0001"
                    placeholder={kind === 'owned' ? '選填' : '匯率'}
                    value={draft.rate}
                    onChange={(e) => handleRateChange(e.target.value)}
                    className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none text-[#0EA5E9] focus:ring-1 ${t.ring}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold ${t.textM} px-1`}>
                    {kind === 'owned' ? '成本(選填)' : '台幣成本'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="NT$"
                    value={draft.twdAmt}
                    onChange={(e) => handleTwdChange(e.target.value)}
                    className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none focus:ring-1 ${t.ring}`}
                  />
                </div>
              </div>

              {kind === 'owned' ? (
                <p className={`text-[10px] font-bold ${t.textM} px-1`}>
                  留空匯率時僅增加持有數量，不會影響目前換匯均價。
                </p>
              ) : (
                <div className="space-y-1.5">
                  {projectedAvg && (
                    <p className="text-[11px] font-black text-[#0EA5E9] px-1">
                      {editingRecordId ? '修改後均匯率：' : '新增後均匯率：'}
                      {summary.avgRate > 0 ? `${summary.avgRate} → ${projectedAvg}` : projectedAvg}
                    </p>
                  )}
                  <div className={`text-[10px] font-bold ${t.textM} px-2.5 py-2 rounded-xl ${t.cardInner} border ${t.border} space-y-0.5 leading-relaxed`}>
                    <p>💡 拿台幣換外幣看銀行「<span className="text-[#0EA5E9] font-black">賣出</span>」匯率（領現看現金賣出、網銀看即期賣出）</p>
                    <p>✨ 任填兩欄自動算第三欄：台幣 = 外幣 × 匯率 ｜ 外幣 = 台幣 ÷ 匯率</p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className={`flex items-center px-2.5 py-2 rounded-xl border ${t.border} ${t.cardInner}`}>
              <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5 shrink-0`} />
              <input
                type="date"
                value={draft.date}
                onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                className={`w-full bg-transparent text-xs font-bold outline-none ${t.text}`}
              />
            </div>
            <input
              value={draft.note}
              onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
              placeholder={
                kind === 'withdraw'
                  ? '備註（如：日本旅費領現）'
                  : kind === 'owned'
                    ? '備註（如：上次剩餘現鈔）'
                    : '備註（如：中信網銀換匯）'
              }
              className={`px-3 py-2 rounded-xl text-xs font-bold border ${t.border} ${t.cardInner} outline-none ${t.text}`}
            />
          </div>

          <button
            type="button"
            disabled={isSubmitting || !draft.foreignAmt}
            onClick={handleSaveRecord}
            className={`w-full py-3 rounded-xl font-black text-sm shadow-md active:scale-[0.98] disabled:opacity-40 transition-all flex items-center justify-center gap-1.5 ${
              kind === 'withdraw' ? 'bg-rose-500 text-white hover:bg-rose-600' : `${t.primary} ${t.primaryBtnText} hover:brightness-105`
            }`}
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {editingRecordId
              ? '儲存修改'
              : kind === 'exchange'
                ? '+ 新增換匯紀錄'
                : kind === 'owned'
                  ? '+ 新增自有紀錄'
                  : '確認提取'}
          </button>
        </div>

        {/* 異動歷史列表 */}
        <div className="space-y-2.5">
          <div className="flex justify-between items-center gap-2 px-1 flex-wrap">
            <h5 className={`text-xs font-extrabold tracking-wider ${t.textM}`}>
              異動紀錄 ({allHistoryItems.length})
            </h5>
            <div className={`flex p-0.5 rounded-xl border ${t.border} ${t.bg} gap-0.5`}>
              {[
                { id: 'all', label: '全部' },
                { id: 'records', label: `換匯/自有 (${sortedRecords.length})` },
                { id: 'spends', label: `記帳扣減 (${summary.txSpendCount})` }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setHistoryTab(tab.id);
                  }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-all whitespace-nowrap ${
                    historyTab === tab.id
                      ? `${t.cardInner} shadow-sm ${t.primaryText}`
                      : t.textM
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          {(() => {
            const visibleItems =
              historyTab === 'records'
                ? sortedRecords
                : historyTab === 'spends'
                  ? summary.linkedSpends
                  : allHistoryItems;

            if (visibleItems.length === 0) {
              return (
                <div className={`py-8 text-center text-xs font-bold ${t.textM} rounded-2xl border border-dashed ${t.border} ${t.bg}`}>
                  {historyTab === 'spends'
                    ? '尚無勾選自動扣除的記帳消費'
                    : historyTab === 'records'
                      ? '尚無換匯或自有紀錄，請從上方新增第一筆！'
                      : '尚無異動紀錄，請從上方新增第一筆！'}
                </div>
              );
            }

            return (
              <div className={`rounded-[1.5rem] border ${t.border} ${t.bg} divide-y ${ui?.isDark ? 'divide-white/[0.06]' : 'divide-stone-200/70'} overflow-hidden`}>
                {visibleItems.map((rec) => {
                  const isTxSpend = rec.kind === 'tx_spend';
                  const isOut = rec.kind === 'withdraw' || isTxSpend;
                  const isOwned = rec.kind === 'owned';
                  const badgeClass = isTxSpend
                    ? 'bg-[#0EA5E9]/15 text-[#0EA5E9]'
                    : isOut
                      ? 'bg-rose-500/15 text-rose-500'
                      : isOwned
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-[#0EA5E9]/15 text-[#0EA5E9]';
                  const badgeLabel = isTxSpend
                    ? '自動扣減'
                    : isOut
                      ? '提取使用'
                      : isOwned
                        ? '本身自有'
                        : '換匯買入';

                  return (
                    <div
                      key={rec.id}
                      className={`p-3.5 flex items-center justify-between gap-2.5 ${
                        !isTxSpend && editingRecordId === rec.id ? 'bg-amber-500/[0.08]' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${badgeClass}`}>
                          {isTxSpend ? (
                            <Link2 className="w-4 h-4" />
                          ) : isOut ? (
                            <ArrowUpRight className="w-4 h-4" />
                          ) : isOwned ? (
                            <Wallet className="w-4 h-4" />
                          ) : (
                            <ArrowDownLeft className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${badgeClass}`}>
                              {badgeLabel}
                            </span>
                            <span className={`text-sm font-black ${isOut ? 'text-rose-500' : t.text}`}>
                              {isOut ? '−' : '+'}
                              {maskAmount(
                                Number(rec.foreignAmt).toLocaleString(undefined, { maximumFractionDigits: 2 }),
                                isPrivacy
                              )}{' '}
                              {reserve.code}
                            </span>
                          </div>
                          {isTxSpend ? (
                            <>
                              <p className={`text-[11px] font-bold ${t.textM} mt-0.5 truncate`}>
                                {rec.date}
                                {rec.category && ` · ${rec.category}`}
                                {rec.note && ` · ${rec.note}`}
                                {` · ${isPrivacy ? 'NT$••••' : `NT$${Number(rec.twdAmt || 0).toLocaleString()}`}`}
                              </p>
                              <p className={`text-[10px] font-bold ${t.textM} opacity-75 mt-0.5`}>
                                於首頁明細編輯或刪除將自動同步
                              </p>
                            </>
                          ) : (
                            <p className={`text-[11px] font-bold ${t.textM} mt-0.5 truncate`}>
                              {rec.date}
                              {!isOut && (
                                <>
                                  {' · '}
                                  {rec.rate > 0 || rec.twdAmt > 0
                                    ? `@ ${rec.rate || '-'} · ${isPrivacy ? 'NT$••••' : `NT$${Number(rec.twdAmt || 0).toLocaleString()}`}`
                                    : '本身自有 · 無成本'}
                                </>
                              )}
                              {rec.note && ` · ${rec.note}`}
                            </p>
                          )}
                        </div>
                      </div>
                      {!isTxSpend && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(rec)}
                            aria-label="編輯紀錄"
                            className={`p-1.5 rounded-lg ${t.cardInner} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(rec)}
                            aria-label="刪除紀錄"
                            className={`p-1.5 rounded-lg ${t.cardInner} border ${t.border} ${t.textM} hover:text-rose-500 active:scale-90 transition-all`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>
    );
  }
);

export default FxReserveModal;
