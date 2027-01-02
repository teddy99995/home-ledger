import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Mic,
  Plus,
  Search,
  Filter,
  Calendar,
  X,
  Target,
  Trash2,
  CheckSquare,
  SlidersHorizontal,
  Tag
} from 'lucide-react';
import { getLocalYYYYMMDD, maskAmount } from '../../utils/formatters';
import { EmptyState } from '../common/UI';
import HomeDashboard from './home/HomeDashboard';
import TxListItem from './home/TxListItem';

const HomeView = React.memo(
  ({
    ui,
    updateUi,
    settings,
    data,
    activeAccounts,
    mTx,
    filteredBaseTxs,
    hStats,
    prevMonthStats,
    fourSteps,
    paginatedTx,
    totalFilteredCount,
    currentPage,
    totalPages,
    setCurrentPage,
    handleOpenTx,
    onDuplicateTx,
    onEndTravelMode,
    confirmDel,
    confirmFlow,
    onDeleteTx,
    onBatchDelete,
    onBatchUpdateCategory,
    onBatchAddTag,
    t
  }) => {
    const [showAdvFilter, setShowAdvFilter] = useState(false);
    const [batchMode, setBatchMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [batchCat, setBatchCat] = useState('');
    const [batchTag, setBatchTag] = useState('');
    const [swipedTxId, setSwipedTxId] = useState(null);
    const isPrivacy = Boolean(ui.isPrivacy);

    const hasActiveAdvFilter = Boolean(
      (ui.filterType && ui.filterType !== 'all') ||
        (ui.filterPayer && ui.filterPayer !== 'all') ||
        ui.filterMinAmount ||
        ui.filterMaxAmount ||
        ui.searchDateStart ||
        ui.searchDateEnd
    );

    const hasAnyFilter = Boolean(
      hasActiveAdvFilter ||
        ui.search ||
        ui.searchDateStart ||
        ui.searchDateEnd ||
        (ui.filterTags && ui.filterTags.length > 0)
    );

    // 依日期分組並計算每日收支小計
    const groupedPaginatedTx = useMemo(() => {
      const todayDate = new Date();
      const todayStr = getLocalYYYYMMDD(todayDate);
      const yestDate = new Date(todayDate);
      yestDate.setDate(todayDate.getDate() - 1);
      const yestStr = getLocalYYYYMMDD(yestDate);

      const groups = [];
      const map = new Map();

      (paginatedTx || []).forEach((tx) => {
        const dKey = tx.date || '未知日期';
        if (!map.has(dKey)) {
          let label = dKey;
          let badge = null;
          if (/^\d{4}-\d{2}-\d{2}$/.test(dKey)) {
            const [, mm, dd] = dKey.split('-');
            const weekday = '日一二三四五六'[new Date(`${dKey}T00:00:00`).getDay()];
            label = `${Number(mm)}月${Number(dd)}日 週${weekday}`;
            if (dKey === todayStr) badge = '今天';
            else if (dKey === yestStr) badge = '昨天';
          }
          const grp = { date: dKey, label, badge, exp: 0, inc: 0, items: [] };
          map.set(dKey, grp);
          groups.push(grp);
        }
        const g = map.get(dKey);
        g.items.push(tx);
        if (tx.type === 'expense') g.exp += Number(tx.amount) || 0;
        else if (tx.type === 'income') g.inc += Number(tx.amount) || 0;
      });
      return groups;
    }, [paginatedTx]);

    // 計算分類預算進度（優先顯示已設定預算的分類）
    const categoryBudgetItems = useMemo(() => {
      const budgets = settings.categoryBudgets || {};
      return Object.entries(budgets)
        .filter(([, limit]) => Number(limit) > 0)
        .map(([catName, limit]) => {
          const spent = Number(hStats.expCat?.[catName] || 0);
          const pct = Math.round((spent / Number(limit)) * 100);
          const catObj = data.categories.expense?.find((c) => c.name === catName);
          return {
            name: catName,
            icon: catObj?.icon || '📌',
            limit: Number(limit),
            spent,
            pct
          };
        })
        .sort((a, b) => b.pct - a.pct);
    }, [settings.categoryBudgets, hStats.expCat, data.categories.expense]);

    const toggleSelectId = (id) => {
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const toggleSelectAllPage = () => {
      const pageIds = paginatedTx.map((tx) => tx.id);
      const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
      if (allSelected) {
        setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
      } else {
        setSelectedIds((prev) => [...new Set([...prev, ...pageIds])]);
      }
    };

    const exitBatchMode = () => {
      setBatchMode(false);
      setSelectedIds([]);
      setBatchCat('');
      setBatchTag('');
    };

    const handleBatchDeleteClick = () => {
      const msg = `確定將選取的 ${selectedIds.length} 筆紀錄移至垃圾桶？`;
      const action = async () => {
        await onBatchDelete(selectedIds);
        exitBatchMode();
      };
      if (confirmFlow) {
        confirmFlow(msg, action, { confirmText: '移至垃圾桶', tone: 'danger' });
      } else {
        confirmDel(msg, action);
      }
    };

    return (
      <div className="flex flex-col md:flex-row gap-6 animate-in fade-in duration-300">
        {/* 左欄 (控制台與預算分配) */}
        <HomeDashboard
          ui={ui}
          updateUi={updateUi}
          settings={settings}
          data={data}
          activeAccounts={activeAccounts}
          mTx={mTx}
          filteredBaseTxs={filteredBaseTxs}
          hStats={hStats}
          prevMonthStats={prevMonthStats}
          fourSteps={fourSteps}
          categoryBudgetItems={categoryBudgetItems}
          onEndTravelMode={onEndTravelMode}
          t={t}
        />

        {/* 右欄 (交易明細與操作區) */}
        <div className="w-full md:w-[63%] lg:w-[65%] flex flex-col gap-4 min-w-0">
          {/* 快速記帳列 */}
          <div className={`hl-card hl-sheen p-1.5 rounded-[1.5rem] border ${t.border} ${t.cardInner} flex gap-1.5 items-center`}>
            <button
              onClick={() => updateUi({ modal: 'ai' })}
              className={`flex-1 py-3.5 px-3 rounded-[1.15rem] font-extrabold text-sm ${t.primary} ${t.primaryBtnText} hl-primary-btn flex items-center justify-center gap-2 active:scale-[0.98] transition-all hover:brightness-105 whitespace-nowrap`}
            >
              <Mic className="w-4 h-4 shrink-0" /> 語音隨手記
            </button>
            <button
              onClick={() => handleOpenTx(null)}
              className={`flex-1 py-3.5 px-3 rounded-[1.15rem] font-extrabold text-sm ${t.bg} border ${t.border} ${t.text} ${t.hoverPrimaryText} flex items-center justify-center gap-2 active:scale-[0.98] transition-all whitespace-nowrap`}
            >
              <span
                className="w-5 h-5 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${t.accentHex}1F`, color: t.accentHex }}
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2.8} />
              </span>
              手動記一筆
            </button>
          </div>

          {/* 搜尋與進階篩選 */}
          <div className="flex flex-col gap-2.5">
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0 group">
                <Search className={`w-4 h-4 ${t.textM} absolute left-4 top-1/2 -translate-y-1/2`} />
                <input
                  type="text"
                  value={ui.search}
                  onChange={(e) => updateUi({ search: e.target.value })}
                  placeholder="搜尋明細、分類、備註..."
                  className={`hl-card w-full ${t.cardInner} font-bold py-3 pl-10 pr-9 text-sm rounded-2xl border ${t.border} focus:outline-none focus:ring-2 ${t.ring} transition-all`}
                />
                {ui.search && (
                  <button
                    onClick={() => updateUi({ search: '' })}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full ${t.textM} hover:text-rose-500`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                onClick={() => setShowAdvFilter((v) => !v)}
                aria-label="進階與日期篩選"
                title="進階篩選（日期區間、收支類型、付款人、金額）"
                className={`p-3 rounded-2xl border shrink-0 ${
                  showAdvFilter || hasActiveAdvFilter || ui.searchDateStart || ui.searchDateEnd
                    ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-sm`
                    : `${t.cardInner} ${t.textM} ${t.border} hl-card ${t.hoverPrimaryText}`
                } active:scale-95 transition-all`}
              >
                <SlidersHorizontal className="w-[18px] h-[18px]" />
              </button>
              <button
                onClick={() => updateUi({ modal: 'tags' })}
                aria-label="標籤篩選"
                title="標籤篩選"
                className={`p-3 rounded-2xl border shrink-0 ${
                  ui.filterTags.length > 0
                    ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-sm`
                    : `${t.cardInner} ${t.textM} ${t.border} hl-card ${t.hoverPrimaryText}`
                } active:scale-95 transition-all`}
              >
                <Filter className="w-[18px] h-[18px]" />
              </button>
            </div>

            {/* 已套用日期區間提示膠囊（例如從行事曆點擊某日跳轉） */}
            {(ui.searchDateStart || ui.searchDateEnd) && !showAdvFilter && (
              <div className="flex items-center gap-2 px-1">
                <div
                  className="hl-accent-pill inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold"
                >
                  <Calendar className={`w-3.5 h-3.5 ${t.primaryText}`} />
                  <span className={t.primaryText}>
                    {ui.searchDateStart ? ui.searchDateStart.replace(/-/g, '/') : '不限'} ~{' '}
                    {ui.searchDateEnd ? ui.searchDateEnd.replace(/-/g, '/') : '不限'}
                  </span>
                  <button
                    type="button"
                    aria-label="清除日期篩選"
                    onClick={() => updateUi({ searchDateStart: '', searchDateEnd: '' })}
                    className={`ml-0.5 p-0.5 rounded-full ${t.primaryText} hover:bg-black/10 dark:hover:bg-white/10`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {/* 展開進階篩選面板（含日期區間） */}
            {showAdvFilter && (
              <div
                className={`hl-card p-4 rounded-2xl border ${t.border} ${t.cardInner} space-y-3 animate-in fade-in slide-in-from-top-2`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`relative flex items-center flex-1 px-3 py-2.5 rounded-xl border ${t.border} ${t.bg} focus-within:ring-1 ${t.ring} transition-all min-w-0`}
                  >
                    <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5 shrink-0`} />
                    <span className={`w-full font-bold text-xs truncate ${ui.searchDateStart ? t.text : t.textM}`}>
                      {ui.searchDateStart ? ui.searchDateStart.replace(/-/g, '/') : '開始日期'}
                    </span>
                    <input
                      type="date"
                      value={ui.searchDateStart || ''}
                      onChange={(e) => updateUi({ searchDateStart: e.target.value })}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                  <span className={`font-bold text-xs ${t.textM} shrink-0`}>~</span>
                  <div
                    className={`relative flex items-center flex-1 px-3 py-2.5 rounded-xl border ${t.border} ${t.bg} focus-within:ring-1 ${t.ring} transition-all min-w-0`}
                  >
                    <Calendar className={`w-3.5 h-3.5 ${t.textM} mr-1.5 shrink-0`} />
                    <span className={`w-full font-bold text-xs truncate ${ui.searchDateEnd ? t.text : t.textM}`}>
                      {ui.searchDateEnd ? ui.searchDateEnd.replace(/-/g, '/') : '結束日期'}
                    </span>
                    <input
                      type="date"
                      value={ui.searchDateEnd || ''}
                      onChange={(e) => updateUi({ searchDateEnd: e.target.value })}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <div className="flex gap-1.5 flex-wrap">
                    {[
                      { id: 'all', label: '全類型' },
                      { id: 'expense', label: '支出' },
                      { id: 'income', label: '收入' },
                      { id: 'transfer', label: '轉帳' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => updateUi({ filterType: opt.id })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          (ui.filterType || 'all') === opt.id
                            ? `${t.primary} ${t.primaryBtnText} shadow-sm`
                            : `${t.bg} ${t.textM} border ${t.border}`
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {[
                      { id: 'all', label: '全成員' },
                      { id: 'husband', label: '👨 老公' },
                      { id: 'wife', label: '👩 老婆' },
                      { id: 'joint', label: '🏠 共同' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => updateUi({ filterPayer: opt.id })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                          (ui.filterPayer || 'all') === opt.id
                            ? `${t.primary} ${t.primaryBtnText} shadow-sm`
                            : `${t.bg} ${t.textM} border ${t.border}`
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="最低金額 $"
                    value={ui.filterMinAmount || ''}
                    onChange={(e) => updateUi({ filterMinAmount: e.target.value })}
                    className={`flex-1 min-w-0 px-3 py-2 rounded-xl border ${t.border} ${t.bg} text-xs font-bold outline-none focus:ring-1 ${t.ring}`}
                  />
                  <span className={`text-xs font-bold ${t.textM}`}>~</span>
                  <input
                    type="number"
                    placeholder="最高金額 $"
                    value={ui.filterMaxAmount || ''}
                    onChange={(e) => updateUi({ filterMaxAmount: e.target.value })}
                    className={`flex-1 min-w-0 px-3 py-2 rounded-xl border ${t.border} ${t.bg} text-xs font-bold outline-none focus:ring-1 ${t.ring}`}
                  />
                  {(hasActiveAdvFilter || ui.searchDateStart || ui.searchDateEnd) && (
                    <button
                      onClick={() =>
                        updateUi({
                          filterType: 'all',
                          filterPayer: 'all',
                          filterMinAmount: '',
                          filterMaxAmount: '',
                          searchDateStart: '',
                          searchDateEnd: ''
                        })
                      }
                      className="shrink-0 px-3 py-2 rounded-xl text-xs font-bold text-rose-500 bg-rose-500/10 hover:bg-rose-500/20"
                    >
                      重設
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 週與月非必要開銷（靛藍光暈漸層卡片 + 進度條） */}
          {!settings.travelMode &&
            (() => {
              const mVal = fourSteps.monthlyNonEssential || 0;
              const mCap = fourSteps.current?.usable || 0;
              const mPct = mCap > 0 ? Math.min(100, Math.round((mVal / mCap) * 100)) : 0;
              const wVal = fourSteps.weeklyNonEssential || 0;
              const wCap = fourSteps.weeklyBudget || 0;
              const wPct = wCap > 0 ? Math.min(100, Math.round((wVal / wCap) * 100)) : 0;
              const barCls = (pct) =>
                pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-indigo-500 dark:bg-indigo-400';

              return (
                <div
                  className={`hl-card relative overflow-hidden rounded-[1.6rem] border p-4 grid grid-cols-2 gap-4 ${
                    ui.isDark
                      ? 'border-indigo-400/25 bg-gradient-to-br from-indigo-500/[0.15] via-[#1D2234] to-[#1E2230]'
                      : 'border-indigo-200/75 bg-gradient-to-br from-indigo-50/85 via-white to-white'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-indigo-500/15 blur-[28px] pointer-events-none"
                  />
                  <div className="relative z-10 space-y-2 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Target className={`w-3.5 h-3.5 shrink-0 ${mPct >= 100 ? 'text-rose-500' : 'text-indigo-500 dark:text-indigo-300'}`} />
                      <span className={`text-[11px] font-extrabold ${t.textM} truncate`}>本月非必要</span>
                    </div>
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className={`hl-num font-black text-lg leading-none ${mPct >= 100 ? 'text-rose-500' : 'text-indigo-600 dark:text-indigo-300'}`}>
                        {maskAmount(`$${mVal.toLocaleString()}`, isPrivacy)}
                      </span>
                      <span className={`hl-num text-[10px] font-bold ${t.textM}`}>
                        / {maskAmount(`$${mCap.toLocaleString()}`, isPrivacy)}
                      </span>
                    </div>
                    <div className={`h-1.5 w-full rounded-full overflow-hidden ${ui.isDark ? 'bg-white/[0.08]' : 'bg-stone-200/80'}`}>
                      <div className={`h-full rounded-full transition-all duration-500 ${barCls(mPct)}`} style={{ width: `${mPct}%` }} />
                    </div>
                  </div>

                  <div className="relative z-10 space-y-2 min-w-0 border-l border-indigo-500/20 pl-4">
                    <div className="flex items-center gap-1.5">
                      <Calendar className={`w-3.5 h-3.5 shrink-0 ${wPct >= 100 ? 'text-rose-500' : 'text-indigo-500 dark:text-indigo-300'}`} />
                      <span className={`text-[11px] font-extrabold ${t.textM} truncate`}>本週非必要</span>
                    </div>
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className={`hl-num font-black text-lg leading-none ${wPct >= 100 ? 'text-rose-500' : 'text-indigo-600 dark:text-indigo-300'}`}>
                        {maskAmount(`$${wVal.toLocaleString()}`, isPrivacy)}
                      </span>
                      <span className={`hl-num text-[10px] font-bold ${t.textM}`}>
                        / {maskAmount(`$${wCap.toLocaleString()}`, isPrivacy)}
                      </span>
                    </div>
                    <div className={`h-1.5 w-full rounded-full overflow-hidden ${ui.isDark ? 'bg-white/[0.08]' : 'bg-stone-200/80'}`}>
                      <div className={`h-full rounded-full transition-all duration-500 ${barCls(wPct)}`} style={{ width: `${wPct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* 交易明細列表（立體外框卡片 + 內層每日分組） */}
          <div className={`hl-card p-4 sm:p-5 rounded-[2rem] border ${t.border} ${t.cardInner} flex-1 space-y-4`}>
            <div
              className={`flex justify-between items-center px-1 gap-2 flex-wrap border-b border-dashed ${
                ui.isDark ? 'border-white/10' : 'border-stone-200/80'
              } pb-3`}
            >
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-tight">交易明細核實</h3>
                <span className={`hl-num text-[10px] font-extrabold px-2 py-0.5 rounded-full ${t.bg} border ${t.border} ${t.textM}`}>
                  {totalFilteredCount} 筆
                </span>
              </div>
              <div className="flex gap-1.5 items-center">
                <button
                  onClick={() => (batchMode ? exitBatchMode() : setBatchMode(true))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                    batchMode
                      ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-sm`
                      : `${t.bg} ${t.border} ${t.textM} ${t.hoverPrimaryText}`
                  }`}
                >
                  {batchMode ? '完成' : '批次'}
                </button>
                <span className={`hl-num text-xs font-bold ${t.textM} px-1`}>
                  {currentPage}/{totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className={`p-1.5 rounded-full ${t.bg} border ${t.border} active:scale-95 disabled:opacity-30`}
                >
                  <ChevronLeft className={`w-4 h-4 ${t.textM}`} />
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className={`p-1.5 rounded-full ${t.bg} border ${t.border} active:scale-95 disabled:opacity-30`}
                >
                  <ChevronRight className={`w-4 h-4 ${t.textM}`} />
                </button>
              </div>
            </div>

            {/* 批次操作工具列 */}
            {batchMode && (
              <div className={`hl-card p-3.5 rounded-2xl border ${t.border} ${t.bg} space-y-2.5`}>
                <div className="flex justify-between items-center text-xs font-bold">
                  <button
                    onClick={toggleSelectAllPage}
                    className={`flex items-center gap-1.5 ${t.primaryText} hover:underline`}
                  >
                    <CheckSquare className="w-4 h-4" /> 全選 / 取消本頁
                  </button>
                  <span className={`${t.text} hl-num`}>已選擇 {selectedIds.length} 筆</span>
                </div>

                {selectedIds.length > 0 && (
                  <div className="flex flex-wrap gap-2 items-center pt-1">
                    <div className="flex items-center gap-1 flex-1 min-w-[140px]">
                      <select
                        value={batchCat}
                        onChange={(e) => setBatchCat(e.target.value)}
                        className={`flex-1 px-2.5 py-2 rounded-xl border ${t.border} ${t.cardInner} text-xs font-bold outline-none`}
                      >
                        <option value="">批次改分類...</option>
                        {(data.categories.expense || []).map((c) => (
                          <option key={`e-${c.name}`} value={c.name}>
                            {c.icon} {c.name}
                          </option>
                        ))}
                        {(data.categories.income || []).map((c) => (
                          <option key={`i-${c.name}`} value={c.name}>
                            {c.icon} {c.name} (收入)
                          </option>
                        ))}
                      </select>
                      <button
                        disabled={!batchCat}
                        onClick={async () => {
                          await onBatchUpdateCategory(selectedIds, batchCat);
                          exitBatchMode();
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-bold ${t.primary} ${t.primaryBtnText} disabled:opacity-40`}
                      >
                        套用
                      </button>
                    </div>

                    <div className="flex items-center gap-1 flex-1 min-w-[140px]">
                      <div className={`flex items-center flex-1 px-2.5 py-2 rounded-xl border ${t.border} ${t.cardInner}`}>
                        <Tag className={`w-3.5 h-3.5 ${t.textM} mr-1`} />
                        <input
                          value={batchTag}
                          onChange={(e) => setBatchTag(e.target.value)}
                          placeholder="批次加標籤..."
                          className="w-full bg-transparent text-xs font-bold outline-none"
                        />
                      </div>
                      <button
                        disabled={!batchTag.trim()}
                        onClick={async () => {
                          await onBatchAddTag(selectedIds, batchTag.trim());
                          exitBatchMode();
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-white disabled:opacity-40"
                      >
                        加上
                      </button>
                    </div>

                    <button
                      onClick={handleBatchDeleteClick}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500 text-white flex items-center gap-1 active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 刪除 ({selectedIds.length})
                    </button>
                  </div>
                )}
              </div>
            )}

            {paginatedTx.length === 0 ? (
              <EmptyState
                icon={hasAnyFilter ? '🔍' : '📒'}
                title={hasAnyFilter ? '找不到符合條件的交易紀錄' : '本期尚無交易紀錄'}
                description={
                  hasAnyFilter
                    ? '試試看放寬搜尋關鍵字、金額或日期篩選條件'
                    : '點擊下方按鈕或中央「＋」開始記錄第一筆收支吧！'
                }
                actionLabel={hasAnyFilter ? '清除全部篩選' : '+ 新增一筆記帳'}
                onAction={() => {
                  if (hasAnyFilter) {
                    updateUi({
                      search: '',
                      searchDateStart: '',
                      searchDateEnd: '',
                      filterTags: [],
                      filterType: 'all',
                      filterPayer: 'all',
                      filterMinAmount: '',
                      filterMaxAmount: ''
                    });
                  } else {
                    handleOpenTx(null);
                  }
                }}
                t={t}
              />
            ) : (
              <div className="space-y-4">
                {groupedPaginatedTx.map((group) => (
                  <div key={group.date} className="hl-fade-up space-y-1.5">
                    {/* 每日日期標頭與收支小計 */}
                    <div className="flex items-center justify-between px-1.5 pt-0.5 gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-3.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: group.badge ? t.accentHex : ui.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(120,113,108,0.28)'
                          }}
                        />
                        <span className={`text-xs font-black tracking-wide ${t.text}`}>
                          {group.label}
                        </span>
                        {group.badge && (
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${t.primary} ${t.primaryBtnText} hl-primary-btn`}
                          >
                            {group.badge}
                          </span>
                        )}
                      </div>
                      <div className="hl-num flex items-center gap-1.5 text-[10.5px] font-extrabold shrink-0">
                        {group.inc > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/15">
                            收 {maskAmount(`+$${group.inc.toLocaleString()}`, isPrivacy)}
                          </span>
                        )}
                        {group.exp > 0 && (
                          <span className={`px-2 py-0.5 rounded-full ${t.bg} border ${t.border} ${t.textM}`}>
                            支 {maskAmount(`−$${group.exp.toLocaleString()}`, isPrivacy)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 該日明細群組卡片 */}
                    <div
                      className={`rounded-[1.4rem] border overflow-hidden divide-y ${
                        ui.isDark
                          ? 'border-white/[0.08] bg-[#14171F]/70 divide-white/[0.05]'
                          : 'border-[#EFE8DC] bg-[#FBF8F3]/65 divide-stone-200/60'
                      }`}
                    >
                      {group.items.map((tx) => (
                        <TxListItem
                          key={tx.id}
                          tx={tx}
                          data={data}
                          batchMode={batchMode}
                          isSelected={selectedIds.includes(tx.id)}
                          isSwiped={!batchMode && swipedTxId === tx.id}
                          isPrivacy={isPrivacy}
                          setSwipedTxId={setSwipedTxId}
                          toggleSelectId={toggleSelectId}
                          handleOpenTx={handleOpenTx}
                          onDuplicateTx={onDuplicateTx}
                          onDeleteTx={onDeleteTx}
                          confirmFlow={confirmFlow}
                          confirmDel={confirmDel}
                          ui={ui}
                          t={t}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);

export default HomeView;
