import React, { useState } from 'react';
import { ChevronLeft, Target, AlertTriangle } from 'lucide-react';

const CategoryBudgetModal = React.memo(
  ({ categories, categoryBudgets = {}, currentMonthExpCat = {}, onSave, onBack, t }) => {
    const [budgets, setBudgets] = useState(() => ({ ...(categoryBudgets || {}) }));
    const expenseCats = categories?.expense || [];

    const totalBudgeted = Object.values(budgets).reduce((s, v) => s + (Number(v) || 0), 0);

    const handleChange = (catName, val) => {
      const num = val === '' ? '' : Math.max(0, Number(val));
      setBudgets((prev) => {
        const next = { ...prev };
        if (num === '' || num === 0) delete next[catName];
        else next[catName] = num;
        return next;
      });
    };

    return (
      <div className="space-y-4 pb-8 pt-2">
        <button
          onClick={onBack}
          className={`text-sm font-bold ${t.textM} flex items-center gap-1.5 hover:text-indigo-500 transition-colors`}
        >
          <ChevronLeft className="w-4 h-4" /> 返回設定
        </button>

        <div className={`p-4 rounded-2xl border ${t.border} ${t.bg} flex justify-between items-center`}>
          <div>
            <p className={`text-xs font-bold ${t.textM}`}>已設定分類預算總和</p>
            <p className={`text-2xl font-black ${t.primaryText}`}>${totalBudgeted.toLocaleString()}</p>
          </div>
          <Target className={`w-8 h-8 ${t.primaryText} opacity-60`} />
        </div>

        <p className={`text-xs font-bold ${t.textM} px-1`}>
          💡 設定各分類每月上限（留空或填 0 代表不限制），超過 80% 時系統會在首頁自動顯示警示進度條。
        </p>

        <div className="space-y-3">
          {expenseCats.map((c) => {
            const limit = Number(budgets[c.name] || 0);
            const spent = Number(currentMonthExpCat[c.name] || 0);
            const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            const isOver = limit > 0 && spent > limit;
            const isWarn = limit > 0 && pct >= 80 && !isOver;

            return (
              <div
                key={c.name}
                className={`p-4 rounded-2xl border ${t.border} ${t.cardInner} shadow-sm space-y-2`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl shrink-0">{c.icon}</span>
                    <div className="min-w-0">
                      <p className={`font-extrabold text-sm ${t.text} truncate`}>{c.name}</p>
                      <p className={`text-[11px] font-bold ${t.textM}`}>
                        本月已花 ${spent.toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`flex items-center px-3 py-2 rounded-xl border ${t.border} ${t.bg} w-32 shrink-0`}
                  >
                    <span className={`text-xs font-bold ${t.textM} mr-1`}>$</span>
                    <input
                      type="number"
                      min="0"
                      placeholder="不限制"
                      value={budgets[c.name] ?? ''}
                      onChange={(e) => handleChange(c.name, e.target.value)}
                      className={`w-full bg-transparent text-right font-black text-sm outline-none ${t.text}`}
                    />
                  </div>
                </div>

                {limit > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span
                        className={
                          isOver ? 'text-rose-500 flex items-center gap-1' : isWarn ? 'text-amber-500' : t.textM
                        }
                      >
                        {isOver && <AlertTriangle className="w-3 h-3" />}
                        {isOver ? `超支 $${(spent - limit).toLocaleString()}` : `剩餘 $${(limit - spent).toLocaleString()}`}
                      </span>
                      <span className={isOver ? 'text-rose-500' : isWarn ? 'text-amber-500' : t.textM}>
                        {pct}%
                      </span>
                    </div>
                    <div className={`h-2 w-full ${t.bg} rounded-full overflow-hidden`}>
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          onClick={() => onSave(budgets)}
          className={`w-full py-4 rounded-[1.25rem] font-black text-base ${t.primaryBtnText} shadow-lg ${t.primary} active:scale-95 transition-all hover:brightness-110`}
        >
          儲存分類預算
        </button>
      </div>
    );
  }
);

export default CategoryBudgetModal;
