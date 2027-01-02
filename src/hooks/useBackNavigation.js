import { useState, useEffect, useRef, useCallback } from 'react';
import { hapticTap } from '../utils/haptics';

export const MAX_NAV_STACK = 40;

export const makeNavKey = (snap) => {
  if (!snap) return '';
  return `${snap.tab}|${snap.walletTab || 'accounts'}|${snap.subTab || 'bills'}|${
    snap.statsView || 'month'
  }|${snap.modal || ''}|${snap.tab === 'home' ? snap.filterAccount || 'all' : ''}`;
};

export const computeNextNavStack = (stack, prevSnap, nextSnap) => {
  if (!prevSnap || makeNavKey(prevSnap) === makeNavKey(nextSnap)) {
    return stack;
  }

  // 關閉彈窗回到主畫面時，清掉尾端所有殘留彈窗層級避免返回時鬼影重開
  if (prevSnap.modal && !nextSnap.modal) {
    const next = [...stack];
    while (next.length > 0 && next[next.length - 1].modal) {
      next.pop();
    }
    if (next.length > 0 && makeNavKey(next[next.length - 1]) === makeNavKey(nextSnap)) {
      next.pop();
    }
    return next;
  }

  // 使用頁面內返回鈕（如「返回設定」、「返回手動記帳」或切回前一分頁）時直接彈出，避免來回循環
  if (stack.length > 0 && makeNavKey(stack[stack.length - 1]) === makeNavKey(nextSnap)) {
    return stack.slice(0, -1);
  }

  const next = [...stack, prevSnap];
  if (next.length > MAX_NAV_STACK) {
    return next.slice(next.length - MAX_NAV_STACK);
  }
  return next;
};

const toSnapshot = (ui) => ({
  tab: ui.tab,
  walletTab: ui.walletTab || 'accounts',
  subTab: ui.subTab || 'bills',
  statsView: ui.statsView || 'month',
  modal: ui.modal || null,
  selectedItem: ui.selectedItem ?? null,
  selectedTx: ui.selectedTx ?? null,
  filterAccount: ui.filterAccount || 'all',
  dateTs:
    ui.date instanceof Date && !Number.isNaN(ui.date.getTime())
      ? ui.date.getTime()
      : Date.now()
});

export function useBackNavigation({ ui, updateUi, fabMenuOpen, setFabMenuOpen, showToast }) {
  const navStackRef = useRef([]);
  const prevSnapRef = useRef(null);
  const depthRef = useRef(0);
  const isRestoringRef = useRef(false);
  const isExitingRef = useRef(false);
  const lastExitAttemptRef = useRef(0);
  const prevConfirmRef = useRef(Boolean(ui.confirm));
  const prevFabRef = useRef(Boolean(fabMenuOpen));
  const latestRef = useRef({ ui, fabMenuOpen });
  const [edgeSwipeProgress, setEdgeSwipeProgress] = useState(0);

  useEffect(() => {
    latestRef.current = { ui, fabMenuOpen };
  }, [ui, fabMenuOpen]);

  const pushHistoryGuard = useCallback(() => {
    if (typeof window === 'undefined') return;
    depthRef.current += 1;
    try {
      window.history.pushState(
        { __hlDepth: depthRef.current },
        '',
        window.location.pathname
      );
    } catch {
      // 忽略瀏覽器限制例外
    }
  }, []);

  // 掛載時初始化基礎 history 狀態（並清掉 PWA ?action= 參數）與首次互動防護
  useEffect(() => {
    if (typeof window === 'undefined') return;
    depthRef.current = 0;
    try {
      window.history.replaceState({ __hlDepth: 0 }, '', window.location.pathname);
    } catch {
      // 忽略瀏覽器限制例外
    }

    const armInitialGuard = () => {
      if (depthRef.current === 0 && !isExitingRef.current) {
        pushHistoryGuard();
      }
    };
    window.addEventListener('pointerdown', armInitialGuard, { passive: true, capture: true });
    window.addEventListener('keydown', armInitialGuard, { passive: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', armInitialGuard, { capture: true });
      window.removeEventListener('keydown', armInitialGuard, { capture: true });
    };
  }, [pushHistoryGuard]);

  // 追蹤主畫面／子分頁／彈窗切換並同步寫入記憶體堆疊與 user-activated history
  useEffect(() => {
    const currSnap = toSnapshot(ui);
    if (prevSnapRef.current === null) {
      prevSnapRef.current = currSnap;
      return;
    }
    if (isRestoringRef.current) {
      isRestoringRef.current = false;
      prevSnapRef.current = currSnap;
      return;
    }
    const prevSnap = prevSnapRef.current;
    if (makeNavKey(prevSnap) !== makeNavKey(currSnap)) {
      const prevLen = navStackRef.current.length;
      const nextStack = computeNextNavStack(navStackRef.current, prevSnap, currSnap);
      const isForward =
        nextStack.length > prevLen ||
        (nextStack.length === MAX_NAV_STACK && currSnap.modal !== null);
      navStackRef.current = nextStack;
      if (isForward || depthRef.current === 0) {
        pushHistoryGuard();
      }
    }
    prevSnapRef.current = currSnap;
  }, [ui, pushHistoryGuard]);

  // 追蹤確認對話框與長按快捷氣泡開啟
  useEffect(() => {
    const hasConfirm = Boolean(ui.confirm);
    if (!prevConfirmRef.current && hasConfirm) {
      pushHistoryGuard();
    }
    prevConfirmRef.current = hasConfirm;
  }, [ui.confirm, pushHistoryGuard]);

  useEffect(() => {
    const hasFab = Boolean(fabMenuOpen);
    if (!prevFabRef.current && hasFab) {
      pushHistoryGuard();
    }
    prevFabRef.current = hasFab;
  }, [fabMenuOpen, pushHistoryGuard]);

  // 共用返回執行邏輯（依層級逐層關閉或回到上一頁）
  const performBack = useCallback(
    ({ fromPopState = false, poppedDepth = 0 } = {}) => {
      const { ui: curUi, fabMenuOpen: curFab } = latestRef.current;
      const reArmIfAtBase = () => {
        if (fromPopState && poppedDepth === 0) {
          pushHistoryGuard();
        }
      };

      // 第 1 層：確認對話框
      if (curUi.confirm) {
        hapticTap();
        updateUi({ confirm: null });
        reArmIfAtBase();
        return true;
      }

      // 第 2 層：長按 + 快捷選單
      if (curFab) {
        hapticTap();
        setFabMenuOpen(false);
        reArmIfAtBase();
        return true;
      }

      // 第 3 層：記憶體導覽堆疊（支援分頁、子分頁、彈窗、跨頁篩選跳轉）
      if (navStackRef.current.length > 0) {
        const prev = navStackRef.current[navStackRef.current.length - 1];
        navStackRef.current = navStackRef.current.slice(0, -1);
        isRestoringRef.current = true;
        hapticTap();
        updateUi({
          tab: prev.tab,
          walletTab: prev.walletTab,
          subTab: prev.subTab,
          statsView: prev.statsView,
          modal: prev.modal,
          selectedItem: prev.selectedItem,
          selectedTx: prev.selectedTx,
          filterAccount: prev.filterAccount,
          date: new Date(prev.dateTs)
        });
        reArmIfAtBase();
        return true;
      }

      // 第 4 層：殘留彈窗備援
      if (curUi.modal) {
        isRestoringRef.current = true;
        hapticTap();
        updateUi({ modal: null, selectedTx: null, selectedItem: null });
        reArmIfAtBase();
        return true;
      }

      // 第 5 層：非首頁分頁備援回首頁
      if (curUi.tab !== 'home') {
        isRestoringRef.current = true;
        hapticTap();
        updateUi({ tab: 'home' });
        reArmIfAtBase();
        return true;
      }

      // 第 6 層：首頁根節點 — Android 雙次返回防誤關提示
      if (!fromPopState) {
        return false;
      }
      const now = Date.now();
      if (now - lastExitAttemptRef.current <= 2200) {
        isExitingRef.current = true;
        if (poppedDepth > 0) {
          window.history.go(-(poppedDepth + 1));
        } else {
          window.history.back();
        }
        return false;
      }
      lastExitAttemptRef.current = now;
      hapticTap();
      showToast('再滑一次返回即可離開 App', 'success', { duration: 2200 });
      if (poppedDepth === 0) {
        pushHistoryGuard();
      }
      return true;
    },
    [pushHistoryGuard, setFabMenuOpen, showToast, updateUi]
  );

  // Android 系統側滑 / 實體返回鍵（popstate）
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = (e) => {
      if (isExitingRef.current) return;
      const poppedDepth = typeof e.state?.__hlDepth === 'number' ? e.state.__hlDepth : 0;
      depthRef.current = poppedDepth;
      performBack({ fromPopState: true, poppedDepth });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [performBack]);

  // iOS / iPadOS 左側邊緣向右滑動返回（Edge Swipe-Back）
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const edgeRef = { active: false, startX: 0, startY: 0, dx: 0, dy: 0 };

    const canGoBackNow = () => {
      const { ui: curUi, fabMenuOpen: curFab } = latestRef.current;
      return Boolean(
        curUi.confirm ||
          curFab ||
          navStackRef.current.length > 0 ||
          curUi.modal ||
          curUi.tab !== 'home'
      );
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      if (touch.clientX > 24 || !canGoBackNow()) {
        edgeRef.active = false;
        return;
      }
      edgeRef.active = true;
      edgeRef.startX = touch.clientX;
      edgeRef.startY = touch.clientY;
      edgeRef.dx = 0;
      edgeRef.dy = 0;
    };

    const onTouchMove = (e) => {
      if (!edgeRef.active || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - edgeRef.startX;
      const dy = Math.abs(touch.clientY - edgeRef.startY);
      edgeRef.dx = dx;
      edgeRef.dy = dy;
      if (dy > 36 && dy > dx) {
        edgeRef.active = false;
        setEdgeSwipeProgress(0);
        return;
      }
      if (dx > 12 && dx > dy * 1.4) {
        setEdgeSwipeProgress(Math.min(1, dx / 84));
      }
    };

    const onTouchEnd = () => {
      if (!edgeRef.active) return;
      const { dx, dy } = edgeRef;
      edgeRef.active = false;
      setEdgeSwipeProgress(0);
      if (dx >= 72 && dx > dy * 1.5) {
        performBack({ fromPopState: false });
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [performBack]);

  return { edgeSwipeProgress };
}
