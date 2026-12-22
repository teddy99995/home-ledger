// 輕量級觸覺震動回饋工具（支援 Android Chrome/PWA，不支援的裝置安全靜默）
const safeVibrate = (pattern) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported environments
  }
};

export const hapticTap = () => safeVibrate(10);
export const hapticSuccess = () => safeVibrate([12, 30, 18]);
export const hapticWarning = () => safeVibrate([25, 40, 25]);
