import React from 'react';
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
  AlertTriangle
} from 'lucide-react';
import { CURRENCY_COUNTRY_CODE, getCurrencyName, getCurrencyUnitName } from '../../../config/constants';
import { calcPercentChange, maskAmount, resolveEffectiveTravelCurrencies } from '../../../utils/formatters';
import { hapticTap } from '../../../utils/haptics';
import { AnimatedNumber } from '../../common/UI';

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
    const now = new Date();
    const isCurrentMonth =
      ui.date.getFullYear() === now.getFullYear() && ui.date.getMonth() === now.getMonth();
    const mAmt = (val) => maskAmount(`$${val}`, isPrivacy);

    return (
      <div className="w-full md:w-[37%] lg:w-[35%] md:min-w-[290px] flex flex-col gap-5 shrink-0">
        {/* 日期標題（日常模式：快切上/下月；旅行模式：旅程名稱與結束旅程） */}
        <div
          className={`hl-card px-4 sm:px-5 py-4 rounded-[2rem] border ${t.border} ${t.cardInner} relative overflow-hidden`}
        >
          <div
            className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${
              settings.travelMode
                ? 'from-[#0EA5E9]/15'
                : ui.isDark
                  ? 'from-indigo-500/10'
                  : 'from-[#E3B59B]/20'
            } to-transparent rounded-full blur-[40px] pointer-events-none`}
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
            <div className="flex flex-col items-center gap-2 relative z-10">
              <div className="w-full flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label="上個月"
                  onClick={() => {
                    hapticTap();
                    updateUi({ date: new Date(ui.date.getFullYear(), ui.date.getMonth() - 1, 1) });
                  }}
                  className={`p-2 rounded-full border ${t.border} ${t.bg} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all shrink-0`}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateUi({ modal: 'date' })}
                  className={`flex items-center gap-1.5 font-black text-xl sm:text-2xl ${t.text} active:scale-95 transition-all whitespace-nowrap`}
                >
                  {`${ui.date.getFullYear()}年${ui.date.getMonth() + 1}月`}
                  <ChevronDown className="w-5 h-5 opacity-70" />
                </button>
                <button
                  type="button"
                  aria-label="下個月"
                  onClick={() => {
                    hapticTap();
                    updateUi({ date: new Date(ui.date.getFullYear(), ui.date.getMonth() + 1, 1) });
                  }}
                  className={`p-2 rounded-full border ${t.border} ${t.bg} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all shrink-0`}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
              {!isCurrentMonth && (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    updateUi({ date: new Date() });
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-black ${t.primary} ${t.primaryBtnText} shadow-sm active:scale-95 transition-all`}
                >
                  回本月
                </button>
              )}
            </div>
          )}
        </div>

        {/* 總收入與總支出（日常模式顯示，旅行模式改由專屬旅程儀表板統整） */}
        {!settings.travelMode &&
          (() => {
            const incMom = prevMonthStats ? calcPercentChange(hStats.inc, prevMonthStats.inc) : null;
            const expMom = prevMonthStats ? calcPercentChange(hStats.exp, prevMonthStats.exp) : null;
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
                    {isPrivacy ? '' : '$'}
                    <AnimatedNumber value={hStats.inc} masked={isPrivacy} />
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
                    {isPrivacy ? '' : '$'}
                    <AnimatedNumber value={hStats.exp} masked={isPrivacy} />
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

        {/* 實際結餘（僅日常模式顯示，避免旅行模式誤顯示「本期入不敷出」） */}
        {!settings.travelMode &&
          (() => {
            const net = hStats.inc - hStats.exp;
            const savingRate = hStats.inc > 0 ? Math.round((net / hStats.inc) * 100) : null;
            const expRatio =
              hStats.inc > 0 ? Math.min(100, Math.round((hStats.exp / hStats.inc) * 100)) : hStats.exp > 0 ? 100 : 0;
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
                  {!isPrivacy && (
                    <span className={`text-[0.55em] align-top mr-0.5 ${t.textM}`}>$</span>
                  )}
                  <AnimatedNumber value={net} masked={isPrivacy} />
                </h2>
                <div className="relative z-10 mt-4 space-y-1.5">
                  <div
                    className={`w-full h-1.5 rounded-full overflow-hidden ${ui.isDark ? 'bg-white/[0.06]' : 'bg-stone-100'}`}
                  >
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
                        {mAmt(fourSteps.joint.usable.toLocaleString())}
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
                      {maskAmount(
                        `${fourSteps.joint.remain < 0 ? '−' : ''}$${Math.abs(fourSteps.joint.remain).toLocaleString()}`,
                        isPrivacy
                      )}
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
                        {mAmt(fourSteps.personal.usable.toLocaleString())}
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
                      {maskAmount(
                        `${fourSteps.personal.remain < 0 ? '−' : ''}$${Math.abs(fourSteps.personal.remain).toLocaleString()}`,
                        isPrivacy
                      )}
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
                  <span className="font-black text-lg whitespace-nowrap">
                    {mAmt(fourSteps.current.total.toLocaleString())}
                  </span>
                </div>
                <div className="flex justify-between items-end gap-2 text-rose-500">
                  <span className="text-xs font-bold whitespace-nowrap">已扣固定帳單</span>
                  <span className="font-black text-lg whitespace-nowrap">
                    {maskAmount(`−$${fourSteps.current.bills.toLocaleString()}`, isPrivacy)}
                  </span>
                </div>
                <div className="flex justify-between items-end gap-2 text-emerald-500 border-b border-dashed border-stone-200 dark:border-stone-700 pb-4">
                  <span className="text-xs font-bold whitespace-nowrap">已扣目標存款</span>
                  <span className="font-black text-lg whitespace-nowrap">
                    {maskAmount(`−$${fourSteps.current.savings.toLocaleString()}`, isPrivacy)}
                  </span>
                </div>
                <div className="flex justify-between items-end gap-2 pt-2">
                  <span className={`text-sm font-bold ${t.text} whitespace-nowrap`}>分配日常可用</span>
                  <span className="font-black text-2xl xl:text-3xl text-indigo-500 whitespace-nowrap">
                    {mAmt(fourSteps.current.usable.toLocaleString())}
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
                  {maskAmount(
                    `${fourSteps.current.remain < 0 ? '−' : ''}$${Math.abs(fourSteps.current.remain).toLocaleString()}`,
                    isPrivacy
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className={`text-xs font-bold ${t.textM} whitespace-nowrap shrink-0`}>建議每日安全額度</span>
                <span className="font-black text-lg xl:text-xl text-emerald-500 whitespace-nowrap">
                  {mAmt(fourSteps.safeDailySpend.toLocaleString())}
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
                        {isPrivacy
                          ? `•••• (${item.pct}%)`
                          : `$${item.spent.toLocaleString()} / $${item.limit.toLocaleString()} (${item.pct}%)`}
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
    );
  }
);

export default HomeDashboard;
