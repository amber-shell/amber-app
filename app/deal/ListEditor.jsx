'use client'
// Numbered list editor: acceptance criteria, delivery form fields. Shared by the create form (CreateForm)
// and the service order sheet (the client writes the criteria). checkLinks - a red caption if an item contains a link.
import { Plus, Trash2 } from 'lucide-react';
import { hasLink } from '../lib/links';
import { t } from '../i18n';

export const MAX_LIST = 20;   // like schemas.MAX_LIST on the backend

export default function ListEditor({ items, onChange, min, placeholderFirst, placeholderMore, addLabel, removeLabel,
    maxLength, checkLinks }) {
    const update = (i, v) => onChange(items.map((x, j) => (j === i ? v : x)));
    return (
        <div className='stack' style={{ gap: 8 }}>
            {items.map((value, i) => (
                <div key={i} className='stack' style={{ gap: 4 }}>
                <div className='list-editor__row'>
                    <span className='mono list-editor__n' aria-hidden='true'>{String(i + 1).padStart(2, '0')}</span>
                    <input className='ui-input' value={value} maxLength={maxLength}
                        placeholder={i === 0 ? placeholderFirst : placeholderMore} aria-label={`${placeholderMore} ${i + 1}`}
                        onChange={(e) => update(i, e.target.value)} />
                    {items.length > min && (
                        <button type='button' className='ui-icon-btn' aria-label={removeLabel}
                            onClick={() => onChange(items.filter((_, j) => j !== i))}>
                            <Trash2 size={18} aria-hidden='true' />
                        </button>
                    )}
                </div>
                {checkLinks && hasLink(value) && <span className='ui-error'>{t('create.linkError')}</span>}
                </div>
            ))}
            {items.length < MAX_LIST && (
                <button type='button' className='ui-btn ui-btn--link' onClick={() => onChange([...items, ''])}>
                    <span className='ui-btn__label'><Plus size={16} aria-hidden='true' />{addLabel}</span>
                </button>
            )}
        </div>
    );
}
