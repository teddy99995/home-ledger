import React, { useState } from 'react';

const BarcodeDisplay = ({ code }) => {
  const safeCode = code ? encodeURIComponent(code) : '';
  const barcodeUrl = safeCode
    ? `https://bwipjs-api.metafloor.com/?bcid=code39&text=${safeCode}&scale=3&height=12&includetext=false`
    : null;
  return (
    <div className="mb-4">
      <div className="bg-white border-2 border-stone-200 rounded-3xl p-6 flex flex-col items-center justify-center shadow-sm min-h-[140px] relative overflow-hidden">
        {barcodeUrl ? (
          <img
            src={barcodeUrl}
            alt="Barcode"
            className="w-full h-24 object-contain mb-4 mix-blend-multiply relative z-10"
          />
        ) : (
          <div className="flex gap-1.5 h-16 mb-4 w-full justify-center opacity-30 relative z-10">
            {[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1].map((v, i) => (
              <div key={i} className={`w-1.5 h-full ${v ? 'bg-[#2A2623]' : 'bg-transparent'}`} />
            ))}
          </div>
        )}
        <span className="font-mono font-black text-2xl text-[#2A2623] tracking-[0.2em] relative z-10">
          {code || '尚未設定'}
        </span>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-stone-50/50 pointer-events-none" />
      </div>
    </div>
  );
};

const BarcodeForm = React.memo(({ codes, onSave, t }) => {
  const [tab, setTab] = useState('h');
  const [h, setH] = useState(codes.h || '');
  const [w, setW] = useState(codes.w || '');
  const [mode, setMode] = useState('view');

  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className={`flex ${t.bg} p-1.5 rounded-2xl shadow-sm`}>
        <button
          onClick={() => setTab('h')}
          className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all ${
            tab === 'h' ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          👨 老公
        </button>
        <button
          onClick={() => setTab('w')}
          className={`flex-1 py-3 text-sm font-bold rounded-xl transition-all ${
            tab === 'w' ? `${t.cardInner} shadow-md ${t.text}` : t.textM
          }`}
        >
          👩 老婆
        </button>
      </div>
      {mode === 'view' ? (
        <div className={`p-6 rounded-[2rem] ${t.bg} border ${t.border} space-y-6 shadow-sm`}>
          <BarcodeDisplay code={tab === 'h' ? h : w} />
          <button
            onClick={() => setMode('edit')}
            className={`w-full py-4 rounded-[1.25rem] font-bold text-sm border ${t.border} ${t.cardInner} ${t.text} shadow-sm active:scale-95 transition-all hover:border-indigo-500/30`}
          >
            設定 / 修改條碼
          </button>
        </div>
      ) : (
        <div className={`p-6 rounded-[2rem] ${t.bg} border ${t.border} space-y-6 shadow-sm`}>
          <div className="space-y-2">
            <label className={`text-xs font-bold ${t.textM} px-1`}>
              {tab === 'h' ? '老公' : '老婆'} 手機條碼
            </label>
            <input
              value={tab === 'h' ? h : w}
              onChange={(e) =>
                tab === 'h'
                  ? setH(e.target.value.toUpperCase())
                  : setW(e.target.value.toUpperCase())
              }
              className={`w-full p-4 rounded-xl uppercase font-mono text-lg font-bold ${t.cardInner} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
              placeholder="/..."
            />
          </div>
          <button
            onClick={() => {
              onSave(h, w);
              setMode('view');
            }}
            className={`w-full py-4 rounded-[1.25rem] font-bold text-base text-white shadow-md ${t.primary} mt-2 active:scale-95 transition-all hover:brightness-110`}
          >
            儲存設定
          </button>
        </div>
      )}
    </div>
  );
});

export default BarcodeForm;
