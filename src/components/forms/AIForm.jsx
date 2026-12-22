import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, Mic, MicOff, Loader2, Sparkles } from 'lucide-react';
import { getLocalYYYYMMDD, getLocalHHmm } from '../../utils/formatters';
import { hasGeminiKey, parseNaturalLanguageTx } from '../../services/ai';

const AIForm = React.memo(({ cats, accounts, onBack, onSave, showToast, t }) => {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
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
    if (!text.trim()) return;
    setLoading(true);
    try {
      const result = await parseNaturalLanguageTx({ text, cats, accounts });
      const acc = accounts.find((a) => a.id === result.accountId) || accounts[0];
      const autoPayer = acc ? acc.type : 'joint';

      onSave({
        amount: result.amount || 0,
        category: result.category || cats?.expense?.[0]?.name || '其他',
        type: result.type || 'expense',
        accountId: acc?.id || '',
        payer: autoPayer,
        split: 'none',
        splitRatio: null,
        note: result.note || '',
        tags: ['AI記帳'],
        recordDate: getLocalYYYYMMDD(new Date()),
        recordTime: getLocalHHmm(new Date())
      });
    } catch (e) {
      showToast(`AI 解析失敗: ${e.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 flex flex-col h-full pb-8">
      <button
        onClick={onBack}
        className={`text-sm font-bold ${t.textM} mb-2 flex items-center gap-1.5 shrink-0 hover:text-indigo-500 transition-colors`}
      >
        <ChevronLeft className="w-4 h-4" /> 返回手動記帳
      </button>
      <div className="relative flex-1 min-h-[220px]">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="點擊右下角麥克風說話，例如：「昨天去全聯買便當花了 200，老婆付的...」"
          className={`w-full h-full min-h-[220px] p-6 rounded-[2rem] font-bold text-xl resize-none focus:ring-2 ${t.ring} ${t.bg} border ${t.border} outline-none shadow-inner transition-all`}
        />
        <button
          onClick={toggleListening}
          className={`absolute bottom-6 right-6 p-5 rounded-full shadow-[0_10px_25px_rgba(0,0,0,0.15)] transition-all ${
            isListening
              ? 'bg-rose-500 text-white animate-pulse scale-110'
              : `${t.primary} ${t.primaryBtnText} hover:scale-105 active:scale-95`
          }`}
        >
          {isListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
        </button>
      </div>
      <button
        onClick={handleParse}
        disabled={loading || !text.trim()}
        className={`w-full py-5 rounded-2xl font-black text-xl ${t.primary} ${t.primaryBtnText} flex justify-center items-center gap-2 mt-3 shrink-0 shadow-lg disabled:opacity-50 active:scale-95 transition-all hover:brightness-110`}
      >
        {loading ? <Loader2 className="animate-spin w-6 h-6" /> : <Sparkles className="w-6 h-6" />} 交給 AI 自動解析
      </button>
    </div>
  );
});

export default AIForm;
