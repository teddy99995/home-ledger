import React, { useState } from 'react';
import { ArrowRightLeft, ReceiptText } from 'lucide-react';
import { safeEvaluateMath } from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';

const FxCalcModal = React.memo(({ currencies, onQuickLog, t }) => {
  const [amt, setAmt] = useState('');
  const [curr, setCurr] = useState(currencies[0]?.code || '');
  const [direction, setDirection] = useState('fxToTwd'); // 'fxToTwd' | 'twdToFx'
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
  const isFxToTwd = direction === 'fxToTwd';
  const convertedValue = isFxToTwd
    ? Math.round(currentTotalAmount * activeRate)
    : activeRate > 0
      ? Number((currentTotalAmount / activeRate).toFixed(2))
      : 0;
  const foreignAmountForLog = isFxToTwd ? currentTotalAmount : convertedValue;
  const isDark = Boolean(t.isDark);

  const toggleDirection = () => {
    hapticTap();
    setDirection((d) => (d === 'fxToTwd' ? 'twdToFx' : 'fxToTwd'));
  };

  return (
    <div className="space-y-3 pb-4 pt-2 flex flex-col h-full overflow-hidden">
      <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1 shrink-0">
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

      <div className={`p-5 rounded-[2rem] ${t.bg} border ${t.border} shadow-inner space-y-3 shrink-0`}>
        <div className="flex justify-between items-end gap-4">
          <span className={`text-sm font-bold ${t.textM} shrink-0`}>
            {isFxToTwd ? `輸入 ${curr}` : '輸入台幣 TWD'}
          </span>
          <span
            className={`bg-transparent outline-none font-black text-4xl sm:text-5xl ${t.primaryText} drop-shadow-sm truncate text-right`}
          >
            {amt || '0'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <hr className={`flex-1 border-dashed ${t.border}`} />
          <button
            type="button"
            onClick={toggleDirection}
            className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 border ${t.border} ${t.cardInner} text-[#0EA5E9] shadow-sm active:scale-95 transition-all`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            {isFxToTwd ? `${curr} → TWD` : `TWD → ${curr}`}
          </button>
          <hr className={`flex-1 border-dashed ${t.border}`} />
        </div>

        <div className="flex justify-between items-end gap-4">
          <span className={`text-sm font-bold ${t.textM} shrink-0`}>
            {isFxToTwd ? '換算台幣 TWD' : `換算 ${curr}`}
          </span>
          <span className={`font-black text-3xl sm:text-4xl ${t.text} truncate text-right`}>
            {isFxToTwd
              ? `$${currentTotalAmount ? convertedValue.toLocaleString() : '0'}`
              : `${curr} ${currentTotalAmount ? convertedValue.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '0'}`}
          </span>
        </div>

        {onQuickLog && currentTotalAmount > 0 && (
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onQuickLog({ currency: curr, amount: foreignAmountForLog });
            }}
            className="w-full py-2.5 rounded-xl font-bold text-xs text-white bg-[#0EA5E9] hover:brightness-110 active:scale-[0.98] transition-all shadow-md flex items-center justify-center gap-1.5"
          >
            <ReceiptText className="w-4 h-4" />
            一鍵帶入記帳 ({curr} {foreignAmountForLog.toLocaleString(undefined, { maximumFractionDigits: 2 })})
          </button>
        )}
      </div>

      <div className="flex-1 flex flex-col justify-end pt-1">
        <div className="grid grid-cols-4 gap-2">
          {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', 'C', '0', '.', '+', '⌫', '00', '='].map(
            (k, i) => {
              const isOp = ['÷', '×', '-', '+', '='].includes(k);
              const isC = k === 'C' || k === '⌫';
              let btnClass;
              if (isDark) {
                if (isOp) btnClass = 'bg-sky-500/15 text-sky-400 border border-sky-500/20 hover:bg-sky-500/25';
                else if (isC) btnClass = 'bg-white/[0.03] text-[#A3ADBF] border border-white/[0.06] hover:bg-white/[0.08]';
                else btnClass = 'bg-white/[0.06] text-[#F5F3EF] border border-white/[0.07] hover:bg-white/[0.11] shadow-sm';
              } else {
                if (isOp) btnClass = 'bg-sky-50 text-sky-600 border border-sky-200/80 hover:bg-sky-100';
                else if (isC) btnClass = 'bg-[#F5F0E8] text-[#857C72] border border-[#EAE2D6] hover:bg-[#EDE5D9]';
                else btnClass = 'bg-white text-[#3A2F25] border border-[#EFE8DC] hover:bg-[#FBF8F3] shadow-[0_2px_6px_-2px_rgba(63,51,40,0.12)]';
              }
              return (
                <button
                  key={i}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleKey(k);
                  }}
                  className={`h-[52px] sm:h-[58px] rounded-2xl font-black text-[22px] active:scale-90 transition-all duration-150 ${
                    k === '='
                      ? `col-span-2 ${t.primary} ${t.primaryBtnText} shadow-md hover:brightness-105`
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
