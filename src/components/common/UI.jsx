import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Wifi, WifiOff, Cloud, RefreshCw, X, Edit3 } from 'lucide-react';
import { hapticTap } from '../../utils/haptics';

export const UpdateBanner = React.memo(({ visible, countdown, onUpdate, onDismiss, t }) => {
  if (!visible) return null;
  return (
    <div className="fixed top-20 left-0 right-0 z-[90] flex justify-center px-4 animate-in slide-in-from-top-4 duration-300 pointer-events-none">
      <div
        className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border border-sky-500/30 ${t.cardInner} ${t.text} backdrop-blur-xl max-w-md w-full`}
      >
        <div className="p-2 rounded-xl bg-sky-500/15 text-sky-500 shrink-0">
          <RefreshCw className="w-4 h-4 animate-spin" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-black text-xs sm:text-sm truncate">發現新版本！</p>
          <p className={`text-[11px] font-bold ${t.textM}`}>
            {countdown !== null ? `${countdown} 秒後自動套用更新...` : '關閉視窗後即可套用更新'}
          </p>
        </div>
        <button
          onClick={onUpdate}
          className="px-3 py-1.5 rounded-xl bg-sky-500 text-white font-black text-xs shadow-sm active:scale-95 transition-all shrink-0"
        >
          立即更新
        </button>
        <button
          onClick={onDismiss}
          aria-label="稍後更新"
          className={`p-1.5 rounded-lg ${t.textM} hover:text-rose-500 transition-colors shrink-0`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});

export const ToggleSwitch = React.memo(
  ({ checked, onChange, isDark, activeClass = 'bg-[#0EA5E9]' }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-14 h-8 rounded-full cursor-pointer relative transition-all duration-300 ease-in-out shadow-inner shrink-0 ${
        checked ? activeClass : isDark ? 'bg-black/40' : 'bg-stone-300'
      }`}
    >
      <div
        className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-300 ease-in-out ${
          checked ? 'translate-x-6' : 'translate-x-0'
        }`}
      />
    </button>
  )
);

export const NetworkStatusBadge = React.memo(({ isOnline, hasPendingWrites, isDark }) => {
  if (!isOnline) {
    return (
      <span
        title="目前處於離線模式，記帳資料將自動暫存並於連線後同步"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/30 animate-pulse"
      >
        <WifiOff className="w-3 h-3" /> 離線記帳中
      </span>
    );
  }
  if (hasPendingWrites) {
    return (
      <span
        title="正在同步資料至雲端"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-500/15 text-sky-500 border border-sky-500/30"
      >
        <Cloud className="w-3 h-3 animate-bounce" /> 同步中
      </span>
    );
  }
  return (
    <span
      title="雲端即時同步正常"
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
        isDark
          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-400/20'
          : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]" />
      <Wifi className="w-2.5 h-2.5" /> 已同步
    </span>
  );
});

export const Toast = React.memo(({ toast, t }) => {
  if (!toast) return null;
  const isError = toast.type === 'error';
  return (
    <div className="fixed top-6 left-0 right-0 z-[100] flex justify-center px-4 pointer-events-none">
      <div
        className={`pointer-events-auto hl-fade-up hl-sheen flex items-center gap-3 px-5 py-3 rounded-full shadow-[0_14px_34px_-10px_rgba(0,0,0,0.38)] border ${t.cardInner} ${t.border} ${t.text} backdrop-blur-xl bg-opacity-95 max-w-md`}
      >
        {isError ? (
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
        ) : (
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
        )}
        <span className="font-bold text-sm truncate max-w-xs sm:max-w-md">
          {toast.msg}
        </span>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={() => {
              hapticTap();
              toast.onAction();
            }}
            className={`ml-1 px-3 py-1 rounded-full text-xs font-black ${t.primary} ${t.primaryBtnText} shadow-sm active:scale-95 transition-all shrink-0`}
          >
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
});

export const ConfirmModal = React.memo(({ confirm, updateUi, t }) => {
  if (!confirm) return null;

  const tone = confirm.tone || (confirm.isPrompt ? 'primary' : 'danger');
  const isWarning = tone === 'warning';
  const isPrimary = tone === 'primary';

  const handleConfirm = () => {
    hapticTap();
    const currentVal = confirm.inputText;
    if (confirm.isPrompt) {
      const handler = confirm.onPromptSubmit;
      updateUi({ confirm: null });
      if (handler) handler(currentVal);
    } else {
      confirm.onConfirm();
    }
  };

  const gradientClass = confirm.requireText
    ? 'from-rose-500/10'
    : isWarning
      ? 'from-amber-500/10'
      : isPrimary
        ? 'from-black/[0.03] dark:from-white/[0.05]'
        : 'from-red-500/10';

  const confirmBtnClass = isPrimary
    ? `${t.primary} ${t.primaryBtnText}`
    : isWarning
      ? 'bg-amber-500 hover:bg-amber-600 text-white'
      : 'bg-red-500 hover:bg-red-600 text-white';

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div
        className={`hl-sheet hl-sheen ${t.cardInner} rounded-[2rem] p-7 w-full max-w-sm shadow-[0_24px_60px_-12px_rgba(0,0,0,0.45)] text-center border ${t.border} relative overflow-hidden`}
      >
        <div
          className={`absolute inset-0 bg-gradient-to-b ${gradientClass} to-transparent opacity-50 pointer-events-none`}
        />
        <div className="relative z-10">
          {confirm.requireText ? (
            <Lock className="w-16 h-16 text-rose-500 mx-auto mb-5 bg-rose-500/10 p-3.5 rounded-full" />
          ) : confirm.isPrompt ? (
            <Edit3 className={`w-16 h-16 ${t.primaryText} mx-auto mb-5 ${t.bg} border ${t.border} p-3.5 rounded-full shadow-sm`} />
          ) : isWarning ? (
            <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto mb-5 bg-amber-500/10 p-3.5 rounded-full" />
          ) : (
            <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-5 bg-red-500/10 p-3.5 rounded-full" />
          )}
          <h3 className={`text-lg sm:text-xl font-bold ${t.text} mb-4 whitespace-pre-line leading-relaxed`}>
            {confirm.message}
          </h3>

          {confirm.requireText && (
            <div className="mb-6 text-left">
              <p className={`text-sm ${t.textM} mb-2`}>
                請輸入 <span className="font-bold text-red-500">{confirm.requireText}</span> 以解鎖執行：
              </p>
              <input
                name="confirmLockInput"
                type="text"
                autoFocus
                value={confirm.inputText || ''}
                onChange={(e) => updateUi({ confirm: { ...confirm, inputText: e.target.value } })}
                className={`w-full p-4 rounded-xl border ${t.border} ${t.bg} focus:ring-2 focus:ring-red-500 outline-none font-bold text-center tracking-widest transition-all`}
                placeholder={confirm.requireText}
              />
            </div>
          )}

          {confirm.isPrompt && (
            <div className="mb-6">
              <input
                name="customPromptInput"
                type={confirm.inputType || 'text'}
                inputMode={confirm.inputType === 'number' ? 'decimal' : 'text'}
                autoFocus
                placeholder={confirm.placeholder || ''}
                value={confirm.inputText ?? ''}
                onChange={(e) => updateUi({ confirm: { ...confirm, inputText: e.target.value } })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirm();
                }}
                className={`w-full p-4 rounded-xl border ${t.border} ${t.bg} focus:ring-2 ${t.ring} outline-none font-black ${
                  confirm.inputType === 'number' ? 'text-2xl' : 'text-lg'
                } text-center transition-all`}
              />
            </div>
          )}

          <div className="flex gap-4 mt-6">
            <button
              onClick={() => {
                hapticTap();
                updateUi({ confirm: null });
              }}
              className={`flex-1 py-4 rounded-xl font-bold text-base ${t.textM} ${t.bg} active:scale-95 transition-all hover:brightness-95`}
            >
              取消
            </button>
            <button
              onClick={handleConfirm}
              disabled={confirm.requireText && confirm.inputText !== confirm.requireText}
              className={`flex-1 py-4 rounded-xl font-bold text-base ${confirmBtnClass} shadow-md active:scale-95 disabled:opacity-50 disabled:grayscale transition-all`}
            >
              {confirm.confirmText || '確認執行'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export const HomeSkeleton = React.memo(({ t }) => (
  <div className="flex flex-col md:flex-row gap-6 animate-pulse">
    <div className="w-full md:w-[35%] flex flex-col gap-5 shrink-0">
      <div className={`h-20 rounded-[2rem] border ${t.border} ${t.cardInner}`} />
      <div className="grid grid-cols-2 gap-3">
        <div className={`h-28 rounded-[2rem] border ${t.border} ${t.cardInner}`} />
        <div className={`h-28 rounded-[2rem] border ${t.border} ${t.cardInner}`} />
      </div>
      <div className={`h-48 rounded-[2rem] border ${t.border} ${t.cardInner}`} />
    </div>
    <div className="w-full md:w-[65%] flex flex-col gap-5">
      <div className={`h-16 rounded-[1.5rem] border ${t.border} ${t.cardInner}`} />
      <div className={`p-5 rounded-[2rem] border ${t.border} ${t.cardInner} space-y-3`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`h-16 rounded-2xl ${t.bg}`} />
        ))}
      </div>
    </div>
  </div>
));

export const ViewLoadingFallback = React.memo(({ t }) => (
  <div className="py-16 flex flex-col items-center justify-center gap-3 animate-pulse">
    <div className={`w-10 h-10 rounded-full border-4 ${t.border} border-t-indigo-500 animate-spin`} />
    <span className={`text-xs font-bold ${t.textM}`}>載入中...</span>
  </div>
));

export const AnimatedNumber = React.memo(({ value = 0, duration = 420, masked = false }) => {
  const numericTarget = Number(value) || 0;
  const [display, setDisplay] = useState(numericTarget);
  const currentRef = useRef(numericTarget);

  useEffect(() => {
    if (masked) return;
    const startVal = currentRef.current;
    const endVal = numericTarget;
    if (startVal === endVal) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startTime = performance.now();

    const step = (now) => {
      if (prefersReduced) {
        currentRef.current = endVal;
        setDisplay(endVal);
        return;
      }
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (endVal - startVal) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = endVal;
        setDisplay(endVal);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget, duration, masked]);

  if (masked) return <>{'••••'}</>;
  return <>{display.toLocaleString()}</>;
});

export const EmptyState = React.memo(
  ({ icon = '✨', title, description, actionLabel, onAction, t, compact = false }) => (
    <div
      className={`hl-fade-up ${compact ? 'py-10 px-5' : 'py-14 px-6'} text-center rounded-[1.75rem] border border-dashed ${t.border} ${t.bg} flex flex-col items-center justify-center gap-2.5`}
    >
      <div
        className={`w-14 h-14 rounded-2xl ${t.cardInner} border ${t.border} shadow-sm flex items-center justify-center text-2xl mb-1`}
      >
        {icon}
      </div>
      <p className={`font-extrabold text-sm sm:text-base ${t.text}`}>{title}</p>
      {description && (
        <p className={`text-xs font-bold ${t.textM} max-w-xs leading-relaxed`}>{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`mt-2 px-5 py-2.5 rounded-full text-xs font-extrabold ${t.primary} ${t.primaryBtnText} shadow-sm active:scale-95 transition-all hover:brightness-105`}
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
);

