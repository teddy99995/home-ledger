import React, { useState } from 'react';

const BarcodeDisplay = ({ code, ownerLabel, t }) => {
  const safeCode = code ? encodeURIComponent(code) : '';
  const barcodeUrl = safeCode
    ? `https://bwipjs-api.metafloor.com/?bcid=code39&text=${safeCode}&scale=3&height=12&includetext=false`
    : null;
  return (
    <div
      className={`rounded-[1.75rem] p-5 border ${t.border} ${
        t.isDark
          ? 'bg-gradient-to-br from-white/[0.08] via-white/[0.03] to-transparent'
          : 'bg-gradient-to-br from-white via-[#FBF8F3] to-[#F3ECE0]'
      } shadow-md relative overflow-hidden space-y-4`}
    >
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${t.primary}`} />
          <span className={`text-xs font-black tracking-widest uppercase ${t.textM}`}>
            電子發票手機條碼
          </span>
        </div>
        <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${t.bg} border ${t.border} ${t.text}`}>
          {ownerLabel}
        </span>
      </div>

      <div className="bg-white rounded-2xl p-5 flex flex-col items-center justify-center shadow-inner min-h-[138px] relative overflow-hidden border border-stone-200/80">
        {barcodeUrl ? (
          <img
            src={barcodeUrl}
            alt="Barcode"
            className="w-full h-24 object-contain mb-3 mix-blend-multiply relative z-10"
          />
        ) : (
          <div className="flex gap-1.5 h-16 mb-3 w-full justify-center opacity-25 relative z-10">
            {[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1].map((v, i) => (
              <div key={i} className={`w-1.5 h-full ${v ? 'bg-[#2A2623]' : 'bg-transparent'}`} />
            ))}
          </div>
        )}
        <span className="font-mono font-black text-2xl text-[#1F1A17] tracking-[0.22em] relative z-10">
          {code || '尚未設定'}
        </span>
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
    <div className="space-y-5 pb-8 pt-2">
      <div className={`flex ${t.bg} p-1.5 rounded-2xl border ${t.border}`}>
        <button
          onClick={() => setTab('h')}
          className={`flex-1 py-2.5 text-sm font-extrabold rounded-xl transition-all active:scale-95 ${
            tab === 'h' ? `${t.cardInner} shadow-sm ${t.text}` : t.textM
          }`}
        >
          👨 老公載具
        </button>
        <button
          onClick={() => setTab('w')}
          className={`flex-1 py-2.5 text-sm font-extrabold rounded-xl transition-all active:scale-95 ${
            tab === 'w' ? `${t.cardInner} shadow-sm ${t.text}` : t.textM
          }`}
        >
          👩 老婆載具
        </button>
      </div>
      {mode === 'view' ? (
        <div className="space-y-4">
          <BarcodeDisplay code={tab === 'h' ? h : w} ownerLabel={tab === 'h' ? '👨 老公' : '👩 老婆'} t={t} />
          <button
            onClick={() => setMode('edit')}
            className={`w-full py-3.5 rounded-2xl font-extrabold text-sm border ${t.border} ${t.bg} ${t.text} active:scale-[0.98] transition-all hover:opacity-90`}
          >
            設定 / 修改手機條碼
          </button>
        </div>
      ) : (
        <div className={`hl-card p-6 rounded-[1.75rem] ${t.bg} border ${t.border} space-y-5`}>
          <div className="space-y-2">
            <label className={`text-xs font-extrabold ${t.textM} px-1`}>
              {tab === 'h' ? '老公' : '老婆'} 手機條碼（含斜線 /）
            </label>
            <input
              value={tab === 'h' ? h : w}
              onChange={(e) =>
                tab === 'h'
                  ? setH(e.target.value.toUpperCase())
                  : setW(e.target.value.toUpperCase())
              }
              className={`w-full p-4 rounded-2xl uppercase font-mono text-lg font-black ${t.cardInner} border ${t.border} outline-none focus:ring-2 ${t.ring} transition-all`}
              placeholder="/AB12CD3"
            />
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setMode('view')}
              className={`flex-1 py-3.5 rounded-2xl font-extrabold text-sm border ${t.border} ${t.cardInner} ${t.textM} active:scale-95 transition-all`}
            >
              取消
            </button>
            <button
              onClick={() => {
                onSave(h, w);
                setMode('view');
              }}
              className={`flex-[2] py-3.5 rounded-2xl font-black text-sm ${t.primaryBtnText} shadow-md ${t.primary} active:scale-[0.98] transition-all hover:brightness-105`}
            >
              儲存條碼
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

export default BarcodeForm;
