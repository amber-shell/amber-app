// Memo before an irreversible action (delivery, dispute, statement, decision): a calm block with an icon and items.
// icon - a custom icon ("i" by default); tone='warning' - a warm border for an important warning.
import { Info } from 'lucide-react';

export default function Memo({ title, items = [], children, tone = 'info', icon: Icon = Info }) {
    return (
        <div className='ui-memo' data-tone={tone}>
            <Icon size={16} className='ui-memo__icon' aria-hidden='true' />
            <div className='ui-memo__body'>
                {title && <b className='ui-memo__title'>{title}</b>}
                {items.length > 0 && <ul>{items.map((text, i) => <li key={i}>{text}</li>)}</ul>}
                {children}
            </div>
        </div>
    );
}
