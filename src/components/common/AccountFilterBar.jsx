import React, { useMemo } from 'react';
import { accountNeedsOwnerBadge, getAccountOwnerMeta } from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';

const AccountFilterBar = React.memo(({ accounts = [], selectedId = 'all', onSelect, isDark = false, t }) => {
  const { banks, cards } = useMemo(() => {
    const bankList = [];
    const cardList = [];
    (accounts || []).forEach((a) => {
      if (a.isCredit) cardList.push(a);
      else bankList.push(a);
    });
    return { banks: bankList, cards: cardList };
  }, [accounts]);

  const handlePick = (id) => {
    hapticTap();
    onSelect(id);
  };

  const renderPill = (a) => {
    const active = selectedId === a.id;
    const owner = getAccountOwnerMeta(a);
    const showOwner = accountNeedsOwnerBadge(a);
    return (
      <button
        key={a.id}
        type="button"
        onClick={() => handlePick(a.id)}
        className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-2 font-extrabold text-xs sm:text-sm rounded-xl transition-all active:scale-95 ${
          active ? `${t.primary} ${t.primaryBtnText} shadow-sm` : `${t.textM} hover:opacity-80`
        }`}
      >
        {a.isCredit && (
          <span className="text-[11px] leading-none" aria-hidden="true">
            💳
          </span>
        )}
        <span>{a.name}</span>
        {showOwner && (
          <span
            className={`text-[9.5px] font-black px-1.5 py-0.5 rounded-full leading-none ${
              active ? owner.activeBadgeClass : owner.badgeClass
            }`}
          >
            {owner.label}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      className={`hl-card flex items-center p-1.5 rounded-2xl border ${t.border} ${t.cardInner} overflow-x-auto hide-scrollbar gap-1`}
    >
      <button
        type="button"
        onClick={() => handlePick('all')}
        className={`shrink-0 px-3.5 py-2 font-extrabold text-xs sm:text-sm rounded-xl whitespace-nowrap transition-all active:scale-95 ${
          !selectedId || selectedId === 'all'
            ? `${t.primary} ${t.primaryBtnText} shadow-sm`
            : `${t.textM} hover:opacity-80`
        }`}
      >
        全部帳戶
      </button>
      {banks.map(renderPill)}
      {banks.length > 0 && cards.length > 0 && (
        <span
          aria-hidden="true"
          className={`w-px self-stretch my-1.5 mx-0.5 shrink-0 ${
            isDark ? 'bg-white/15' : 'bg-stone-300/80'
          }`}
        />
      )}
      {cards.map(renderPill)}
    </div>
  );
});

export default AccountFilterBar;
