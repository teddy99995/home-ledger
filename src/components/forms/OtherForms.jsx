import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Repeat, Calendar, Edit3, Pause, Play } from 'lucide-react';
import { serverTimestamp } from '../../services/firebase';
import { getLocalYYYYMMDD, safeEvaluateMath } from '../../utils/formatters';
import { ToggleSwitch } from '../common/UI';
import TxForm from './TxForm';

export const CategoryForm = React.memo(({ categories, onSave, onBack, t }) => {
  const [cats, setCats] = useState({
    expense: [...(categories.expense || [])],
    income: [...(categories.income || [])]
  });
  const [tab, setTab] = useState('expense');
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('✨');

  const handleAdd = () => {
    if (!newName.trim() || cats[tab].find((c) => c.name === newName.trim())) {
      return alert('分類名稱不能重複或空白！');
    }
    const newCategory = { name: newName.trim(), icon: newIcon, color: '#A3B18A' };
    setCats((prev) => ({ ...prev, [tab]: [...prev[tab], newCategory] }));
    setNewName('');
  };

  const handleRemove = (name) => {
    setCats((prev) => ({ ...prev, [tab]: prev[tab].filter((c) => c.name !== name) }));
  };

  return (
    <div className="space-y-6 flex flex-col h-full pb-8 pt-2">
      <button
        onClick={onBack}
        className={`text-sm font-bold ${t.textM} flex items-center gap-1.5 shrink-0 hover:text-indigo-500 transition-colors`}
      >
        <ChevronLeft className="w-4 h-4" /> 返回設定
      </button>
      <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.bg} shadow-sm`}>
        <button
          onClick={() => setTab('expense')}
          className={`flex-1 py-3 font-bold text-sm rounded-xl transition-all ${
            tab === 'expense' ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          支出分類
        </button>
        <button
          onClick={() => setTab('income')}
          className={`flex-1 py-3 font-bold text-sm rounded-xl transition-all ${
            tab === 'income' ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          收入分類
        </button>
      </div>

      <div className={`p-5 rounded-3xl border ${t.border} ${t.bg} space-y-4 shadow-sm`}>
        <label className={`font-bold text-sm ${t.textM} px-1`}>新增分類</label>
        <div className="flex gap-3">
          <input
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            maxLength={2}
            className={`w-16 p-4 rounded-xl font-bold text-center text-2xl ${t.cardInner} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-sm`}
          />
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="分類名稱"
            className={`flex-1 p-4 rounded-xl font-bold text-base ${t.cardInner} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-sm`}
          />
          <button
            onClick={handleAdd}
            disabled={!newName}
            className={`px-6 rounded-xl font-bold ${t.primaryBtnText} shadow-md disabled:opacity-50 active:scale-95 transition-all ${t.primary}`}
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar pt-2">
        <div className="grid grid-cols-2 gap-3">
          {cats[tab].map((c) => (
            <div
              key={c.name}
              className={`flex items-center justify-between p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm hover:shadow-md transition-shadow group`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl drop-shadow-sm">{c.icon}</span>
                <span className="font-bold text-sm group-hover:text-indigo-500 transition-colors">
                  {c.name}
                </span>
              </div>
              <Trash2
                onClick={() => handleRemove(c.name)}
                className="w-5 h-5 text-stone-400 hover:text-red-500 cursor-pointer transition-colors"
              />
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={() => onSave(cats)}
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg ${t.primaryBtnText} shadow-lg mt-auto active:scale-95 transition-all hover:brightness-110 ${t.primary}`}
      >
        儲存分類設定
      </button>
    </div>
  );
});

export const DatePickerModal = React.memo(({ currentDate, onSelect, t }) => {
  const [year, setYear] = useState(currentDate.getFullYear());
  const selectedMonth = currentDate.getMonth();
  const isSameYear = year === currentDate.getFullYear();

  return (
    <div className="space-y-5 pb-8 pt-2">
      <div className={`flex items-center justify-between p-3 rounded-2xl border ${t.border} ${t.bg}`}>
        <button
          onClick={() => setYear((y) => y - 1)}
          className={`p-2 rounded-xl ${t.cardInner} border ${t.border} active:scale-95`}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="font-black text-xl tracking-wider">{year} 年</span>
        <button
          onClick={() => setYear((y) => y + 1)}
          className={`p-2 rounded-xl ${t.cardInner} border ${t.border} active:scale-95`}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 12 }).map((_, i) => (
          <button
            key={i}
            onClick={() => onSelect(new Date(year, i, 1))}
            className={`py-4 rounded-2xl font-bold border text-lg active:scale-95 transition-all ${
              isSameYear && selectedMonth === i
                ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                : `${t.bg} ${t.border} hover:border-[#E3B59B]/40`
            }`}
          >
            {i + 1}月
          </button>
        ))}
      </div>
    </div>
  );
});

export const BarcodeDisplay = ({ code }) => {
  const safeCode = code ? encodeURIComponent(code) : '';
  const barcodeUrl = safeCode
    ? `https://bwipjs-api.metafloor.com/?bcid=code39&text=${safeCode}&scale=3&height=12&includetext=false`
    : null;
  return (
    <div className="mb-4">
      <div className="bg-white border-2 border-stone-200 rounded-3xl p-6 flex flex-col items-center justify-center shadow-sm min-h-[140px] relative overflow-hidden">
        {barcodeUrl ? (
          <img
            src={barcodeUrl}
            alt="Barcode"
            className="w-full h-24 object-contain mb-4 mix-blend-multiply relative z-10"
          />
        ) : (
          <div className="flex gap-1.5 h-16 mb-4 w-full justify-center opacity-30 relative z-10">
            {[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1].map((v, i) => (
              <div key={i} className={`w-1.5 h-full ${v ? 'bg-[#2A2623]' : 'bg-transparent'}`} />
            ))}
          </div>
        )}
        <span className="font-mono font-black text-2xl text-[#2A2623] tracking-[0.2em] relative z-10">
          {code || '尚未設定'}
        </span>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-stone-50/50 pointer-events-none" />
      </div>
    </div>
  );
};

export const BarcodeForm = React.memo(({ codes, onSave, t }) => {
  const [tab, setTab] = useState('h');
  const [h, setH] = useState(codes.h || '');
  const [w, setW] = useState(codes.w || '');
  const [mode, setMode] = useState('view');

  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className={`flex ${t.bg} p-1.5 rounded-2xl shadow-sm`}>
        <button
          onClick={() => setTab('h')}
          className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all ${
            tab === 'h' ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          👨 老公
        </button>
        <button
          onClick={() => setTab('w')}
          className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all ${
            tab === 'w' ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          👩 老婆
        </button>
      </div>
      {mode === 'view' ? (
        <div className={`p-6 rounded-[2rem] ${t.bg} border ${t.border} space-y-6 shadow-sm`}>
          <BarcodeDisplay code={tab === 'h' ? h : w} />
          <button
            onClick={() => setMode('edit')}
            className={`w-full py-4 rounded-[1.25rem] font-bold text-sm border ${t.border} ${t.cardInner} ${t.text} shadow-sm active:scale-95 transition-all hover:border-indigo-500/30`}
          >
            設定 / 修改條碼
          </button>
        </div>
      ) : (
        <div className={`p-6 rounded-[2rem] ${t.bg} border ${t.border} space-y-6 shadow-sm`}>
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-1`}>
              {tab === 'h' ? '老公' : '老婆'} 手機條碼
            </label>
            <input
              value={tab === 'h' ? h : w}
              onChange={(e) =>
                tab === 'h'
                  ? setH(e.target.value.toUpperCase())
                  : setW(e.target.value.toUpperCase())
              }
              className={`w-full p-4 rounded-xl uppercase font-mono text-lg font-bold ${t.cardInner} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
              placeholder="/..."
            />
          </div>
          <button
            onClick={() => {
              onSave(h, w);
              setMode('view');
            }}
            className={`w-full py-4 rounded-[1.25rem] font-bold text-base text-white shadow-md ${t.primary} mt-2 active:scale-95 transition-all hover:brightness-110`}
          >
            儲存設定
          </button>
        </div>
      )}
    </div>
  );
});

export const RecurringForm = React.memo(
  ({ rules, accounts, cats, onSave, onUpdate, onTogglePause, onDelete, onBack, t, ui }) => {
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
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${t.bg} border ${t.border} ${t.textM} hover:${t.primaryText} active:scale-95 transition-all`}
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
                  {r.txData.type === 'transfer' ? '轉帳' : r.txData.category} ${r.txData.amount}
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

export const AccForm = React.memo(({ onSave, initialData, currentBalance = 0, t }) => {
  const [n, setN] = useState(initialData?.name || '');
  const [type, setType] = useState(initialData?.type || 'joint');
  const [i, setI] = useState(initialData?.icon || '💳');
  const [actualBal, setActualBal] = useState(initialData ? String(currentBalance) : '');
  const [budget, setBudget] = useState(initialData?.budget || '');
  const [singleLimit, setSingleLimit] = useState(initialData?.singleLimit || '');
  const [monthlyLimit, setMonthlyLimit] = useState(initialData?.monthlyLimit || '');
  const [isUntouchable, setIsUntouchable] = useState(initialData?.isUntouchable || false);
  const [isCredit, setIsCredit] = useState(initialData?.isCredit || false);
  const [billingDay, setBillingDay] = useState(initialData?.billingDay || '');
  const [paymentDay, setPaymentDay] = useState(initialData?.paymentDay || '');

  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className={`flex ${t.bg} p-1.5 rounded-2xl shadow-sm`}>
        <button
          onClick={() => setIsCredit(false)}
          className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${
            !isCredit ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          一般帳戶
        </button>
        <button
          onClick={() => setIsCredit(true)}
          className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${
            isCredit ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          💳 信用卡
        </button>
      </div>

      {/* 歸屬成員選擇 */}
      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>帳戶歸屬（用於成員統計與代墊結算）</label>
        <div className={`flex ${t.bg} p-1.5 rounded-2xl border ${t.border}`}>
          {[
            { id: 'joint', label: '🏠 共同' },
            { id: 'husband', label: '👨 老公' },
            { id: 'wife', label: '👩 老婆' }
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setType(opt.id)}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                type === opt.id ? `${t.cardInner} shadow-md ${t.primaryText}` : t.textM
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>{isCredit ? '卡片名稱' : '帳戶名稱'}</label>
        <input
          value={n}
          onChange={(e) => setN(e.target.value)}
          placeholder={isCredit ? '例如：國泰CUBE卡' : '例如：中信戶頭'}
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-inner transition-all`}
        />
      </div>

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>
          {initialData ? '校正目前實際餘額 ($)' : '初始餘額 ($)'}
        </label>
        <input
          type="number"
          value={actualBal}
          onChange={(e) => setActualBal(e.target.value)}
          placeholder="0"
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-inner transition-all`}
        />
        {initialData && actualBal !== '' && Number(actualBal) !== currentBalance && (
          <p className="text-xs font-bold text-indigo-500 px-2">
            將自動補一筆「餘額校正」
            {Number(actualBal) > currentBalance
              ? `收入 +$${(Number(actualBal) - currentBalance).toLocaleString()}`
              : `支出 -$${(currentBalance - Number(actualBal)).toLocaleString()}`}
          </p>
        )}
      </div>

      {!isCredit ? (
        <>
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-2`}>此帳戶每月初始總預算 ($)</label>
            <input
              type="number"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="例如：30000"
              className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-inner transition-all`}
            />
          </div>
          <div className={`flex justify-between items-center p-4 rounded-xl border ${t.border} ${t.bg} shadow-sm`}>
            <div>
              <p className={`font-bold text-sm ${t.text}`}>設為「不可動用資金」</p>
              <p className={`text-xs ${t.textM} mt-1`}>開啟後，金額不計入可用資金</p>
            </div>
            <ToggleSwitch checked={isUntouchable} onChange={setIsUntouchable} isDark={Boolean(t.isDark)} />
          </div>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-2`}>每月結帳日</label>
            <input
              type="number"
              min="1"
              max="31"
              value={billingDay}
              onChange={(e) => setBillingDay(e.target.value)}
              placeholder="如: 5"
              className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`}
            />
          </div>
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-2`}>每月繳款日</label>
            <input
              type="number"
              min="1"
              max="31"
              value={paymentDay}
              onChange={(e) => setPaymentDay(e.target.value)}
              placeholder="如: 20"
              className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className={`text-xs font-bold ${t.textM} px-2`}>單筆消費上限 ($)</label>
          <input
            type="number"
            value={singleLimit}
            onChange={(e) => setSingleLimit(e.target.value)}
            placeholder="不限制"
            className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`}
          />
        </div>
        <div className="space-y-2">
          <label className={`text-xs font-bold ${t.textM} px-2`}>
            {isCredit ? '信用卡額度' : '每月累積上限'} ($)
          </label>
          <input
            type="number"
            value={monthlyLimit}
            onChange={(e) => setMonthlyLimit(e.target.value)}
            placeholder="不限制"
            className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`}
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>圖示</label>
        <div className="flex gap-2 text-3xl overflow-x-auto py-2 hide-scrollbar">
          {['💳', '🏦', '💼', '💎', '✈️', '🪙', '🛍️', '🍎'].map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => setI(x)}
              className={`p-4 border rounded-2xl shrink-0 transition-all ${
                i === x
                  ? `${t.primaryText} ${t.bg} border-transparent shadow-md scale-105`
                  : `${t.border} ${t.cardInner}`
              }`}
            >
              {x}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() =>
          onSave({
            id: initialData?.id,
            name: n,
            type,
            icon: i,
            balance: initialData ? initialData.balance || 0 : Number(actualBal) || 0,
            targetBalance: initialData && actualBal !== '' ? Number(actualBal) : null,
            budget: budget !== '' ? Number(budget) : 0,
            singleLimit: singleLimit !== '' ? Number(singleLimit) : 0,
            monthlyLimit: monthlyLimit !== '' ? Number(monthlyLimit) : 0,
            isUntouchable: !isCredit ? isUntouchable : false,
            isCredit,
            billingDay: Number(billingDay) || '',
            paymentDay: Number(paymentDay) || ''
          })
        }
        disabled={!n}
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg ${t.primary} disabled:opacity-50 mt-4 active:scale-95 transition-all`}
      >
        {initialData ? '儲存修改' : '建立帳戶'}
      </button>
    </div>
  );
});

export const BillForm = React.memo(({ accounts, onSave, initialData, t }) => {
  const [n, setN] = useState(initialData?.name || '');
  const [a, setA] = useState(initialData ? String(initialData.amount) : '');
  const [d, setD] = useState(initialData?.dueDate || 1);
  const [accIds, setAccIds] = useState(
    initialData?.accountIds?.length > 0 ? initialData.accountIds : [accounts[0]?.id].filter(Boolean)
  );

  const toggleAcc = (id) =>
    setAccIds(
      accIds.includes(id) && accIds.length > 1
        ? accIds.filter((x) => x !== id)
        : [...new Set([...accIds, id])]
    );

  return (
    <div className="space-y-3 pb-6 pt-2">
      <div
        className={`flex items-center p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}
      >
        <span className={`text-[11px] font-bold ${t.textM} w-16 shrink-0`}>帳單名稱</span>
        <input
          value={n}
          onChange={(e) => setN(e.target.value)}
          placeholder="例如: 網路費"
          className={`flex-1 bg-transparent outline-none font-bold text-sm ${t.text}`}
        />
      </div>

      <div className={`p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner space-y-2`}>
        <span className={`text-[11px] font-bold ${t.textM}`}>扣款帳戶 (可複選平分)</span>
        <div className="flex overflow-x-auto hide-scrollbar gap-1.5">
          {accounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => toggleAcc(acc.id)}
              className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${
                accIds.includes(acc.id)
                  ? `${t.cardInner} shadow-sm text-indigo-500 border border-indigo-500/20`
                  : `border ${t.border} ${t.textM}`
              }`}
            >
              {acc.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <div
          className={`flex items-center flex-1 p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}
        >
          <span className={`text-[11px] font-bold ${t.textM} w-10 shrink-0`}>金額 $</span>
          <input
            type="number"
            value={a}
            onChange={(e) => setA(e.target.value)}
            placeholder="0"
            className={`flex-1 bg-transparent outline-none font-bold text-sm ${t.primaryText}`}
          />
        </div>
        <div
          className={`flex items-center flex-1 p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}
        >
          <span className={`text-[11px] font-bold ${t.textM} w-16 shrink-0`}>每月繳款日</span>
          <input
            type="number"
            min="1"
            max="31"
            value={d}
            onChange={(e) => setD(e.target.value)}
            className={`w-12 bg-transparent text-center outline-none font-bold text-sm ${t.text}`}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() =>
          onSave({
            id: initialData?.id,
            name: n,
            amount: Number(a),
            dueDate: Number(d),
            accountIds: accIds,
            icon: initialData?.icon || '🧾'
          })
        }
        disabled={!n || !a || accIds.length === 0}
        className={`w-full py-3.5 mt-2 rounded-[1rem] font-bold text-sm text-white shadow-md ${t.primary} disabled:opacity-50 active:scale-95 transition-all`}
      >
        {initialData ? '儲存修改' : '建立帳單'}
      </button>
    </div>
  );
});

export const SavingForm = React.memo(({ accounts, onSave, t }) => {
  const [n, setN] = useState('');
  const [a, setA] = useState('');
  const [d, setD] = useState(1);
  const [accId, setAccId] = useState(accounts[0]?.id || '');
  const [i, setI] = useState('💰');

  return (
    <div className="space-y-6 pb-8 pt-4">
      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>存錢計畫名稱</label>
        <input
          value={n}
          onChange={(e) => setN(e.target.value)}
          placeholder="例如: 買房基金、台股定存"
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
        />
      </div>

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>代表圖示</label>
        <div className="flex gap-2 text-3xl overflow-x-auto py-2 hide-scrollbar">
          {['💰', '🐷', '🏠', '🚗', '✈️', '📈', '💍', '🎓'].map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => setI(x)}
              className={`p-4 border rounded-2xl shrink-0 transition-all ${
                i === x
                  ? `${t.primaryText} ${t.bg} border-transparent shadow-md scale-105`
                  : `${t.border} ${t.cardInner} hover:bg-stone-50 dark:hover:bg-slate-800`
              }`}
            >
              {x}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>存入目標帳戶</label>
        <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1 shadow-inner`}>
          {accounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => setAccId(acc.id)}
              className={`shrink-0 px-5 py-3 font-bold text-sm rounded-xl transition-all ${
                accId === acc.id ? `${t.cardInner} shadow-md text-indigo-500` : t.textM
              }`}
            >
              {acc.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className={`text-xs font-bold ${t.textM} px-2`}>每月金額 ($)</label>
          <input
            type="number"
            value={a}
            onChange={(e) => setA(e.target.value)}
            placeholder="0"
            className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
          />
        </div>
        <div className="space-y-2">
          <label className={`text-xs font-bold ${t.textM} px-2`}>每月幾號存？</label>
          <input
            type="number"
            min="1"
            max="31"
            value={d}
            onChange={(e) => setD(e.target.value)}
            className={`w-full p-4 rounded-xl font-bold text-base text-center ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSave({ name: n, amount: Number(a), dueDate: Number(d), accountId: accId, icon: i })}
        disabled={!n || !a || !accId}
        className="w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg bg-indigo-500 disabled:opacity-50 mt-4 active:scale-95 transition-all hover:bg-indigo-600"
      >
        建立存錢計畫
      </button>
    </div>
  );
});

export const NoteForm = React.memo(({ data, onSave, onDelete, t }) => {
  const [ti, setTi] = useState(data?.title || '');
  const [c, setC] = useState(data?.content || '');

  return (
    <div className={`space-y-4 flex flex-col h-full ${t.bg} p-6 rounded-[2rem] border ${t.border} shadow-inner mb-8 mt-4`}>
      <div className={`flex justify-between items-center mb-2 border-b ${t.border} pb-4`}>
        <input
          value={ti}
          onChange={(e) => setTi(e.target.value)}
          placeholder="標題..."
          className={`w-full p-2 font-black text-2xl bg-transparent border-none focus:outline-none ${t.text}`}
        />
        {data && (
          <Trash2
            onClick={() => onDelete(data.id)}
            className={`${t.textM} hover:text-red-500 cursor-pointer w-5 h-5 shrink-0 transition-colors`}
          />
        )}
      </div>
      <textarea
        value={c}
        onChange={(e) => setC(e.target.value)}
        placeholder="內容..."
        className={`flex-1 w-full p-2 resize-none min-h-[260px] font-bold text-base bg-transparent border-none focus:outline-none ${t.textM} leading-relaxed`}
      />
      <button
        onClick={() => onSave({ id: data?.id, title: ti, content: c })}
        disabled={!ti && !c}
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg ${t.primary} disabled:opacity-50 mt-4 active:scale-95 transition-all hover:brightness-110`}
      >
        儲存筆記
      </button>
    </div>
  );
});

export const EventForm = React.memo(({ onSave, t }) => {
  const today = new Date();
  const [ti, setTi] = useState('');
  const [dateStr, setDateStr] = useState(getLocalYYYYMMDD(today));
  const [displayDate, setDisplayDate] = useState(
    `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`
  );

  const handleDateType = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 8) val = val.slice(0, 8);
    let formatted = val;
    if (val.length >= 5) formatted = `${val.slice(0, 2)}/${val.slice(2, 4)}/${val.slice(4)}`;
    else if (val.length >= 3) formatted = `${val.slice(0, 2)}/${val.slice(2)}`;
    setDisplayDate(formatted);
    if (val.length === 8) {
      const d = val.slice(0, 2);
      const m = val.slice(2, 4);
      const y = val.slice(4);
      setDateStr(`${y}-${m}-${d}`);
    }
  };

  const handleDateSelect = (e) => {
    const val = e.target.value;
    setDateStr(val);
    if (val) {
      const [y, m, d] = val.split('-');
      setDisplayDate(`${d}/${m}/${y}`);
    }
  };

  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className="space-y-2">
        <label className={`block text-xs font-bold ${t.textM} px-1`}>名稱</label>
        <input
          value={ti}
          onChange={(e) => setTi(e.target.value)}
          placeholder="名稱 (例如: 結婚紀念日)"
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
        />
      </div>
      <div className="space-y-2">
        <label className={`block text-xs font-bold ${t.textM} px-1`}>日期 (DD/MM/YYYY)</label>
        <div className="relative">
          <input
            type="text"
            value={displayDate}
            onChange={handleDateType}
            placeholder="DD/MM/YYYY"
            maxLength={10}
            className={`w-full p-4 pr-12 rounded-xl ${t.bg} border ${t.border} shadow-inner font-bold text-base outline-none focus:ring-2 ${t.ring} transition-all`}
          />
          <div className="absolute right-0 top-0 bottom-0 w-12 flex items-center justify-center overflow-hidden pointer-events-none">
            <Calendar className={`w-5 h-5 ${t.textM}`} />
          </div>
          <input
            type="date"
            value={dateStr}
            onChange={handleDateSelect}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
      </div>
      <button
        onClick={() => onSave({ title: ti, date: dateStr, icon: '🎉' })}
        disabled={!ti || !dateStr || displayDate.length !== 10}
        className="w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg bg-pink-500/90 disabled:opacity-50 mt-4 active:scale-95 transition-all hover:bg-pink-500"
      >
        新增日子
      </button>
    </div>
  );
});

export const GoalForm = React.memo(({ onSave, t }) => {
  const [ti, setTi] = useState('');
  const [a, setA] = useState('');

  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className="space-y-2">
        <label className={`block text-xs font-bold ${t.textM} px-1`}>目標名稱</label>
        <input
          value={ti}
          onChange={(e) => setTi(e.target.value)}
          placeholder="例如: 歐洲旅遊"
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
        />
      </div>
      <div className="space-y-2">
        <label className={`block text-xs font-bold ${t.textM} px-1`}>目標金額</label>
        <input
          type="number"
          value={a}
          onChange={(e) => setA(e.target.value)}
          placeholder="$0"
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
        />
      </div>
      <button
        onClick={() => onSave({ title: ti, targetAmount: Number(a) })}
        disabled={!ti || !a}
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg ${t.primary} disabled:opacity-50 mt-4 active:scale-95 transition-all hover:brightness-110`}
      >
        建立願望
      </button>
    </div>
  );
});

export const FundForm = React.memo(({ goal, onSave, t }) => {
  const [a, setA] = useState('');

  return (
    <div className="space-y-6 text-center pb-8 pt-4">
      <p className={`font-bold text-lg ${t.textM} mb-6`}>
        存入資金到 <span className={`${t.primaryText} ml-1`}>{goal?.title}</span>
      </p>
      <input
        type="number"
        value={a}
        onChange={(e) => setA(e.target.value)}
        autoFocus
        placeholder="$0"
        className={`w-full py-8 text-center font-black text-6xl bg-transparent border-b-2 ${t.border} ${t.text} focus:outline-none focus:border-indigo-500 transition-colors drop-shadow-sm`}
      />
      <button
        onClick={() => onSave(Number(a))}
        disabled={!a}
        className={`w-full py-5 rounded-[1.5rem] font-black text-xl text-white shadow-lg ${t.primary} disabled:opacity-50 mt-10 active:scale-95 transition-all hover:brightness-110`}
      >
        確認存入
      </button>
    </div>
  );
});

export const FxCalcModal = React.memo(({ currencies, t }) => {
  const [amt, setAmt] = useState('');
  const [curr, setCurr] = useState(currencies[0]?.code || '');
  const activeRate = currencies.find((c) => c.code === curr)?.rate || 1;

  if (!currencies || currencies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
        <span className="text-6xl mb-2 drop-shadow-sm">🌍</span>
        <p className={`font-bold text-lg ${t.text}`}>尚未加入任何外幣</p>
        <p className={`text-sm ${t.textM}`}>
          請先前往「設定 &gt; 多點旅行模式」加入您要使用的國家幣別喔！
        </p>
      </div>
    );
  }

  const handleKey = (k) => {
    if (k === '=') setAmt(safeEvaluateMath(amt));
    else if (k === 'C') setAmt('');
    else if (k === '⌫') setAmt(amt.slice(0, -1));
    else setAmt(amt + k);
  };

  const currentTotalAmount = Number(safeEvaluateMath(amt)) || 0;
  const isDark = Boolean(t.isDark);

  return (
    <div className="space-y-4 pb-4 pt-2 flex flex-col h-full overflow-hidden">
      <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-2 shrink-0">
        {currencies.map((c) => (
          <button
            key={c.code}
            onClick={() => setCurr(c.code)}
            className={`shrink-0 px-5 py-2.5 rounded-full font-bold text-sm transition-all ${
              curr === c.code
                ? `${t.primary} ${t.primaryBtnText} shadow-md`
                : `${t.bg} ${t.textM} border ${t.border}`
            }`}
          >
            {c.code} ({c.rate})
          </button>
        ))}
      </div>

      <div className={`p-5 sm:p-6 rounded-[2rem] ${t.bg} border ${t.border} shadow-inner space-y-4 shrink-0`}>
        <div className="flex justify-between items-end gap-4">
          <span className={`text-sm font-bold ${t.textM} shrink-0`}>輸入 {curr}</span>
          <span
            className={`bg-transparent outline-none font-black text-4xl sm:text-5xl ${t.primaryText} drop-shadow-sm truncate text-right`}
          >
            {amt || '0'}
          </span>
        </div>
        <hr className={`border-dashed ${t.border}`} />
        <div className="flex justify-between items-end gap-4">
          <span className={`text-sm font-bold ${t.textM} shrink-0`}>換算台幣 TWD</span>
          <span className={`font-black text-3xl sm:text-4xl ${t.text} truncate text-right`}>
            ${currentTotalAmount ? Math.round(currentTotalAmount * activeRate).toLocaleString() : '0'}
          </span>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-end pt-2">
        <div className="grid grid-cols-4 gap-2">
          {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', 'C', '0', '.', '+', '⌫', '00', '='].map(
            (k, i) => {
              const isOp = ['÷', '×', '-', '+', '='].includes(k);
              const isC = k === 'C' || k === '⌫';
              let btnClass;
              if (isDark) {
                if (isOp) btnClass = 'bg-black/20 text-rose-400 border border-white/5 hover:bg-black/40 shadow-sm';
                else if (isC) btnClass = 'bg-black/20 text-[#A1A1AA] border border-white/5 hover:bg-black/40 shadow-sm';
                else btnClass = 'bg-white/5 text-white shadow-sm hover:bg-white/10 border border-white/5';
              } else {
                if (isOp) btnClass = 'bg-stone-50 text-rose-500 border border-[#E4E4E7] hover:bg-stone-100 shadow-sm';
                else if (isC) btnClass = 'bg-stone-100 text-[#71717A] border border-[#E4E4E7] hover:bg-stone-200 shadow-sm';
                else btnClass = 'bg-white text-[#09090B] shadow-md border border-[#E4E4E7] hover:bg-stone-50';
              }
              return (
                <button
                  key={i}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleKey(k);
                  }}
                  className={`h-[54px] sm:h-[60px] rounded-[1rem] font-black text-[22px] active:scale-95 transition-all duration-150 ${
                    k === '='
                      ? `col-span-2 ${t.primary} ${t.primaryBtnText} shadow-lg hover:brightness-110`
                      : btnClass
                  }`}
                >
                  {k}
                </button>
              );
            }
          )}
        </div>
      </div>
    </div>
  );
});
