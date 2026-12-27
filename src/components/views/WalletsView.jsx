import React, { useMemo } from 'react';
import {
  Sparkles,
  AlertTriangle,
  Check,
  Edit3,
  Archive,
  ArchiveRestore,
  Trash2,
  Plus,
  CreditCard,
  CalendarClock
} from 'lucide-react';
import { calcCreditCardSummary, maskAmount } from '../../utils/formatters';
import { AnimatedNumber } from '../common/UI';

const WalletsView = React.memo(
  ({
    ui,
    updateUi,
    data,
    activeAccounts,
    accBal,
    totalAssets,
    handleOneClickPay,
    handleOneClickSaving,
    confirmAction,
    confirmDel,
    onArchiveAccount,
    onDeleteAccount,
    t
  }) => {
    const isPrivacy = Boolean(ui.isPrivacy);
    const mAmt = (val) => maskAmount(`$${val}`, isPrivacy);
    const unpaidBills = data.bills.filter((b) => !b.isPaid);
    const unpaidSavings = data.savings.filter((s) => !s.isSaved);
    const unpaidBillsTotal = unpaidBills.reduce((sum, b) => sum + Number(b.amount), 0);
    const unpaidSavingsTotal = unpaidSavings.reduce((sum, s) => sum + Number(s.amount), 0);
    const usableBal = activeAccounts
      .filter((a) => !a.isUntouchable)
      .reduce((sum, a) => sum + (accBal[a.id] || 0), 0);
    const liquidCash = usableBal - unpaidBillsTotal - unpaidSavingsTotal;

    const archivedAccounts = data.accounts.filter((a) => a.isArchived);

    const creditCards = useMemo(() => {
      return activeAccounts
        .filter((a) => a.isCredit)
        .map((card) => ({
          ...card,
          summary: calcCreditCardSummary(card, data.tx)
        }));
    }, [activeAccounts, data.tx]);

    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* 全帳號三分離資產儀表板 */}
        <div
          className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} hl-card relative overflow-hidden space-y-5`}
        >
          <div
            className={`absolute -top-12 -right-12 w-44 h-44 bg-gradient-to-bl ${
              ui.isDark ? 'from-[#E3B59B]/15' : 'from-[#F5A623]/15'
            } to-transparent rounded-full blur-[40px] pointer-events-none`}
          />
          <div className="flex justify-between items-end relative z-10 border-b border-dashed border-stone-200 dark:border-white/10 pb-5 gap-3">
            <div className="min-w-0">
              <p className={`text-xs font-extrabold tracking-wider ${t.textM} mb-1.5`}>全帳號總資產</p>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight truncate">
                {isPrivacy ? '' : '$'}
                <AnimatedNumber value={totalAssets} masked={isPrivacy} />
              </h2>
            </div>
            <div className="text-right min-w-0">
              <p className={`text-xs font-extrabold tracking-wider ${t.textM} mb-1.5 flex items-center justify-end gap-1`}>
                實際可動資金 <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              </p>
              <h2 className={`text-3xl sm:text-4xl font-black tracking-tight ${t.primaryText} truncate`}>
                {isPrivacy ? '' : '$'}
                <AnimatedNumber value={liquidCash} masked={isPrivacy} />
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 relative z-10">
            <div
              className={`px-4 py-3 rounded-2xl border ${
                ui.isDark
                  ? 'border-rose-500/15 bg-rose-500/[0.06]'
                  : 'border-rose-100 bg-rose-50/70'
              }`}
            >
              <p className={`text-[10px] font-bold ${t.textM} tracking-wider`}>待繳固定開銷</p>
              <p className="text-lg font-black text-rose-500 mt-0.5">{mAmt(unpaidBillsTotal.toLocaleString())}</p>
            </div>
            <div
              className={`px-4 py-3 rounded-2xl border ${
                ui.isDark
                  ? 'border-emerald-500/15 bg-emerald-500/[0.06]'
                  : 'border-emerald-100 bg-emerald-50/70'
              }`}
            >
              <p className={`text-[10px] font-bold ${t.textM} tracking-wider`}>待存不可動資金</p>
              <p className="text-lg font-black text-emerald-500 mt-0.5">{mAmt(unpaidSavingsTotal.toLocaleString())}</p>
            </div>
          </div>
        </div>

        {/* 信用卡帳單週期儀表板 */}
        {creditCards.length > 0 && (
          <div className="space-y-3">
            <h3 className={`font-extrabold text-xs tracking-wider ${t.textM} px-2 flex items-center gap-1.5`}>
              <CreditCard className="w-4 h-4 text-indigo-500" /> 信用卡帳單週期與分期總覽
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {creditCards.map((card) => {
                const { summary } = card;
                const totalCycleSpend = summary.billedAmount + summary.unbilledAmount;
                const limitPct =
                  card.monthlyLimit > 0
                    ? Math.min(100, Math.round((totalCycleSpend / card.monthlyLimit) * 100))
                    : 0;
                const isDueSoon =
                  summary.daysUntilPayment !== null && summary.daysUntilPayment <= 5;

                return (
                  <div
                    key={card.id}
                    className={`hl-card p-5 rounded-[1.85rem] border ${t.border} ${t.cardInner} relative overflow-hidden space-y-3.5 transition-all hover:-translate-y-0.5`}
                  >
                    <div
                      className={`absolute -top-10 -right-10 w-32 h-32 rounded-full blur-[36px] pointer-events-none ${
                        isDueSoon ? 'bg-rose-500/10' : 'bg-indigo-500/10'
                      }`}
                    />
                    <div className="flex justify-between items-center relative z-10 gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-[0.95rem] flex items-center justify-center text-2xl shrink-0 ${
                            ui.isDark
                              ? 'bg-indigo-500/15 ring-1 ring-indigo-500/20'
                              : 'bg-indigo-50 ring-1 ring-indigo-100'
                          }`}
                        >
                          {card.icon}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-black text-sm truncate">{card.name}</h4>
                          <p className={`text-[10px] font-bold ${t.textM} mt-0.5`}>
                            結帳 {card.billingDay || '-'} 號 · 繳款 {card.paymentDay || '-'} 號
                          </p>
                        </div>
                      </div>
                      {summary.daysUntilPayment !== null && (
                        <span
                          className={`shrink-0 text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 ${
                            isDueSoon
                              ? 'bg-rose-500/15 text-rose-500'
                              : 'bg-indigo-500/10 text-indigo-500 dark:text-indigo-400'
                          }`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          {summary.daysUntilPayment === 0
                            ? '今天繳款'
                            : `${summary.daysUntilPayment} 天後`}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 relative z-10">
                      <div className={`p-3 rounded-2xl ${t.bg} border ${t.border}`}>
                        <p className={`text-[10px] font-bold ${t.textM} truncate`}>
                          已出帳 ({summary.billedRange})
                        </p>
                        <p className="font-black text-lg text-rose-500 mt-0.5">
                          {mAmt(summary.billedAmount.toLocaleString())}
                        </p>
                      </div>
                      <div className={`p-3 rounded-2xl ${t.bg} border ${t.border}`}>
                        <p className={`text-[10px] font-bold ${t.textM} truncate`}>
                          未出帳 ({summary.unbilledRange})
                        </p>
                        <p className={`font-black text-lg ${t.text} mt-0.5`}>
                          {mAmt(summary.unbilledAmount.toLocaleString())}
                        </p>
                      </div>
                    </div>

                    {card.monthlyLimit > 0 && (
                      <div className="space-y-1.5 relative z-10">
                        <div className="flex justify-between text-[10px] font-bold">
                          <span className={t.textM}>額度使用率</span>
                          <span className={limitPct >= 80 ? 'text-rose-500 font-black' : t.textM}>
                            {isPrivacy
                              ? `•••• (${limitPct}%)`
                              : `$${totalCycleSpend.toLocaleString()} / $${card.monthlyLimit.toLocaleString()} (${limitPct}%)`}
                          </span>
                        </div>
                        <div className={`h-1.5 w-full rounded-full ${t.bg} overflow-hidden`}>
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              limitPct >= 80 ? 'bg-rose-500' : 'bg-indigo-500'
                            }`}
                            style={{ width: `${limitPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {summary.futureInstallmentCount > 0 && (
                      <div className="relative z-10 flex justify-between items-center text-[11px] font-bold px-3 py-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <span>剩餘分期：{summary.futureInstallmentCount} 期</span>
                        <span>待繳 {mAmt(summary.futureInstallmentAmount.toLocaleString())}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 待處理快捷清單 */}
        {(unpaidBills.length > 0 || unpaidSavings.length > 0) && (
          <div className="space-y-2.5">
            <h3 className={`font-extrabold text-xs tracking-wider ${t.textM} px-2 flex items-center gap-1.5`}>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> 本月待處理事項
            </h3>
            <div className={`hl-card rounded-[1.75rem] border ${t.border} ${t.cardInner} flex flex-col overflow-hidden`}>
              {unpaidBills.map((b, i, arr) => (
                <div
                  key={b.id}
                  className={`p-3.5 sm:p-4 flex justify-between items-center gap-3 ${
                    i !== arr.length - 1 || unpaidSavings.length > 0 ? `border-b ${t.border}` : ''
                  } hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors`}
                >
                  <div className="flex gap-3 items-center min-w-0">
                    <div className="text-xl bg-rose-500/10 ring-1 ring-rose-500/15 w-11 h-11 flex justify-center items-center rounded-[0.9rem] shrink-0">
                      {b.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm truncate">{b.name}</div>
                      <div className="text-[11px] font-bold text-rose-500 mt-0.5">
                        待繳 {mAmt(Number(b.amount).toLocaleString())} · 每月 {b.dueDate} 號
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleOneClickPay(b)}
                    className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-black bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 active:scale-95 transition-all flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> 繳費
                  </button>
                </div>
              ))}
              {unpaidSavings.map((s, i, arr) => (
                <div
                  key={s.id}
                  className={`p-3.5 sm:p-4 flex justify-between items-center gap-3 ${
                    i !== arr.length - 1 ? `border-b ${t.border}` : ''
                  } hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors`}
                >
                  <div className="flex gap-3 items-center min-w-0">
                    <div className="text-xl bg-emerald-500/10 ring-1 ring-emerald-500/15 w-11 h-11 flex justify-center items-center rounded-[0.9rem] shrink-0">
                      {s.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm truncate">{s.name}</div>
                      <div className="text-[11px] font-bold text-emerald-500 mt-0.5">
                        待存 {mAmt(Number(s.amount).toLocaleString())} · 每月 {s.dueDate} 號
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleOneClickSaving(s)}
                    className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 active:scale-95 transition-all flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> 存入
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 活動帳戶列表 */}
        <div className="space-y-3">
          <h3 className={`font-extrabold text-xs tracking-wider ${t.textM} px-2`}>活動帳戶</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {activeAccounts.map((a) => {
              const bal = accBal[a.id] || 0;
              const tileClass = a.isCredit
                ? ui.isDark
                  ? 'bg-indigo-500/15 ring-1 ring-indigo-500/20'
                  : 'bg-indigo-50 ring-1 ring-indigo-100'
                : a.isUntouchable
                  ? ui.isDark
                    ? 'bg-emerald-500/15 ring-1 ring-emerald-500/20'
                    : 'bg-emerald-50 ring-1 ring-emerald-100'
                  : ui.isDark
                    ? 'bg-[#E3B59B]/10 ring-1 ring-[#E3B59B]/15'
                    : 'bg-[#FFF4E2] ring-1 ring-[#F5A623]/15';

              return (
                <div
                  key={a.id}
                  className={`hl-card p-4 rounded-[1.65rem] ${t.cardInner} border ${t.border} relative flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 group`}
                >
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className={`w-10 h-10 rounded-[0.85rem] flex items-center justify-center text-2xl shrink-0 ${tileClass}`}>
                      {a.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-extrabold text-sm truncate block">{a.name}</span>
                      {a.isCredit && (a.billingDay || a.paymentDay) ? (
                        <span className="text-[9px] font-bold text-indigo-500 dark:text-indigo-400 flex items-center gap-0.5 mt-0.5">
                          <CreditCard className="w-2.5 h-2.5" />
                          {a.billingDay ? `結${a.billingDay}` : ''} {a.paymentDay ? `繳${a.paymentDay}` : ''}
                        </span>
                      ) : (
                        <span className={`text-[9px] font-bold ${t.textM} block mt-0.5 truncate`}>
                          {a.isUntouchable ? '🔒 不可動用' : a.type === 'husband' ? '老公帳戶' : a.type === 'wife' ? '老婆帳戶' : '共同帳戶'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={`text-xl font-black tracking-tight mb-1 truncate ${bal < 0 ? 'text-rose-500' : t.text}`}>
                    {maskAmount(`${bal < 0 ? '−' : ''}$${Math.abs(bal).toLocaleString()}`, isPrivacy)}
                  </div>

                  <div className={`text-[10px] font-bold ${t.textM} h-3.5 truncate mb-2.5`}>
                    {a.singleLimit > 0 || a.monthlyLimit > 0
                      ? a.monthlyLimit > 0
                        ? `月限 ${mAmt(a.monthlyLimit.toLocaleString())}`
                        : `單筆 ${mAmt(a.singleLimit.toLocaleString())}`
                      : ''}
                  </div>

                  <div
                    className={`flex items-center justify-end gap-1.5 pt-2.5 border-t border-dashed ${
                      ui.isDark ? 'border-white/10' : 'border-stone-200'
                    }`}
                  >
                    <button
                      onClick={() => updateUi({ modal: 'account', selectedItem: a })}
                      aria-label="編輯帳戶"
                      className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => confirmAction('確定要封存此帳戶嗎？', () => onArchiveAccount(a.id, true))}
                      aria-label="封存帳戶"
                      className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all`}
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => confirmDel('危險操作：確定要刪除帳戶嗎？', () => onDeleteAccount(a.id))}
                      aria-label="刪除帳戶"
                      className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} hover:text-rose-500 active:scale-90 transition-all`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => updateUi({ modal: 'account', selectedItem: null })}
              className={`bg-transparent border-2 border-dashed ${t.border} rounded-[1.65rem] p-4 flex flex-col items-center justify-center ${t.textM} cursor-pointer min-h-[148px] hover:border-[#E3B59B] ${t.hoverPrimaryText} hover:bg-[#E3B59B]/10 transition-all active:scale-95`}
            >
              <div className={`w-10 h-10 rounded-full ${t.bg} border ${t.border} flex items-center justify-center mb-2`}>
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-xs font-extrabold">新增帳戶</span>
            </button>
          </div>
        </div>

        {/* 已封存帳戶 */}
        {archivedAccounts.length > 0 && (
          <div className="space-y-3 pt-2">
            <h3 className={`font-extrabold text-xs tracking-wider ${t.textM} px-2 flex items-center gap-1.5`}>
              <Archive className="w-3.5 h-3.5" /> 已封存帳戶
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 opacity-70 hover:opacity-100 transition-opacity">
              {archivedAccounts.map((a) => (
                <div
                  key={a.id}
                  className={`hl-card p-4 rounded-[1.65rem] ${t.cardInner} border ${t.border} relative group flex flex-col`}
                >
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <span className="text-2xl">{a.icon}</span>
                    <span className="font-bold text-sm truncate">{a.name}</span>
                  </div>
                  <div className="text-xl font-black">{mAmt((accBal[a.id] || 0).toLocaleString())}</div>
                  <div className="flex justify-end mt-3 pt-2.5 border-t border-dashed border-stone-200 dark:border-white/10 gap-1.5">
                    <button
                      onClick={() => onArchiveAccount(a.id, false)}
                      className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} hover:text-emerald-500 active:scale-90 transition-all`}
                      title="解除封存"
                    >
                      <ArchiveRestore className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => confirmDel('危險操作：確定要刪除帳戶嗎？', () => onDeleteAccount(a.id))}
                      className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} hover:text-rose-500 active:scale-90 transition-all`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }
);

export default WalletsView;
