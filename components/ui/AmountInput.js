'use client';

import { CURRENCIES } from '@/lib/format';
import { useFormat } from '@/lib/store';

// Summani o'qishga qulay ko'rinishda (1 250 000) kiritish maydoni.
// value — oddiy satr ("1250000", "99.5", "-300") yoki son; onChange ham oddiy satr qaytaradi.
function groupDigits(raw, decimals) {
  const cleaned = String(raw).replace(/[^\d.,]/g, '').replace(',', '.');
  const [intPart, ...rest] = cleaned.split('.');
  const intDigits = intPart.replace(/^0+(?=\d)/, '');
  const grouped = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (decimals > 0 && rest.length) return `${grouped},${rest.join('').slice(0, decimals)}`;
  return grouped;
}

export default function AmountInput({ value, onChange, id, placeholder = '0', invalid, allowNegative = false, ...rest }) {
  const f = useFormat();
  const decimals = CURRENCIES[f.currency]?.decimals ?? 0;
  const str = value === null || value === undefined ? '' : String(value);
  const negative = allowNegative && /^[-−]/.test(str);
  const display = (negative ? '−' : '') + groupDigits(str.replace(/^[-−]/, ''), decimals);

  return (
    <div className={`amount-input ${invalid ? 'invalid' : ''}`}>
      <input
        id={id}
        className="input"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={display}
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          const raw = e.target.value;
          const neg = allowNegative && /^\s*[-−]/.test(raw);
          const plain = groupDigits(raw.replace(/[-−]/g, ''), decimals).replace(/\s/g, '').replace(',', '.');
          onChange((neg ? '-' : '') + plain);
        }}
        {...rest}
      />
      <span className="amount-suffix">{f.symbol}</span>
    </div>
  );
}
