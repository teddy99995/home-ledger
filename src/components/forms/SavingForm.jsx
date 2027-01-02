import React, { useState, useEffect } from 'react';
import { formatAccountLabel } from '../../utils/formatters';

const SavingForm = React.memo(({ accounts, onSave, t }) => {
  const [n, setN] = useState('');
  const [a, setA] = useState('');
  const [d, setD] = useState(1);
  const [accId, setAccId] = useState(accounts[0]?.id || '');
  const [i, setI] = useState('💰');

  useEffect(() => {
    if (!accId && accounts?.[0]?.id) {
      setAccId(accounts[0].id);
    }
  }, [accounts, accId]);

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
              className={`shrink-0 px-5 py-3 font-bold text-sm rounded-xl whitespace-nowrap transition-all ${
                accId === acc.id ? `${t.cardInner} shadow-md text-indigo-500` : t.textM
              }`}
            >
              {formatAccountLabel(acc, { includeCardPrefix: true })}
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

export default SavingForm;
