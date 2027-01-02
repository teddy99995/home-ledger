import React, { useMemo, useRef } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Plane,
  Home,
  Wallet,
  Target,
  AlertTriangle,
  Minimize2,
  Maximize2,
  Layers,
  ReceiptText,
  PiggyBank,
  Sparkles
} from 'lucide-react';
import { CURRENCY_COUNTRY_CODE, getCurrencyName, getCurrencyUnitName } from '../../../config/constants';
import {
  calcPercentChange,
  formatFilterScopeLabel,
  maskAmount,
  parseAccountFilter,
  resolveEffectiveTravelCurrencies
} from '../../../utils/formatters';
import { hapticTap } from '../../../utils/haptics';
import { AnimatedNumber } from '../../common/UI';
import AccountFilterBar from '../../common/AccountFilterBar';

const HomeDashboard = React.memo(
  ({
    ui,
    updateUi,
    settings,
    data,
    activeAccounts,
    mTx,
    filteredBaseTxs,
    hStats,
    prevMonthStats,
    fourSteps,
    categoryBudgetItems,
    onEndTravelMode,
    t
  }) => {
    const isPrivacy = Boolean(ui.isPrivacy);
    const isCompactHome = Boolean(ui.isCompactHome);
    const swipeRef = useRef({ x: 0, y: 0, active: false });
    const now = new Date();
    const isCurrentMonth =
      ui.date.getFullYear() === now.getFullYear() && ui.date.getMonth() === now.getMonth();
    const mAmt = (val) => maskAmount(`$${val}`, isPrivacy);
    const accountScope = useMemo(
      () => parseAccountFilter(ui.filterAccount, activeAccounts),
      [ui.filterAccount, activeAccounts]
    );
    const scopeBadgeLabel = useMemo(
      () => formatFilterScopeLabel(ui.filterAccount, activeAccounts),
      [ui.filterAccount, activeAccounts]
    );

    const handleMonthTouchStart = (e) => {
      if (settings.travelMode || !e.touches?.[0] || e.touches[0].clientX <= 28) return;
      swipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, active: true };
    };
    const handleMonthTouchEnd = (e) => {
      if (!swipeRef.current.active || settings.travelMode || !e.changedTouches?.[0]) return;
      swipeRef.current.active = false;
      const dx = e.changedTouches[0].clientX - swipeRef.current.x;
      const dy = e.changedTouches[0].clientY - swipeRef.current.y;
      if (Math.abs(dx) >= 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        hapticTap();
        const deltaMonth = dx < 0 ? 1 : -1;
        updateUi({ date: new Date(ui.date.getFullYear(), ui.date.getMonth() + deltaMonth, 1) });
      }
    };

    return (
      <div className="w-full md:w-[37%] lg:w-[35%] md:min-w-[290px] flex flex-col gap-4 shrink-0">
        {/* 日期標題（日常模式：快切上/下月 + 左右滑動換月；旅行模式：旅程名稱與結束旅程） */}
        <div
          onTouchStart={handleMonthTouchStart}
          onTouchEnd={handleMonthTouchEnd}
          className={`hl-card hl-sheen px-4 py-3 rounded-[1.5rem] border ${t.border} ${t.cardInner} relative overflow-hidden`}
        >
          <div
            aria-hidden="true"
            className="absolute -top-10 -right-8 w-28 h-28 rounded-full blur-[28px] pointer-events-none"
            style={{
              backgroundColor: settings.travelMode
                ? '#0EA5E928'
                : `${t.accentHex}${ui.isDark ? '22' : '18'}`
            }}
          />
          {settings.travelMode ? (
            <div className="flex items-center justify-between gap-2.5 relative z-10">
              <button
                type="button"
                onClick={() => updateUi({ modal: 'settings' })}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left active:scale-[0.98] transition-transform"
              >
                <span className="w-9 h-9 rounded-xl bg-[#0EA5E9]/15 text-[#0EA5E9] flex items-center justify-center shrink-0">
                  <Plane className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className={`font-black text-base sm:text-lg leading-tight truncate ${t.text}`}>
                    {settings.travelTitle?.trim() || '旅行模式'}
                  </p>
                  <p className={`text-[11px] font-bold ${t.textM} mt-0.5 truncate`}>
                    {settings.travelStartDate || settings.travelEndDate
                      ? `${settings.travelStartDate?.substring(5) || '不限'} ~ ${settings.travelEndDate?.substring(5) || '不限'}`
                      : `${ui.date.getFullYear()}年${ui.date.getMonth() + 1}月`}
                  </p>
                </div>
              </button>
              {onEndTravelMode && (
                <button
                  type="button"
                  onClick={onEndTravelMode}
                  className="shrink-0 px-3 py-1.5 rounded-full text-[11px] font-black border border-[#0EA5E9]/30 bg-[#0EA5E9]/10 text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#0EA5E9]/20 active:scale-95 transition-all"
                >
                  結束旅程
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5 relative z-10">
              <div className="w-full flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label="上個月"
                  onClick={() => {
                    hapticTap();
                    updateUi({ date: new Date(ui.date.getFullYear(), ui.date.getMonth() - 1, 1) });
                  }}
                  className={`p-1.5 rounded-full border ${t.border} ${t.bg} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all shrink-0`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => updateUi({ modal: 'date' })}
                  className={`flex items-center gap-1 font-black text-lg sm:text-xl ${t.text} hl-num active:scale-95 transition-all whitespace-nowrap`}
                >
                  {`${ui.date.getFullYear()}年${ui.date.getMonth() + 1}月`}
                  <ChevronDown className="w-4 h-4 opacity-60" />
                </button>
                <button
                  type="button"
                  aria-label="下個月"
                  onClick={() => {
                    hapticTap();
                    updateUi({ date: new Date(ui.date.getFullYear(), ui.date.getMonth() + 1, 1) });
                  }}
                  className={`p-1.5 rounded-full border ${t.border} ${t.bg} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all shrink-0`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {!isCurrentMonth && (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    updateUi({ date: new Date() });
                  }}
                  className={`px-3 py-0.5 rounded-full text-[10px] font-black ${t.primary} ${t.primaryBtnText} shadow-sm active:scale-95 transition-all`}
                >
                  回本月
                </button>
              )}
            </div>
          )}
        </div>

        {/* 旗艦收支總覽卡（整合實際餘額 + 總收入 + 總支出 + 左右滑動換月 + 極簡專注切換） */}
        {!settings.travelMode &&
          (() => {
            const net = hStats.inc - hStats.exp;
            const savingRate = hStats.inc > 0 ? Math.round((net / hStats.inc) * 100) : null;
            const expRatio =
              hStats.inc > 0 ? Math.min(100, Math.round((hStats.exp / hStats.inc) * 100)) : hStats.exp > 0 ? 100 : 0;
            const incMom = prevMonthStats ? calcPercentChange(hStats.inc, prevMonthStats.inc) : null;
            const expMom = prevMonthStats ? calcPercentChange(hStats.exp, prevMonthStats.exp) : null;

            return (
              <div
                onTouchStart={handleMonthTouchStart}
                onTouchEnd={handleMonthTouchEnd}
                className={`hl-hero hl-sheen relative overflow-hidden p-5 sm:p-6 rounded-[2rem] border ${t.border} ${t.cardInner}`}
              >
                <div
                  aria-hidden="true"
                  className="absolute -top-16 -right-14 w-56 h-56 rounded-full blur-[32px] pointer-events-none"
                  style={{
                    background: `radial-gradient(circle at top right, ${net >= 0 ? t.accentHex : '#F43F5E'}${ui.isDark ? '2C' : '22'}, transparent 66%)`
                  }}
                />
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <span className={`text-[11px] font-extrabold tracking-widest uppercase ${t.textM}`}>
                      實際餘額
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {savingRate !== null && (
                        <span
                          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full hl-num shrink-0 ${
                            savingRate >= 0
                              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/12 text-rose-500'
                          }`}
                        >
                          儲蓄率 {savingRate}%
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          updateUi({ isCompactHome: !isCompactHome });
                        }}
                        aria-label={isCompactHome ? '展開完整儀表板' : '切換極簡專注視圖'}
                        title={isCompactHome ? '展開完整預算卡片' : '切換極簡專注視圖'}
                        className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${t.border} ${t.bg} ${t.textM} ${t.hoverPrimaryText} active:scale-95 transition-all`}
                      >
                        {isCompactHome ? (
                          <>
                            <Maximize2 className="w-2.5 h-2.5" /> 展開
                          </>
                        ) : (
                          <>
                            <Minimize2 className="w-2.5 h-2.5" /> 極簡
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <h2
                    className={`hl-num text-[2.6rem] sm:text-[3.1rem] leading-none font-black tracking-tighter whitespace-nowrap ${
                      net >= 0 ? t.text : 'text-rose-500'
                    }`}
                  >
                    {!isPrivacy && (
                      <span className={`text-[0.52em] align-top mr-0.5 font-extrabold ${t.textM}`}>$</span>
                    )}
                    <AnimatedNumber value={net} masked={isPrivacy} />
                  </h2>

                  <div className="mt-4 space-y-1.5">
                    <div
                      className={`w-full h-1.5 rounded-full overflow-hidden ${ui.isDark ? 'bg-white/[0.08]' : 'bg-stone-200/80'}`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          expRatio >= 100
                            ? 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.55)]'
                            : expRatio >= 80
                              ? 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]'
                              : 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                        }`}
                        style={{ width: `${expRatio}%` }}
                      />
                    </div>
                    <div className={`flex justify-between text-[10px] font-bold ${t.textM}`}>
                      <span className="hl-num">
                        支出佔收入 {hStats.inc > 0 ? `${Math.round((hStats.exp / hStats.inc) * 100)}%` : '—'}
                      </span>
                      <span>{net >= 0 ? '收支健康' : '本期入不敷出'}</span>
                    </div>
                  </div>
                </div>

                {/* 整合式收入 / 支出列（md 單欄確保 iPad 左欄完整顯示不截斷） */}
                <div className={`relative z-10 border-t ${t.border} mt-5 pt-4 grid grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-2.5`}>
                  <div
                    className={`relative overflow-hidden rounded-2xl px-3.5 py-3 flex flex-col justify-between gap-1.5 min-w-0 border ${
                      ui.isDark
                        ? 'border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.16] via-[#192328] to-[#14171F]'
                        : 'border-emerald-200/80 bg-gradient-to-br from-emerald-50/95 via-white to-white shadow-sm'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute -right-5 -bottom-5 w-20 h-20 rounded-full bg-emerald-500/20 blur-[22px] pointer-events-none"
                    />
                    <div className="relative z-10 flex items-center justify-between gap-1">
                      <span className={`text-[11px] font-extrabold ${t.textM}`}>總收入</span>
                      <span className="w-6 h-6 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <TrendingUp className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="relative z-10 flex items-baseline justify-between gap-1.5 flex-wrap">
                      <span className="hl-num text-[1.15rem] sm:text-[1.25rem] md:text-[1.35rem] xl:text-[1.1rem] leading-tight font-black text-emerald-600 dark:text-emerald-400 tracking-tight whitespace-nowrap">
                        {isPrivacy ? '' : '$'}
                        <AnimatedNumber value={hStats.inc} masked={isPrivacy} />
                      </span>
                      {incMom !== null && (
                        <span
                          className={`hl-num text-[9.5px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap ${
                            incMom >= 0
                              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/12 text-rose-500'
                          }`}
                        >
                          {incMom >= 0 ? `+${incMom}%` : `${incMom}%`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className={`relative overflow-hidden rounded-2xl px-3.5 py-3 flex flex-col justify-between gap-1.5 min-w-0 border ${
                      ui.isDark
                        ? 'border-rose-500/25 bg-gradient-to-br from-rose-500/[0.16] via-[#261A22] to-[#14171F]'
                        : 'border-rose-200/80 bg-gradient-to-br from-rose-50/95 via-white to-white shadow-sm'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute -right-5 -bottom-5 w-20 h-20 rounded-full bg-rose-500/20 blur-[22px] pointer-events-none"
                    />
                    <div className="relative z-10 flex items-center justify-between gap-1">
                      <span className={`text-[11px] font-extrabold ${t.textM}`}>總支出</span>
                      <span className="w-6 h-6 rounded-lg bg-rose-500/12 text-rose-500 flex items-center justify-center shrink-0">
                        <TrendingDown className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="relative z-10 flex items-baseline justify-between gap-1.5 flex-wrap">
                      <span className="hl-num text-[1.15rem] sm:text-[1.25rem] md:text-[1.35rem] xl:text-[1.1rem] leading-tight font-black text-rose-500 tracking-tight whitespace-nowrap">
                        {isPrivacy ? '' : '$'}
                        <AnimatedNumber value={hStats.exp} masked={isPrivacy} />
                      </span>
                      {expMom !== null && (
                        <span
                          className={`hl-num text-[9.5px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap ${
                            expMom <= 0
                              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/12 text-rose-500'
                          }`}
                        >
                          {expMom >= 0 ? `+${expMom}%` : `${expMom}%`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {isCompactHome && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      updateUi({ isCompactHome: false });
                    }}
                    className={`relative z-10 w-full mt-3 pt-3 border-t border-dashed ${t.border} flex items-center justify-between text-[11px] font-bold ${t.textM} hover:opacity-85 transition-opacity`}
                  >
                    <span className="hl-num">
                      建議日均安全額度{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400 font-black">
                        {mAmt(fourSteps.safeDailySpend.toLocaleString())}
                      </strong>
                    </span>
                    <span className={`font-black ${t.primaryText}`}>展開預算 ▾</span>
                  </button>
                )}
              </div>
            );
          })()}

        {/* 旅程專屬外幣儀表板（直接連動外幣儲備，即時顯示儲備剩餘） */}
        {settings.travelMode &&
          (() => {
            const sourceTxs = filteredBaseTxs || mTx || [];
            const travelBudget = Number(settings.travelBudget) || 0;
            const travelSpent = hStats.exp || 0;
            const budgetPct = travelBudget > 0 ? Math.round((travelSpent / travelBudget) * 100) : 0;
            const budgetRemain = travelBudget - travelSpent;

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

            const fxStats = {};
            let foreignTwdTotal = 0;
            let twdCardTotal = 0;
            sourceTxs.forEach((tx) => {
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

            const effectiveCurrencies = resolveEffectiveTravelCurrencies(
              settings,
              data?.fxReserves || [],
              data?.tx || []
            );
            const allCurrencyCodes = Array.from(
              new Set([...effectiveCurrencies.map((c) => c.code), ...Object.keys(fxStats)])
            );

            return (
              <div
                className={`p-5 sm:p-6 rounded-[2rem] border ${t.border} ${t.cardInner} hl-card relative overflow-hidden bg-gradient-to-br ${
                  ui.isDark ? 'from-[#0EA5E9]/10' : 'from-[#E0F2FE]/80'
                } to-transparent`}
              >
                <div className="flex justify-between items-center mb-4 relative z-10 gap-2">
                  <h3 className="font-extrabold text-sm flex items-center gap-2 tracking-wider text-[#0284C7] dark:text-[#38BDF8] truncate">
                    <Plane className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {settings.travelTitle?.trim() ? `${settings.travelTitle.trim()} · 儀表板` : '旅程外幣儀表板'}
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => updateUi({ modal: 'settings' })}
                    className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#0EA5E9]/10 text-[#0284C7] dark:text-[#38BDF8] border border-[#0EA5E9]/20 active:scale-95 transition-all"
                  >
                    旅程設定
                  </button>
                </div>

                <div className="space-y-4 relative z-10">
                  <div className="border-b border-dashed border-[#0EA5E9]/25 pb-4 space-y-3">
                    <div className="flex justify-between items-end gap-2">
                      <span className={`text-xs font-bold ${t.textM}`}>旅程總支出 (TWD)</span>
                      <span className="font-black text-3xl text-[#0284C7] dark:text-[#38BDF8] drop-shadow-sm">
                        {mAmt(travelSpent.toLocaleString())}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div
                        className={`px-3 py-2 rounded-xl border ${
                          ui.isDark ? 'bg-black/20 border-white/5' : 'bg-white/80 border-white'
                        }`}
                      >
                        <span className={`text-[10px] font-bold ${t.textM} block`}>外幣消費 (折合台幣)</span>
                        <span className="font-black text-sm text-[#0284C7] dark:text-[#38BDF8]">
                          {mAmt(foreignTwdTotal.toLocaleString())}
                        </span>
                      </div>
                      <div
                        className={`px-3 py-2 rounded-xl border ${
                          ui.isDark ? 'bg-black/20 border-white/5' : 'bg-white/80 border-white'
                        }`}
                      >
                        <span className={`text-[10px] font-bold ${t.textM} block`}>台幣 / 刷卡支出</span>
                        <span className={`font-black text-sm ${t.text}`}>
                          {mAmt(twdCardTotal.toLocaleString())}
                        </span>
                      </div>
                    </div>

                    {travelBudget > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex justify-between items-center text-[11px] font-bold">
                          <span className={t.textM}>
                            預算 {mAmt(travelBudget.toLocaleString())} ({budgetPct}%)
                          </span>
                          <span className={budgetRemain < 0 ? 'text-rose-500 font-black' : 'text-emerald-500 font-black'}>
                            {budgetRemain < 0
                              ? `超支 ${mAmt(Math.abs(budgetRemain).toLocaleString())}`
                              : `剩餘 ${mAmt(budgetRemain.toLocaleString())}`}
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

                    {totalDays > 0 && (
                      <div className="flex items-center justify-between text-[11px] font-bold pt-0.5">
                        <span className={t.textM}>
                          日均 <strong className={t.text}>{mAmt(dailyAvg.toLocaleString())}</strong>/天
                        </span>
                        {safeDailyRemain !== null ? (
                          <span className="text-[#0284C7] dark:text-[#38BDF8]">
                            剩 {remainingDays} 天 · 每日可用 {mAmt(safeDailyRemain.toLocaleString())}
                          </span>
                        ) : (
                          <span className={t.textM}>共 {totalDays} 天</span>
                        )}
                      </div>
                    )}
                  </div>

                  {allCurrencyCodes.length === 0 ? (
                    <div className={`text-center text-xs font-bold ${t.textM} py-3 space-y-2`}>
                      <p>尚未加入旅行幣別，請至旅程設定或先建立外幣儲備</p>
                      <button
                        type="button"
                        onClick={() => updateUi({ modal: 'fx_reserve', selectedItem: null })}
                        className="px-3.5 py-1.5 rounded-full text-[11px] font-black bg-[#0EA5E9]/15 text-[#0284C7] dark:text-[#38BDF8]"
                      >
                        + 建立外幣儲備
                      </button>
                    </div>
                  ) : (
                    allCurrencyCodes.map((code) => {
                      const spentFx = fxStats[code] || 0;
                      const currCfg = effectiveCurrencies.find((c) => c.code === code);
                      const isLinked = Boolean(currCfg?.linkedReserve && currCfg?.reserveSummary);
                      const resSum = currCfg?.reserveSummary;
                      const cashBudget = Number(currCfg?.cashBudget) || 0;
                      const cashRemain = cashBudget - spentFx;
                      const cashPct = cashBudget > 0 ? Math.round((spentFx / cashBudget) * 100) : 0;
                      const countryName = getCurrencyName(code);
                      const countryCode = CURRENCY_COUNTRY_CODE[code] || 'un';
                      const flagUrl = `https://flagcdn.com/w80/${countryCode}.png`;

                      return (
                        <div
                          key={code}
                          className={`relative p-4 rounded-[1.5rem] border ${
                            ui.isDark ? 'bg-[#162032]/90 border-[#23324A]' : 'bg-white/85 border-[#D5E8F6]'
                          } shadow-sm backdrop-blur-xl overflow-hidden space-y-2.5`}
                        >
                          <div className="flex items-center">
                            <div className="flex items-center gap-3 flex-1 min-w-0 relative z-10">
                              <div
                                className={`w-11 h-11 rounded-full ${
                                  ui.isDark ? 'bg-[#0E1522]' : 'bg-white'
                                } flex items-center justify-center shadow-md border ${
                                  ui.isDark ? 'border-white/10' : 'border-[#D5E8F6]'
                                } shrink-0 overflow-hidden p-0.5`}
                              >
                                <img src={flagUrl} alt={code} className="w-full h-full object-cover rounded-full" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-[10px] font-black text-[#0284C7] dark:text-[#38BDF8] truncate">
                                  {isLinked
                                    ? `🔗 ${resSum.avgRate > 0 ? `儲備均價 ${resSum.avgRate}` : '本身自有'}`
                                    : `${countryName}${currCfg?.rate ? ` · 匯率 ${currCfg.rate}` : ''}`}
                                </div>
                                <span className={`font-black text-lg leading-none ${t.text}`}>
                                  {getCurrencyUnitName(code)} {code}
                                </span>
                              </div>
                            </div>
                            <div className="text-right shrink-0 relative z-10">
                              <span className={`text-[10px] font-bold ${t.textM} block`}>本趟已花</span>
                              <span className="font-black text-xl text-[#0284C7] dark:text-[#38BDF8]">
                                {maskAmount(
                                  spentFx.toLocaleString(undefined, {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 2
                                  }),
                                  isPrivacy
                                )}
                              </span>
                            </div>
                          </div>

                          {isLinked ? (
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-dashed border-[#0EA5E9]/25">
                              <div className="text-[11px] font-bold min-w-0 truncate">
                                <span className={t.textM}>儲備剩餘 </span>
                                <span className={resSum.holding < 0 ? 'text-rose-500 font-black' : 'text-emerald-500 font-black'}>
                                  {resSum.holding < 0
                                    ? `不足 ${maskAmount(Math.abs(resSum.holding).toLocaleString(undefined, { maximumFractionDigits: 2 }), isPrivacy)}`
                                    : maskAmount(resSum.holding.toLocaleString(undefined, { maximumFractionDigits: 2 }), isPrivacy)}{' '}
                                  {code}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateUi({ modal: 'fx_reserve', selectedItem: { code } })}
                                className="shrink-0 text-[10px] font-black px-2.5 py-1 rounded-lg bg-[#0EA5E9]/10 text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#0EA5E9]/20 active:scale-95 transition-all"
                              >
                                查看 / 換匯
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1.5 pt-2 border-t border-dashed border-[#0EA5E9]/20">
                              {cashBudget > 0 && (
                                <>
                                  <div className="flex justify-between items-center text-[11px] font-bold">
                                    <span className={t.textM}>
                                      已換 {maskAmount(cashBudget.toLocaleString(), isPrivacy)} {code}
                                    </span>
                                    <span className={cashRemain < 0 ? 'text-rose-500 font-black' : 'text-emerald-500 font-black'}>
                                      {cashRemain < 0
                                        ? `現金超支 ${maskAmount(Math.abs(cashRemain).toLocaleString(undefined, { maximumFractionDigits: 2 }), isPrivacy)}`
                                        : `剩餘 ${maskAmount(cashRemain.toLocaleString(undefined, { maximumFractionDigits: 2 }), isPrivacy)} ${code}`}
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
                                </>
                              )}
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => updateUi({ modal: 'fx_reserve', selectedItem: null })}
                                  className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-[#0EA5E9]/10 text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#0EA5E9]/20 active:scale-95 transition-all"
                                >
                                  + 建儲備
                                </button>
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

        {/* 單層建築感預算配置卡（消除多層嵌套卡片與紫色衝突） */}
        {!settings.travelMode && !isCompactHome && (
          <div className={`hl-card hl-sheen rounded-[1.85rem] border ${t.border} ${t.cardInner} overflow-hidden`}>
            <div className={`px-5 py-3.5 border-b ${t.border} flex items-center justify-between gap-2`}>
              <span className={`text-[11px] font-extrabold tracking-widest uppercase ${t.textM}`}>
                本月預算配置
              </span>
              {accountScope.mode !== 'all' && scopeBadgeLabel && (
                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${t.bg} border ${t.border} ${t.primaryText} truncate max-w-[60%]`}>
                  {scopeBadgeLabel}
                </span>
              )}
            </div>

            {accountScope.mode === 'all' ? (
              <div className="p-4 space-y-3">
                <div
                  className={`relative overflow-hidden p-4 rounded-[1.4rem] border space-y-2.5 ${
                    ui.isDark
                      ? 'border-indigo-400/25 bg-gradient-to-br from-indigo-500/[0.15] via-[#1C2135] to-[#161926]'
                      : 'border-indigo-200/75 bg-gradient-to-br from-indigo-50/90 via-white to-white shadow-sm'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-indigo-500/15 blur-[24px] pointer-events-none"
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 dark:text-indigo-300 ring-1 ring-indigo-400/20 flex items-center justify-center shrink-0">
                        <Home className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <span className={`text-sm font-extrabold ${t.text} block whitespace-nowrap`}>共同家用</span>
                        <span className={`hl-num text-[10px] font-bold ${t.textM} block whitespace-nowrap`}>
                          可用 {mAmt(fourSteps.joint.usable.toLocaleString())}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-[10px] font-bold ${t.textM} block`}>剩餘</span>
                      <span
                        className={`hl-num font-black text-lg xl:text-xl leading-tight tracking-tight whitespace-nowrap ${
                          fourSteps.joint.remain < 0 ? 'text-rose-500' : t.text
                        }`}
                      >
                        {maskAmount(
                          `${fourSteps.joint.remain < 0 ? '−' : ''}$${Math.abs(fourSteps.joint.remain).toLocaleString()}`,
                          isPrivacy
                        )}
                      </span>
                    </div>
                  </div>
                  {fourSteps.joint.usable > 0 && (
                    <div className={`relative z-10 w-full h-1.5 rounded-full overflow-hidden ${ui.isDark ? 'bg-white/[0.08]' : 'bg-stone-200/80'}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          fourSteps.joint.remain < 0
                            ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'
                            : 'bg-indigo-500 dark:bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.45)]'
                        }`}
                        style={{
                          width: `${Math.max(0, Math.min(100, Math.round((fourSteps.joint.remain / fourSteps.joint.usable) * 100)))}%`
                        }}
                      />
                    </div>
                  )}
                </div>

                <div
                  className={`relative overflow-hidden p-4 rounded-[1.4rem] border space-y-2.5 ${
                    ui.isDark
                      ? 'border-emerald-400/25 bg-gradient-to-br from-emerald-500/[0.15] via-[#172628] to-[#151A22]'
                      : 'border-emerald-200/75 bg-gradient-to-br from-emerald-50/90 via-white to-white shadow-sm'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-emerald-500/15 blur-[24px] pointer-events-none"
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-400/20 flex items-center justify-center shrink-0">
                        <Wallet className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <span className={`text-sm font-extrabold ${t.text} block whitespace-nowrap`}>個人零用</span>
                        <span className={`hl-num text-[10px] font-bold ${t.textM} block whitespace-nowrap`}>
                          可用 {mAmt(fourSteps.personal.usable.toLocaleString())}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-[10px] font-bold ${t.textM} block`}>剩餘</span>
                      <span
                        className={`hl-num font-black text-lg xl:text-xl leading-tight tracking-tight whitespace-nowrap ${
                          fourSteps.personal.remain < 0 ? 'text-rose-500' : t.text
                        }`}
                      >
                        {maskAmount(
                          `${fourSteps.personal.remain < 0 ? '−' : ''}$${Math.abs(fourSteps.personal.remain).toLocaleString()}`,
                          isPrivacy
                        )}
                      </span>
                    </div>
                  </div>
                  {fourSteps.personal.usable > 0 && (
                    <div className={`relative z-10 w-full h-1.5 rounded-full overflow-hidden ${ui.isDark ? 'bg-white/[0.08]' : 'bg-stone-200/80'}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          fourSteps.personal.remain < 0
                            ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'
                            : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.45)]'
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
              <div className="p-4 space-y-2.5">
                <div className="flex justify-between items-center gap-2 px-2 py-1.5">
                  <span className={`flex items-center gap-2 text-xs font-bold ${t.textM} whitespace-nowrap`}>
                    <span className={`w-7 h-7 rounded-lg ${t.bg} border ${t.border} flex items-center justify-center shrink-0`}>
                      <Layers className="w-3.5 h-3.5" />
                    </span>
                    {accountScope.mode === 'owner' ? '成員帳戶總預算' : '帳戶總預算'}
                  </span>
                  <span className="hl-num font-black text-base whitespace-nowrap">
                    {mAmt(fourSteps.current.total.toLocaleString())}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2 px-2 py-1.5 text-rose-500">
                  <span className="flex items-center gap-2 text-xs font-bold whitespace-nowrap">
                    <span className="w-7 h-7 rounded-lg bg-rose-500/12 border border-rose-500/20 flex items-center justify-center shrink-0">
                      <ReceiptText className="w-3.5 h-3.5" />
                    </span>
                    已扣固定帳單
                  </span>
                  <span className="hl-num font-black text-base whitespace-nowrap">
                    {maskAmount(`−$${fourSteps.current.bills.toLocaleString()}`, isPrivacy)}
                  </span>
                </div>
                <div className={`flex justify-between items-center gap-2 px-2 pt-1.5 pb-3 text-emerald-600 dark:text-emerald-400 border-b border-dashed ${t.border}`}>
                  <span className="flex items-center gap-2 text-xs font-bold whitespace-nowrap">
                    <span className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center shrink-0">
                      <PiggyBank className="w-3.5 h-3.5" />
                    </span>
                    已扣目標存款
                  </span>
                  <span className="hl-num font-black text-base whitespace-nowrap">
                    {maskAmount(`−$${fourSteps.current.savings.toLocaleString()}`, isPrivacy)}
                  </span>
                </div>
                <div
                  className={`flex justify-between items-center gap-2 px-3 py-2.5 rounded-2xl border ${
                    ui.isDark ? 'bg-white/[0.03] border-white/[0.06]' : 'bg-stone-50/90 border-stone-200/70'
                  }`}
                >
                  <span className={`flex items-center gap-2 text-sm font-extrabold ${t.text} whitespace-nowrap`}>
                    <Sparkles className={`w-4 h-4 ${t.primaryText}`} />
                    分配日常可用
                  </span>
                  <span className={`hl-num font-black text-xl xl:text-2xl ${t.primaryText} whitespace-nowrap`}>
                    {mAmt(fourSteps.current.usable.toLocaleString())}
                  </span>
                </div>
              </div>
            )}

            <div className={`${t.bg} border-t ${t.border} px-5 py-4 space-y-2`}>
              <div className="flex justify-between items-center gap-2">
                <span className={`text-xs font-bold ${t.textM} whitespace-nowrap shrink-0`}>
                  {accountScope.mode === 'owner' ? '成員預算總剩餘' : '目前帳戶總剩餘'}
                </span>
                <span
                  className={`hl-num font-black text-lg xl:text-xl whitespace-nowrap ${
                    fourSteps.current.remain < 0 ? 'text-rose-500' : t.text
                  }`}
                >
                  {maskAmount(
                    `${fourSteps.current.remain < 0 ? '−' : ''}$${Math.abs(fourSteps.current.remain).toLocaleString()}`,
                    isPrivacy
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className={`text-xs font-bold ${t.textM} whitespace-nowrap shrink-0`}>建議每日安全額度</span>
                <span className="hl-num font-black text-base xl:text-lg text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  {mAmt(fourSteps.safeDailySpend.toLocaleString())}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 分類預算進度卡片（有設定時顯示） */}
        {!settings.travelMode && !isCompactHome && categoryBudgetItems.length > 0 && (
          <div className={`hl-card p-5 rounded-[1.85rem] border ${t.border} ${t.cardInner} space-y-3`}>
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
                      <span className={`hl-num ${isOver ? 'text-rose-500' : isWarn ? 'text-amber-500' : t.textM}`}>
                        {isPrivacy
                          ? `•••• (${item.pct}%)`
                          : `$${item.spent.toLocaleString()} / $${item.limit.toLocaleString()} (${item.pct}%)`}
                      </span>
                    </div>
                    <div className={`h-1.5 w-full rounded-full overflow-hidden ${ui.isDark ? 'bg-white/[0.08]' : 'bg-stone-200/80'}`}>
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
          <AccountFilterBar
            accounts={activeAccounts}
            selectedId={ui.filterAccount}
            onSelect={(id) => updateUi({ filterAccount: id })}
            isDark={ui.isDark}
            t={t}
          />
          {settings.travelMode && (
            <div className={`hl-card flex p-1.5 rounded-2xl border ${t.border} ${t.cardInner} gap-1`}>
              {[
                { id: 'all', label: '全幣別' },
                { id: 'twd', label: '台幣明細' },
                { id: 'foreign', label: '外幣明細' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => updateUi({ filterCurrency: opt.id })}
                  className={`flex-1 py-2 font-extrabold text-xs sm:text-sm rounded-xl transition-all active:scale-95 ${
                    (ui.filterCurrency || 'all') === opt.id
                      ? `${t.primary} ${t.primaryBtnText} shadow-sm`
                      : `${t.textM} hover:opacity-80`
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
);

export default HomeDashboard;
