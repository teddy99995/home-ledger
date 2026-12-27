import React, { useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ArrowRightLeft,
  ArrowRight,
  Loader2,
  Sparkles,
  Share2,
  CheckCircle2,
  Send,
  MessageSquare
} from 'lucide-react';
import { LineChart, MonthlyBarChart, NetWorthChart, PayerStatsCard } from '../charts/Charts';
import { calcPercentChange, maskAmount } from '../../utils/formatters';

const QUICK_AI_QUESTIONS = [
  '近三個月哪個分類花最多？',
  '本月飲料和餐飲一共花了多少？',
  '我們的儲蓄率健康嗎？有什麼省錢建議？'
];

const StatsView = React.memo(
  ({
    ui,
    updateUi,
    settings,
    activeAccounts,
    filteredBaseTxs,
    filteredAllTxs,
    tStats,
    prevMonthStats,
    chartData,
    yearTrendData,
    payerStats,
    scopedTotalAssets,
    selectedAccountName,
    settlement,
    onSettleNow,
    isAiLoading,
    aiAnalysis,
    handleCallAI,
    onAskAI,
    aiQaAnswer,
    isAiQaLoading,
    handleOpenTx,
    t
  }) => {
    const [aiQuestion, setAiQuestion] = useState('');
    const categoryBudgets = settings.categoryBudgets || {};
    const isPrivacy = Boolean(ui.isPrivacy);
    const mAmt = (val) => maskAmount(`$${val}`, isPrivacy);

    const handleSubmitQuestion = async (q) => {
      const trimmed = (q ?? aiQuestion).trim();
      if (!trimmed || isAiQaLoading) return;
      setAiQuestion(trimmed);
      await onAskAI(trimmed);
    };

    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* 帳戶與幣別雙層篩選器 */}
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

        {/* 日期模式切換 */}
        <div
          className={`flex ${t.cardInner} p-1.5 rounded-2xl border ${t.border} shadow-sm overflow-x-auto hide-scrollbar gap-1`}
        >
          {[
            { id: 'month', label: '當月分析' },
            { id: 'calendar', label: '行事曆' },
            { id: 'year', label: '年度總結' },
            { id: 'custom', label: '自訂區間' }
          ].map((v) => (
            <button
              key={v.id}
              onClick={() => updateUi({ statsView: v.id })}
              className={`shrink-0 flex-1 px-2 py-3 rounded-xl text-sm font-bold transition-all ${
                ui.statsView === v.id ? `${t.bg} ${t.text} shadow-md` : t.textM
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>

        {/* 日期選取列 + 月報分享卡按鈕 */}
        <div className="flex justify-between items-center gap-2 px-1 flex-wrap">
          {ui.statsView === 'custom' ? (
            <div className="flex gap-2 w-full items-center">
              <div className="relative flex-1 group">
                <div
                  className={`flex items-center justify-between p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm group-focus-within:ring-2 ${t.ring} transition-all`}
                >
                  <div className="flex items-center gap-2">
                    <Calendar className={`w-5 h-5 ${t.textM}`} />
                    <span className={`font-bold text-sm ${ui.dateRange.start ? t.text : t.textM}`}>
                      {ui.dateRange.start ? ui.dateRange.start.replace(/-/g, '/') : '開始日期'}
                    </span>
                  </div>
                </div>
                <input
                  type="date"
                  value={ui.dateRange.start}
                  onChange={(e) =>
                    updateUi({ dateRange: { ...ui.dateRange, start: e.target.value } })
                  }
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <span className={`self-center ${t.textM} font-bold`}>至</span>
              <div className="relative flex-1 group">
                <div
                  className={`flex items-center justify-between p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm group-focus-within:ring-2 ${t.ring} transition-all`}
                >
                  <div className="flex items-center gap-2">
                    <Calendar className={`w-5 h-5 ${t.textM}`} />
                    <span className={`font-bold text-sm ${ui.dateRange.end ? t.text : t.textM}`}>
                      {ui.dateRange.end ? ui.dateRange.end.replace(/-/g, '/') : '結束日期'}
                    </span>
                  </div>
                </div>
                <input
                  type="date"
                  value={ui.dateRange.end}
                  onChange={(e) =>
                    updateUi({ dateRange: { ...ui.dateRange, end: e.target.value } })
                  }
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>
          ) : (
            <button
              onClick={() => updateUi({ modal: 'date' })}
              className={`flex items-center gap-1.5 font-bold text-lg ${t.cardInner} px-5 py-2.5 rounded-xl shadow-sm border ${t.border} active:scale-95 transition-all`}
            >
              {ui.date.getFullYear()}年
              {ui.statsView === 'year' ? '全年度' : `${ui.date.getMonth() + 1}月`}{' '}
              <ChevronDown className="w-5 h-5 ml-1" />
            </button>
          )}

          {ui.statsView !== 'calendar' && (
            <button
              onClick={() => updateUi({ modal: 'summary_card' })}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95 transition-all hover:brightness-110`}
            >
              <Share2 className="w-4 h-4" /> 產生小結分享卡
            </button>
          )}
        </div>

        {/* 互動式年度折線圖 */}
        {ui.statsView === 'year' && (
          <LineChart data={yearTrendData} scopeLabel={selectedAccountName} isPrivacy={isPrivacy} t={t} />
        )}

        {/* 近 6 個月收支長條對比 & 資產淨值/餘額趨勢 */}
        {ui.statsView !== 'calendar' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MonthlyBarChart
              allTxs={filteredAllTxs}
              baseDate={ui.date}
              scopeLabel={selectedAccountName}
              isPrivacy={isPrivacy}
              t={t}
            />
            <NetWorthChart
              allTxs={filteredAllTxs}
              totalAssets={scopedTotalAssets}
              baseDate={ui.date}
              filterAccount={ui.filterAccount}
              scopeLabel={selectedAccountName}
              isPrivacy={isPrivacy}
              t={t}
            />
          </div>
        )}

        {/* 行事曆視角 */}
        {ui.statsView === 'calendar' && (
          <div
            className={`hl-card ${t.cardInner} p-2.5 sm:p-5 rounded-[2rem] border ${t.border} animate-in fade-in zoom-in-95 duration-300`}
          >
            <div className="grid grid-cols-7 gap-1 text-center mb-2.5">
              {['日', '一', '二', '三', '四', '五', '六'].map((d) => (
                <div key={d} className={`text-xs font-black ${t.textM}`}>
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {(() => {
                const year = ui.date.getFullYear();
                const month = ui.date.getMonth();
                const firstDay = new Date(year, month, 1).getDay();
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const days = Array(firstDay)
                  .fill(null)
                  .concat(Array.from({ length: daysInMonth }, (_, i) => i + 1));

                const dailyData = {};
                filteredBaseTxs.forEach((tx) => {
                  const day = parseInt(tx.date.split('-')[2], 10);
                  if (!dailyData[day]) dailyData[day] = { exp: 0, inc: 0 };
                  if (tx.type === 'expense') dailyData[day].exp += tx.amount;
                  if (tx.type === 'income') dailyData[day].inc += tx.amount;
                });

                const formatCalAmt = (n) => {
                  const v = Math.round(n);
                  if (v >= 10000) return `${(v / 10000).toFixed(v >= 100000 ? 0 : 1).replace(/\.0$/, '')}萬`;
                  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`;
                  return String(v);
                };

                const now = new Date();
                return days.map((d, i) => (
                  <div
                    key={i}
                    onClick={() =>
                      d &&
                      updateUi({
                        searchDateStart: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
                        searchDateEnd: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
                        tab: 'home'
                      })
                    }
                    className={`min-h-[72px] sm:min-h-[80px] p-0.5 sm:p-2 rounded-xl sm:rounded-2xl border ${
                      d
                        ? `${t.border} ${t.bg} hover:shadow-md cursor-pointer transition-all active:scale-95 flex flex-col`
                        : 'border-transparent'
                    }`}
                  >
                    {d && (
                      <>
                        <span
                          className={`text-[11px] font-black w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded-full mb-1 ${
                            now.getDate() === d && now.getMonth() === month && now.getFullYear() === year
                              ? `${t.primary} ${t.primaryBtnText} shadow-sm`
                              : t.textM
                          }`}
                        >
                          {d}
                        </span>
                        <div className="mt-auto space-y-0.5 w-full overflow-hidden">
                          {dailyData[d]?.inc > 0 && (
                            <p
                              title={isPrivacy ? '收入已隱藏' : `收入 $${dailyData[d].inc.toLocaleString()}`}
                              className="text-[8.5px] sm:text-[10px] font-black tracking-tighter text-emerald-500 bg-emerald-500/10 rounded px-[2px] sm:px-1 py-0.5 w-full text-center sm:text-right leading-tight whitespace-nowrap truncate"
                            >
                              {isPrivacy ? '•••' : `+${formatCalAmt(dailyData[d].inc)}`}
                            </p>
                          )}
                          {dailyData[d]?.exp > 0 && (
                            <p
                              title={isPrivacy ? '支出已隱藏' : `支出 $${dailyData[d].exp.toLocaleString()}`}
                              className="text-[8.5px] sm:text-[10px] font-black tracking-tighter text-rose-500 bg-rose-500/10 rounded px-[2px] sm:px-1 py-0.5 w-full text-center sm:text-right leading-tight whitespace-nowrap truncate"
                            >
                              {isPrivacy ? '•••' : `-${formatCalAmt(dailyData[d].exp)}`}
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ));
              })()}
            </div>
          </div>
        )}

        {/* 收支動態切換 */}
        <div className={`hl-card flex ${t.cardInner} p-1.5 rounded-2xl border ${t.border}`}>
          <button
            onClick={() => updateUi({ chartView: 'expense' })}
            className={`flex-1 py-3 rounded-xl text-sm font-extrabold transition-all active:scale-[0.98] ${
              ui.chartView === 'expense' ? 'bg-rose-500/15 text-rose-500 shadow-sm' : t.textM
            }`}
          >
            支出分析
          </button>
          <button
            onClick={() => updateUi({ chartView: 'income' })}
            className={`flex-1 py-3 rounded-xl text-sm font-extrabold transition-all active:scale-[0.98] ${
              ui.chartView === 'income' ? 'bg-emerald-500/15 text-emerald-500 shadow-sm' : t.textM
            }`}
          >
            收入分析
          </button>
        </div>

        {/* 雙同心圓環儀表板 + 分類明細（含 MoM 漲跌幅） */}
        <div
          className={`hl-card ${t.cardInner} rounded-[2rem] p-5 sm:p-7 border ${t.border} flex flex-col items-center relative overflow-hidden`}
        >
          <div
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-[80px] opacity-20 pointer-events-none transition-colors duration-1000 ${
              ui.chartView === 'expense' ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
          />

          <div className="relative w-60 h-60 flex items-center justify-center mb-6 z-10">
            <svg className="w-full h-full transform -rotate-90 drop-shadow-xl" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="transparent"
                stroke={ui.isDark ? '#2B3142' : '#F2EDE4'}
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="transparent"
                stroke="#10B981"
                strokeWidth="8"
                strokeDasharray="263.89"
                strokeDashoffset={263.89 * (1 - tStats.inc / (Math.max(tStats.inc, tStats.exp) || 1))}
                className={`donut-ring ${ui.chartView === 'expense' ? 'opacity-25' : 'opacity-100'}`}
              />
              <circle
                cx="50"
                cy="50"
                r="30"
                fill="transparent"
                stroke={ui.isDark ? '#2B3142' : '#F2EDE4'}
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r="30"
                fill="transparent"
                stroke="#F43F5E"
                strokeWidth="8"
                strokeDasharray="188.49"
                strokeDashoffset={188.49 * (1 - tStats.exp / (Math.max(tStats.inc, tStats.exp) || 1))}
                className={`donut-ring ${ui.chartView === 'income' ? 'opacity-25' : 'opacity-100'}`}
              />
            </svg>

            <div className="absolute flex flex-col items-center justify-center text-center">
              <span
                className={`text-[10px] font-black px-3 py-1 rounded-full mb-1 tracking-widest ${
                  ui.chartView === 'expense'
                    ? 'bg-rose-500/15 text-rose-500'
                    : 'bg-emerald-500/15 text-emerald-500'
                }`}
              >
                {ui.chartView === 'expense' ? '內圈 · 總支出' : '外圈 · 總收入'}
              </span>
              <span className={`text-3xl sm:text-4xl font-black mt-0.5 tracking-tight ${t.text}`}>
                {mAmt((ui.chartView === 'expense' ? tStats.exp : tStats.inc).toLocaleString())}
              </span>
            </div>
          </div>

          <div
            className={`w-full relative z-10 rounded-[1.5rem] border ${t.border} ${t.bg} flex flex-col overflow-hidden`}
          >
            {chartData.length === 0 ? (
              <div className={`text-center text-sm font-bold ${t.textM} py-10`}>目前沒有資料</div>
            ) : (
              chartData.map((item, idx, arr) => {
                const catBudget =
                  ui.chartView === 'expense' && ui.statsView === 'month'
                    ? Number(categoryBudgets[item.name] || 0)
                    : 0;
                const isOverBudget = catBudget > 0 && item.value > catBudget;

                // MoM 分類漲跌幅（僅當月分析顯示）
                const prevCatVal =
                  ui.statsView === 'month' && prevMonthStats
                    ? ui.chartView === 'expense'
                      ? prevMonthStats.expCat?.[item.name] || 0
                      : prevMonthStats.incCat?.[item.name] || 0
                    : 0;
                const momPct =
                  ui.statsView === 'month' ? calcPercentChange(item.value, prevCatVal) : null;

                return (
                  <React.Fragment key={item.name}>
                    <div
                      onClick={() =>
                        updateUi({ expandedCat: ui.expandedCat === item.name ? null : item.name })
                      }
                      className={`p-3.5 sm:p-4 cursor-pointer ${
                        idx !== arr.length - 1 && ui.expandedCat !== item.name ? `border-b ${t.border}` : ''
                      } hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors space-y-2.5`}
                    >
                      <div className="flex justify-between items-center gap-2">
                        <div className="flex gap-2.5 font-bold text-sm items-center min-w-0 flex-wrap">
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ${
                              ui.chartView === 'income'
                                ? 'bg-emerald-500/15 ring-1 ring-emerald-500/20'
                                : ui.isDark
                                  ? 'bg-[#E3B59B]/10 ring-1 ring-[#E3B59B]/15'
                                  : 'bg-[#FFF4E2] ring-1 ring-[#F5A623]/15'
                            }`}
                          >
                            {item.icon}
                          </span>
                          <span className="font-extrabold">{item.name}</span>
                          {catBudget > 0 && (
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                isOverBudget
                                  ? 'bg-rose-500/15 text-rose-500'
                                  : 'bg-emerald-500/10 text-emerald-500'
                              }`}
                            >
                              預算 {mAmt(catBudget.toLocaleString())}
                            </span>
                          )}
                          {momPct !== null && (
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                ui.chartView === 'expense'
                                  ? momPct > 0
                                    ? 'bg-rose-500/10 text-rose-500'
                                    : 'bg-emerald-500/10 text-emerald-500'
                                  : momPct >= 0
                                    ? 'bg-emerald-500/10 text-emerald-500'
                                    : 'bg-rose-500/10 text-rose-500'
                              }`}
                            >
                              較上月 {momPct >= 0 ? `+${momPct}%` : `${momPct}%`}
                            </span>
                          )}
                          <ChevronDown
                            className={`w-4 h-4 ${t.textM} transition-transform duration-200 ${
                              ui.expandedCat === item.name ? 'rotate-180' : ''
                            }`}
                          />
                        </div>
                        <div className="font-black text-base shrink-0">
                          {mAmt(item.value.toLocaleString())}{' '}
                          <span className={`text-xs font-bold ${t.textM} ml-0.5`}>({item.percentage}%)</span>
                        </div>
                      </div>

                      <div className={`h-1.5 w-full rounded-full ${t.cardInner} overflow-hidden`}>
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isOverBudget
                              ? 'bg-rose-500'
                              : ui.chartView === 'expense'
                                ? 'bg-rose-400'
                                : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, item.percentage)}%` }}
                        />
                      </div>
                    </div>

                    {ui.expandedCat === item.name && (
                      <div
                        className={`px-4 pb-3.5 pt-2 ${t.cardInner} space-y-1.5 ${
                          idx !== arr.length - 1 ? `border-b ${t.border}` : ''
                        }`}
                      >
                        {filteredBaseTxs
                          .filter((tx) => tx.category === item.name && tx.type === ui.chartView)
                          .map((tx) => (
                            <div
                              key={tx.id}
                              onClick={() => handleOpenTx(tx)}
                              className="flex justify-between items-center text-xs py-1.5 border-b border-dashed border-stone-200 dark:border-white/10 last:border-0 cursor-pointer hover:opacity-80"
                            >
                              <div className="flex gap-2 items-center min-w-0">
                                <span className={`font-bold ${t.textM} shrink-0`}>
                                  {tx.date.substring(5).replace('-', '/')}
                                </span>
                                <span className={`font-bold ${t.text} truncate max-w-[180px]`}>
                                  {tx.note || tx.category}
                                </span>
                              </div>
                              <span
                                className={`font-black shrink-0 ${
                                  ui.chartView === 'expense' ? 'text-rose-500' : 'text-emerald-500'
                                }`}
                              >
                                {mAmt(tx.amount.toLocaleString())}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </div>
        </div>

        {/* 家庭成員支出統計 */}
        <PayerStatsCard payerStats={payerStats} isPrivacy={isPrivacy} t={t} />

        {/* 代墊結算（升級：一鍵結清轉帳） */}
        <div className={`hl-card ${t.cardInner} rounded-[2rem] p-6 border ${t.border} space-y-5`}>
          <div>
            <h3 className="font-extrabold text-lg mb-2 flex items-center gap-2">
              <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
                <ArrowRightLeft className="w-5 h-5" />
              </span>
              {ui.statsView === 'month' ? '本月' : ui.statsView === 'year' ? '年度' : '區間'}代墊結算
            </h3>
            <p className={`text-xs ${t.textM} font-bold ${t.bg} border ${t.border} px-3 py-2 rounded-xl`}>
              💡 結算為當前區間內尚未結清之整體平分/分攤紀錄
            </p>
          </div>

          {settlement.status === 'settled' ? (
            <div className="p-5 text-center font-extrabold text-emerald-500 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-base flex items-center justify-center gap-2">
              🎉 帳目完全算清！
            </div>
          ) : (
            <div className="space-y-4">
              <div className={`flex items-center justify-between ${t.bg} rounded-2xl p-5 border ${t.border}`}>
                <div className="flex flex-col items-center">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-sm ${
                      settlement.who === 'husband' ? 'bg-[#EAE0D5]' : 'bg-[#FEF0C7]'
                    }`}
                  >
                    {settlement.who === 'husband' ? '👨' : '👩'}
                  </div>
                  <span className={`text-xs font-bold mt-2 ${t.textM}`}>
                    {settlement.who === 'husband' ? '老公' : '老婆'} (欠款)
                  </span>
                </div>

                <div className="flex flex-col items-center flex-1 px-2 relative">
                  <div className="flex items-center justify-center w-full text-rose-500">
                    <ArrowRight className="w-5 h-5 mr-1 animate-pulse" strokeWidth={3} />
                    <span className="text-3xl font-black mx-1 tracking-tight">
                      {mAmt(Math.round(settlement.amt).toLocaleString())}
                    </span>
                    <ArrowRight className="w-5 h-5 ml-1 animate-pulse" strokeWidth={3} />
                  </div>
                  {settlement.txIds?.length > 0 && (
                    <span className={`text-[10px] font-bold ${t.textM} mt-1`}>
                      共 {settlement.txIds.length} 筆待結清
                    </span>
                  )}
                </div>

                <div className="flex flex-col items-center">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-sm ${
                      settlement.to === 'husband' ? 'bg-[#EAE0D5]' : 'bg-[#FEF0C7]'
                    }`}
                  >
                    {settlement.to === 'husband' ? '👨' : '👩'}
                  </div>
                  <span className={`text-xs font-bold mt-2 ${t.textM}`}>
                    {settlement.to === 'husband' ? '老公' : '老婆'} (代墊)
                  </span>
                </div>
              </div>

              <button
                onClick={onSettleNow}
                className="w-full py-4 rounded-2xl font-black text-sm bg-emerald-500 text-white shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition-all hover:bg-emerald-600"
              >
                <CheckCircle2 className="w-5 h-5" /> 一鍵結清並自動建立轉帳紀錄
              </button>
            </div>
          )}
        </div>

        {/* AI 財務顧問 + 自然語言自由問答 */}
        <div className={`hl-card ${t.cardInner} rounded-[2rem] p-6 border ${t.border} space-y-5`}>
          <button
            onClick={handleCallAI}
            disabled={isAiLoading}
            className={`w-full ${t.primary} ${t.primaryBtnText} py-4 rounded-2xl font-black text-base flex justify-center items-center gap-2 active:scale-[0.98] shadow-md disabled:opacity-50 transition-all hover:brightness-105`}
          >
            {isAiLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <Sparkles className="w-5 h-5" />}{' '}
            產生理財顧問總評
          </button>
          {aiAnalysis && (
            <p className={`p-5 ${t.bg} rounded-2xl text-sm sm:text-base font-bold leading-relaxed border ${t.border}`}>
              {aiAnalysis}
            </p>
          )}

          {/* 自由提問區 */}
          <div className={`pt-4 border-t border-dashed ${t.border} space-y-3`}>
            <h4 className={`font-black text-sm flex items-center gap-2 ${t.text}`}>
              <MessageSquare className="w-4 h-4 text-indigo-500" /> 問問 AI 財務助理
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_AI_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isAiQaLoading}
                  onClick={() => handleSubmitQuestion(q)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border ${t.border} ${t.bg} ${t.textM} hover:text-indigo-500 hover:border-indigo-500/40 transition-all active:scale-95`}
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmitQuestion();
              }}
              className={`flex items-center gap-2 p-1.5 rounded-2xl border ${t.border} ${t.bg} focus-within:ring-2 ${t.ring}`}
            >
              <input
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="例如：我們這三個月飲料花了多少？"
                className={`flex-1 bg-transparent px-3 py-2 text-sm font-bold outline-none ${t.text}`}
              />
              <button
                type="submit"
                disabled={isAiQaLoading || !aiQuestion.trim()}
                className={`p-2.5 rounded-xl ${t.primary} ${t.primaryBtnText} shadow-sm active:scale-95 disabled:opacity-40 transition-all`}
              >
                {isAiQaLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
            {aiQaAnswer && (
              <div className={`p-4 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 text-sm font-bold leading-relaxed ${t.text}`}>
                {aiQaAnswer}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);

export default StatsView;
