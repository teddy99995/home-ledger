import React, { useState, useMemo } from 'react';
import {
  Globe,
  Loader2,
  Plus,
  Trash2,
  List,
  Repeat,
  ArchiveRestore,
  Target,
  Database,
  RefreshCw,
  Check,
  Link2
} from 'lucide-react';
import { DEFAULT_SETTINGS, THEME_PALETTES, resolveCurrencyCode } from '../../config/constants';
import { calcFxReserveSummary } from '../../utils/formatters';
import { fetchTwdRate, fetchTwdRatesBatch } from '../../services/fx';
import { ToggleSwitch } from '../common/UI';

const SettingsForm = React.memo(
  ({
    settings,
    fxReserves = [],
    allTxs = [],
    onOpenFxReserve,
    onSave,
    onRecurring,
    onCategories,
    onCategoryBudgets,
    onBackup,
    onTrash,
    onPreviewTheme,
    onPreviewFontSize,
    showToast,
    autoUpdate,
    t
  }) => {
    const [s, setS] = useState(() => ({
      ...DEFAULT_SETTINGS,
      ...settings
    }));
    const [newCurr, setNewCurr] = useState('');
    const [isFetchingRate, setIsFetchingRate] = useState(false);
    const [isRefreshingAll, setIsRefreshingAll] = useState(false);
    const [expandedCurr, setExpandedCurr] = useState(null);
    const [batchDraft, setBatchDraft] = useState({ foreignAmt: '', rate: '', twdAmt: '' });
    const isDark = Boolean(t.isDark);

    const reserveMap = useMemo(() => {
      const map = new Map();
      (fxReserves || []).forEach((r) => {
        const code = String(r?.code || r?.id || '').trim().toUpperCase();
        if (!code) return;
        map.set(code, { reserve: r, summary: calcFxReserveSummary(r, allTxs) });
      });
      return map;
    }, [fxReserves, allTxs]);

    const POPULAR_CURRENCIES = [
      { code: 'JPY', label: '🇯🇵 日圓' },
      { code: 'KRW', label: '🇰🇷 韓元' },
      { code: 'USD', label: '🇺🇸 美元' },
      { code: 'EUR', label: '🇪🇺 歐元' },
      { code: 'THB', label: '🇹🇭 泰銖' },
      { code: 'HKD', label: '🇭🇰 港幣' },
      { code: 'VND', label: '🇻🇳 越南盾' },
      { code: 'SGD', label: '🇸🇬 新幣' }
    ];

    const recalcCurrencyFromExchanges = (currObj, nextExchanges) => {
      if (!nextExchanges || nextExchanges.length === 0) {
        return { ...currObj, exchanges: [] };
      }
      const totalForeign = nextExchanges.reduce((sum, ex) => sum + (Number(ex.foreignAmt) || 0), 0);
      const totalTwd = nextExchanges.reduce((sum, ex) => sum + (Number(ex.twdAmt) || 0), 0);
      const weightedRate = totalForeign > 0 ? Number((totalTwd / totalForeign).toFixed(4)) : currObj.rate;
      return {
        ...currObj,
        exchanges: nextExchanges,
        cashBudget: Number(totalForeign.toFixed(2)),
        rate: weightedRate
      };
    };

    const handleAddExchangeBatch = (code) => {
      const fAmt = Number(batchDraft.foreignAmt);
      let r = Number(batchDraft.rate);
      let twd = Number(batchDraft.twdAmt);
      if (!fAmt || fAmt <= 0) return;
      if ((!twd || twd <= 0) && r > 0) {
        twd = Math.round(fAmt * r);
      } else if ((!r || r <= 0) && twd > 0) {
        r = Number((twd / fAmt).toFixed(4));
      }
      if (!r || r <= 0 || !twd || twd <= 0) return;

      const todayStr = new Date().toISOString().slice(0, 10);
      const newBatch = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        foreignAmt: fAmt,
        rate: Number(r.toFixed(4)),
        twdAmt: Math.round(twd),
        date: todayStr
      };

      setS((prev) => ({
        ...prev,
        travelCurrencies: (prev.travelCurrencies || []).map((c) => {
          if (c.code !== code) return c;
          return recalcCurrencyFromExchanges(c, [...(c.exchanges || []), newBatch]);
        })
      }));
      setBatchDraft({ foreignAmt: '', rate: String(r), twdAmt: '' });
    };

    const handleDeleteExchangeBatch = (code, batchId) => {
      setS((prev) => ({
        ...prev,
        travelCurrencies: (prev.travelCurrencies || []).map((c) => {
          if (c.code !== code) return c;
          const nextList = (c.exchanges || []).filter((ex) => ex.id !== batchId);
          return recalcCurrencyFromExchanges(c, nextList);
        })
      }));
    };

    const handleAddCurrency = async (customCode) => {
      const raw = typeof customCode === 'string' ? customCode : newCurr;
      const targetCurrency = resolveCurrencyCode(raw);
      if (!targetCurrency) return;
      if (!/^[A-Z]{3}$/.test(targetCurrency)) {
        showToast?.('找不到該幣別，請輸入標準三碼（如 JPY、USD）', 'error');
        return;
      }
      if ((s.travelCurrencies || []).some((c) => c.code === targetCurrency)) {
        if (typeof customCode !== 'string') setNewCurr('');
        return;
      }
      setIsFetchingRate(true);
      try {
        const rate = await fetchTwdRate(targetCurrency);
        if (rate) {
          setS((prev) => ({
            ...prev,
            travelCurrencies: [
              ...(prev.travelCurrencies || []),
              { code: targetCurrency, rate }
            ]
          }));
          if (typeof customCode !== 'string') setNewCurr('');
          showToast?.(`已加入 ${targetCurrency} 即時匯率`);
        } else {
          showToast?.('找不到該幣別或取得匯率失敗，請輸入標準三碼（如 JPY、USD）', 'error');
        }
      } finally {
        setIsFetchingRate(false);
      }
    };

    const handleRefreshAllRates = async () => {
      const list = s.travelCurrencies || [];
      if (list.length === 0 || isRefreshingAll) return;
      setIsRefreshingAll(true);
      try {
        const codesToFetch = list
          .filter((item) => {
            if (reserveMap.has(String(item.code || '').toUpperCase())) return false;
            if (item.exchanges && item.exchanges.length > 0) return false;
            return true;
          })
          .map((item) => item.code);

        const fresh = await fetchTwdRatesBatch(codesToFetch, { forceRefresh: true });
        const rateMap = new Map(fresh.map((f) => [f.code, f.rate]));

        const updated = list.map((item) => {
          const code = String(item.code || '').toUpperCase();
          return rateMap.has(code) ? { ...item, rate: rateMap.get(code) } : item;
        });
        setS((prev) => ({ ...prev, travelCurrencies: updated }));
      } finally {
        setIsRefreshingAll(false);
      }
    };

    const handleRemoveCurrency = (code) =>
      setS((prev) => ({
        ...prev,
        travelCurrencies: (prev.travelCurrencies || []).filter((x) => x.code !== code)
      }));

    return (
      <div className="space-y-5 pb-12 pt-2">
        {/* 群組 1：系統與預算核心 */}
        <div className="space-y-2">
          <p className={`text-[11px] font-extrabold tracking-widest uppercase ${t.textM} px-2`}>外觀與預算核心</p>
          <div className={`hl-card rounded-[1.65rem] border ${t.border} ${t.cardInner} overflow-hidden flex flex-col`}>
            <div className={`px-4 py-3.5 border-b ${t.border} space-y-2.5`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`font-bold text-sm ${t.text}`}>精品主題色盤</span>
                {((s.themePalette || 'milktea') !== (settings.themePalette || 'milktea') ||
                  (s.uiFontSize || 'md') !== (settings.uiFontSize || 'md')) && (
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full hl-accent-pill ${t.primaryText}`}>
                    即時預覽中 · 記得儲存
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {THEME_PALETTES.map((pal) => {
                  const active = (s.themePalette || 'milktea') === pal.id;
                  const dotColor = isDark ? pal.darkDot : pal.lightDot;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => {
                        setS({ ...s, themePalette: pal.id });
                        if (onPreviewTheme) onPreviewTheme(pal.id);
                      }}
                      className={`px-3 py-2 rounded-xl border flex items-center gap-2 transition-all active:scale-95 ${
                        active
                          ? `border-transparent ${t.primary} ${t.primaryBtnText} shadow-sm`
                          : `${t.border} ${t.bg} ${t.text} hover:opacity-90`
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full shrink-0 ring-2 ring-white/80 shadow-sm"
                        style={{ backgroundColor: dotColor }}
                      />
                      <span className="text-xs font-extrabold truncate">{pal.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`px-4 py-3.5 flex justify-between items-center border-b ${t.border}`}>
              <span className={`font-bold text-sm ${t.text}`}>系統字體大小</span>
              <div className={`flex p-0.5 rounded-xl border ${t.border} ${t.bg}`}>
                {['sm:小', 'md:標準', 'lg:大'].map((size) => {
                  const [k, l] = size.split(':');
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setS({ ...s, uiFontSize: k });
                        if (onPreviewFontSize) onPreviewFontSize(k);
                      }}
                      className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-all ${
                        s.uiFontSize === k ? `${t.cardInner} shadow-sm ${t.primaryText}` : t.textM
                      }`}
                    >
                      {l}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`px-4 py-3.5 flex justify-between items-center border-b ${t.border}`}>
              <span className={`font-bold text-sm ${t.text}`}>家庭總預算</span>
              <div className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border ${t.border} ${t.bg}`}>
                <span className={`font-bold text-xs ${t.textM}`}>$</span>
                <input
                  type="number"
                  value={s.monthlyBudget}
                  onChange={(e) => setS({ ...s, monthlyBudget: Number(e.target.value) })}
                  className={`w-24 text-right bg-transparent font-black text-base outline-none ${t.primaryText}`}
                />
              </div>
            </div>

            <div className="px-4 py-3.5 flex justify-between items-center">
              <span className={`font-bold text-sm ${t.text}`}>預算結轉機制</span>
              <ToggleSwitch
                checked={s.enableRollover}
                onChange={(val) => setS({ ...s, enableRollover: val })}
                isDark={isDark}
                activeClass="bg-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* 群組 2：旅行模式 */}
        <div className="space-y-2">
          <p className={`text-[11px] font-extrabold tracking-widest uppercase ${t.textM} px-2`}>旅遊與外幣錢包</p>
          <div className={`hl-card rounded-[1.65rem] border ${t.border} ${t.cardInner} overflow-hidden flex flex-col transition-all`}>
          <div className="px-4 py-3 flex justify-between items-center">
            <span
              className={`font-bold text-sm flex items-center gap-2 ${
                s.travelMode ? 'text-[#0EA5E9]' : t.text
              }`}
            >
              <Globe className="w-4 h-4" /> 多點旅行模式
            </span>
            <ToggleSwitch
              checked={s.travelMode}
              onChange={(val) => {
                if (val) {
                  const existing = s.travelCurrencies || [];
                  if (existing.length === 0 && (fxReserves || []).length > 0) {
                    const usable = (fxReserves || [])
                      .map((r) => ({
                        code: String(r.code || r.id || '').trim().toUpperCase(),
                        summary: calcFxReserveSummary(r, allTxs)
                      }))
                      .filter((x) => x.code && x.summary.holding > 0);
                    if (usable.length > 0) {
                      setS((prev) => ({
                        ...prev,
                        travelMode: true,
                        travelCurrencies: usable.map(({ code, summary }) => ({
                          code,
                          rate: summary.avgRate || summary.marketRate || 1,
                          cashBudget: summary.holding,
                          exchanges: []
                        }))
                      }));
                      showToast?.('已自動連結外幣儲備至旅行模式');
                      return;
                    }
                  }
                }
                setS((prev) => ({ ...prev, travelMode: val }));
              }}
              isDark={isDark}
              activeClass="bg-[#0EA5E9]"
            />
          </div>
          {s.travelMode && (
            <div className="px-4 pb-4 pt-2 bg-black/5 dark:bg-white/5 space-y-3">
              {/* 旅程名稱與旅程總預算 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={s.travelTitle || ''}
                  onChange={(e) => setS({ ...s, travelTitle: e.target.value })}
                  placeholder="旅程名稱 (如：東京五日遊)"
                  className={`p-2.5 rounded-lg text-xs font-bold border ${t.border} ${t.cardInner} outline-none`}
                />
                <div className={`flex items-center px-2.5 py-2 rounded-lg border ${t.border} ${t.cardInner}`}>
                  <span className={`text-[11px] font-bold ${t.textM} shrink-0 mr-1.5`}>旅程預算 $</span>
                  <input
                    type="number"
                    min="0"
                    value={s.travelBudget || ''}
                    onChange={(e) => setS({ ...s, travelBudget: Number(e.target.value) || 0 })}
                    placeholder="0 (不限)"
                    className="w-full text-right bg-transparent text-xs font-black text-[#0EA5E9] outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="date"
                  value={s.travelStartDate || ''}
                  onChange={(e) => setS({ ...s, travelStartDate: e.target.value })}
                  className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`}
                />
                <span className={`self-center text-xs font-bold ${t.textM}`}>至</span>
                <input
                  type="date"
                  value={s.travelEndDate || ''}
                  onChange={(e) => setS({ ...s, travelEndDate: e.target.value })}
                  className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`}
                />
              </div>

              {/* 熱門幣別快速加入 */}
              <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                {POPULAR_CURRENCIES.map((pc) => {
                  const exists = (s.travelCurrencies || []).some((c) => c.code === pc.code);
                  return (
                    <button
                      key={pc.code}
                      type="button"
                      disabled={exists || isFetchingRate}
                      onClick={() => handleAddCurrency(pc.code)}
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all active:scale-95 ${
                        exists
                          ? 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#0EA5E9] opacity-60'
                          : `${t.border} ${t.cardInner} ${t.text} hover:border-[#0EA5E9]`
                      }`}
                    >
                      {pc.label} {exists ? '✓' : '+'}
                    </button>
                  );
                })}
              </div>

              {/* 從外幣儲備快速帶入 */}
              {(() => {
                const usableReserves = (fxReserves || [])
                  .map((r) => ({ code: String(r.code || r.id || '').trim().toUpperCase(), summary: calcFxReserveSummary(r, allTxs) }))
                  .filter((x) => x.code && x.summary.holding > 0);
                if (usableReserves.length === 0) return null;
                return (
                  <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                    <span className={`shrink-0 text-[10px] font-extrabold ${t.textM}`}>從儲備帶入</span>
                    {usableReserves.map(({ code, summary }) => {
                      const alreadyLinked = (s.travelCurrencies || []).some(
                        (c) => String(c.code || '').toUpperCase() === code
                      );
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            const rate = summary.avgRate || summary.marketRate || 1;
                            setS((prev) => {
                              const list = prev.travelCurrencies || [];
                              const exists = list.some((c) => String(c.code || '').toUpperCase() === code);
                              const nextItem = {
                                code,
                                rate,
                                cashBudget: summary.holding,
                                exchanges: []
                              };
                              return {
                                ...prev,
                                travelCurrencies: exists
                                  ? list.map((c) =>
                                      String(c.code || '').toUpperCase() === code ? { ...c, ...nextItem } : c
                                    )
                                  : [...list, nextItem]
                              };
                            });
                            showToast?.(
                              `已連結外幣儲備 ${code}（均價 ${rate} / 剩餘 ${summary.holding.toLocaleString()}）`
                            );
                          }}
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border active:scale-95 transition-all ${
                            alreadyLinked
                              ? 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#0EA5E9]'
                              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {code} · {summary.holding.toLocaleString()} {alreadyLinked ? '✓' : ''}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}

              <div className="flex gap-2">
                <input
                  value={newCurr}
                  onChange={(e) => setNewCurr(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddCurrency();
                  }}
                  className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`}
                  placeholder="輸入國家或幣別 (如 JPY, USD)..."
                />
                <button
                  onClick={() => handleAddCurrency()}
                  disabled={!newCurr || isFetchingRate}
                  className="px-3 rounded-lg text-xs font-bold text-white bg-[#0EA5E9] active:scale-95 transition-all disabled:opacity-50"
                >
                  {isFetchingRate ? <Loader2 className="animate-spin w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
              </div>

              {(s.travelCurrencies || []).length > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center pt-1">
                    <span className={`text-[11px] font-bold ${t.textM}`}>已加入外幣與換匯成本</span>
                    <button
                      type="button"
                      onClick={handleRefreshAllRates}
                      disabled={isRefreshingAll}
                      className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#0EA5E9]/15 text-[#0EA5E9] hover:bg-[#0EA5E9]/25 active:scale-95 transition-all disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isRefreshingAll ? 'animate-spin' : ''}`} />
                      {isRefreshingAll ? '更新中...' : '更新即時匯率'}
                    </button>
                  </div>
                  {(s.travelCurrencies || []).map((c) => {
                    const linkedEntry = reserveMap.get(String(c.code || '').toUpperCase());
                    if (linkedEntry) {
                      const rs = linkedEntry.summary;
                      const effectiveRate = rs.avgRate || rs.marketRate || c.rate;
                      return (
                        <div
                          key={c.code}
                          className={`p-3 rounded-xl border border-[#0EA5E9]/30 ${t.cardInner} shadow-sm space-y-2`}
                        >
                          <div className="flex justify-between items-center gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                              <span className={`font-black text-xs ${t.text}`}>{c.code}</span>
                              <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-[#0EA5E9]/15 text-[#0EA5E9]">
                                <Link2 className="w-3 h-3" /> 已連動外幣儲備
                              </span>
                              {rs.isOverdrawn && (
                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-500">
                                  不足
                                </span>
                              )}
                            </div>
                            <Trash2
                              onClick={() => handleRemoveCurrency(c.code)}
                              className="w-3.5 h-3.5 text-stone-400 hover:text-red-500 cursor-pointer shrink-0"
                              title="從旅行清單移除（不刪除外幣儲備）"
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-dashed border-stone-200 dark:border-white/10">
                            <div className="space-y-0.5 min-w-0">
                              <p className={`text-xs font-black ${rs.isOverdrawn ? 'text-rose-500' : t.text}`}>
                                剩餘 {rs.isOverdrawn ? '−' : ''}
                                {Math.abs(rs.holding).toLocaleString(undefined, { maximumFractionDigits: 2 })} {c.code}
                                <span className={`text-[10px] font-bold ${t.textM} ml-1.5`}>
                                  均價 {effectiveRate}
                                </span>
                              </p>
                              {rs.txSpendCount > 0 && (
                                <p className={`text-[10px] font-bold ${t.textM}`}>
                                  已自動扣除消費 {rs.spentFromTx.toLocaleString(undefined, { maximumFractionDigits: 2 })} {c.code}（{rs.txSpendCount} 筆）
                                </p>
                              )}
                            </div>
                            {onOpenFxReserve && (
                              <button
                                type="button"
                                onClick={() => onOpenFxReserve(c.code)}
                                className="shrink-0 text-[10px] font-black px-2.5 py-1.5 rounded-lg bg-[#0EA5E9]/10 text-[#0EA5E9] hover:bg-[#0EA5E9]/20 active:scale-95 transition-all"
                              >
                                管理儲備 / 加記換匯
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }

                    const batches = c.exchanges || [];
                    const hasBatches = batches.length > 0;
                    const totalTwdCost = batches.reduce((sum, ex) => sum + (Number(ex.twdAmt) || 0), 0);
                    const isExpanded = expandedCurr === c.code;
                    return (
                      <div
                        key={c.code}
                        className={`p-3 rounded-xl border ${t.border} ${t.cardInner} shadow-sm space-y-2`}
                      >
                        <div className="flex justify-between items-center gap-2">
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={`font-black text-xs ${t.text}`}>{c.code}</span>
                            {hasBatches && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                                {batches.length} 批均價
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 flex-1 justify-end">
                            <span className={`text-[10px] font-bold ${t.textM}`}>
                              {hasBatches ? '加權匯率' : '匯率'}
                            </span>
                            <input
                              type="number"
                              step="0.0001"
                              value={c.rate}
                              disabled={hasBatches}
                              onChange={(e) =>
                                setS({
                                  ...s,
                                  travelCurrencies: s.travelCurrencies.map((x) =>
                                    x.code === c.code ? { ...x, rate: Number(e.target.value) } : x
                                  )
                                })
                              }
                              className={`w-20 bg-transparent text-xs font-bold text-center border-b ${t.border} outline-none text-[#0EA5E9] disabled:opacity-80`}
                            />
                          </div>
                          <Trash2
                            onClick={() => handleRemoveCurrency(c.code)}
                            className="w-3.5 h-3.5 text-stone-400 hover:text-red-500 cursor-pointer shrink-0"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-dashed border-stone-200 dark:border-white/10">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`text-[10px] font-bold ${t.textM} shrink-0`}>
                              已換現金
                            </span>
                            {hasBatches ? (
                              <span className={`text-xs font-black ${t.text} truncate`}>
                                {Number(c.cashBudget || 0).toLocaleString()} {c.code}
                                <span className={`text-[10px] font-bold ${t.textM} ml-1`}>
                                  (NT${totalTwdCost.toLocaleString()})
                                </span>
                              </span>
                            ) : (
                              <input
                                type="number"
                                min="0"
                                value={c.cashBudget || ''}
                                placeholder="選填或分批記"
                                onChange={(e) =>
                                  setS({
                                    ...s,
                                    travelCurrencies: s.travelCurrencies.map((x) =>
                                      x.code === c.code ? { ...x, cashBudget: Number(e.target.value) || 0 } : x
                                    )
                                  })
                                }
                                className={`w-28 bg-transparent text-xs font-bold outline-none ${t.text}`}
                              />
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (isExpanded) {
                                setExpandedCurr(null);
                              } else {
                                setExpandedCurr(c.code);
                                setBatchDraft({ foreignAmt: '', rate: String(c.rate || ''), twdAmt: '' });
                              }
                            }}
                            className="shrink-0 text-[10px] font-bold px-2 py-1 rounded-lg bg-[#0EA5E9]/10 text-[#0EA5E9] hover:bg-[#0EA5E9]/20 active:scale-95 transition-all"
                          >
                            {isExpanded ? '收合分批' : hasBatches ? `分批明細 (${batches.length})` : '+ 分批換匯'}
                          </button>
                        </div>

                        {/* 分批換匯管理區 */}
                        {isExpanded && (
                          <div className={`p-2.5 rounded-xl ${t.bg} border ${t.border} space-y-2`}>
                            {batches.length > 0 && (
                              <div className="space-y-1.5">
                                {batches.map((b, idx) => (
                                  <div
                                    key={b.id}
                                    className="flex items-center justify-between text-[11px] font-bold gap-2"
                                  >
                                    <span className={t.text}>
                                      #{idx + 1} {Number(b.foreignAmt).toLocaleString()} {c.code}
                                      <span className={`${t.textM} ml-1`}>
                                        @ {b.rate} (NT${Number(b.twdAmt).toLocaleString()})
                                      </span>
                                    </span>
                                    <Trash2
                                      onClick={() => handleDeleteExchangeBatch(c.code, b.id)}
                                      className="w-3.5 h-3.5 text-stone-400 hover:text-rose-500 cursor-pointer shrink-0"
                                    />
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="grid grid-cols-3 gap-1.5 pt-1">
                              <input
                                type="number"
                                min="0"
                                placeholder={`換入 ${c.code}`}
                                value={batchDraft.foreignAmt}
                                onChange={(e) => {
                                  const fVal = e.target.value;
                                  const rNum = Number(batchDraft.rate);
                                  const nextTwd = fVal && rNum > 0 ? String(Math.round(Number(fVal) * rNum)) : batchDraft.twdAmt;
                                  setBatchDraft({ ...batchDraft, foreignAmt: fVal, twdAmt: nextTwd });
                                }}
                                className={`p-1.5 rounded-lg text-[11px] font-bold border ${t.border} ${t.cardInner} outline-none`}
                              />
                              <input
                                type="number"
                                step="0.0001"
                                placeholder="成交匯率"
                                value={batchDraft.rate}
                                onChange={(e) => {
                                  const rVal = e.target.value;
                                  const fNum = Number(batchDraft.foreignAmt);
                                  const nextTwd = fNum > 0 && Number(rVal) > 0 ? String(Math.round(fNum * Number(rVal))) : batchDraft.twdAmt;
                                  setBatchDraft({ ...batchDraft, rate: rVal, twdAmt: nextTwd });
                                }}
                                className={`p-1.5 rounded-lg text-[11px] font-bold border ${t.border} ${t.cardInner} outline-none text-[#0EA5E9]`}
                              />
                              <input
                                type="number"
                                min="0"
                                placeholder="台幣成本"
                                value={batchDraft.twdAmt}
                                onChange={(e) => {
                                  const tVal = e.target.value;
                                  const fNum = Number(batchDraft.foreignAmt);
                                  const nextRate = fNum > 0 && Number(tVal) > 0 ? String(Number((Number(tVal) / fNum).toFixed(4))) : batchDraft.rate;
                                  setBatchDraft({ ...batchDraft, twdAmt: tVal, rate: nextRate });
                                }}
                                className={`p-1.5 rounded-lg text-[11px] font-bold border ${t.border} ${t.cardInner} outline-none`}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddExchangeBatch(c.code)}
                              disabled={!batchDraft.foreignAmt || (!batchDraft.rate && !batchDraft.twdAmt)}
                              className="w-full py-1.5 rounded-lg text-[11px] font-bold text-white bg-[#0EA5E9] active:scale-95 transition-all disabled:opacity-40"
                            >
                              + 新增這批換匯（自動重算加權平均匯率）
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => onSave(s)}
                className="w-full py-3 rounded-xl font-black text-sm text-white bg-[#0EA5E9] hover:brightness-110 active:scale-[0.98] transition-all shadow-md flex items-center justify-center gap-1.5 mt-1"
              >
                <Check className="w-4 h-4" />
                確認並儲存旅行設定
              </button>
            </div>
          )}
          </div>
        </div>

        {/* 群組 3：推播防護網 (升級：可自訂大額門檻與提前提醒天數) */}
        <div className="space-y-2">
          <p className={`text-[11px] font-extrabold tracking-widest uppercase ${t.textM} px-2`}>智慧通知防護</p>
          <div className={`hl-card rounded-[1.65rem] border ${t.border} ${t.cardInner} overflow-hidden flex flex-col`}>
            <div className={`px-4 py-3.5 flex justify-between items-center border-b ${t.border}`}>
              <div className="flex items-center gap-2">
                <span className={`font-bold text-sm ${t.text}`}>大額消費防護</span>
                <div className={`flex items-center px-2.5 py-1 rounded-xl border ${t.border} ${t.bg}`}>
                  <span className={`text-xs font-bold ${t.textM}`}>$</span>
                  <input
                    type="number"
                    value={s.largeExpenseThreshold}
                    onChange={(e) => setS({ ...s, largeExpenseThreshold: Number(e.target.value) })}
                    className="w-16 text-right bg-transparent font-black text-xs text-rose-500 outline-none"
                  />
                </div>
              </div>
              <ToggleSwitch
                checked={s.notifyLargeExpense}
                onChange={(val) => setS({ ...s, notifyLargeExpense: val })}
                isDark={isDark}
                activeClass="bg-rose-500"
              />
            </div>
            <div className={`px-4 py-3.5 flex justify-between items-center border-b ${t.border}`}>
              <span className={`font-bold text-sm ${t.text}`}>帳單與存錢到期提醒</span>
              <ToggleSwitch
                checked={s.notifyBillDue}
                onChange={(val) => setS({ ...s, notifyBillDue: val, notifyEvents: val })}
                isDark={isDark}
                activeClass="bg-indigo-500"
              />
            </div>
            <div className="px-4 py-3.5 flex justify-between items-center">
              <span className={`font-bold text-sm ${t.text}`}>提前提醒天數</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="1"
                  max="14"
                  value={s.notifyAdvanceDays || 3}
                  onChange={(e) => setS({ ...s, notifyAdvanceDays: Math.max(1, Number(e.target.value)) })}
                  className={`w-12 text-center py-1 rounded-xl border ${t.border} ${t.bg} font-black text-sm outline-none`}
                />
                <span className={`text-xs font-bold ${t.textM}`}>天前</span>
              </div>
            </div>
          </div>
        </div>

        {/* 快捷管理按鈕區 (升級為 5 大功能) */}
        <div className="space-y-2">
          <p className={`text-[11px] font-extrabold tracking-widest uppercase ${t.textM} px-2`}>資料與管理工具</p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
            {[
              { label: '分類', onClick: onCategories, Icon: List, tint: 'bg-indigo-500/15 text-indigo-500' },
              { label: '分類預算', onClick: onCategoryBudgets, Icon: Target, tint: 'bg-rose-500/15 text-rose-500' },
              { label: '週期', onClick: onRecurring, Icon: Repeat, tint: 'bg-emerald-500/15 text-emerald-500' },
              { label: '備份匯入', onClick: onBackup, Icon: Database, tint: 'bg-sky-500/15 text-sky-500' },
              { label: '垃圾桶', onClick: onTrash, Icon: ArchiveRestore, tint: 'bg-amber-500/15 text-amber-500' }
            ].map(({ label, onClick, Icon, tint }) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                className={`hl-card py-3.5 px-2 rounded-2xl border ${t.border} ${t.cardInner} font-extrabold text-[11px] flex flex-col items-center gap-2 active:scale-95 hover:-translate-y-0.5 transition-all`}
              >
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${tint}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 系統版本與自動更新狀態 */}
        {autoUpdate && (
          <div className={`hl-card rounded-[1.65rem] border ${t.border} ${t.cardInner} p-4 space-y-3`}>
            <div className="flex justify-between items-center">
              <div>
                <p className={`font-extrabold text-sm ${t.text} flex items-center gap-1.5`}>
                  <RefreshCw className={`w-4 h-4 text-sky-500 ${autoUpdate.isChecking ? 'animate-spin' : ''}`} />
                  系統自動更新
                </p>
                <p className={`text-[11px] font-bold ${t.textM} mt-0.5`}>
                  目前版本：{autoUpdate.currentBuildId}
                  {autoUpdate.lastCheckedAt
                    ? ` · 上次檢查 ${autoUpdate.lastCheckedAt.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                </p>
              </div>
              {autoUpdate.hasPendingUpdate && (
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-500">
                  有新版本
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={autoUpdate.isChecking}
                onClick={() => autoUpdate.checkForUpdates({ manual: true })}
                className={`py-2.5 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all disabled:opacity-50`}
              >
                {autoUpdate.isChecking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-sky-500" />
                )}
                檢查更新
              </button>
              <button
                type="button"
                onClick={() => autoUpdate.applyUpdate()}
                className="py-2.5 rounded-xl bg-sky-500/10 text-sky-500 border border-sky-500/20 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all hover:bg-sky-500/20"
              >
                {autoUpdate.hasPendingUpdate ? '立即套用新版' : '強制清除快取更新'}
              </button>
            </div>
          </div>
        )}

        <button
          onClick={() => onSave(s)}
          className={`w-full py-4 rounded-[1.35rem] font-black text-base ${t.primaryBtnText} shadow-lg ${t.primary} active:scale-[0.98] transition-all hover:brightness-105`}
        >
          儲存設定
        </button>
      </div>
    );
  }
);

export default SettingsForm;
