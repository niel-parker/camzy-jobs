'use client';

import React from 'react';

export function stripCommas(raw: string | number | undefined | null): string {
  if (raw === null || raw === undefined) return '';
  const cleaned = String(raw).replace(/,/g, '').replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

export function formatIndianSalary(raw: string | number | undefined | null): string {
  const clean = stripCommas(raw);
  if (!clean) return '';

  const hasTrailingDot = clean.endsWith('.');
  const [intPart, decPart] = clean.split('.');

  const formattedInt = intPart ? Number(intPart).toLocaleString('en-IN') : '';
  if (hasTrailingDot) return `${formattedInt}.`;
  if (decPart !== undefined) return `${formattedInt}.${decPart}`;
  return formattedInt;
}

export function formatLpaPreview(raw: string | number | undefined | null): string | null {
  const clean = stripCommas(raw);
  const num = Number(clean);
  if (!clean || isNaN(num) || num <= 0) return null;
  if (num < 100) return `${num} LPA`;
  const lpa = num / 100000;
  return `₹${num.toLocaleString('en-IN')} (${lpa.toFixed(2).replace(/\.?0+$/, '')} LPA)`;
}

interface FormattedSalaryInputProps {
  value: string | number | undefined | null;
  onChangeValue: (numericString: string) => void;
  onBlurValue?: (numericString: string) => void;
  onEnterValue?: (numericString: string) => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
  showHint?: boolean;
  hintPrefix?: string;
}

export const FormattedSalaryInput: React.FC<FormattedSalaryInputProps> = ({
  value,
  onChangeValue,
  onBlurValue,
  onEnterValue,
  placeholder = 'e.g. 5,00,000',
  className = '',
  required = false,
  showHint = true,
  hintPrefix,
}) => {
  const displayValue = formatIndianSalary(value);
  const hint = showHint ? formatLpaPreview(value) : null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const clean = stripCommas(e.target.value);
    onChangeValue(clean);
  };

  return (
    <div>
      <input
        type="text"
        inputMode="decimal"
        required={required}
        placeholder={placeholder}
        value={displayValue}
        onChange={handleChange}
        onBlur={(e) => {
          if (onBlurValue) {
            onBlurValue(stripCommas(e.target.value));
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnterValue) {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
            onEnterValue(stripCommas((e.target as HTMLInputElement).value));
          }
        }}
        className={className}
      />
      {hint && (
        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">
          {hintPrefix ? `${hintPrefix}: ` : ''}{hint}
        </span>
      )}
    </div>
  );
};
