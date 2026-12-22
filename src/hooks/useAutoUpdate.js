import { useState, useEffect, useCallback, useRef } from 'react';

/* global __APP_BUILD_ID__, __APP_BUILD_TIME__ */

const CURRENT_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';
const CURRENT_BUILD_TIME =
  typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : new Date().toISOString();

const CHECK_INTERVAL_MS = 5 * 60 * 1000; // 每 5 分鐘檢查一次
const AUTO_RELOAD_SECONDS = 5;

export function useAutoUpdate({ isBusy, showToast }) {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [countdown, setCountdown] = useState(null);

  const isReloadingRef = useRef(false);
  const isBusyRef = useRef(isBusy);

  useEffect(() => {
    isBusyRef.current = isBusy;
  }, [isBusy]);

  // 執行清除舊快取 + 喚醒新 Service Worker + 重新整理
  const applyUpdate = useCallback(async () => {
    if (isReloadingRef.current) return;
    isReloadingRef.current = true;
    localStorage.setItem('app_updated_flag', 'true');

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch (e) {
      console.warn('[AutoUpdate] 清理快取警告:', e);
    }

    window.location.reload();
  }, []);

  // 雙引擎檢查：1) version.json 比對  2) Service Worker update()
  const checkForUpdates = useCallback(
    async ({ manual = false } = {}) => {
      if (isChecking) return false;
      setIsChecking(true);
      let foundUpdate = false;

      try {
        // 引擎 1：向伺服器查詢最新 version.json（繞過所有快取）
        if (CURRENT_BUILD_ID !== 'dev' && navigator.onLine) {
          const res = await fetch(`/version.json?t=${Date.now()}`, {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache' }
          });
          if (res.ok) {
            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              const info = await res.json();
              if (info?.buildId && info.buildId !== CURRENT_BUILD_ID) {
                foundUpdate = true;
                setRemoteVersion(info);
                setUpdateAvailable(true);
                setDismissed(false);
              }
            }
          }
        }

        // 引擎 2：檢查 Service Worker 是否有新版本等待接管
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            if (reg.waiting) {
              foundUpdate = true;
              setUpdateAvailable(true);
              setDismissed(false);
            }
            await reg.update().catch(() => {});
            if (reg.waiting) {
              foundUpdate = true;
              setUpdateAvailable(true);
              setDismissed(false);
            }
          }
        }

        setLastCheckedAt(new Date());

        if (manual) {
          if (foundUpdate) {
            showToast?.('🎉 發現新版本！點擊橫幅即可立即更新');
          } else {
            showToast?.('✅ 目前已經是最新版本');
          }
        }
      } catch (err) {
        console.warn('[AutoUpdate] 檢查更新失敗:', err);
        if (manual) showToast?.('無法連線檢查更新，請確認網路狀態', 'error');
      } finally {
        setIsChecking(false);
      }

      return foundUpdate;
    },
    [isChecking, showToast]
  );

  // 更新完成後的歡迎提示
  useEffect(() => {
    if (localStorage.getItem('app_updated_flag')) {
      const timer = setTimeout(() => {
        showToast?.('🎉 系統已成功更新至最新版本！');
        localStorage.removeItem('app_updated_flag');
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  // 註冊事件監聽：切回前景、網路恢復、定期輪詢、SW controllerchange
  useEffect(() => {
    const initTimer = setTimeout(() => {
      checkForUpdates({ manual: false });
    }, 1200);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates({ manual: false });
      }
    };
    const onOnline = () => {
      checkForUpdates({ manual: false });
    };
    const onControllerChange = () => {
      if (!isBusyRef.current) {
        applyUpdate();
      } else {
        setUpdateAvailable(true);
        setDismissed(false);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    }

    const interval = setInterval(() => {
      checkForUpdates({ manual: false });
    }, CHECK_INTERVAL_MS);

    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, [checkForUpdates, applyUpdate]);

  // 偵測到更新且使用者目前「未開啟任何表單/確認視窗」且未點「稍後」，啟動安全倒數自動更新
  useEffect(() => {
    if (!updateAvailable || dismissed || isBusy) return;
    let remaining = AUTO_RELOAD_SECONDS;
    const timer = setInterval(() => {
      remaining -= 1;
      setCountdown(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        applyUpdate();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [updateAvailable, dismissed, isBusy, applyUpdate]);

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
    setCountdown(null);
  }, []);

  return {
    updateAvailable: updateAvailable && !dismissed,
    hasPendingUpdate: updateAvailable,
    remoteVersion,
    countdown: updateAvailable && !dismissed && !isBusy ? (countdown ?? AUTO_RELOAD_SECONDS) : null,
    isChecking,
    lastCheckedAt,
    currentBuildId: CURRENT_BUILD_ID,
    currentBuildTime: CURRENT_BUILD_TIME,
    checkForUpdates,
    applyUpdate,
    dismissUpdate
  };
}
