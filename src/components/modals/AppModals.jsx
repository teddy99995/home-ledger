import React, { useState, useMemo, useRef, useEffect, Suspense, lazy } from 'react';
import {
  X,
  Trash2,
  ChevronLeft,
  Coins,
  Settings,
  Barcode,
  Bell,
  Tag,
  ArchiveRestore,
  List,
  Target,
  Database,
  Globe,
  CreditCard,
  Banknote
} from 'lucide-react';
import {
  getLocalYYYYMM,
  getLocalYYYYMMDD,
  getLocalHHmm,
  resolveEffectiveTravelCurrencies
} from '../../utils/formatters';
import { hapticTap } from '../../utils/haptics';
import {
  getCol,
  getDocRef,
  addDoc,
  serverTimestamp,
  deleteDoc,
  updateDoc,
  setDoc
} from '../../services/firebase';
import { ToggleSwitch, ViewLoadingFallback, EmptyState } from '../common/UI';
import TxForm from '../forms/TxForm';

const AIForm = lazy(() => import('../forms/AIForm'));
const SettingsForm = lazy(() => import('../forms/SettingsForm'));
const CategoryBudgetModal = lazy(() => import('../forms/CategoryBudgetModal'));
const BackupRestoreModal = lazy(() => import('../forms/BackupRestoreModal'));
const MonthlySummaryCardModal = lazy(() => import('../forms/MonthlySummaryCardModal'));
const CategoryForm = lazy(() => import('../forms/CategoryForm'));
const DatePickerModal = lazy(() => import('../forms/DatePickerModal'));
const BarcodeForm = lazy(() => import('../forms/BarcodeForm'));
const RecurringForm = lazy(() => import('../forms/RecurringForm'));
const AccountForm = lazy(() => import('../forms/AccountForm'));
const BillForm = lazy(() => import('../forms/BillForm'));
const SavingForm = lazy(() => import('../forms/SavingForm'));
const NoteForm = lazy(() => import('../forms/NoteForm'));
const EventForm = lazy(() => import('../forms/EventForm'));
const GoalForm = lazy(() => import('../forms/GoalForm'));
const FundForm = lazy(() => import('../forms/GoalForm').then((m) => ({ default: m.FundForm })));
const FxCalcModal = lazy(() => import('../forms/FxCalcModal'));
const FxReserveModal = lazy(() => import('../forms/FxReserveModal'));
const CardSettleModal = lazy(() => import('../forms/CardSettleModal'));
const CashWithdrawModal = lazy(() => import('../forms/CashWithdrawModal'));

const getModalTitle = (ui) => {
  switch (ui.modal) {
    case 'tx':
      return ui.selectedTx?.id ? '修改紀錄' : '新增紀錄';
    case 'ai':
      return 'AI 語音與智慧記帳';
    case 'summary_card':
      return '家庭財務小結分享卡';
    case 'date':
      return '選擇年份與月份';
    case 'fx_calc':
      return '外匯計算機';
    case 'fx_reserve':
      if (ui.selectedItem?.mode === 'swap') return '外幣互換';
      return ui.selectedItem?.code ? '外幣儲備管理' : '新增外幣儲備';
    case 'card_settle':
      return '結清信用卡帳單';
    case 'cash_withdraw':
      return '提領現金';
    case 'saving':
      return '新增存錢計畫';
    case 'bill':
      return ui.selectedItem ? '修改固定帳單' : '新增固定帳單';
    case 'account':
      if (ui.selectedItem?.id) return '修改帳戶';
      return ui.selectedItem?.isCredit ? '新增信用卡' : '新增帳戶';
    case 'note':
      return ui.selectedItem ? '編輯記事' : '新增記事';
    case 'event':
      return '新增重要日子';
    case 'goal':
      return '新增夢想目標';
    case 'fund':
      return '存入夢想資金';
    case 'tags':
      return '標籤篩選與管理';
    case 'recurring':
      return '週期性自動記帳';
    case 'settings':
      return '設定與管理';
    case 'barcode':
      return '發票載具';
    case 'notify':
      return '推播與通知';
    case 'categories':
      return '自訂分類管理';
    case 'category_budgets':
      return '分類預算上限';
    case 'backup':
      return '資料備份與匯入';
    case 'trash':
      return '垃圾桶與還原';
    default:
      return '選單';
  }
};

const AppModals = React.memo(
  ({
    ui,
    updateUi,
    user,
    data,
    settings,
    stats,
    autoUpdate,
    doAction,
    confirmDel,
    confirmFlow,
    promptAction,
    onSoftDeleteTx,
    showToast,
    handleTxSave,
    handleBatchAiSave,
    handleOpenTx,
    handleAddGlobalTag,
    handleDeleteGlobalTag,
    handleOneClickPay,
    handleOneClickSaving,
    handleSettleCreditCard,
    handleCashWithdraw,
    handleSaveFxReserve,
    handleLogFxExchangeTwd,
    handleDeleteFxReserve,
    handleSwapFxReserve,
    handleDeleteFxSwapGroup,
    handleRenameCategoryData,
    handleRestoreTrashTx,
    handleRestoreJSON,
    handleImportCSV,
    setDismissedAlerts,
    t
  }) => {
    const [newGlobalTag, setNewGlobalTag] = useState('');
    const [dragY, setDragY] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const dragStartRef = useRef({ y: 0, time: 0, active: false });

    useEffect(() => {
      setDragY(0);
      setIsDragging(false);
      dragStartRef.current.active = false;
    }, [ui.modal]);

    const effectiveTravelCurrencies = useMemo(
      () =>
        ui.modal === 'fx_calc'
          ? resolveEffectiveTravelCurrencies(settings, data.fxReserves, data.tx)
          : [],
      [ui.modal, settings, data.fxReserves, data.tx]
    );

    if (!ui.modal) return null;

    const handleDragStart = (clientY) => {
      dragStartRef.current = { y: clientY, time: Date.now(), active: true };
      setIsDragging(true);
    };

    const handleDragMove = (clientY) => {
      if (!dragStartRef.current.active) return;
      const delta = clientY - dragStartRef.current.y;
      if (delta <= 0) {
        setDragY(Math.max(-14, delta * 0.15));
      } else {
        setDragY(delta);
      }
    };

    const handleDragEnd = () => {
      if (!dragStartRef.current.active) return;
      dragStartRef.current.active = false;
      setIsDragging(false);
      const elapsed = Math.max(1, Date.now() - dragStartRef.current.time);
      const velocity = dragY / elapsed;
      if (dragY > 110 || (dragY > 45 && velocity > 0.45)) {
        hapticTap();
        setDragY(0);
        updateUi({ modal: null, selectedTx: null });
      } else {
        setDragY(0);
      }
    };

    const backdropAlpha = dragY > 0 ? Math.max(0.15, 0.55 * (1 - dragY / 420)) : 0.55;

    const {
      activeAccounts,
      mTx,
      hStats,
      tStats,
      prevMonthStats,
      chartData,
      accBal,
      selectedAccountName,
      settlement,
      activeAlerts
    } = stats;

    return (
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) updateUi({ modal: null, selectedTx: null });
        }}
        style={{ backgroundColor: `rgba(0, 0, 0, ${backdropAlpha.toFixed(3)})` }}
        className="fixed inset-0 z-[50] flex items-end sm:items-center justify-center backdrop-blur-sm animate-in fade-in duration-300"
      >
        <div
          style={{
            boxShadow: ui.isDark
              ? '0 1px 0 rgba(255,255,255,0.08) inset, 0 -20px 60px -15px rgba(0,0,0,0.6)'
              : '0 1px 0 rgba(255,255,255,0.9) inset, 0 -20px 55px -15px rgba(32,26,20,0.28)',
            transform: dragY !== 0 ? `translateY(${dragY}px)` : undefined,
            transition: isDragging
              ? 'none'
              : 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
          }}
          className={`hl-sheet w-full max-w-md md:max-w-xl ${t.cardInner} rounded-t-[2rem] sm:rounded-[2rem] flex flex-col overflow-hidden mt-10 sm:mt-0 h-[92vh] sm:h-auto sm:max-h-[92vh] border ${t.border}`}
        >
          <div
            onPointerDown={(e) => {
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              handleDragStart(e.clientY);
            }}
            onPointerMove={(e) => {
              if (dragStartRef.current.active) handleDragMove(e.clientY);
            }}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            style={{
              backgroundImage: `radial-gradient(ellipse 70% 100% at 50% 0%, ${t.accentHex}${ui.isDark ? '1F' : '16'}, transparent 75%)`
            }}
            className="touch-none select-none cursor-grab active:cursor-grabbing shrink-0 relative border-b border-dashed border-transparent"
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <div
                className={`h-1.5 rounded-full transition-all ${
                  isDragging
                    ? 'w-14 opacity-90'
                    : 'w-10 opacity-70'
                } ${ui.isDark ? 'bg-white/25' : 'bg-stone-300'}`}
              />
            </div>
            <div className="flex justify-between items-center px-6 pt-2.5 sm:pt-3.5 pb-4">
              <h3 className="font-black text-xl sm:text-2xl flex items-center gap-2.5 tracking-tight">
                {['settings', 'barcode', 'notify', 'categories', 'category_budgets', 'backup', 'trash', 'saving', 'fx_reserve', 'card_settle', 'cash_withdraw'].includes(ui.modal) && (
                  <span
                    className={`w-9 h-9 rounded-xl ${t.bg} border ${t.border} flex items-center justify-center shrink-0 shadow-sm`}
                  >
                    {ui.modal === 'settings' && <Settings className={`w-5 h-5 ${t.textM}`} />}
                    {ui.modal === 'barcode' && <Barcode className={`w-5 h-5 ${t.textM}`} />}
                    {ui.modal === 'notify' && <Bell className={`w-5 h-5 ${t.textM}`} />}
                    {ui.modal === 'categories' && <List className={`w-5 h-5 ${t.textM}`} />}
                    {ui.modal === 'category_budgets' && <Target className="w-5 h-5 text-rose-500" />}
                    {ui.modal === 'backup' && <Database className="w-5 h-5 text-sky-500" />}
                    {ui.modal === 'trash' && <ArchiveRestore className={`w-5 h-5 ${t.textM}`} />}
                    {ui.modal === 'saving' && <Coins className={`w-5 h-5 ${t.textM}`} />}
                    {ui.modal === 'fx_reserve' && <Globe className="w-5 h-5 text-[#0EA5E9]" />}
                    {ui.modal === 'card_settle' && <CreditCard className={`w-5 h-5 ${t.primaryText}`} />}
                    {ui.modal === 'cash_withdraw' && <Banknote className="w-5 h-5 text-emerald-500" />}
                  </span>
                )}
                {getModalTitle(ui)}
              </h3>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => updateUi({ modal: null, selectedTx: null })}
                aria-label="關閉"
                className={`hl-icon-btn p-2 border ${t.border} rounded-full active:scale-90 transition-all hover:text-rose-500 hover:rotate-90 duration-200`}
              >
                <X className={`w-5 h-5 ${t.textM}`} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col">
            {ui.modal === 'tx' ? (
              <TxForm
                accounts={activeAccounts}
                cats={data.categories}
                tags={data.tags}
                initialData={ui.selectedTx}
                templates={data.templates}
                settings={settings}
                allTxs={data.tx}
                fxReserves={data.fxReserves || []}
                allowContinue={true}
                confirmFlow={confirmFlow}
                promptAction={promptAction}
                onAI={() => updateUi({ modal: 'ai' })}
                onAddTag={handleAddGlobalTag}
                onSaveTemplate={async (tpl) => {
                  try {
                    await addDoc(getCol('shared_templates'), { ...tpl, createdAt: serverTimestamp() });
                    showToast('範本已儲存');
                  } catch (e) {
                    showToast(`儲存範本失敗: ${e.message}`, 'error');
                  }
                }}
                onDeleteTemplate={(id) =>
                  confirmFlow('確定要刪除這個範本嗎？', async () => {
                    try {
                      await deleteDoc(getDocRef('shared_templates', id));
                      showToast('範本已刪除');
                    } catch (e) {
                      showToast(`刪除範本失敗: ${e.message}`, 'error');
                    }
                  }, { confirmText: '刪除範本', tone: 'danger' })
                }
                onSave={handleTxSave}
                onDeleteTx={(id) =>
                  confirmFlow(
                    '確定要刪除這筆紀錄嗎？\n(將移至垃圾桶保留 15 天)',
                    () => onSoftDeleteTx(id),
                    { confirmText: '移至垃圾桶', tone: 'danger' }
                  )
                }
                showToast={showToast}
                t={t}
                ui={ui}
                mTx={mTx}
              />
            ) : (
              <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-safe hide-scrollbar">
                <Suspense fallback={<ViewLoadingFallback t={t} />}>
                  {ui.modal === 'ai' && (
                    <AIForm
                      cats={data.categories}
                      accounts={activeAccounts}
                      onBack={() => updateUi({ modal: 'tx' })}
                      onSave={handleTxSave}
                      onBatchSave={handleBatchAiSave}
                      showToast={showToast}
                      t={t}
                    />
                  )}
                  {ui.modal === 'summary_card' && (
                    <MonthlySummaryCardModal
                      periodLabel={
                        ui.statsView === 'year'
                          ? `${ui.date.getFullYear()}年 全年度`
                          : ui.statsView === 'custom'
                            ? `${ui.dateRange.start || '起'} ~ ${ui.dateRange.end || '迄'}`
                            : `${ui.date.getFullYear()}年${ui.date.getMonth() + 1}月`
                      }
                      scopeLabel={selectedAccountName}
                      tStats={tStats}
                      prevStats={ui.statsView === 'month' ? prevMonthStats : null}
                      chartData={chartData}
                      settlement={settlement}
                      showToast={showToast}
                      t={t}
                    />
                  )}
                  {ui.modal === 'date' && (
                    <DatePickerModal
                      currentDate={ui.date}
                      onSelect={(d) => updateUi({ date: d, modal: null })}
                      t={t}
                    />
                  )}
                  {ui.modal === 'fx_calc' && (
                    <FxCalcModal
                      currencies={effectiveTravelCurrencies}
                      onQuickLog={({ currency, amount }) =>
                        updateUi({
                          modal: 'tx',
                          selectedTx: {
                            type: 'expense',
                            amount: String(amount),
                            _prefillCurrency: currency
                          }
                        })
                      }
                      t={t}
                    />
                  )}
                  {ui.modal === 'fx_reserve' && (
                    <FxReserveModal
                      reserve={
                        ui.selectedItem?.code
                          ? (data.fxReserves || []).find((r) => (r.code || r.id) === ui.selectedItem.code) || null
                          : null
                      }
                      allReserves={data.fxReserves || []}
                      allTxs={data.tx || []}
                      accounts={activeAccounts}
                      onSelectReserve={(code) => updateUi({ selectedItem: code ? { code } : null })}
                      onSaveReserve={handleSaveFxReserve}
                      onLogFxExchangeTwd={handleLogFxExchangeTwd}
                      onDeleteReserve={handleDeleteFxReserve}
                      onSwapFxReserve={handleSwapFxReserve}
                      onDeleteFxSwapGroup={handleDeleteFxSwapGroup}
                      initialMode={ui.selectedItem?.mode || null}
                      initialSwapFrom={ui.selectedItem?.fromCode || ''}
                      initialSwapTo={ui.selectedItem?.toCode || ''}
                      confirmFlow={confirmFlow}
                      showToast={showToast}
                      t={t}
                      ui={ui}
                    />
                  )}
                  {ui.modal === 'settings' && (
                    <SettingsForm
                      settings={settings}
                      fxReserves={data.fxReserves || []}
                      allTxs={data.tx || []}
                      onOpenFxReserve={(code) =>
                        updateUi({ modal: 'fx_reserve', selectedItem: code ? { code } : null })
                      }
                      onSave={(s) =>
                        doAction(
                          () => setDoc(getDocRef('shared_settings', 'main'), s, { merge: true }),
                          '設定已儲存'
                        )
                      }
                      onRecurring={() => updateUi({ modal: 'recurring' })}
                      onCategories={() => updateUi({ modal: 'categories' })}
                      onCategoryBudgets={() => updateUi({ modal: 'category_budgets' })}
                      onBackup={() => updateUi({ modal: 'backup' })}
                      onTrash={() => updateUi({ modal: 'trash' })}
                      onPreviewTheme={(palette) => updateUi({ previewThemePalette: palette })}
                      onPreviewFontSize={(size) => updateUi({ previewFontSize: size })}
                      showToast={showToast}
                      autoUpdate={autoUpdate}
                      t={t}
                    />
                  )}
                  {ui.modal === 'category_budgets' && (
                    <CategoryBudgetModal
                      categories={data.categories}
                      categoryBudgets={settings.categoryBudgets}
                      currentMonthExpCat={hStats.expCat}
                      onSave={(categoryBudgets) =>
                        doAction(
                          () =>
                            setDoc(
                              getDocRef('shared_settings', 'main'),
                              { categoryBudgets },
                              { merge: true }
                            ),
                          '分類預算已儲存'
                        )
                      }
                      onBack={() => updateUi({ modal: 'settings' })}
                      t={t}
                    />
                  )}
                  {ui.modal === 'backup' && (
                    <BackupRestoreModal
                      data={data}
                      settings={settings}
                      onRestoreJSON={handleRestoreJSON}
                      onImportCSV={handleImportCSV}
                      onBack={() => updateUi({ modal: 'settings' })}
                      showToast={showToast}
                      t={t}
                    />
                  )}
                  {ui.modal === 'trash' && (
                    <div className="space-y-4 pb-8 pt-2">
                      <button
                        onClick={() => updateUi({ modal: 'settings' })}
                        className={`text-sm font-bold ${t.textM} mb-2 flex items-center gap-1.5 hover:text-indigo-500 transition-colors`}
                      >
                        <ChevronLeft className="w-4 h-4" /> 返回設定
                      </button>
                      <p className={`text-xs font-bold ${t.textM} mb-4 bg-black/5 dark:bg-white/5 p-3 rounded-xl`}>
                        💡 垃圾桶內的紀錄會保留 15 天，系統將自動永久清除過期資料。
                      </p>
                      {data.trash && data.trash.length === 0 ? (
                        <EmptyState
                          icon="🗑️"
                          title="垃圾桶目前是空的"
                          description="刪除的紀錄會在此安全保留 15 天，隨時可以復原"
                          t={t}
                          compact
                        />
                      ) : (
                        data.trash?.map((tx) => (
                          <div
                            key={tx.id}
                            className={`p-4 rounded-2xl border ${t.border} ${t.bg} shadow-sm flex items-center justify-between`}
                          >
                            <div className="truncate pr-4">
                              <p className={`font-bold text-base truncate ${t.text}`}>
                                {tx.type === 'transfer' ? '🔁 轉帳' : tx.category}{' '}
                                <span className={`hl-num text-xs ${t.textM} ml-1`}>${Number(tx.amount || 0).toLocaleString()}</span>
                              </p>
                              <p className={`text-xs font-bold ${t.textM} truncate mt-1`}>
                                {tx.date} {tx.note && `· ${tx.note}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => handleRestoreTrashTx(tx)}
                                className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 hover:bg-emerald-100 active:scale-95 transition-all"
                                title="復原"
                              >
                                <ArchiveRestore className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() =>
                                  confirmDel('確定要永久刪除這筆紀錄嗎？(無法復原)', () =>
                                    deleteDoc(getDocRef('shared_ledger', tx.id))
                                  )
                                }
                                className="p-2 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-500 hover:bg-red-100 active:scale-95 transition-all"
                                title="永久刪除"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                  {ui.modal === 'categories' && (
                    <CategoryForm
                      categories={data.categories}
                      allTxs={data.tx}
                      categoryBudgets={settings.categoryBudgets}
                      confirmFlow={confirmFlow}
                      onSave={(cats) => setDoc(getDocRef('shared_settings', 'categories'), cats)}
                      onRenameCategoryData={handleRenameCategoryData}
                      onBack={() => updateUi({ modal: 'settings' })}
                      showToast={showToast}
                      t={t}
                    />
                  )}
                  {ui.modal === 'recurring' && (
                    <RecurringForm
                      rules={data.recurringRules}
                      accounts={activeAccounts}
                      cats={data.categories}
                      onSave={(r) =>
                        doAction(() => addDoc(getCol('recurring_rules'), r), '自動記帳規則已建立')
                      }
                      onUpdate={(id, payload) =>
                        doAction(() => updateDoc(getDocRef('recurring_rules', id), payload), '規則已更新')
                      }
                      onTogglePause={(id, isPaused) =>
                        updateDoc(getDocRef('recurring_rules', id), { isPaused }).then(() =>
                          showToast(isPaused ? '已暫停自動記帳規則' : '已恢復自動記帳規則')
                        )
                      }
                      onDelete={(id) =>
                        confirmDel('刪除此規則？', () => deleteDoc(getDocRef('recurring_rules', id)))
                      }
                      onBack={() => updateUi({ modal: 'settings' })}
                      showToast={showToast}
                      t={t}
                      ui={ui}
                    />
                  )}
                  {ui.modal === 'barcode' && (
                    <BarcodeForm
                      codes={{ h: settings.husbandBarcode, w: settings.wifeBarcode }}
                      onSave={(h, w) =>
                        doAction(
                          () =>
                            setDoc(
                              getDocRef('shared_settings', 'main'),
                              { husbandBarcode: h, wifeBarcode: w },
                              { merge: true }
                            ),
                          '載具已儲存'
                        )
                      }
                      t={t}
                    />
                  )}
                  {ui.modal === 'notify' && (
                    <div className="space-y-4 pb-8">
                      {activeAlerts.length === 0 ? (
                        <div className={`flex flex-col items-center justify-center py-16 text-center ${t.textM}`}>
                          <Bell className="w-16 h-16 mb-4 opacity-50" />
                          <span className="font-bold text-lg">目前沒有任何新通知 🎉</span>
                        </div>
                      ) : (
                        activeAlerts.map((a) => (
                          <div
                            key={a.id}
                            onClick={() => {
                              if (a.tx) return handleOpenTx(a.tx);
                              if (a.targetTab)
                                updateUi({
                                  tab: a.targetTab,
                                  subTab: a.targetSubTab || ui.subTab,
                                  walletTab: a.targetWalletTab || ui.walletTab,
                                  modal: null
                                });
                            }}
                            className={`flex items-start gap-4 p-5 rounded-3xl border ${t.border} ${t.bg} relative shadow-sm transition-all hover:shadow-md cursor-pointer`}
                          >
                            <div className={`w-14 h-14 rounded-full ${t.cardInner} flex items-center justify-center text-3xl shadow-inner shrink-0`}>
                              {a.icon}
                            </div>
                            <div className="flex-1 pr-6">
                              <h4 className="font-extrabold text-lg mb-1">{a.title}</h4>
                              <p className={`text-sm font-bold ${t.textM}`}>{a.desc}</p>
                              {a.action === 'do_bill' && a.bill && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOneClickPay(a.bill);
                                  }}
                                  className={`mt-3 w-full py-2 rounded-xl font-bold active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5 border ${
                                    a.bill.kind === 'transfer'
                                      ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:bg-sky-500/20 border-sky-500/20'
                                      : 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border-rose-500/20'
                                  }`}
                                >
                                  {a.bill.kind === 'transfer' ? '🔁 一鍵轉帳並寫入帳本' : '🧾 一鍵繳費並寫入帳本'}
                                </button>
                              )}
                              {a.action === 'do_saving' && a.saving && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOneClickSaving(a.saving);
                                  }}
                                  className="mt-3 w-full py-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl font-bold hover:bg-emerald-500/20 active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5 border border-emerald-500/20"
                                >
                                  💰 一鍵執行並標記已存
                                </button>
                              )}
                              {a.action === 'do_card_settle' && a.card && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateUi({
                                      modal: 'card_settle',
                                      selectedItem: { card: a.card, summary: a.summary }
                                    });
                                  }}
                                  className={`mt-3 w-full py-2 rounded-xl font-bold active:scale-95 transition-all text-sm flex items-center justify-center gap-1.5 hl-accent-pill ${t.primaryText}`}
                                >
                                  💳 立即結清本期帳單
                                </button>
                              )}
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDismissedAlerts((prev) => [...prev, a.id]);
                              }}
                              className="absolute top-5 right-5 text-stone-400 hover:text-rose-500 active:scale-95 transition-colors"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                  {ui.modal === 'card_settle' && (
                    <CardSettleModal
                      card={ui.selectedItem?.card || null}
                      summary={ui.selectedItem?.summary || null}
                      currentBalance={
                        ui.selectedItem?.card ? accBal[ui.selectedItem.card.id] || 0 : 0
                      }
                      accounts={activeAccounts}
                      onSettle={handleSettleCreditCard}
                      showToast={showToast}
                      t={t}
                    />
                  )}
                  {ui.modal === 'cash_withdraw' && (
                    <CashWithdrawModal
                      accounts={activeAccounts}
                      accBal={accBal}
                      initialFromAccountId={ui.selectedItem?.fromAccountId || ''}
                      onWithdraw={handleCashWithdraw}
                      showToast={showToast}
                      t={t}
                    />
                  )}
                  {ui.modal === 'account' && (
                    <AccountForm
                      initialData={ui.selectedItem}
                      currentBalance={ui.selectedItem ? accBal[ui.selectedItem.id] || 0 : 0}
                      accounts={activeAccounts}
                      onSave={(d) => {
                        const { id, targetBalance, ...payload } = d;
                        if (id) {
                          const curBal = accBal[id] || 0;
                          const diff =
                            targetBalance !== null && targetBalance !== undefined
                              ? targetBalance - curBal
                              : 0;
                          doAction(async () => {
                            await updateDoc(getDocRef('shared_accounts', id), payload);
                            if (Math.abs(diff) > 0) {
                              const today = new Date();
                              await addDoc(getCol('shared_ledger'), {
                                type: diff > 0 ? 'income' : 'expense',
                                category: '其他',
                                accountId: id,
                                amount: Math.abs(diff),
                                note: '餘額校正',
                                date: getLocalYYYYMMDD(today),
                                month: getLocalYYYYMM(today),
                                recordTime: getLocalHHmm(today),
                                payer: payload.type || 'joint',
                                split: 'none',
                                tags: ['餘額校正'],
                                createdAt: serverTimestamp(),
                                createdBy: user ? user.uid : 'unknown'
                              });
                            }
                          }, diff !== 0 ? '帳戶已修改並完成餘額校正' : '帳戶已修改');
                        } else {
                          doAction(
                            () =>
                              addDoc(getCol('shared_accounts'), {
                                ...payload,
                                createdAt: serverTimestamp(),
                                isArchived: false
                              }),
                            '帳戶已建立'
                          );
                        }
                      }}
                      t={t}
                    />
                  )}
                  {ui.modal === 'bill' && (
                    <BillForm
                      accounts={activeAccounts}
                      initialData={ui.selectedItem}
                      onSave={(d) => {
                        const { id, ...payload } = d;
                        if (id) doAction(() => updateDoc(getDocRef('shared_bills', id), payload), '帳單已修改');
                        else
                          doAction(
                            () =>
                              addDoc(getCol('shared_bills'), {
                                ...payload,
                                isPaid: false,
                                createdAt: serverTimestamp()
                              }),
                            '帳單建立'
                          );
                      }}
                      t={t}
                    />
                  )}
                  {ui.modal === 'saving' && (
                    <SavingForm
                      accounts={activeAccounts}
                      onSave={(d) =>
                        doAction(
                          () =>
                            addDoc(getCol('shared_savings'), {
                              ...d,
                              isSaved: false,
                              createdAt: serverTimestamp()
                            }),
                          '存錢計畫建立'
                        )
                      }
                      t={t}
                    />
                  )}
                  {ui.modal === 'note' && (
                    <NoteForm
                      data={ui.selectedItem}
                      onSave={(d) => {
                        const { id, ...payload } = d;
                        payload.updatedAt = serverTimestamp();
                        Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);
                        if (id) doAction(() => updateDoc(getDocRef('shared_notes', id), payload), '修改成功');
                        else {
                          payload.createdAt = serverTimestamp();
                          doAction(() => addDoc(getCol('shared_notes'), payload), '新增成功');
                        }
                      }}
                      onDelete={(id) =>
                        confirmDel('刪除筆記？', () => deleteDoc(getDocRef('shared_notes', id)))
                      }
                      t={t}
                    />
                  )}
                  {ui.modal === 'event' && (
                    <EventForm
                      onSave={(d) =>
                        doAction(
                          () => addDoc(getCol('shared_events'), { ...d, createdAt: serverTimestamp() }),
                          '建立成功'
                        )
                      }
                      t={t}
                    />
                  )}
                  {ui.modal === 'goal' && (
                    <GoalForm
                      onSave={(d) =>
                        doAction(
                          () =>
                            addDoc(getCol('shared_goals'), {
                              ...d,
                              currentAmount: 0,
                              createdAt: serverTimestamp()
                            }),
                          '目標建立'
                        )
                      }
                      t={t}
                    />
                  )}
                  {ui.modal === 'fund' && (
                    <FundForm
                      goal={ui.selectedItem}
                      onSave={(amt) =>
                        doAction(
                          () =>
                            updateDoc(getDocRef('shared_goals', ui.selectedItem.id), {
                              currentAmount: ui.selectedItem.currentAmount + amt
                            }),
                          '存入成功'
                        )
                      }
                      t={t}
                    />
                  )}
                  {ui.modal === 'tags' && (
                    <div className="space-y-5 pb-8 pt-2">
                      <div className="flex justify-between items-center px-1 mb-4">
                        <span className={`font-bold text-sm ${t.text}`}>管理與篩選標籤</span>
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs ${t.textM}`}>管理模式</span>
                          <ToggleSwitch
                            checked={ui.isManageTags}
                            onChange={(v) => updateUi({ isManageTags: v })}
                            isDark={ui.isDark}
                          />
                        </div>
                      </div>

                      <div
                        className={`flex items-center gap-2 p-1.5 rounded-[1.25rem] ${t.bg} border ${t.border} shadow-inner focus-within:ring-2 ${t.ring} transition-all mb-4`}
                      >
                        <Tag className={`w-5 h-5 ml-3 ${t.textM}`} />
                        <input
                          value={newGlobalTag}
                          onChange={(e) => setNewGlobalTag(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newGlobalTag.trim()) {
                              handleAddGlobalTag(newGlobalTag);
                              setNewGlobalTag('');
                            }
                          }}
                          placeholder="輸入新標籤..."
                          className={`flex-1 bg-transparent px-2 py-3 outline-none font-bold text-base ${t.text}`}
                        />
                        <button
                          onClick={() => {
                            handleAddGlobalTag(newGlobalTag);
                            setNewGlobalTag('');
                          }}
                          disabled={!newGlobalTag.trim()}
                          className={`px-5 py-3 rounded-xl ${t.primary} ${t.primaryBtnText} font-bold text-sm shadow-md active:scale-95 disabled:opacity-50 transition-all`}
                        >
                          新增
                        </button>
                      </div>

                      {data.tags.length === 0 ? (
                        <EmptyState
                          icon="🏷️"
                          title="尚無建立任何標籤"
                          description="在上方輸入標籤名稱，快速分類你的旅程、專案或特別花費"
                          t={t}
                          compact
                        />
                      ) : (
                        <div className="flex flex-wrap gap-3">
                          {data.tags.map((tag) => (
                            <div key={tag} className="relative group">
                              <button
                                onClick={() =>
                                  !ui.isManageTags &&
                                  updateUi({
                                    filterTags: ui.filterTags.includes(tag)
                                      ? ui.filterTags.filter((x) => x !== tag)
                                      : [...ui.filterTags, tag]
                                  })
                                }
                                className={`px-5 py-2.5 rounded-full text-sm font-bold border transition-all ${
                                  ui.isManageTags
                                    ? `${t.bg} ${t.border} pr-10 opacity-70 cursor-default`
                                    : ui.filterTags.includes(tag)
                                      ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                                      : `${t.bg} ${t.border} hover:shadow-md`
                                }`}
                              >
                                #{tag}
                              </button>
                              {ui.isManageTags && (
                                <button
                                  onClick={() => handleDeleteGlobalTag(tag)}
                                  className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-red-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-full transition-colors"
                                >
                                  <X size={16} strokeWidth={3} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {!ui.isManageTags && (
                        <button
                          onClick={() => updateUi({ filterTags: [], modal: null })}
                          className={`w-full py-4 mt-4 rounded-[1.25rem] font-bold text-lg ${t.bg} border ${t.border} active:scale-95 transition-all hover:brightness-95`}
                        >
                          清除篩選並關閉
                        </button>
                      )}
                    </div>
                  )}
                </Suspense>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);

export default AppModals;
