import React, { useRef } from 'react';
import { CheckSquare, Square, Copy, Edit3, Trash2 } from 'lucide-react';
import { formatAccountLabel, maskAmount } from '../../../utils/formatters';
import { hapticTap } from '../../../utils/haptics';

const TxListItem = React.memo(
  ({
    tx,
    data,
    batchMode,
    isSelected,
    isSwiped,
    isPrivacy,
    setSwipedTxId,
    toggleSelectId,
    handleOpenTx,
    onDuplicateTx,
    onDeleteTx,
    confirmFlow,
    confirmDel,
    ui,
    t
  }) => {
    const touchStartRef = useRef({ x: 0, y: 0 });
    const catObj =
      data.categories.expense.find((c) => c.name === tx.category) ||
      data.categories.income.find((c) => c.name === tx.category);
    const icon = catObj ? catObj.icon : '📝';

    const handleDeleteClick = (e) => {
      e.stopPropagation();
      setSwipedTxId(null);
      if (confirmFlow) {
        confirmFlow('確定刪除這筆紀錄嗎？', () => onDeleteTx(tx.id), {
          confirmText: '移至垃圾桶',
          tone: 'danger'
        });
      } else {
        confirmDel('確定刪除？', () => onDeleteTx(tx.id));
      }
    };

    return (
      <div
        onTouchStart={(e) => {
          if (batchMode) return;
          const touch = e.touches[0];
          if (touch.clientX <= 24 && !isSwiped) {
            touchStartRef.current = { x: -1, y: -1 };
            return;
          }
          touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(e) => {
          if (batchMode || touchStartRef.current.x < 0) return;
          const touch = e.changedTouches[0];
          const dx = touch.clientX - touchStartRef.current.x;
          const dy = touch.clientY - touchStartRef.current.y;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            if (dx < 0) {
              setSwipedTxId(tx.id);
              hapticTap();
            } else if (isSwiped) {
              setSwipedTxId(null);
            }
          }
        }}
        onClick={() => {
          if (batchMode) return toggleSelectId(tx.id);
          if (isSwiped) return setSwipedTxId(null);
          handleOpenTx(tx);
        }}
        className={`px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center gap-3 cursor-pointer active:scale-[0.99] ${
          isSelected
            ? 'bg-black/[0.04] dark:bg-white/[0.06]'
            : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
        } relative overflow-hidden transition-colors duration-150 group`}
      >
        {batchMode && (
          <div className={`shrink-0 ${t.primaryText}`}>
            {isSelected ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 opacity-40" />}
          </div>
        )}

        <div
          style={
            tx.type === 'transfer'
              ? undefined
              : {
                  background: `linear-gradient(145deg, ${catObj?.color || t.accentHex}2E, ${catObj?.color || t.accentHex}14)`,
                  boxShadow: `inset 0 0 0 1px ${catObj?.color || t.accentHex}38`
                }
          }
          className={`shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-[0.9rem] flex items-center justify-center text-[1.25rem] sm:text-[1.35rem] shadow-sm ${
            tx.type === 'transfer'
              ? ui.isDark
                ? 'bg-white/[0.06] ring-1 ring-white/10'
                : 'bg-stone-100 ring-1 ring-stone-200/80'
              : ''
          }`}
        >
          {tx.type === 'transfer' ? '🔁' : icon}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-extrabold text-[14px] sm:text-[15px] truncate">
              {tx.type === 'transfer' ? '轉帳' : tx.category}
            </p>
            {tx.isNonEssential && (
              <span className="shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-400/25">
                非必要
              </span>
            )}
          </div>
          {(tx.recordTime || tx.note) && (
            <div className={`flex items-center gap-1 text-[11px] font-bold ${t.textM} mt-0.5 min-w-0`}>
              {tx.recordTime && <span className="shrink-0 hl-num">{tx.recordTime}</span>}
              {tx.recordTime && tx.note && <span className="opacity-40 shrink-0">·</span>}
              {tx.note && <span className="truncate">{tx.note}</span>}
            </div>
          )}
          {tx.tags?.length > 0 && (
            <div className="flex gap-1 flex-wrap mt-1.5">
              {tx.tags.map((tg) => (
                <span
                  key={tg}
                  className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold ${t.bg} border ${t.border} ${t.primaryText}`}
                >
                  #{tg}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-0.5 pl-1 shrink-0">
          <span
            className={`hl-num font-black text-[16px] sm:text-[17px] tracking-tight ${
              tx.type === 'expense' ? t.text : tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : t.textM
            }`}
          >
            {maskAmount(
              `${tx.type === 'expense' ? '−' : tx.type === 'income' ? '+' : ''}$${tx.amount.toLocaleString()}`,
              isPrivacy
            )}
          </span>
          {tx.foreignCurrency?.code && tx.foreignCurrency?.amount && (
            <span className="hl-num text-[10px] font-black px-1.5 py-0.5 rounded-md bg-[#0EA5E9]/10 text-[#0EA5E9]">
              {tx.foreignCurrency.code}{' '}
              {maskAmount(
                Number(tx.foreignCurrency.amount).toLocaleString(undefined, { maximumFractionDigits: 2 }),
                isPrivacy
              )}
            </span>
          )}
          <span
            className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full ${t.bg} border ${t.border} ${t.textM} max-w-[165px] truncate`}
          >
            {tx.type === 'transfer'
              ? `${
                  tx.fromAccountId
                    ? formatAccountLabel(
                        data.accounts.find((a) => a.id === tx.fromAccountId),
                        { includeCardPrefix: true }
                      )
                    : '外部繳款'
                } → ${
                  tx.toAccountId
                    ? formatAccountLabel(
                        data.accounts.find((a) => a.id === tx.toAccountId),
                        { includeCardPrefix: true }
                      )
                    : tx.tags?.includes('提領現金')
                      ? '提領現金'
                      : tx.tags?.includes('外幣換匯')
                        ? '外幣儲備'
                        : '外部帳戶'
                }`
              : formatAccountLabel(
                  data.accounts.find((a) => a.id === tx.accountId),
                  { includeCardPrefix: true }
                )}
          </span>
        </div>

        {!batchMode && (
          <div
            style={{
              background: `linear-gradient(to left, ${t.cardHex} 68%, transparent)`
            }}
            className={`flex absolute right-0 inset-y-0 items-center justify-center gap-1.5 pl-10 pr-3 transition-transform duration-300 ${
              isSwiped ? 'translate-x-0' : 'translate-x-full sm:group-hover:translate-x-0'
            }`}
          >
            {onDuplicateTx && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSwipedTxId(null);
                  hapticTap();
                  onDuplicateTx(tx);
                }}
                aria-label="再記一筆"
                title="再記一筆"
                className={`p-2 rounded-full ${t.bg} border ${t.border} ${t.primaryText} shadow-sm active:scale-90 transition-transform`}
              >
                <Copy size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSwipedTxId(null);
                handleOpenTx(tx);
              }}
              aria-label="編輯交易"
              title="編輯"
              className={`p-2 rounded-full ${t.bg} border ${t.border} ${t.textM} shadow-sm active:scale-90 transition-transform`}
            >
              <Edit3 size={14} />
            </button>
            <button
              type="button"
              onClick={handleDeleteClick}
              aria-label="刪除交易"
              title="刪除"
              className={`p-2 rounded-full ${
                ui.isDark ? 'bg-red-950/40 border-red-900/50' : 'bg-red-50 border-red-100'
              } border text-red-500 shadow-sm active:scale-90 transition-transform`}
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>
    );
  }
);

export default TxListItem;
