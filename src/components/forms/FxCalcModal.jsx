import React, { useState } from 'react';
import { safeEvaluateMath } from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';

const FxCalcModal = React.memo(({ currencies, t }) => {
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
    hapticTap();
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

export default FxCalcModal;
