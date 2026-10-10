'use client';

// Barcha grafiklar uchun yagona tooltip ko'rinishi
export default function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter, names = {} }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{labelFormatter ? labelFormatter(label, payload) : label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="chart-tooltip-row">
          <span className="swatch" style={{ background: p.payload?.fill || p.color || p.fill }} />
          <span className="chart-tooltip-name">{names[p.dataKey] ?? p.name}</span>
          <strong>{valueFormatter ? valueFormatter(p.value) : p.value}</strong>
        </div>
      ))}
    </div>
  );
}

export function ChartLegend({ items }) {
  return (
    <div className="chart-legend">
      {items.map((i) => (
        <span key={i.label} className="chart-legend-item">
          <span className={`swatch ${i.dashed ? 'dashed' : ''}`} style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}
