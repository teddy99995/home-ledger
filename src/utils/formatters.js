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

// 計算信用卡帳單週期（本期已出帳、未出帳、距繳款日天數、剩餘分期總覽）
export const calcCreditCardSummary = (card, allTxs = [], today = new Date()) => {
  const billingDay = Math.min(28, Math.max(1, Number(card.billingDay) || 1));
  const paymentDay = Number(card.paymentDay) || null;
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  // 最近一個已結帳日（若今天 >= billingDay，為本月 billingDay；否則為上月 billingDay）
  const lastStatementDate =
    d >= billingDay ? new Date(y, m, billingDay) : new Date(y, m - 1, billingDay);
  const prevStatementDate = new Date(
    lastStatementDate.getFullYear(),
    lastStatementDate.getMonth() - 1,
    billingDay
  );
  const billedStart = new Date(prevStatementDate);
  billedStart.setDate(billedStart.getDate() + 1);

  const unbilledStart = new Date(lastStatementDate);
  unbilledStart.setDate(unbilledStart.getDate() + 1);
  const nextStatementDate = new Date(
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
  let futureInstallmentCount = 0;
  let futureInstallmentAmount = 0;

  allTxs.forEach((tx) => {
    if (tx.accountId !== card.id || tx.type !== 'expense' || !tx.date) return;
    const amt = Number(tx.amount) || 0;
    if (tx.date >= billedStartStr && tx.date <= lastStatementStr) {
      billedAmount += amt;
    } else if (tx.date >= unbilledStartStr && tx.date <= nextStatementStr) {
      unbilledAmount += amt;
    }
    if (tx.date > todayStr && /\(\d+\/\d+期\)/.test(tx.note || '')) {
      futureInstallmentCount += 1;
      futureInstallmentAmount += amt;
    }
  });

  // 計算距離下次繳款日的天數
  let daysUntilPayment = null;
  if (paymentDay) {
    const thisMonthPay = new Date(y, m, Math.min(28, paymentDay));
    const nextPay =
      thisMonthPay >= new Date(y, m, d)
        ? thisMonthPay
        : new Date(y, m + 1, Math.min(28, paymentDay));
    daysUntilPayment = Math.ceil((nextPay.setHours(0, 0, 0, 0) - new Date(y, m, d).setHours(0, 0, 0, 0)) / 86400000);
  }

  return {
    billedRange: `${billedStartStr.substring(5).replace('-', '/')} ~ ${lastStatementStr.substring(5).replace('-', '/')}`,
    unbilledRange: `${unbilledStartStr.substring(5).replace('-', '/')} ~ ${nextStatementStr.substring(5).replace('-', '/')}`,
    billedAmount,
    unbilledAmount,
    futureInstallmentCount,
    futureInstallmentAmount,
    daysUntilPayment
  };
};

export const PRIVACY_MASK = '••••';
export const maskAmount = (formatted, isPrivacy) => (isPrivacy ? PRIVACY_MASK : formatted);

