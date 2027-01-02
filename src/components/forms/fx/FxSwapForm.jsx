import React, { useState, useMemo, useEffect } from 'react';
import { ArrowRightLeft, Calendar, Loader2, AlertTriangle, Sparkles } from 'lucide-react';
import {
  CURRENCY_COUNTRY_CODE,
  getCurrencyUnitName,
  resolveCurrencyCode
} from '../../../config/constants';
import {
  calcFxReserveSummary,
  getLocalYYYYMMDD,
  maskAmount
} from '../../../utils/formatters';
import { fetchCrossRate } from '../../../services/fx';
import { hapticTap } from '../../../utils/haptics';

const POPULAR_SWAP_TARGETS = ['JPY', 'USD', 'EUR', 'KRW', 'THB', 'VND', 'EGP', 'HKD', 'SGD', 'GBP', 'AUD'];

const getFlagUrl = (code) =>
  `https://flagcdn.com/w80/${CURRENCY_COUNTRY_CODE[code] || 'un'}.png`;

const FxSwapForm = React.memo(
  ({
    allReserves = [],
    allTxs = [],
    initialFromCode = '',
    initialToCode = '',
    onSwap,
    onDone,
    showToast,
    t,
    isPrivacy = false
  }) => {
    const reserveMap = useMemo(() => {
      const map = new Map();
      (allReserves || []).forEach((r) => {
        const code = String(r?.code || r?.id || '').trim().toUpperCase();
        if (!code) return;
        map.set(code, { reserve: r, summary: calcFxReserveSummary(r, allTxs) });
      });
      return map;
    }, [allReserves, allTxs]);

    const reserveEntries = useMemo(() => Array.from(reserveMap.entries()), [reserveMap]);

    const defaultFrom = useMemo(() => {
      const initClean = String(initialFromCode || '').trim().toUpperCase();
      if (initClean && reserveMap.has(initClean)) return initClean;
      const withHolding = reserveEntries.find(([, entry]) => entry.summary.holding > 0);
      return withHolding?.[0] || reserveEntries[0]?.[0] || '';
    }, [initialFromCode, reserveMap, reserveEntries]);

    const [fromCode, setFromCode] = useState(defaultFrom);
    const [toCode, setToCode] = useState(() => {
      const initTo = String(initialToCode || '').trim().toUpperCase();
      if (initTo && initTo !== defaultFrom) return initTo;
      const otherExisting = reserveEntries.find(([code]) => code !== defaultFrom);
      return otherExisting?.[0] || '';
    });
    const [customToInput, setCustomToInput] = useState('');
    const [fromAmt, setFromAmt] = useState('');
    const [crossRate, setCrossRate] = useState('');
    const [toAmt, setToAmt] = useState('');
    const [autoField, setAutoField] = useState(null);
    const [date, setDate] = useState(() => getLocalYYYYMMDD(new Date()));
    const [note, setNote] = useState('');
    const [isFetchingRate, setIsFetchingRate] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
      if (!fromCode && defaultFrom) {
        setFromCode(defaultFrom);
      }
    }, [fromCode, defaultFrom]);

    useEffect(() => {
      const initTo = String(initialToCode || '').trim().toUpperCase();
      if (initTo && initTo !== fromCode) {
        setToCode(initTo);
      }
    }, [initialToCode, fromCode]);

    const fromEntry = fromCode ? reserveMap.get(fromCode) : null;
    const fromSummary = fromEntry?.summary || null;
    const toExists = Boolean(toCode && reserveMap.has(toCode));

    const targetChips = useMemo(() => {
      const existingOthers = reserveEntries
        .map(([code]) => code)
        .filter((code) => code !== fromCode);
      const popularOthers = POPULAR_SWAP_TARGETS.filter(
        (code) => code !== fromCode && !existingOthers.includes(code)
      );
      return [
        ...existingOthers.map((code) => ({ code, exists: true })),
        ...popularOthers.map((code) => ({ code, exists: false }))
      ];
    }, [reserveEntries, fromCode]);

    const canFlip = Boolean(fromCode && toCode && reserveMap.has(toCode));

    // 3 向即時連動：換入金額 = 轉出金額 × 交叉匯率；轉出 = 換入 ÷ 交叉匯率；交叉匯率 = 換入 ÷ 轉出
    const handleFromAmtChange = (val) => {
      const fNum = Number(val);
      const rNum = Number(crossRate);
      const tNum = Number(toAmt);
      let nextTo = toAmt;
      let nextRate = crossRate;
      let nextAuto = autoField === 'fromAmt' ? null : autoField;

      if (!val) {
        if (nextAuto === 'toAmt') {
          nextTo = '';
          nextAuto = null;
        } else if (nextAuto === 'crossRate') {
          nextRate = '';
          nextAuto = null;
        }
      } else if (fNum > 0) {
        if (rNum > 0 && nextAuto !== 'crossRate') {
          nextTo = String(Number((fNum * rNum).toFixed(2)));
          nextAuto = 'toAmt';
        } else if (tNum > 0) {
          nextRate = String(Number((tNum / fNum).toFixed(4)));
          nextAuto = 'crossRate';
        }
      }
      setAutoField(nextAuto);
      setFromAmt(val);
      setCrossRate(nextRate);
      setToAmt(nextTo);
    };

    const handleCrossRateChange = (val) => {
      const rNum = Number(val);
      const fNum = Number(fromAmt);
      const tNum = Number(toAmt);
      let nextTo = toAmt;
      let nextFrom = fromAmt;
      let nextAuto = autoField === 'crossRate' ? null : autoField;

      if (!val) {
        if (nextAuto === 'toAmt') {
          nextTo = '';
          nextAuto = null;
        } else if (nextAuto === 'fromAmt') {
          nextFrom = '';
          nextAuto = null;
        }
      } else if (rNum > 0) {
        if (fNum > 0 && nextAuto !== 'fromAmt') {
          nextTo = String(Number((fNum * rNum).toFixed(2)));
          nextAuto = 'toAmt';
        } else if (tNum > 0) {
          nextFrom = String(Number((tNum / rNum).toFixed(2)));
          nextAuto = 'fromAmt';
        }
      }
      setAutoField(nextAuto);
      setCrossRate(val);
      setFromAmt(nextFrom);
      setToAmt(nextTo);
    };

    const handleToAmtChange = (val) => {
      const tNum = Number(val);
      const fNum = Number(fromAmt);
      const rNum = Number(crossRate);
      let nextRate = crossRate;
      let nextFrom = fromAmt;
      let nextAuto = autoField === 'toAmt' ? null : autoField;

      if (!val) {
        if (nextAuto === 'fromAmt') {
          nextFrom = '';
          nextAuto = null;
        } else if (nextAuto === 'crossRate') {
          nextRate = '';
          nextAuto = null;
        }
      } else if (tNum > 0) {
        if (fNum > 0 && nextAuto !== 'fromAmt') {
          nextRate = String(Number((tNum / fNum).toFixed(4)));
          nextAuto = 'crossRate';
        } else if (rNum > 0) {
          nextFrom = String(Number((tNum / rNum).toFixed(2)));
          nextAuto = 'fromAmt';
        }
      }
      setAutoField(nextAuto);
      setToAmt(val);
      setFromAmt(nextFrom);
      setCrossRate(nextRate);
    };

    const handleFetchLiveCrossRate = async (src = fromCode, dst = toCode) => {
      if (!src || !dst || src === dst) return;
      setIsFetchingRate(true);
      try {
        const res = await fetchCrossRate(src, dst, { forceRefresh: false });
        if (!res?.crossRate) {
          showToast?.('暫時無法取得交叉匯率，可手動填入匯率或換入金額', 'error');
          return;
        }
        const rateStr = String(res.crossRate);
        setCrossRate(rateStr);
        const fNum = Number(fromAmt);
        const tNum = Number(toAmt);
        if (fNum > 0) {
          setToAmt(String(Number((fNum * res.crossRate).toFixed(2))));
          setAutoField('toAmt');
        } else if (tNum > 0) {
          setFromAmt(String(Number((tNum / res.crossRate).toFixed(2))));
          setAutoField('fromAmt');
        }
      } finally {
        setIsFetchingRate(false);
      }
    };

    const handleSelectFrom = (code) => {
      hapticTap();
      setFromCode(code);
      if (code === toCode) {
        setToCode('');
        setCrossRate('');
      }
    };

    const handleSelectTo = (code) => {
      hapticTap();
      const upper = String(code || '').trim().toUpperCase();
      if (!upper || upper === fromCode) return;
      setToCode(upper);
      setCustomToInput('');
      setCrossRate('');
      setAutoField((prev) => (prev === 'crossRate' ? null : prev));
    };

    const handleApplyCustomTo = () => {
      const code = resolveCurrencyCode(customToInput);
      if (!/^[A-Z]{3}$/.test(code)) {
        return showToast?.('請輸入有效的三碼幣別（如 EGP、JPY）或中文名稱', 'error');
      }
      if (code === fromCode) {
        return showToast?.('換入幣別不能與轉出幣別相同', 'error');
      }
      handleSelectTo(code);
    };

    const handleFlipDirection = () => {
      if (!canFlip) return;
      hapticTap();
      const prevFrom = fromCode;
      const prevTo = toCode;
      setFromCode(prevTo);
      setToCode(prevFrom);
      setFromAmt('');
      setToAmt('');
      setCrossRate('');
      setAutoField(null);
    };

    const fromNum = Number(fromAmt) || 0;
    const toNum = Number(toAmt) || 0;
    const isInsufficient = Boolean(fromSummary && fromNum > fromSummary.holding + 1e-6);
    const ratio =
      fromSummary && fromSummary.holding > 0
        ? Math.min(1, fromNum / fromSummary.holding)
        : 0;
    const transferredTwdCost =
      fromSummary && fromSummary.costTwd > 0 && fromNum > 0
        ? Math.round(fromSummary.costTwd * ratio)
        : 0;
    const impliedToTwdRate =
      transferredTwdCost > 0 && toNum > 0 ? Number((transferredTwdCost / toNum).toFixed(4)) : 0;
    const remainingFrom = fromSummary
      ? Number((fromSummary.holding - fromNum).toFixed(2))
      : 0;

    const canSubmit = Boolean(
      fromCode &&
        toCode &&
        fromCode !== toCode &&
        fromNum > 0 &&
        toNum > 0 &&
        !isInsufficient &&
        !isSubmitting
    );

    const handleSubmit = async () => {
      if (!canSubmit || !onSwap) return;
      setIsSubmitting(true);
      try {
        const res = await onSwap({
          fromCode,
          toCode,
          fromAmt: fromNum,
          toAmt: toNum,
          crossRate: Number(crossRate) > 0 ? Number(crossRate) : toNum / fromNum,
          date,
          note
        });
        if (res?.ok) {
          setFromAmt('');
          setCrossRate('');
          setToAmt('');
          setNote('');
          setAutoField(null);
          onDone?.(res.toCode || toCode);
        }
      } finally {
        setIsSubmitting(false);
      }
    };

    if (reserveEntries.length === 0) {
      return (
        <div className={`py-8 px-4 text-center rounded-2xl border border-dashed ${t.border} ${t.bg} space-y-1.5`}>
          <p className={`text-xs font-black ${t.text}`}>尚未建立任何來源外幣儲備</p>
          <p className={`text-[11px] font-bold ${t.textM}`}>
            請先新增一筆台幣換匯或自有外幣（如 USD），即可再換成其他外幣。
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {/* 轉出外幣（來源儲備） */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1 gap-2">
            <label className={`text-[11px] font-extrabold ${t.textM}`}>轉出外幣（從儲備扣除）</label>
            {fromSummary && (
              <span className="hl-num text-[10px] font-bold text-[#0EA5E9] whitespace-nowrap">
                持有{' '}
                {maskAmount(
                  fromSummary.holding.toLocaleString(undefined, { maximumFractionDigits: 2 }),
                  isPrivacy
                )}{' '}
                {fromCode}
              </span>
            )}
          </div>
          <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
            {reserveEntries.map(([code, entry]) => {
              const active = fromCode === code;
              const isEmpty = entry.summary.holding <= 0;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSelectFrom(code)}
                  className={`shrink-0 px-2.5 py-2 rounded-xl border flex items-center gap-2 transition-all active:scale-95 ${
                    active
                      ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-sm`
                      : `${t.cardInner} ${t.border} ${t.text} ${isEmpty ? 'opacity-60' : ''}`
                  }`}
                >
                  <img
                    src={getFlagUrl(code)}
                    alt={code}
                    className="w-5 h-5 rounded-full object-cover ring-1 ring-black/10 shrink-0"
                  />
                  <div className="text-left leading-tight">
                    <span className="text-[11px] font-black block">{code}</span>
                    <span className={`hl-num text-[9.5px] font-bold block ${active ? 'opacity-90' : t.textM}`}>
                      {maskAmount(
                        entry.summary.holding.toLocaleString(undefined, { maximumFractionDigits: 2 }),
                        isPrivacy
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 方向提示與互換按鈕 */}
        <div className="flex items-center justify-between gap-2 px-1">
          <span className={`text-[11px] font-black ${t.text} truncate`}>
            {fromCode || '—'} → {toCode || '請選擇目標幣別'}
          </span>
          <button
            type="button"
            disabled={!canFlip}
            onClick={handleFlipDirection}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-black flex items-center gap-1 transition-all active:scale-95 disabled:opacity-35 ${
              canFlip
                ? `hl-accent-pill ${t.primaryText}`
                : `${t.cardInner} border ${t.border} ${t.textM}`
            }`}
          >
            <ArrowRightLeft className="w-3 h-3" /> 互換方向
          </button>
        </div>

        {/* 換入外幣（目標儲備） */}
        <div className="space-y-1.5">
          <label className={`text-[11px] font-extrabold ${t.textM} px-1 block`}>
            換入外幣（尚未建立將自動建立）
          </label>
          <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
            {targetChips.map(({ code, exists }) => {
              const active = toCode === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSelectTo(code)}
                  className={`shrink-0 px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all active:scale-95 ${
                    active
                      ? 'bg-[#0EA5E9] text-white border-transparent shadow-sm'
                      : exists
                        ? 'border-[#0EA5E9]/35 bg-[#0EA5E9]/[0.08] text-[#0EA5E9]'
                        : `${t.cardInner} ${t.border} ${t.text}`
                  }`}
                >
                  <img
                    src={getFlagUrl(code)}
                    alt={code}
                    className="w-4 h-4 rounded-full object-cover ring-1 ring-black/10 shrink-0"
                  />
                  <span className="text-[11px] font-black">{code}</span>
                  {exists && !active && (
                    <span className="text-[9px] font-bold opacity-80">已持有</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex gap-1.5">
            <input
              value={customToInput}
              onChange={(e) => setCustomToInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleApplyCustomTo()}
              placeholder="其他幣別（如 EGP、泰銖）"
              className={`flex-1 min-w-0 px-3 py-2 rounded-xl text-xs font-bold border ${t.border} ${t.cardInner} ${t.text} outline-none focus:ring-1 ${t.ring}`}
            />
            <button
              type="button"
              onClick={handleApplyCustomTo}
              className={`shrink-0 px-3 py-2 rounded-xl text-[11px] font-black border ${t.border} ${t.cardInner} ${t.text} hover:brightness-95 active:scale-95 transition-all`}
            >
              選用
            </button>
          </div>
        </div>

        {/* 3 向連動金額／交叉匯率輸入 */}
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1 px-0.5">
              <label className={`text-[10px] font-bold ${t.textM} truncate`}>
                轉出 {fromCode || ''}
              </label>
              {fromSummary && fromSummary.holding > 0 && (
                <button
                  type="button"
                  onClick={() => handleFromAmtChange(String(fromSummary.holding))}
                  className="text-[9px] font-black text-[#0EA5E9] hover:underline shrink-0"
                >
                  全部
                </button>
              )}
            </div>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="0"
              value={fromAmt}
              onChange={(e) => handleFromAmtChange(e.target.value)}
              className={`w-full min-w-0 p-2.5 rounded-xl text-xs font-black hl-num border ${
                isInsufficient ? 'border-rose-500 text-rose-500' : `${t.border} ${t.text}`
              } ${t.cardInner} outline-none focus:ring-1 ${t.ring}`}
            />
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-1 px-0.5">
              <label className={`text-[10px] font-bold ${t.textM} truncate`}>
                匯率 1:X
              </label>
              {fromCode && toCode && fromCode !== toCode && (
                <button
                  type="button"
                  disabled={isFetchingRate}
                  onClick={() => handleFetchLiveCrossRate(fromCode, toCode)}
                  className="text-[9px] font-black text-[#0EA5E9] hover:underline shrink-0 disabled:opacity-50"
                >
                  {isFetchingRate ? '查詢…' : '即時'}
                </button>
              )}
            </div>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.0001"
              placeholder="1:X"
              value={crossRate}
              onChange={(e) => handleCrossRateChange(e.target.value)}
              className={`w-full min-w-0 p-2.5 rounded-xl text-xs font-black hl-num border ${t.border} ${t.cardInner} text-[#0EA5E9] outline-none focus:ring-1 ${t.ring}`}
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label className={`text-[10px] font-bold ${t.textM} px-0.5 block truncate`}>
              換入 {toCode || ''}
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="0"
              value={toAmt}
              onChange={(e) => handleToAmtChange(e.target.value)}
              className={`w-full min-w-0 p-2.5 rounded-xl text-xs font-black hl-num border ${t.border} ${t.cardInner} ${t.text} outline-none focus:ring-1 ${t.ring}`}
            />
          </div>
        </div>

        <p className={`text-[10px] font-bold ${t.textM} px-1 leading-relaxed`}>
          <Sparkles className="w-3 h-3 inline mr-1 text-[#0EA5E9]" />
          任填兩欄自動算第三欄：只記得用多少換多少直接填「轉出」與「換入」即可
        </p>

        {/* 即時成本移轉與餘額預覽卡 */}
        {fromNum > 0 && toNum > 0 && fromCode && toCode && fromCode !== toCode && (
          <div
            className={`p-3 rounded-2xl border space-y-1.5 text-[11px] font-bold ${
              isInsufficient
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                : 'border-[#0EA5E9]/30 bg-[#0EA5E9]/[0.07]'
            }`}
          >
            {isInsufficient ? (
              <p className="flex items-center gap-1.5 font-black">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                轉出金額超過 {fromCode} 目前持有（
                {maskAmount(
                  fromSummary.holding.toLocaleString(undefined, { maximumFractionDigits: 2 }),
                  isPrivacy
                )}
                ）
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className={t.textM}>轉出後 {fromCode}</span>
                  <span className={`hl-num font-black ${t.text}`}>
                    {maskAmount(
                      fromSummary.holding.toLocaleString(undefined, { maximumFractionDigits: 2 }),
                      isPrivacy
                    )}{' '}
                    →{' '}
                    {maskAmount(
                      Math.max(0, remainingFrom).toLocaleString(undefined, {
                        maximumFractionDigits: 2
                      }),
                      isPrivacy
                    )}{' '}
                    {fromCode}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={t.textM}>
                    換入 {getCurrencyUnitName(toCode)}
                    {!toExists ? '（自動建立）' : ''}
                  </span>
                  <span className="hl-num font-black text-[#0EA5E9]">
                    +
                    {maskAmount(
                      toNum.toLocaleString(undefined, { maximumFractionDigits: 2 }),
                      isPrivacy
                    )}{' '}
                    {toCode}
                  </span>
                </div>
                <div className={`pt-1.5 border-t border-dashed ${t.border} text-[10.5px] ${t.textM}`}>
                  {transferredTwdCost > 0 ? (
                    <span className="hl-num">
                      移轉台幣成本{' '}
                      <strong className={`font-black ${t.text}`}>
                        {isPrivacy ? 'NT$••••' : `NT$${transferredTwdCost.toLocaleString()}`}
                      </strong>
                      （折合 1 {toCode} ≈ <strong className="text-[#0EA5E9]">{impliedToTwdRate}</strong> TWD）
                    </span>
                  ) : (
                    <span>來源為無成本自有，將以無成本移轉至 {toCode}</span>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div className={`flex items-center min-w-0 px-2.5 py-2 rounded-xl border ${t.border} ${t.cardInner}`}>
            <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5 shrink-0`} />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`w-full min-w-0 bg-transparent text-xs font-bold outline-none ${t.text}`}
            />
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="備註（如：機場換匯所）"
            className={`min-w-0 px-3 py-2 rounded-xl text-xs font-bold border ${t.border} ${t.cardInner} outline-none ${t.text}`}
          />
        </div>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className={`w-full py-3 rounded-xl font-black text-sm shadow-md active:scale-[0.98] disabled:opacity-40 transition-all flex items-center justify-center gap-1.5 ${t.primary} ${t.primaryBtnText} hover:brightness-105`}
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ArrowRightLeft className="w-4 h-4" />
          )}
          確認外幣互換
        </button>
      </div>
    );
  }
);

export default FxSwapForm;
