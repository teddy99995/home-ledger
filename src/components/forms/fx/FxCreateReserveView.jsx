import React from 'react';
import { Plus, Calendar, Loader2, Wallet } from 'lucide-react';
import { CURRENCY_COUNTRY_CODE, getCurrencyUnitName } from '../../../config/constants';
import { accountNeedsOwnerBadge, getAccountOwnerMeta } from '../../../utils/formatters';
import { hapticTap } from '../../../utils/haptics';

const RESERVE_CHIPS = [
  { code: 'JPY', label: '日圓' },
  { code: 'USD', label: '美元' },
  { code: 'EUR', label: '歐元' },
  { code: 'KRW', label: '韓元' },
  { code: 'HKD', label: '港幣' },
  { code: 'THB', label: '泰銖' },
  { code: 'GBP', label: '英鎊' },
  { code: 'AUD', label: '澳幣' },
  { code: 'CNY', label: '人民幣' },
  { code: 'SGD', label: '新幣' },
  { code: 'CHF', label: '瑞郎' },
  { code: 'CAD', label: '加幣' }
];

const getFlagUrl = (code) =>
  `https://flagcdn.com/w80/${CURRENCY_COUNTRY_CODE[code] || 'un'}.png`;

export const FxTwdDeductionBox = React.memo(
  ({ bankAccounts = [], checked, onToggle, selectedAccountId, onSelectAccount, t }) => {
    if (!bankAccounts || bankAccounts.length === 0) return null;
    return (
      <div
        className={`p-2.5 rounded-xl border transition-all space-y-2 ${
          checked
            ? 'border-[#0EA5E9]/35 bg-[#0EA5E9]/[0.07]'
            : `${t.border} ${t.cardInner}`
        }`}
      >
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onToggle();
          }}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <span className={`text-[11px] font-extrabold flex items-center gap-1.5 ${checked ? 'text-[#0EA5E9]' : t.text}`}>
            <Wallet className="w-3.5 h-3.5 shrink-0" />
            同步從台幣帳戶扣除成本
          </span>
          <span
            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
              checked ? 'bg-[#0EA5E9] justify-end' : 'bg-black/15 dark:bg-white/15 justify-start'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
          </span>
        </button>

        {checked && (
          <div className="space-y-1.5 pt-0.5">
            <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
              {bankAccounts.map((acc) => {
                const active = selectedAccountId === acc.id;
                const owner = getAccountOwnerMeta(acc);
                const showOwner = accountNeedsOwnerBadge(acc);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      onSelectAccount(acc.id);
                    }}
                    className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold flex items-center gap-1 whitespace-nowrap transition-all active:scale-95 ${
                      active
                        ? 'bg-[#0EA5E9] text-white border-transparent shadow-sm'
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
            <p className={`text-[10px] font-bold ${t.textM}`}>
              將以「轉帳」扣除該台幣帳戶餘額，不計入消費統計
            </p>
          </div>
        )}
      </div>
    );
  }
);

const FxCreateReserveView = React.memo(
  ({
    selectedCode,
    customCodeInput,
    setCustomCodeInput,
    existingCodes,
    fetchedMarketRate,
    isFetchingRate,
    isSubmitting,
    kind,
    setKind,
    draft,
    setDraft,
    bankAccounts,
    deductTwdAcc,
    setDeductTwdAcc,
    twdAccountId,
    setTwdAccountId,
    onPickNewCode,
    onApplyCustomCode,
    onForeignChange,
    onRateChange,
    onTwdChange,
    onCreateReserve,
    existingCount = 0,
    onSwitchToSwap,
    t
  }) => {
    return (
      <div className="space-y-5 pb-10 pt-2">
        <div className="space-y-2.5">
          <label className={`text-xs font-extrabold ${t.textM} px-1`}>選擇儲備幣別</label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {RESERVE_CHIPS.map((pc) => {
              const exists = existingCodes.has(pc.code);
              const active = selectedCode === pc.code;
              return (
                <button
                  key={pc.code}
                  type="button"
                  onClick={() => onPickNewCode(pc.code)}
                  className={`p-2.5 rounded-2xl border flex items-center gap-2 transition-all active:scale-95 ${
                    active
                      ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                      : exists
                        ? 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#0EA5E9]'
                        : `${t.bg} ${t.border} ${t.text} hover:border-[#0EA5E9]/60`
                  }`}
                >
                  <img
                    src={getFlagUrl(pc.code)}
                    alt={pc.code}
                    className="w-6 h-6 rounded-full object-cover shrink-0 ring-1 ring-black/10"
                  />
                  <div className="min-w-0 text-left">
                    <span className="font-black text-xs block leading-tight">{pc.code}</span>
                    <span className={`text-[10px] font-bold block leading-tight truncate ${active ? 'opacity-90' : t.textM}`}>
                      {exists ? '已建立' : pc.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex gap-2 pt-1">
            <input
              value={customCodeInput}
              onChange={(e) => setCustomCodeInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onApplyCustomCode()}
              placeholder="其他幣別（如 SGD 或 越南盾）"
              className={`flex-1 px-3.5 py-2.5 rounded-xl font-bold text-sm ${t.bg} border ${t.border} outline-none focus:ring-2 ${t.ring}`}
            />
            <button
              type="button"
              onClick={onApplyCustomCode}
              disabled={isFetchingRate}
              className={`px-4 py-2.5 rounded-xl font-extrabold text-xs border ${t.border} ${t.cardInner} hover:brightness-95 active:scale-95 transition-all shrink-0 flex items-center gap-1`}
            >
              {isFetchingRate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '選用'}
            </button>
          </div>
        </div>

        {selectedCode && (
          <div className={`hl-card p-4 rounded-[1.75rem] border ${t.border} ${t.bg} space-y-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src={getFlagUrl(selectedCode)}
                  alt={selectedCode}
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-black/10"
                />
                <div>
                  <h4 className="font-black text-sm leading-tight">
                    {getCurrencyUnitName(selectedCode)} ({selectedCode})
                  </h4>
                  <p className={`text-[10px] font-bold ${t.textM}`}>
                    {isFetchingRate
                      ? '抓取即時匯率中...'
                      : fetchedMarketRate
                        ? `參考即時匯率：${fetchedMarketRate}`
                        : '可稍後或手動填入匯率'}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0EA5E9]/10 text-[#0EA5E9]">
                首筆紀錄 (選填)
              </span>
            </div>

            {existingCount > 0 && onSwitchToSwap && (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onSwitchToSwap(selectedCode);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl border border-[#0EA5E9]/30 bg-[#0EA5E9]/[0.07] text-[11px] font-black text-[#0EA5E9] hover:bg-[#0EA5E9]/[0.12] active:scale-[0.99] transition-all flex items-center justify-between gap-2`}
              >
                <span className="truncate">已有其他外幣？改用「外幣互換」直接換入 {selectedCode}</span>
                <span className="shrink-0">›</span>
              </button>
            )}

            <div className={`flex p-1 rounded-xl border ${t.border} ${t.cardInner}`}>
              {[
                { id: 'exchange', label: '換匯買入' },
                { id: 'owned', label: '本身自有' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setKind(opt.id);
                    if (opt.id === 'owned') {
                      setDraft((prev) => ({ ...prev, rate: '', twdAmt: '' }));
                    } else if (fetchedMarketRate && !draft.rate) {
                      setDraft((prev) => ({ ...prev, rate: fetchedMarketRate }));
                    }
                  }}
                  className={`flex-1 py-2 rounded-lg text-xs font-extrabold transition-all ${
                    kind === opt.id ? `${t.primary} ${t.primaryBtnText} shadow-sm` : t.textM
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className={`text-[10px] font-bold ${t.textM} px-1`}>外幣 ({selectedCode})</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="如 50000"
                  value={draft.foreignAmt}
                  onChange={(e) => onForeignChange(e.target.value)}
                  className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none focus:ring-1 ${t.ring}`}
                />
              </div>
              <div className="space-y-1">
                <label className={`text-[10px] font-bold ${t.textM} px-1`}>
                  {kind === 'owned' ? '均匯率 (選填)' : '成交匯率'}
                </label>
                <input
                  type="number"
                  step="0.0001"
                  placeholder={kind === 'owned' ? '留空不稀釋' : '匯率'}
                  value={draft.rate}
                  onChange={(e) => onRateChange(e.target.value)}
                  className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none text-[#0EA5E9] focus:ring-1 ${t.ring}`}
                />
              </div>
              <div className="space-y-1">
                <label className={`text-[10px] font-bold ${t.textM} px-1`}>
                  {kind === 'owned' ? '成本 (選填)' : '台幣成本'}
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="NT$"
                  value={draft.twdAmt}
                  onChange={(e) => onTwdChange(e.target.value)}
                  className={`w-full p-2.5 rounded-xl text-xs font-black border ${t.border} ${t.cardInner} outline-none focus:ring-1 ${t.ring}`}
                />
              </div>
            </div>

            {kind === 'owned' ? (
              <p className={`text-[11px] font-bold ${t.textM} px-1`}>
                💡 匯率與台幣成本留空時，僅計入持有數量，不會稀釋之後分批換匯的平均匯率。
              </p>
            ) : (
              <>
                <div className={`text-[10px] font-bold ${t.textM} px-2.5 py-2 rounded-xl ${t.cardInner} border ${t.border} space-y-0.5 leading-relaxed`}>
                  <p>💡 拿台幣換外幣看銀行「<span className="text-[#0EA5E9] font-black">賣出</span>」匯率（領現看現金賣出、網銀看即期賣出）</p>
                  <p>✨ 任填兩欄自動算第三欄：台幣 = 外幣 × 匯率 ｜ 外幣 = 台幣 ÷ 匯率</p>
                </div>
                <FxTwdDeductionBox
                  bankAccounts={bankAccounts}
                  checked={deductTwdAcc}
                  onToggle={() => setDeductTwdAcc((v) => !v)}
                  selectedAccountId={twdAccountId}
                  onSelectAccount={setTwdAccountId}
                  t={t}
                />
              </>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className={`flex items-center px-2.5 py-2 rounded-xl border ${t.border} ${t.cardInner}`}>
                <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5 shrink-0`} />
                <input
                  type="date"
                  value={draft.date}
                  onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                  className={`w-full bg-transparent text-xs font-bold outline-none ${t.text}`}
                />
              </div>
              <input
                value={draft.note}
                onChange={(e) => setDraft((prev) => ({ ...prev, note: e.target.value }))}
                placeholder={kind === 'owned' ? '備註（如：上次旅遊剩餘）' : '備註（如：玉山網銀）'}
                className={`px-3 py-2 rounded-xl text-xs font-bold border ${t.border} ${t.cardInner} outline-none ${t.text}`}
              />
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={!selectedCode || isSubmitting}
          onClick={onCreateReserve}
          className={`w-full py-4 rounded-[1.35rem] font-black text-base ${t.primary} ${t.primaryBtnText} shadow-lg active:scale-[0.98] disabled:opacity-40 transition-all hover:brightness-105 flex items-center justify-center gap-2`}
        >
          {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
          建立外幣儲備
        </button>
      </div>
    );
  }
);

export default FxCreateReserveView;
