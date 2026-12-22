import React, { useState } from 'react';
import {
  Globe,
  Loader2,
  Plus,
  Trash2,
  List,
  Repeat,
  ArchiveRestore,
  Target,
  Database,
  RefreshCw
} from 'lucide-react';
import { DEFAULT_SETTINGS } from '../../config/constants';
import { ToggleSwitch } from '../common/UI';

const SettingsForm = React.memo(
  ({
    settings,
    onSave,
    onRecurring,
    onCategories,
    onCategoryBudgets,
    onBackup,
    onTrash,
    autoUpdate,
    t
  }) => {
    const [s, setS] = useState(() => ({
      ...DEFAULT_SETTINGS,
      ...settings
    }));
    const [newCurr, setNewCurr] = useState('');
    const [isFetchingRate, setIsFetchingRate] = useState(false);
    const isDark = Boolean(t.isDark);

    const handleAddCurrency = async () => {
      let targetCurrency = newCurr.trim().toUpperCase();
      if (!targetCurrency) return;
      const currencyMap = {
        日: 'JPY',
        JPY: 'JPY',
        韓: 'KRW',
        KRW: 'KRW',
        美: 'USD',
        USD: 'USD',
        歐: 'EUR',
        EUR: 'EUR',
        泰: 'THB',
        THB: 'THB',
        埃: 'EGP',
        EGP: 'EGP',
        港: 'HKD',
        英: 'GBP',
        澳: 'AUD',
        新: 'SGD',
        越: 'VND'
      };
      for (const [key, value] of Object.entries(currencyMap)) {
        if (targetCurrency.includes(key)) {
          targetCurrency = value;
          break;
        }
      }
      if ((s.travelCurrencies || []).some((c) => c.code === targetCurrency)) {
        setNewCurr('');
        return;
      }
      setIsFetchingRate(true);
      try {
        const res = await fetch(`https://open.er-api.com/v6/latest/${targetCurrency}`);
        const data = await res.json();
        if (data.result === 'success' && data.rates?.TWD) {
          setS((prev) => ({
            ...prev,
            travelCurrencies: [
              ...(prev.travelCurrencies || []),
              { code: targetCurrency, rate: Number(data.rates.TWD.toFixed(4)) }
            ]
          }));
          setNewCurr('');
        } else {
          alert('找不到該幣別，請輸入標準三碼（如 JPY、USD）');
        }
      } catch {
        alert('取得即時匯率失敗，請檢查網路連線');
      } finally {
        setIsFetchingRate(false);
      }
    };

    const handleRemoveCurrency = (code) =>
      setS((prev) => ({
        ...prev,
        travelCurrencies: (prev.travelCurrencies || []).filter((x) => x.code !== code)
      }));

    return (
      <div className="space-y-4 pb-12 pt-2">
        {/* 群組 1：系統與預算核心 */}
        <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm overflow-hidden flex flex-col`}>
          <div className={`px-4 py-3 flex justify-between items-center border-b ${t.border}`}>
            <span className={`font-bold text-sm ${t.text}`}>系統字體大小</span>
            <div className={`flex p-0.5 rounded-lg border ${t.border} ${t.bg} shadow-inner`}>
              {['sm:小', 'md:標準', 'lg:大'].map((size) => {
                const [k, l] = size.split(':');
                return (
                  <button
                    key={k}
                    onClick={() => setS({ ...s, uiFontSize: k })}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                      s.uiFontSize === k ? `${t.cardInner} shadow-sm ${t.primaryText}` : t.textM
                    }`}
                  >
                    {l}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`px-4 py-3 flex justify-between items-center border-b ${t.border}`}>
            <span className={`font-bold text-sm ${t.text}`}>家庭總預算</span>
            <div className="flex items-center gap-1">
              <span className={`font-bold text-sm ${t.textM}`}>$</span>
              <input
                type="number"
                value={s.monthlyBudget}
                onChange={(e) => setS({ ...s, monthlyBudget: Number(e.target.value) })}
                className={`w-24 text-right bg-transparent font-black text-base outline-none ${t.primaryText}`}
              />
            </div>
          </div>

          <div className="px-4 py-3 flex justify-between items-center">
            <span className={`font-bold text-sm ${t.text}`}>預算結轉機制</span>
            <ToggleSwitch
              checked={s.enableRollover}
              onChange={(val) => setS({ ...s, enableRollover: val })}
              isDark={isDark}
              activeClass="bg-emerald-500"
            />
          </div>
        </div>

        {/* 群組 2：旅行模式 */}
        <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm overflow-hidden flex flex-col transition-all`}>
          <div className="px-4 py-3 flex justify-between items-center">
            <span
              className={`font-bold text-sm flex items-center gap-2 ${
                s.travelMode ? 'text-[#0EA5E9]' : t.text
              }`}
            >
              <Globe className="w-4 h-4" /> 多點旅行模式
            </span>
            <ToggleSwitch
              checked={s.travelMode}
              onChange={(val) => setS({ ...s, travelMode: val })}
              isDark={isDark}
              activeClass="bg-[#0EA5E9]"
            />
          </div>
          {s.travelMode && (
            <div className="px-4 pb-4 pt-1 bg-black/5 dark:bg-white/5 space-y-3">
              <div className="flex gap-2">
                <input
                  type="date"
                  value={s.travelStartDate || ''}
                  onChange={(e) => setS({ ...s, travelStartDate: e.target.value })}
                  className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`}
                />
                <span className={`self-center text-xs font-bold ${t.textM}`}>至</span>
                <input
                  type="date"
                  value={s.travelEndDate || ''}
                  onChange={(e) => setS({ ...s, travelEndDate: e.target.value })}
                  className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`}
                />
              </div>
              <div className="flex gap-2">
                <input
                  value={newCurr}
                  onChange={(e) => setNewCurr(e.target.value)}
                  className={`flex-1 p-2 rounded-lg text-xs font-bold border ${t.border} bg-transparent outline-none`}
                  placeholder="輸入國家或幣別 (如 JPY, USD)..."
                />
                <button
                  onClick={handleAddCurrency}
                  disabled={!newCurr || isFetchingRate}
                  className="px-3 rounded-lg text-xs font-bold text-white bg-[#0EA5E9] active:scale-95 transition-all"
                >
                  {isFetchingRate ? <Loader2 className="animate-spin w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
              </div>
              {(s.travelCurrencies || []).map((c) => (
                <div
                  key={c.code}
                  className={`flex justify-between items-center p-2 rounded-lg border ${t.border} ${t.cardInner} shadow-sm`}
                >
                  <span className={`font-bold text-xs ${t.text} w-16 truncate`}>{c.code}</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={c.rate}
                    onChange={(e) =>
                      setS({
                        ...s,
                        travelCurrencies: s.travelCurrencies.map((x) =>
                          x.code === c.code ? { ...x, rate: Number(e.target.value) } : x
                        )
                      })
                    }
                    className={`w-20 bg-transparent text-xs font-bold text-center border-b ${t.border} outline-none text-[#0EA5E9]`}
                  />
                  <Trash2
                    onClick={() => handleRemoveCurrency(c.code)}
                    className="w-3.5 h-3.5 text-stone-400 hover:text-red-500 cursor-pointer"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 群組 3：推播防護網 (升級：可自訂大額門檻與提前提醒天數) */}
        <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm overflow-hidden flex flex-col`}>
          <div className={`px-4 py-3 flex justify-between items-center border-b ${t.border}`}>
            <div className="flex items-center gap-2">
              <span className={`font-bold text-sm ${t.text}`}>大額消費防護</span>
              <div className={`flex items-center px-2 py-0.5 rounded-lg border ${t.border} ${t.bg}`}>
                <span className={`text-xs font-bold ${t.textM}`}>$</span>
                <input
                  type="number"
                  value={s.largeExpenseThreshold}
                  onChange={(e) => setS({ ...s, largeExpenseThreshold: Number(e.target.value) })}
                  className="w-16 text-right bg-transparent font-black text-xs text-rose-500 outline-none"
                />
              </div>
            </div>
            <ToggleSwitch
              checked={s.notifyLargeExpense}
              onChange={(val) => setS({ ...s, notifyLargeExpense: val })}
              isDark={isDark}
              activeClass="bg-rose-500"
            />
          </div>
          <div className={`px-4 py-3 flex justify-between items-center border-b ${t.border}`}>
            <span className={`font-bold text-sm ${t.text}`}>帳單與存錢到期提醒</span>
            <ToggleSwitch
              checked={s.notifyBillDue}
              onChange={(val) => setS({ ...s, notifyBillDue: val, notifyEvents: val })}
              isDark={isDark}
              activeClass="bg-indigo-500"
            />
          </div>
          <div className="px-4 py-3 flex justify-between items-center">
            <span className={`font-bold text-sm ${t.text}`}>提前提醒天數</span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="1"
                max="14"
                value={s.notifyAdvanceDays || 3}
                onChange={(e) => setS({ ...s, notifyAdvanceDays: Math.max(1, Number(e.target.value)) })}
                className={`w-12 text-center py-1 rounded-lg border ${t.border} ${t.bg} font-black text-sm outline-none`}
              />
              <span className={`text-xs font-bold ${t.textM}`}>天前</span>
            </div>
          </div>
        </div>

        {/* 快捷管理按鈕區 (升級為 5 大功能) */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
          <button
            onClick={onCategories}
            className={`py-3 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex flex-col items-center gap-1 shadow-sm active:scale-95 hover:shadow-md transition-all`}
          >
            <List className="w-5 h-5 text-indigo-500" /> 分類
          </button>
          <button
            onClick={onCategoryBudgets}
            className={`py-3 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex flex-col items-center gap-1 shadow-sm active:scale-95 hover:shadow-md transition-all`}
          >
            <Target className="w-5 h-5 text-rose-500" /> 分類預算
          </button>
          <button
            onClick={onRecurring}
            className={`py-3 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex flex-col items-center gap-1 shadow-sm active:scale-95 hover:shadow-md transition-all`}
          >
            <Repeat className="w-5 h-5 text-emerald-500" /> 週期
          </button>
          <button
            onClick={onBackup}
            className={`py-3 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex flex-col items-center gap-1 shadow-sm active:scale-95 hover:shadow-md transition-all`}
          >
            <Database className="w-5 h-5 text-sky-500" /> 備份匯入
          </button>
          <button
            onClick={onTrash}
            className={`py-3 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex flex-col items-center gap-1 shadow-sm active:scale-95 hover:shadow-md transition-all`}
          >
            <ArchiveRestore className="w-5 h-5 text-amber-500" /> 垃圾桶
          </button>
        </div>

        {/* 系統版本與自動更新狀態 */}
        {autoUpdate && (
          <div className={`rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm p-4 space-y-3`}>
            <div className="flex justify-between items-center">
              <div>
                <p className={`font-bold text-sm ${t.text} flex items-center gap-1.5`}>
                  <RefreshCw className={`w-4 h-4 text-sky-500 ${autoUpdate.isChecking ? 'animate-spin' : ''}`} />
                  系統自動更新
                </p>
                <p className={`text-[11px] font-bold ${t.textM} mt-0.5`}>
                  目前版本：{autoUpdate.currentBuildId}
                  {autoUpdate.lastCheckedAt
                    ? ` · 上次檢查 ${autoUpdate.lastCheckedAt.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                </p>
              </div>
              {autoUpdate.hasPendingUpdate && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-500">
                  有新版本
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={autoUpdate.isChecking}
                onClick={() => autoUpdate.checkForUpdates({ manual: true })}
                className={`py-2.5 rounded-xl border ${t.border} ${t.bg} font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all disabled:opacity-50`}
              >
                {autoUpdate.isChecking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-sky-500" />
                )}
                檢查更新
              </button>
              <button
                type="button"
                onClick={() => autoUpdate.applyUpdate()}
                className="py-2.5 rounded-xl bg-sky-500/10 text-sky-500 border border-sky-500/20 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all hover:bg-sky-500/20"
              >
                {autoUpdate.hasPendingUpdate ? '立即套用新版' : '強制清除快取更新'}
              </button>
            </div>
          </div>
        )}

        <button
          onClick={() => onSave(s)}
          className={`w-full py-4 rounded-[1.25rem] font-black text-base ${t.primaryBtnText} shadow-md ${t.primary} active:scale-95 transition-all hover:brightness-110`}
        >
          儲存設定
        </button>
      </div>
    );
  }
);

export default SettingsForm;
