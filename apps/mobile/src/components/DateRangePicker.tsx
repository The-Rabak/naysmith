import React from 'react';

export type DateRange = '7d' | '30d' | '90d';

interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

const PRESETS: { label: string; value: DateRange }[] = [
  { label: '7d', value: '7d' },
  { label: '30d', value: '30d' },
  { label: '90d', value: '90d' },
];

export default function DateRangePicker({ value, onChange }: DateRangePickerProps): React.JSX.Element {
  return (
    <div style={{ display: 'flex', gap: '8px' }}>
      {PRESETS.map(preset => (
        <button
          key={preset.value}
          onClick={() => onChange(preset.value)}
          style={{
            flex: 1,
            padding: '8px 0',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '0.875rem',
            background: value === preset.value ? '#4F46E5' : '#f1f5f9',
            color: value === preset.value ? '#fff' : '#64748b',
            transition: 'background 0.15s, color 0.15s',
          }}
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}
