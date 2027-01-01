import React from 'react';
import {
  Coins,
  CalendarClock,
  ShoppingCart,
  StickyNote,
  CalendarHeart,
  Target,
  Check,
  Edit3,
  Trash2,
  Plus,
  CheckCircle2,
  ReceiptText
} from 'lucide-react';
import { getLocalYYYYMM, calculateDaysDiff, maskAmount } from '../../utils/formatters';

const LifeView = React.memo(
  ({
    ui,
    updateUi,
    data,
    activeAccounts,
    handleOneClickPay,
    handleOneClickTransfer,
    onMarkSavingDone,
    onResetAllBillsAndSavings,
    onAddShoppingItem,
    onToggleShoppingItem,
    onShoppingToTx,
    onDeleteItem,
    confirmAction,
    confirmDel,
    t
  }) => {
    const isPrivacy = Boolean(ui.isPrivacy);
    const mAmt = (val) => maskAmount(`$${val}`, isPrivacy);
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* 生活導覽列 */}
        <div className={`hl-card p-1.5 rounded-[1.5rem] border ${t.border} ${t.cardInner} grid grid-cols-3 sm:grid-cols-6 gap-1.5`}>
          {[
            { id: 'savings', label: '存錢計畫', icon: <Coins className="w-4 h-4" /> },
            { id: 'bills', label: '固定帳單', icon: <CalendarClock className="w-4 h-4" /> },
            { id: 'shopping', label: '購物清單', icon: <ShoppingCart className="w-4 h-4" /> },
            { id: 'notes', label: '共同記事', icon: <StickyNote className="w-4 h-4" /> },
            { id: 'events', label: '重要日子', icon: <CalendarHeart className="w-4 h-4" /> },
            { id: 'goals', label: '夢想撲滿', icon: <Target className="w-4 h-4" /> }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => updateUi({ subTab: item.id })}
              className={`py-2.5 rounded-2xl text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                ui.subTab === item.id
                  ? `${t.primary} ${t.primaryBtnText} shadow-sm`
                  : `${t.textM} hover:bg-black/[0.03] dark:hover:bg-white/[0.04]`
              }`}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>

        {ui.subTab === 'savings' && (
          <div className="space-y-3">
            <div className="flex justify-between items-center px-1 mb-1">
              <h3 className="text-lg font-black tracking-tight">每月存錢計畫</h3>
              <button
                onClick={() => updateUi({ modal: 'saving' })}
                className={`px-4 py-2 ${t.primary} ${t.primaryBtnText} rounded-xl text-xs font-extrabold shadow-sm active:scale-95 transition-all hover:brightness-105`}
              >
                + 新增
              </button>
            </div>
            <div className={`hl-card rounded-[1.75rem] border ${t.border} ${t.cardInner} flex flex-col overflow-hidden`}>
              {data.savings.length === 0 ? (
                <div className={`py-14 text-center text-xs font-bold ${t.textM}`}>沒有設定任何存錢計畫</div>
              ) : (
                data.savings.map((s, i, arr) => (
                  <div
                    key={s.id}
                    className={`p-4 flex justify-between items-center gap-3 ${
                      i !== arr.length - 1 ? `border-b ${t.border}` : ''
                    } transition-all ${
                      s.isSaved ? 'opacity-50 grayscale bg-black/[0.03] dark:bg-white/[0.02]' : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex gap-3 items-center min-w-0">
                      <div className="text-2xl bg-indigo-500/10 ring-1 ring-indigo-500/15 w-11 h-11 flex justify-center items-center rounded-[0.9rem] shrink-0">
                        {s.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-[15px] truncate">{s.name}</div>
                        <div className={`text-[11px] font-bold ${t.textM} mt-0.5 truncate`}>
                          {s.isSaved
                            ? `${s.lastSavedMonth > getLocalYYYYMM(new Date()) ? '下期' : '本期'}已${
                                s.lastSavedDate ? `於 ${s.lastSavedDate.substring(5).replace('-', '/')}` : ''
                              }存入`
                            : `每月 ${s.dueDate} 號`}{' '}
                          · {activeAccounts.find((a) => a.id === s.accountId)?.name || '未指定'}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2.5 items-center shrink-0">
                      <span className="font-black text-lg text-indigo-500 dark:text-indigo-400">
                        {mAmt(Number(s.amount).toLocaleString())}
                      </span>
                      {!s.isSaved && (
                        <button
                          onClick={() => onMarkSavingDone(s.id)}
                          aria-label="標記已存入"
                          className={`p-2 rounded-xl ${t.primary} ${t.primaryBtnText} shadow-sm active:scale-90 transition-all`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <Trash2
                        onClick={() => confirmDel('刪除計畫？', () => onDeleteItem('shared_savings', s.id))}
                        className={`w-4 h-4 ${t.textM} hover:text-rose-500 cursor-pointer transition-colors`}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {ui.subTab === 'bills' && (
          <div className="space-y-3">
            <div className="flex justify-between items-center px-1 mb-1">
              <h3 className="text-lg font-black tracking-tight">每月固定帳單</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => confirmAction('重置所有狀態？', onResetAllBillsAndSavings)}
                  className="px-3 py-2 border border-rose-500/30 bg-rose-500/5 text-rose-500 rounded-xl text-[11px] font-extrabold active:scale-95 transition-all hover:bg-rose-500/10"
                >
                  重置
                </button>
                <button
                  onClick={() => updateUi({ modal: 'bill', selectedItem: null })}
                  className={`px-4 py-2 ${t.primary} ${t.primaryBtnText} rounded-xl text-xs font-extrabold shadow-sm active:scale-95 transition-all hover:brightness-105`}
                >
                  + 新增
                </button>
              </div>
            </div>
            <div className={`hl-card rounded-[1.75rem] border ${t.border} ${t.cardInner} flex flex-col overflow-hidden`}>
              {data.bills.length === 0 ? (
                <div className={`py-14 text-center text-xs font-bold ${t.textM}`}>沒有固定帳單</div>
              ) : (
                data.bills.map((b, i, arr) => (
                  <div
                    key={b.id}
                    className={`p-4 flex justify-between items-center gap-3 ${
                      i !== arr.length - 1 ? `border-b ${t.border}` : ''
                    } transition-all ${
                      b.isPaid ? 'opacity-50 grayscale bg-black/[0.03] dark:bg-white/[0.02]' : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex gap-3 items-center min-w-0">
                      <div className="text-2xl bg-rose-500/10 ring-1 ring-rose-500/15 w-11 h-11 flex justify-center items-center rounded-[0.9rem] shrink-0">
                        {b.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-[15px] truncate">{b.name}</div>
                        <div className={`text-[11px] font-bold ${t.textM} mt-0.5`}>
                          {b.isPaid
                            ? `${b.lastPaidMonth > getLocalYYYYMM(new Date()) ? '下期' : '本期'}已${
                                b.lastPaidDate ? `於 ${b.lastPaidDate.substring(5).replace('-', '/')}` : ''
                              }繳款`
                            : `每月 ${b.dueDate} 號`}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 items-center shrink-0">
                      <span className="font-black text-lg pr-1">{mAmt(Number(b.amount).toLocaleString())}</span>
                      {!b.isPaid && (
                        <button
                          onClick={() =>
                            b.kind === 'transfer' ? handleOneClickTransfer(b) : handleOneClickPay(b)
                          }
                          aria-label="一鍵繳費"
                          className={`p-2 rounded-xl ${t.primary} ${t.primaryBtnText} shadow-sm active:scale-90 transition-all`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => updateUi({ modal: 'bill', selectedItem: b })}
                        aria-label="編輯帳單"
                        className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <Trash2
                        onClick={() => confirmDel('刪除帳單？', () => onDeleteItem('shared_bills', b.id))}
                        className={`w-4 h-4 ${t.textM} hover:text-rose-500 cursor-pointer transition-colors`}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {ui.subTab === 'shopping' && (
          <div className="space-y-3.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const v = e.target.item.value.trim();
                if (v) onAddShoppingItem(v);
                e.target.reset();
              }}
              className="flex gap-2.5 mb-4"
            >
              <input
                name="item"
                placeholder="新增待買物品..."
                className={`hl-card flex-1 px-5 py-3.5 rounded-2xl border ${t.border} ${t.cardInner} font-bold text-sm focus:outline-none focus:ring-2 ${t.ring} transition-all`}
              />
              <button
                type="submit"
                aria-label="新增待買物品"
                className={`px-5 rounded-2xl ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95 transition-all hover:brightness-105`}
              >
                <Plus className="w-6 h-6" />
              </button>
            </form>

            {data.shopping.length === 0 ? (
              <div className={`hl-card py-16 text-center text-sm font-bold ${t.textM} ${t.cardInner} rounded-[1.75rem] border ${t.border}`}>
                購物清單空空如也！
              </div>
            ) : (
              data.shopping.map((s) => (
                <div
                  key={s.id}
                  className={`hl-card px-4 py-3.5 rounded-2xl flex justify-between items-center gap-3 border ${t.border} ${t.cardInner} hover:-translate-y-0.5 transition-all`}
                >
                  <div
                    className="flex gap-3.5 items-center flex-1 min-w-0 cursor-pointer group"
                    onClick={() => onToggleShoppingItem(s.id, !s.completed)}
                  >
                    <CheckCircle2
                      className={`w-6 h-6 shrink-0 transition-colors ${
                        s.completed ? 'text-emerald-500' : `${t.textM} group-hover:text-indigo-400`
                      }`}
                    />
                    <span className={`font-extrabold text-[15px] truncate transition-all ${s.completed ? 'line-through opacity-50' : ''}`}>
                      {s.text}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onShoppingToTx(s)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 ${
                        s.completed
                          ? `${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText}`
                          : `${t.primary} ${t.primaryBtnText} shadow-sm`
                      } active:scale-95 transition-all`}
                    >
                      <ReceiptText className="w-3.5 h-3.5" /> 記帳
                    </button>
                    <Trash2
                      onClick={() => confirmDel('刪除物品？', () => onDeleteItem('shared_shopping', s.id))}
                      className={`w-4 h-4 ${t.textM} hover:text-rose-500 cursor-pointer transition-colors`}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {ui.subTab === 'notes' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-2 px-1">
              <div>
                <h3 className="text-xl font-black tracking-tight">共同記事</h3>
                <p className={`text-xs font-bold ${t.textM} mt-0.5`}>記錄生活大小事</p>
              </div>
              <button
                onClick={() => updateUi({ modal: 'note', selectedItem: null })}
                className={`px-4 py-2.5 ${t.primary} ${t.primaryBtnText} rounded-full text-xs font-extrabold shadow-md active:scale-95 transition-all hover:brightness-105`}
              >
                + 新增筆記
              </button>
            </div>
            {data.notes.length === 0 ? (
              <div className={`hl-card py-16 text-center text-sm font-bold ${t.textM} ${t.cardInner} rounded-[1.75rem] border ${t.border}`}>
                還沒有共同筆記，點擊右上角建立第一則吧！
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5">
                {data.notes.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => updateUi({ selectedItem: n, modal: 'note' })}
                    className={`hl-card ${t.cardInner} border ${t.border} rounded-[1.75rem] p-5 cursor-pointer min-h-[155px] relative hover:-translate-y-0.5 hover:border-[#E3B59B]/50 transition-all group`}
                  >
                    <h4 className={`font-extrabold text-base mb-2 truncate ${t.text} ${t.groupHoverPrimaryText} transition-colors`}>
                      {n.title}
                    </h4>
                    <p className={`text-xs opacity-85 line-clamp-4 font-bold ${t.textM} leading-relaxed`}>
                      {n.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {ui.subTab === 'events' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-2 px-1">
              <div>
                <h3 className="text-xl font-black tracking-tight">重要日子倒數</h3>
                <p className={`text-xs font-bold ${t.textM} mt-0.5`}>紀念日與行程</p>
              </div>
              <button
                onClick={() => updateUi({ modal: 'event' })}
                className="px-4 py-2.5 bg-pink-500/10 text-pink-500 border border-pink-500/20 rounded-full text-xs font-extrabold shadow-sm active:scale-95 transition-all hover:bg-pink-500/20"
              >
                + 新增日子
              </button>
            </div>

            {data.events.length === 0 ? (
              <div className={`hl-card py-16 text-center text-sm font-bold ${t.textM} ${t.cardInner} rounded-[1.75rem] border ${t.border}`}>
                還沒有設定重要的日子喔！
              </div>
            ) : (
              data.events.map((e) => {
                const d = calculateDaysDiff(e.date);
                return (
                  <div
                    key={e.id}
                    className={`hl-card p-4 sm:p-5 rounded-[1.75rem] flex justify-between items-center gap-3 border ${t.border} ${t.cardInner} relative overflow-hidden hover:-translate-y-0.5 transition-all`}
                  >
                    <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-pink-500/10 rounded-full blur-[28px] pointer-events-none" />
                    <div className="flex gap-3.5 items-center min-w-0 relative z-10">
                      <div className="text-2xl bg-pink-500/10 ring-1 ring-pink-500/15 w-12 h-12 flex items-center justify-center rounded-2xl shrink-0">
                        {e.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-base truncate">{e.title}</div>
                        <div className={`text-xs font-bold ${t.textM} mt-0.5`}>{e.date}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 relative z-10">
                      <span className="font-black text-xl sm:text-2xl text-pink-500">
                        {d === 0 ? '今天 🎉' : d > 0 ? `${d} 天` : `已過 ${Math.abs(d)} 天`}
                      </span>
                      <Trash2
                        onClick={() => confirmDel('刪除日子？', () => onDeleteItem('shared_events', e.id))}
                        className={`w-4 h-4 ${t.textM} hover:text-rose-500 cursor-pointer transition-colors`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {ui.subTab === 'goals' && (
          <div className="space-y-5 animate-in fade-in duration-300">
            <div className="flex justify-between items-center px-1">
              <h2 className="text-xl font-black tracking-tight">夢想撲滿</h2>
              <button
                onClick={() => updateUi({ modal: 'goal' })}
                className={`text-xs font-extrabold ${t.primary} ${t.primaryBtnText} px-4 py-2.5 rounded-full shadow-md active:scale-95 transition-all hover:brightness-105`}
              >
                + 新增願望
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {data.goals.length === 0 ? (
                <div className={`hl-card ${t.cardInner} p-12 rounded-[2rem] border ${t.border} text-center font-bold`}>
                  <Target className={`w-14 h-14 ${t.textM} mx-auto mb-4 opacity-50`} />
                  <p className={`text-base ${t.textM}`}>還沒有設定存錢目標喔！</p>
                </div>
              ) : (
                data.goals.map((g) => {
                  const prog = Math.min((g.currentAmount / (g.targetAmount || 1)) * 100, 100);
                  const isOk = prog >= 100;
                  return (
                    <div
                      key={g.id}
                      className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} hl-card relative overflow-hidden transition-all hover:-translate-y-0.5`}
                    >
                      <div
                        className={`absolute -top-12 -right-12 w-40 h-40 rounded-full blur-[44px] pointer-events-none ${
                          isOk ? 'bg-emerald-500/15' : 'bg-[#F5A623]/15'
                        }`}
                      />
                      <div className="flex justify-between items-center mb-4 pr-8 relative z-10">
                        <div className="font-extrabold text-lg sm:text-xl flex items-center gap-2 truncate">
                          <span>{isOk ? '🎉' : '🎯'}</span>
                          <span className="truncate">{g.title}</span>
                        </div>
                        <div
                          className={`shrink-0 text-xs font-black px-2.5 py-1 rounded-full ${
                            isOk
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : `${t.primaryText} ${t.bg} border ${t.border}`
                          }`}
                        >
                          {prog.toFixed(0)}%
                        </div>
                      </div>
                      <div className="flex justify-between items-end mb-3 relative z-10">
                        <span className="text-3xl sm:text-4xl font-black tracking-tight">
                          {mAmt(g.currentAmount.toLocaleString())}
                        </span>
                        <span className={`text-xs sm:text-sm font-bold ${t.textM}`}>
                          / {mAmt(g.targetAmount.toLocaleString())}
                        </span>
                      </div>
                      <div className={`h-2.5 w-full ${t.bg} rounded-full overflow-hidden mb-5 relative z-10`}>
                        <div
                          className={`h-full rounded-full transition-all duration-1000 ease-out ${
                            isOk ? 'bg-emerald-500' : t.primary
                          }`}
                          style={{ width: `${prog}%` }}
                        />
                      </div>
                      {!isOk && (
                        <button
                          onClick={() => updateUi({ modal: 'fund', selectedItem: g })}
                          className={`w-full py-3.5 ${t.bg} font-extrabold text-sm rounded-2xl flex justify-center items-center gap-2 active:scale-[0.98] border ${t.border} transition-all hover:border-[#E3B59B]/60 relative z-10`}
                        >
                          <Coins className={`w-4 h-4 ${t.primaryText}`} /> 存入資金
                        </button>
                      )}
                      <Trash2
                        onClick={() => confirmDel('刪除目標？', () => onDeleteItem('shared_goals', g.id))}
                        className={`absolute top-6 right-6 w-4 h-4 ${t.textM} hover:text-rose-500 cursor-pointer z-20 transition-colors`}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);

export default LifeView;
