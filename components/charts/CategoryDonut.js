'use client';

import { useMemo, useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import ChartTooltip from './ChartTooltip';
import { getCategory } from '@/lib/categories';
import { usePrefs } from '@/lib/prefs';
import { useFormat } from '@/lib/store';

const MAX_SLICES = 7;

// Kategoriyalar bo'yicha xarajatlar. Rang kategoriyaga biriktirilgan (o'ringa emas), 7 tadan ortig'i "Boshqalar"ga yig'iladi
export default function CategoryDonut({ items, size = 220, showLegend = true, centerLabel }) {
  const { t } = usePrefs();
  const f = useFormat();
  const [hover, setHover] = useState(null);

  const slices = useMemo(() => {
    const top = items.slice(0, MAX_SLICES).map((i) => ({
      id: i.category,
      name: t(`cat.${i.category}`),
      value: i.amount,
      share: i.share,
      fill: getCategory(i.category).color,
    }));
    const rest = items.slice(MAX_SLICES);
    if (rest.length) {
      const value = rest.reduce((s, i) => s + i.amount, 0);
      const share = rest.reduce((s, i) => s + i.share, 0);
      top.push({ id: 'rest', name: t('cat.restGroup'), value, share, fill: 'var(--cat-other)' });
    }
    return top;
  }, [items, t]);

  const total = slices.reduce((s, x) => s + x.value, 0);

  return (
    <div className={`donut-wrap ${showLegend ? '' : 'no-legend'}`}>
      <div className="donut" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={slices.length > 1 ? 2 : 0}
              cornerRadius={4}
              stroke="none"
              onMouseEnter={(_, index) => setHover(index)}
              onMouseLeave={() => setHover(null)}
              isAnimationActive
            >
              {slices.map((s, i) => (
                <Cell key={s.id} fill={s.fill} opacity={hover === null || hover === i ? 1 : 0.35} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip labelFormatter={(_, p) => p?.[0]?.name} valueFormatter={(v) => `${f.money(v)} · ${f.pct(total ? (v / total) * 100 : 0)}`} names={{ value: '' }} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <span className="donut-center-label">{centerLabel || t('common.total')}</span>
          <strong>{f.compact(total)}</strong>
        </div>
      </div>
      {showLegend && (
        <ul className="donut-legend">
          {slices.map((s, i) => (
            <li
              key={s.id}
              className={hover !== null && hover !== i ? 'dim' : ''}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <span className="swatch" style={{ background: s.fill }} />
              <span className="donut-legend-name">{s.name}</span>
              <span className="donut-legend-pct">{f.pct(s.share)}</span>
              <span className="donut-legend-value">{f.money(s.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
