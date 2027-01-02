import { formatAccountLabel, getLocalYYYYMMDD, getLocalYYYYMM } from '../utils/formatters';

const GEMINI_API_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) || '';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';

export const hasGeminiKey = () => Boolean(GEMINI_API_KEY);

export const fetchWithBackoff = async (url, options, retries = 3) => {
  const delays = [1000, 2000, 4000];
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, options);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP error! status: ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, delays[i]));
    }
  }
};

const callGemini = async (payload) => {
  if (!GEMINI_API_KEY) {
    throw new Error('尚未設定 VITE_GEMINI_API_KEY，請先確認環境變數');
  }
  const options = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-goog-api-key': GEMINI_API_KEY
    },
    body: JSON.stringify(payload)
  };
  const resData = await fetchWithBackoff(GEMINI_URL, options);
  if (!resData?.candidates?.[0]?.content?.parts?.[0]?.text) {
    throw new Error('API 回傳格式錯誤或遭拒絕，請確認金鑰權限');
  }
  return resData.candidates[0].content.parts[0].text;
};

export const generateFinancialAdvice = async ({ tStats, settlement, prevStats }) => {
  const topExpCats = Object.entries(tStats.expCat || {})
    .map(([name, val]) => ({ name, val }))
    .sort((a, b) => b.val - a.val)
    .slice(0, 3)
    .map((c) => `${c.name}(${Math.round((c.val / (tStats.exp || 1)) * 100)}%)`)
    .join('、');

  let stext = '無欠款';
  if (settlement.status !== 'settled') {
    stext =
      settlement.who === 'husband'
        ? `老公需給老婆${Math.round(settlement.amt)}元`
        : `老婆需給老公${Math.round(settlement.amt)}元`;
  }

  const prevInfo =
    prevStats && prevStats.exp > 0 ? `上期支出${prevStats.exp}元。` : '';

  const prompt = `這是家庭帳本本期紀錄：總收入${tStats.inc}元，總支出${tStats.exp}元。${prevInfo}前三花費:${topExpCats || '無'}。結算:${stext}。請用溫馨朋友語氣給一段70字內理財建議(不列點)。`;
  return callGemini({ contents: [{ parts: [{ text: prompt }] }] });
};

// 支援自然語言「一次解析單筆或多筆」交易
export const parseNaturalLanguageTx = async ({ text, cats, accounts }) => {
  const expenseNames = cats?.expense?.map((c) => c.name).join(',') || '餐飲,其他';
  const incomeNames = cats?.income?.map((c) => c.name).join(',') || '薪資,其他';
  const accountList = accounts
    .map((a) => `${formatAccountLabel(a, { includeCardPrefix: true })}:${a.id}`)
    .join(',');
  const todayStr = getLocalYYYYMMDD(new Date());

  const prompt = `請將以下家庭帳本的語音/文字內容解析為 JSON 物件，格式必須為 {"items": [ ... ]}。
若句子中包含多筆消費（例如「早餐80、加油1000、全聯450」），請拆分成多個物件放在 items 陣列中。
今天日期是 ${todayStr}（若提到「昨天」「前天」請自動推算 YYYY-MM-DD 日期）。
每筆物件欄位：
- amount (數字，必填)
- type ('expense' | 'income' | 'transfer')
- category (支出從 [${expenseNames}] 選；收入從 [${incomeNames}] 選；轉帳填空字串 "")
- accountId (支出/收入時挑選最合理的帳戶 ID：[${accountList}])
- fromAccountId (僅轉帳時填寫：轉出帳戶 ID，從 [${accountList}] 選)
- toAccountId (僅轉帳時填寫：轉入帳戶 ID，從 [${accountList}] 選)
- note (簡短品項或備註)
- date (YYYY-MM-DD，預設 ${todayStr})

內容：「${text}」`;

  const rawText = await callGemini({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' }
  });
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);

  if (Array.isArray(parsed?.items)) return parsed.items;
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === 'object' && parsed.amount !== undefined) return [parsed];
  return [];
};

// 自然語言財務問答助手（彙整近 6 個月與當期明細摘要回答問題）
export const askFinancialAssistant = async ({ question, allTxs, accounts, settings }) => {
  const now = new Date();
  const monthlySummary = [];
  for (let offset = 0; offset < 6; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const ym = getLocalYYYYMM(d);
    const mTxs = allTxs.filter((tx) => tx.month === ym && tx.type !== 'transfer');
    let inc = 0;
    let exp = 0;
    const catMap = {};
    mTxs.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') inc += amt;
      else if (tx.type === 'expense') {
        exp += amt;
        catMap[tx.category] = (catMap[tx.category] || 0) + amt;
      }
    });
    monthlySummary.push({ ym, inc, exp, net: inc - exp, expByCat: catMap });
  }

  const recentTxs = allTxs.slice(0, 40).map((tx) => ({
    d: tx.date,
    t: tx.type,
    c: tx.category,
    a: tx.amount,
    n: tx.note || '',
    p: tx.payer || 'joint'
  }));

  const contextObj = {
    today: getLocalYYYYMMDD(now),
    monthlyBudget: settings.monthlyBudget,
    categoryBudgets: settings.categoryBudgets || {},
    accounts: accounts.map((a) => ({ name: a.name, type: a.type })),
    last6Months: monthlySummary,
    recent40Txs: recentTxs
  };

  const prompt = `你是「Home Ledger」家庭帳本的專屬 AI 財務助理。請根據以下 JSON 帳務資料，用親切、精準的繁體中文回答使用者的問題（控制在 150 字內，列出關鍵數字，不要捏造資料中不存在的紀錄）：

帳務資料：
${JSON.stringify(contextObj)}

使用者提問：「${question}」`;

  return callGemini({ contents: [{ parts: [{ text: prompt }] }] });
};

export const parseReceiptImage = async ({ mimeType, base64Data }) => {
  const rawText = await callGemini({
    contents: [
      {
        parts: [
          {
            text: '請分析這張收據/發票，並回傳 JSON 格式。包含：amount (數字，總金額), note (字串，商店名稱或購買品項)。若無法辨識則留空。'
          },
          { inlineData: { mimeType, data: base64Data } }
        ]
      }
    ],
    generationConfig: { responseMimeType: 'application/json' }
  });
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
};
