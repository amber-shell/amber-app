'use client'
// "What's next": one sentence - whose turn it is and what to do. Below it - what matters right now:
// who responded, an extension request, a return for revision, the escrow state, the dispute progress and arbiter questions.
// The icon "breathes" while waiting for the other party and "pops" when it is your turn; the escrow state is a line with an icon.
import { ArrowRight, CircleCheck, Hourglass, MessageCircleQuestion, RotateCcw, Scale, CalendarPlus,
    Lock, LockOpen, Undo2, Send, Ban } from 'lucide-react';
import Spinner from '../ui/Spinner';
import Avatar from '../ui/Avatar';
import AnimatedEmoji from '../ui/AnimatedEmoji';
import { chainOn, nextStep } from './flow';
import { formatDateShort, personName } from '../lib/format';
import { openTelegramLink } from '../lib/telegram';
import { t } from '../i18n';

const TONE_ICON = { amber: ArrowRight, red: Scale, green: CircleCheck, neutral: Hourglass };
// Escrow state icon: 0 being created, 1 awaiting deposit, 2 money inside, 3 paid out, 4 refunded, 5 closed
const ESCROW_ICON = { 1: LockOpen, 2: Lock, 3: Send, 4: Undo2, 5: Ban };

function Person({ user }) {
    if (!user) return null;
    const name = personName(user);
    const body = (
        <>
            <Avatar user={user} size={36} />
            <span className='stack' style={{ gap: 0 }}>
                <span className='next-person__name'>{name}</span>
                {user.first_name && user.username && <span className='muted' style={{ fontSize: 13 }}>{user.first_name}</span>}
            </span>
        </>
    );
    if (!user.username) return <div className='next-person'>{body}</div>;
    const url = `https://t.me/${user.username}`;
    return (
        <a className='next-person' href={url} onClick={(e) => { e.preventDefault(); openTelegramLink(url); }}>{body}</a>
    );
}

function Note({ icon: Icon, tone = 'neutral', children }) {
    return (
        <div className='next-note' data-tone={tone}>
            <Icon size={15} aria-hidden='true' />
            <div className='next-note__body'>{children}</div>
        </div>
    );
}

function DisputeInfo({ deal }) {
    const d = deal.dispute;
    if (!d) return null;
    // staff - the dispute was opened by a staff member who rejected a suspicious payout ("Trust and payout review")
    const side = d.opened_by === 'customer' ? t('deal.dispute.customerSide')
        : d.opened_by === 'staff' ? t('deal.dispute.staffSide') : t('deal.dispute.executorSide');
    const arbiter = d.arbiter_is_me ? t('deal.dispute.arbiterMine')
        : d.arbiter_assigned ? (d.arbiter_name ? t('deal.dispute.arbiterAssignedNamed', { name: d.arbiter_name }) : t('deal.dispute.arbiterAssigned'))
        : t('deal.dispute.arbiterWaiting');
    const usage = d.statements?.[deal.role];
    return (
        <div className='next-lines'>
            <span>{t('deal.dispute.openedBy', { side, date: formatDateShort(d.opened_at) })}</span>
            <span>{arbiter}</span>
            {usage && <span>{t('deal.dispute.statementsLeft', { left: Math.max(usage.limit - usage.used, 0), limit: usage.limit })}</span>}
        </div>
    );
}

function ArbiterQuestions({ deal }) {
    const questions = (deal.events || []).filter((e) => e.action === 'ask_question');
    if (!questions.length) return null;
    const toText = { both: t('deal.dispute.toBoth'), customer: t('deal.dispute.toCustomer'), executor: t('deal.dispute.toExecutor') };
    const mine = (q) => deal.role === 'arbiter' || q.details?.addressee === 'both' || q.details?.addressee === deal.role;
    return (
        <div className='stack' style={{ gap: 8 }}>
            <span className='caps'>{t('deal.dispute.questions')}</span>
            {questions.slice(-3).map((q) => (
                <Note key={q.id} icon={MessageCircleQuestion} tone={mine(q) ? 'amber' : 'neutral'}>
                    <span className='muted' style={{ fontSize: 12 }}>{formatDateShort(q.at)} · {toText[q.details?.addressee] || ''}</span>
                    <span className='pre-wrap'>{q.details?.text}</span>
                </Note>
            ))}
        </div>
    );
}

export default function NextStepCard({ deal, now }) {
    const step = nextStep(deal, now);
    if (!step) return null;
    const Icon = TONE_ICON[step.tone] || ArrowRight;
    // Waiting for the other party - an hourglass, an open dispute - scales; other steps keep the icon
    const emoji = deal.status === 'disputed' ? 'scales' : step.tone === 'neutral' ? 'hourglass' : null;
    const req = deal.extension_request;
    const lastRevision = deal.revision_count
        ? [...(deal.events || [])].reverse().find((e) => e.action === 'revision') : null;
    const showEscrowState = chainOn(deal) && deal.escrow_address
        && ['accepted', 'funding', 'cancelled'].includes(deal.status);

    return (
        <section className='ui-card ui-card--compact next-card fx-rise' style={{ '--i': 2 }} aria-label={step.title}>
            <div className='next-card__main'>
                {emoji ? <AnimatedEmoji name={emoji} size={40} className='next-card__emoji' key={step.key} /> : (
                    <div className={`ui-icon-tile next-card__icon ${step.tone === 'neutral' ? 'fx-breathe' : 'fx-pop'}`}
                        data-tone={step.tone} key={step.key}>
                        <Icon size={18} aria-hidden='true' />
                    </div>
                )}
                <div className='stack' style={{ gap: 2, minWidth: 0 }}>
                    <span className='next-card__title'>{step.title}</span>
                    <span className='next-card__text'>{step.text}</span>
                </div>
            </div>

            {deal.status === 'requested' && deal.role === (deal.created_by === 'executor' ? 'executor' : 'customer')
                && <Person user={deal.created_by === 'executor' ? deal.customer : deal.executor} />}

            {showEscrowState && (
                <div className='next-escrow'>
                    {(deal.escrow_state ?? 0) === 0 ? <Spinner size={14} />
                        : (() => { const I = ESCROW_ICON[deal.escrow_state] || Lock; return <I size={15} aria-hidden='true' />; })()}
                    <span>{t(`deal.escrowState.${deal.escrow_state ?? 0}`)}</span>
                </div>
            )}

            {req && (
                <Note icon={CalendarPlus} tone='amber'>
                    <b>{deal.role === 'customer' ? t('deal.extensionAsk', { days: req.days }) : t('deal.extensionMine', { days: req.days })}</b>
                    {req.reason && <span className='pre-wrap muted'>"{req.reason}"</span>}
                </Note>
            )}

            {lastRevision && ['in_progress', 'submitted', 'refund_requested'].includes(deal.status) && (
                <Note icon={RotateCcw}>
                    <b>{t('deal.revisionN', { n: deal.revision_count, max: deal.max_revisions })}</b>
                    {lastRevision.details?.reason && <span className='pre-wrap muted'>"{lastRevision.details.reason}"</span>}
                </Note>
            )}

            {deal.status === 'disputed' && <DisputeInfo deal={deal} />}
            {deal.status === 'disputed' && <ArbiterQuestions deal={deal} />}
        </section>
    );
}
