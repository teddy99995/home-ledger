import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ArchiveRestore,
  Trash2,
  CheckSquare,
  Square,
  Search,
  X,
  Loader2
} from 'lucide-react';
import { formatAccountLabel, maskAmount } from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';
import { EmptyState } from '../common/UI';

const TrashRestoreModal = React.memo(
  ({ data, ui, confirmFlow, onRestoreTx, onBatchRestore, onBatchHardDelete, onBack, t }) => {
    const [selectedIds, setSelectedIds] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isWorking, setIsWorking] = useState(false);
    const [refNow] = useState(() => Date.now());

    const isPrivacy = Boolean(ui?.isPrivacy);
    const trashList = useMemo(() => data?.trash || [], [data?.trash]);
    const accounts = useMemo(() => data?.accounts || [], [data?.accounts]);

    const trashIdSet = useMemo(() => new Set(trashList.map((tx) => tx.id)), [trashList]);
    const validSelectedIds = useMemo(
      () => selectedIds.filter((id) => trashIdSet.has(id)),
      [selectedIds, trashIdSet]
    );
    const validSelectedSet = useMemo(() => new Set(validSelectedIds), [validSelectedIds]);

    const getTxAccountLabel = useMemo(() => {
      const accMap = new Map(accounts.map((a) => [a.id, a]));
      return (tx) => {
        if (tx.type === 'transfer') {
          const fromAcc = tx.fromAccountId ? accMap.get(tx.fromAccountId) : null;
          const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : null;
          const fromLabel = fromAcc ? formatAccountLabel(fromAcc, { includeCardPrefix: true }) : '外部帳戶';
          const toLabel = toAcc
            ? formatAccountLabel(toAcc, { includeCardPrefix: true })
            : tx.tags?.includes('提領現金')
              ? '提領現金'
              : tx.tags?.includes('外幣換匯')
                ? '外幣儲備'
                : '外部帳戶';
          return `${fromLabel} → ${toLabel}`;
        }
        const acc = tx.accountId ? accMap.get(tx.accountId) : null;
        return acc ? formatAccountLabel(acc, { includeCardPrefix: true }) : '';
      };
    }, [accounts]);

    const filteredTrash = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return trashList;
      return trashList.filter((tx) => {
        const accLabel = getTxAccountLabel(tx).toLowerCase();
        return (
          (tx.category || '').toLowerCase().includes(q) ||
          (tx.note || '').toLowerCase().includes(q) ||
          (tx.date || '').toLowerCase().includes(q) ||
          accLabel.includes(q)
        );
      });
    }, [trashList, searchQuery, getTxAccountLabel]);

    const allVisibleSelected =
      filteredTrash.length > 0 && filteredTrash.every((tx) => validSelectedSet.has(tx.id));

    const getDaysLeft = (tx) => {
      if (!tx?.deletedAt) return null;
      const delTime = tx.deletedAt.toDate ? tx.deletedAt.toDate() : new Date(tx.deletedAt);
      const ms = delTime.getTime();
      if (Number.isNaN(ms)) return null;
      return Math.max(1, 15 - Math.floor((refNow - ms) / 86400000));
    };

    const toggleSelect = (id) => {
      if (isWorking) return;
      hapticTap();
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    };

    const toggleSelectAllVisible = () => {
      if (isWorking || filteredTrash.length === 0) return;
      hapticTap();
      const visibleIds = filteredTrash.map((tx) => tx.id);
      if (allVisibleSelected) {
        const visibleSet = new Set(visibleIds);
        setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
      } else {
        setSelectedIds((prev) => [...new Set([...prev, ...visibleIds])]);
      }
    };

    const handleBatchRestoreClick = async () => {
      if (isWorking || validSelectedIds.length === 0) return;
      hapticTap();
      const targetIds = [...validSelectedIds];
      const targetSet = new Set(targetIds);
      setIsWorking(true);
      try {
        await onBatchRestore(targetIds);
        setSelectedIds((prev) => prev.filter((id) => !targetSet.has(id)));
      } finally {
        setIsWorking(false);
      }
    };

    const handleBatchHardDeleteClick = () => {
      if (isWorking || validSelectedIds.length === 0) return;
      hapticTap();
      const targetIds = [...validSelectedIds];
      const targetSet = new Set(targetIds);
      confirmFlow(
        `確定要永久刪除已選取的 ${targetIds.length} 筆紀錄嗎？\n永久刪除後將無法復原！`,
        async () => {
          setIsWorking(true);
          try {
            await onBatchHardDelete(targetIds);
            setSelectedIds((prev) => prev.filter((id) => !targetSet.has(id)));
          } finally {
            setIsWorking(false);
          }
        },
        { confirmText: '永久刪除', tone: 'danger' }
      );
    };

    const handleEmptyAllClick = () => {
      if (isWorking || trashList.length === 0) return;
      hapticTap();
      const allIds = trashList.map((tx) => tx.id);
      confirmFlow(
        `確定要永久清空垃圾桶內全部 ${allIds.length} 筆紀錄嗎？\n永久刪除後將無法復原！`,
        async () => {
          setIsWorking(true);
          try {
            await onBatchHardDelete(allIds, '🗑️ 已清空垃圾桶');
            setSelectedIds([]);
          } finally {
            setIsWorking(false);
          }
        },
        { confirmText: '永久清空', tone: 'danger' }
      );
    };

    const getCatMeta = (tx) => {
      if (tx.type === 'transfer') return { icon: '🔁', color: null };
      const list = tx.type === 'income' ? data?.categories?.income : data?.categories?.expense;
      const found = (list || []).find((c) => c.name === tx.category);
      return { icon: found?.icon || '✨', color: found?.color || null };
    };

    return (
      <div className="space-y-4 pb-8 pt-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className={`text-sm font-bold ${t.textM} flex items-center gap-1.5 ${t.hoverPrimaryText} transition-colors`}
          >
            <ChevronLeft className="w-4 h-4" /> 返回設定
          </button>

          {trashList.length > 0 && (
            <button
              type="button"
              disabled={isWorking}
              onClick={handleEmptyAllClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-rose-500/12 text-rose-500 border border-rose-500/25 hover:bg-rose-500/20 active:scale-95 disabled:opacity-50 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" /> 清空垃圾桶
            </button>
          )}
        </div>

        <p className={`text-xs font-bold ${t.textM} ${t.bg} border ${t.border} p-3 rounded-xl leading-relaxed`}>
          💡 垃圾桶內的紀錄會保留 15 天，系統將自動永久清除過期資料。點選項目即可勾選批次復原或刪除。
        </p>

        {trashList.length === 0 ? (
          <EmptyState
            icon="🗑️"
            title="垃圾桶目前是空的"
            description="刪除的紀錄會在此安全保留 15 天，隨時可以復原"
            t={t}
            compact
          />
        ) : (
          <div className="space-y-3">
            {/* 搜尋列 */}
            <div className="relative">
              <Search className={`w-4 h-4 ${t.textM} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋分類、備註、帳戶或日期..."
                className={`w-full ${t.bg} font-bold py-2.5 pl-10 pr-9 text-xs sm:text-sm rounded-xl border ${t.border} focus:outline-none focus:ring-2 ${t.ring} transition-all`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="清除搜尋"
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full ${t.textM} hover:text-rose-500 transition-colors`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* 全選與選取狀態列 */}
            <div className={`hl-card p-3 rounded-2xl border ${t.border} ${t.bg} flex items-center justify-between gap-2`}>
              <button
                type="button"
                disabled={isWorking || filteredTrash.length === 0}
                onClick={toggleSelectAllVisible}
                className={`flex items-center gap-1.5 text-xs font-extrabold ${
                  allVisibleSelected ? t.primaryText : t.text
                } disabled:opacity-40 active:scale-95 transition-all`}
              >
                {allVisibleSelected ? (
                  <CheckSquare className={`w-4 h-4 ${t.primaryText}`} />
                ) : (
                  <Square className={`w-4 h-4 ${t.textM}`} />
                )}
                <span>{allVisibleSelected ? '取消全選' : '全選目前列表'}</span>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                {validSelectedIds.length > 0 && (
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={() => setSelectedIds([])}
                    className={`text-[11px] font-bold ${t.textM} hover:text-rose-500 transition-colors`}
                  >
                    清除選取
                  </button>
                )}
                <span className={`hl-num text-xs font-black px-2 py-0.5 rounded-full ${t.cardInner} border ${t.border} ${t.textM}`}>
                  {validSelectedIds.length > 0
                    ? `已選 ${validSelectedIds.length} / ${filteredTrash.length} 筆`
                    : `共 ${filteredTrash.length} 筆`}
                </span>
              </div>
            </div>

            {/* 批次操作列 */}
            {validSelectedIds.length > 0 && (
              <div className="hl-fade-up grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isWorking}
                  onClick={handleBatchRestoreClick}
                  className="py-3 px-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white hl-primary-btn text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50 transition-all"
                >
                  {isWorking ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArchiveRestore className="w-4 h-4" />
                  )}
                  <span>批次復原 ({validSelectedIds.length})</span>
                </button>
                <button
                  type="button"
                  disabled={isWorking}
                  onClick={handleBatchHardDeleteClick}
                  className="py-3 px-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50 transition-all"
                >
                  {isWorking ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  <span>永久刪除 ({validSelectedIds.length})</span>
                </button>
              </div>
            )}

            {/* 項目清單 */}
            {filteredTrash.length === 0 ? (
              <div className={`p-6 rounded-2xl border border-dashed ${t.border} ${t.bg} text-center space-y-2`}>
                <p className={`text-xs font-extrabold ${t.textM}`}>找不到符合搜尋條件的垃圾桶紀錄</p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`text-xs font-black ${t.primaryText} hover:underline`}
                >
                  清除搜尋關鍵字
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredTrash.map((tx) => {
                  const isSelected = validSelectedSet.has(tx.id);
                  const daysLeft = getDaysLeft(tx);
                  const catMeta = getCatMeta(tx);
                  const accLabel = getTxAccountLabel(tx);
                  const amtColor =
                    tx.type === 'expense'
                      ? t.text
                      : tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : t.textM;
                  const amtPrefix = tx.type === 'expense' ? '−' : tx.type === 'income' ? '+' : '';

                  return (
                    <div
                      key={tx.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleSelect(tx.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleSelect(tx.id);
                        }
                      }}
                      style={
                        isSelected
                          ? {
                              boxShadow: `inset 0 0 0 1.5px ${t.accentHex}80`,
                              backgroundColor: `${t.accentHex}10`
                            }
                          : undefined
                      }
                      className={`p-3.5 rounded-2xl border ${t.border} ${
                        isSelected ? '' : `${t.bg} hover:bg-black/[0.02] dark:hover:bg-white/[0.03]`
                      } shadow-sm flex items-center gap-2.5 cursor-pointer active:scale-[0.99] transition-all`}
                    >
                      <div className={`shrink-0 ${isSelected ? t.primaryText : t.textM}`}>
                        {isSelected ? (
                          <CheckSquare className="w-5 h-5" />
                        ) : (
                          <Square className="w-5 h-5 opacity-45" />
                        )}
                      </div>

                      <div
                        style={
                          tx.type === 'transfer'
                            ? undefined
                            : {
                                background: `linear-gradient(145deg, ${catMeta.color || t.accentHex}2E, ${catMeta.color || t.accentHex}14)`,
                                boxShadow: `inset 0 0 0 1px ${catMeta.color || t.accentHex}38`
                              }
                        }
                        className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center text-lg ${
                          tx.type === 'transfer'
                            ? t.isDark
                              ? 'bg-white/[0.06] ring-1 ring-white/10'
                              : 'bg-stone-200/70 ring-1 ring-stone-300/70'
                            : ''
                        }`}
                      >
                        {catMeta.icon}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className={`font-extrabold text-sm truncate ${t.text}`}>
                            {tx.type === 'transfer' ? '轉帳' : tx.category || '未分類'}
                          </p>
                          {daysLeft !== null && (
                            <span
                              className={`hl-num shrink-0 text-[9.5px] font-black px-1.5 py-0.5 rounded-full border ${
                                daysLeft <= 3
                                  ? 'bg-rose-500/12 text-rose-500 border-rose-500/25'
                                  : `${t.cardInner} ${t.textM} ${t.border}`
                              }`}
                            >
                              剩 {daysLeft} 天
                            </span>
                          )}
                        </div>
                        <p className={`text-[11px] font-bold ${t.textM} truncate mt-0.5`}>
                          {tx.date || '未知日期'}
                          {accLabel && ` · ${accLabel}`}
                          {tx.note && ` · ${tx.note}`}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className={`hl-num font-black text-sm ${amtColor}`}>
                          {maskAmount(`${amtPrefix}$${Number(tx.amount || 0).toLocaleString()}`, isPrivacy)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isWorking}
                            onClick={async (e) => {
                              e.stopPropagation();
                              hapticTap();
                              setIsWorking(true);
                              try {
                                await onRestoreTx(tx);
                                setSelectedIds((prev) => prev.filter((id) => id !== tx.id));
                              } finally {
                                setIsWorking(false);
                              }
                            }}
                            className="p-1.5 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 active:scale-90 disabled:opacity-40 transition-all"
                            title="復原"
                            aria-label="復原此筆紀錄"
                          >
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isWorking}
                            onClick={(e) => {
                              e.stopPropagation();
                              hapticTap();
                              confirmFlow(
                                '確定要永久刪除這筆紀錄嗎？\n(無法復原)',
                                async () => {
                                  setIsWorking(true);
                                  try {
                                    await onBatchHardDelete([tx.id], '🗑️ 已永久刪除該筆紀錄');
                                    setSelectedIds((prev) => prev.filter((id) => id !== tx.id));
                                  } finally {
                                    setIsWorking(false);
                                  }
                                },
                                { confirmText: '永久刪除', tone: 'danger' }
                              );
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/12 text-rose-500 border border-rose-500/20 hover:bg-rose-500/20 active:scale-90 disabled:opacity-40 transition-all"
                            title="永久刪除"
                            aria-label="永久刪除此筆紀錄"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

export default TrashRestoreModal;
