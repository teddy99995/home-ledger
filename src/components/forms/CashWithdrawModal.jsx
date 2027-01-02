import React, { useState, useMemo } from 'react';
import { Banknote, Wallet, Calendar, Loader2, ArrowRight } from 'lucide-react';
import {
  accountNeedsOwnerBadge,
  formatAccountLabel,
  getAccountOwnerMeta,
  getLocalYYYYMMDD
} from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';

const QUICK_AMOUNTS = [1000, 3000, 5000, 10000];
const CASH_NAME_RE = /現金|錢包|皮夾|零用|cash|wallet/i;

const CashWithdrawModal = React.memo(
  ({ accounts = [], accBal = {}, initialFromAccountId = '', onWithdraw, showToast, t }) => {
    const bankAccounts = useMemo(
      () => (accounts || []).filter((a) => !a.isCredit),
      [accounts]
    );

    const detectedCashAccount = useMemo(
      () => bankAccounts.find((a) => CASH_NAME_RE.test(a.name || '')) || null,
      [bankAccounts]
    );

    const [fromAccountId, setFromAccountId] = useState(() => {
      if (initialFromAccountId && bankAccounts.some((a) => a.id === initialFromAccountId)) {
        return initialFromAccountId;
      }
      const nonCash = bankAccounts.find((a) => a.id !== detectedCashAccount?.id);
      return nonCash?.id || bankAccounts[0]?.id || '';
    });

    const targetCashCandidates = useMemo(
      () => bankAccounts.filter((a) => a.id !== fromAccountId),
      [bankAccounts, fromAccountId]
    );

    const [mode, setMode] = useState(() =>
      detectedCashAccount && detectedCashAccount.id !== fromAccountId ? 'account' : 'cash_out'
    );
    const [toAccountId, setToAccountId] = useState(() => {
      if (detectedCashAccount && detectedCashAccount.id !== fromAccountId) {
        return detectedCashAccount.id;
      }
      return targetCashCandidates[0]?.id || '';
    });
    const [amount, setAmount] = useState('');
    const [fee, setFee] = useState('');
    const [date, setDate] = useState(() => getLocalYYYYMMDD(new Date()));
    const [note, setNote] = useState('ATM 提領現金');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fromAcc = bankAccounts.find((a) => a.id === fromAccountId) || null;
    const fromBal = fromAcc ? accBal[fromAcc.id] || 0 : 0;
    const numAmt = Number(amount) || 0;
    const numFee = Math.max(0, Number(fee) || 0);
    const totalDeduct = numAmt + numFee;
    const afterBal = fromBal - totalDeduct;

    const handleConfirm = async () => {
      if (!fromAccountId) {
        return showToast?.('請選擇要提領的銀行帳戶', 'error');
      }
      if (!numAmt || numAmt <= 0 || Number.isNaN(numAmt)) {
        return showToast?.('請輸入大於 0 的提領金額', 'error');
      }
      if (mode === 'account' && (!toAccountId || toAccountId === fromAccountId)) {
        return showToast?.('請選擇要存入的現金／錢包帳戶，或改選「直接領現出帳」', 'error');
      }
      setIsSubmitting(true);
      try {
        await onWithdraw({
          fromAccountId,
          toAccountId: mode === 'account' ? toAccountId : null,
          amount: Math.round(numAmt),
          fee: Math.round(numFee),
          date,
          note: (note || '').trim() || 'ATM 提領現金'
        });
      } finally {
        setIsSubmitting(false);
      }
    };

    if (bankAccounts.length === 0) {
      return (
        <div className={`py-8 text-center text-xs font-bold ${t.textM}`}>
          請先建立至少一個銀行帳戶後再使用提領現金功能。
        </div>
      );
    }

    return (
      <div className="space-y-4 pb-10 pt-1">
        {/* 提領來源銀行帳戶 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <label className={`text-xs font-extrabold ${t.textM}`}>提領來源帳戶</label>
            {fromAcc && (
              <span className={`hl-num text-[11px] font-bold ${fromBal < 0 ? 'text-rose-500' : t.primaryText}`}>
                目前餘額 ${fromBal.toLocaleString()}
              </span>
            )}
          </div>
          <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
            {bankAccounts.map((acc) => {
              const active = fromAccountId === acc.id;
              const bal = accBal[acc.id] || 0;
              const owner = getAccountOwnerMeta(acc);
              const showOwner = accountNeedsOwnerBadge(acc);
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setFromAccountId(acc.id);
                    if (toAccountId === acc.id) {
                      const alt = bankAccounts.find((x) => x.id !== acc.id)?.id || '';
                      setToAccountId(alt);
                      if (!alt) setMode('cash_out');
                    }
                  }}
                  className={`shrink-0 px-3 py-2 rounded-xl border text-left transition-all active:scale-95 flex items-center gap-2 ${
                    active
                      ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-sm`
                      : `${t.bg} ${t.border} ${t.text}`
                  }`}
                >
                  <span className="text-base">{acc.icon}</span>
                  <div className="leading-tight">
                    <div className="flex items-center gap-1 whitespace-nowrap">
                      <span className="text-xs font-black">{acc.name}</span>
                      {showOwner && (
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                            active ? owner.activeBadgeClass : owner.badgeClass
                          }`}
                        >
                          {owner.label}
                        </span>
                      )}
                    </div>
                    <span className={`hl-num text-[9.5px] font-bold block ${active ? 'opacity-90' : t.textM}`}>
                      ${bal.toLocaleString()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 現金去向雙模式 */}
        <div className="space-y-2">
          <label className={`text-xs font-extrabold ${t.textM} px-1`}>現金去向</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={targetCashCandidates.length === 0}
              onClick={() => {
                hapticTap();
                setMode('account');
                if (!toAccountId || toAccountId === fromAccountId) {
                  setToAccountId(targetCashCandidates[0]?.id || '');
                }
              }}
              style={
                mode === 'account'
                  ? {
                      borderColor: t.accentHex,
                      backgroundColor: `${t.accentHex}1A`
                    }
                  : undefined
              }
              className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] disabled:opacity-40 ${
                mode === 'account' ? '' : `${t.bg} ${t.border}`
              }`}
            >
              <Wallet className={`w-4 h-4 mb-1 ${mode === 'account' ? t.primaryText : t.textM}`} />
              <p className={`text-xs font-black ${t.text}`}>轉入現金／錢包</p>
              <p className={`text-[10px] font-bold ${t.textM} mt-0.5`}>帳本內轉帳，同步增加現金餘額</p>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setMode('cash_out');
              }}
              className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                mode === 'cash_out'
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : `${t.bg} ${t.border}`
              }`}
            >
              <Banknote className={`w-4 h-4 mb-1 ${mode === 'cash_out' ? 'text-emerald-500' : t.textM}`} />
              <p className={`text-xs font-black ${t.text}`}>直接領現出帳</p>
              <p className={`text-[10px] font-bold ${t.textM} mt-0.5`}>只扣銀行餘額，不計入消費統計</p>
            </button>
          </div>

          {mode === 'account' && targetCashCandidates.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pt-1">
              {targetCashCandidates.map((acc) => {
                const active = toAccountId === acc.id;
                const owner = getAccountOwnerMeta(acc);
                const showOwner = accountNeedsOwnerBadge(acc);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setToAccountId(acc.id);
                    }}
                    className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap transition-all active:scale-95 ${
                      active
                        ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-sm`
                        : `${t.bg} ${t.border} ${t.text}`
                    }`}
                  >
                    <span>{acc.icon}</span>
                    <span>{acc.name}</span>
                    {showOwner && (
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                          active ? owner.activeBadgeClass : owner.badgeClass
                        }`}
                      >
                        {owner.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 提領金額與跨行手續費 */}
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2 space-y-1 min-w-0">
              <label className={`text-[11px] font-bold ${t.textM} px-1`}>提領金額 ($)</label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="例如：3000"
                className={`w-full min-w-0 p-3 rounded-xl font-black text-base hl-num ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} ${t.primaryText}`}
              />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex items-center justify-between px-1">
                <label className={`text-[11px] font-bold ${t.textM} truncate`}>手續費</label>
                <button
                  type="button"
                  onClick={() => setFee((prev) => (prev === '5' ? '' : '5'))}
                  className={`text-[10px] font-black ${t.primaryText} hover:underline shrink-0`}
                >
                  $5
                </button>
              </div>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                placeholder="0"
                className={`w-full min-w-0 p-3 rounded-xl font-black text-base hl-num ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} ${t.text}`}
              />
            </div>
          </div>

          <div className="flex gap-1.5">
            {QUICK_AMOUNTS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  hapticTap();
                  setAmount(String(val));
                }}
                className={`flex-1 py-1.5 rounded-xl text-[11px] font-black hl-num border ${t.border} ${t.bg} ${t.textM} ${t.hoverPrimaryText} active:scale-95 transition-all`}
              >
                ${val.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        {/* 即時餘額試算 */}
        {numAmt > 0 && fromAcc && (
          <div className={`p-3 rounded-2xl border ${t.border} ${t.bg} text-[11px] font-bold flex items-center justify-between gap-2`}>
            <span className={`${t.textM} truncate`}>
              {formatAccountLabel(fromAcc)} 提領後餘額{numFee > 0 ? `（含手續費 $${numFee}）` : ''}
            </span>
            <span className={`hl-num font-black whitespace-nowrap flex items-center gap-1 ${afterBal < 0 ? 'text-rose-500' : t.text}`}>
              ${fromBal.toLocaleString()} <ArrowRight className="w-3 h-3 opacity-60" /> ${afterBal.toLocaleString()}
            </span>
          </div>
        )}

        {/* 日期與備註 */}
        <div className="grid grid-cols-2 gap-2">
          <div className={`flex items-center min-w-0 px-3 py-2.5 rounded-xl border ${t.border} ${t.bg}`}>
            <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5 shrink-0`} />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`w-full min-w-0 bg-transparent text-xs font-bold outline-none ${t.text}`}
            />
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="備註（如：7-11 ATM）"
            className={`min-w-0 px-3 py-2.5 rounded-xl text-xs font-bold border ${t.border} ${t.bg} outline-none ${t.text}`}
          />
        </div>

        <button
          type="button"
          disabled={isSubmitting || numAmt <= 0 || !fromAccountId}
          onClick={handleConfirm}
          className={`w-full py-3.5 rounded-2xl font-black text-sm ${t.primary} ${t.primaryBtnText} shadow-md disabled:opacity-40 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5`}
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Banknote className="w-4 h-4" />}
          確認提領現金 {numAmt > 0 ? `$${numAmt.toLocaleString()}` : ''}
        </button>
      </div>
    );
  }
);

export default CashWithdrawModal;
