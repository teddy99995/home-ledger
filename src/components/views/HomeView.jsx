import React, { useState, useMemo, useRef } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Plane,
  Home,
  Wallet,
  Mic,
  Plus,
  Search,
  Filter,
  Calendar,
  X,
  Target,
  Edit3,
  Trash2,
  CheckSquare,
  Square,
  SlidersHorizontal,
  AlertTriangle,
  Tag
} from 'lucide-react';
import { CURRENCY_COUNTRY_CODE, getCurrencyName } from '../../config/constants';
import { calcPercentChange, getLocalYYYYMMDD } from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';
import { AnimatedNumber, EmptyState } from '../common/UI';

const HomeView = React.memo(
  ({
    ui,
    updateUi,
    settings,
    data,
    activeAccounts,
    mTx,
    hStats,
    prevMonthStats,
    fourSteps,
    paginatedTx,
    totalFilteredCount,
    currentPage,
    totalPages,
    setCurrentPage,
    handleOpenTx,
    confirmDel,
    onDeleteTx,
    onBatchDelete,
    onBatchUpdateCategory,
    onBatchAddTag,
    t
  }) => {
    const [showAdvFilter, setShowAdvFilter] = useState(false);
    const [batchMode, setBatchMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [batchCat, setBatchCat] = useState('');
    const [batchTag, setBatchTag] = useState('');
    const [swipedTxId, setSwipedTxId] = useState(null);
    const touchStartRef = useRef({ x: 0, y: 0 });

    const hasActiveAdvFilter = Boolean(
      (ui.filterType && ui.filterType !== 'all') ||
        (ui.filterPayer && ui.filterPayer !== 'all') ||
        ui.filterMinAmount ||
        ui.filterMaxAmount
    );

    const hasAnyFilter = Boolean(
      hasActiveAdvFilter ||
        ui.search ||
        ui.searchDateStart ||
        ui.searchDateEnd ||
        (ui.filterTags && ui.filterTags.length > 0)
    );

    // 依日期分組並計算每日收支小計
    const groupedPaginatedTx = useMemo(() => {
      const todayDate = new Date();
      const todayStr = getLocalYYYYMMDD(todayDate);
      const yestDate = new Date(todayDate);
      yestDate.setDate(todayDate.getDate() - 1);
      const yestStr = getLocalYYYYMMDD(yestDate);

      const groups = [];
      const map = new Map();

      (paginatedTx || []).forEach((tx) => {
        const dKey = tx.date || '未知日期';
        if (!map.has(dKey)) {
          let label = dKey;
          let badge = null;
          if (/^\d{4}-\d{2}-\d{2}$/.test(dKey)) {
            const [, mm, dd] = dKey.split('-');
            const weekday = '日一二三四五六'[new Date(`${dKey}T00:00:00`).getDay()];
            label = `${Number(mm)}月${Number(dd)}日 週${weekday}`;
            if (dKey === todayStr) badge = '今天';
            else if (dKey === yestStr) badge = '昨天';
          }
          const grp = { date: dKey, label, badge, exp: 0, inc: 0, items: [] };
          map.set(dKey, grp);
          groups.push(grp);
        }
        const g = map.get(dKey);
        g.items.push(tx);
        if (tx.type === 'expense') g.exp += Number(tx.amount) || 0;
        else if (tx.type === 'income') g.inc += Number(tx.amount) || 0;
      });
      return groups;
    }, [paginatedTx]);

    // 計算分類預算進度（優先顯示已設定預算的分類）
    const categoryBudgetItems = useMemo(() => {
      const budgets = settings.categoryBudgets || {};
      return Object.entries(budgets)
        .filter(([, limit]) => Number(limit) > 0)
        .map(([catName, limit]) => {
          const spent = Number(hStats.expCat?.[catName] || 0);
          const pct = Math.round((spent / Number(limit)) * 100);
          const catObj = data.categories.expense?.find((c) => c.name === catName);
          return {
            name: catName,
            icon: catObj?.icon || '📌',
            limit: Number(limit),
            spent,
            pct
          };
        })
        .sort((a, b) => b.pct - a.pct);
    }, [settings.categoryBudgets, hStats.expCat, data.categories.expense]);

    const toggleSelectId = (id) => {
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const toggleSelectAllPage = () => {
      const pageIds = paginatedTx.map((tx) => tx.id);
      const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
      if (allSelected) {
        setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
      } else {
        setSelectedIds((prev) => [...new Set([...prev, ...pageIds])]);
      }
    };

    const exitBatchMode = () => {
      setBatchMode(false);
      setSelectedIds([]);
      setBatchCat('');
      setBatchTag('');
    };

    return (
      <div className="flex flex-col md:flex-row gap-6 animate-in fade-in duration-300">
        {/* 左欄 (控制台與預算分配) */}
        <div className="w-full md:w-[37%] lg:w-[35%] md:min-w-[290px] flex flex-col gap-5 shrink-0">
          {/* 日期標題 */}
          <div
            className={`hl-card flex justify-between items-center px-6 py-5 rounded-[2rem] border ${t.border} ${t.cardInner} relative overflow-hidden`}
          >
            <div
              className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${
                ui.isDark ? 'from-indigo-500/10' : 'from-[#E3B59B]/20'
              } to-transparent rounded-full blur-[40px] pointer-events-none`}
            />
            <button
              onClick={() => !settings.travelMode && updateUi({ modal: 'date' })}
              className={`flex items-center gap-2 font-black text-2xl ${t.text} active:scale-95 transition-all z-10`}
            >
              {settings.travelMode
                ? `${settings.travelStartDate?.substring(5) || '起'} ~ ${settings.travelEndDate?.substring(5) || '迄'}`
                : `${ui.date.getFullYear()}年${ui.date.getMonth() + 1}月`}
              {!settings.travelMode && <ChevronDown className="w-6 h-6" />}
            </button>
          </div>

          {/* 總收入與總支出（含本月 vs 上月對比；平板左欄自動直排避免數字被截斷） */}
          {(() => {
            const incMom = !settings.travelMode && prevMonthStats ? calcPercentChange(hStats.inc, prevMonthStats.inc) : null;
            const expMom = !settings.travelMode && prevMonthStats ? calcPercentChange(hStats.exp, prevMonthStats.exp) : null;
            return (
              <div className="grid grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-3 relative z-10">
                <div
                  className={`hl-card p-3.5 sm:p-4 rounded-[1.75rem] border ${
                    ui.isDark
                      ? 'border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.12] via-[#1E2230] to-[#1E2230]'
                      : 'border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-white to-white'
                  } relative overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5`}
                >
                  <div
                    className={`absolute -right-5 -bottom-5 w-24 h-24 ${
                      ui.isDark ? 'bg-emerald-500/15' : 'bg-emerald-400/15'
                    } rounded-full blur-[24px] pointer-events-none`}
                  />
                  <div className="flex items-center justify-between mb-2.5 relative z-10 gap-1">
                    <span
                      className={`text-[11px] font-extrabold tracking-wide ${
                        ui.isDark ? 'text-emerald-400/90' : 'text-emerald-700/80'
                      }`}
                    >
                      總收入
                    </span>
                    <span
                      className={`p-1.5 rounded-xl shrink-0 ${
                        ui.isDark ? 'bg-emerald-500/15 text-emerald-400' : 'bg-emerald-500/10 text-emerald-600'
                      }`}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <h2
                    className={`text-[1.25rem] sm:text-[1.45rem] md:text-[1.65rem] xl:text-[1.35rem] leading-tight font-black ${
                      ui.isDark ? 'text-emerald-400' : 'text-emerald-600'
                    } tracking-tight relative z-10 whitespace-nowrap`}
                  >
                    $<AnimatedNumber value={hStats.inc} />
                  </h2>
                  {incMom !== null && (
                    <span
                      className={`mt-2 self-start text-[10px] font-black px-2 py-0.5 rounded-full relative z-10 whitespace-nowrap ${
                        incMom >= 0 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      較上月 {incMom >= 0 ? `+${incMom}%` : `${incMom}%`}
                    </span>
                  )}
                </div>

                <div
                  className={`hl-card p-3.5 sm:p-4 rounded-[1.75rem] border ${
                    ui.isDark
                      ? 'border-rose-500/20 bg-gradient-to-br from-rose-500/[0.12] via-[#1E2230] to-[#1E2230]'
                      : 'border-rose-200/70 bg-gradient-to-br from-rose-50/90 via-white to-white'
                  } relative overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5`}
                >
                  <div
                    className={`absolute -right-5 -bottom-5 w-24 h-24 ${
                      ui.isDark ? 'bg-rose-500/15' : 'bg-rose-400/15'
                    } rounded-full blur-[24px] pointer-events-none`}
                  />
                  <div className="flex items-center justify-between mb-2.5 relative z-10 gap-1">
                    <span
                      className={`text-[11px] font-extrabold tracking-wide ${
                        ui.isDark ? 'text-rose-400/90' : 'text-rose-700/80'
                      }`}
                    >
                      總支出
                    </span>
                    <span
                      className={`p-1.5 rounded-xl shrink-0 ${
                        ui.isDark ? 'bg-rose-500/15 text-rose-400' : 'bg-rose-500/10 text-rose-500'
                      }`}
                    >
                      <TrendingDown className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <h2
                    className={`text-[1.25rem] sm:text-[1.45rem] md:text-[1.65rem] xl:text-[1.35rem] leading-tight font-black ${
                      ui.isDark ? 'text-rose-400' : 'text-rose-500'
                    } tracking-tight relative z-10 whitespace-nowrap`}
                  >
                    $<AnimatedNumber value={hStats.exp} />
                  </h2>
                  {expMom !== null && (
                    <span
                      className={`mt-2 self-start text-[10px] font-black px-2 py-0.5 rounded-full relative z-10 whitespace-nowrap ${
                        expMom <= 0 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      較上月 {expMom >= 0 ? `+${expMom}%` : `${expMom}%`}
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 實際結餘 */}
          {(() => {
            const net = hStats.inc - hStats.exp;
            const savingRate = hStats.inc > 0 ? Math.round((net / hStats.inc) * 100) : null;
            const expRatio = hStats.inc > 0 ? Math.min(100, Math.round((hStats.exp / hStats.inc) * 100)) : hStats.exp > 0 ? 100 : 0;
            return (
              <div
                className={`hl-card relative overflow-hidden px-5 py-5 rounded-[2rem] border ${t.border} ${t.cardInner}`}
              >
                <div
                  className={`absolute -top-12 -right-10 w-40 h-40 rounded-full blur-[50px] pointer-events-none ${
                    net >= 0 ? (ui.isDark ? 'bg-[#E3B59B]/15' : 'bg-[#F5A623]/15') : 'bg-rose-500/15'
                  }`}
                />
                <div className="flex items-center justify-between relative z-10 mb-1.5">
                  <span className={`text-[11px] font-extrabold tracking-wider ${t.textM}`}>實際餘額</span>
                  {savingRate !== null && (
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        savingRate >= 0 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      儲蓄率 {savingRate}%
                    </span>
                  )}
                </div>
                <h2
                  className={`relative z-10 text-[2.75rem] sm:text-[3.25rem] leading-none font-black tracking-tighter ${
                    net >= 0 ? t.text : 'text-[#F43F5E]'
                  }`}
                >
                  <span className={`text-[0.55em] align-top mr-0.5 ${t.textM}`}>$</span>
                  <AnimatedNumber value={net} />
                </h2>
                <div className="relative z-10 mt-4 space-y-1.5">
                  <div className={`w-full h-1.5 rounded-full overflow-hidden ${ui.isDark ? 'bg-white/[0.06]' : 'bg-stone-100'}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        expRatio >= 100 ? 'bg-rose-500' : expRatio >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${expRatio}%` }}
                    />
                  </div>
                  <div className={`flex justify-between text-[10px] font-bold ${t.textM}`}>
                    <span>支出佔收入 {hStats.inc > 0 ? `${Math.round((hStats.exp / hStats.inc) * 100)}%` : '—'}</span>
                    <span>{net >= 0 ? '收支健康' : '本期入不敷出'}</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 旅程專屬外幣儀表板 */}
          {settings.travelMode && (() => {
            const travelBudget = Number(settings.travelBudget) || 0;
            const travelSpent = hStats.exp || 0;
            const budgetPct = travelBudget > 0 ? Math.round((travelSpent / travelBudget) * 100) : 0;
            const budgetRemain = travelBudget - travelSpent;

            // 計算旅程天數、已過天數與剩餘天數
            let totalDays = 0;
            let elapsedDays = 1;
            let remainingDays = 0;
            if (settings.travelStartDate && settings.travelEndDate) {
              const start = new Date(`${settings.travelStartDate}T00:00:00`);
              const end = new Date(`${settings.travelEndDate}T00:00:00`);
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
                totalDays = Math.round((end - start) / 86400000) + 1;
                if (today < start) {
                  elapsedDays = 1;
                  remainingDays = totalDays;
                } else if (today > end) {
                  elapsedDays = totalDays;
                  remainingDays = 0;
                } else {
                  elapsedDays = Math.round((today - start) / 86400000) + 1;
                  remainingDays = Math.max(1, Math.round((end - today) / 86400000) + 1);
                }
              }
            }
            const dailyAvg = elapsedDays > 0 ? Math.round(travelSpent / elapsedDays) : 0;
            const safeDailyRemain =
              travelBudget > 0 && remainingDays > 0 ? Math.max(0, Math.round(budgetRemain / remainingDays)) : null;

            // 統計各幣別外幣花費，以及外幣現金 vs 台幣刷卡分流
            const fxStats = {};
            let foreignTwdTotal = 0;
            let twdCardTotal = 0;
            (mTx || []).forEach((tx) => {
              if (tx.type === 'expense') {
                if (tx.foreignCurrency?.code && tx.foreignCurrency?.amount) {
                  fxStats[tx.foreignCurrency.code] =
                    (fxStats[tx.foreignCurrency.code] || 0) + Number(tx.foreignCurrency.amount);
                  foreignTwdTotal += Number(tx.amount) || 0;
                } else if (tx.note && /\[.*? ([A-Z]{3}) ([\d.]+)\]/.test(tx.note)) {
                  const m = tx.note.match(/\[.*? ([A-Z]{3}) ([\d.]+)\]/);
                  if (m) fxStats[m[1]] = (fxStats[m[1]] || 0) + Number(m[2]);
                  foreignTwdTotal += Number(tx.amount) || 0;
                } else {
                  twdCardTotal += Number(tx.amount) || 0;
                }
              }
            });

            // 合併已設定「已換外幣現金」的幣別，讓出發前就能看到錢包餘額
            const configuredCurrencies = settings.travelCurrencies || [];
            const allCurrencyCodes = Array.from(
              new Set([
                ...configuredCurrencies.filter((c) => Number(c.cashBudget) > 0).map((c) => c.code),
                ...Object.keys(fxStats)
              ])
            );

            return (
              <div
                className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} hl-card relative overflow-hidden bg-gradient-to-br ${
                  ui.isDark ? 'from-[#0EA5E9]/10' : 'from-[#E0F2FE]'
                } to-transparent`}
              >
                <div className="flex justify-between items-center mb-4 relative z-10 gap-2">
                  <h3 className="font-extrabold text-sm flex items-center gap-2 tracking-wider text-[#0EA5E9] truncate">
                    <Plane className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {settings.travelTitle?.trim() ? `${settings.travelTitle.trim()} · 儀表板` : '旅程外幣儀表板'}
                    </span>
                  </h3>
                  <button
                    onClick={() => updateUi({ modal: 'settings' })}
                    className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#0EA5E9]/10 text-[#0EA5E9] border border-[#0EA5E9]/20 active:scale-95 transition-all"
                  >
                    旅程設定
                  </button>
                </div>

                <div className="space-y-4 relative z-10">
                  <div className="border-b border-dashed border-[#0EA5E9]/30 pb-4 space-y-3">
                    <div className="flex justify-between items-end">
                      <span className={`text-xs font-bold ${t.textM}`}>旅程總支出 (TWD)</span>
                      <span className="font-black text-3xl text-[#0EA5E9] drop-shadow-sm">
                        ${travelSpent.toLocaleString()}
                      </span>
                    </div>

                    {/* 外幣現金 vs 台幣刷卡分流 */}
                    <div className="grid grid-cols-2 gap-2">
                      <div
                        className={`px-3 py-2 rounded-xl border ${
                          ui.isDark ? 'bg-black/20 border-white/5' : 'bg-white/70 border-white/80'
                        }`}
                      >
                        <span className={`text-[10px] font-bold ${t.textM} block`}>外幣現金 (折合台幣)</span>
                        <span className="font-black text-sm text-[#0EA5E9]">${foreignTwdTotal.toLocaleString()}</span>
                      </div>
                      <div
                        className={`px-3 py-2 rounded-xl border ${
                          ui.isDark ? 'bg-black/20 border-white/5' : 'bg-white/70 border-white/80'
                        }`}
                      >
                        <span className={`text-[10px] font-bold ${t.textM} block`}>台幣 / 刷卡支出</span>
                        <span className={`font-black text-sm ${t.text}`}>${twdCardTotal.toLocaleString()}</span>
                      </div>
                    </div>

                    {/* 旅程總預算進度條 */}
                    {travelBudget > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex justify-between items-center text-[11px] font-bold">
                          <span className={t.textM}>
                            預算 ${travelBudget.toLocaleString()} ({budgetPct}%)
                          </span>
                          <span className={budgetRemain < 0 ? 'text-rose-500 font-black' : 'text-emerald-500 font-black'}>
                            {budgetRemain < 0
                              ? `超支 $${Math.abs(budgetRemain).toLocaleString()}`
                              : `剩餘 $${budgetRemain.toLocaleString()}`}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              budgetPct >= 100
                                ? 'bg-rose-500'
                                : budgetPct >= 80
                                  ? 'bg-amber-500'
                                  : 'bg-[#0EA5E9]'
                            }`}
                            style={{ width: `${Math.min(100, budgetPct)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* 日均花費與剩餘每日可用額度 */}
                    {totalDays > 0 && (
                      <div className="flex items-center justify-between text-[11px] font-bold pt-0.5">
                        <span className={t.textM}>
                          日均 <strong className={t.text}>${dailyAvg.toLocaleString()}</strong>/天
                        </span>
                        {safeDailyRemain !== null ? (
                          <span className="text-[#0EA5E9]">
                            剩 {remainingDays} 天 · 每日可用 ${safeDailyRemain.toLocaleString()}
                          </span>
                        ) : (
                          <span className={t.textM}>共 {totalDays} 天</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 各幣別支出與已換外幣現金餘額 */}
                  {allCurrencyCodes.length === 0 ? (
                    <div className={`text-center text-xs font-bold ${t.textM} py-3`}>
                      尚無外幣消費紀錄（可在設定填入「已換現金」追蹤錢包餘額）
                    </div>
                  ) : (
                    allCurrencyCodes.map((code) => {
                      const spentFx = fxStats[code] || 0;
                      const currCfg = configuredCurrencies.find((c) => c.code === code);
                      const cashBudget = Number(currCfg?.cashBudget) || 0;
                      const cashRemain = cashBudget - spentFx;
                      const cashPct = cashBudget > 0 ? Math.round((spentFx / cashBudget) * 100) : 0;
                      const countryName = getCurrencyName(code);
                      const countryCode = CURRENCY_COUNTRY_CODE[code] || 'un';
                      const flagUrl = `https://flagcdn.com/w80/${countryCode}.png`;
                      return (
                        <div
                          key={code}
                          className={`relative p-4 rounded-[1.5rem] ${
                            ui.isDark ? 'bg-[#172033]/80 border-white/5' : 'bg-white/70 border-white/80'
                          } shadow-sm backdrop-blur-xl overflow-hidden space-y-2.5`}
                        >
                          <div className="flex items-center">
                            <div className="flex items-center gap-3 flex-1 relative z-10">
                              <div
                                className={`w-11 h-11 rounded-full ${
                                  ui.isDark ? 'bg-[#0B101E]' : 'bg-white'
                                } flex items-center justify-center shadow-md border ${
                                  ui.isDark ? 'border-white/10' : 'border-[#E0F2FE]'
                                } shrink-0 overflow-hidden p-0.5`}
                              >
                                <img src={flagUrl} alt={code} className="w-full h-full object-cover rounded-full" />
                              </div>
                              <div>
                                <div className="text-[10px] font-black text-[#0EA5E9]">
                                  {countryName}
                                  {currCfg?.exchanges?.length > 0 && ` · ${currCfg.exchanges.length}批均價 ${currCfg.rate}`}
                                </div>
                                <span className={`font-black text-lg leading-none ${t.text}`}>{code}</span>
                              </div>
                            </div>
                            <div className="text-right shrink-0 relative z-10">
                              <span className={`text-[10px] font-bold ${t.textM} block`}>已花費</span>
                              <span className="font-black text-xl text-[#0EA5E9]">
                                {spentFx.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>

                          {cashBudget > 0 && (
                            <div className="space-y-1 pt-1 border-t border-dashed border-[#0EA5E9]/20">
                              <div className="flex justify-between items-center text-[11px] font-bold">
                                <span className={t.textM}>
                                  已換 {cashBudget.toLocaleString()} {code}
                                </span>
                                <span className={cashRemain < 0 ? 'text-rose-500 font-black' : 'text-emerald-500 font-black'}>
                                  {cashRemain < 0
                                    ? `現金超支 ${Math.abs(cashRemain).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                                    : `剩餘 ${cashRemain.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${code}`}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    cashPct >= 100
                                      ? 'bg-rose-500'
                                      : cashPct >= 80
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${Math.min(100, cashPct)}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })()}

          {/* 四步驟預算面板 */}
          {!settings.travelMode && (
            <div className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} hl-card relative overflow-hidden`}>
              {!ui.filterAccount || ui.filterAccount === 'all' ? (
                <div className="space-y-4 relative z-10">
                  <div
                    className={`relative p-5 rounded-[1.5rem] border ${
                      ui.isDark
                        ? 'border-indigo-500/20 bg-indigo-500/5'
                        : 'border-indigo-100 bg-gradient-to-br from-indigo-50 to-white'
                    } overflow-hidden shadow-sm`}
                  >
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-500/10 rounded-[0.85rem] text-indigo-600 dark:text-indigo-400">
                          <Home className="w-4 h-4" />
                        </div>
                        <span className={`text-[15px] font-extrabold ${t.text}`}>共同家用</span>
                      </div>
                      <div className="text-right">
                        <span className={`text-[9px] font-bold ${t.textM} block mb-0.5`}>總可用分配</span>
                        <span className="font-black text-sm text-indigo-600 dark:text-indigo-400">
                          ${fourSteps.joint.usable.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div
                      className={`flex justify-between items-end gap-2 pt-3 border-t border-dashed ${
                        ui.isDark ? 'border-indigo-500/20' : 'border-indigo-200'
                      }`}
                    >
                      <span className={`text-[11px] font-bold ${t.textM} whitespace-nowrap shrink-0`}>剩餘可運用</span>
                      <span
                        className={`font-black text-xl xl:text-[1.6rem] leading-none tracking-tight whitespace-nowrap ${
                          fourSteps.joint.remain < 0 ? 'text-rose-500' : t.text
                        }`}
                      >
                        {fourSteps.joint.remain < 0 ? '−' : ''}${Math.abs(fourSteps.joint.remain).toLocaleString()}
                      </span>
                    </div>
                    {fourSteps.joint.usable > 0 && (
                      <div className="mt-3 w-full h-1.5 rounded-full bg-indigo-500/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            fourSteps.joint.remain < 0 ? 'bg-rose-500' : 'bg-indigo-500'
                          }`}
                          style={{
                            width: `${Math.max(0, Math.min(100, Math.round((fourSteps.joint.remain / fourSteps.joint.usable) * 100)))}%`
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div
                    className={`relative p-5 rounded-[1.5rem] border ${
                      ui.isDark
                        ? 'border-emerald-500/20 bg-emerald-500/5'
                        : 'border-emerald-100 bg-gradient-to-br from-emerald-50 to-white'
                    } overflow-hidden shadow-sm`}
                  >
                    <div className="flex justify-between items-center mb-3 gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-2 bg-emerald-500/10 rounded-[0.85rem] text-emerald-600 dark:text-emerald-400 shrink-0">
                          <Wallet className="w-4 h-4" />
                        </div>
                        <span className={`text-[15px] font-extrabold ${t.text} whitespace-nowrap`}>個人零用</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`text-[9px] font-bold ${t.textM} block mb-0.5 whitespace-nowrap`}>總可用分配</span>
                        <span className="font-black text-sm text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          ${fourSteps.personal.usable.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div
                      className={`flex justify-between items-end gap-2 pt-3 border-t border-dashed ${
                        ui.isDark ? 'border-emerald-500/20' : 'border-emerald-200'
                      }`}
                    >
                      <span className={`text-[11px] font-bold ${t.textM} whitespace-nowrap shrink-0`}>剩餘可運用</span>
                      <span
                        className={`font-black text-xl xl:text-[1.6rem] leading-none tracking-tight whitespace-nowrap ${
                          fourSteps.personal.remain < 0 ? 'text-rose-500' : t.text
                        }`}
                      >
                        {fourSteps.personal.remain < 0 ? '−' : ''}${Math.abs(fourSteps.personal.remain).toLocaleString()}
                      </span>
                    </div>
                    {fourSteps.personal.usable > 0 && (
                      <div className="mt-3 w-full h-1.5 rounded-full bg-emerald-500/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            fourSteps.personal.remain < 0 ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                          style={{
                            width: `${Math.max(0, Math.min(100, Math.round((fourSteps.personal.remain / fourSteps.personal.usable) * 100)))}%`
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4 relative z-10">
                  <div className="flex justify-between items-end gap-2">
                    <span className={`text-xs font-bold ${t.textM} whitespace-nowrap`}>帳戶總預算</span>
                    <span className="font-black text-lg whitespace-nowrap">${fourSteps.current.total.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-end gap-2 text-rose-500">
                    <span className="text-xs font-bold whitespace-nowrap">已扣固定帳單</span>
                    <span className="font-black text-lg whitespace-nowrap">−${fourSteps.current.bills.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-end gap-2 text-emerald-500 border-b border-dashed border-stone-200 dark:border-stone-700 pb-4">
                    <span className="text-xs font-bold whitespace-nowrap">已扣目標存款</span>
                    <span className="font-black text-lg whitespace-nowrap">−${fourSteps.current.savings.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-end gap-2 pt-2">
                    <span className={`text-sm font-bold ${t.text} whitespace-nowrap`}>分配日常可用</span>
                    <span className="font-black text-2xl xl:text-3xl text-indigo-500 whitespace-nowrap">
                      ${fourSteps.current.usable.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              <div className={`mt-4 p-4 sm:p-5 rounded-2xl ${t.bg} border ${t.border} shadow-inner relative z-10 space-y-2.5`}>
                <div className="flex justify-between items-center gap-2">
                  <span className={`text-xs font-bold ${t.textM} whitespace-nowrap shrink-0`}>目前帳戶總剩餘</span>
                  <span
                    className={`font-black text-xl xl:text-2xl whitespace-nowrap ${
                      fourSteps.current.remain < 0 ? 'text-rose-500' : t.text
                    }`}
                  >
                    {fourSteps.current.remain < 0 ? '−' : ''}${Math.abs(fourSteps.current.remain).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className={`text-xs font-bold ${t.textM} whitespace-nowrap shrink-0`}>建議每日安全額度</span>
                  <span className="font-black text-lg xl:text-xl text-emerald-500 whitespace-nowrap">
                    ${fourSteps.safeDailySpend.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 分類預算進度卡片（有設定時顯示） */}
          {!settings.travelMode && categoryBudgetItems.length > 0 && (
            <div className={`p-5 rounded-[2rem] border ${t.border} ${t.cardInner} hl-card space-y-3`}>
              <div className="flex justify-between items-center">
                <h3 className={`font-black text-sm flex items-center gap-1.5 ${t.text}`}>
                  <Target className="w-4 h-4 text-rose-500" /> 分類預算監控
                </h3>
                <button
                  onClick={() => updateUi({ modal: 'category_budgets' })}
                  className={`text-[11px] font-bold ${t.primaryText} hover:underline`}
                >
                  調整
                </button>
              </div>
              <div className="space-y-3">
                {categoryBudgetItems.slice(0, 4).map((item) => {
                  const isOver = item.spent > item.limit;
                  const isWarn = item.pct >= 80 && !isOver;
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex justify-between items-center text-xs font-bold">
                        <span className="flex items-center gap-1.5">
                          <span>{item.icon}</span> {item.name}
                          {isOver && <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
                        </span>
                        <span className={isOver ? 'text-rose-500' : isWarn ? 'text-amber-500' : t.textM}>
                          ${item.spent.toLocaleString()} / ${item.limit.toLocaleString()} ({item.pct}%)
                        </span>
                      </div>
                      <div className={`h-2 w-full rounded-full ${t.bg} overflow-hidden`}>
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 帳戶與幣別篩選器 */}
          <div className="flex flex-col gap-2">
            <div
              className={`flex p-1.5 rounded-2xl border ${t.border} ${t.cardInner} overflow-x-auto hide-scrollbar gap-1 shadow-sm`}
            >
              <button
                onClick={() => updateUi({ filterAccount: 'all' })}
                className={`shrink-0 px-4 py-2 font-bold text-sm rounded-xl transition-all ${
                  !ui.filterAccount || ui.filterAccount === 'all'
                    ? `${t.bg} shadow-md ${t.primaryText}`
                    : t.textM
                }`}
              >
                全部帳戶
              </button>
              {activeAccounts.map((a) => (
                <button
                  key={a.id}
                  onClick={() => updateUi({ filterAccount: a.id })}
                  className={`shrink-0 px-4 py-2 font-bold text-sm rounded-xl transition-all ${
                    ui.filterAccount === a.id ? `${t.bg} shadow-md ${t.primaryText}` : t.textM
                  }`}
                >
                  {a.name}
                </button>
              ))}
            </div>
            {settings.travelMode && (
              <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm`}>
                <button
                  onClick={() => updateUi({ filterCurrency: 'all' })}
                  className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${
                    !ui.filterCurrency || ui.filterCurrency === 'all'
                      ? `${t.bg} shadow-md ${t.primaryText}`
                      : t.textM
                  }`}
                >
                  全幣別
                </button>
                <button
                  onClick={() => updateUi({ filterCurrency: 'twd' })}
                  className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${
                    ui.filterCurrency === 'twd' ? `${t.bg} shadow-md ${t.primaryText}` : t.textM
                  }`}
                >
                  台幣明細
                </button>
                <button
                  onClick={() => updateUi({ filterCurrency: 'foreign' })}
                  className={`flex-1 py-2 font-bold text-sm rounded-xl transition-all ${
                    ui.filterCurrency === 'foreign' ? `${t.bg} shadow-md ${t.primaryText}` : t.textM
                  }`}
                >
                  外幣明細
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 右欄 (交易明細與操作區) */}
        <div className="w-full md:w-[65%] flex flex-col gap-5">
          {/* 快速記帳列 */}
          <div className={`p-2 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex gap-2 items-center`}>
            <button
              onClick={() => updateUi({ modal: 'ai' })}
              className={`flex-1 py-4 rounded-xl font-bold text-sm ${t.primary} ${t.primaryBtnText} flex items-center justify-center gap-2 active:scale-95 shadow-md transition-all hover:brightness-110`}
            >
              <Mic className="w-5 h-5" /> 語音隨手記 (推薦)
            </button>
            <button
              onClick={() => handleOpenTx(null)}
              className={`flex-1 py-4 rounded-xl font-bold text-sm ${t.bg} border ${t.border} flex items-center justify-center gap-2 active:scale-95 shadow-sm transition-all hover:text-indigo-500`}
            >
              <Plus className="w-5 h-5" /> 手動精細輸入
            </button>
          </div>

          {/* 搜尋與進階篩選 */}
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <div className="relative flex-1 group">
                <Search className={`w-5 h-5 ${t.textM} absolute left-4 top-1/2 -translate-y-1/2`} />
                <input
                  type="text"
                  value={ui.search}
                  onChange={(e) => updateUi({ search: e.target.value })}
                  placeholder="搜尋對帳明細、分類、備註..."
                  className={`w-full ${t.cardInner} font-bold py-3.5 pl-12 pr-10 text-sm sm:text-base rounded-2xl border ${t.border} shadow-sm focus:outline-none focus:ring-2 ${t.ring} transition-all`}
                />
                {ui.search && (
                  <button
                    onClick={() => updateUi({ search: '' })}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full ${t.textM} hover:text-rose-500`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                onClick={() => setShowAdvFilter((v) => !v)}
                title="進階篩選（收支類型、付款人、金額區間）"
                className={`p-3.5 rounded-2xl border ${
                  showAdvFilter || hasActiveAdvFilter
                    ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                    : `${t.cardInner} ${t.textM} ${t.border}`
                } shadow-sm active:scale-95 transition-all`}
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
              <button
                onClick={() => updateUi({ modal: 'tags' })}
                title="標籤篩選"
                className={`p-3.5 rounded-2xl border ${
                  ui.filterTags.length > 0
                    ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                    : `${t.cardInner} ${t.textM} ${t.border}`
                } shadow-sm active:scale-95 transition-all`}
              >
                <Filter className="w-5 h-5" />
              </button>
            </div>

            {/* 展開進階篩選面板 */}
            {showAdvFilter && (
              <div
                className={`p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm space-y-3 animate-in fade-in slide-in-from-top-2`}
              >
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <div className="flex gap-1.5 flex-wrap">
                    {[
                      { id: 'all', label: '全類型' },
                      { id: 'expense', label: '支出' },
                      { id: 'income', label: '收入' },
                      { id: 'transfer', label: '轉帳' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => updateUi({ filterType: opt.id })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          (ui.filterType || 'all') === opt.id
                            ? `${t.primary} ${t.primaryBtnText} shadow-sm`
                            : `${t.bg} ${t.textM} border ${t.border}`
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {[
                      { id: 'all', label: '全成員' },
                      { id: 'husband', label: '👨 老公' },
                      { id: 'wife', label: '👩 老婆' },
                      { id: 'joint', label: '🏠 共同' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => updateUi({ filterPayer: opt.id })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          (ui.filterPayer || 'all') === opt.id
                            ? 'bg-indigo-500 text-white shadow-sm'
                            : `${t.bg} ${t.textM} border ${t.border}`
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="最低金額 $"
                    value={ui.filterMinAmount || ''}
                    onChange={(e) => updateUi({ filterMinAmount: e.target.value })}
                    className={`flex-1 px-3 py-2 rounded-xl border ${t.border} ${t.bg} text-xs font-bold outline-none focus:ring-1 ${t.ring}`}
                  />
                  <span className={`text-xs font-bold ${t.textM}`}>~</span>
                  <input
                    type="number"
                    placeholder="最高金額 $"
                    value={ui.filterMaxAmount || ''}
                    onChange={(e) => updateUi({ filterMaxAmount: e.target.value })}
                    className={`flex-1 px-3 py-2 rounded-xl border ${t.border} ${t.bg} text-xs font-bold outline-none focus:ring-1 ${t.ring}`}
                  />
                  {hasActiveAdvFilter && (
                    <button
                      onClick={() =>
                        updateUi({
                          filterType: 'all',
                          filterPayer: 'all',
                          filterMinAmount: '',
                          filterMaxAmount: ''
                        })
                      }
                      className="px-3 py-2 rounded-xl text-xs font-bold text-rose-500 bg-rose-500/10 hover:bg-rose-500/20"
                    >
                      重設
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 日期區間搜尋 */}
            <div className="flex items-center gap-2">
              <div
                className={`relative flex items-center flex-1 p-3 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm focus-within:ring-2 ${t.ring} transition-all`}
              >
                <Calendar className={`w-4 h-4 ${t.textM} mr-2 shrink-0`} />
                <span className={`w-full font-bold text-sm ${ui.searchDateStart ? t.text : t.textM}`}>
                  {ui.searchDateStart ? ui.searchDateStart.replace(/-/g, '/') : '開始日期'}
                </span>
                <input
                  type="date"
                  value={ui.searchDateStart || ''}
                  onChange={(e) => updateUi({ searchDateStart: e.target.value })}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <span className={`font-bold text-sm ${t.textM}`}>至</span>
              <div
                className={`relative flex items-center flex-1 p-3 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm focus-within:ring-2 ${t.ring} transition-all`}
              >
                <Calendar className={`w-4 h-4 ${t.textM} mr-2 shrink-0`} />
                <span className={`w-full font-bold text-sm ${ui.searchDateEnd ? t.text : t.textM}`}>
                  {ui.searchDateEnd ? ui.searchDateEnd.replace(/-/g, '/') : '結束日期'}
                </span>
                <input
                  type="date"
                  value={ui.searchDateEnd || ''}
                  onChange={(e) => updateUi({ searchDateEnd: e.target.value })}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              {(ui.searchDateStart || ui.searchDateEnd) && (
                <button
                  onClick={() => updateUi({ searchDateStart: '', searchDateEnd: '' })}
                  className={`relative z-10 p-3 rounded-2xl ${t.cardInner} border ${t.border} shadow-sm active:scale-95 text-rose-500 hover:bg-rose-500/10 transition-all`}
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* 週與月非必要開銷 */}
          {!settings.travelMode && (
            <div className="p-5 flex flex-col gap-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-500">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm flex items-center gap-2">
                  <Target className="w-5 h-5" /> 本月非必要開銷
                </span>
                <div className="text-right">
                  <span className="font-black text-xl">
                    ${(fourSteps.monthlyNonEssential || 0).toLocaleString()}
                  </span>
                  <span className="text-xs font-bold opacity-70 ml-1">
                    / 月可用 ${(fourSteps.current?.usable || 0).toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="border-t border-indigo-500/20" />
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm flex items-center gap-2">
                  <Calendar className="w-5 h-5" /> 本週非必要開銷
                </span>
                <div className="text-right">
                  <span className="font-black text-xl">
                    ${(fourSteps.weeklyNonEssential || 0).toLocaleString()}
                  </span>
                  <span className="text-xs font-bold opacity-70 ml-1">
                    / 週限額 ${(fourSteps.weeklyBudget || 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 交易明細列表（升級：支援多選批次操作） */}
          <div className={`p-5 rounded-[2rem] border ${t.border} ${t.cardInner} hl-card flex-1 space-y-4`}>
            <div className="flex justify-between items-center px-1 border-b border-dashed border-stone-200 dark:border-stone-700 pb-3 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black tracking-wider">交易明細核實</h3>
                <span className={`text-xs font-bold ${t.textM}`}>({totalFilteredCount} 筆)</span>
              </div>
              <div className="flex gap-2 items-center">
                <button
                  onClick={() => (batchMode ? exitBatchMode() : setBatchMode(true))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    batchMode
                      ? 'bg-indigo-500 text-white border-transparent shadow-sm'
                      : `${t.bg} ${t.border} ${t.textM} hover:text-indigo-500`
                  }`}
                >
                  {batchMode ? '完成批次' : '批次管理'}
                </button>
                <span className={`text-xs font-bold ${t.textM}`}>
                  {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className={`p-1.5 rounded-full ${t.bg} border ${t.border} shadow-sm active:scale-95 disabled:opacity-30`}
                >
                  <ChevronLeft className={`w-4 h-4 ${t.textM}`} />
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className={`p-1.5 rounded-full ${t.bg} border ${t.border} shadow-sm active:scale-95 disabled:opacity-30`}
                >
                  <ChevronRight className={`w-4 h-4 ${t.textM}`} />
                </button>
              </div>
            </div>

            {/* 批次操作工具列 */}
            {batchMode && (
              <div className={`p-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 space-y-2.5`}>
                <div className="flex justify-between items-center text-xs font-bold">
                  <button
                    onClick={toggleSelectAllPage}
                    className="flex items-center gap-1.5 text-indigo-500 hover:underline"
                  >
                    <CheckSquare className="w-4 h-4" /> 全選 / 取消本頁
                  </button>
                  <span className={t.text}>已選擇 {selectedIds.length} 筆</span>
                </div>

                {selectedIds.length > 0 && (
                  <div className="flex flex-wrap gap-2 items-center pt-1">
                    <div className="flex items-center gap-1 flex-1 min-w-[140px]">
                      <select
                        value={batchCat}
                        onChange={(e) => setBatchCat(e.target.value)}
                        className={`flex-1 px-2.5 py-2 rounded-xl border ${t.border} ${t.cardInner} text-xs font-bold outline-none`}
                      >
                        <option value="">批次改分類...</option>
                        {(data.categories.expense || []).map((c) => (
                          <option key={`e-${c.name}`} value={c.name}>
                            {c.icon} {c.name}
                          </option>
                        ))}
                        {(data.categories.income || []).map((c) => (
                          <option key={`i-${c.name}`} value={c.name}>
                            {c.icon} {c.name} (收入)
                          </option>
                        ))}
                      </select>
                      <button
                        disabled={!batchCat}
                        onClick={async () => {
                          await onBatchUpdateCategory(selectedIds, batchCat);
                          exitBatchMode();
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-indigo-500 text-white disabled:opacity-40"
                      >
                        套用
                      </button>
                    </div>

                    <div className="flex items-center gap-1 flex-1 min-w-[140px]">
                      <div className={`flex items-center flex-1 px-2.5 py-2 rounded-xl border ${t.border} ${t.cardInner}`}>
                        <Tag className={`w-3.5 h-3.5 ${t.textM} mr-1`} />
                        <input
                          value={batchTag}
                          onChange={(e) => setBatchTag(e.target.value)}
                          placeholder="批次加標籤..."
                          className="w-full bg-transparent text-xs font-bold outline-none"
                        />
                      </div>
                      <button
                        disabled={!batchTag.trim()}
                        onClick={async () => {
                          await onBatchAddTag(selectedIds, batchTag.trim());
                          exitBatchMode();
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-white disabled:opacity-40"
                      >
                        加上
                      </button>
                    </div>

                    <button
                      onClick={() =>
                        confirmDel(`確定將選取的 ${selectedIds.length} 筆紀錄移至垃圾桶？`, async () => {
                          await onBatchDelete(selectedIds);
                          exitBatchMode();
                        })
                      }
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500 text-white flex items-center gap-1 active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 刪除 ({selectedIds.length})
                    </button>
                  </div>
                )}
              </div>
            )}

            {paginatedTx.length === 0 ? (
              <EmptyState
                icon={hasAnyFilter ? '🔍' : '📒'}
                title={hasAnyFilter ? '找不到符合條件的交易紀錄' : '本期尚無交易紀錄'}
                description={
                  hasAnyFilter
                    ? '試試看放寬搜尋關鍵字、金額或日期篩選條件'
                    : '點擊下方按鈕或中央「＋」開始記錄第一筆收支吧！'
                }
                actionLabel={hasAnyFilter ? '清除全部篩選' : '+ 新增一筆記帳'}
                onAction={() => {
                  if (hasAnyFilter) {
                    updateUi({
                      search: '',
                      searchDateStart: '',
                      searchDateEnd: '',
                      filterTags: [],
                      filterType: 'all',
                      filterPayer: 'all',
                      filterMinAmount: '',
                      filterMaxAmount: ''
                    });
                  } else {
                    handleOpenTx(null);
                  }
                }}
                t={t}
              />
            ) : (
              <div className="space-y-4">
                {groupedPaginatedTx.map((group) => (
                  <div key={group.date} className="hl-fade-up space-y-1.5">
                    {/* 每日日期標頭與收支小計 */}
                    <div className="flex items-center justify-between px-2 pt-1 gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-xs font-black tracking-wide ${t.text}`}>
                          {group.label}
                        </span>
                        {group.badge && (
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${t.primary} ${t.primaryBtnText}`}
                          >
                            {group.badge}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-extrabold shrink-0">
                        {group.inc > 0 && (
                          <span className="text-emerald-500">收 +${group.inc.toLocaleString()}</span>
                        )}
                        {group.exp > 0 && (
                          <span className={t.textM}>支 −${group.exp.toLocaleString()}</span>
                        )}
                      </div>
                    </div>

                    {/* 該日明細群組卡片 */}
                    <div
                      className={`hl-card rounded-[1.5rem] border ${t.border} ${t.cardInner} overflow-hidden divide-y ${
                        ui.isDark ? 'divide-white/[0.05]' : 'divide-[#F3EEE6]'
                      }`}
                    >
                      {group.items.map((tx) => {
                        const catObj =
                          data.categories.expense.find((c) => c.name === tx.category) ||
                          data.categories.income.find((c) => c.name === tx.category);
                        const icon = catObj ? catObj.icon : '📝';
                        const isSelected = selectedIds.includes(tx.id);
                        const isSwiped = !batchMode && swipedTxId === tx.id;

                        return (
                          <div
                            key={tx.id}
                            onTouchStart={(e) => {
                              if (batchMode) return;
                              const touch = e.touches[0];
                              touchStartRef.current = { x: touch.clientX, y: touch.clientY };
                            }}
                            onTouchEnd={(e) => {
                              if (batchMode) return;
                              const touch = e.changedTouches[0];
                              const dx = touch.clientX - touchStartRef.current.x;
                              const dy = touch.clientY - touchStartRef.current.y;
                              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                                if (dx < 0) {
                                  setSwipedTxId(tx.id);
                                  hapticTap();
                                } else if (swipedTxId === tx.id) {
                                  setSwipedTxId(null);
                                }
                              }
                            }}
                            onClick={() => {
                              if (batchMode) return toggleSelectId(tx.id);
                              if (isSwiped) return setSwipedTxId(null);
                              handleOpenTx(tx);
                            }}
                            className={`px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center gap-3 cursor-pointer active:scale-[0.99] ${
                              isSelected
                                ? 'bg-indigo-500/10'
                                : ui.isDark
                                  ? 'hover:bg-white/[0.03]'
                                  : 'hover:bg-[#FBF8F3]/80'
                            } relative overflow-hidden transition-colors duration-150 group`}
                          >
                            {batchMode && (
                              <div className="shrink-0 text-indigo-500">
                                {isSelected ? (
                                  <CheckSquare className="w-5 h-5" />
                                ) : (
                                  <Square className="w-5 h-5 opacity-40" />
                                )}
                              </div>
                            )}

                            <div
                              className={`shrink-0 w-11 h-11 rounded-[0.9rem] flex items-center justify-center text-[1.35rem] ${
                                tx.type === 'income'
                                  ? 'bg-emerald-500/15 ring-1 ring-emerald-500/20'
                                  : tx.type === 'transfer'
                                    ? ui.isDark
                                      ? 'bg-white/[0.06] ring-1 ring-white/10'
                                      : 'bg-stone-100 ring-1 ring-stone-200'
                                    : ui.isDark
                                      ? 'bg-white/[0.05] ring-1 ring-white/10'
                                      : 'bg-[#FFF4E2] ring-1 ring-[#F5A623]/15'
                              }`}
                            >
                              {tx.type === 'transfer' ? '🔁' : icon}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-extrabold text-[15px] truncate">
                                  {tx.type === 'transfer' ? '轉帳' : tx.category}
                                </p>
                                {tx.isNonEssential && (
                                  <span className="shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-500">
                                    非必要
                                  </span>
                                )}
                              </div>
                              {(tx.recordTime || tx.note) && (
                                <div className={`flex items-center gap-1 text-[11px] font-bold ${t.textM} mt-0.5 min-w-0`}>
                                  {tx.recordTime && <span className="shrink-0">{tx.recordTime}</span>}
                                  {tx.recordTime && tx.note && <span className="opacity-40 shrink-0">·</span>}
                                  {tx.note && <span className="truncate">{tx.note}</span>}
                                </div>
                              )}
                              {tx.tags?.length > 0 && (
                                <div className="flex gap-1 flex-wrap mt-1.5">
                                  {tx.tags.map((tg) => (
                                    <span
                                      key={tg}
                                      className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold ${t.bg} border ${t.border} ${t.primaryText}`}
                                    >
                                      #{tg}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-col items-end gap-1 pl-1 shrink-0">
                              <span
                                className={`font-black text-[17px] tracking-tight ${
                                  tx.type === 'expense'
                                    ? t.text
                                    : tx.type === 'income'
                                      ? 'text-emerald-500'
                                      : t.textM
                                }`}
                              >
                                {tx.type === 'expense' ? '−' : tx.type === 'income' ? '+' : ''}$
                                {tx.amount.toLocaleString()}
                              </span>
                              {tx.foreignCurrency?.code && tx.foreignCurrency?.amount && (
                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-[#0EA5E9]/10 text-[#0EA5E9]">
                                  {tx.foreignCurrency.code}{' '}
                                  {Number(tx.foreignCurrency.amount).toLocaleString(undefined, {
                                    maximumFractionDigits: 2
                                  })}
                                </span>
                              )}
                              <span className={`text-[10px] font-bold ${t.textM} max-w-[96px] truncate`}>
                                {tx.type === 'transfer'
                                  ? `${data.accounts.find((a) => a.id === tx.fromAccountId)?.name || ''} → ${data.accounts.find((a) => a.id === tx.toAccountId)?.name || ''}`
                                  : data.accounts.find((a) => a.id === tx.accountId)?.name || ''}
                              </span>
                            </div>

                            {!batchMode && (
                              <div
                                className={`flex absolute right-0 inset-y-0 items-center justify-center gap-2 pl-8 pr-3 bg-gradient-to-l ${
                                  ui.isDark ? 'from-[#1E2230] via-[#1E2230]' : 'from-white via-white'
                                } to-transparent transition-transform duration-300 ${
                                  isSwiped ? 'translate-x-0' : 'translate-x-full sm:group-hover:translate-x-0'
                                }`}
                              >
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSwipedTxId(null);
                                    handleOpenTx(tx);
                                  }}
                                  aria-label="編輯交易"
                                  className={`p-2.5 rounded-full ${t.bg} border ${t.border} ${t.textM} shadow-sm active:scale-90 transition-transform`}
                                >
                                  <Edit3 size={15} />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSwipedTxId(null);
                                    confirmDel('確定刪除？', () => onDeleteTx(tx.id));
                                  }}
                                  aria-label="刪除交易"
                                  className={`p-2.5 rounded-full ${
                                    ui.isDark ? 'bg-red-950/40 border-red-900/50' : 'bg-red-50 border-red-100'
                                  } border text-red-500 shadow-sm active:scale-90 transition-transform`}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);

export default HomeView;
