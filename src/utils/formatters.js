export const getLocalYYYYMM = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const getLocalYYYYMMDD = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const getLocalHHmm = (d) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export const calculateDaysDiff = (target) => {
  if (!target) return 0;
  return Math.ceil(
    (new Date(target).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000
  );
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
