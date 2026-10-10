'use client';

import { useId } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine } from 'recharts';
import ChartTooltip from './ChartTooltip';

// Balans / jamg'arma o'sishi kabi vaqt bo'yicha o'zgarish grafigi
export default function AreaTrendChart({
  data,
  xKey = 'key',
  series,
  height = 260,
  xFormatter,
  yFormatter,
  tooltipLabel,
  tooltipValue,
  minimal = false,
  reference,
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <div className="chart-box" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={minimal ? { top: 4, right: 0, bottom: 0, left: 0 } : { top: 10, right: 8, bottom: 0, left: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={minimal ? 0.35 : 0.28} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {!minimal && <CartesianGrid vertical={false} stroke="var(--grid)" />}
          <XAxis
            dataKey={xKey}
            hide={minimal}
            tickFormatter={xFormatter}
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
            interval="preserveStartEnd"
          />
          <YAxis
            hide={minimal}
            tickFormatter={yFormatter}
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={64}
            domain={['auto', 'auto']}
          />
          <Tooltip
            cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1 }}
            content={<ChartTooltip labelFormatter={tooltipLabel} valueFormatter={tooltipValue || yFormatter} names={Object.fromEntries(series.map((s) => [s.key, s.name]))} />}
          />
          {reference && (
            <ReferenceLine
              y={reference.value}
              stroke={reference.color || 'var(--warning)'}
              strokeDasharray="5 5"
              label={{ value: reference.label, position: 'insideTopRight', fill: 'var(--text-2)', fontSize: 12 }}
            />
          )}
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              fill={`url(#${uid}-${s.key})`}
              dot={false}
              activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }}
              isAnimationActive={!minimal}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
