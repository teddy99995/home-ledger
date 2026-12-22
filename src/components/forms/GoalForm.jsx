import React, { useState } from 'react';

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

export default GoalForm;
