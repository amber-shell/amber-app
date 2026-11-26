// "Awaiting your action": whose turn it is in a deal from the list (/api/deals/my). The same meaning as "What's next" on
// the deal page (flow.js), but from the list fields. Returns { label, icon, tone, deadline } or null - not your turn.
import { CalendarPlus, CircleAlert, Eye, Mail, Play, Scale, Undo2, Upload, UserCheck, Wallet } from 'lucide-react';
import { t } from '../i18n';

const overdue = (iso, now) => Boolean(iso) && new Date(iso).getTime() <= now;

export function attentionFor(d, now) {
    const customer = d.role === 'customer';
    switch (d.status) {
        case 'created': {
            // Addressed deal: the addressee is offered a deal - accept the terms or decline
            const creatorSide = d.created_by === 'executor' ? 'executor' : 'customer';
            return d.addressed && d.role !== creatorSide ? { label: t('attention.offer'), icon: Mail, tone: 'amber' } : null;
        }
        case 'requested': {
            // The deal creator confirms the responder (GROW-01: for an executor's "invoice" - the executor)
            const x = d.created_by === 'executor';
            if (d.role !== (x ? 'executor' : 'customer')) return null;
            return { label: x ? t('attention.confirmCustomer') : t('attention.confirmExecutor'), icon: UserCheck, tone: 'blue' };
        }
        case 'accepted':
            // The deposit is signed and in flight - it is no longer the customer's turn
            return customer && !d.deposit_pending
                ? { label: t('attention.deposit'), icon: Wallet, tone: 'gold', deadline: d.deposit_deadline } : null;
        case 'funded':
        case 'in_progress':
            if (customer) {
                if (d.extension_requested) return { label: t('attention.answerExtension'), icon: CalendarPlus, tone: 'amber' };
                if (overdue(d.work_deadline, now)) return { label: t('attention.deadlinePassed'), icon: CircleAlert, tone: 'red' };
                return null;
            }
            return d.status === 'funded'
                ? { label: t('attention.start'), icon: Play, tone: 'amber', deadline: d.work_deadline }
                : { label: t('attention.submit'), icon: Upload, tone: 'amber', deadline: d.work_deadline };
        case 'refund_requested':
            return customer ? null : { label: t('attention.answerRefund'), icon: Undo2, tone: 'red', deadline: d.refund_deadline };
        case 'submitted':
            return customer ? { label: t('attention.review'), icon: Eye, tone: 'indigo', deadline: d.review_deadline } : null;
        case 'disputed':
            return { label: t('attention.dispute'), icon: Scale, tone: 'red', deadline: d.dispute_deadline };
        default:
            return null;
    }
}
