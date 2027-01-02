import React, { useMemo } from 'react';
import { accountNeedsOwnerBadge, getAccountOwnerMeta } from '../../../utils/formatters';

export const EXTERNAL_ACC_ID = '__external__';

const TxAccountSelector = React.memo(
  ({
    type,
    accounts,
    accountId,
    fromAccountId,
    toAccountId,
    isEdit,
    settings,
    safeTravelCurrencies,
    currency,
    onSelectAccount,
    onChangeTransfer,
    onSelectCurrency,
    onSetDeductFromReserve,
    saveLastAccountId,
    t,
    ui
  }) => {
    const sortedAccounts = useMemo(() => {
      const banks = (accounts || []).filter((acc) => !acc.isCredit);
      const cards = (accounts || []).filter((acc) => acc.isCredit);
      return [...banks, ...cards];
    }, [accounts]);

    if (type === 'transfer') {
      const isExternalFrom = fromAccountId === EXTERNAL_ACC_ID;
      return (
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center gap-3">
            <span className={`text-[10px] font-extrabold ${t.textM} w-8 shrink-0`}>轉出</span>
            <div
              className={`flex-1 flex p-1 rounded-xl border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1`}
            >
              {accounts.length === 0 ? (
                <span className={`px-3 py-1.5 text-xs font-bold ${t.textM} animate-pulse`}>
                  帳戶載入中...
                </span>
              ) : (
                <>
                  {sortedAccounts.map((a) => {
                    const owner = getAccountOwnerMeta(a);
                    const showOwner = accountNeedsOwnerBadge(a);
                    return (
                      <button
                        key={`from-${a.id}`}
                        type="button"
                        onClick={() => {
                          const nextTo =
                            toAccountId === a.id
                              ? sortedAccounts.find((x) => x.id !== a.id)?.id || EXTERNAL_ACC_ID
                              : toAccountId;
                          onChangeTransfer({ fromAccountId: a.id, toAccountId: nextTo });
                        }}
                        className={`shrink-0 px-2.5 py-1.5 font-bold text-xs rounded-lg transition-all active:scale-95 flex items-center gap-1 whitespace-nowrap ${
                          fromAccountId === a.id
                            ? `${t.cardInner} shadow-sm ${t.primaryText}`
                            : t.textM
                        }`}
                      >
                        {a.isCredit && (
                          <span className="text-[10px] leading-none" aria-hidden="true">
                            💳
                          </span>
                        )}
                        <span>{a.name}</span>
                        {showOwner && (
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${owner.badgeClass}`}
                          >
                            {owner.label}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <button
                    key="from-external"
                    type="button"
                    onClick={() => {
                      const nextTo =
                        toAccountId === EXTERNAL_ACC_ID ? sortedAccounts[0]?.id || '' : toAccountId;
                      onChangeTransfer({ fromAccountId: EXTERNAL_ACC_ID, toAccountId: nextTo });
                    }}
                    className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-lg transition-all active:scale-95 ${
                      fromAccountId === EXTERNAL_ACC_ID
                        ? `${t.cardInner} shadow-sm text-emerald-500 ring-1 ring-emerald-500/25`
                        : t.textM
                    }`}
                  >
                    🌐 外部繳款
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-[10px] font-extrabold ${t.textM} w-8 shrink-0`}>轉入</span>
            <div
              className={`flex-1 flex p-1 rounded-xl border ${t.border} ${t.bg} overflow-x-auto hide-scrollbar gap-1`}
            >
              {accounts.length === 0 ? (
                <span className={`px-3 py-1.5 text-xs font-bold ${t.textM} animate-pulse`}>
                  帳戶載入中...
                </span>
              ) : (
                <>
                  {sortedAccounts
                    .filter((a) => a.id !== fromAccountId)
                    .map((a) => {
                      const owner = getAccountOwnerMeta(a);
                      const showOwner = accountNeedsOwnerBadge(a);
                      return (
                        <button
                          key={`to-${a.id}`}
                          type="button"
                          onClick={() => onChangeTransfer({ toAccountId: a.id })}
                          className={`shrink-0 px-2.5 py-1.5 font-bold text-xs rounded-lg transition-all active:scale-95 flex items-center gap-1 whitespace-nowrap ${
                            toAccountId === a.id
                              ? `${t.cardInner} shadow-sm ${t.primaryText}`
                              : t.textM
                          }`}
                        >
                          {a.isCredit && (
                            <span className="text-[10px] leading-none" aria-hidden="true">
                              💳
                            </span>
                          )}
                          <span>{a.name}</span>
                          {showOwner && (
                            <span
                              className={`text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${owner.badgeClass}`}
                            >
                              {owner.label}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  {!isExternalFrom && (
                    <button
                      key="to-external"
                      type="button"
                      onClick={() => onChangeTransfer({ toAccountId: EXTERNAL_ACC_ID })}
                      className={`shrink-0 px-3 py-1.5 font-bold text-xs rounded-lg transition-all active:scale-95 ${
                        toAccountId === EXTERNAL_ACC_ID
                          ? `${t.cardInner} shadow-sm text-[#0EA5E9] ring-1 ring-[#0EA5E9]/25`
                          : t.textM
                      }`}
                    >
                      🌐 外幣/外部
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      );
    }

    const banks = sortedAccounts.filter((a) => !a.isCredit);
    const cards = sortedAccounts.filter((a) => a.isCredit);

    return (
      <div className={`p-1.5 rounded-xl border ${t.border} ${t.bg} space-y-1.5`}>
        {accounts.length === 0 ? (
          <span className={`px-3 py-1.5 text-xs font-bold ${t.textM} animate-pulse block`}>
            帳戶載入中...
          </span>
        ) : (
          <>
            {banks.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5">
                <span
                  className={`shrink-0 text-[10px] font-black px-2 py-1 rounded-md border-l-2 border-amber-500 ${
                    ui.isDark
                      ? 'bg-amber-500/10 text-amber-300'
                      : 'bg-amber-50 text-amber-700 border-y border-r border-amber-200/70'
                  }`}
                >
                  🏦 帳戶
                </span>
                {banks.map((a) => {
                  const owner = getAccountOwnerMeta(a);
                  const showOwner = accountNeedsOwnerBadge(a);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        onSelectAccount(a.id);
                        if (!isEdit) saveLastAccountId(a.id);
                        if (
                          !isEdit &&
                          settings.travelMode &&
                          type === 'expense' &&
                          safeTravelCurrencies.length > 0
                        ) {
                          if (currency === 'TWD') {
                            let preferred = safeTravelCurrencies[0].code;
                            try {
                              const saved = localStorage.getItem('homeLedgerLastCurrency');
                              if (
                                saved &&
                                saved !== 'TWD' &&
                                safeTravelCurrencies.some((c) => c.code === saved)
                              ) {
                                preferred = saved;
                              }
                            } catch {
                              // 忽略 storage 例外
                            }
                            onSelectCurrency(preferred);
                            const target = safeTravelCurrencies.find((c) => c.code === preferred);
                            onSetDeductFromReserve(Boolean(target?.linkedReserve));
                          }
                        }
                      }}
                      className={`shrink-0 px-2.5 py-1.5 font-extrabold text-xs rounded-lg transition-all active:scale-95 flex items-center gap-1.5 whitespace-nowrap ${
                        accountId === a.id
                          ? `${t.cardInner} shadow-sm ${t.primaryText} ring-1 ring-amber-500/25`
                          : `${t.textM} hover:bg-black/[0.03] dark:hover:bg-white/[0.04]`
                      }`}
                    >
                      <span>{a.name}</span>
                      {showOwner && (
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${owner.badgeClass}`}
                        >
                          {owner.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            {cards.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pt-1.5 mt-0.5 border-t border-dashed border-indigo-500/20">
                <span
                  className={`shrink-0 text-[10px] font-black px-2 py-1 rounded-md border-l-2 border-indigo-500 ${
                    ui.isDark
                      ? 'bg-indigo-500/15 text-indigo-300'
                      : 'bg-indigo-50 text-indigo-600 border-y border-r border-indigo-200/70'
                  }`}
                >
                  💳 信用卡
                </span>
                {cards.map((a) => {
                  const owner = getAccountOwnerMeta(a);
                  const showOwner = accountNeedsOwnerBadge(a);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        onSelectAccount(a.id);
                        if (!isEdit) saveLastAccountId(a.id);
                        if (
                          !isEdit &&
                          settings.travelMode &&
                          type === 'expense' &&
                          safeTravelCurrencies.length > 0
                        ) {
                          onSelectCurrency('TWD');
                          onSetDeductFromReserve(false);
                        }
                      }}
                      className={`shrink-0 px-2.5 py-1.5 font-extrabold text-xs rounded-lg transition-all active:scale-95 flex items-center gap-1.5 whitespace-nowrap ${
                        accountId === a.id
                          ? `${t.cardInner} shadow-sm text-indigo-500 ring-1 ring-indigo-500/30`
                          : `${t.textM} hover:bg-indigo-500/[0.06]`
                      }`}
                    >
                      <span>{a.name}</span>
                      {showOwner && (
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${owner.badgeClass}`}
                        >
                          {owner.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    );
  }
);

export default TxAccountSelector;
