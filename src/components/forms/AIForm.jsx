import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, Mic, MicOff, Loader2, Sparkles, Check, Trash2, ArrowLeftRight } from 'lucide-react';
import { formatAccountLabel, getLocalYYYYMMDD, getLocalHHmm } from '../../utils/formatters';
import { hasGeminiKey, parseNaturalLanguageTx } from '../../services/ai';

const AIForm = React.memo(({ cats, accounts, onBack, onSave, onBatchSave, showToast, t }) => {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [parsedItems, setParsedItems] = useState([]);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.lang = 'zh-TW';
      recognitionRef.current.interimResults = false;
      recognitionRef.current.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      recognitionRef.current.onend = () => setIsListening(false);
      recognitionRef.current.onerror = () => setIsListening(false);
    }
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      return showToast('您的瀏覽器不支援語音功能，請用打字的', 'error');
    }
    if (isListening) recognitionRef.current.stop();
    else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleParse = async () => {
    if (!hasGeminiKey()) {
      return showToast('尚未設定 VITE_GEMINI_API_KEY 環境變數', 'error');
    }
    if (!accounts || accounts.length === 0) {
      return showToast('帳戶資料尚在載入中，請稍候一秒再試！', 'error');
    }
    if (!text.trim()) return;
    setLoading(true);
    try {
      const items = await parseNaturalLanguageTx({ text, cats, accounts });
      if (!items || items.length === 0) {
        showToast('無法辨識出有效消費項目，請再描述清楚一點', 'error');
        return;
      }

      const todayStr = getLocalYYYYMMDD(new Date());
      const nowTime = getLocalHHmm(new Date());
      let skippedInvalidTransfer = false;

      const normalized = items
        .filter((r) => Number(r.amount) > 0)
        .map((r, idx) => {
          const type = ['expense', 'income', 'transfer'].includes(r.type) ? r.type : 'expense';
          if (type === 'transfer') {
            if (accounts.length < 2) {
              skippedInvalidTransfer = true;
              return null;
            }
            const fromAcc =
              accounts.find((a) => a.id === r.fromAccountId) ||
              accounts.find((a) => a.id === r.accountId) ||
              accounts[0];
            const toAcc =
              accounts.find((a) => a.id === r.toAccountId && a.id !== fromAcc?.id) ||
              accounts.find((a) => a.id !== fromAcc?.id) ||
              null;
            if (!fromAcc || !toAcc || fromAcc.id === toAcc.id) {
              skippedInvalidTransfer = true;
              return null;
            }
            return {
              _key: `${Date.now()}_${idx}`,
              amount: Number(r.amount),
              category: '',
              type: 'transfer',
              accountId: null,
              fromAccountId: fromAcc.id,
              toAccountId: toAcc.id,
              accountName: `${formatAccountLabel(fromAcc, { includeCardPrefix: true })} → ${formatAccountLabel(toAcc, { includeCardPrefix: true })}`,
              payer: fromAcc.type || 'joint',
              split: 'none',
              splitRatio: null,
              note: r.note || '',
              tags: ['AI記帳'],
              recordDate: r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : todayStr,
              recordTime: nowTime
            };
          }
          const acc = accounts.find((a) => a.id === r.accountId) || accounts[0];
          const fallbackCat =
            type === 'income'
              ? cats?.income?.[0]?.name || '薪資'
              : cats?.expense?.[0]?.name || '其他';
          return {
            _key: `${Date.now()}_${idx}`,
            amount: Number(r.amount),
            category: r.category || fallbackCat,
            type,
            accountId: acc?.id || '',
            accountName: formatAccountLabel(acc, { includeCardPrefix: true }) || '預設帳戶',
            payer: acc ? acc.type : 'joint',
            split: 'none',
            splitRatio: null,
            note: r.note || '',
            tags: ['AI記帳'],
            recordDate: r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : todayStr,
            recordTime: nowTime
          };
        })
        .filter(Boolean);

      if (skippedInvalidTransfer) {
        showToast('辨識到轉帳紀錄，但目前啟用帳戶不足兩個無法轉帳', 'error');
      }

      if (normalized.length === 0) {
        if (!skippedInvalidTransfer) {
          showToast('未解析到有效金額，請確認輸入內容', 'error');
        }
        return;
      }

      const hasTransfer = normalized.some((item) => item.type === 'transfer');
      if (normalized.length === 1 && !hasTransfer) {
        const single = { ...normalized[0] };
        delete single._key;
        delete single.accountName;
        onSave(single);
      } else {
        setParsedItems(normalized);
        showToast(
          hasTransfer
            ? `已解析出 ${normalized.length} 筆紀錄，請確認轉帳方向後入帳！`
            : `已解析出 ${normalized.length} 筆紀錄，請確認後一鍵入帳！`
        );
      }
    } catch (e) {
      showToast(`AI 解析失敗: ${e.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSwapTransferDirection = (key) => {
    setParsedItems((prev) =>
      prev.map((item) => {
        if (item._key !== key || item.type !== 'transfer') return item;
        const nextFromId = item.toAccountId;
        const nextToId = item.fromAccountId;
        const fromAcc = accounts.find((a) => a.id === nextFromId);
        const toAcc = accounts.find((a) => a.id === nextToId);
        return {
          ...item,
          fromAccountId: nextFromId,
          toAccountId: nextToId,
          accountName: `${formatAccountLabel(fromAcc, { includeCardPrefix: true }) || '轉出'} → ${formatAccountLabel(toAcc, { includeCardPrefix: true }) || '轉入'}`,
          payer: fromAcc?.type || 'joint'
        };
      })
    );
  };

  const handleConfirmBatch = async () => {
    if (parsedItems.length === 0) return;
    const cleaned = parsedItems.map((item) => {
      const copy = { ...item };
      delete copy._key;
      delete copy.accountName;
      return copy;
    });
    if (onBatchSave) {
      await onBatchSave(cleaned);
    } else {
      for (const item of cleaned) {
        await onSave(item);
      }
    }
    setParsedItems([]);
  };

  return (
    <div className="space-y-4 flex flex-col h-full pb-8">
      <button
        onClick={onBack}
        className={`text-sm font-bold ${t.textM} mb-1 flex items-center gap-1.5 shrink-0 ${t.hoverPrimaryText} transition-colors`}
      >
        <ChevronLeft className="w-4 h-4" /> 返回手動記帳
      </button>

      {parsedItems.length > 0 ? (
        <div className="space-y-3 flex-1 flex flex-col">
          <div className="flex justify-between items-center px-1">
            <span className={`font-black text-sm ${t.text}`}>
              ✨ AI 解析結果（共 {parsedItems.length} 筆）
            </span>
            <button
              onClick={() => setParsedItems([])}
              className="text-xs font-bold text-rose-500 hover:underline"
            >
              重新輸入
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2.5 hide-scrollbar">
            {parsedItems.map((item) => {
              const isTransfer = item.type === 'transfer';
              return (
                <div
                  key={item._key}
                  className={`hl-card p-4 rounded-2xl border ${t.border} ${t.bg} flex justify-between items-center gap-3`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm">
                        {isTransfer ? '🔁 轉帳' : item.category}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${t.cardInner} border ${t.border} ${t.textM}`}>
                        {item.accountName}
                      </span>
                    </div>
                    <p className={`text-xs font-bold ${t.textM} truncate mt-1`}>
                      {item.recordDate} {item.note && `· ${item.note}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isTransfer && (
                      <button
                        type="button"
                        onClick={() => handleSwapTransferDirection(item._key)}
                        title="互換轉出與轉入帳戶"
                        aria-label="互換轉帳方向"
                        className={`p-1.5 rounded-full ${t.cardInner} border ${t.border} ${t.primaryText} active:scale-90 transition-all`}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span
                      className={`hl-num font-black text-lg ${
                        item.type === 'income'
                          ? 'text-emerald-500'
                          : isTransfer
                            ? t.textM
                            : 'text-rose-500'
                      }`}
                    >
                      {item.type === 'income' ? '+' : isTransfer ? '' : '−'}${item.amount.toLocaleString()}
                    </span>
                    <button
                      onClick={() => setParsedItems((prev) => prev.filter((x) => x._key !== item._key))}
                      className="p-1.5 rounded-full text-stone-400 hover:text-rose-500 active:scale-90 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            onClick={handleConfirmBatch}
            className={`w-full py-4 rounded-[1.35rem] font-black text-base ${t.primary} ${t.primaryBtnText} flex justify-center items-center gap-2 shadow-lg active:scale-[0.98] transition-all hover:brightness-105`}
          >
            <Check className="w-5 h-5" /> 一鍵全部入帳（{parsedItems.length} 筆）
          </button>
        </div>
      ) : (
        <>
          <div className="relative flex-1 min-h-[220px]">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="支援一次說多筆！例如：「早餐 80、加油 1000，還有昨天全聯買菜 450 老婆付的」"
              className={`w-full h-full min-h-[220px] p-5 rounded-[1.75rem] font-bold text-base sm:text-lg resize-none focus:ring-2 ${t.ring} ${t.bg} border ${t.border} outline-none transition-all`}
            />
            <button
              onClick={toggleListening}
              aria-label="語音輸入"
              className={`absolute bottom-5 right-5 p-4 rounded-2xl shadow-lg transition-all ${
                isListening
                  ? 'bg-rose-500 text-white animate-pulse scale-110'
                  : `${t.primary} ${t.primaryBtnText} hover:scale-105 active:scale-90`
              }`}
            >
              {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>
          </div>
          <button
            onClick={handleParse}
            disabled={loading || !text.trim()}
            className={`w-full py-4 rounded-[1.35rem] font-black text-base ${t.primary} ${t.primaryBtnText} flex justify-center items-center gap-2 mt-3 shrink-0 shadow-lg disabled:opacity-50 active:scale-[0.98] transition-all hover:brightness-105`}
          >
            {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <Sparkles className="w-5 h-5" />} 交給 AI 自動解析（支援多筆）
          </button>
        </>
      )}
    </div>
  );
});

export default AIForm;
