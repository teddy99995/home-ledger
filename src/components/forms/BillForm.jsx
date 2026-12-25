import React, { useState, useEffect } from 'react';

const BillForm = React.memo(({ accounts, onSave, initialData, t }) => {
  const [n, setN] = useState(initialData?.name || '');
  const [a, setA] = useState(initialData ? String(initialData.amount) : '');
  const [d, setD] = useState(initialData?.dueDate || 1);
  const [accIds, setAccIds] = useState(
    initialData?.accountIds?.length > 0 ? initialData.accountIds : [accounts[0]?.id].filter(Boolean)
  );

  useEffect(() => {
    if (accIds.length === 0 && accounts?.[0]?.id) {
      setAccIds([accounts[0].id]);
    }
  }, [accounts, accIds.length]);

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

export default BillForm;
