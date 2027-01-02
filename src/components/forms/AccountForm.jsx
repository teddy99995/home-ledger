import React, { useState } from 'react';
import { ToggleSwitch } from '../common/UI';
import { WALLET_CARD_STYLES, resolveWalletCardStyle } from '../../utils/walletThemes';
import { formatAccountLabel, getAccountOwnerMeta } from '../../utils/formatters';

const AccountForm = React.memo(({ onSave, initialData, currentBalance = 0, accounts = [], t }) => {
  const isEdit = Boolean(initialData?.id);
  const [n, setN] = useState(initialData?.name || '');
  const [type, setType] = useState(initialData?.type || 'joint');
  const [i, setI] = useState(initialData?.icon || '💳');
  const [actualBal, setActualBal] = useState(isEdit ? String(currentBalance) : '');
  const [budget, setBudget] = useState(initialData?.budget || '');
  const [singleLimit, setSingleLimit] = useState(initialData?.singleLimit || '');
  const [monthlyLimit, setMonthlyLimit] = useState(initialData?.monthlyLimit || '');
  const [isUntouchable, setIsUntouchable] = useState(initialData?.isUntouchable || false);
  const [isCredit, setIsCredit] = useState(Boolean(initialData?.isCredit));
  const [billingDay, setBillingDay] = useState(initialData?.billingDay || '');
  const [paymentDay, setPaymentDay] = useState(initialData?.paymentDay || '');
  const [defaultPayAccountId, setDefaultPayAccountId] = useState(
    initialData?.defaultPayAccountId || ''
  );
  const [cardTheme, setCardTheme] = useState(initialData?.cardTheme || 'auto');
  const bankAccounts = (accounts || []).filter((a) => !a.isCredit && a.id !== initialData?.id);
  const previewCardStyle = resolveWalletCardStyle({
    id: initialData?.id,
    name: n,
    cardTheme
  });
  const ownerMeta = getAccountOwnerMeta({ type });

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

      <div className="space-y-2">
        <label className={`text-xs font-bold ${t.textM} px-2`}>
          {isCredit
            ? '持卡人歸屬（區分同銀行不同人的卡片與成員統計）'
            : '帳戶歸屬（用於成員統計與代墊結算）'}
        </label>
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
          {isEdit ? '校正目前實際餘額 ($)' : '初始餘額 ($)'}
        </label>
        <input
          type="number"
          value={actualBal}
          onChange={(e) => setActualBal(e.target.value)}
          placeholder="0"
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-inner transition-all`}
        />
        {isEdit && actualBal !== '' && Number(actualBal) !== currentBalance && (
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
        <div className="space-y-4">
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

          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-2`}>預設扣款銀行帳戶（結清帳單時自動帶入）</label>
            <select
              value={defaultPayAccountId}
              onChange={(e) => setDefaultPayAccountId(e.target.value)}
              className={`w-full p-4 rounded-xl font-bold text-sm ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring} ${t.text}`}
            >
              <option value="">每次結清時手動選擇</option>
              <option value="__external__">外部帳戶 / 現金繳款（不扣帳本餘額）</option>
              {bankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.icon} {formatAccountLabel(acc)}
                </option>
              ))}
            </select>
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

      {isCredit && (
        <div className="space-y-2.5">
          <label className={`text-xs font-bold ${t.textM} px-2`}>
            卡面色系（Apple Wallet 風格）
          </label>
          <div
            style={{ background: previewCardStyle.gradient }}
            className="relative overflow-hidden rounded-2xl p-3.5 text-white border border-white/10 shadow-md flex items-center justify-between gap-2"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(128deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.03) 34%, transparent 60%)'
              }}
            />
            <div className="relative z-10 flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center text-lg shrink-0">
                {i}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="font-black text-sm truncate">{n || '信用卡預覽'}</p>
                  <span className={`shrink-0 text-[9.5px] font-black px-1.5 py-0.5 rounded-full leading-none ${ownerMeta.onCardClass}`}>
                    {ownerMeta.emoji} {ownerMeta.label}
                  </span>
                </div>
                <p className="text-[10px] font-bold text-white/70 truncate">
                  {cardTheme === 'auto' ? `智慧配色 · ${previewCardStyle.name}` : previewCardStyle.name}
                </p>
              </div>
            </div>
            <span
              className="relative z-10 w-6 h-4 rounded border shrink-0 opacity-85"
              style={{
                borderColor: `${previewCardStyle.chip}B3`,
                backgroundColor: `${previewCardStyle.chip}33`
              }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {WALLET_CARD_STYLES.map((styleOpt) => {
              const active = cardTheme === styleOpt.id;
              return (
                <button
                  key={styleOpt.id}
                  type="button"
                  onClick={() => setCardTheme(styleOpt.id)}
                  className={`px-2.5 py-2 rounded-xl border flex items-center gap-2 text-left transition-all active:scale-95 min-w-0 ${
                    active
                      ? `border-transparent ${t.primary} ${t.primaryBtnText} shadow-sm`
                      : `${t.border} ${t.bg} ${t.text} hover:opacity-90`
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 ring-2 ring-white/70 shadow-sm"
                    style={{
                      background:
                        styleOpt.id === 'auto'
                          ? 'conic-gradient(#10B981, #0EA5E9, #F59E0B, #F43F5E, #10B981)'
                          : styleOpt.swatch
                    }}
                  />
                  <span className="text-[11px] font-extrabold truncate">{styleOpt.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() =>
          onSave({
            id: initialData?.id,
            name: n,
            type,
            icon: i,
            balance: isEdit ? initialData.balance || 0 : Number(actualBal) || 0,
            targetBalance: isEdit && actualBal !== '' ? Number(actualBal) : null,
            budget: budget !== '' ? Number(budget) : 0,
            singleLimit: singleLimit !== '' ? Number(singleLimit) : 0,
            monthlyLimit: monthlyLimit !== '' ? Number(monthlyLimit) : 0,
            isUntouchable: !isCredit ? isUntouchable : false,
            isCredit,
            billingDay: Number(billingDay) || '',
            paymentDay: Number(paymentDay) || '',
            defaultPayAccountId: isCredit ? defaultPayAccountId || '' : '',
            cardTheme: isCredit ? cardTheme : initialData?.cardTheme || 'auto'
          })
        }
        disabled={!n}
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg ${t.primaryBtnText} shadow-lg ${t.primary} disabled:opacity-50 mt-4 active:scale-95 transition-all`}
      >
        {isEdit ? '儲存修改' : isCredit ? '建立信用卡' : '建立帳戶'}
      </button>
    </div>
  );
});

export default AccountForm;
