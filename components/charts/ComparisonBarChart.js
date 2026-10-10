'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import ChartTooltip, { ChartLegend } from './ChartTooltip';

// Gorizontal taqqoslash: joriy/oldingi oy yoki reja/fakt
export default function ComparisonBarChart({ data, a, b, valueFormatter, tooltipValue }) {
  const height = Math.max(160, data.length * 46 + 30);
  return (
    <div>
      <ChartLegend items={[a, b].map((s) => ({ label: s.name, color: s.color }))} />
      <div className="chart-box" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 6, right: 12, bottom: 0, left: 0 }} barGap={2} barCategoryGap="26%">
            <CartesianGrid horizontal={false} stroke="var(--grid)" />
            <XAxis type="number" tickFormatter={valueFormatter} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="label"
              width={112}
              tick={{ fill: 'var(--text-2)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--hover)' }}
              content={<ChartTooltip valueFormatter={tooltipValue || valueFormatter} names={{ [a.key]: a.name, [b.key]: b.name }} />}
            />
            <Bar dataKey={a.key} fill={a.color} radius={[0, 4, 4, 0]} maxBarSize={14} />
            <Bar dataKey={b.key} fill={b.color} radius={[0, 4, 4, 0]} maxBarSize={14} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
