import { getLocalYYYYMMDD, getLocalYYYYMM } from './formatters';

const escapeCsvField = (value) => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const exportTransactionsToCSV = (txs, accounts) => {
  const BOM = '\uFEFF';
  const headers = ['日期', '時間', '類型', '分類/轉出', '帳戶/轉入', '金額', '備註', '付款人', '結算', '標籤'];
  const rows = txs.map((tx) => {
    const typeLabel = tx.type === 'expense' ? '支出' : tx.type === 'income' ? '收入' : '轉帳';
    const catOrFrom =
      tx.type === 'transfer'
        ? tx.fromAccountId
          ? accounts.find((a) => a.id === tx.fromAccountId)?.name || ''
          : '外部繳款'
        : tx.category || '';
    const accOrTo =
      tx.type === 'transfer'
        ? tx.toAccountId
          ? accounts.find((a) => a.id === tx.toAccountId)?.name || ''
          : tx.tags?.includes('外幣換匯')
            ? '外幣儲備'
            : '外部帳戶'
        : accounts.find((a) => a.id === tx.accountId)?.name || '';
    const payerLabel = tx.payer === 'husband' ? '老公' : tx.payer === 'wife' ? '老婆' : '共同';
    const splitLabel =
      tx.type === 'expense'
        ? tx.split === 'none'
          ? '不平分'
          : tx.split === 'custom'
            ? tx.splitMode === 'amount' && tx.splitExact
              ? `男$${tx.splitExact.h}/女$${tx.splitExact.w}`
              : `男${tx.splitRatio?.h ?? 50}%女${tx.splitRatio?.w ?? 50}%`
            : '平分'
        : '-';
    return [
      tx.date || '',
      tx.recordTime || '',
      typeLabel,
      escapeCsvField(catOrFrom),
      escapeCsvField(accOrTo),
      tx.amount ?? 0,
      escapeCsvField(tx.note || ''),
      payerLabel,
      escapeCsvField(splitLabel),
      escapeCsvField(tx.tags ? tx.tags.join(';') : '')
    ].join(',');
  });

  const csvContent = BOM + headers.join(',') + '\n' + rows.join('\n');
  downloadBlob(csvContent, `HomeLedger_${getLocalYYYYMMDD(new Date())}.csv`, 'text/csv;charset=utf-8;');
};

// RFC 4180 相容 CSV 解析器（支援引號內含逗號與跳脫雙引號）
const parseCSVLine = (line) => {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
};

export const parseCSVTransactions = (csvText, accounts = [], categories = { expense: [], income: [] }) => {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV 內容不足（至少需包含標題列與一筆資料）');
  }

  const defaultAccountId = accounts[0]?.id || 'acc_joint';
  const defaultExpenseCat = categories.expense?.[0]?.name || '其他';
  const defaultIncomeCat = categories.income?.[0]?.name || '其他';

  const parsed = [];
  const errors = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i]);
    if (cols.length < 6) {
      errors.push(`第 ${i + 1} 列欄位不足，已略過`);
      continue;
    }
    const [dateRaw, timeRaw, typeLabel, catOrFrom, accOrTo, amountRaw, noteRaw, payerRaw, , tagsRaw] = cols;
    const dateMatch = dateRaw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (!dateMatch) {
      errors.push(`第 ${i + 1} 列日期格式錯誤 (${dateRaw})，已略過`);
      continue;
    }
    const normalizedDate = `${dateMatch[1]}-${String(dateMatch[2]).padStart(2, '0')}-${String(dateMatch[3]).padStart(2, '0')}`;
    const amount = Number(String(amountRaw).replace(/[$,]/g, ''));
    if (!amount || Number.isNaN(amount) || amount <= 0) {
      errors.push(`第 ${i + 1} 列金額無效 (${amountRaw})，已略過`);
      continue;
    }

    const type =
      typeLabel === '收入' || typeLabel === 'income'
        ? 'income'
        : typeLabel === '轉帳' || typeLabel === 'transfer'
          ? 'transfer'
          : 'expense';

    const payer =
      payerRaw === '老公' || payerRaw === 'husband'
        ? 'husband'
        : payerRaw === '老婆' || payerRaw === 'wife'
          ? 'wife'
          : 'joint';

    const tags = tagsRaw
      ? tagsRaw
          .split(/[;、]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const findAccId = (name) => accounts.find((a) => a.name === name)?.id || defaultAccountId;

    const tx = {
      date: normalizedDate,
      month: normalizedDate.substring(0, 7) || getLocalYYYYMM(new Date()),
      recordTime: timeRaw && /^\d{2}:\d{2}$/.test(timeRaw) ? timeRaw : '12:00',
      type,
      amount,
      note: noteRaw || '',
      payer,
      split: 'none',
      tags: [...new Set([...tags, 'CSV匯入'])]
    };

    if (type === 'transfer') {
      tx.fromAccountId =
        !catOrFrom || ['外部繳款', '外部帳戶'].includes(catOrFrom) ? null : findAccId(catOrFrom);
      tx.toAccountId =
        !accOrTo || ['外幣儲備', '外部帳戶', '外部繳款'].includes(accOrTo) ? null : findAccId(accOrTo);
      tx.category = '';
    } else {
      tx.category = catOrFrom || (type === 'income' ? defaultIncomeCat : defaultExpenseCat);
      tx.accountId = findAccId(accOrTo);
    }

    parsed.push(tx);
  }

  return { records: parsed, errors };
};

// 序列化 Firestore Timestamp 成為 ISO 字串以便 JSON 備份
const serializeValue = (val) => {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object' && typeof val.toDate === 'function') {
    return { __ts: val.toDate().toISOString() };
  }
  if (Array.isArray(val)) return val.map(serializeValue);
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = serializeValue(v);
    }
    return out;
  }
  return val;
};

export const deserializeValue = (val) => {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object' && val.__ts) {
    return new Date(val.__ts);
  }
  if (Array.isArray(val)) return val.map(deserializeValue);
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = deserializeValue(v);
    }
    return out;
  }
  return val;
};

export const exportFullBackupJSON = (data, settings) => {
  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    app: 'home-ledger',
    settings: serializeValue(settings),
    collections: {
      shared_ledger: serializeValue([...(data.tx || []), ...(data.trash || [])]),
      shared_accounts: serializeValue(data.accounts || []),
      shared_bills: serializeValue(data.bills || []),
      shared_savings: serializeValue(data.savings || []),
      shared_notes: serializeValue(data.notes || []),
      shared_shopping: serializeValue(data.shopping || []),
      shared_goals: serializeValue(data.goals || []),
      shared_events: serializeValue(data.events || []),
      shared_templates: serializeValue(data.templates || []),
      shared_fx_reserves: serializeValue(data.fxReserves || []),
      recurring_rules: serializeValue(data.recurringRules || [])
    },
    categories: serializeValue(data.categories),
    tags: serializeValue(data.tags || [])
  };

  downloadBlob(
    JSON.stringify(payload, null, 2),
    `HomeLedger_Backup_${getLocalYYYYMMDD(new Date())}.json`,
    'application/json;charset=utf-8;'
  );
};

export const validateBackupJSON = (jsonText) => {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON 格式無效，請確認檔案是否損毀');
  }
  if (!parsed || parsed.app !== 'home-ledger' || !parsed.collections) {
    throw new Error('這不是有效的 Home Ledger 完整備份檔');
  }
  const colCounts = Object.fromEntries(
    Object.entries(parsed.collections).map(([k, arr]) => [k, Array.isArray(arr) ? arr.length : 0])
  );
  const totalDocs = Object.values(colCounts).reduce((s, n) => s + n, 0);
  return {
    backup: parsed,
    summary: {
      exportedAt: parsed.exportedAt,
      totalDocs,
      colCounts
    }
  };
};

const downloadBlob = (content, filename, mimeType) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
