import React, { useState } from 'react';
import { ChevronLeft, Plus, Trash2 } from 'lucide-react';

const CategoryForm = React.memo(({ categories, onSave, onBack, showToast, t }) => {
  const [cats, setCats] = useState({
    expense: [...(categories.expense || [])],
    income: [...(categories.income || [])]
  });
  const [tab, setTab] = useState('expense');
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('✨');

  const handleAdd = () => {
    if (!newName.trim() || cats[tab].find((c) => c.name === newName.trim())) {
      return showToast?.('分類名稱不能重複或空白！', 'error');
    }
    const newCategory = { name: newName.trim(), icon: newIcon, color: '#A3B18A' };
    setCats((prev) => ({ ...prev, [tab]: [...prev[tab], newCategory] }));
    setNewName('');
  };

  const handleRemove = (name) => {
    setCats((prev) => ({ ...prev, [tab]: prev[tab].filter((c) => c.name !== name) }));
  };

  return (
    <div className="space-y-6 flex flex-col h-full pb-8 pt-2">
      <button
        onClick={onBack}
        className={`text-sm font-bold ${t.textM} flex items-center gap-1.5 shrink-0 hover:text-indigo-500 transition-colors`}
      >
        <ChevronLeft className="w-4 h-4" /> 返回設定
      </button>
      <div className={`flex p-1.5 rounded-2xl border ${t.border} ${t.bg} shadow-sm`}>
        <button
          onClick={() => setTab('expense')}
          className={`flex-1 py-3 font-bold text-sm rounded-xl transition-all ${
            tab === 'expense' ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          支出分類
        </button>
        <button
          onClick={() => setTab('income')}
          className={`flex-1 py-3 font-bold text-sm rounded-xl transition-all ${
            tab === 'income' ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          收入分類
        </button>
      </div>

      <div className={`p-5 rounded-3xl border ${t.border} ${t.bg} space-y-4 shadow-sm`}>
        <label className={`font-bold text-sm ${t.textM} px-1`}>新增分類</label>
        <div className="flex gap-3">
          <input
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            maxLength={2}
            className={`w-16 p-4 rounded-xl font-bold text-center text-2xl ${t.cardInner} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-sm`}
          />
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="分類名稱"
            className={`flex-1 p-4 rounded-xl font-bold text-base ${t.cardInner} border ${t.border} outline-none focus:ring-2 ${t.ring} shadow-sm`}
          />
          <button
            onClick={handleAdd}
            disabled={!newName}
            className={`px-6 rounded-xl font-bold ${t.primaryBtnText} shadow-md disabled:opacity-50 active:scale-95 transition-all ${t.primary}`}
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar pt-2">
        <div className="grid grid-cols-2 gap-3">
          {cats[tab].map((c) => (
            <div
              key={c.name}
              className={`flex items-center justify-between p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm hover:shadow-md transition-shadow group`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl drop-shadow-sm">{c.icon}</span>
                <span className="font-bold text-sm group-hover:text-indigo-500 transition-colors">
                  {c.name}
                </span>
              </div>
              <Trash2
                onClick={() => handleRemove(c.name)}
                className="w-5 h-5 text-stone-400 hover:text-red-500 cursor-pointer transition-colors"
              />
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={() => onSave(cats)}
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg ${t.primaryBtnText} shadow-lg mt-auto active:scale-95 transition-all hover:brightness-110 ${t.primary}`}
      >
        儲存分類設定
      </button>
    </div>
  );
});

export default CategoryForm;
