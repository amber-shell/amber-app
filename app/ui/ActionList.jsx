'use client'
// Action list in the "More" sheet: a row = icon + label (+ explanation). danger - a red row.
import { ChevronRight } from 'lucide-react';
import { haptic } from '../lib/telegram';

export default function ActionList({ items, onPick }) {
    return (
        <div className='ui-list'>
            {items.map((item) => {
                const Icon = item.icon;
                return (
                    <button key={item.id} type='button' className='ui-list__row ui-list__row--btn'
                        data-danger={item.variant === 'danger' || undefined}
                        onClick={() => { haptic.select(); onPick(item); }}>
                        {Icon && (
                            <span className='ui-icon-tile' data-tone={item.variant === 'danger' ? 'red' : 'neutral'}>
                                <Icon size={18} aria-hidden='true' />
                            </span>
                        )}
                        <span className='ui-list__main'>
                            <span className='ui-list__title'>{item.label}</span>
                            {item.hint && <span className='ui-list__sub'>{item.hint}</span>}
                        </span>
                        <ChevronRight size={18} className='muted' aria-hidden='true' />
                    </button>
                );
            })}
        </div>
    );
}
