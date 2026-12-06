import { useState } from 'react';
import type { Currency } from '../../core/types';
import { money, parseAmount, toChf } from './logic';

/** Saisie d'un montant avec choix CHF / EUR et conversion affichée. */
export function AmountField({
  amount, currency, rate, onChange, autoFocus, label = 'Montant',
}: { amount: number; currency: Currency; rate: number; onChange: (a: number, c: Currency) => void; autoFocus?: boolean; label?: string }) {
  const [text, setText] = useState(amount ? String(amount) : '');
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="amount-row">
        <input
          className="input amount-input"
          inputMode="decimal"
          placeholder="0.00"
          value={text}
          autoFocus={autoFocus}
          aria-label={label}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseAmount(e.target.value), currency);
          }}
        />
        <div className="cur-toggle" role="radiogroup" aria-label="Devise">
          {(['CHF', 'EUR'] as Currency[]).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={currency === c} className={currency === c ? 'on' : ''} onClick={() => onChange(amount, c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
      {currency === 'EUR' && amount > 0 && (
        <span className="field-hint">
          ≈ {money(toChf(amount, 'EUR', rate))} (1 € = {rate} CHF)
        </span>
      )}
    </div>
  );
}
