import { useMemo, useDeferredValue } from 'react';
import {
  getLocalYYYYMM,
  getLocalYYYYMMDD,
  calculateDaysDiff,
  isForeignTx,
  calcStats,
  calcPayerStats,
  calcCreditCardSummary,
  formatAccountLabel
} from '../utils/formatters';

const ITEMS_PER_PAGE = 15;

const matchesAccount = (tx, accountId) => {
  if (!accountId || accountId === 'all') return true;
  if (tx.type === 'transfer') {
    return tx.fromAccountId === accountId || tx.toAccountId === accountId;
  }
  return tx.accountId === accountId;
};

export function useLedgerStats({ data, settings, ui, currentPage, dismissedAlerts }) {
  const activeAccounts = useMemo(
    () => data.accounts.filter((a) => !a.isArchived),
    [data.accounts]
  );

  const cMonth = getLocalYYYYMM(ui.date);
  const cYear = String(ui.date.getFullYear());

  const travelTxs = useMemo(() => {
    if (!settings.travelMode) return null;
    if (!settings.travelStartDate && !settings.travelEndDate) {
      return data.tx.filter((tx) => tx.month === cMonth);
    }
    return data.tx.filter((tx) => {
      const ds = !settings.travelStartDate || tx.date >= settings.travelStartDate;
      const de = !settings.travelEndDate || tx.date <= settings.travelEndDate;
      return ds && de;
    });
  }, [data.tx, settings.travelMode, settings.travelStartDate, settings.travelEndDate, cMonth]);

  const isSearching = Boolean(
    ui.search ||
      ui.filterTags.length > 0 ||
      ui.searchDateStart ||
      ui.searchDateEnd ||
      (ui.filterType && ui.filterType !== 'all') ||
      (ui.filterPayer && ui.filterPayer !== 'all') ||
      ui.filterMinAmount ||
      ui.filterMaxAmount
  );

  const monthTxs = useMemo(
    () => data.tx.filter((tx) => tx.month === cMonth),
    [data.tx, cMonth]
  );

  const mTx = useMemo(() => {
    if (settings.travelMode && travelTxs) return travelTxs;
    return monthTxs;
  }, [monthTxs, travelTxs, settings.travelMode]);

  const yTx = useMemo(
    () => data.tx.filter((tx) => tx.date?.startsWith(cYear)),
    [data.tx, cYear]
  );

  const cTx = useMemo(() => {
    if (!ui.dateRange.start || !ui.dateRange.end) return [];
    return data.tx.filter((tx) => tx.date >= ui.dateRange.start && tx.date <= ui.dateRange.end);
  }, [data.tx, ui.dateRange]);

  const baseTxs =
    ui.tab === 'stats'
      ? ui.statsView === 'calendar'
        ? monthTxs
        : ui.statsView === 'month'
          ? mTx
          : ui.statsView === 'year'
            ? yTx
            : cTx
      : mTx;

  const filteredBaseTxs = useMemo(() => {
    let result = baseTxs;
    if (ui.filterAccount && ui.filterAccount !== 'all') {
      result = result.filter((tx) => matchesAccount(tx, ui.filterAccount));
    }
    if (ui.filterCurrency === 'twd') {
      result = result.filter((tx) => !isForeignTx(tx));
    } else if (ui.filterCurrency === 'foreign') {
      result = result.filter((tx) => isForeignTx(tx));
    }
    return result;
  }, [baseTxs, ui.filterAccount, ui.filterCurrency]);

  const filteredAllTxs = useMemo(() => {
    let result = data.tx;
    if (ui.filterAccount && ui.filterAccount !== 'all') {
      result = result.filter((tx) => matchesAccount(tx, ui.filterAccount));
    }
    if (ui.filterCurrency === 'twd') {
      result = result.filter((tx) => !isForeignTx(tx));
    } else if (ui.filterCurrency === 'foreign') {
      result = result.filter((tx) => isForeignTx(tx));
    }
    return result;
  }, [data.tx, ui.filterAccount, ui.filterCurrency]);

  const deferredSearch = useDeferredValue(ui.search);

  const displayTx = useMemo(() => {
    let source = !settings.travelMode && isSearching ? data.tx : baseTxs;
    if (ui.filterAccount && ui.filterAccount !== 'all') {
      source = source.filter((tx) => matchesAccount(tx, ui.filterAccount));
    }
    if (ui.filterCurrency === 'twd') source = source.filter((tx) => !isForeignTx(tx));
    else if (ui.filterCurrency === 'foreign') source = source.filter((tx) => isForeignTx(tx));

    const minAmt = ui.filterMinAmount !== '' ? Number(ui.filterMinAmount) : null;
    const maxAmt = ui.filterMaxAmount !== '' ? Number(ui.filterMaxAmount) : null;
    const qLower = deferredSearch.trim().toLowerCase();

    return source.filter((tx) => {
      const q =
        !qLower ||
        tx.category?.toLowerCase().includes(qLower) ||
        tx.note?.toLowerCase().includes(qLower);
      const tg =
        ui.filterTags.length === 0 || ui.filterTags.every((tag) => tx.tags && tx.tags.includes(tag));
      const ds = !ui.searchDateStart || tx.date >= ui.searchDateStart;
      const de = !ui.searchDateEnd || tx.date <= ui.searchDateEnd;
      const tp = !ui.filterType || ui.filterType === 'all' || tx.type === ui.filterType;
      const py = !ui.filterPayer || ui.filterPayer === 'all' || (tx.payer || 'joint') === ui.filterPayer;
      const mn = minAmt === null || Number.isNaN(minAmt) || Number(tx.amount) >= minAmt;
      const mx = maxAmt === null || Number.isNaN(maxAmt) || Number(tx.amount) <= maxAmt;
      return q && tg && ds && de && tp && py && mn && mx;
    });
  }, [
    data.tx,
    baseTxs,
    settings.travelMode,
    isSearching,
    ui.filterAccount,
    ui.filterCurrency,
    deferredSearch,
    ui.filterTags,
    ui.searchDateStart,
    ui.searchDateEnd,
    ui.filterType,
    ui.filterPayer,
    ui.filterMinAmount,
    ui.filterMaxAmount
  ]);

  const paginatedTx = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return displayTx.slice(start, start + ITEMS_PER_PAGE);
  }, [displayTx, currentPage]);

  const totalPages = Math.max(1, Math.ceil(displayTx.length / ITEMS_PER_PAGE));

  const hStats = useMemo(
    () => calcStats(ui.tab === 'home' ? filteredBaseTxs : mTx),
    [ui.tab, filteredBaseTxs, mTx]
  );
  const tStats = useMemo(() => calcStats(filteredBaseTxs), [filteredBaseTxs]);
  const payerStats = useMemo(() => calcPayerStats(filteredBaseTxs), [filteredBaseTxs]);

  const prevMonthStats = useMemo(() => {
    const prevDate = new Date(ui.date.getFullYear(), ui.date.getMonth() - 1, 1);
    const pYm = getLocalYYYYMM(prevDate);
    return calcStats(filteredAllTxs.filter((tx) => tx.month === pYm));
  }, [filteredAllTxs, ui.date]);

  const chartData = useMemo(() => {
    const isExp = ui.chartView === 'expense';
    const targetTotal = isExp ? tStats.exp : tStats.inc;
    const targetCat = isExp ? tStats.expCat : tStats.incCat;
    const total = targetTotal || 1;
    const catList = isExp ? data.categories.expense : data.categories.income;

    return Object.entries(targetCat)
      .map(([name, value]) => {
        const catObj = catList.find((c) => c.name === name);
        const icon = catObj?.icon || '✨';
        return {
          name,
          value,
          percentage: Math.round((value / total) * 100),
          icon,
          color: catObj?.color || null
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [tStats, ui.chartView, data.categories]);

  const yearTrendData = useMemo(() => {
    if (ui.statsView !== 'year') return [];
    return Array.from({ length: 12 }).map((_, i) => {
      const m = `${cYear}-${String(i + 1).padStart(2, '0')}`;
      const mmTx = filteredBaseTxs.filter((tx) => tx.month === m);
      const inc = mmTx.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0);
      const exp = mmTx.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0);
      return { month: i + 1, inc, exp };
    });
  }, [filteredBaseTxs, cYear, ui.statsView]);

  const rollover = useMemo(() => {
    if (!settings.enableRollover) return { enabled: false, amt: 0, budget: settings.monthlyBudget };
    const pMonth = getLocalYYYYMM(new Date(ui.date.getFullYear(), ui.date.getMonth() - 1, 1));
    const pExp = data.tx
      .filter((tx) => tx.month === pMonth && tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0);
    const amt = pExp < settings.monthlyBudget && pExp > 0 ? settings.monthlyBudget - pExp : 0;
    return { enabled: true, amt, budget: settings.monthlyBudget + amt };
  }, [settings, ui.date, data.tx]);

  const accBal = useMemo(() => {
    const map = {};
    data.accounts.forEach((a) => {
      map[a.id] = Number(a.balance) || 0;
    });
    data.tx.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'transfer') {
        if (tx.fromAccountId && map[tx.fromAccountId] !== undefined) map[tx.fromAccountId] -= amt;
        if (tx.toAccountId && map[tx.toAccountId] !== undefined) map[tx.toAccountId] += amt;
      } else if (tx.accountId && map[tx.accountId] !== undefined) {
        map[tx.accountId] += tx.type === 'expense' ? -amt : amt;
      }
    });
    return map;
  }, [data.accounts, data.tx]);

  const totalAssets = useMemo(
    () => Object.values(accBal).reduce((s, b) => s + b, 0),
    [accBal]
  );

  const settlement = useMemo(() => {
    let hOwesW = 0;
    let wOwesH = 0;
    const txIds = [];

    baseTxs.forEach((tx) => {
      if (tx.type !== 'expense' || tx.split === 'none' || tx.isSettled) return;
      let ratioH = 0.5;
      let ratioW = 0.5;
      let exactH = null;
      let exactW = null;

      if (tx.split === 'custom') {
        if (tx.splitMode === 'amount' && tx.splitExact) {
          exactH = tx.splitExact.h;
          exactW = tx.splitExact.w;
        } else if (tx.splitRatio) {
          ratioH = tx.splitRatio.h / 100;
          ratioW = tx.splitRatio.w / 100;
        }
      }

      if (tx.payer === 'husband') {
        wOwesH += exactW !== null ? exactW : tx.amount * ratioW;
        txIds.push(tx.id);
      } else if (tx.payer === 'wife') {
        hOwesW += exactH !== null ? exactH : tx.amount * ratioH;
        txIds.push(tx.id);
      }
    });

    const netWifeOwesHusband = wOwesH - hOwesW;
    if (netWifeOwesHusband > 0.01) {
      return { status: 'unsettled', who: 'wife', to: 'husband', amt: netWifeOwesHusband, txIds };
    }
    if (netWifeOwesHusband < -0.01) {
      return {
        status: 'unsettled',
        who: 'husband',
        to: 'wife',
        amt: Math.abs(netWifeOwesHusband),
        txIds
      };
    }
    return { status: 'settled', txIds: [] };
  }, [baseTxs]);

  const rawAlerts = useMemo(() => {
    const a = [];
    const today = new Date().getDate();
    const notifyDays = settings.notifyAdvanceDays || 3;

    if (settings.notifyBillDue) {
      data.bills.forEach((b) => {
        if (!b.isPaid && b.dueDate - today >= 0 && b.dueDate - today <= notifyDays) {
          const isTransfer = b.kind === 'transfer';
          const fromName = isTransfer
            ? data.accounts.find((acc) => acc.id === b.fromAccountId)?.name || '轉出帳戶'
            : '';
          const toName = isTransfer
            ? data.accounts.find((acc) => acc.id === b.toAccountId)?.name || '轉入帳戶'
            : '';
          a.push({
            id: `b_${b.id}`,
            icon: b.icon || (isTransfer ? '🔁' : '🧾'),
            title: isTransfer ? '固定轉帳到期提醒' : '固定帳單到期提醒',
            desc: isTransfer
              ? `${b.name} (${fromName} → ${toName} $${Number(b.amount).toLocaleString()}) 將在 ${
                  b.dueDate - today === 0 ? '今天' : `${b.dueDate - today} 天後`
                } 到期`
              : `${b.name} ($${Number(b.amount).toLocaleString()}) 將在 ${
                  b.dueDate - today === 0 ? '今天' : `${b.dueDate - today} 天後`
                } 到期`,
            action: 'do_bill',
            bill: b,
            targetTab: 'life',
            targetSubTab: 'bills'
          });
        }
      });
      data.savings.forEach((s) => {
        if (!s.isSaved && s.dueDate - today >= 0 && s.dueDate - today <= notifyDays) {
          a.push({
            id: `s_${s.id}`,
            icon: s.icon || '💰',
            title: '存錢計畫提醒',
            desc: `${s.name} 將在 ${s.dueDate - today === 0 ? '今天' : `${s.dueDate - today} 天後`} 執行存入`,
            action: 'do_saving',
            saving: s,
            targetTab: 'life',
            targetSubTab: 'savings'
          });
        }
      });
      activeAccounts
        .filter((acc) => acc.isCredit && acc.paymentDay)
        .forEach((card) => {
          const summary = calcCreditCardSummary(card, data.tx);
          if (
            card.lastPaidStatement !== summary.statementKey &&
            summary.daysUntilPayment !== null &&
            summary.daysUntilPayment >= 0 &&
            summary.daysUntilPayment <= notifyDays &&
            summary.billedAmount > 0
          ) {
            a.push({
              id: `cc_${card.id}`,
              icon: card.icon || '💳',
              title: '信用卡繳款日提醒',
              desc: `${formatAccountLabel(card)} 本期已出帳 $${summary.billedAmount.toLocaleString()}，將在 ${
                summary.daysUntilPayment === 0 ? '今天' : `${summary.daysUntilPayment} 天後`
              } 繳款截止`,
              targetTab: 'wallets',
              targetWalletTab: 'cards',
              action: 'do_card_settle',
              card,
              summary
            });
          }
        });
    }

    if (settings.notifyEvents) {
      data.events.forEach((e) => {
        const d = calculateDaysDiff(e.date);
        if (d >= 0 && d <= notifyDays) {
          a.push({
            id: `e_${e.id}`,
            icon: e.icon || '🎉',
            title: '紀念日提醒',
            desc: `${e.title} 還有 ${d === 0 ? '今天' : `${d} 天`}`,
            targetTab: 'life',
            targetSubTab: 'events'
          });
        }
      });
    }

    if (settings.notifyLargeExpense) {
      mTx.slice(0, 15).forEach((tx) => {
        if (tx.type === 'expense' && tx.amount >= (settings.largeExpenseThreshold || 3000)) {
          a.push({
            id: `t_${tx.id}`,
            icon: '💸',
            title: '大額消費防護',
            desc: `${
              tx.payer === 'husband' ? '老公' : tx.payer === 'wife' ? '老婆' : '共同'
            } 記了一筆 $${tx.amount.toLocaleString()}`,
            tx
          });
        }
      });
    }

    const catBudgetEntries = Object.entries(settings.categoryBudgets || {});
    if (catBudgetEntries.length > 0) {
      const fullMonthExpCat = calcStats(mTx).expCat;
      catBudgetEntries.forEach(([catName, limit]) => {
        const lim = Number(limit);
        const spent = Number(fullMonthExpCat?.[catName] || 0);
        if (lim > 0 && spent > lim) {
          a.push({
            id: `catbudget_${catName}`,
            icon: '🚨',
            title: '分類預算超支提醒',
            desc: `「${catName}」本月已花 $${spent.toLocaleString()}，超過上限 $${lim.toLocaleString()}`,
            targetTab: 'home'
          });
        }
      });
    }

    return a;
  }, [data.bills, data.savings, data.events, data.tx, data.accounts, activeAccounts, settings, mTx]);

  const activeAlerts = useMemo(
    () => rawAlerts.filter((a) => !dismissedAlerts.includes(a.id)),
    [rawAlerts, dismissedAlerts]
  );

  const fourSteps = useMemo(() => {
    const calcForAccs = (accs) => {
      const total = accs.reduce((sum, a) => sum + Number(a.budget || 0), 0);
      const bills = data.bills
        .filter((b) => !b.isPaid && b.kind !== 'transfer')
        .reduce((sum, b) => {
          const accIds =
            b.accountIds && b.accountIds.length > 0 ? b.accountIds : [activeAccounts[0]?.id];
          const overlap = accIds.filter((id) => accs.some((sa) => sa.id === id)).length;
          if (overlap === 0) return sum;
          return sum + (Number(b.amount) / accIds.length) * overlap;
        }, 0);
      const savings = data.savings
        .filter((s) => !s.isSaved && accs.some((sa) => sa.id === s.accountId))
        .reduce((sum, s) => sum + Number(s.amount), 0);
      const exp = baseTxs
        .filter(
          (tx) =>
            tx.type === 'expense' &&
            accs.some((sa) => sa.id === tx.accountId) &&
            !tx.tags?.includes('固定帳單') &&
            !tx.tags?.includes('自動存錢')
        )
        .reduce((s, tx) => s + tx.amount, 0);
      const usable = total - bills - savings;
      const remain = usable - exp;
      return { total, bills, savings, usable, exp, remain };
    };

    const joint = calcForAccs(activeAccounts.filter((a) => a.type === 'joint'));
    const personal = calcForAccs(activeAccounts.filter((a) => a.type !== 'joint'));
    const all = calcForAccs(activeAccounts);

    if (all.total === 0) {
      all.total = rollover.budget;
      all.usable = all.total - all.bills - all.savings;
      all.remain = all.usable - all.exp;
    }
    if (joint.total === 0 && personal.total === 0 && all.total > 0) {
      joint.total = Math.round(all.total * 0.7);
      personal.total = all.total - joint.total;
      joint.usable = joint.total - joint.bills - joint.savings;
      joint.remain = joint.usable - joint.exp;
      personal.usable = personal.total - personal.bills - personal.savings;
      personal.remain = personal.usable - personal.exp;
    }

    const current =
      !ui.filterAccount || ui.filterAccount === 'all'
        ? all
        : calcForAccs(activeAccounts.filter((a) => a.id === ui.filterAccount));

    const todayDate = new Date();
    const lastDayOfMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
    const daysLeft = lastDayOfMonth - todayDate.getDate() + 1;
    const safeDailySpend = daysLeft > 0 ? Math.max(0, Math.floor(current.remain / daysLeft)) : 0;

    const monthlyNonEssential = filteredBaseTxs
      .filter((tx) => tx.type === 'expense' && tx.isNonEssential)
      .reduce((s, tx) => s + tx.amount, 0);
    const currentDayOfWeek = todayDate.getDay() === 0 ? 6 : todayDate.getDay() - 1;
    const startOfWeek = new Date(todayDate);
    startOfWeek.setDate(todayDate.getDate() - currentDayOfWeek);
    const weeklyNonEssential = filteredBaseTxs
      .filter(
        (tx) =>
          tx.type === 'expense' && tx.isNonEssential && tx.date >= getLocalYYYYMMDD(startOfWeek)
      )
      .reduce((s, tx) => s + tx.amount, 0);
    const weeklyBudget = Math.max(0, Math.floor(current.usable / 4.3));

    return {
      joint,
      personal,
      current,
      safeDailySpend,
      monthlyNonEssential,
      weeklyNonEssential,
      weeklyBudget
    };
  }, [
    data.bills,
    data.savings,
    rollover.budget,
    baseTxs,
    filteredBaseTxs,
    ui.filterAccount,
    activeAccounts
  ]);

  const scopedTotalAssets =
    !ui.filterAccount || ui.filterAccount === 'all' ? totalAssets : accBal[ui.filterAccount] || 0;
  const selectedAccountName =
    !ui.filterAccount || ui.filterAccount === 'all'
      ? null
      : formatAccountLabel(
          data.accounts.find((a) => a.id === ui.filterAccount),
          { includeCardPrefix: true }
        ) || null;

  return {
    activeAccounts,
    mTx,
    filteredBaseTxs,
    filteredAllTxs,
    displayTx,
    paginatedTx,
    totalPages,
    hStats,
    tStats,
    payerStats,
    prevMonthStats,
    chartData,
    yearTrendData,
    accBal,
    totalAssets,
    scopedTotalAssets,
    selectedAccountName,
    settlement,
    activeAlerts,
    fourSteps
  };
}
