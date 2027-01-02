import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, Plus, Trash2, Check, Loader2, Sparkles, Edit3, X } from 'lucide-react';
import { hapticTap } from '../../utils/haptics';

const EXPENSE_EMOJIS = ['☕', '🍜', '🛍️', '🚗', '🏠', '🎬', '💊', '✈️', '🎁', '🐾', '🧴', '📱'];
const INCOME_EMOJIS = ['💰', '💼', '📈', '🧧', '🎁', '🏦', '💎', '🎯', '🪙', '🏠', '🎉', '✨'];

const CATEGORY_COLORS = [
  '#D97706',
  '#E07A5F',
  '#E11D48',
  '#8B5CF6',
  '#0EA5E9',
  '#10B981',
  '#A3B18A',
  '#64748B'
];

const CategoryForm = React.memo(
  ({
    categories,
    allTxs = [],
    categoryBudgets = {},
    confirmFlow,
    onSave,
    onRenameCategoryData,
    onBack,
    showToast,
    t
  }) => {
    const [cats, setCats] = useState({
      expense: [...(categories?.expense || [])],
      income: [...(categories?.income || [])]
    });
    const catsRef = useRef(cats);
    catsRef.current = cats;

    const [tab, setTab] = useState('expense');
    const [newName, setNewName] = useState('');
    const [newIcon, setNewIcon] = useState('✨');
    const [newColor, setNewColor] = useState(CATEGORY_COLORS[0]);
    const [showPicker, setShowPicker] = useState(false);
    const [editingOriginalName, setEditingOriginalName] = useState(null);
    const [isSaving, setIsSaving] = useState(false);

    // 與雲端即時資料保持同步
    useEffect(() => {
      setCats({
        expense: [...(categories?.expense || [])],
        income: [...(categories?.income || [])]
      });
    }, [categories]);

    const emojiPresets = tab === 'expense' ? EXPENSE_EMOJIS : INCOME_EMOJIS;

    const persistCategories = async (nextCats, toastMsg, toastOptions = {}) => {
      const prevCats = catsRef.current;
      setCats(nextCats);
      setIsSaving(true);
      try {
        await onSave(nextCats);
        if (toastMsg) showToast?.(toastMsg, 'success', toastOptions);
        return true;
      } catch (e) {
        setCats(prevCats);
        showToast?.(`儲存失敗：${e.message || '請稍後再試'}`, 'error');
        return false;
      } finally {
        setIsSaving(false);
      }
    };

    const resetComposer = () => {
      setEditingOriginalName(null);
      setNewName('');
      setNewIcon(tab === 'expense' ? '✨' : '💰');
      setShowPicker(false);
    };

    const handleSubmit = async () => {
      const trimmed = newName.trim();
      if (!trimmed) {
        return showToast?.('請輸入分類名稱！', 'error');
      }
      const list = cats[tab] || [];
      const duplicate = list.some(
        (c) => c.name === trimmed && c.name !== editingOriginalName
      );
      if (duplicate) {
        return showToast?.('分類名稱不能重複！', 'error');
      }

      hapticTap();
      const icon = (newIcon || '✨').trim() || '✨';

      if (editingOriginalName) {
        const oldName = editingOriginalName;
        const currentTab = tab;
        const nextList = list.map((c) =>
          c.name === oldName ? { ...c, name: trimmed, icon, color: newColor } : c
        );
        const nextCats = { ...cats, [currentTab]: nextList };
        const ok = await persistCategories(nextCats, `已更新分類「${trimmed}」`);
        if (ok) {
          resetComposer();
          if (oldName !== trimmed && onRenameCategoryData && confirmFlow) {
            const affectedCount = (allTxs || []).filter(
              (tx) => tx.type === currentTab && tx.category === oldName
            ).length;
            const hasBudget =
              currentTab === 'expense' &&
              categoryBudgets &&
              Object.prototype.hasOwnProperty.call(categoryBudgets, oldName);
            if (affectedCount > 0 || hasBudget) {
              const parts = [];
              if (affectedCount > 0) parts.push(`${affectedCount} 筆歷史紀錄`);
              if (hasBudget) parts.push('對應的分類預算');
              confirmFlow(
                `偵測到 ${parts.join('與')}仍使用舊分類「${oldName}」。\n要一併同步更新為「${trimmed}」嗎？`,
                () => onRenameCategoryData({ type: currentTab, oldName, newName: trimmed }),
                { confirmText: '同步更新', tone: 'primary' }
              );
            }
          }
        }
        return;
      }

      const newCategory = { name: trimmed, icon, color: newColor };
      const nextCats = { ...cats, [tab]: [...list, newCategory] };
      const ok = await persistCategories(nextCats, `已新增分類「${trimmed}」`);
      if (ok) {
        setNewName('');
        setShowPicker(false);
        // 輪替下一個色票，讓連續新增分類有自然配色差異
        const nextIdx = (CATEGORY_COLORS.indexOf(newColor) + 1) % CATEGORY_COLORS.length;
        setNewColor(CATEGORY_COLORS[nextIdx]);
      }
    };

    const handleStartEdit = (cat) => {
      hapticTap();
      setEditingOriginalName(cat.name);
      setNewName(cat.name);
      setNewIcon(cat.icon || '✨');
      setNewColor(cat.color || CATEGORY_COLORS[0]);
      setShowPicker(true);
    };

    const handleRemove = async (targetCat, idx) => {
      hapticTap();
      const targetTab = tab;
      const nextCats = {
        ...catsRef.current,
        [targetTab]: (catsRef.current[targetTab] || []).filter((c) => c.name !== targetCat.name)
      };
      if (editingOriginalName === targetCat.name) resetComposer();

      await persistCategories(nextCats, `已刪除「${targetCat.name}」`, {
        actionLabel: '復原',
        onAction: async () => {
          const latest = catsRef.current;
          const latestList = [...(latest[targetTab] || [])];
          if (!latestList.some((c) => c.name === targetCat.name)) {
            latestList.splice(Math.min(idx, latestList.length), 0, targetCat);
          }
          const restoredCats = { ...latest, [targetTab]: latestList };
          await persistCategories(restoredCats, `已復原「${targetCat.name}」`);
        }
      });
    };

  const activeList = cats[tab] || [];

  return (
    <div className="space-y-4 flex flex-col pb-10 pt-1 overflow-x-hidden">
      {/* 頂部返回與自動儲存狀態 */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className={`text-xs font-extrabold ${t.textM} flex items-center gap-1 shrink-0 ${t.hoverPrimaryText} transition-colors active:scale-95`}
        >
          <ChevronLeft className="w-4 h-4" /> 返回設定
        </button>
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
            isSaving
              ? 'bg-sky-500/15 text-sky-500'
              : 'bg-emerald-500/12 text-emerald-500'
          }`}
        >
          {isSaving ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" /> 同步中...
            </>
          ) : (
            <>
              <Check className="w-3 h-3" /> 變更即時自動儲存
            </>
          )}
        </span>
      </div>

      {/* 支出 / 收入分段切換 */}
      <div className={`flex p-1 rounded-2xl border ${t.border} ${t.bg}`}>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setTab('expense');
            if (editingOriginalName) resetComposer();
          }}
          className={`flex-1 py-2.5 font-extrabold text-xs rounded-xl transition-all active:scale-[0.98] ${
            tab === 'expense'
              ? `${t.cardInner} shadow-sm text-rose-500 ring-1 ring-rose-500/15`
              : t.textM
          }`}
        >
          支出分類 ({cats.expense?.length || 0})
        </button>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setTab('income');
            if (editingOriginalName) resetComposer();
          }}
          className={`flex-1 py-2.5 font-extrabold text-xs rounded-xl transition-all active:scale-[0.98] ${
            tab === 'income'
              ? `${t.cardInner} shadow-sm text-emerald-500 ring-1 ring-emerald-500/15`
              : t.textM
          }`}
        >
          收入分類 ({cats.income?.length || 0})
        </button>
      </div>

      {/* 新增 / 編輯分類卡片 */}
      <div className={`hl-card p-4 rounded-[1.65rem] border ${t.border} ${t.bg} space-y-3`}>
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className={`font-extrabold text-xs ${t.textM} flex items-center gap-1.5`}>
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            {editingOriginalName ? `編輯「${editingOriginalName}」` : '快速新增分類'}
          </span>
          {editingOriginalName ? (
            <button
              type="button"
              onClick={resetComposer}
              className={`text-[11px] font-bold ${t.textM} hover:text-rose-500 flex items-center gap-0.5`}
            >
              <X className="w-3.5 h-3.5" /> 取消編輯
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowPicker((v) => !v)}
              className={`text-[11px] font-bold ${t.primaryText} hover:underline`}
            >
              {showPicker ? '收合圖示配色' : '挑圖示 / 配色'}
            </button>
          )}
        </div>

        {/* 單列輸入列（全元素防溢位 min-w-0 + shrink-0） */}
        <div className="flex items-center gap-2 w-full min-w-0">
          <div className="relative shrink-0">
            <input
              value={newIcon}
              onFocus={() => setShowPicker(true)}
              onChange={(e) => setNewIcon(e.target.value)}
              maxLength={4}
              aria-label="分類圖示"
              style={{ borderColor: `${newColor}55` }}
              className={`w-12 h-12 rounded-2xl font-bold text-center text-xl ${t.cardInner} border-2 outline-none focus:ring-2 ${t.ring} shadow-sm transition-all`}
            />
            <span
              className="w-2.5 h-2.5 rounded-full absolute -bottom-0.5 -right-0.5"
              style={{ backgroundColor: newColor, boxShadow: `0 0 0 2px ${t.cardHex}` }}
            />
          </div>

          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newName.trim() && !isSaving) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={tab === 'expense' ? '輸入支出名稱（如：咖啡）' : '輸入收入名稱（如：股息）'}
            className={`flex-1 min-w-0 h-12 px-3.5 rounded-2xl font-bold text-sm ${t.cardInner} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-sm ${t.text}`}
          />

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!newName.trim() || isSaving}
            aria-label={editingOriginalName ? '儲存修改' : '新增分類'}
            className={`shrink-0 w-12 h-12 rounded-2xl font-black ${t.primaryBtnText} shadow-md disabled:opacity-40 active:scale-90 transition-all hover:brightness-110 flex items-center justify-center ${t.primary}`}
          >
            {isSaving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : editingOriginalName ? (
              <Check className="w-5 h-5" strokeWidth={2.8} />
            ) : (
              <Plus className="w-5 h-5" strokeWidth={2.8} />
            )}
          </button>
        </div>

        {/* 快速表情與色票選擇盤 */}
        {showPicker && (
          <div className={`pt-2.5 border-t border-dashed ${t.border} space-y-2.5 animate-in fade-in duration-200`}>
            <div className="grid grid-cols-6 gap-1.5">
              {emojiPresets.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setNewIcon(em);
                  }}
                  className={`h-9 rounded-xl text-lg flex items-center justify-center transition-all active:scale-90 ${
                    newIcon === em
                      ? `${t.primary} shadow-sm scale-105`
                      : `${t.cardInner} border ${t.border} hover:brightness-95`
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className={`text-[10px] font-bold ${t.textM} shrink-0`}>代表色</span>
              <div className="flex items-center gap-2 flex-wrap justify-end">
                {CATEGORY_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`選擇顏色 ${hex}`}
                    onClick={() => {
                      hapticTap();
                      setNewColor(hex);
                    }}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full transition-all active:scale-90 ${
                      newColor === hex
                        ? 'ring-2 ring-offset-2 ring-offset-transparent ring-current scale-110 shadow-sm'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 現有分類清單 */}
      <div className="space-y-2">
        <p className={`text-[11px] font-extrabold ${t.textM} px-1`}>
          點擊分類可修改圖示或名稱
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {activeList.map((c, idx) => {
            const isEditing = editingOriginalName === c.name;
            const accent = c.color || '#A3B18A';
            return (
              <div
                key={c.name}
                onClick={() => handleStartEdit(c)}
                className={`hl-card flex items-center justify-between gap-2 p-3 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] min-w-0 ${
                  isEditing
                    ? 'border-[#0EA5E9] bg-[#0EA5E9]/10'
                    : `${t.border} ${t.cardInner} hover:-translate-y-0.5`
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                    style={{ backgroundColor: `${accent}1F` }}
                  >
                    {c.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className={`font-extrabold text-xs sm:text-sm block truncate ${t.text}`}>
                      {c.name}
                    </span>
                    <span
                      className="inline-block w-3 h-1 rounded-full mt-1"
                      style={{ backgroundColor: accent }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStartEdit(c);
                    }}
                    aria-label={`編輯 ${c.name}`}
                    className={`p-1.5 rounded-lg ${t.textM} ${t.hoverPrimaryText} transition-colors`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove(c, idx);
                    }}
                    aria-label={`刪除 ${c.name}`}
                    className={`p-1.5 rounded-lg ${t.textM} hover:text-rose-500 transition-colors disabled:opacity-40`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export default CategoryForm;
