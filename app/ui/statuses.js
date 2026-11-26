// Deal statuses: pill tone and icon; the label comes from the dictionary (status.<key>). One set for the whole app.
// Tones are in styles/components.css (.ui-pill[data-tone]). Color always comes with text.
import {
    CircleCheck, CircleX, Clock, Eye, Hourglass, LoaderCircle, Scale, ShieldCheck, Undo2, UserCheck, Wallet,
} from 'lucide-react';
import { t } from '../i18n';

export const STATUSES = {
    created:          { tone: 'neutral', icon: Hourglass },
    requested:        { tone: 'blue',    icon: UserCheck },
    accepted:         { tone: 'gold',    icon: Wallet },
    funding:          { tone: 'gold',    icon: LoaderCircle },
    funded:           { tone: 'amber',   icon: ShieldCheck },
    in_progress:      { tone: 'amber',   icon: Clock },
    submitted:        { tone: 'indigo',  icon: Eye },
    refund_requested: { tone: 'gold',    icon: Undo2 },
    disputed:         { tone: 'red',     icon: Scale },
    releasing:        { tone: 'green',   icon: LoaderCircle },
    refunding:        { tone: 'teal',    icon: LoaderCircle },
    completed:        { tone: 'green',   icon: CircleCheck },
    refunded:         { tone: 'teal',    icon: Undo2 },
    cancelled:        { tone: 'grey',    icon: CircleX },
};

export function statusInfo(status) {
    const info = STATUSES[status];
    if (!info) return { label: status || t('status.unknown'), tone: 'neutral', icon: Hourglass };
    return { ...info, label: t(`status.${status}`) };
}
