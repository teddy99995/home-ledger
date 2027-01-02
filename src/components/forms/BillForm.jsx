import React, { useState, useEffect } from 'react';
import { formatAccountLabel } from '../../utils/formatters';

const BillForm = React.memo(({ accounts, onSave, initialData, t }) => {
  const [kind, setKind] = useState(initialData?.kind || 'bill');
  const [n, setN] = useState(initialData?.name || '');
  const [a, setA] = useState(initialData ? String(initialData.amount) : '');
  const [d, setD] = useState(initialData?.dueDate || 1);
  const [accIds, setAccIds] = useState(
    initialData?.accountIds?.length > 0 ? initialData.accountIds : [accounts[0]?.id].filter(Boolean)
  );
  const [fromAccId, setFromAccId] = useState(
    initialData?.fromAccountId || accounts[0]?.id || ''
  );
  const [toAccId, setToAccId] = useState(
    initialData?.toAccountId ||
      accounts.find((acc) => acc.id !== (initialData?.fromAccountId || accounts[0]?.id))?.id ||
      ''
  );

  useEffect(() => {
    if (accIds.length === 0 && accounts?.[0]?.id) {
      setAccIds([accounts[0].id]);
    }
    const nextFrom = fromAccId || accounts?.[0]?.id || '';
    if (!fromAccId && nextFrom) setFromAccId(nextFrom);
    if (!toAccId && accounts?.length > 1) {
      const alt = accounts.find((acc) => acc.id !== nextFrom)?.id || '';
      if (alt) setToAccId(alt);
    }
  }, [accounts, accIds.length, fromAccId, toAccId]);

  const toggleAcc = (id) =>
    setAccIds(
      accIds.includes(id) && accIds.length > 1
        ? accIds.filter((x) => x !== id)
        : [...new Set([...accIds, id])]
    );

  const isTransferValid = kind === 'transfer' && fromAccId && toAccId && fromAccId !== toAccId;
  const canSubmit = Boolean(n && a && (kind === 'transfer' ? isTransferValid : accIds.length > 0));

  return (
    <div className="space-y-3 pb-6 pt-2">
      <div className={`flex ${t.bg} p-1 rounded-xl border ${t.border}`}>
        <button
          type="button"
          onClick={() => setKind('bill')}
          className={`flex-1 py-2 text-xs font-extrabold rounded-lg transition-all ${
            kind === 'bill' ? `${t.cardInner} shadow-sm ${t.primaryText}` : t.textM
          }`}
        >
          🧾 一般帳單
        </button>
        <button
          type="button"
          onClick={() => setKind('transfer')}
          className={`flex-1 py-2 text-xs font-extrabold rounded-lg transition-all ${
            kind === 'transfer' ? `${t.cardInner} shadow-sm ${t.primaryText}` : t.textM
          }`}
        >
          🔁 固定轉帳
        </button>
      </div>

      <div
        className={`flex items-center p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}
      >
        <span className={`text-[11px] font-bold ${t.textM} w-16 shrink-0`}>
          {kind === 'transfer' ? '轉帳名稱' : '帳單名稱'}
        </span>
        <input
          value={n}
          onChange={(e) => setN(e.target.value)}
          placeholder={kind === 'transfer' ? '例如: 每月轉共同戶' : '例如: 網路費'}
          className={`flex-1 min-w-0 bg-transparent outline-none font-bold text-sm ${t.text}`}
        />
      </div>

      {kind === 'transfer' ? (
        <div className="grid grid-cols-2 gap-2.5">
          <div className={`p-2.5 rounded-xl border ${t.border} ${t.bg} space-y-1`}>
            <span className={`text-[11px] font-bold ${t.textM}`}>轉出帳戶</span>
            <select
              value={fromAccId}
              onChange={(e) => {
                const nextFrom = e.target.value;
                setFromAccId(nextFrom);
                if (nextFrom === toAccId) {
                  const alt = accounts.find((acc) => acc.id !== nextFrom)?.id || '';
                  if (alt) setToAccId(alt);
                }
              }}
              className={`w-full bg-transparent font-bold text-xs outline-none ${t.text}`}
            >
              <optgroup label="🏦 一般帳戶">
                {accounts
                  .filter((acc) => !acc.isCredit)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.icon} {formatAccountLabel(acc)}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="💳 信用卡">
                {accounts
                  .filter((acc) => acc.isCredit)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.icon} {formatAccountLabel(acc)}
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>
          <div className={`p-2.5 rounded-xl border ${t.border} ${t.bg} space-y-1`}>
            <span className={`text-[11px] font-bold ${t.textM}`}>轉入帳戶</span>
            <select
              value={toAccId}
              onChange={(e) => setToAccId(e.target.value)}
              className={`w-full bg-transparent font-bold text-xs outline-none ${t.text}`}
            >
              <optgroup label="🏦 一般帳戶">
                {accounts
                  .filter((acc) => !acc.isCredit)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.icon} {formatAccountLabel(acc)}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="💳 信用卡">
                {accounts
                  .filter((acc) => acc.isCredit)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.icon} {formatAccountLabel(acc)}
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>
        </div>
      ) : (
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
                    ? `${t.cardInner} shadow-sm ${t.primaryText} border ${t.border}`
                    : `border ${t.border} ${t.textM}`
                }`}
              >
                {formatAccountLabel(acc)}
              </button>
            ))}
          </div>
        </div>
      )}

      {kind === 'transfer' && fromAccId === toAccId && (
        <p className="text-[11px] font-bold text-rose-500 px-1">轉出與轉入帳戶不能相同</p>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <div
          className={`flex items-center gap-1.5 min-w-0 p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}
        >
          <span className={`text-[11px] font-bold ${t.textM} shrink-0 whitespace-nowrap`}>金額 $</span>
          <input
            type="number"
            inputMode="decimal"
            value={a}
            onChange={(e) => setA(e.target.value)}
            placeholder="0"
            className={`w-full min-w-0 bg-transparent outline-none font-bold text-sm hl-num ${t.primaryText}`}
          />
        </div>
        <div
          className={`flex items-center justify-between gap-1.5 min-w-0 p-2.5 rounded-xl border ${t.border} ${t.bg} shadow-inner focus-within:ring-1 ${t.ring} transition-all`}
        >
          <span className={`text-[11px] font-bold ${t.textM} shrink-0 whitespace-nowrap`}>每月執行日</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="31"
            value={d}
            onChange={(e) => setD(e.target.value)}
            className={`w-11 min-w-0 bg-transparent text-center outline-none font-bold text-sm hl-num ${t.text}`}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() =>
          onSave({
            id: initialData?.id,
            kind,
            name: n,
            amount: Number(a),
            dueDate: Number(d),
            accountIds: kind === 'bill' ? accIds : [],
            fromAccountId: kind === 'transfer' ? fromAccId : null,
            toAccountId: kind === 'transfer' ? toAccId : null,
            icon: initialData?.icon || (kind === 'transfer' ? '🔁' : '🧾')
          })
        }
        disabled={!canSubmit}
        className={`w-full py-3.5 mt-2 rounded-[1rem] font-bold text-sm ${t.primaryBtnText} shadow-md ${t.primary} disabled:opacity-50 active:scale-95 transition-all`}
      >
        {initialData ? '儲存修改' : kind === 'transfer' ? '建立固定轉帳' : '建立帳單'}
      </button>
    </div>
  );
});

export default BillForm;