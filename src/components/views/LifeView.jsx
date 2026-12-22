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
import { getLocalYYYYMM, calculateDaysDiff } from '../../utils/formatters';

const LifeView = React.memo(
  ({
    ui,
    updateUi,
    data,
    activeAccounts,
    handleOneClickPay,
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
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* 生活導覽列 */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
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
              className={`py-2.5 rounded-[1rem] text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all border ${
                ui.subTab === item.id
                  ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md scale-105`
                  : `${t.bg} ${t.border} ${t.textM} hover:shadow-sm`
              }`}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>

        {ui.subTab === 'savings' && (
          <div className="space-y-3">
            <div className="flex justify-between items-center px-1 mb-2">
              <h3 className="text-lg font-black tracking-wider">每月存錢計畫</h3>
              <button
                onClick={() => updateUi({ modal: 'saving' })}
                className={`px-4 py-2 ${t.cardInner} border ${t.border} rounded-xl text-xs font-bold shadow-sm active:scale-95 transition-all`}
              >
                + 新增
              </button>
            </div>
            <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex flex-col overflow-hidden`}>
              {data.savings.length === 0 ? (
                <div className={`py-12 text-center text-xs font-bold ${t.textM}`}>沒有設定任何存錢計畫</div>
              ) : (
                data.savings.map((s, i, arr) => (
                  <div
                    key={s.id}
                    className={`p-4 flex justify-between items-center ${
                      i !== arr.length - 1 ? `border-b ${t.border}` : ''
                    } transition-all ${
                      s.isSaved ? 'opacity-50 grayscale bg-black/5' : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex gap-3 items-center">
                      <div className={`text-2xl ${t.bg} w-12 h-12 flex justify-center items-center rounded-full shadow-inner`}>
                        {s.icon}
                      </div>
                      <div>
                        <div className="font-bold text-base">{s.name}</div>
                        <div className={`text-[10px] font-bold ${t.textM} mt-1`}>
                          {s.isSaved
                            ? `${s.lastSavedMonth > getLocalYYYYMM(new Date()) ? '下期' : '本期'}已${
                                s.lastSavedDate ? `於 ${s.lastSavedDate.substring(5).replace('-', '/')}` : ''
                              }存入`
                            : `每月 ${s.dueDate} 號`}{' '}
                          · {activeAccounts.find((a) => a.id === s.accountId)?.name || '未指定'}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-3 items-center">
                      <span className="font-black text-xl text-indigo-500 drop-shadow-sm">${s.amount}</span>
                      {!s.isSaved && (
                        <button
                          onClick={() => onMarkSavingDone(s.id)}
                          className={`p-2 rounded-full ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <Trash2
                        onClick={() => confirmDel('刪除計畫？', () => onDeleteItem('shared_savings', s.id))}
                        className={`w-4 h-4 ${t.textM} hover:text-red-500 cursor-pointer`}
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
            <div className="flex justify-between items-center px-1 mb-2">
              <h3 className="text-lg font-black tracking-wider">每月固定帳單</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => confirmAction('重置所有狀態？', onResetAllBillsAndSavings)}
                  className="px-3 py-2 border border-red-500/30 text-red-500 rounded-xl text-[10px] font-bold shadow-sm active:scale-95"
                >
                  重置
                </button>
                <button
                  onClick={() => updateUi({ modal: 'bill', selectedItem: null })}
                  className={`px-4 py-2 ${t.cardInner} border ${t.border} rounded-xl text-xs font-bold shadow-sm active:scale-95`}
                >
                  + 新增
                </button>
              </div>
            </div>
            <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm flex flex-col overflow-hidden`}>
              {data.bills.length === 0 ? (
                <div className={`py-12 text-center text-xs font-bold ${t.textM}`}>沒有固定帳單</div>
              ) : (
                data.bills.map((b, i, arr) => (
                  <div
                    key={b.id}
                    className={`p-4 flex justify-between items-center ${
                      i !== arr.length - 1 ? `border-b ${t.border}` : ''
                    } transition-all ${
                      b.isPaid ? 'opacity-50 grayscale bg-black/5' : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="flex gap-3 items-center">
                      <div className={`text-2xl ${t.bg} w-12 h-12 flex justify-center items-center rounded-full shadow-inner`}>
                        {b.icon}
                      </div>
                      <div>
                        <div className="font-bold text-base">{b.name}</div>
                        <div className={`text-[10px] font-bold ${t.textM} mt-1`}>
                          {b.isPaid
                            ? `${b.lastPaidMonth > getLocalYYYYMM(new Date()) ? '下期' : '本期'}已${
                                b.lastPaidDate ? `於 ${b.lastPaidDate.substring(5).replace('-', '/')}` : ''
                              }繳款`
                            : `每月 ${b.dueDate} 號`}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 items-center">
                      <span className="font-black text-xl drop-shadow-sm pr-1">${b.amount}</span>
                      {!b.isPaid && (
                        <button
                          onClick={() => handleOneClickPay(b)}
                          className={`p-2 rounded-full ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => updateUi({ modal: 'bill', selectedItem: b })}
                        className={`p-1.5 rounded-full ${t.bg} ${t.textM} hover:${t.primaryText} shadow-sm`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <Trash2
                        onClick={() => confirmDel('刪除帳單？', () => onDeleteItem('shared_bills', b.id))}
                        className={`w-4 h-4 ${t.textM} hover:text-red-500 cursor-pointer`}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {ui.subTab === 'shopping' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const v = e.target.item.value.trim();
                if (v) onAddShoppingItem(v);
                e.target.reset();
              }}
              className="flex gap-3 mb-6"
            >
              <input
                name="item"
                placeholder="新增待買物品..."
                className={`flex-1 px-5 py-4 rounded-2xl border ${t.border} ${t.cardInner} font-bold text-base shadow-sm focus:outline-none focus:ring-2 ${t.ring} transition-all`}
              />
              <button
                type="submit"
                className={`px-6 rounded-2xl ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95 transition-all`}
              >
                <Plus className="w-6 h-6" />
              </button>
            </form>

            {data.shopping.length === 0 ? (
              <div className={`py-16 text-center text-sm font-bold ${t.textM} ${t.cardInner} rounded-3xl border ${t.border} shadow-sm`}>
                購物清單空空如也！
              </div>
            ) : (
              data.shopping.map((s) => (
                <div
                  key={s.id}
                  className={`p-5 rounded-2xl flex justify-between items-center border ${t.border} ${t.cardInner} shadow-sm hover:shadow-md transition-all`}
                >
                  <div
                    className="flex gap-4 items-center flex-1 cursor-pointer group"
                    onClick={() => onToggleShoppingItem(s.id, !s.completed)}
                  >
                    <CheckCircle2
                      className={`w-6 h-6 transition-colors ${
                        s.completed ? 'text-emerald-500' : `${t.textM} group-hover:text-indigo-400`
                      }`}
                    />
                    <span className={`font-bold text-base transition-all ${s.completed ? 'line-through opacity-50' : ''}`}>
                      {s.text}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onShoppingToTx(s)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${
                        s.completed
                          ? `${t.bg} border ${t.border} ${t.textM} hover:${t.primaryText}`
                          : `${t.primary} ${t.primaryBtnText} shadow-sm`
                      } active:scale-95 transition-all`}
                    >
                      <ReceiptText className="w-3.5 h-3.5" /> 記帳
                    </button>
                    <Trash2
                      onClick={() => confirmDel('刪除物品？', () => onDeleteItem('shared_shopping', s.id))}
                      className={`w-5 h-5 ${t.textM} hover:text-red-500 cursor-pointer transition-colors`}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {ui.subTab === 'notes' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-6 px-2">
              <div>
                <h3 className="text-xl font-black">共同記事</h3>
                <p className={`text-xs font-bold ${t.textM} mt-1`}>記錄生活大小事</p>
              </div>
              <button
                onClick={() => updateUi({ modal: 'note', selectedItem: null })}
                className={`px-5 py-2.5 ${t.primary} ${t.primaryBtnText} rounded-full text-sm font-bold shadow-md active:scale-95 transition-all`}
              >
                + 新增筆記
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {data.notes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => updateUi({ selectedItem: n, modal: 'note' })}
                  className={`${t.cardInner} border ${t.border} rounded-3xl p-5 cursor-pointer min-h-[160px] relative shadow-sm hover:shadow-md hover:border-indigo-500/30 transition-all group`}
                >
                  <h4 className={`font-extrabold text-lg mb-2 truncate ${t.text} group-hover:text-indigo-500 transition-colors`}>
                    {n.title}
                  </h4>
                  <p className={`text-xs opacity-80 line-clamp-4 font-bold ${t.textM} leading-relaxed`}>
                    {n.content}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {ui.subTab === 'events' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-6 px-2">
              <div>
                <h3 className="text-xl font-black">重要日子倒數</h3>
                <p className={`text-xs font-bold ${t.textM} mt-1`}>紀念日與行程</p>
              </div>
              <button
                onClick={() => updateUi({ modal: 'event' })}
                className="px-5 py-2.5 bg-pink-500/10 text-pink-500 border border-pink-500/20 rounded-full text-sm font-bold shadow-sm active:scale-95 transition-all hover:bg-pink-500/20"
              >
                + 新增日子
              </button>
            </div>

            {data.events.length === 0 ? (
              <div className={`py-16 text-center text-sm font-bold ${t.textM} ${t.cardInner} rounded-3xl border ${t.border} shadow-sm`}>
                還沒有設定重要的日子喔！
              </div>
            ) : (
              data.events.map((e) => {
                const d = calculateDaysDiff(e.date);
                return (
                  <div
                    key={e.id}
                    className={`p-5 rounded-3xl flex justify-between items-center border ${t.border} ${t.cardInner} shadow-sm hover:shadow-md transition-all`}
                  >
                    <div className="flex gap-4 items-center">
                      <div className="text-3xl bg-pink-500/10 w-14 h-14 flex items-center justify-center rounded-full shadow-inner">
                        {e.icon}
                      </div>
                      <div>
                        <div className="font-bold text-lg">{e.title}</div>
                        <div className={`text-xs font-bold ${t.textM} mt-1`}>{e.date}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-black text-2xl text-pink-500 drop-shadow-sm">
                        {d === 0 ? '今天' : d > 0 ? `${d} 天` : `已過 ${Math.abs(d)} 天`}
                      </span>
                      <Trash2
                        onClick={() => confirmDel('刪除日子？', () => onDeleteItem('shared_events', e.id))}
                        className={`w-5 h-5 ${t.textM} hover:text-red-500 cursor-pointer transition-colors`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {ui.subTab === 'goals' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="flex justify-between items-center px-2">
              <h2 className="text-xl font-black">夢想撲滿</h2>
              <button
                onClick={() => updateUi({ modal: 'goal' })}
                className={`text-sm font-bold ${t.cardInner} border ${t.border} px-5 py-2.5 rounded-full shadow-sm active:scale-95 transition-all hover:border-indigo-500/30`}
              >
                + 新增願望
              </button>
            </div>
            <div className="grid grid-cols-1 gap-5">
              {data.goals.length === 0 ? (
                <div className={`${t.cardInner} p-12 rounded-[2rem] border ${t.border} text-center shadow-sm font-bold`}>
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
                      className={`p-6 rounded-[2rem] border ${t.border} ${t.cardInner} shadow-sm relative overflow-hidden transition-all hover:shadow-md`}
                    >
                      <div className="flex justify-between items-center mb-5 pr-8 relative z-10">
                        <div className="font-extrabold text-xl flex items-center gap-2">
                          {isOk ? '🎉' : '🎯'} {g.title}
                        </div>
                        <div className={`text-xs font-black ${t.primaryText} ${t.bg} px-2.5 py-1 rounded-lg border ${t.border}`}>
                          {prog.toFixed(0)}%
                        </div>
                      </div>
                      <div className="flex justify-between items-end mb-3 relative z-10">
                        <span className="text-4xl font-black drop-shadow-sm">
                          ${g.currentAmount.toLocaleString()}
                        </span>
                        <span className={`text-sm font-bold ${t.textM}`}>
                          / ${g.targetAmount.toLocaleString()}
                        </span>
                      </div>
                      <div className={`h-3 w-full ${t.bg} rounded-full overflow-hidden mb-5 shadow-inner relative z-10`}>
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
                          className={`w-full py-4 ${t.bg} font-bold text-sm rounded-xl flex justify-center items-center gap-2 active:scale-95 border ${t.border} transition-all hover:text-indigo-500 relative z-10`}
                        >
                          <Coins className={`w-5 h-5 ${t.primaryText}`} /> 存入資金
                        </button>
                      )}
                      <Trash2
                        onClick={() => confirmDel('刪除目標？', () => onDeleteItem('shared_goals', g.id))}
                        className={`absolute top-7 right-6 w-5 h-5 ${t.textM} hover:text-red-500 cursor-pointer z-20 transition-colors`}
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
