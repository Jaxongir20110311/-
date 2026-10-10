'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import ChartTooltip, { ChartLegend } from './ChartTooltip';
import { usePrefs } from '@/lib/prefs';

export default function IncomeExpenseChart({ data, height = 280, xFormatter, yFormatter, tooltipLabel, tooltipValue }) {
  const { t } = usePrefs();
  return (
    <div>
      <ChartLegend
        items={[
          { label: t('tx.incomePlural'), color: 'var(--income)' },
          { label: t('tx.expensePlural'), color: 'var(--expense)' },
        ]}
      />
      <div className="chart-box" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="key"
              tickFormatter={xFormatter}
              tick={{ fill: 'var(--muted)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              minTickGap={8}
            />
            <YAxis tickFormatter={yFormatter} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} width={64} />
            <Tooltip
              cursor={{ fill: 'var(--hover)' }}
              content={
                <ChartTooltip
                  labelFormatter={tooltipLabel}
                  valueFormatter={tooltipValue || yFormatter}
                  names={{ income: t('tx.incomePlural'), expense: t('tx.expensePlural') }}
                />
              }
            />
            <Bar dataKey="income" fill="var(--income)" radius={[4, 4, 0, 0]} maxBarSize={24} />
            <Bar dataKey="expense" fill="var(--expense)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
