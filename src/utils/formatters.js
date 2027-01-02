export const getLocalYYYYMM = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const getLocalYYYYMMDD = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const getLocalHHmm = (d) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export const calculateDaysDiff = (target) => {
  if (!target) return 0;
  let targetDate;
  if (typeof target === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(target)) {
    const [y, m, d] = target.split('-').map(Number);
    targetDate = new Date(y, m - 1, d);
  } else {
    targetDate = new Date(target);
  }
  if (Number.isNaN(targetDate.getTime())) return 0;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  targetDate.setHours(0, 0, 0, 0);
  return Math.round((targetDate - now) / 86400000);
};

// 純安全四則運算解析器（完全取代 new Function / eval，支援加減乘除與括號）
export const safeEvaluateMath = (str) => {
  if (!str) return '';
  const cleaned = String(str).replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!/^[0-9+\-*/.()]+$/.test(cleaned)) return String(str);
  try {
    const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/()])/g);
    if (!tokens) return String(str);
    let pos = 0;

    const parseExpr = () => {
      let val = parseTerm();
      while (tokens[pos] === '+' || tokens[pos] === '-') {
        const op = tokens[pos++];
        const right = parseTerm();
        val = op === '+' ? val + right : val - right;
      }
      return val;
    };

    const parseTerm = () => {
      let val = parseFactor();
      while (tokens[pos] === '*' || tokens[pos] === '/') {
        const op = tokens[pos++];
        const right = parseFactor();
        if (op === '/' && right === 0) return NaN;
        val = op === '*' ? val * right : val / right;
      }
      return val;
    };

    const parseFactor = () => {
      if (tokens[pos] === '+') {
        pos++;
        return parseFactor();
      }
      if (tokens[pos] === '-') {
        pos++;
        return -parseFactor();
      }
      if (tokens[pos] === '(') {
        pos++;
        const val = parseExpr();
        if (tokens[pos] === ')') pos++;
        return val;
      }
      const num = parseFloat(tokens[pos++]);
      return Number.isNaN(num) ? NaN : num;
    };

    const result = parseExpr();
    if (pos !== tokens.length || Number.isNaN(result) || !Number.isFinite(result)) {
      return String(str);
    }
    return String(Math.round(result * 100) / 100);
  } catch {
    return String(str);
  }
};

// 統一判斷是否為外幣交易 (優先讀取結構化欄位，並相容舊資料備註正則)
export const isForeignTx = (tx) =>
  Boolean(tx?.foreignCurrency?.code) ||
  Boolean(tx?.note && tx.note.match(/\[.*? [A-Z]{3} [\d.]+\]/));

export const calcStats = (txs = []) =>
  txs.reduce(
    (s, t) => {
      if (t.type === 'transfer') return s;
      const amt = Number(t.amount) || 0;
      if (t.type === 'expense') {
        s.exp += amt;
        s.expCat[t.category] = (s.expCat[t.category] || 0) + amt;
      } else if (t.type === 'income') {
        s.inc += amt;
        s.incCat[t.category] = (s.incCat[t.category] || 0) + amt;
      }
      return s;
    },
    { exp: 0, inc: 0, expCat: {}, incCat: {} }
  );

export const calcPayerStats = (txs = []) => {
  const result = {
    husband: { amount: 0, count: 0 },
    wife: { amount: 0, count: 0 },
    joint: { amount: 0, count: 0 },
    total: 0
  };
  txs.forEach((t) => {
    if (t.type !== 'expense') return;
    const amt = Number(t.amount) || 0;
    const key = t.payer === 'husband' ? 'husband' : t.payer === 'wife' ? 'wife' : 'joint';
    result[key].amount += amt;
    result[key].count += 1;
    result.total += amt;
  });
  return result;
};

// 計算 MoM 漲跌幅百分比（回傳 null 表示上期無資料）
export const calcPercentChange = (current, previous) => {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;
  if (prev <= 0) return null;
  return Math.round(((cur - prev) / prev) * 100);
};

// 依指定年／月產生安全日期（若 29-31 號超過當月天數，自動順壓至月底）
const makeClampedDate = (year, monthIndex, day) => {
  const normalized = new Date(year, monthIndex, 1);
  const y = normalized.getFullYear();
  const m = normalized.getMonth();
  const maxDay = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(Math.max(1, day), maxDay));
};

// 計算信用卡帳單週期（本期已出帳、未出帳、距繳款日天數、剩餘分期總覽；支援 29–31 號月底順壓與刷退抵減）
export const calcCreditCardSummary = (card, allTxs = [], today = new Date()) => {
  const rawBillingDay = Number(card.billingDay);
  const hasBillingDay = Number.isFinite(rawBillingDay) && rawBillingDay >= 1 && rawBillingDay <= 31;
  const billingDay = hasBillingDay ? Math.floor(rawBillingDay) : 1;

  const rawPaymentDay = Number(card.paymentDay);
  const hasPaymentDay = Number.isFinite(rawPaymentDay) && rawPaymentDay >= 1 && rawPaymentDay <= 31;
  const paymentDay = hasPaymentDay ? Math.floor(rawPaymentDay) : null;

  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  const currentYm = getLocalYYYYMM(today);
  const prevMonthDate = new Date(y, m - 1, 1);
  const prevYm = getLocalYYYYMM(prevMonthDate);

  const thisMonthBilling = makeClampedDate(y, m, billingDay);
  // 最近一個已結帳日（若今天 >= 本月結帳日，為本月結帳日；否則為上月結帳日）
  const lastStatementDate =
    d >= thisMonthBilling.getDate() ? thisMonthBilling : makeClampedDate(y, m - 1, billingDay);
  const prevStatementDate = makeClampedDate(
    lastStatementDate.getFullYear(),
    lastStatementDate.getMonth() - 1,
    billingDay
  );
  const billedStart = new Date(prevStatementDate);
  billedStart.setDate(billedStart.getDate() + 1);

  const unbilledStart = new Date(lastStatementDate);
  unbilledStart.setDate(unbilledStart.getDate() + 1);
  const nextStatementDate = makeClampedDate(
    lastStatementDate.getFullYear(),
    lastStatementDate.getMonth() + 1,
    billingDay
  );

  const billedStartStr = getLocalYYYYMMDD(billedStart);
  const lastStatementStr = getLocalYYYYMMDD(lastStatementDate);
  const unbilledStartStr = getLocalYYYYMMDD(unbilledStart);
  const nextStatementStr = getLocalYYYYMMDD(nextStatementDate);
  const todayStr = getLocalYYYYMMDD(today);

  let billedAmount = 0;
  let unbilledAmount = 0;
  let currentMonthRaw = 0;
  let prevMonthRaw = 0;
  let totalCardTxCount = 0;
  let futureInstallmentCount = 0;
  let futureInstallmentAmount = 0;

  allTxs.forEach((tx) => {
    if (
      tx.accountId === card.id ||
      tx.fromAccountId === card.id ||
      tx.toAccountId === card.id
    ) {
      totalCardTxCount += 1;
    }
    if (
      tx.accountId !== card.id ||
      (tx.type !== 'expense' && tx.type !== 'income') ||
      !tx.date
    ) {
      return;
    }
    const amt = Number(tx.amount) || 0;
    const delta = tx.type === 'income' ? -amt : amt;
    const txYm = tx.month || tx.date.substring(0, 7);
    if (txYm === currentYm) {
      currentMonthRaw += delta;
    } else if (txYm === prevYm) {
      prevMonthRaw += delta;
    }
    if (tx.date >= billedStartStr && tx.date <= lastStatementStr) {
      billedAmount += delta;
    } else if (tx.date >= unbilledStartStr && tx.date <= nextStatementStr) {
      unbilledAmount += delta;
    }
    if (tx.type === 'expense' && tx.date > todayStr && /\(\d+\/\d+期\)/.test(tx.note || '')) {
      futureInstallmentCount += 1;
      futureInstallmentAmount += amt;
    }
  });

  // 計算距離下次繳款日的天數與「結帳日 → 繳款日」週期進度
  let daysUntilPayment = null;
  let nextPaymentLabel = null;
  let cycleProgressPct;
  const todayStart = new Date(y, m, d);
  todayStart.setHours(0, 0, 0, 0);
  const lastStmtStart = new Date(
    lastStatementDate.getFullYear(),
    lastStatementDate.getMonth(),
    lastStatementDate.getDate()
  );
  lastStmtStart.setHours(0, 0, 0, 0);

  if (paymentDay) {
    const thisMonthPay = makeClampedDate(y, m, paymentDay);
    thisMonthPay.setHours(0, 0, 0, 0);
    const nextPay =
      thisMonthPay >= todayStart ? thisMonthPay : makeClampedDate(y, m + 1, paymentDay);
    nextPay.setHours(0, 0, 0, 0);
    daysUntilPayment = Math.ceil((nextPay - todayStart) / 86400000);
    nextPaymentLabel = getLocalYYYYMMDD(nextPay).substring(5).replace('-', '/');

    // 若上次結帳日在繳款日之前，以「上次結帳日 → 下次繳款日」計算進度；否則以「上月繳款日 → 下次繳款日」
    const spanStart =
      lastStmtStart < nextPay
        ? lastStmtStart
        : makeClampedDate(nextPay.getFullYear(), nextPay.getMonth() - 1, paymentDay);
    spanStart.setHours(0, 0, 0, 0);
    const totalSpan = Math.max(1, Math.round((nextPay - spanStart) / 86400000));
    const elapsedSpan = Math.round((todayStart - spanStart) / 86400000);
    cycleProgressPct = Math.min(100, Math.max(0, Math.round((elapsedSpan / totalSpan) * 100)));
  } else {
    const nextStmtStart = new Date(
      nextStatementDate.getFullYear(),
      nextStatementDate.getMonth(),
      nextStatementDate.getDate()
    );
    nextStmtStart.setHours(0, 0, 0, 0);
    const totalSpan = Math.max(1, Math.round((nextStmtStart - lastStmtStart) / 86400000));
    const elapsedSpan = Math.round((todayStart - lastStmtStart) / 86400000);
    cycleProgressPct = Math.min(100, Math.max(0, Math.round((elapsedSpan / totalSpan) * 100)));
  }

  return {
    hasBillingDay,
    hasPaymentDay,
    statementKey: lastStatementStr,
    lastStatementLabel: lastStatementStr.substring(5).replace('-', '/'),
    nextStatementLabel: nextStatementStr.substring(5).replace('-', '/'),
    nextPaymentLabel,
    cycleProgressPct,
    billedRange: `${billedStartStr.substring(5).replace('-', '/')} ~ ${lastStatementStr.substring(5).replace('-', '/')}`,
    unbilledRange: `${unbilledStartStr.substring(5).replace('-', '/')} ~ ${nextStatementStr.substring(5).replace('-', '/')}`,
    billedAmount: Math.max(0, billedAmount),
    unbilledAmount: Math.max(0, unbilledAmount),
    currentMonthLabel: `${m + 1}月`,
    prevMonthLabel: `${prevMonthDate.getMonth() + 1}月`,
    currentMonthSpend: Math.max(0, currentMonthRaw),
    prevMonthSpend: Math.max(0, prevMonthRaw),
    totalCardTxCount,
    futureInstallmentCount,
    futureInstallmentAmount,
    daysUntilPayment
  };
};

export const getAccountOwnerMeta = (account) => {
  const t = account?.type || 'joint';
  if (t === 'husband') {
    return {
      id: 'husband',
      label: '老公',
      emoji: '👨',
      badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border border-sky-400/25',
      onCardClass: 'bg-sky-400/25 text-sky-50 border border-sky-300/35',
      activeBadgeClass: 'bg-white/25 text-current border border-white/25'
    };
  }
  if (t === 'wife') {
    return {
      id: 'wife',
      label: '老婆',
      emoji: '👩',
      badgeClass: 'bg-pink-500/15 text-pink-600 dark:text-pink-300 border border-pink-400/25',
      onCardClass: 'bg-pink-400/25 text-pink-50 border border-pink-300/35',
      activeBadgeClass: 'bg-white/25 text-current border border-white/25'
    };
  }
  return {
    id: 'joint',
    label: '共同',
    emoji: '🏠',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-400/25',
    onCardClass: 'bg-white/15 text-white/90 border border-white/20',
    activeBadgeClass: 'bg-white/25 text-current border border-white/25'
  };
};

export const accountNeedsOwnerBadge = (account) => {
  if (!account) return false;
  const name = String(account.name || '').trim();
  if (!name) return false;
  const owner = getAccountOwnerMeta(account);
  return !name.includes(owner.label);
};

export const formatAccountLabel = (
  account,
  { includeOwner = true, includeCardPrefix = false } = {}
) => {
  if (!account) return '';
  const name = String(account.name || '').trim();
  const prefix = includeCardPrefix && account.isCredit ? '💳 ' : '';
  if (!includeOwner || !accountNeedsOwnerBadge(account)) return `${prefix}${name}`;
  const owner = getAccountOwnerMeta(account);
  return `${prefix}${name} · ${owner.label}`;
};

export const OWNER_FILTER_PREFIX = 'owner:';
export const makeOwnerFilterId = (ownerId) => `${OWNER_FILTER_PREFIX}${ownerId}`;

export const parseAccountFilter = (filterValue, accounts = []) => {
  const safeAccounts = Array.isArray(accounts) ? accounts : [];
  if (!filterValue || filterValue === 'all') {
    return {
      mode: 'all',
      ownerId: null,
      account: null,
      matchedAccounts: safeAccounts,
      matchingIds: new Set(safeAccounts.map((a) => a.id))
    };
  }
  const rawStr = String(filterValue);
  if (rawStr.startsWith(OWNER_FILTER_PREFIX)) {
    const raw = rawStr.slice(OWNER_FILTER_PREFIX.length);
    const ownerId = ['husband', 'wife', 'joint'].includes(raw) ? raw : 'joint';
    const matchedAccounts = safeAccounts.filter((a) => (a.type || 'joint') === ownerId);
    if (safeAccounts.length > 0 && matchedAccounts.length === 0) {
      return {
        mode: 'all',
        ownerId: null,
        account: null,
        matchedAccounts: safeAccounts,
        matchingIds: new Set(safeAccounts.map((a) => a.id))
      };
    }
    return {
      mode: 'owner',
      ownerId,
      account: null,
      matchedAccounts,
      matchingIds: new Set(matchedAccounts.map((a) => a.id))
    };
  }
  const account = safeAccounts.find((a) => a.id === filterValue) || null;
  if (!account) {
    if (safeAccounts.length === 0) {
      return {
        mode: 'single',
        ownerId: null,
        account: null,
        matchedAccounts: [],
        matchingIds: new Set([filterValue])
      };
    }
    return {
      mode: 'all',
      ownerId: null,
      account: null,
      matchedAccounts: safeAccounts,
      matchingIds: new Set(safeAccounts.map((a) => a.id))
    };
  }
  return {
    mode: 'single',
    ownerId: account.type || 'joint',
    account,
    matchedAccounts: [account],
    matchingIds: new Set([account.id])
  };
};

export const formatFilterScopeLabel = (filterValue, accounts = []) => {
  const scope = parseAccountFilter(filterValue, accounts);
  if (scope.mode === 'all') return null;
  if (scope.mode === 'owner') {
    const meta = getAccountOwnerMeta({ type: scope.ownerId });
    return `${meta.emoji} ${meta.label}全部帳戶`;
  }
  return scope.account ? formatAccountLabel(scope.account, { includeCardPrefix: true }) : null;
};

export const PRIVACY_MASK = '••••';
export const maskAmount = (formatted, isPrivacy) => (isPrivacy ? PRIVACY_MASK : formatted);

// 計算外幣儲備持有總額、移動加權平均匯率（無成本之本身自有外幣不稀釋換匯均價）、自動扣減旅行消費與未實現匯兌損益
export const calcFxReserveSummary = (reserve, allTxs = []) => {
  const code = String(reserve?.code || reserve?.id || '').trim().toUpperCase();
  const rawRecords = Array.isArray(reserve?.records) ? reserve.records : [];

  // 收集有勾選「從外幣儲備扣除」的記帳支出（刪除或取消勾選後自動恢復餘額）
  const linkedSpends = [];
  if (code && Array.isArray(allTxs) && allTxs.length > 0) {
    allTxs.forEach((tx) => {
      if (
        tx?.type === 'expense' &&
        !tx?.isDeleted &&
        tx?.foreignCurrency?.deductFromReserve === true &&
        String(tx.foreignCurrency.code || '').toUpperCase() === code &&
        Number(tx.foreignCurrency.amount) > 0
      ) {
        linkedSpends.push({
          id: `tx_${tx.id}`,
          txId: tx.id,
          kind: 'tx_spend',
          foreignAmt: Number(tx.foreignCurrency.amount),
          rate: Number(tx.foreignCurrency.rate) || 0,
          twdAmt: Number(tx.amount) || 0,
          date: tx.date || '',
          note: String(tx.note || '').replace(/^\[[^\]]+\s[A-Z]{3}\s[\d.]+\]\s*/, '').trim(),
          category: tx.category || '',
          createdAt: tx.createdAt?.toMillis?.() || Number(tx.createdAt) || 0
        });
      }
    });
  }

  const combined = [...rawRecords, ...linkedSpends];
  const isInflow = (k) => k === 'exchange' || k === 'owned' || k === 'swap_in';
  const sorted = combined.sort((a, b) => {
    const da = a?.date || '';
    const db = b?.date || '';
    if (da !== db) return da.localeCompare(db);
    // 同日先計入換匯／自有／換入，再計入提取／換出／消費，避免同日換匯立即消費誤判透支
    const pa = isInflow(a?.kind) ? 0 : 1;
    const pb = isInflow(b?.kind) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return (Number(a?.createdAt) || 0) - (Number(b?.createdAt) || 0);
  });

  let holding = 0;
  let costedQty = 0;
  let costTwd = 0;
  let ownedFreeQty = 0;
  let exchangeCount = 0;
  let ownedCount = 0;
  let withdrawCount = 0;
  let swapCount = 0;
  let txSpendCount = 0;
  let spentFromTx = 0;

  sorted.forEach((r) => {
    const amt = Number(r?.foreignAmt) || 0;
    if (amt <= 0) return;
    const rate = Number(r?.rate) || 0;
    const twd = Number(r?.twdAmt) || (rate > 0 ? Math.round(amt * rate) : 0);

    if (r.kind === 'exchange' || r.kind === 'swap_in') {
      exchangeCount += 1;
      if (r.kind === 'swap_in') swapCount += 1;
      holding += amt;
      if (twd > 0) {
        costedQty += amt;
        costTwd += twd;
      } else {
        ownedFreeQty += amt;
      }
    } else if (r.kind === 'owned') {
      ownedCount += 1;
      holding += amt;
      if (twd > 0) {
        costedQty += amt;
        costTwd += twd;
      } else {
        ownedFreeQty += amt;
      }
    } else if (r.kind === 'withdraw' || r.kind === 'tx_spend' || r.kind === 'swap_out') {
      if (r.kind === 'tx_spend') {
        txSpendCount += 1;
        spentFromTx += amt;
      } else if (r.kind === 'swap_out') {
        swapCount += 1;
      } else {
        withdrawCount += 1;
      }
      if (holding > 0) {
        const actualCovered = Math.min(amt, holding);
        const ratio = actualCovered / holding;
        costTwd -= costTwd * ratio;
        costedQty -= costedQty * ratio;
        ownedFreeQty -= ownedFreeQty * ratio;
      }
      holding -= amt;
      if (holding <= 1e-6) {
        costedQty = 0;
        costTwd = 0;
        ownedFreeQty = 0;
        if (Math.abs(holding) < 1e-6) holding = 0;
      }
    }
  });

  const safeHolding = Number(holding.toFixed(2));
  const safeCostedQty = Number(costedQty.toFixed(2));
  const safeOwnedFreeQty = Number(ownedFreeQty.toFixed(2));
  const roundedCostTwd = Math.round(costTwd);
  const avgRate = safeCostedQty > 0 ? Number((costTwd / safeCostedQty).toFixed(4)) : 0;
  const marketRate = Number(reserve?.marketRate) || 0;
  const effectiveRate = marketRate > 0 ? marketRate : avgRate;
  const estTwdValue = safeHolding > 0 && effectiveRate > 0 ? Math.round(safeHolding * effectiveRate) : 0;
  const hasPnl = avgRate > 0 && marketRate > 0 && safeCostedQty > 0;
  const unrealizedDiffTwd = hasPnl ? Math.round(safeCostedQty * marketRate) - roundedCostTwd : null;
  const unrealizedDiffPct = hasPnl ? Number((((marketRate - avgRate) / avgRate) * 100).toFixed(1)) : null;

  const sortedLinkedSpends = [...linkedSpends].sort((a, b) => {
    const da = a.date || '';
    const db = b.date || '';
    if (da !== db) return db.localeCompare(da);
    return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });

  return {
    holding: safeHolding,
    costedQty: safeCostedQty,
    ownedFreeQty: safeOwnedFreeQty,
    costTwd: roundedCostTwd,
    avgRate,
    marketRate,
    effectiveRate,
    estTwdValue,
    unrealizedDiffTwd,
    unrealizedDiffPct,
    exchangeCount,
    ownedCount,
    withdrawCount,
    swapCount,
    txSpendCount,
    spentFromTx: Number(spentFromTx.toFixed(2)),
    linkedSpends: sortedLinkedSpends,
    isOverdrawn: safeHolding < 0,
    recordCount: rawRecords.length
  };
};

// 解析旅行模式實際生效幣別清單（若幣別存在於外幣儲備，自動套用儲備即時均價與連結資訊）
export const resolveEffectiveTravelCurrencies = (settings, fxReserves = [], allTxs = []) => {
  const reserveMap = new Map();
  (fxReserves || []).forEach((r) => {
    const code = String(r?.code || r?.id || '').trim().toUpperCase();
    if (!code) return;
    reserveMap.set(code, {
      reserve: r,
      summary: calcFxReserveSummary(r, allTxs)
    });
  });

  const rawList =
    settings?.travelCurrencies ||
    (settings?.travelCurrency ? [{ code: settings.travelCurrency, rate: settings.travelRate }] : []);

  return rawList.map((c) => {
    const code = String(c?.code || '').trim().toUpperCase();
    const resEntry = reserveMap.get(code) || null;
    if (resEntry) {
      return {
        ...c,
        code,
        rate: resEntry.summary.avgRate || resEntry.summary.marketRate || Number(c?.rate) || 1,
        linkedReserve: true,
        reserveSummary: resEntry.summary,
        reserve: resEntry.reserve
      };
    }
    return {
      ...c,
      code,
      rate: Number(c?.rate) || 1,
      linkedReserve: false,
      reserveSummary: null,
      reserve: null
    };
  });
};



