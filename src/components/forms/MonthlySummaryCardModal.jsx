import React, { useState } from 'react';
import { Download, Share2, Sparkles, TrendingUp, TrendingDown } from 'lucide-react';
import { calcPercentChange } from '../../utils/formatters';

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const renderSummaryCanvas = ({
  periodLabel,
  scopeLabel,
  tStats,
  prevStats,
  chartData,
  settlement,
  isDark
}) => {
  const scale = 2;
  const W = 540;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // 背景漸層
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  if (isDark) {
    bgGrad.addColorStop(0, '#14171F');
    bgGrad.addColorStop(1, '#1E263D');
  } else {
    bgGrad.addColorStop(0, '#FFFDF9');
    bgGrad.addColorStop(1, '#F8F0E5');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 裝飾光暈
  ctx.fillStyle = isDark ? 'rgba(227,181,155,0.12)' : 'rgba(245,166,35,0.14)';
  ctx.beginPath();
  ctx.arc(W - 60, 70, 120, 0, Math.PI * 2);
  ctx.fill();

  const textMain = isDark ? '#F8FAFC' : '#3F3328';
  const textMuted = isDark ? '#94A3B8' : '#8C857D';
  const cardBg = isDark ? '#1E2230' : '#FFFFFF';
  const borderCol = isDark ? '#2B3142' : '#EFE7DB';
  const accent = isDark ? '#E3B59B' : '#D97706';

  // Header
  ctx.fillStyle = accent;
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('HOME LEDGER ♡ 家庭財務小結', 36, 48);

  ctx.fillStyle = textMain;
  ctx.font = '900 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${periodLabel}${scopeLabel ? ` · ${scopeLabel}` : ''}`, 36, 86);

  // 收入 & 支出雙卡片
  const net = (tStats.inc || 0) - (tStats.exp || 0);
  const savingsRate = tStats.inc > 0 ? Math.round((net / tStats.inc) * 100) : 0;
  const expDiff = prevStats ? calcPercentChange(tStats.exp, prevStats.exp) : null;

  // 收入卡
  drawRoundedRect(ctx, 36, 112, 226, 94, 20);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#10B981';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('總收入', 54, 140);
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(`$${(tStats.inc || 0).toLocaleString()}`, 54, 178);

  // 支出卡
  drawRoundedRect(ctx, 278, 112, 226, 94, 20);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  ctx.fillStyle = '#F43F5E';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(
    `總支出${expDiff !== null ? ` (${expDiff >= 0 ? '+' : ''}${expDiff}% 較上月)` : ''}`,
    296,
    140
  );
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(`$${(tStats.exp || 0).toLocaleString()}`, 296, 178);

  // 結餘與儲蓄率卡片
  drawRoundedRect(ctx, 36, 224, 468, 92, 22);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  ctx.fillStyle = textMuted;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('本期淨結餘', 56, 254);
  ctx.fillStyle = net >= 0 ? textMain : '#F43F5E';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(`${net >= 0 ? '+' : ''}$${net.toLocaleString()}`, 56, 294);

  ctx.fillStyle = textMuted;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('儲蓄率', 484, 254);
  ctx.fillStyle = savingsRate >= 20 ? '#10B981' : savingsRate > 0 ? accent : '#F43F5E';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`${savingsRate}%`, 484, 294);
  ctx.textAlign = 'left';

  // Top 4 支出分類
  drawRoundedRect(ctx, 36, 336, 468, 228, 22);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  ctx.fillStyle = textMain;
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText('支出分類排行 TOP 4', 56, 368);

  const topCats = (chartData || []).slice(0, 4);
  if (topCats.length === 0) {
    ctx.fillStyle = textMuted;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('本期尚無支出紀錄', 56, 420);
  } else {
    topCats.forEach((c, idx) => {
      const y = 398 + idx * 38;
      ctx.fillStyle = textMain;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`${c.icon || '•'} ${c.name}`, 56, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = textMain;
      ctx.fillText(`$${c.value.toLocaleString()} (${c.percentage}%)`, 484, y);
      ctx.textAlign = 'left';

      // Progress bar
      drawRoundedRect(ctx, 56, y + 8, 428, 7, 4);
      ctx.fillStyle = isDark ? '#14171F' : '#F3EFEA';
      ctx.fill();

      drawRoundedRect(ctx, 56, y + 8, Math.max(8, (428 * Math.min(100, c.percentage)) / 100), 7, 4);
      ctx.fillStyle = idx === 0 ? '#F43F5E' : idx === 1 ? '#F59E0B' : idx === 2 ? '#6366F1' : '#10B981';
      ctx.fill();
    });
  }

  // 夫妻代墊結算列
  drawRoundedRect(ctx, 36, 582, 468, 76, 20);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  ctx.fillStyle = textMuted;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('夫妻代墊結算狀態', 56, 610);

  ctx.font = '900 18px system-ui, sans-serif';
  if (settlement.status === 'settled') {
    ctx.fillStyle = '#10B981';
    ctx.fillText('🎉 本期帳目已完全結清！', 56, 640);
  } else {
    ctx.fillStyle = '#F43F5E';
    const who = settlement.who === 'husband' ? '👨 老公' : '👩 老婆';
    const to = settlement.to === 'husband' ? '👨 老公' : '👩 老婆';
    ctx.fillText(`${who} 需轉帳給 ${to} $${Math.round(settlement.amt).toLocaleString()}`, 56, 640);
  }

  // Footer
  ctx.fillStyle = textMuted;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`產出時間：${new Date().toLocaleDateString('zh-TW')} · Home Ledger`, W / 2, 692);

  return canvas;
};

const MonthlySummaryCardModal = React.memo(
  ({ periodLabel, scopeLabel, tStats, prevStats, chartData, settlement, showToast, t }) => {
    const [isExporting, setIsExporting] = useState(false);
    const net = (tStats.inc || 0) - (tStats.exp || 0);
    const savingsRate = tStats.inc > 0 ? Math.round((net / tStats.inc) * 100) : 0;
    const expChange = prevStats ? calcPercentChange(tStats.exp, prevStats.exp) : null;
    const topCats = (chartData || []).slice(0, 4);

    const handleDownloadPNG = async () => {
      setIsExporting(true);
      try {
        const canvas = renderSummaryCanvas({
          periodLabel,
          scopeLabel,
          tStats,
          prevStats,
          chartData,
          settlement,
          isDark: Boolean(t.isDark)
        });
        const url = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = url;
        link.download = `HomeLedger_${periodLabel.replace(/[^\w\d-]/g, '_')}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('財務小結卡片已下載為 PNG 圖片！');
      } catch {
        showToast('產生圖片失敗，請稍後再試', 'error');
      } finally {
        setIsExporting(false);
      }
    };

    const handleSharePNG = async () => {
      setIsExporting(true);
      try {
        const canvas = renderSummaryCanvas({
          periodLabel,
          scopeLabel,
          tStats,
          prevStats,
          chartData,
          settlement,
          isDark: Boolean(t.isDark)
        });
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        const file = new File([blob], `HomeLedger_${periodLabel}.png`, { type: 'image/png' });
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: `Home Ledger ${periodLabel} 財務小結`,
            text: `${periodLabel} 收入 $${tStats.inc.toLocaleString()}、支出 $${tStats.exp.toLocaleString()}、淨結餘 $${net.toLocaleString()}`,
            files: [file]
          });
        } else {
          await handleDownloadPNG();
        }
      } catch (err) {
        if (err?.name !== 'AbortError') showToast('分享失敗，已改為下載圖片', 'error');
      } finally {
        setIsExporting(false);
      }
    };

    return (
      <div className="space-y-5 pb-8 pt-2">
        {/* 預覽卡片 */}
        <div
          className={`p-6 rounded-[2rem] border ${t.border} ${
            t.isDark
              ? 'bg-gradient-to-br from-[#14171F] to-[#1E263D]'
              : 'bg-gradient-to-br from-[#FFFDF9] to-[#F8F0E5]'
          } shadow-lg space-y-4`}
        >
          <div>
            <p className={`text-[11px] font-black tracking-widest ${t.primaryText} flex items-center gap-1`}>
              <Sparkles className="w-3.5 h-3.5" /> HOME LEDGER ♡ 家庭財務小結
            </p>
            <h4 className={`text-2xl font-black mt-1 ${t.text}`}>
              {periodLabel}
              {scopeLabel ? ` · ${scopeLabel}` : ''}
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className={`p-4 rounded-2xl border ${t.border} ${t.cardInner}`}>
              <p className="text-xs font-bold text-emerald-500 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> 總收入
              </p>
              <p className="text-2xl font-black text-emerald-500 mt-1">${tStats.inc.toLocaleString()}</p>
            </div>
            <div className={`p-4 rounded-2xl border ${t.border} ${t.cardInner}`}>
              <p className="text-xs font-bold text-rose-500 flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5" /> 總支出
                {expChange !== null && (
                  <span className="text-[10px]">
                    ({expChange >= 0 ? '+' : ''}
                    {expChange}%)
                  </span>
                )}
              </p>
              <p className="text-2xl font-black text-rose-500 mt-1">${tStats.exp.toLocaleString()}</p>
            </div>
          </div>

          <div className={`p-4 rounded-2xl border ${t.border} ${t.cardInner} flex justify-between items-center`}>
            <div>
              <p className={`text-xs font-bold ${t.textM}`}>本期淨結餘</p>
              <p className={`text-2xl font-black ${net >= 0 ? t.text : 'text-rose-500'}`}>
                {net >= 0 ? '+' : ''}${net.toLocaleString()}
              </p>
            </div>
            <div className="text-right">
              <p className={`text-xs font-bold ${t.textM}`}>儲蓄率</p>
              <p
                className={`text-2xl font-black ${
                  savingsRate >= 20 ? 'text-emerald-500' : savingsRate > 0 ? t.primaryText : 'text-rose-500'
                }`}
              >
                {savingsRate}%
              </p>
            </div>
          </div>

          <div className={`p-4 rounded-2xl border ${t.border} ${t.cardInner} space-y-2.5`}>
            <p className={`text-xs font-black ${t.text}`}>支出分類排行 TOP 4</p>
            {topCats.length === 0 ? (
              <p className={`text-xs font-bold ${t.textM}`}>本期尚無支出紀錄</p>
            ) : (
              topCats.map((c) => (
                <div key={c.name} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>
                      {c.icon} {c.name}
                    </span>
                    <span>
                      ${c.value.toLocaleString()} ({c.percentage}%)
                    </span>
                  </div>
                  <div className={`h-1.5 w-full rounded-full ${t.bg} overflow-hidden`}>
                    <div
                      className="h-full rounded-full bg-rose-400"
                      style={{ width: `${Math.min(100, c.percentage)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className={`p-4 rounded-2xl border ${t.border} ${t.cardInner}`}>
            <p className={`text-[11px] font-bold ${t.textM}`}>夫妻代墊結算狀態</p>
            <p className={`text-sm font-black mt-1 ${settlement.status === 'settled' ? 'text-emerald-500' : 'text-rose-500'}`}>
              {settlement.status === 'settled'
                ? '🎉 本期帳目已完全結清！'
                : `${settlement.who === 'husband' ? '👨 老公' : '👩 老婆'} 需轉帳給 ${
                    settlement.to === 'husband' ? '👨 老公' : '👩 老婆'
                  } $${Math.round(settlement.amt).toLocaleString()}`}
            </p>
          </div>
        </div>

        {/* 下載與分享按鈕 */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleDownloadPNG}
            disabled={isExporting}
            className={`py-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 ${t.bg} border ${t.border} ${t.text} shadow-sm active:scale-95 transition-all`}
          >
            <Download className="w-4 h-4" /> 下載 PNG 圖片
          </button>
          <button
            onClick={handleSharePNG}
            disabled={isExporting}
            className={`py-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95 transition-all hover:brightness-110`}
          >
            <Share2 className="w-4 h-4" /> 分享到 LINE
          </button>
        </div>
      </div>
    );
  }
);

export default MonthlySummaryCardModal;
