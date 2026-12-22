import React from 'react';
import {
  Sparkles,
  AlertTriangle,
  Check,
  Edit3,
  Archive,
  ArchiveRestore,
  Trash2,
  Plus,
  CreditCard
} from 'lucide-react';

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
    const unpaidBills = data.bills.filter((b) => !b.isPaid);
    const unpaidSavings = data.savings.filter((s) => !s.isSaved);
    const unpaidBillsTotal = unpaidBills.reduce((sum, b) => sum + Number(b.amount), 0);
    const unpaidSavingsTotal = unpaidSavings.reduce((sum, s) => sum + Number(s.amount), 0);
    const usableBal = activeAccounts
      .filter((a) => !a.isUntouchable)
      .reduce((sum, a) => sum + (accBal[a.id] || 0), 0);
    const liquidCash = usableBal - unpaidBillsTotal - unpaidSavingsTotal;

    const archivedAccounts = data.accounts.filter((a) => a.isArchived);

    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* 全帳號三分離資產儀表板 */}
        <div className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} shadow-sm relative overflow-hidden space-y-5`}>
          <div className="flex justify-between items-end relative z-10 border-b border-dashed border-stone-200 dark:border-stone-700 pb-5">
            <div>
              <p className={`text-sm font-bold ${t.textM} mb-1`}>全帳號總資產</p>
              <h2 className="text-3xl font-black drop-shadow-sm">${totalAssets.toLocaleString()}</h2>
            </div>
            <div className="text-right">
              <p className={`text-sm font-bold ${t.textM} mb-1 flex items-center justify-end gap-1`}>
                實際可動資金 <Sparkles className="w-3 h-3 text-amber-500" />
              </p>
              <h2 className={`text-3xl sm:text-4xl font-black drop-shadow-sm ${t.primaryText}`}>
                ${liquidCash.toLocaleString()}
              </h2>
            </div>
          </div>

          <div className="flex justify-between items-center relative z-10 pt-1">
            <div className="flex gap-6">
              <div>
                <p className={`text-[10px] font-bold ${t.textM} uppercase tracking-wider`}>待繳固定開銷</p>
                <p className="text-lg font-black text-rose-500">${unpaidBillsTotal.toLocaleString()}</p>
              </div>
              <div>
                <p className={`text-[10px] font-bold ${t.textM} uppercase tracking-wider`}>待存不可動資金</p>
                <p className="text-lg font-black text-emerald-500">${unpaidSavingsTotal.toLocaleString()}</p>
              </div>
            </div>
          </div>
          <div
            className={`absolute -bottom-10 -right-10 w-40 h-40 bg-gradient-to-tl ${
              ui.isDark ? 'from-[#E3B59B]/10' : 'from-indigo-500/10'
            } to-transparent rounded-full blur-[30px] pointer-events-none`}
          />
        </div>

        {/* 待處理快捷清單 */}
        {(unpaidBills.length > 0 || unpaidSavings.length > 0) && (
          <div className="space-y-2">
            <h3 className={`font-bold text-xs ${t.textM} px-2 flex items-center gap-1.5`}>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> 本月待處理事項
            </h3>
            <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex flex-col overflow-hidden`}>
              {unpaidBills.map((b, i, arr) => (
                <div
                  key={b.id}
                  className={`p-3.5 flex justify-between items-center ${
                    i !== arr.length - 1 || unpaidSavings.length > 0 ? `border-b ${t.border}` : ''
                  } hover:bg-black/5 dark:hover:bg-white/5 transition-all`}
                >
                  <div className="flex gap-3 items-center">
                    <div className={`text-xl ${t.bg} w-10 h-10 flex justify-center items-center rounded-full shadow-inner`}>
                      {b.icon}
                    </div>
                    <div>
                      <div className="font-bold text-sm">{b.name}</div>
                      <div className="text-[10px] font-bold text-rose-500 mt-0.5">
                        待繳 ${Number(b.amount).toLocaleString()} · 每月 {b.dueDate} 號
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleOneClickPay(b)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 active:scale-95 transition-all flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> 繳費
                  </button>
                </div>
              ))}
              {unpaidSavings.map((s, i, arr) => (
                <div
                  key={s.id}
                  className={`p-3.5 flex justify-between items-center ${
                    i !== arr.length - 1 ? `border-b ${t.border}` : ''
                  } hover:bg-black/5 dark:hover:bg-white/5 transition-all`}
                >
                  <div className="flex gap-3 items-center">
                    <div className={`text-xl ${t.bg} w-10 h-10 flex justify-center items-center rounded-full shadow-inner`}>
                      {s.icon}
                    </div>
                    <div>
                      <div className="font-bold text-sm">{s.name}</div>
                      <div className="text-[10px] font-bold text-emerald-500 mt-0.5">
                        待存 ${Number(s.amount).toLocaleString()} · 每月 {s.dueDate} 號
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleOneClickSaving(s)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 active:scale-95 transition-all flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> 存入
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 活動帳戶列表 */}
        <div className="space-y-4">
          <h3 className={`font-bold text-sm ${t.textM} px-2`}>活動帳戶</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {activeAccounts.map((a) => (
              <div
                key={a.id}
                className={`p-4 rounded-[1.5rem] ${t.cardInner} shadow-sm border ${t.border} relative flex flex-col justify-between hover:shadow-md transition-all group`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className="text-3xl drop-shadow-sm shrink-0">{a.icon}</div>
                  <div className="flex-1 min-w-0">
                    <span className="font-extrabold text-sm truncate block">{a.name}</span>
                    {a.isCredit && (a.billingDay || a.paymentDay) && (
                      <span className="text-[9px] font-bold text-indigo-500 flex items-center gap-0.5">
                        <CreditCard className="w-2.5 h-2.5" />
                        {a.billingDay ? `結${a.billingDay}日` : ''} {a.paymentDay ? `繳${a.paymentDay}日` : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-xl font-black drop-shadow-sm mb-1 truncate">
                  ${(accBal[a.id] || 0).toLocaleString()}
                </div>

                <div className={`text-[9px] font-bold ${t.textM} h-3 truncate mb-2`}>
                  {a.singleLimit > 0 || a.monthlyLimit > 0
                    ? a.monthlyLimit > 0
                      ? `月限 $${a.monthlyLimit.toLocaleString()}`
                      : `單筆 $${a.singleLimit.toLocaleString()}`
                    : a.isUntouchable
                      ? '不可動用資金'
                      : ''}
                </div>

                <div
                  className={`flex items-center justify-end gap-1.5 pt-2 border-t border-dashed ${
                    ui.isDark ? 'border-stone-700' : 'border-stone-200'
                  }`}
                >
                  <button
                    onClick={() => updateUi({ modal: 'account', selectedItem: a })}
                    className={`p-1.5 rounded-full ${t.bg} ${t.textM} hover:${t.primaryText} transition-colors`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => confirmAction('確定要封存此帳戶嗎？', () => onArchiveAccount(a.id, true))}
                    className={`p-1.5 rounded-full ${t.bg} ${t.textM} hover:${t.primaryText} transition-colors`}
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => confirmDel('危險操作：確定要刪除帳戶嗎？', () => onDeleteAccount(a.id))}
                    className={`p-1.5 rounded-full ${t.bg} ${t.textM} hover:text-red-500 transition-colors`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}

            <div
              onClick={() => updateUi({ modal: 'account', selectedItem: null })}
              className={`bg-transparent border-2 border-dashed ${t.border} rounded-[1.5rem] p-4 flex flex-col items-center justify-center ${t.textM} cursor-pointer min-h-[130px] hover:border-[#E3B59B] hover:${t.primaryText} hover:bg-[#E3B59B]/10 transition-all active:scale-95`}
            >
              <Plus className="w-8 h-8 mb-2" />
              <span className="text-sm font-bold">新增帳戶</span>
            </div>
          </div>
        </div>

        {/* 已封存帳戶 */}
        {archivedAccounts.length > 0 && (
          <div className="space-y-4 pt-4">
            <h3 className={`font-bold text-sm ${t.textM} px-2 flex items-center gap-2`}>
              <Archive className="w-4 h-4" /> 已封存帳戶
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 opacity-70 hover:opacity-100 transition-opacity">
              {archivedAccounts.map((a) => (
                <div
                  key={a.id}
                  className={`p-5 rounded-3xl ${t.cardInner} shadow-sm border ${t.border} relative group flex flex-col`}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-3xl">{a.icon}</span>
                    <span className="font-bold text-base truncate">{a.name}</span>
                  </div>
                  <div className="text-2xl font-black">${(accBal[a.id] || 0).toLocaleString()}</div>
                  <div className="flex justify-end mt-3 pt-3 border-t border-dashed border-stone-200 dark:border-stone-700 gap-2">
                    <button
                      onClick={() => onArchiveAccount(a.id, false)}
                      className={`p-2 rounded-full ${t.bg} ${t.textM} hover:text-emerald-500 transition-colors shadow-sm`}
                      title="解除封存"
                    >
                      <ArchiveRestore className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => confirmDel('危險操作：確定要刪除帳戶嗎？', () => onDeleteAccount(a.id))}
                      className={`p-2 rounded-full ${t.bg} ${t.textM} hover:text-red-500 transition-colors shadow-sm`}
                    >
                      <Trash2 className="w-4 h-4" />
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
