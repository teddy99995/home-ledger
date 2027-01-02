import React, { useMemo } from 'react';
import {
  getAccountOwnerMeta,
  makeOwnerFilterId,
  parseAccountFilter
} from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';

const OWNER_ORDER = ['husband', 'wife', 'joint'];

const AccountFilterBar = React.memo(({ accounts = [], selectedId = 'all', onSelect, isDark = false, t }) => {
  const scope = useMemo(
    () => parseAccountFilter(selectedId, accounts),
    [selectedId, accounts]
  );

  const ownerGroups = useMemo(() => {
    const bucket = {
      husband: { id: 'husband', meta: getAccountOwnerMeta({ type: 'husband' }), banks: [], cards: [], all: [] },
      wife: { id: 'wife', meta: getAccountOwnerMeta({ type: 'wife' }), banks: [], cards: [], all: [] },
      joint: { id: 'joint', meta: getAccountOwnerMeta({ type: 'joint' }), banks: [], cards: [], all: [] }
    };
    (accounts || []).forEach((a) => {
      const ownerId = ['husband', 'wife', 'joint'].includes(a.type) ? a.type : 'joint';
      bucket[ownerId].all.push(a);
      if (a.isCredit) bucket[ownerId].cards.push(a);
      else bucket[ownerId].banks.push(a);
    });
    return OWNER_ORDER.map((id) => bucket[id]).filter((g) => g.all.length > 0);
  }, [accounts]);

  const activeOwner = scope.mode === 'all' ? 'all' : scope.ownerId;
  const activeGroup = useMemo(
    () => ownerGroups.find((g) => g.id === activeOwner) || null,
    [ownerGroups, activeOwner]
  );

  const handlePick = (id) => {
    hapticTap();
    onSelect(id);
  };

  const renderSubChip = (a) => {
    const active = scope.mode === 'single' && scope.account?.id === a.id;
    const activeClasses = a.isCredit
      ? isDark
        ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/45 shadow-sm'
        : 'bg-white text-indigo-600 ring-1 ring-indigo-300 shadow-sm'
      : `${t.cardInner} ${t.primaryText} shadow-sm ring-1 ring-current/25`;
    return (
      <button
        key={a.id}
        type="button"
        onClick={() => handlePick(a.id)}
        className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-1.5 font-extrabold text-xs rounded-lg transition-all duration-200 active:scale-95 ${
          active
            ? activeClasses
            : `${t.textM} hover:bg-black/[0.04] dark:hover:bg-white/[0.05]`
        }`}
      >
        {active && (
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              a.isCredit ? 'bg-indigo-400 shadow-[0_0_6px_rgba(129,140,248,0.85)]' : ''
            }`}
            style={!a.isCredit ? { backgroundColor: t.accentHex, boxShadow: `0 0 6px ${t.accentHex}` } : undefined}
          />
        )}
        <span className="text-[11px] leading-none" aria-hidden="true">
          {a.isCredit ? '💳' : a.icon || '🏦'}
        </span>
        <span>{a.name}</span>
      </button>
    );
  };

  return (
    <div
      className={`hl-card hl-sheen rounded-[1.5rem] border ${t.border} ${t.cardInner} p-1.5 transition-all duration-300`}
    >
      {/* Tier 1: Fixed member tabs (no horizontal scrolling needed) */}
      <div className="flex items-center gap-1" role="tablist" aria-label="依成員篩選帳戶">
        <button
          type="button"
          role="tab"
          aria-selected={activeOwner === 'all'}
          onClick={() => handlePick('all')}
          className={`flex-1 min-w-0 py-2 px-1.5 font-extrabold text-[11px] sm:text-xs rounded-xl whitespace-nowrap transition-all duration-200 active:scale-95 flex items-center justify-center gap-1 ${
            activeOwner === 'all'
              ? `${t.primary} ${t.primaryBtnText} hl-primary-btn shadow-sm`
              : `${t.textM} hover:bg-black/[0.03] dark:hover:bg-white/[0.04]`
          }`}
        >
          <span className="truncate">全部帳戶</span>
        </button>

        {ownerGroups.map((group) => {
          const isOwnerActive = activeOwner === group.id;
          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={isOwnerActive}
              onClick={() => handlePick(makeOwnerFilterId(group.id))}
              className={`flex-1 min-w-0 py-2 px-1.5 font-extrabold text-[11px] sm:text-xs rounded-xl whitespace-nowrap transition-all duration-200 active:scale-95 flex items-center justify-center gap-1 ${
                isOwnerActive
                  ? `${t.primary} ${t.primaryBtnText} hl-primary-btn shadow-sm`
                  : `${t.textM} hover:bg-black/[0.03] dark:hover:bg-white/[0.04]`
              }`}
            >
              <span className="text-[11px] leading-none shrink-0" aria-hidden="true">
                {group.meta.emoji}
              </span>
              <span className="truncate">{group.meta.label}</span>
              <span
                className={`hl-num text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none shrink-0 ${
                  isOwnerActive
                    ? 'bg-white/25 text-current'
                    : isDark
                      ? 'bg-white/[0.07] text-[#A3ADBF]'
                      : 'bg-black/[0.05] text-stone-500'
                }`}
              >
                {group.all.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tier 2: Collapsible sub-account drawer (hidden when 全部帳戶 is active) */}
      {activeOwner !== 'all' && activeGroup && activeGroup.all.length > 0 && (
        <div
          className={`mt-1.5 p-1 rounded-xl hl-fade-up ${
            isDark
              ? 'bg-black/25 border border-white/[0.05]'
              : 'bg-stone-100/80 border border-stone-200/70'
          }`}
        >
          <div className="flex items-center gap-1 overflow-x-auto hide-scrollbar">
            <button
              type="button"
              onClick={() => handlePick(makeOwnerFilterId(activeGroup.id))}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-1.5 font-extrabold text-xs rounded-lg transition-all duration-200 active:scale-95 ${
                scope.mode === 'owner'
                  ? `${t.cardInner} ${t.primaryText} shadow-sm ring-1 ring-current/25`
                  : `${t.textM} hover:bg-black/[0.04] dark:hover:bg-white/[0.05]`
              }`}
            >
              {scope.mode === 'owner' && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: t.accentHex, boxShadow: `0 0 6px ${t.accentHex}` }}
                />
              )}
              <span>{activeGroup.meta.label}全部</span>
              {activeGroup.all.length > 1 && (
                <span
                  className={`hl-num text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                    scope.mode === 'owner'
                      ? isDark
                        ? 'bg-white/10 text-current'
                        : 'bg-black/[0.06] text-current'
                      : isDark
                        ? 'bg-white/[0.07] text-[#A3ADBF]'
                        : 'bg-black/[0.05] text-stone-500'
                  }`}
                >
                  {activeGroup.all.length}
                </span>
              )}
            </button>

            <span
              aria-hidden="true"
              className={`w-px self-stretch my-1.5 mx-0.5 shrink-0 ${
                isDark ? 'bg-white/12' : 'bg-stone-300/80'
              }`}
            />

            {activeGroup.banks.map(renderSubChip)}

            {activeGroup.banks.length > 0 && activeGroup.cards.length > 0 && (
              <span
                aria-hidden="true"
                className={`w-px self-stretch my-1.5 mx-0.5 shrink-0 ${
                  isDark ? 'bg-white/12' : 'bg-stone-300/80'
                }`}
              />
            )}

            {activeGroup.cards.map(renderSubChip)}
          </div>
        </div>
      )}
    </div>
  );
});

export default AccountFilterBar;
