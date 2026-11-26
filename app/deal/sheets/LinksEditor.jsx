'use client'
// List of extra links "label + link" (work delivery, dispute statement). value: [{label, value}]
import { Plus, Trash2 } from 'lucide-react';
import { t } from '../../i18n';

export default function LinksEditor({ value, onChange, max }) {
    const update = (i, key, v) => onChange(value.map((x, j) => (j === i ? { ...x, [key]: v } : x)));
    return (
        <div className='stack' style={{ gap: 8 }}>
            {value.map((x, i) => (
                <div key={i} className='link-row'>
                    <div className='link-row__inputs'>
                        <input className='ui-input' maxLength={100} placeholder={t('deal.f.linkLabel')} value={x.label}
                            aria-label={t('deal.f.linkLabel')} onChange={(e) => update(i, 'label', e.target.value)} />
                        <input className='ui-input' maxLength={1000} placeholder='https://' value={x.value} inputMode='url'
                            aria-label={t('deal.f.linkValue')} onChange={(e) => update(i, 'value', e.target.value)} />
                    </div>
                    <button type='button' className='ui-icon-btn' aria-label={t('deal.f.removeLink')}
                        onClick={() => onChange(value.filter((_, j) => j !== i))}>
                        <Trash2 size={18} aria-hidden='true' />
                    </button>
                </div>
            ))}
            {value.length < max && (
                <button type='button' className='ui-btn ui-btn--link' onClick={() => onChange([...value, { label: '', value: '' }])}>
                    <span className='ui-btn__label'><Plus size={16} aria-hidden='true' />{t('deal.f.addLink')}</span>
                </button>
            )}
        </div>
    );
}
