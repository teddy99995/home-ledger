import React, { useState, useMemo } from 'react';
import { TrendingUp, BarChart3, Users, Landmark } from 'lucide-react';
import { getLocalYYYYMM, maskAmount, parseAccountFilter } from '../../utils/formatters';

// 互動式年度收支趨勢折線圖（支援滑鼠懸停與觸控點擊 Tooltip）
export const LineChart = React.memo(({ data, scopeLabel, isPrivacy = false, t }) => {
  const [activeIdx, setActiveIdx] = useState(null);

  if (!data || data.length === 0) return null;
  const maxVal = Math.max(...data.map((d) => Math.max(d.inc, d.exp, 1)));
  const h = 190;
  const w = 340;
  const padX = 26;
  const padY = 24;
  const plotW = w - 2 * padX;
  const plotH = h - 2 * padY;

  const getX = (i) => padX + (i * plotW) / Math.max(1, data.length - 1);
  const getY = (val) => h - padY - (val / maxVal) * plotH;

  const pointsInc = data.map((d, i) => `${getX(i)},${getY(d.inc)}`).join(' ');
  const pointsExp = data.map((d, i) => `${getX(i)},${getY(d.exp)}`).join(' ');
  const activeItem = activeIdx !== null ? data[activeIdx] : null;

  return (
    <div className={`hl-sheen w-full ${t.cardInner} rounded-[2rem] p-5 border ${t.border} hl-card space-y-3 overflow-hidden`}>
      <div className="flex justify-between items-center gap-2">
        <h4 className={`font-black text-sm flex items-center gap-2 ${t.text} min-w-0`}>
          <span className="w-7 h-7 rounded-xl bg-emerald-500/12 text-emerald-500 ring-1 ring-emerald-500/20 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </span>
          <span className="truncate">
            年度收支趨勢
            {scopeLabel && <span className={`text-xs font-bold ${t.primaryText} ml-1`}>· {scopeLabel}</span>}
          </span>
        </h4>
        <div className="flex gap-2.5 text-[11px] font-bold shrink-0">
          <span className="flex items-center gap-1 text-emerald-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]" /> 收入
          </span>
          <span className="flex items-center gap-1 text-rose-500">
            <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.6)]" /> 支出
          </span>
        </div>
      </div>

      {/* 互動式數值提示列 */}
      <div
        className={`flex justify-between items-center px-3.5 py-2 rounded-xl text-xs font-bold ${t.bg} border ${t.border} min-h-[38px]`}
      >
        {activeItem ? (
          <>
            <span className={t.text}>{activeItem.month} 月明細</span>
            <div className="flex gap-3 hl-num">
              <span className="text-emerald-500">
                收 {maskAmount(`$${activeItem.inc.toLocaleString()}`, isPrivacy)}
              </span>
              <span className="text-rose-500">
                支 {maskAmount(`$${activeItem.exp.toLocaleString()}`, isPrivacy)}
              </span>
              <span className={activeItem.inc - activeItem.exp >= 0 ? 'text-sky-500' : 'text-amber-500'}>
                結餘 {maskAmount(`$${(activeItem.inc - activeItem.exp).toLocaleString()}`, isPrivacy)}
              </span>
            </div>
          </>
        ) : (
          <span className={`${t.textM} mx-auto`}>點擊或滑過各月份節點查看詳細金額</span>
        )}
      </div>

      <div className="w-full overflow-x-auto hide-scrollbar">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
          {[0, 0.5, 1].map((ratio) => {
            const y = h - padY - ratio * plotH;
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.08"
                strokeDasharray={ratio > 0 ? '3 3' : undefined}
              />
            );
          })}

          {activeIdx !== null && (
            <line
              x1={getX(activeIdx)}
              y1={padY}
              x2={getX(activeIdx)}
              y2={h - padY}
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeDasharray="3 3"
            />
          )}

          <polyline
            points={pointsInc}
            fill="none"
            stroke="#10B981"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={pointsExp}
            fill="none"
            stroke="#F43F5E"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {data.map((d, i) => {
            const cx = getX(i);
            const isSelected = activeIdx === i;
            return (
              <g
                key={i}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => setActiveIdx(isSelected ? null : i)}
              >
                <rect x={cx - 12} y={padY - 10} width="24" height={plotH + 26} fill="transparent" />
                <circle
                  cx={cx}
                  cy={getY(d.inc)}
                  r={isSelected ? 5.5 : 3.5}
                  fill="#10B981"
                  stroke={t.cardHex}
                  strokeWidth="2"
                />
                <circle
                  cx={cx}
                  cy={getY(d.exp)}
                  r={isSelected ? 5.5 : 3.5}
                  fill="#F43F5E"
                  stroke={t.cardHex}
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={h - 5}
                  fontSize="10"
                  fill="currentColor"
                  opacity={isSelected ? 1 : 0.55}
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  {d.month}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
});

// 互動式近 6 個月收支長條對比圖
export const MonthlyBarChart = React.memo(({ allTxs, baseDate, scopeLabel, isPrivacy = false, t }) => {
  const [selectedIdx, setSelectedIdx] = useState(5);

  const months = useMemo(() => {
    const list = [];
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - offset, 1);
      const ym = getLocalYYYYMM(d);
      let inc = 0;
      let exp = 0;
      allTxs.forEach((tx) => {
        if (tx.month === ym) {
          if (tx.type === 'income') inc += Number(tx.amount) || 0;
          else if (tx.type === 'expense') exp += Number(tx.amount) || 0;
        }
      });
      list.push({ ym, label: `${d.getMonth() + 1}月`, inc, exp, net: inc - exp });
    }
    return list;
  }, [allTxs, baseDate]);

  const maxVal = Math.max(...months.map((m) => Math.max(m.inc, m.exp)), 1);
  const current = months[selectedIdx] || months[months.length - 1];

  return (
    <div className={`hl-sheen ${t.cardInner} rounded-[2rem] p-5 border ${t.border} hl-card space-y-4 overflow-hidden`}>
      <div className="flex justify-between items-center gap-2">
        <h4 className={`font-black text-sm flex items-center gap-2 ${t.text} truncate`}>
          <span
            className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ring-1"
            style={{
              backgroundColor: `${t.accentHex}1F`,
              color: t.accentHex,
              borderColor: `${t.accentHex}33`
            }}
          >
            <BarChart3 className="w-4 h-4" />
          </span>
          <span className="truncate">
            近 6 個月收支對比{scopeLabel ? ` · ${scopeLabel}` : ''}
          </span>
        </h4>
        <div className="flex gap-2.5 text-[11px] font-bold shrink-0">
          <span className="text-emerald-500">● 收入</span>
          <span className="text-rose-500">● 支出</span>
        </div>
      </div>

      {current && (
        <div className={`hl-num flex flex-wrap justify-between items-center gap-x-2.5 gap-y-1 p-3 rounded-xl ${t.bg} border ${t.border} text-[11px] sm:text-xs font-bold`}>
          <span className={`${t.text} whitespace-nowrap shrink-0`}>{current.ym}</span>
          <div className="flex flex-wrap items-center justify-end gap-x-2.5 gap-y-0.5">
            <span className="text-emerald-500 whitespace-nowrap shrink-0">
              {maskAmount(`+$${current.inc.toLocaleString()}`, isPrivacy)}
            </span>
            <span className="text-rose-500 whitespace-nowrap shrink-0">
              {maskAmount(`-$${current.exp.toLocaleString()}`, isPrivacy)}
            </span>
            <span className={`${current.net >= 0 ? t.primaryText : 'text-amber-500'} whitespace-nowrap shrink-0`}>
              淨額 {maskAmount(`${current.net >= 0 ? '+' : ''}$${current.net.toLocaleString()}`, isPrivacy)}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-6 gap-2 items-end h-36 pt-2">
        {months.map((m, idx) => {
          const incH = Math.max(4, Math.round((m.inc / maxVal) * 100));
          const expH = Math.max(4, Math.round((m.exp / maxVal) * 100));
          const isSelected = idx === selectedIdx;
          return (
            <button
              key={m.ym}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              style={isSelected ? { boxShadow: `inset 0 0 0 1px ${t.accentHex}66` } : undefined}
              className={`flex flex-col items-center gap-2 h-full justify-end p-1.5 rounded-xl transition-all ${
                isSelected ? `${t.bg} shadow-sm` : 'hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <div className="flex items-end gap-1 h-24 w-full justify-center">
                <div
                  className={`w-3 rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all duration-500 ${
                    isSelected ? 'shadow-[0_0_10px_rgba(16,185,129,0.35)]' : 'opacity-85'
                  }`}
                  style={{ height: `${m.inc > 0 ? incH : 3}%` }}
                />
                <div
                  className={`w-3 rounded-t-md bg-gradient-to-t from-rose-600 to-rose-400 transition-all duration-500 ${
                    isSelected ? 'shadow-[0_0_10px_rgba(244,63,94,0.35)]' : 'opacity-85'
                  }`}
                  style={{ height: `${m.exp > 0 ? expH : 3}%` }}
                />
              </div>
              <span className={`text-[11px] font-black ${isSelected ? t.primaryText : t.textM}`}>
                {m.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

// 資產淨值 / 成員或單一帳戶餘額近 6 個月成長曲線（由目前餘額反推各月底數值）
export const NetWorthChart = React.memo(({ allTxs, totalAssets, baseDate, filterAccount, accounts = [], scopeLabel, isPrivacy = false, t }) => {
  const [hoverIdx, setHoverIdx] = useState(null);
  const scope = useMemo(
    () => parseAccountFilter(filterAccount, accounts),
    [filterAccount, accounts]
  );
  const isScoped = scope.mode !== 'all';

  const series = useMemo(() => {
    const nowYm = getLocalYYYYMM(baseDate);
    const monthlyNet = {};
    allTxs.forEach((tx) => {
      if (!tx.month) return;
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'transfer') {
        if (!isScoped) return;
        let delta = 0;
        if (scope.matchingIds.has(tx.fromAccountId)) delta -= amt;
        if (scope.matchingIds.has(tx.toAccountId)) delta += amt;
        if (delta !== 0) monthlyNet[tx.month] = (monthlyNet[tx.month] || 0) + delta;
        return;
      }
      monthlyNet[tx.month] = (monthlyNet[tx.month] || 0) + (tx.type === 'income' ? amt : -amt);
    });

    const months = [];
    for (let offset = 0; offset < 6; offset++) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - offset, 1);
      months.push({ ym: getLocalYYYYMM(d), label: `${d.getMonth() + 1}月` });
    }

    let running = totalAssets;
    Object.entries(monthlyNet).forEach(([ym, net]) => {
      if (ym > nowYm) running -= net;
    });

    const points = [];
    months.forEach((m) => {
      points.push({ ...m, value: Math.round(running) });
      running -= monthlyNet[m.ym] || 0;
    });

    return points.reverse();
  }, [allTxs, totalAssets, baseDate, isScoped, scope]);

  if (series.length === 0) return null;

  const minVal = Math.min(...series.map((s) => s.value));
  const maxVal = Math.max(...series.map((s) => s.value));
  const range = Math.max(1, maxVal - minVal);

  const w = 320;
  const h = 130;
  const padX = 24;
  const padY = 20;
  const getX = (i) => padX + (i * (w - 2 * padX)) / Math.max(1, series.length - 1);
  const getY = (val) => h - padY - ((val - minVal) / range) * (h - 2 * padY);

  const linePts = series.map((s, i) => `${getX(i)},${getY(s.value)}`).join(' ');
  const areaPts = `${getX(0)},${h - padY} ${linePts} ${getX(series.length - 1)},${h - padY}`;
  const active = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1];
  const delta = series[series.length - 1].value - series[0].value;

  return (
    <div className={`hl-sheen relative overflow-hidden ${t.cardInner} rounded-[2rem] p-5 border ${t.border} hl-card space-y-3`}>
      <div
        aria-hidden="true"
        className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-sky-500/12 blur-[30px] pointer-events-none"
      />
      <div className="relative z-10 flex justify-between items-center gap-2">
        <h4 className={`font-black text-sm flex items-center gap-2 ${t.text} truncate`}>
          <span className="w-7 h-7 rounded-xl bg-sky-500/12 text-sky-500 ring-1 ring-sky-500/20 flex items-center justify-center shrink-0">
            <Landmark className="w-4 h-4" />
          </span>
          <span className="truncate">
            {isScoped ? `帳戶餘額趨勢${scopeLabel ? ` · ${scopeLabel}` : ''}` : '資產淨值趨勢'}
          </span>
        </h4>
        <span
          className={`hl-num text-[11px] font-black px-2.5 py-1 rounded-full shrink-0 border ${
            delta >= 0
              ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
          }`}
        >
          6個月 {maskAmount(`${delta >= 0 ? '+' : ''}$${delta.toLocaleString()}`, isPrivacy)}
        </span>
      </div>

      <div className="relative z-10 flex justify-between items-baseline px-1">
        <span className={`text-xs font-bold ${t.textM}`}>
          {active.ym} {isScoped ? '餘額' : '淨值'}
        </span>
        <span className={`hl-num text-2xl font-black ${t.text}`}>
          {maskAmount(`$${active.value.toLocaleString()}`, isPrivacy)}
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="relative z-10 w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="netWorthGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <polygon points={areaPts} fill="url(#netWorthGrad)" />
        <polyline
          points={linePts}
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {series.map((s, i) => {
          const cx = getX(i);
          const cy = getY(s.value);
          const isAct = hoverIdx === i || (hoverIdx === null && i === series.length - 1);
          return (
            <g
              key={s.ym}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(i)}
              onClick={() => setHoverIdx(i)}
            >
              <rect x={cx - 18} y={0} width="36" height={h} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isAct ? 5.5 : 3.5}
                fill="#0EA5E9"
                stroke={t.cardHex}
                strokeWidth="2"
              />
              <text
                x={cx}
                y={h - 3}
                fontSize="10"
                fill="currentColor"
                opacity={isAct ? 1 : 0.55}
                textAnchor="middle"
                fontWeight="bold"
              >
                {s.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});

// 家庭成員付款統計卡片（老公 / 老婆 / 共同）
export const PayerStatsCard = React.memo(({ payerStats, isPrivacy = false, t }) => {
  const total = payerStats.total || 1;
  const members = [
    {
      key: 'joint',
      label: '共同帳戶',
      icon: '🏠',
      color: 'bg-amber-500',
      textColor: 'text-amber-600 dark:text-amber-400',
      cardClass: t.isDark
        ? 'border-amber-400/20 bg-gradient-to-br from-amber-500/[0.12] via-[#1D202A] to-transparent'
        : 'border-amber-200/75 bg-gradient-to-br from-amber-50/90 via-white to-white shadow-sm',
      data: payerStats.joint
    },
    {
      key: 'husband',
      label: '老公付款',
      icon: '👨',
      color: 'bg-sky-500',
      textColor: 'text-sky-600 dark:text-sky-400',
      cardClass: t.isDark
        ? 'border-sky-400/20 bg-gradient-to-br from-sky-500/[0.12] via-[#182230] to-transparent'
        : 'border-sky-200/75 bg-gradient-to-br from-sky-50/90 via-white to-white shadow-sm',
      data: payerStats.husband
    },
    {
      key: 'wife',
      label: '老婆付款',
      icon: '👩',
      color: 'bg-pink-500',
      textColor: 'text-pink-600 dark:text-pink-400',
      cardClass: t.isDark
        ? 'border-pink-400/20 bg-gradient-to-br from-pink-500/[0.12] via-[#271C24] to-transparent'
        : 'border-pink-200/75 bg-gradient-to-br from-pink-50/90 via-white to-white shadow-sm',
      data: payerStats.wife
    }
  ];

  return (
    <div className={`hl-sheen ${t.cardInner} rounded-[2rem] p-5 sm:p-6 border ${t.border} hl-card space-y-4 overflow-hidden`}>
      <div className="flex justify-between items-center gap-2">
        <h3 className="font-black text-base flex items-center gap-2">
          <span
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${t.accentHex}1F`, color: t.accentHex }}
          >
            <Users className="w-4 h-4" />
          </span>
          家庭成員支出統計
        </h3>
        <span className={`hl-num text-[11px] font-bold px-2.5 py-1 rounded-full ${t.bg} border ${t.border} ${t.textM}`}>
          總計 {maskAmount(`$${payerStats.total.toLocaleString()}`, isPrivacy)}
        </span>
      </div>

      {/* 堆疊比例條 */}
      <div className={`h-2.5 w-full rounded-full overflow-hidden flex ${t.bg} border ${t.border}`}>
        {members.map((m) => {
          const pct = payerStats.total > 0 ? (m.data.amount / total) * 100 : 0;
          if (pct <= 0) return null;
          return (
            <div
              key={m.key}
              className={`${m.color} h-full transition-all duration-700`}
              style={{ width: `${pct}%` }}
              title={isPrivacy ? `${m.label}: 已隱藏` : `${m.label}: $${m.data.amount.toLocaleString()}`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {members.map((m) => {
          const pct = payerStats.total > 0 ? Math.round((m.data.amount / total) * 100) : 0;
          return (
            <div
              key={m.key}
              className={`p-3 rounded-2xl border ${m.cardClass} text-center space-y-1 transition-all`}
            >
              <div className="text-xl">{m.icon}</div>
              <p className={`text-[11px] font-extrabold ${t.textM}`}>{m.label}</p>
              <p className={`hl-num font-black text-sm ${m.textColor} truncate`}>
                {maskAmount(`$${m.data.amount.toLocaleString()}`, isPrivacy)}
              </p>
              <p className={`hl-num text-[10px] font-bold ${t.textM}`}>
                {pct}% · {m.data.count} 筆
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
});
