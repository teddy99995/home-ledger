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

export const generateFinancialAdvice = async ({ tStats, settlement }) => {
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

  const prompt = `這是家庭帳本本期紀錄：總收入${tStats.inc}元，總支出${tStats.exp}元。前三花費:${topExpCats || '無'}。結算:${stext}。請用溫馨朋友語氣給一段60字內理財建議(不列點)。`;
  return callGemini({ contents: [{ parts: [{ text: prompt }] }] });
};

export const parseNaturalLanguageTx = async ({ text, cats, accounts }) => {
  const expenseNames = cats?.expense?.map((c) => c.name).join(',') || '餐飲,其他';
  const accountList = accounts.map((a) => `${a.name}:${a.id}`).join(',');
  const prompt = `請將以下語言記帳轉換為JSON。語言：「${text}」。這是家庭帳本。必填欄位：amount(數字), category(從[${expenseNames}]選), type('expense'/'income'/'transfer'), accountId(請挑選最合理的帳戶 ID: [${accountList}]), note(備註)。若無法判斷則填預設值。`;

  const rawText = await callGemini({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' }
  });
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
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
