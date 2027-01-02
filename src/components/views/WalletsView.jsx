import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  Check,
  Edit3,
  Archive,
  ArchiveRestore,
  Trash2,
  Plus,
  CreditCard,
  CalendarClock,
  Globe,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Wallet,
  ArrowRightLeft,
  ChevronRight,
  Wifi,
  SlidersHorizontal,
  Banknote,
  CheckCircle2,
  Landmark
} from 'lucide-react';
import { CURRENCY_COUNTRY_CODE, getCurrencyUnitName } from '../../config/constants';
import {
  calcCreditCardSummary,
  calcFxReserveSummary,
  formatAccountLabel,
  getAccountOwnerMeta,
  maskAmount
} from '../../utils/formatters';
import { resolveWalletCardStyle } from '../../utils/walletThemes';
import { hapticTap } from '../../utils/haptics';
import { AnimatedNumber, EmptyState } from '../common/UI';

const EmvChipSvg = ({ color = '#E6C674' }) => (
  <svg
    width="28"
    height="20"
    viewBox="0 0 28 20"
    fill="none"
    aria-hidden="true"
    className="shrink-0 opacity-90 drop-shadow-sm"
  >
    <rect x="0.75" y="0.75" width="26.5" height="18.5" rx="3.5" fill={color} fillOpacity="0.22" stroke={color} strokeOpacity="0.65" strokeWidth="1.2" />
    <line x1="9" y1="1" x2="9" y2="19" stroke={color} strokeOpacity="0.55" strokeWidth="1" />
    <line x1="19" y1="1" x2="19" y2="19" stroke={color} strokeOpacity="0.55" strokeWidth="1" />
    <line x1="1" y1="7" x2="9" y2="7" stroke={color} strokeOpacity="0.55" strokeWidth="1" />
    <line x1="1" y1="13" x2="9" y2="13" stroke={color} strokeOpacity="0.55" strokeWidth="1" />
    <line x1="19" y1="7" x2="27" y2="7" stroke={color} strokeOpacity="0.55" strokeWidth="1" />
    <line x1="19" y1="13" x2="27" y2="13" stroke={color} strokeOpacity="0.55" strokeWidth="1" />
    <rect x="11" y="6" width="6" height="8" rx="1.2" stroke={color} strokeOpacity="0.55" strokeWidth="1" />
  </svg>
);

const WalletsView = React.memo(
  ({
    ui,
    updateUi,
    data,
    activeAccounts,
    accBal,
    totalAssets,
    fxReserves = [],
    onRefreshFxRates,
    isRefreshingFxRates = false,
    handleOneClickPay,
    handleOneClickSaving,
    confirmAction,
    confirmDel,
    onArchiveAccount,
    onDeleteAccount,
    t
  }) => {
    const walletTab = ui.walletTab || 'accounts';
    const [bankOwnerFilter, setBankOwnerFilter] = useState('all');
    const [cardOwnerFilter, setCardOwnerFilter] = useState('all');
    const isPrivacy = Boolean(ui.isPrivacy);
    const mAmt = (val) => maskAmount(`$${val}`, isPrivacy);
    const unpaidBills = data.bills.filter((b) => !b.isPaid);
    const unpaidSavings = data.savings.filter((s) => !s.isSaved);
    const pendingCount = unpaidBills.length + unpaidSavings.length;
    const unpaidBillsTotal = unpaidBills
      .filter((b) => b.kind !== 'transfer')
      .reduce((sum, b) => sum + Number(b.amount), 0);
    const unpaidSavingsTotal = unpaidSavings.reduce((sum, s) => sum + Number(s.amount), 0);
    const usableBal = activeAccounts
      .filter((a) => !a.isUntouchable)
      .reduce((sum, a) => sum + (accBal[a.id] || 0), 0);
    const liquidCash = usableBal - unpaidBillsTotal - unpaidSavingsTotal;

    const archivedAccounts = data.accounts.filter((a) => a.isArchived);

    const twdAccounts = useMemo(
      () => activeAccounts.filter((a) => !a.isCredit),
      [activeAccounts]
    );

    const filteredTwdAccounts = useMemo(() => {
      if (bankOwnerFilter === 'all') return twdAccounts;
      return twdAccounts.filter((a) => (a.type || 'joint') === bankOwnerFilter);
    }, [twdAccounts, bankOwnerFilter]);

    const creditCards = useMemo(() => {
      return activeAccounts
        .filter((a) => a.isCredit)
        .map((card) => ({
          ...card,
          summary: calcCreditCardSummary(card, data.tx)
        }));
    }, [activeAccounts, data.tx]);

    const filteredCreditCards = useMemo(() => {
      if (cardOwnerFilter === 'all') return creditCards;
      return creditCards.filter((c) => (c.type || 'joint') === cardOwnerFilter);
    }, [creditCards, cardOwnerFilter]);

    const fxItems = useMemo(
      () =>
        (fxReserves || []).map((r) => ({
          ...r,
          code: r.code || r.id,
          summary: calcFxReserveSummary(r, data.tx)
        })),
      [fxReserves, data.tx]
    );
    const totalFxTwd = useMemo(
      () => fxItems.reduce((sum, item) => sum + (item.summary.estTwdValue || 0), 0),
      [fxItems]
    );
    const fxPnlItems = useMemo(
      () => fxItems.filter((item) => item.summary.unrealizedDiffTwd !== null),
      [fxItems]
    );
    const totalFxUnrealized = useMemo(
      () =>
        fxPnlItems.length > 0
          ? fxPnlItems.reduce((sum, item) => sum + (item.summary.unrealizedDiffTwd || 0), 0)
          : null,
      [fxPnlItems]
    );

    const switchTab = (next) => {
      hapticTap();
      updateUi({ walletTab: next });
    };

    const handleInspectAccount = (accId) => {
      hapticTap();
      let latestDate = '';
      (data.tx || []).forEach((tx) => {
        if (
          tx.accountId === accId ||
          tx.fromAccountId === accId ||
          tx.toAccountId === accId
        ) {
          if (tx.date && tx.date > latestDate) latestDate = tx.date;
        }
      });
      let targetDate = ui.date;
      if (/^\d{4}-\d{2}-\d{2}/.test(latestDate)) {
        const [yy, mm] = latestDate.split('-').map(Number);
        targetDate = new Date(yy, mm - 1, 1);
      }
      updateUi({
        tab: 'home',
        filterAccount: accId,
        date: targetDate,
        search: '',
        filterTags: [],
        searchDateStart: '',
        searchDateEnd: '',
        filterType: 'all',
        filterPayer: 'all',
        filterMinAmount: '',
        filterMaxAmount: ''
      });
    };

    return (
      <div className="space-y-5 animate-in fade-in duration-300">
        {/* 全帳號三分離資產儀表板 */}
        <div
          className={`hl-hero hl-sheen p-5 sm:p-6 rounded-[2rem] border ${t.border} ${t.cardInner} relative overflow-hidden space-y-4`}
        >
          <div
            className="absolute -top-14 -right-14 w-48 h-48 rounded-full pointer-events-none"
            style={{
              background: `radial-gradient(circle, ${t.accentHex}28, transparent 68%)`
            }}
          />
          <div className={`flex justify-between items-end relative z-10 border-b border-dashed ${t.border} pb-4 gap-3`}>
            <div className="min-w-0">
              <p className={`text-xs font-extrabold tracking-wider ${t.textM} mb-1.5`}>全帳號總資產</p>
              <h2 className="hl-num text-2xl sm:text-3xl font-black tracking-tight truncate">
                {isPrivacy ? '' : '$'}
                <AnimatedNumber value={totalAssets} masked={isPrivacy} />
              </h2>
            </div>
            <div className="text-right min-w-0">
              <p className={`text-xs font-extrabold tracking-wider ${t.textM} mb-1.5 flex items-center justify-end gap-1`}>
                實際可動資金 <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              </p>
              <h2 className={`hl-num text-3xl sm:text-4xl font-black tracking-tight ${t.primaryText} truncate`}>
                {isPrivacy ? '' : '$'}
                <AnimatedNumber value={liquidCash} masked={isPrivacy} />
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 relative z-10">
            <button
              type="button"
              onClick={() => switchTab('todos')}
              className={`relative overflow-hidden text-left px-4 py-3.5 rounded-2xl border transition-all active:scale-[0.98] ${
                ui.isDark
                  ? 'border-rose-500/25 bg-gradient-to-br from-rose-500/[0.16] via-[#261A22] to-[#14171F] hover:brightness-110'
                  : 'border-rose-200/80 bg-gradient-to-br from-rose-50/95 via-white to-white shadow-sm hover:shadow-md'
              }`}
            >
              <div
                aria-hidden="true"
                className="absolute -right-5 -bottom-5 w-20 h-20 rounded-full bg-rose-500/20 blur-[22px] pointer-events-none"
              />
              <p className={`relative z-10 text-[10px] font-extrabold ${t.textM} tracking-wider`}>待繳固定開銷</p>
              <p className="relative z-10 hl-num text-lg sm:text-xl font-black text-rose-500 mt-0.5">{mAmt(unpaidBillsTotal.toLocaleString())}</p>
            </button>
            <button
              type="button"
              onClick={() => switchTab('todos')}
              className={`relative overflow-hidden text-left px-4 py-3.5 rounded-2xl border transition-all active:scale-[0.98] ${
                ui.isDark
                  ? 'border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.16] via-[#192328] to-[#14171F] hover:brightness-110'
                  : 'border-emerald-200/80 bg-gradient-to-br from-emerald-50/95 via-white to-white shadow-sm hover:shadow-md'
              }`}
            >
              <div
                aria-hidden="true"
                className="absolute -right-5 -bottom-5 w-20 h-20 rounded-full bg-emerald-500/20 blur-[22px] pointer-events-none"
              />
              <p className={`relative z-10 text-[10px] font-extrabold ${t.textM} tracking-wider`}>待存不可動資金</p>
              <p className="relative z-10 hl-num text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{mAmt(unpaidSavingsTotal.toLocaleString())}</p>
            </button>
          </div>

          {fxItems.length > 0 && (
            <button
              type="button"
              onClick={() => switchTab('fx')}
              className={`w-full text-left relative z-10 px-4 py-3 rounded-2xl border flex items-center justify-between gap-2 flex-wrap transition-all active:scale-[0.99] ${
                ui.isDark
                  ? 'border-[#0EA5E9]/25 bg-gradient-to-r from-[#0EA5E9]/[0.12] to-[#0EA5E9]/[0.04] hover:brightness-110'
                  : 'border-[#0EA5E9]/25 bg-gradient-to-r from-[#E0F2FE]/80 to-white shadow-sm'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="w-4 h-4 text-[#0EA5E9] shrink-0" />
                <span className={`text-xs font-extrabold ${t.text} truncate`}>
                  外幣儲備估值 ({fxItems.length} 幣別)
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="hl-num text-base font-black text-[#0EA5E9]">
                  {isPrivacy ? '••••' : `≈ NT$${totalFxTwd.toLocaleString()}`}
                </span>
                {totalFxUnrealized !== null && (
                  <span
                    className={`hl-num text-[10px] font-black px-2 py-0.5 rounded-full ${
                      totalFxUnrealized >= 0
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {isPrivacy
                      ? '••••'
                      : `${totalFxUnrealized >= 0 ? '+' : '−'}NT$${Math.abs(totalFxUnrealized).toLocaleString()}`}
                  </span>
                )}
              </div>
            </button>
          )}
        </div>

        {/* 四分頁切換列：台幣帳戶 / 信用卡 / 待辦 / 外幣儲備 */}
        <div
          className={`hl-card hl-sheen grid grid-cols-2 sm:grid-cols-4 p-1.5 rounded-[1.35rem] border ${t.border} ${t.cardInner} gap-1`}
        >
          {[
            {
              id: 'accounts',
              label: '台幣帳戶',
              Icon: Wallet,
              badge: twdAccounts.length,
              activeTone: `${t.primary} ${t.primaryBtnText} hl-primary-btn`
            },
            {
              id: 'cards',
              label: '信用卡',
              Icon: CreditCard,
              badge: creditCards.length,
              activeTone: `${t.primary} ${t.primaryBtnText} hl-primary-btn`
            },
            {
              id: 'todos',
              label: '待辦',
              Icon: AlertTriangle,
              badge: pendingCount,
              hasAlert: pendingCount > 0,
              activeTone: `${t.primary} ${t.primaryBtnText} hl-primary-btn`
            },
            {
              id: 'fx',
              label: '外幣儲備',
              Icon: Globe,
              badge: fxItems.length,
              activeTone: 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white shadow-[0_6px_16px_-8px_rgba(14,165,233,0.7)]'
            }
          ].map(({ id, label, Icon, badge, hasAlert, activeTone }) => {
            const active = walletTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`relative py-2.5 px-1.5 rounded-xl font-extrabold text-[11px] sm:text-xs flex items-center justify-center gap-1 transition-all active:scale-95 min-w-0 ${
                  active ? activeTone : `${t.textM} hover:bg-black/[0.03] dark:hover:bg-white/[0.04]`
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
                {badge > 0 && (
                  <span
                    className={`shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                      active
                        ? 'bg-white/25 text-current'
                        : hasAlert
                          ? 'bg-rose-500 text-white'
                          : `${t.bg} ${t.textM}`
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 分頁二：信用卡 */}
        {walletTab === 'cards' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            {creditCards.length === 0 ? (
              <EmptyState
                icon="💳"
                title="尚未建立信用卡帳戶"
                description="到台幣帳戶點「新增帳戶」並切換為信用卡即可在此管理"
                t={t}
                compact
              />
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-2">
                  <h3 className={`font-extrabold text-xs tracking-wider ${t.textM} flex items-center gap-1.5`}>
                    <CreditCard className={`w-4 h-4 ${t.primaryText}`} /> 信用卡帳單週期與分期總覽
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateUi({
                        modal: 'account',
                        selectedItem: {
                          isCredit: true,
                          type: cardOwnerFilter !== 'all' ? cardOwnerFilter : 'husband'
                        }
                      })
                    }
                    className={`hl-accent-pill px-2.5 py-1 rounded-xl text-[11px] font-black ${t.primaryText} active:scale-95 transition-all flex items-center gap-1 whitespace-nowrap`}
                  >
                    <Plus className="w-3 h-3" /> 新增信用卡
                  </button>
                </div>

                {/* 持卡人歸屬篩選列 */}
                <div className={`hl-card flex p-1 rounded-2xl border ${t.border} ${t.cardInner} gap-1 overflow-x-auto hide-scrollbar`}>
                  {[
                    { id: 'all', label: '全部', emoji: '', count: creditCards.length },
                    {
                      id: 'husband',
                      label: '老公',
                      emoji: '👨',
                      count: creditCards.filter((c) => (c.type || 'joint') === 'husband').length
                    },
                    {
                      id: 'wife',
                      label: '老婆',
                      emoji: '👩',
                      count: creditCards.filter((c) => (c.type || 'joint') === 'wife').length
                    },
                    {
                      id: 'joint',
                      label: '共同',
                      emoji: '🏠',
                      count: creditCards.filter((c) => (c.type || 'joint') === 'joint').length
                    }
                  ].map((opt) => {
                    const active = cardOwnerFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setCardOwnerFilter(opt.id);
                        }}
                        className={`flex-1 min-w-0 py-1.5 px-2 rounded-xl text-[11px] font-extrabold whitespace-nowrap flex items-center justify-center gap-1 transition-all active:scale-95 ${
                          active ? `${t.primary} ${t.primaryBtnText} shadow-sm` : t.textM
                        }`}
                      >
                        {opt.emoji && <span>{opt.emoji}</span>}
                        <span>{opt.label}</span>
                        <span
                          className={`hl-num text-[9.5px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                            active ? 'bg-white/25 text-current' : `${t.bg} ${t.textM}`
                          }`}
                        >
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {filteredCreditCards.length === 0 ? (
                  <div className={`hl-card p-6 rounded-[1.75rem] border border-dashed ${t.border} ${t.cardInner} text-center space-y-2.5`}>
                    <p className={`text-xs font-extrabold ${t.textM}`}>
                      目前沒有「{cardOwnerFilter === 'husband' ? '老公' : cardOwnerFilter === 'wife' ? '老婆' : '共同'}」名下的信用卡
                    </p>
                    <p className={`text-[11px] font-bold ${t.textM} opacity-80`}>
                      可點卡片右下角編輯鈕調整持卡人歸屬，或直接新增卡片
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setCardOwnerFilter('all')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${t.border} ${t.bg} ${t.text}`}
                      >
                        檢視全部卡片
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateUi({
                            modal: 'account',
                            selectedItem: { isCredit: true, type: cardOwnerFilter }
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-black ${t.primary} ${t.primaryBtnText}`}
                      >
                        + 新增卡片
                      </button>
                    </div>
                  </div>
                ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredCreditCards.map((card) => {
                    const { summary } = card;
                    const owner = getAccountOwnerMeta(card);
                    const bal = accBal[card.id] || 0;
                    const isOverpaid = bal > 0;
                    const isDebt = bal < 0;
                    const totalCycleSpend = summary.billedAmount + summary.unbilledAmount;
                    const recentSpend = summary.hasBillingDay
                      ? totalCycleSpend
                      : summary.currentMonthSpend + summary.prevMonthSpend;
                    const usedForLimit = summary.hasBillingDay
                      ? totalCycleSpend
                      : Math.max(summary.currentMonthSpend, Math.max(0, -bal));
                    const limitPct =
                      card.monthlyLimit > 0
                        ? Math.min(100, Math.round((usedForLimit / card.monthlyLimit) * 100))
                        : 0;
                    const isDueSoon =
                      summary.hasPaymentDay &&
                      summary.daysUntilPayment !== null &&
                      summary.daysUntilPayment <= 5;
                    const isPaidThisCycle =
                      summary.hasBillingDay && card.lastPaidStatement === summary.statementKey;
                    const cardTheme = resolveWalletCardStyle(card);
                    const progressColor = isPaidThisCycle
                      ? '#10B981'
                      : isDueSoon
                        ? '#F43F5E'
                        : cardTheme.accent || t.accentHex;

                    const reconcileHint =
                      isDebt && recentSpend === 0
                        ? '含前期未結或初始餘額'
                        : isDebt && Math.abs(bal) > recentSpend
                          ? `含前期未結 ${mAmt((Math.abs(bal) - recentSpend).toLocaleString())}`
                          : isOverpaid && recentSpend === 0
                            ? '含預繳或初始餘額'
                            : bal === 0
                              ? '目前無未結帳款'
                              : '';

                    return (
                      <div
                        key={card.id}
                        className={`rounded-[1.9rem] border ${t.border} ${t.cardInner} hl-card overflow-hidden transition-all duration-200 hover:-translate-y-0.5 flex flex-col`}
                      >
                        {/* 上半部：Apple Wallet 實體金屬卡面（點擊直跳首頁看該卡明細） */}
                        <button
                          type="button"
                          onClick={() => handleInspectAccount(card.id)}
                          style={{ background: cardTheme.gradient }}
                          className="w-full text-left relative overflow-hidden p-5 text-white border-b border-white/10 active:brightness-95 transition-all cursor-pointer"
                        >
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background:
                                'linear-gradient(128deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.03) 34%, transparent 60%)'
                            }}
                          />
                          <div
                            aria-hidden="true"
                            className="absolute -top-12 -right-12 w-40 h-40 rounded-full pointer-events-none"
                            style={{
                              background: `radial-gradient(circle at top right, ${cardTheme.accent}38, transparent 62%)`
                            }}
                          />
                          <div className="relative z-10 flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-white/12 border border-white/15 flex items-center justify-center text-xl shrink-0 backdrop-blur-sm">
                                {card.icon}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h4 className="font-black text-base tracking-tight text-white truncate">
                                    {card.name}
                                  </h4>
                                  <span
                                    className={`shrink-0 text-[9.5px] font-black px-1.5 py-0.5 rounded-full leading-none ${owner.onCardClass}`}
                                  >
                                    {owner.emoji} {owner.label}
                                  </span>
                                </div>
                                <p className="text-[10.5px] font-bold text-white/70 mt-0.5 truncate">
                                  {summary.hasBillingDay
                                    ? `結帳 ${card.billingDay} 號 · ${
                                        summary.hasPaymentDay ? `繳款 ${card.paymentDay} 號` : '未設繳款日'
                                      }`
                                    : '尚未設定結帳日'}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                              <EmvChipSvg color={cardTheme.chip} />
                              <Wifi className="w-4 h-4 rotate-90 text-white/45 shrink-0" />
                            </div>
                          </div>

                          <div className="relative z-10 mt-4 flex items-end justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-bold text-white/70">
                                  {isDebt ? '累計未結欠款' : isOverpaid ? '目前溢繳餘額' : '目前卡費餘額'}
                                </span>
                                <span
                                  className={`text-[9.5px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                                    isDebt
                                      ? 'bg-rose-400/25 text-rose-100 border border-rose-300/30'
                                      : isOverpaid
                                        ? 'bg-emerald-400/25 text-emerald-100 border border-emerald-300/30'
                                        : 'bg-white/15 text-white/85 border border-white/15'
                                  }`}
                                >
                                  {isDebt ? '欠款' : isOverpaid ? '溢繳' : '已歸零'}
                                </span>
                              </div>
                              <p className="hl-num text-[1.75rem] leading-tight font-black tracking-tight text-white mt-1 truncate">
                                {isDebt
                                  ? mAmt(Math.abs(bal).toLocaleString())
                                  : isOverpaid
                                    ? maskAmount(`+$${bal.toLocaleString()}`, isPrivacy)
                                    : mAmt('0')}
                              </p>
                              {reconcileHint && (
                                <p className="text-[10px] font-bold text-white/65 mt-0.5 truncate">
                                  {reconcileHint}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-col items-end gap-1.5 shrink-0">
                              {isPaidThisCycle ? (
                                <span className="text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 bg-emerald-400/25 text-emerald-100 border border-emerald-300/30">
                                  <Check className="w-3 h-3" /> 本期已結清
                                </span>
                              ) : (
                                summary.hasPaymentDay &&
                                summary.daysUntilPayment !== null && (
                                  <span
                                    className={`text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 ${
                                      isDueSoon
                                        ? 'bg-rose-500/35 text-rose-50 border border-rose-300/40'
                                        : 'bg-white/15 text-white border border-white/20'
                                    }`}
                                  >
                                    <CalendarClock className="w-3 h-3" />
                                    {summary.daysUntilPayment === 0
                                      ? '今天繳款'
                                      : `${summary.daysUntilPayment} 天後`}
                                  </span>
                                )
                              )}
                              <span className="text-[10px] font-extrabold text-white/75 flex items-center gap-0.5">
                                看明細 <ChevronRight className="w-3 h-3" />
                              </span>
                            </div>
                          </div>
                        </button>

                        {/* 下半部：週期／月消費與一鍵結清操作盤 */}
                        <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                          <div className="space-y-3">
                            {summary.hasBillingDay ? (
                              <>
                                {/* 結帳日 → 繳款日 視覺週期進度條 */}
                                <div className="space-y-1.5 pt-0.5">
                                  <div className={`flex justify-between items-center text-[10px] font-bold ${t.textM}`}>
                                    <span className="hl-num whitespace-nowrap">
                                      結帳 {summary.lastStatementLabel}
                                    </span>
                                    <span className="hl-num text-[9.5px] font-extrabold opacity-80">
                                      {isPaidThisCycle
                                        ? '本期已完成繳款'
                                        : `週期進度 ${summary.cycleProgressPct}%`}
                                    </span>
                                    <span className="hl-num whitespace-nowrap">
                                      {summary.nextPaymentLabel
                                        ? `繳款 ${summary.nextPaymentLabel}`
                                        : `結帳 ${summary.nextStatementLabel}`}
                                    </span>
                                  </div>
                                  <div
                                    className={`relative h-1.5 w-full rounded-full overflow-hidden ${
                                      ui.isDark ? 'bg-white/[0.08]' : 'bg-stone-200/80'
                                    }`}
                                  >
                                    <div
                                      className="h-full rounded-full transition-all duration-700"
                                      style={{
                                        width: `${isPaidThisCycle ? 100 : summary.cycleProgressPct}%`,
                                        backgroundColor: progressColor
                                      }}
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5">
                                  <div className={`p-3 rounded-2xl ${t.bg} border ${t.border} min-w-0`}>
                                    <p className={`text-[10px] font-extrabold ${t.textM}`}>已出帳</p>
                                    <p className={`hl-num text-[9px] font-bold ${t.textM} opacity-80 whitespace-nowrap mt-0.5`}>
                                      {summary.billedRange}
                                    </p>
                                    <p className="hl-num font-black text-lg text-rose-500 mt-1">
                                      {mAmt(summary.billedAmount.toLocaleString())}
                                    </p>
                                  </div>
                                  <div className={`p-3 rounded-2xl ${t.bg} border ${t.border} min-w-0`}>
                                    <p className={`text-[10px] font-extrabold ${t.textM}`}>未出帳</p>
                                    <p className={`hl-num text-[9px] font-bold ${t.textM} opacity-80 whitespace-nowrap mt-0.5`}>
                                      {summary.unbilledRange}
                                    </p>
                                    <p className={`hl-num font-black text-lg ${t.text} mt-1`}>
                                      {mAmt(summary.unbilledAmount.toLocaleString())}
                                    </p>
                                  </div>
                                </div>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => updateUi({ modal: 'account', selectedItem: card })}
                                  className={`w-full text-left px-3 py-2.5 rounded-2xl ${t.bg} border border-dashed ${t.border} flex items-center justify-between gap-2.5 hover:brightness-95 active:scale-[0.99] transition-all`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className={`w-7 h-7 rounded-xl ${t.cardInner} border ${t.border} flex items-center justify-center shrink-0 ${t.textM}`}>
                                      <SlidersHorizontal className="w-3.5 h-3.5" />
                                    </span>
                                    <div className="min-w-0">
                                      <p className={`text-[11px] font-extrabold ${t.text} truncate`}>
                                        尚未設定結帳與繳款日
                                      </p>
                                      <p className={`text-[9.5px] font-bold ${t.textM} truncate`}>
                                        設定後自動計算已出帳、未出帳與繳款進度
                                      </p>
                                    </div>
                                  </div>
                                  <span className={`hl-accent-pill ${t.primaryText} shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-black whitespace-nowrap`}>
                                    設定 ›
                                  </span>
                                </button>

                                <div className="grid grid-cols-2 gap-2.5">
                                  <div className={`p-3 rounded-2xl ${t.bg} border ${t.border} min-w-0`}>
                                    <p className={`text-[10px] font-extrabold ${t.textM}`}>
                                      本月刷卡（{summary.currentMonthLabel}）
                                    </p>
                                    <p className={`hl-num font-black text-lg ${summary.currentMonthSpend > 0 ? 'text-rose-500' : t.text} mt-1`}>
                                      {mAmt(summary.currentMonthSpend.toLocaleString())}
                                    </p>
                                  </div>
                                  <div className={`p-3 rounded-2xl ${t.bg} border ${t.border} min-w-0`}>
                                    <p className={`text-[10px] font-extrabold ${t.textM}`}>
                                      上月刷卡（{summary.prevMonthLabel}）
                                    </p>
                                    <p className={`hl-num font-black text-lg ${t.text} mt-1`}>
                                      {mAmt(summary.prevMonthSpend.toLocaleString())}
                                    </p>
                                  </div>
                                </div>
                              </>
                            )}

                            {card.monthlyLimit > 0 && (
                              <div className="space-y-1.5">
                                <div className="flex justify-between text-[10px] font-bold">
                                  <span className={t.textM}>額度使用率</span>
                                  <span className={`hl-num ${limitPct >= 80 ? 'text-rose-500 font-black' : t.textM}`}>
                                    {isPrivacy
                                      ? `•••• (${limitPct}%)`
                                      : `$${usedForLimit.toLocaleString()} / $${card.monthlyLimit.toLocaleString()} (${limitPct}%)`}
                                  </span>
                                </div>
                                <div className={`h-1.5 w-full rounded-full ${t.bg} overflow-hidden`}>
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${
                                      limitPct >= 80 ? 'bg-rose-500' : ''
                                    }`}
                                    style={{
                                      width: `${limitPct}%`,
                                      backgroundColor: limitPct >= 80 ? undefined : cardTheme.accent || t.accentHex
                                    }}
                                  />
                                </div>
                              </div>
                            )}

                            {summary.futureInstallmentCount > 0 && (
                              <div className="hl-num flex justify-between items-center text-[11px] font-bold px-3 py-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                <span>剩餘分期：{summary.futureInstallmentCount} 期</span>
                                <span>待繳 {mAmt(summary.futureInstallmentAmount.toLocaleString())}</span>
                              </div>
                            )}

                            {/* 綁定扣款帳戶餘額充足度檢查 + 一鍵轉錢補足 */}
                            {(() => {
                              const boundBank =
                                card.defaultPayAccountId && card.defaultPayAccountId !== '__external__'
                                  ? twdAccounts.find((b) => b.id === card.defaultPayAccountId) || null
                                  : null;
                              const neededAmt = isPaidThisCycle
                                ? 0
                                : summary.hasBillingDay && summary.billedAmount > 0
                                  ? summary.billedAmount
                                  : Math.max(0, -bal);

                              if (boundBank) {
                                const bankBal = accBal[boundBank.id] || 0;
                                const shortfall = Math.max(0, neededAmt - bankBal);
                                if (neededAmt === 0) {
                                  return (
                                    <div className={`px-3 py-2 rounded-xl ${t.bg} border ${t.border} flex items-center justify-between gap-2 text-[10.5px] font-bold`}>
                                      <span className={`${t.textM} flex items-center gap-1.5 min-w-0 truncate`}>
                                        <Landmark className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                        <span className="truncate">扣款戶 {formatAccountLabel(boundBank)}</span>
                                      </span>
                                      <span className="hl-num text-emerald-600 dark:text-emerald-400 shrink-0 whitespace-nowrap">
                                        餘額 {mAmt(bankBal.toLocaleString())} · 無須扣款
                                      </span>
                                    </div>
                                  );
                                }
                                if (shortfall === 0) {
                                  return (
                                    <div className="px-3 py-2 rounded-xl bg-emerald-500/[0.09] border border-emerald-500/20 flex items-center justify-between gap-2 text-[10.5px] font-bold">
                                      <span className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 min-w-0 truncate">
                                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                        <span className="truncate">
                                          {formatAccountLabel(boundBank)} 餘額充足（{mAmt(bankBal.toLocaleString())}）
                                        </span>
                                      </span>
                                      <span className="hl-num text-[10px] font-black text-emerald-600 dark:text-emerald-400 shrink-0 whitespace-nowrap">
                                        扣後剩 {mAmt((bankBal - neededAmt).toLocaleString())}
                                      </span>
                                    </div>
                                  );
                                }
                                const richestOther = twdAccounts
                                  .filter((b) => b.id !== boundBank.id)
                                  .sort((a, b) => (accBal[b.id] || 0) - (accBal[a.id] || 0))[0];
                                return (
                                  <div className="px-3 py-2.5 rounded-xl bg-rose-500/[0.09] border border-rose-500/25 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="text-[10.5px] font-black text-rose-500 flex items-center gap-1 truncate">
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                        <span className="truncate">
                                          {formatAccountLabel(boundBank)} 餘額不足 · 尚差 {mAmt(shortfall.toLocaleString())}
                                        </span>
                                      </p>
                                      <p className={`hl-num text-[9.5px] font-bold ${t.textM} mt-0.5 truncate`}>
                                        目前 {mAmt(bankBal.toLocaleString())} ／ 應扣 {mAmt(neededAmt.toLocaleString())}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        hapticTap();
                                        updateUi({
                                          modal: 'tx',
                                          selectedTx: {
                                            type: 'transfer',
                                            fromAccountId: richestOther?.id || '__external__',
                                            toAccountId: boundBank.id,
                                            amount: String(shortfall),
                                            note: `補足 ${card.name} 扣款帳戶`
                                          }
                                        });
                                      }}
                                      className="shrink-0 px-2.5 py-1.5 rounded-xl text-[10.5px] font-black bg-rose-500 text-white hover:bg-rose-600 active:scale-95 transition-all whitespace-nowrap shadow-sm"
                                    >
                                      ＋ 轉錢補足
                                    </button>
                                  </div>
                                );
                              }

                              if (card.defaultPayAccountId === '__external__') {
                                return (
                                  <div className={`px-3 py-2 rounded-xl ${t.bg} border ${t.border} text-[10px] font-bold ${t.textM} flex items-center gap-1.5`}>
                                    <Globe className="w-3.5 h-3.5 shrink-0 opacity-75" />
                                    <span className="truncate">預設外部帳戶／現金繳款（不檢查帳本存款）</span>
                                  </div>
                                );
                              }

                              return (
                                <button
                                  type="button"
                                  onClick={() => updateUi({ modal: 'account', selectedItem: card })}
                                  className={`w-full text-left px-3 py-2 rounded-xl ${t.bg} border border-dashed ${t.border} text-[10px] font-bold ${t.textM} hover:brightness-95 active:scale-[0.99] transition-all flex items-center justify-between gap-2`}
                                >
                                  <span className="flex items-center gap-1.5 min-w-0 truncate">
                                    <Landmark className="w-3.5 h-3.5 shrink-0 opacity-75" />
                                    <span className="truncate">尚未綁定扣款銀行 · 綁定後自動檢查存款</span>
                                  </span>
                                  <span className={`shrink-0 font-black ${t.primaryText}`}>綁定 ›</span>
                                </button>
                              );
                            })()}
                          </div>

                          <div className="pt-1 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateUi({
                                  modal: 'card_settle',
                                  selectedItem: { card, summary }
                                })
                              }
                              className={`flex-1 py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all ${
                                isPaidThisCycle
                                  ? `${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText}`
                                  : `hl-accent-pill ${t.primaryText}`
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              {isPaidThisCycle
                                ? '已結清 · 補記繳款'
                                : summary.hasBillingDay
                                  ? '一鍵結清本期帳單'
                                  : '一鍵結清卡費'}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateUi({ modal: 'account', selectedItem: card })}
                              aria-label="編輯信用卡"
                              className={`p-2 rounded-xl ${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                confirmAction('確定要封存此信用卡嗎？', () => onArchiveAccount(card.id, true))
                              }
                              aria-label="封存信用卡"
                              className={`p-2 rounded-xl ${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all`}
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                confirmDel('危險操作：確定要刪除信用卡嗎？', () => onDeleteAccount(card.id))
                              }
                              aria-label="刪除信用卡"
                              className={`p-2 rounded-xl ${t.bg} border ${t.border} ${t.textM} hover:text-rose-500 active:scale-90 transition-all`}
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
        )}

        {/* 分頁三：本月待辦 */}
        {walletTab === 'todos' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            {pendingCount === 0 ? (
              <EmptyState
                icon="🎉"
                title="本月待辦已全數完成"
                description="目前沒有待繳帳單、固定轉帳或待存計畫需要處理"
                t={t}
                compact
              />
            ) : (
              <div className="space-y-2.5">
                <h3 className={`font-extrabold text-xs tracking-wider ${t.textM} px-2 flex items-center gap-1.5`}>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> 本月待處理事項
                </h3>
                <div className={`hl-card rounded-[1.75rem] border ${t.border} ${t.cardInner} flex flex-col overflow-hidden`}>
                  {unpaidBills.map((b, i, arr) => {
                    const isTransfer = b.kind === 'transfer';
                    const fromName = isTransfer
                      ? formatAccountLabel(
                          data.accounts.find((a) => a.id === b.fromAccountId),
                          { includeCardPrefix: true }
                        ) || '未知帳戶'
                      : '';
                    const toName = isTransfer
                      ? formatAccountLabel(
                          data.accounts.find((a) => a.id === b.toAccountId),
                          { includeCardPrefix: true }
                        ) || '未知帳戶'
                      : '';
                    return (
                      <div
                        key={b.id}
                        className={`p-3.5 sm:p-4 flex justify-between items-center gap-3 ${
                          i !== arr.length - 1 || unpaidSavings.length > 0 ? `border-b ${t.border}` : ''
                        } hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors`}
                      >
                        <div className="flex gap-3 items-center min-w-0">
                          <div
                            className={`text-xl w-11 h-11 flex justify-center items-center rounded-[0.9rem] shrink-0 ${
                              isTransfer
                                ? 'bg-sky-500/10 ring-1 ring-sky-500/15'
                                : 'bg-rose-500/10 ring-1 ring-rose-500/15'
                            }`}
                          >
                            {b.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm truncate">{b.name}</div>
                            <div
                              className={`hl-num text-[11px] font-bold mt-0.5 truncate ${
                                isTransfer ? 'text-sky-600 dark:text-sky-400' : 'text-rose-500'
                              }`}
                            >
                              {isTransfer
                                ? `${fromName} → ${toName} · ${mAmt(Number(b.amount).toLocaleString())}`
                                : `待繳 ${mAmt(Number(b.amount).toLocaleString())} · 每月 ${b.dueDate} 號`}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleOneClickPay(b)}
                          className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-black active:scale-95 transition-all flex items-center gap-1 ${
                            isTransfer
                              ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:bg-sky-500/20'
                              : 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" /> {isTransfer ? '轉帳' : '繳費'}
                        </button>
                      </div>
                    );
                  })}
                  {unpaidSavings.map((s, i, arr) => (
                    <div
                      key={s.id}
                      className={`p-3.5 sm:p-4 flex justify-between items-center gap-3 ${
                        i !== arr.length - 1 ? `border-b ${t.border}` : ''
                      } hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors`}
                    >
                      <div className="flex gap-3 items-center min-w-0">
                        <div className="text-xl bg-emerald-500/10 ring-1 ring-emerald-500/15 w-11 h-11 flex justify-center items-center rounded-[0.9rem] shrink-0">
                          {s.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm truncate">{s.name}</div>
                          <div className="hl-num text-[11px] font-bold text-emerald-500 mt-0.5">
                            待存 {mAmt(Number(s.amount).toLocaleString())} · 每月 {s.dueDate} 號
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleOneClickSaving(s)}
                        className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 active:scale-95 transition-all flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> 存入
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 分頁一：台幣帳戶（活動帳戶 + 已封存帳戶） */}
        {walletTab === 'accounts' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-2 flex-wrap">
                <h3 className={`font-extrabold text-xs tracking-wider ${t.textM}`}>活動帳戶</h3>
                <div className="flex items-center gap-1.5">
                  {twdAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        updateUi({ modal: 'cash_withdraw', selectedItem: null });
                      }}
                      className="px-2.5 py-1 rounded-xl text-[11px] font-black bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20 active:scale-95 transition-all flex items-center gap-1 whitespace-nowrap"
                    >
                      <Banknote className="w-3 h-3" /> 提領現金
                    </button>
                  )}
                  {activeAccounts.length >= 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateUi({ modal: 'tx', selectedTx: { type: 'transfer' } })
                      }
                      className={`hl-accent-pill px-2.5 py-1 rounded-xl text-[11px] font-black ${t.primaryText} active:scale-95 transition-all flex items-center gap-1 whitespace-nowrap`}
                    >
                      <ArrowRightLeft className="w-3 h-3" /> 帳戶互轉
                    </button>
                  )}
                </div>
              </div>

              {twdAccounts.length > 0 && (
                <div className={`hl-card flex p-1 rounded-2xl border ${t.border} ${t.cardInner} gap-1 overflow-x-auto hide-scrollbar`}>
                  {[
                    { id: 'all', label: '全部', emoji: '', count: twdAccounts.length },
                    {
                      id: 'husband',
                      label: '老公',
                      emoji: '👨',
                      count: twdAccounts.filter((a) => (a.type || 'joint') === 'husband').length
                    },
                    {
                      id: 'wife',
                      label: '老婆',
                      emoji: '👩',
                      count: twdAccounts.filter((a) => (a.type || 'joint') === 'wife').length
                    },
                    {
                      id: 'joint',
                      label: '共同',
                      emoji: '🏠',
                      count: twdAccounts.filter((a) => (a.type || 'joint') === 'joint').length
                    }
                  ].map((opt) => {
                    const active = bankOwnerFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setBankOwnerFilter(opt.id);
                        }}
                        className={`flex-1 min-w-0 py-1.5 px-2 rounded-xl text-[11px] font-extrabold whitespace-nowrap flex items-center justify-center gap-1 transition-all active:scale-95 ${
                          active ? `${t.primary} ${t.primaryBtnText} shadow-sm` : t.textM
                        }`}
                      >
                        {opt.emoji && <span>{opt.emoji}</span>}
                        <span>{opt.label}</span>
                        <span
                          className={`hl-num text-[9.5px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                            active ? 'bg-white/25 text-current' : `${t.bg} ${t.textM}`
                          }`}
                        >
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

          {twdAccounts.length > 0 && filteredTwdAccounts.length === 0 ? (
            <div className={`hl-card p-6 rounded-[1.75rem] border border-dashed ${t.border} ${t.cardInner} text-center space-y-2.5`}>
              <p className={`text-xs font-extrabold ${t.textM}`}>
                目前沒有「{bankOwnerFilter === 'husband' ? '老公' : bankOwnerFilter === 'wife' ? '老婆' : '共同'}」名下的台幣帳戶
              </p>
              <p className={`text-[11px] font-bold ${t.textM} opacity-80`}>
                可點帳戶右下角編輯鈕調整歸屬，或直接新增帳戶
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setBankOwnerFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${t.border} ${t.bg} ${t.text}`}
                >
                  檢視全部帳戶
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateUi({
                      modal: 'account',
                      selectedItem: { isCredit: false, type: bankOwnerFilter }
                    })
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-black ${t.primary} ${t.primaryBtnText}`}
                >
                  + 新增帳戶
                </button>
              </div>
            </div>
          ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {filteredTwdAccounts.map((a) => {
              const bal = accBal[a.id] || 0;
              const owner = getAccountOwnerMeta(a);
              const tileClass = a.isCredit
                ? ui.isDark
                  ? 'bg-indigo-500/15 ring-1 ring-indigo-500/20'
                  : 'bg-indigo-50 ring-1 ring-indigo-100'
                : a.isUntouchable
                  ? ui.isDark
                    ? 'bg-emerald-500/15 ring-1 ring-emerald-500/20'
                    : 'bg-emerald-50 ring-1 ring-emerald-100'
                  : '';
              const tileStyle =
                !a.isCredit && !a.isUntouchable
                  ? {
                      backgroundColor: `${t.accentHex}1F`,
                      boxShadow: `inset 0 0 0 1px ${t.accentHex}33`,
                    }
                  : undefined;

              const bankStyle = resolveWalletCardStyle(a);
              const topAccent = a.isUntouchable ? '#10B981' : bankStyle.accent || t.accentHex;
              return (
                <div
                  key={a.id}
                  className={`hl-wallet-card p-4 rounded-[1.65rem] ${t.cardInner} border ${t.border} flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 group`}
                >
                  <div
                    className="absolute top-0 left-5 right-5 h-[2px] rounded-full pointer-events-none opacity-75"
                    style={{
                      background: `linear-gradient(to right, transparent, ${topAccent}, transparent)`
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleInspectAccount(a.id)}
                    className="w-full text-left relative z-10 flex-1 flex flex-col cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 mb-3 w-full">
                      <div
                        className={`w-10 h-10 rounded-[0.85rem] flex items-center justify-center text-2xl shrink-0 ${tileClass}`}
                        style={tileStyle}
                      >
                        {a.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="font-extrabold text-sm truncate block">{a.name}</span>
                        <div className="flex items-center gap-1 flex-wrap mt-1">
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none whitespace-nowrap ${owner.badgeClass}`}
                          >
                            {owner.emoji} {owner.label}
                          </span>
                          {a.isUntouchable && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none whitespace-nowrap bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                              🔒 不可動用
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className={`hl-num text-xl font-black tracking-tight mb-1 truncate ${bal < 0 ? 'text-rose-500' : t.text}`}>
                      {maskAmount(`${bal < 0 ? '−' : ''}$${Math.abs(bal).toLocaleString()}`, isPrivacy)}
                    </div>

                    <div className={`text-[10px] font-bold ${t.textM} h-3.5 truncate mb-2.5`}>
                      {a.singleLimit > 0 || a.monthlyLimit > 0
                        ? a.monthlyLimit > 0
                          ? `月限 ${mAmt(a.monthlyLimit.toLocaleString())}`
                          : `單筆 ${mAmt(a.singleLimit.toLocaleString())}`
                        : ''}
                    </div>
                  </button>

                  <div
                    className={`relative z-10 flex items-center justify-between gap-1.5 pt-2.5 border-t border-dashed ${
                      ui.isDark ? 'border-white/10' : 'border-stone-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleInspectAccount(a.id)}
                      className={`inline-flex items-center gap-0.5 text-[10px] font-extrabold ${t.textM} ${t.hoverPrimaryText} transition-colors whitespace-nowrap`}
                    >
                      明細 <ChevronRight className="w-3 h-3" />
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateUi({ modal: 'account', selectedItem: a })}
                        aria-label="編輯帳戶"
                        className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => confirmAction('確定要封存此帳戶嗎？', () => onArchiveAccount(a.id, true))}
                        aria-label="封存帳戶"
                        className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} ${t.hoverPrimaryText} active:scale-90 transition-all`}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => confirmDel('危險操作：確定要刪除帳戶嗎？', () => onDeleteAccount(a.id))}
                        aria-label="刪除帳戶"
                        className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} hover:text-rose-500 active:scale-90 transition-all`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => updateUi({ modal: 'account', selectedItem: null })}
              className={`bg-transparent border-2 border-dashed ${t.border} rounded-[1.65rem] p-4 flex flex-col items-center justify-center ${t.textM} cursor-pointer min-h-[148px] ${t.hoverPrimaryText} hover:border-current hover:bg-black/[0.02] dark:hover:bg-white/[0.04] transition-all active:scale-95`}
            >
              <div className={`w-10 h-10 rounded-full ${t.bg} border ${t.border} flex items-center justify-center mb-2`}>
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-xs font-extrabold">新增帳戶</span>
            </button>
          </div>
          )}
        </div>
          </div>
        )}

        {/* 分頁三：外幣儲備（分批換匯均價 / 本身自有 / 即時匯率損益） */}
        {walletTab === 'fx' && (
          <div className="space-y-3 animate-in fade-in duration-200">
          <div className="flex items-center justify-between gap-2 px-2">
            <h3 className={`font-extrabold text-xs tracking-wider ${t.textM} flex items-center gap-1.5`}>
              <Globe className="w-4 h-4 text-[#0EA5E9]" /> 外幣儲備
            </h3>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {fxItems.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    updateUi({
                      modal: 'fx_reserve',
                      selectedItem: { mode: 'swap', fromCode: fxItems[0]?.code || '' }
                    })
                  }
                  className={`hl-accent-pill px-2.5 py-1 rounded-xl text-[11px] font-black ${t.primaryText} active:scale-95 transition-all flex items-center gap-1 whitespace-nowrap`}
                >
                  <ArrowRightLeft className="w-3 h-3" /> 互換
                </button>
              )}
              {fxItems.length > 0 && onRefreshFxRates && (
                <button
                  type="button"
                  onClick={onRefreshFxRates}
                  disabled={isRefreshingFxRates}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#0EA5E9]/10 text-[#0EA5E9] hover:bg-[#0EA5E9]/20 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-1 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingFxRates ? 'animate-spin' : ''}`} />
                  {isRefreshingFxRates ? '更新中...' : '更新匯率'}
                </button>
              )}
              <button
                type="button"
                onClick={() => updateUi({ modal: 'fx_reserve', selectedItem: null })}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-black ${t.primary} ${t.primaryBtnText} shadow-sm active:scale-95 transition-all flex items-center gap-1 whitespace-nowrap`}
              >
                <Plus className="w-3 h-3" /> 新增幣別
              </button>
            </div>
          </div>

          {fxItems.length === 0 ? (
            <button
              type="button"
              onClick={() => updateUi({ modal: 'fx_reserve', selectedItem: null })}
              className={`w-full p-6 rounded-[1.85rem] border-2 border-dashed ${t.border} ${t.cardInner} flex flex-col items-center justify-center gap-1.5 ${t.textM} hover:border-[#0EA5E9]/60 hover:text-[#0EA5E9] active:scale-[0.99] transition-all`}
            >
              <div className="w-11 h-11 rounded-2xl bg-[#0EA5E9]/10 text-[#0EA5E9] flex items-center justify-center mb-1">
                <Globe className="w-5 h-5" />
              </div>
              <span className={`text-sm font-black ${t.text}`}>+ 新增外幣儲備</span>
              <span className={`text-[11px] font-bold ${t.textM}`}>
                記錄多次分批換匯均價與本身自有外幣
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fxItems.map((item) => {
                const { summary } = item;
                const flagCode = CURRENCY_COUNTRY_CODE[item.code] || 'un';
                const hasPnl = summary.unrealizedDiffTwd !== null;
                const isProfit = (summary.unrealizedDiffTwd || 0) >= 0;
                const pillLabel =
                  summary.exchangeCount > 0 && summary.ownedFreeQty > 0
                    ? `${summary.exchangeCount} 批 · 含自有`
                    : summary.exchangeCount > 0
                      ? `${summary.exchangeCount} 批換匯`
                      : summary.ownedCount > 0
                        ? '本身自有'
                        : summary.swapCount > 0
                          ? `${summary.swapCount} 筆互換`
                          : '尚無紀錄';

                return (
                  <div
                    key={item.code}
                    onClick={() => updateUi({ modal: 'fx_reserve', selectedItem: { code: item.code } })}
                    className={`hl-wallet-card hl-wallet-fx p-4 sm:p-5 rounded-[1.85rem] border ${t.border} ${t.cardInner} space-y-3 cursor-pointer hover:-translate-y-0.5 transition-all active:scale-[0.99]`}
                  >
                    <div
                      className="absolute top-0 left-6 right-6 h-[2px] rounded-full pointer-events-none opacity-75"
                      style={{
                        background: 'linear-gradient(to right, transparent, #0EA5E9, transparent)'
                      }}
                    />
                    <div
                      className={`absolute -top-10 -right-10 w-28 h-28 rounded-full blur-[34px] pointer-events-none ${
                        ui.isDark ? 'bg-[#0EA5E9]/12' : 'bg-[#0EA5E9]/12'
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2 relative z-10">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={`https://flagcdn.com/w80/${flagCode}.png`}
                          alt={item.code}
                          className="w-10 h-10 rounded-full object-cover shadow-sm ring-1 ring-black/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`font-black text-sm ${t.text} truncate`}>
                              {getCurrencyUnitName(item.code)} · {item.code}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 flex-wrap mt-0.5">
                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0EA5E9]/10 text-[#0EA5E9]">
                              {pillLabel}
                            </span>
                            {summary.isOverdrawn && (
                              <span className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500">
                                不足
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateUi({ modal: 'fx_reserve', selectedItem: { code: item.code } });
                        }}
                        className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[10px] font-black border ${t.border} ${t.bg} text-[#0EA5E9] hover:brightness-95 active:scale-95 transition-all`}
                      >
                        + 記一筆
                      </button>
                    </div>

                    <div className="flex items-end justify-between gap-2 relative z-10">
                      <div className="min-w-0">
                        <span
                          className={`text-2xl font-black tracking-tight ${
                            summary.isOverdrawn ? 'text-rose-500' : t.text
                          } block truncate`}
                        >
                          {summary.isOverdrawn && !isPrivacy ? '−' : ''}
                          {maskAmount(
                            Math.abs(summary.holding).toLocaleString(undefined, { maximumFractionDigits: 2 }),
                            isPrivacy
                          )}{' '}
                          <span className={`text-xs font-extrabold ${t.textM}`}>{item.code}</span>
                        </span>
                        <span
                          className={`text-[11px] font-bold block mt-0.5 ${
                            summary.isOverdrawn ? 'text-rose-500' : 'text-[#0EA5E9]'
                          }`}
                        >
                          {summary.isOverdrawn
                            ? '餘額不足，請補記換匯或自有'
                            : summary.estTwdValue > 0
                              ? isPrivacy
                                ? '≈ NT$••••'
                                : `≈ NT$${summary.estTwdValue.toLocaleString()}`
                              : '點擊記錄換匯或自有數量'}
                        </span>
                        {summary.txSpendCount > 0 && (
                          <span className={`text-[10px] font-bold ${t.textM} block mt-0.5`}>
                            已扣消費{' '}
                            {maskAmount(
                              summary.spentFromTx.toLocaleString(undefined, { maximumFractionDigits: 2 }),
                              isPrivacy
                            )}{' '}
                            {item.code}（{summary.txSpendCount} 筆）
                          </span>
                        )}
                      </div>
                      {hasPnl && (
                        <span
                          className={`shrink-0 inline-flex items-center gap-0.5 text-[10px] font-black px-2 py-0.5 rounded-full ${
                            isProfit ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                          }`}
                        >
                          {isProfit ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {isPrivacy
                            ? `••••`
                            : `${isProfit ? '+' : '−'}${Math.abs(summary.unrealizedDiffTwd).toLocaleString()} (${isProfit ? '+' : ''}${summary.unrealizedDiffPct}%)`}
                        </span>
                      )}
                    </div>

                    <div
                      className={`relative z-10 pt-2.5 border-t border-dashed ${
                        ui.isDark ? 'border-white/10' : 'border-stone-200'
                      } grid grid-cols-3 gap-1.5 text-center`}
                    >
                      <div>
                        <span className={`text-[9px] font-bold ${t.textM} block`}>均匯率</span>
                        <span className={`text-xs font-black ${t.primaryText}`}>
                          {summary.avgRate > 0 ? summary.avgRate : '自有'}
                        </span>
                      </div>
                      <div>
                        <span className={`text-[9px] font-bold ${t.textM} block`}>即時匯率</span>
                        <span className="text-xs font-black text-[#0EA5E9]">
                          {summary.marketRate > 0 ? summary.marketRate : '—'}
                        </span>
                      </div>
                      <div>
                        <span className={`text-[9px] font-bold ${t.textM} block`}>
                          {summary.costTwd > 0 ? '換匯成本' : '無成本自有'}
                        </span>
                        <span className={`text-xs font-black ${t.text} truncate block`}>
                          {summary.costTwd > 0
                            ? isPrivacy
                              ? '••••'
                              : mAmt(summary.costTwd.toLocaleString())
                            : summary.ownedFreeQty > 0
                              ? maskAmount(summary.ownedFreeQty.toLocaleString(), isPrivacy)
                              : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}

        {/* 已封存帳戶（顯示於台幣帳戶分頁底部） */}
        {walletTab === 'accounts' && archivedAccounts.length > 0 && (
          <div className="space-y-3 pt-2">
            <h3 className={`font-extrabold text-xs tracking-wider ${t.textM} px-2 flex items-center gap-1.5`}>
              <Archive className="w-3.5 h-3.5" /> 已封存帳戶
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 opacity-70 hover:opacity-100 transition-opacity">
              {archivedAccounts.map((a) => {
                const owner = getAccountOwnerMeta(a);
                return (
                <div
                  key={a.id}
                  className={`hl-card p-4 rounded-[1.65rem] ${t.cardInner} border ${t.border} relative group flex flex-col`}
                >
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <span className="text-2xl shrink-0">{a.isCredit ? '💳' : a.icon}</span>
                    <div className="min-w-0">
                      <span className="font-bold text-sm truncate block">{a.name}</span>
                      <span
                        className={`inline-flex mt-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none whitespace-nowrap ${owner.badgeClass}`}
                      >
                        {owner.emoji} {owner.label}
                      </span>
                    </div>
                  </div>
                  <div className="text-xl font-black">{mAmt((accBal[a.id] || 0).toLocaleString())}</div>
                  <div className="flex justify-end mt-3 pt-2.5 border-t border-dashed border-stone-200 dark:border-white/10 gap-1.5">
                    <button
                      onClick={() => onArchiveAccount(a.id, false)}
                      className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} hover:text-emerald-500 active:scale-90 transition-all`}
                      title="解除封存"
                    >
                      <ArchiveRestore className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => confirmDel('危險操作：確定要刪除帳戶嗎？', () => onDeleteAccount(a.id))}
                      className={`p-1.5 rounded-full ${t.bg} border ${t.border} ${t.textM} hover:text-rose-500 active:scale-90 transition-all`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }
);

export default WalletsView;
