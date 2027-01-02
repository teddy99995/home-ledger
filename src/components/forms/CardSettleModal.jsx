import React, { useState, useMemo } from 'react';
import { CreditCard, Wallet, ExternalLink, Calendar, Check, Loader2 } from 'lucide-react';
import { accountNeedsOwnerBadge, getAccountOwnerMeta, getLocalYYYYMMDD } from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';

const CardSettleModal = React.memo(
  ({ card, summary, currentBalance = 0, accounts = [], onSettle, showToast, t }) => {
    const bankAccounts = useMemo(
      () => (accounts || []).filter((a) => !a.isCredit && a.id !== card?.id),
      [accounts, card?.id]
    );

    const currentDebt = Math.max(0, -(Number(currentBalance) || 0));
    const hasBillingDay = Boolean(summary?.hasBillingDay);
    const billedAmount = Number(summary?.billedAmount) || 0;
    const defaultAmount = hasBillingDay && billedAmount > 0 ? billedAmount : currentDebt;

    const hasBoundAccount = Boolean(
      card?.defaultPayAccountId && bankAccounts.some((a) => a.id === card.defaultPayAccountId)
    );

    const [mode, setMode] = useState(() => {
      if (card?.defaultPayAccountId === '__external__') return 'external';
      if (hasBoundAccount) return 'account';
      return bankAccounts.length > 0 ? 'account' : 'external';
    });
    const [fromAccountId, setFromAccountId] = useState(() =>
      hasBoundAccount ? card.defaultPayAccountId : bankAccounts[0]?.id || ''
    );
    const [amount, setAmount] = useState(defaultAmount > 0 ? String(defaultAmount) : '');
    const [date, setDate] = useState(() => getLocalYYYYMMDD(new Date()));
    const [note, setNote] = useState(
      () =>
        `信用卡結清${
          hasBillingDay && summary?.billedRange
            ? ` (${summary.billedRange})`
            : card?.name
              ? ` (${card.name})`
              : ''
        }`
    );
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!card) return null;
    const owner = getAccountOwnerMeta(card);

    const handleConfirm = async () => {
      const numAmt = Number(amount);
      if (!numAmt || numAmt <= 0 || Number.isNaN(numAmt)) {
        return showToast?.('請輸入大於 0 的結清金額', 'error');
      }
      if (mode === 'account' && !fromAccountId) {
        return showToast?.('請選擇扣款銀行帳戶，或改選外部帳戶繳款', 'error');
      }
      setIsSubmitting(true);
      try {
        await onSettle({
          card,
          mode,
          fromAccountId: mode === 'account' ? fromAccountId : null,
          amount: Math.round(numAmt),
          date,
          note: (note || '').trim() || `信用卡結清 (${card.name})`,
          statementKey: summary?.statementKey || getLocalYYYYMMDD(new Date())
        });
      } finally {
        setIsSubmitting(false);
      }
    };

    return (
      <div className="space-y-4 pb-10 pt-1">
        {/* 卡片摘要 */}
        <div className={`hl-card p-4 rounded-[1.65rem] border ${t.border} ${t.bg} space-y-3`}>
          <div className="flex items-center gap-3">
            <div
              style={{
                backgroundColor: `${t.accentHex}1F`,
                color: t.accentHex
              }}
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shrink-0"
            >
              {card.icon || '💳'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className={`font-black text-base truncate ${t.text}`}>{card.name}</h4>
                <span className={`shrink-0 text-[9.5px] font-black px-1.5 py-0.5 rounded-full leading-none ${owner.badgeClass}`}>
                  {owner.emoji} {owner.label}
                </span>
              </div>
              <p className={`text-[11px] font-bold ${t.textM}`}>
                結帳 {card.billingDay || '-'} 號 · 繳款 {card.paymentDay || '-'} 號
                {hasBillingDay && summary?.billedRange ? ` · ${summary.billedRange}` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className={`p-2.5 rounded-xl ${t.cardInner} border ${t.border}`}>
              <span className={`text-[10px] font-bold ${t.textM} block`}>
                {hasBillingDay ? '本期已出帳' : `本月刷卡 (${summary?.currentMonthLabel || ''})`}
              </span>
              <span className="hl-num text-base font-black text-rose-500">
                ${(hasBillingDay ? billedAmount : Number(summary?.currentMonthSpend) || 0).toLocaleString()}
              </span>
            </div>
            <div className={`p-2.5 rounded-xl ${t.cardInner} border ${t.border}`}>
              <span className={`text-[10px] font-bold ${t.textM} block`}>卡片目前總欠款</span>
              <span className={`hl-num text-base font-black ${t.text}`}>
                ${currentDebt.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* 雙模式扣款選擇 */}
        <div className="space-y-2">
          <label className={`text-xs font-extrabold ${t.textM} px-1`}>選擇繳款扣款方式</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setMode('account');
              }}
              disabled={bankAccounts.length === 0}
              style={
                mode === 'account'
                  ? {
                      borderColor: t.accentHex,
                      backgroundColor: `${t.accentHex}1A`,
                      boxShadow: `inset 0 0 0 1px ${t.accentHex}33`
                    }
                  : undefined
              }
              className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] disabled:opacity-40 ${
                mode === 'account' ? '' : `${t.border} ${t.bg}`
              }`}
            >
              <div className={`flex items-center gap-1.5 font-black text-xs ${t.primaryText}`}>
                <Wallet className="w-4 h-4 shrink-0" />
                <span>從帳本帳戶扣款</span>
              </div>
              <p className={`text-[10px] font-bold ${t.textM} mt-1 leading-snug`}>
                有對應銀行帳戶，產生轉帳並扣除該銀行餘額
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                setMode('external');
              }}
              className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                mode === 'external'
                  ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/20'
                  : `${t.border} ${t.bg}`
              }`}
            >
              <div className="flex items-center gap-1.5 font-black text-xs text-emerald-500">
                <ExternalLink className="w-4 h-4 shrink-0" />
                <span>外部帳戶 / 現金</span>
              </div>
              <p className={`text-[10px] font-bold ${t.textM} mt-1 leading-snug`}>
                無對應銀行帳戶，僅結清卡費不扣帳本餘額
              </p>
            </button>
          </div>
        </div>

        {/* 選擇對應扣款銀行帳戶 */}
        {mode === 'account' && bankAccounts.length > 0 && (
          <div className="space-y-1.5">
            <label className={`text-xs font-extrabold ${t.textM} px-1`}>扣款銀行帳戶</label>
            <div className="flex flex-wrap gap-2">
              {bankAccounts.map((acc) => {
                const active = fromAccountId === acc.id;
                const btnOwner = getAccountOwnerMeta(acc);
                const showOwner = accountNeedsOwnerBadge(acc);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setFromAccountId(acc.id);
                    }}
                    className={`px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap transition-all active:scale-95 ${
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
                          active ? btnOwner.activeBadgeClass : btnOwner.badgeClass
                        }`}
                      >
                        {btnOwner.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 結清金額 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1 gap-2">
            <label className={`text-xs font-extrabold ${t.textM}`}>結清金額 ($)</label>
            <div className="flex items-center gap-1.5">
              {billedAmount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setAmount(String(billedAmount));
                  }}
                  className="hl-num text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
                >
                  已出帳 ${billedAmount.toLocaleString()}
                </button>
              )}
              {currentDebt > 0 && currentDebt !== billedAmount && (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setAmount(String(currentDebt));
                  }}
                  className={`hl-num hl-accent-pill text-[10px] font-black px-2 py-0.5 rounded-full ${t.primaryText}`}
                >
                  全額 ${currentDebt.toLocaleString()}
                </button>
              )}
            </div>
          </div>
          <input
            type="number"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="輸入繳款金額"
            className={`hl-num w-full p-3.5 rounded-2xl font-black text-xl ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} ${t.text}`}
          />
        </div>

        {/* 日期與備註 */}
        <div className="grid grid-cols-2 gap-2">
          <div className={`flex items-center px-3 py-2.5 rounded-xl border ${t.border} ${t.bg}`}>
            <Calendar className={`w-4 h-4 ${t.textM} mr-1.5 shrink-0`} />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`w-full bg-transparent text-xs font-bold outline-none ${t.text}`}
            />
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="備註"
            className={`px-3 py-2.5 rounded-xl text-xs font-bold border ${t.border} ${t.bg} outline-none ${t.text}`}
          />
        </div>

        <button
          type="button"
          disabled={isSubmitting || !amount}
          onClick={handleConfirm}
          className={`w-full py-4 rounded-[1.35rem] font-black text-base ${t.primary} ${t.primaryBtnText} shadow-lg active:scale-[0.98] disabled:opacity-40 transition-all hover:brightness-105 flex items-center justify-center gap-2`}
        >
          {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
          {mode === 'account' ? '確認轉帳並結清帳單' : '確認外部繳款並結清'}
        </button>

        <p className={`text-[10px] font-bold text-center ${t.textM} flex items-center justify-center gap-1`}>
          <CreditCard className="w-3 h-3" />
          結清紀錄採「轉帳」入帳，不會重複計算當月收支統計
        </p>
      </div>
    );
  }
);

export default CardSettleModal;
