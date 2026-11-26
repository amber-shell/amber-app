'use client'
// Filter chips: a horizontal row, scrolls on a narrow screen (Control, Analytics).
// items: [{ value, label, count?, tone? }] - tone tints the selected chip (red / gold / blue).
import { haptic } from '../lib/telegram';

export default function Chips({ items, value, onChange, label }) {
    return (
        <div className='chips' role='group' aria-label={label}>
            {items.map((it) => (
                <button key={it.value} type='button' className='chip' data-tone={it.tone} aria-pressed={it.value === value}
                    onClick={() => { if (it.value !== value) { haptic.select(); onChange(it.value); } }}>
                    {it.label}
                    {it.count !== undefined && <span className='chip__count mono'>{it.count}</span>}
                </button>
            ))}
        </div>
    );
}
