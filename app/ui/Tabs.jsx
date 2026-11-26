'use client'
// Segmented tabs (Terms / Delivery / History; System / Light / Dark).
// items: [{ value, label, count? }]. Left/right arrows switch tabs from the keyboard.
import { haptic } from '../lib/telegram';

export default function Tabs({ items, value, onChange, label, wrap = false }) {
    const select = (next) => {
        if (next === value) return;
        haptic.select();
        onChange(next);
    };
    const onKeyDown = (e) => {
        const index = items.findIndex((i) => i.value === value);
        if (e.key === 'ArrowRight') select(items[(index + 1) % items.length].value);
        if (e.key === 'ArrowLeft') select(items[(index - 1 + items.length) % items.length].value);
    };
    return (
        <div className={wrap ? 'ui-tabs ui-tabs--wrap' : 'ui-tabs'} role='tablist' aria-label={label} onKeyDown={onKeyDown}>
            {items.map((item) => (
                <button key={item.value} type='button' role='tab' className='ui-tab'
                    aria-selected={item.value === value} tabIndex={item.value === value ? 0 : -1}
                    onClick={() => select(item.value)}>
                    {item.icon && <item.icon size={15} aria-hidden='true' />}
                    {item.label}
                    {item.count !== undefined && <span className='ui-tab__count'>{item.count}</span>}
                </button>
            ))}
        </div>
    );
}
