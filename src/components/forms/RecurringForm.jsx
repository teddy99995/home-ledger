import React, { useState } from 'react';
import { ChevronLeft, Trash2, Repeat, Edit3, Pause, Play } from 'lucide-react';
import { serverTimestamp } from '../../services/firebase';
import { getLocalYYYYMMDD } from '../../utils/formatters';
import TxForm from './TxForm';

const RecurringForm = React.memo(
  ({ rules, accounts, cats, onSave, onUpdate, onTogglePause, onDelete, onBack, showToast, t, ui }) => {
    const [view, setView] = useState('list');
    const [step, setStep] = useState(1);
    const [editingId, setEditingId] = useState(null);

    const makeDefaultRule = () => ({
      name: '',
      frequency: 'monthly',
      interval: 1,
      nextDueDateStr: getLocalYYYYMMDD(new Date()),
      isPaused: false,
      txData: {
        type: 'expense',
        category: cats.expense?.[0]?.name || '其他',
        accountId: accounts[0]?.id || '',
        amount: '',
        note: ''
      }
    });

    const [r, setR] = useState(makeDefaultRule);

    const openAdd = () => {
      setEditingId(null);
      setR(makeDefaultRule());
      setStep(1);
      setView('form');
    };

    const openEdit = (rule) => {
      const dueDate = rule.nextDueDate?.toDate
        ? rule.nextDueDate.toDate()
        : rule.nextDueDate
          ? new Date(rule.nextDueDate)
          : new Date();
      setEditingId(rule.id);
      setR({
        name: rule.name || '',
        frequency: rule.frequency || 'monthly',
        interval: rule.interval || 1,
        nextDueDateStr: getLocalYYYYMMDD(dueDate),
        isPaused: Boolean(rule.isPaused),
        txData: {
          ...rule.txData,
          amount: rule.txData?.amount ?? ''
        }
      });
      setStep(1);
      setView('form');
    };

    const handleFinalSubmit = () => {
      const [y, m, d] = (r.nextDueDateStr || getLocalYYYYMMDD(new Date())).split('-').map(Number);
      const nextDueDate = new Date(y, m - 1, d);
      const payload = {
        name: r.name,
        frequency: r.frequency,
        interval: r.interval,
        txData: r.txData,
        nextDueDate,
        isPaused: Boolean(r.isPaused)
      };
      if (editingId && onUpdate) {
        onUpdate(editingId, payload);
      } else {
        onSave({ ...payload, createdAt: serverTimestamp() });
      }
      setView('list');
      setEditingId(null);
      setStep(1);
    };

    if (view === 'list') {
      return (
        <div className="space-y-5 h-full flex flex-col pb-8 pt-2">
          <button
            onClick={onBack}
            className={`text-sm font-bold ${t.textM} mb-1 flex items-center gap-1.5 shrink-0 hover:text-indigo-500 transition-colors`}
          >
            <ChevronLeft className="w-4 h-4" /> 返回設定
          </button>
          <button
            onClick={openAdd}
            className={`w-full py-5 rounded-2xl border-2 border-dashed ${t.border} ${t.textM} font-bold text-base flex justify-center items-center gap-2 hover:border-indigo-500 hover:text-indigo-500 transition-colors active:scale-95`}
          >
            + 新增自動記帳規則
          </button>
          <div className="flex-1 overflow-y-auto space-y-3 hide-scrollbar">
            {rules.length === 0 ? (
              <div
                className={`text-center py-16 text-sm ${t.textM} font-bold border ${t.border} rounded-[2rem] ${t.bg} shadow-sm`}
              >
                尚無自動記帳規則
              </div>
            ) : (
              rules.map((rule) => {
                const dueDate = rule.nextDueDate?.toDate
                  ? rule.nextDueDate.toDate()
                  : rule.nextDueDate
                    ? new Date(rule.nextDueDate)
                    : null;
                const dueStr = dueDate ? getLocalYYYYMMDD(dueDate) : '-';
                const paused = Boolean(rule.isPaused);

                return (
                  <div
                    key={rule.id}
                    className={`p-4 sm:p-5 rounded-3xl border ${t.border} ${t.cardInner} shadow-sm hover:shadow-md transition-all space-y-3 ${
                      paused ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-base truncate">{rule.name}</h4>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                              paused
                                ? 'bg-amber-500/15 text-amber-500'
                                : 'bg-emerald-500/10 text-emerald-500'
                            }`}
                          >
                            {paused ? '已暫停' : '啟用中'}
                          </span>
                        </div>
                        <p className={`text-xs font-bold ${t.textM} mt-1`}>
                          每 {rule.interval} {rule.frequency === 'monthly' ? '個月' : '週'} · 下次 {dueStr}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-black text-xl drop-shadow-sm">
                          ${Number(rule.txData?.amount || 0).toLocaleString()}
                        </span>
                        <p className={`text-xs font-bold ${t.textM} mt-0.5`}>
                          {rule.txData?.type === 'transfer' ? '轉帳' : rule.txData?.category}
                        </p>
                      </div>
                    </div>

                    <div className={`flex items-center justify-end gap-2 pt-2 border-t border-dashed ${t.border}`}>
                      <button
                        onClick={() => onTogglePause && onTogglePause(rule.id, !paused)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all active:scale-95 ${
                          paused
                            ? 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
                        }`}
                      >
                        {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                        {paused ? '恢復執行' : '暫停'}
                      </button>
                      <button
                        onClick={() => openEdit(rule)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-95 transition-all`}
                      >
                        <Edit3 className="w-3.5 h-3.5" /> 編輯
                      </button>
                      <button
                        onClick={() => onDelete(rule.id)}
                        className="p-1.5 rounded-xl text-stone-400 hover:text-red-500 transition-colors"
                        title="刪除規則"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5 h-full flex flex-col pb-8 pt-2">
        <div className="flex items-center gap-3 mb-2">
          <button
            onClick={() => {
              setView('list');
              setEditingId(null);
              setStep(1);
            }}
            className={`p-2.5 rounded-full border ${t.border} active:scale-95 transition-all hover:shadow-sm`}
          >
            <ChevronLeft className={`w-5 h-5 ${t.textM}`} />
          </button>
          <span className="font-bold text-base">
            {editingId ? '編輯規則' : '新增規則'} · 步驟 {step}/3:{' '}
            {step === 1 ? '基本設定' : step === 2 ? '記帳內容' : '確認規則'}
          </span>
        </div>
        {step === 1 && (
          <div className="space-y-5 flex-1 animate-in slide-in-from-right-2">
            <input
              value={r.name}
              onChange={(e) => setR({ ...r, name: e.target.value })}
              placeholder="規則名稱 (如: 每月房租)"
              className={`w-full p-5 rounded-2xl font-bold text-xl ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
            />
            <div className="space-y-3">
              <label className={`font-bold text-sm ${t.textM} px-1`}>多久發生一次？</label>
              <div className="flex gap-4 items-center">
                <span className="font-bold text-lg px-2">每</span>
                <input
                  type="number"
                  min="1"
                  value={r.interval}
                  onChange={(e) => setR({ ...r, interval: Math.max(1, Number(e.target.value)) })}
                  className={`w-24 p-4 rounded-xl font-bold text-xl text-center ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
                />
                <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.bg} flex-1 shadow-sm`}>
                  {['monthly:個月', 'weekly:週'].map((i) => {
                    const [k, l] = i.split(':');
                    return (
                      <button
                        key={k}
                        onClick={() => setR({ ...r, frequency: k })}
                        className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${
                          r.frequency === k ? `${t.cardInner} shadow-md ${t.primaryText}` : t.textM
                        }`}
                      >
                        {l}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <label className={`font-bold text-sm ${t.textM} px-1`}>下次執行日期</label>
              <input
                type="date"
                value={r.nextDueDateStr}
                onChange={(e) => setR({ ...r, nextDueDateStr: e.target.value })}
                className={`w-full p-4 rounded-2xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring}`}
              />
            </div>
            <button
              onClick={() => setStep(2)}
              disabled={!r.name}
              className={`w-full py-5 rounded-2xl font-bold text-lg ${t.primary} text-white shadow-md disabled:opacity-50 mt-auto active:scale-95 transition-all`}
            >
              下一步
            </button>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-5 flex-1 flex flex-col animate-in slide-in-from-right-2">
            <p className={`font-bold text-xs ${t.textM} px-1`}>設定時間到了要自動記下的內容：</p>
            <TxForm
              accounts={accounts}
              cats={cats}
              tags={[]}
              initialData={r.txData}
              templates={[]}
              settings={{}}
              onAI={() => {}}
              onAddTag={() => {}}
              onSaveTemplate={() => {}}
              onDeleteTemplate={() => {}}
              onSave={(txData) => {
                setR({ ...r, txData });
                setStep(3);
              }}
              showToast={showToast}
              t={t}
              ui={ui}
            />
          </div>
        )}
        {step === 3 && (
          <div className="space-y-6 text-center flex-1 flex flex-col justify-center items-center animate-in zoom-in-95">
            <Repeat className={`w-20 h-20 mb-4 ${t.primaryText} opacity-80`} />
            <h3 className="font-black text-3xl mb-4">
              {editingId ? '確認儲存修改？' : '確認建立規則？'}
            </h3>
            <div className={`p-6 rounded-[2rem] border ${t.border} ${t.bg} w-full text-left space-y-4 shadow-sm`}>
              <p className="flex justify-between items-center">
                <span className={`text-sm ${t.textM} font-bold`}>名稱：</span>
                <span className="font-black text-lg">{r.name}</span>
              </p>
              <p className="flex justify-between items-center">
                <span className={`text-sm ${t.textM} font-bold`}>頻率：</span>
                <span className="font-bold text-base bg-indigo-500/10 text-indigo-500 px-3 py-1 rounded-lg">
                  每 {r.interval} {r.frequency === 'monthly' ? '個月' : '週'}
                </span>
              </p>
              <p className="flex justify-between items-center">
                <span className={`text-sm ${t.textM} font-bold`}>下次執行：</span>
                <span className="font-bold text-base">{r.nextDueDateStr}</span>
              </p>
              <hr className={t.border} />
              <p className="flex justify-between items-center">
                <span className={`text-sm ${t.textM} font-bold`}>內容：</span>
                <span className="font-black text-2xl drop-shadow-sm">
                  {r.txData.type === 'transfer' ? '轉帳' : r.txData.category} ${Number(r.txData.amount || 0).toLocaleString()}
                </span>
              </p>
            </div>
            <button
              onClick={handleFinalSubmit}
              className={`w-full py-5 rounded-2xl font-black text-lg ${t.primary} text-white shadow-lg mt-auto active:scale-95 transition-all hover:brightness-110`}
            >
              {editingId ? '儲存規則變更' : '確認建立'}
            </button>
          </div>
        )}
      </div>
    );
  }
);

export default RecurringForm;
