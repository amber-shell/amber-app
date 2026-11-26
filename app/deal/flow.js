// Deal page logic in one place: for a status and role - the stage on the bar, "What's next", buttons.
// Buttons are display only: what is allowed is checked by the backend (TRANSITIONS in amber-api/app/main.py).
// Action (descriptor): { id, label, icon, variant, kind, ... }
//   kind: 'action' (immediate POST, optional confirm) | 'form' (a sheet with reason/days/memo) | 'consent'
//   | 'submit' | 'statement' | 'question' | 'assign' | 'decision' | 'share' | 'copy' | 'devFund'
import {
    CalendarPlus, Check, CircleCheck, CircleX, Clock, Copy, Gavel, Handshake, LogOut, MessageCircleQuestion,
    MessageSquarePlus, Play, RotateCcw, Scale, Send, ShieldAlert, Undo2, Upload, UserCheck, UserCog, Wallet, X,
} from 'lucide-react';
import { t, tl } from '../i18n';
import { formatDateShort, personName } from '../lib/format';

export const TOTAL_STEPS = 6;

const CLOSED = new Set(['completed', 'refunded', 'cancelled']);
export const OPEN_STATUSES = new Set(['requested', 'accepted', 'funded', 'in_progress', 'refund_requested', 'submitted', 'disputed']);

// The deal goes through a real escrow on the blockchain (CHAIN_MODE=chain; the old value testnet is the same)
export function chainOn(deal) {
    return Boolean(deal.chain_mode) && deal.chain_mode !== 'simulate';
}

export function isOverdue(iso, now) {
    return Boolean(iso) && new Date(iso).getTime() <= now;
}

// The deposit window is closing: the button is hidden 30 minutes before the deadline (the payment might not make it -
// as on the server)
export const DEPOSIT_HIDE_BEFORE_MS = 30 * 60 * 1000;
export function depositClosing(deal, now) {
    return Boolean(deal.deposit_deadline) && new Date(deal.deposit_deadline).getTime() - DEPOSIT_HIDE_BEFORE_MS <= now;
}

export function submissions(deal) {
    return (deal.events || []).filter((e) => e.action === 'submit' && e.details?.work);
}

// GROW-01: who created the deal. Created by the customer - the executor responds; created by the executor ("invoice") -
// the customer responds. Before the deposit the creator confirms, declines and cancels (like TRANSITIONS on the backend).
export function creatorRole(deal) {
    return deal.created_by === 'executor' ? 'executor' : 'customer';
}
const byExecutor = (deal) => creatorRole(deal) === 'executor';

function hasEvent(deal, action) {
    return (deal.events || []).some((e) => e.action === action);
}

// ---------------------------------------------------------------- stage bar
// Steps: Created - Executor - Deposit - Work - Review - Done
export function progress(deal) {
    const s = deal.status;
    if (s === 'completed') return { done: TOTAL_STEPS, current: null, tone: 'green' };
    if (s === 'refunded' || s === 'refunding') return { done: TOTAL_STEPS, current: null, tone: 'grey' };
    if (s === 'cancelled') {
        const reached = hasEvent(deal, 'accept') ? 2 : hasEvent(deal, 'request') ? 1 : 0;
        return { done: reached, current: null, tone: 'grey' };
    }
    const current = {
        created: 0, requested: 1, accepted: 2, funding: 2,
        funded: 3, in_progress: 3, refund_requested: 3, submitted: 4, releasing: 5,
        disputed: submissions(deal).length ? 4 : 3,
    }[s] ?? 0;
    return { done: current, current, tone: s === 'disputed' ? 'red' : 'amber' };
}

// ---------------------------------------------------------------- main card: amount caption and deadline
export function heroLabel(deal) {
    if (deal.status === 'completed') return t('deal.paidOut');
    if (deal.status === 'refunded') return t('deal.refundedLabel');
    if (['funded', 'in_progress', 'refund_requested', 'submitted', 'disputed', 'releasing', 'refunding'].includes(deal.status)) {
        return t('deal.inEscrow');
    }
    return t('deal.amountLabel');
}

// { text, iso, overdue?, tone } - which deadline to show in the card for the current status
export function heroDeadline(deal, now) {
    switch (deal.status) {
        case 'created':
        case 'requested':
            return deal.work_days ? { text: t('deal.workTerm', { days: deal.work_days }) } : null;
        case 'accepted':
        case 'funding':
            return deal.deposit_deadline ? { text: t('deal.depositBy', { date: formatDateShort(deal.deposit_deadline) }), iso: deal.deposit_deadline } : null;
        case 'funded':
            // Until the executor starts, the main deadline is "start by" (24 h), after that - the delivery deadline
            if (deal.start_deadline && !isOverdue(deal.start_deadline, now)) {
                const urgent = new Date(deal.start_deadline).getTime() - now <= 6 * 3600 * 1000;
                return { text: t('deal.startBy', { date: formatDateShort(deal.start_deadline) }), iso: deal.start_deadline, urgent };
            }
        // falls through
        case 'in_progress':
            if (!deal.work_deadline) return null;
            return isOverdue(deal.work_deadline, now)
                ? { text: t('deal.overdueSince', { date: formatDateShort(deal.work_deadline) }), overdue: true }
                : { text: t('deal.dueBy', { date: formatDateShort(deal.work_deadline) }), iso: deal.work_deadline };
        case 'submitted':
            return deal.review_deadline ? { text: t('deal.autoAccept', { date: formatDateShort(deal.review_deadline) }), iso: deal.review_deadline } : null;
        case 'refund_requested':
            return deal.refund_deadline ? { text: t('deal.autoRefund', { date: formatDateShort(deal.refund_deadline) }), iso: deal.refund_deadline, urgent: true } : null;
        case 'disputed':
            return deal.dispute?.deadline ? { text: t('deal.reviewUntil', { date: formatDateShort(deal.dispute.deadline) }), iso: deal.dispute.deadline } : null;
        default:
            return null;
    }
}

// ---------------------------------------------------------------- "What's next"
function roleKey(deal) {
    if (deal.role === 'customer') return 'customer';
    if (deal.role === 'executor') return 'executor';
    if (deal.role === 'arbiter') return 'arbiter';
    return 'visitor';
}

export function nextStep(deal, now) {
    const s = deal.status;
    const r = roleKey(deal);
    const vars = {
        amount: deal.amount,
        payout: deal.payout_amount,
        name: personName(byExecutor(deal) ? deal.customer : deal.executor),   // the responder
        date: '',
    };
    const x = byExecutor(deal);
    const creator = r === creatorRole(deal);
    let key;
    switch (s) {
        case 'created':
            if (deal.addressed && (r === 'customer' || r === 'executor')) {
                // Addressed deal: the creator waits for the addressee's answer; the addressee accepts the terms or declines
                key = creator ? 'created_addressed_creator' : `created_addressee_${r}`;
                vars.name = personName(creator ? (x ? deal.customer : deal.executor) : (x ? deal.executor : deal.customer));
                break;
            }
            key = creator ? (x ? 'created_executor_creator' : 'created_customer') : (x ? 'created_visitor_x' : 'created_visitor');
            break;
        case 'requested':
            if (deal.service && (r === 'customer' || r === 'executor')) {
                // Service by link: the order awaits the executor's confirmation
                key = creator ? 'requested_order_creator' : 'requested_order_customer';
                vars.name = personName(creator ? deal.customer : deal.executor);
                break;
            }
            key = creator ? (x ? 'requested_executor_creator' : 'requested_customer')
                : (x ? 'requested_customer_invitee' : 'requested_executor');
            break;
        case 'accepted':
        case 'funding':
            // The deposit is signed, AmberShell is delivering it - waiting for the escrow confirmation
            key = r === 'customer' ? (deal.deposit_pending ? 'accepted_customer_sending' : 'accepted_customer')
                : 'accepted_executor';
            vars.date = formatDateShort(deal.deposit_deadline);
            break;
        case 'funded': {
            const late = isOverdue(deal.start_deadline, now);   // the 24 h for "Start" have passed
            key = r === 'executor' ? (late ? 'funded_executor_late' : 'funded_executor')
                : (late ? 'funded_customer_not_started' : 'funded_customer');
            vars.date = formatDateShort(deal.work_deadline);
            vars.start = deal.start_deadline ? formatDateShort(deal.start_deadline) : '-';
            break;
        }
        case 'in_progress': {
            const overdue = isOverdue(deal.work_deadline, now);
            key = `in_progress${overdue ? '_overdue' : ''}_${r === 'executor' ? 'executor' : 'customer'}`;
            vars.date = formatDateShort(deal.work_deadline);
            break;
        }
        case 'refund_requested':
            key = r === 'executor' ? 'refund_requested_executor' : 'refund_requested_customer';
            vars.date = formatDateShort(deal.refund_deadline);
            break;
        case 'submitted':
            key = r === 'customer' ? 'submitted_customer' : 'submitted_executor';
            vars.date = formatDateShort(deal.review_deadline);
            break;
        case 'disputed':
            if (r === 'arbiter') {
                const d = deal.dispute || {};
                key = d.arbiter_is_me ? 'disputed_arbiter_mine' : d.arbiter_assigned ? 'disputed_arbiter_other' : 'disputed_arbiter_free';
            } else {
                key = 'disputed_party';
            }
            break;
        // "Trust and payout review": the payout awaits a staff member's confirmation
        case 'releasing': key = deal.payout_review ? 'releasing_review' : 'releasing'; break;
        case 'refunding': key = 'refunding'; break;
        case 'completed': key = r === 'executor' ? 'completed_executor' : 'completed_other'; break;
        case 'refunded': key = 'refunded'; break;
        case 'cancelled': key = 'cancelled'; break;
        default: return null;
    }
    // Tone: "your turn" - amber; waiting - neutral; closed - by meaning
    const yourMove = new Set([
        'created_customer', 'created_visitor', 'requested_customer', 'accepted_customer', 'funded_executor',
        'funded_executor_late', 'funded_customer_not_started',
        'created_executor_creator', 'created_visitor_x', 'requested_executor_creator', 'requested_order_creator',
        'created_addressee_customer', 'created_addressee_executor',
        'in_progress_executor', 'in_progress_overdue_executor', 'refund_requested_executor', 'submitted_customer',
        'disputed_arbiter_free', 'disputed_arbiter_mine', 'in_progress_overdue_customer',
    ]);
    const tone = s === 'completed' ? 'green' : s === 'disputed' || key === 'refund_requested_executor' ? 'red'
        : CLOSED.has(s) ? 'neutral' : yourMove.has(key) ? 'amber' : 'neutral';
    return {
        key,
        title: t(`deal.nextTitle.${key}`, vars),
        text: t(`deal.nextText.${key}`, vars),
        tone,
    };
}

// ---------------------------------------------------------------- buttons
const A = (id, label, icon, variant, extra) => ({ id, label, icon, variant, ...extra });

function disputeAction() {
    return A('dispute', t('deal.a.dispute'), Scale, 'danger', {
        kind: 'form',
        form: {
            action: 'dispute', title: t('deal.f.disputeTitle'),
            memoTitle: t('deal.f.disputeMemoTitle'), memo: tl('deal.f.disputeMemo'),
            reason: { required: true, label: t('deal.f.disputeReason'), maxLength: 2000 },
            submitLabel: t('deal.a.dispute'), submitVariant: 'danger', confirm: t('deal.f.disputeConfirm'),
        },
    });
}

function withdrawAction() {
    return A('withdraw', t('deal.a.withdraw'), LogOut, 'danger', {
        kind: 'form',
        form: {
            action: 'withdraw', title: t('deal.f.withdrawTitle'), hint: t('deal.f.withdrawHint'),
            reason: { required: false, label: t('deal.f.reasonOptional') },
            submitLabel: t('deal.a.withdraw'), submitVariant: 'danger', confirm: t('deal.f.withdrawConfirm'),
        },
    });
}

function extendAction(deal) {
    // The customer extends by themselves; in refund_requested this also drops the refund request
    const giveTime = deal.status === 'refund_requested';
    return A('extend', giveTime ? t('deal.a.giveTime') : t('deal.a.extend'), CalendarPlus, 'secondary', {
        kind: 'form',
        form: {
            action: 'extend', title: giveTime ? t('deal.f.giveTimeTitle') : t('deal.f.extendTitle'),
            hint: giveTime ? t('deal.f.giveTimeHint') : t('deal.f.extendHint'),
            days: { initial: 3, min: 1, max: 365, label: t('deal.f.days') },
            submitLabel: giveTime ? t('deal.a.giveTime') : t('deal.a.extend'),
        },
    });
}

function askTimeAction() {
    return A('request_extension', t('deal.a.askTime'), CalendarPlus, 'secondary', {
        kind: 'form',
        form: {
            action: 'request_extension', title: t('deal.f.askTimeTitle'), hint: t('deal.f.askTimeHint'),
            days: { initial: 3, min: 1, max: 365, label: t('deal.f.days') },
            reason: { required: true, label: t('deal.f.askTimeReason'), maxLength: 1000 },
            submitLabel: t('deal.f.send'),
        },
    });
}

// The executor did not press "Start" within 24 h after the deposit -> the customer refunds immediately, no dispute
const refundNotStartedAction = () => A('refund_not_started', t('deal.a.refundNotStarted'), Undo2, 'danger',
    { kind: 'action', action: 'refund_not_started', confirm: t('deal.confirm.refundNotStarted') });

function requestRefundAction() {
    return A('request_refund', t('deal.a.requestRefund'), Undo2, 'danger', {
        kind: 'form',
        form: {
            action: 'request_refund', title: t('deal.f.requestRefundTitle'), hint: t('deal.f.requestRefundHint'),
            submitLabel: t('deal.a.requestRefund'), submitVariant: 'danger', confirm: t('deal.f.requestRefundConfirm'),
        },
    });
}

const cancelAction = () => A('cancel', t('deal.a.cancel'), CircleX, 'danger',
    { kind: 'action', action: 'cancel', confirm: t('deal.confirm.cancel') });

// Returns { primary, secondary, more[] } for the current status and role. Empty slots - null.
export function dealActions(deal, now) {
    const s = deal.status;
    const r = roleKey(deal);
    const out = { primary: null, secondary: null, more: [] };
    const req = deal.extension_request;
    const x = byExecutor(deal);
    const creator = r === creatorRole(deal);

    // Customer: answering an extension request is the main action while it is pending
    const extensionAnswer = () => {
        out.primary = A('approve_extension', t('deal.a.approveExtension', { days: req.days }), Check, 'primary',
            { kind: 'action', action: 'approve_extension' });
        out.secondary = A('decline_extension', t('deal.a.declineExtension'), X, 'secondary',
            { kind: 'action', action: 'decline_extension' });
    };

    switch (s) {
        case 'created':
            if (creator) {
                out.primary = A('share', t('deal.a.share'), Send, 'primary', { kind: 'share' });
                out.secondary = A('copy', t('deal.a.copyLink'), Copy, 'secondary', { kind: 'copy' });
                out.more = [cancelAction()];
            } else if (deal.addressed && (r === 'customer' || r === 'executor')) {
                // Addressee: accept the terms (immediately "Accepted") or decline the offer
                out.primary = A('request', t('deal.a.acceptTerms'), Handshake, 'primary', { kind: 'consent', action: 'request' });
                out.secondary = A('reject', t('deal.a.reject'), X, 'secondary',
                    { kind: 'action', action: 'reject', confirm: t('deal.confirm.reject') });
            } else if (r === 'visitor') {
                out.primary = A('request', t('deal.a.respond'), Handshake, 'primary', { kind: 'consent', action: 'request' });
            }
            break;

        case 'requested':
            if (creator && deal.service) {
                // Service order: confirm or decline (a declined order is closed)
                out.primary = A('accept', t('deal.a.acceptOrder'), UserCheck, 'primary', { kind: 'consent', action: 'accept' });
                out.secondary = A('decline', t('deal.a.declineOrder'), X, 'secondary',
                    { kind: 'action', action: 'decline', confirm: t('deal.confirm.declineOrder') });
            } else if (creator) {
                out.primary = A('accept', x ? t('deal.a.acceptCustomer') : t('deal.a.acceptExecutor'), UserCheck, 'primary',
                    { kind: 'consent', action: 'accept' });
                out.secondary = A('decline', t('deal.a.decline'), X, 'secondary',
                    { kind: 'action', action: 'decline', confirm: x ? t('deal.confirm.declineX') : t('deal.confirm.decline') });
                out.more = [cancelAction()];
            } else if (deal.service && r === 'customer') {
                // The client can withdraw the order while the executor has not confirmed it
                out.secondary = A('cancel_order', t('deal.a.cancelOrder'), X, 'secondary',
                    { kind: 'action', action: 'cancel_order', confirm: t('deal.confirm.cancelOrder') });
            }
            break;

        case 'accepted': {
            // "Cancel" - only once the escrow is ready (together with "Deposit"), not while it is being created
            // (a button during escrow creation is confusing). Without the blockchain - right away.
            const escrowReady = !chainOn(deal) || deal.escrow_state === 1;
            if (r === 'customer') {
                if (chainOn(deal)) {
                    // Deposit from the app - when the escrow is ready and more than 30 minutes remain in the window
                    if (deal.escrow_state === 1 && !deal.deposit_pending && !depositClosing(deal, now)) {
                        out.primary = A('deposit', t('deal.a.deposit', { amount: deal.amount }), Wallet, 'primary',
                            { kind: 'deposit' });
                    }
                } else if (process.env.NEXT_PUBLIC_DEV === '1') {
                    out.primary = A('dev_fund', t('deal.a.devFund'), Wallet, 'primary', { kind: 'devFund' });
                }
                if (creator && escrowReady) out.secondary = cancelAction();   // cancel before the deposit - creator only
            } else if (creator && escrowReady) {
                out.secondary = cancelAction();   // the executor who issued the "invoice"
            }
            break;
        }

        case 'funded':
            if (r === 'executor') {
                out.primary = A('start', t('deal.a.start'), Play, 'primary', { kind: 'action', action: 'start' });
                if (!req) out.secondary = askTimeAction();
                out.more = [withdrawAction(), disputeAction()];
            } else if (r === 'customer') {
                if (req) { extensionAnswer(); out.more = [extendAction(deal)]; } else out.secondary = extendAction(deal);
                if (isOverdue(deal.start_deadline, now)) {
                    // The executor never started: the refund is the main action (unless an extension request is pending)
                    if (req) out.more.unshift(refundNotStartedAction()); else out.primary = refundNotStartedAction();
                } else if (isOverdue(deal.work_deadline, now)) out.more.push(requestRefundAction());
                out.more.push(disputeAction());
            }
            break;

        case 'in_progress':
            if (r === 'executor') {
                out.primary = A('submit', t('deal.a.submit'), Upload, 'primary', { kind: 'submit' });
                if (!req) out.secondary = askTimeAction();
                out.more = [withdrawAction(), disputeAction()];
            } else if (r === 'customer') {
                if (req) { extensionAnswer(); out.more = [extendAction(deal)]; } else out.secondary = extendAction(deal);
                if (isOverdue(deal.work_deadline, now)) {
                    // The deadline has passed: the refund is moved to a visible place unless there is an extension request
                    if (!req) out.primary = requestRefundAction();
                    else out.more.push(requestRefundAction());
                }
                out.more.push(disputeAction());
            }
            break;

        case 'refund_requested':
            if (r === 'executor') {
                out.primary = A('submit', t('deal.a.submit'), Upload, 'primary', { kind: 'submit' });
                out.secondary = A('accept_refund', t('deal.a.acceptRefund'), Undo2, 'secondary', {
                    kind: 'form',
                    form: {
                        action: 'accept_refund', title: t('deal.f.acceptRefundTitle'),
                        reason: { required: false, label: t('deal.f.commentOptional') },
                        submitLabel: t('deal.a.acceptRefund'), confirm: t('deal.f.acceptRefundConfirm'),
                    },
                });
                out.more = [A('object', t('deal.a.object'), ShieldAlert, 'danger', {
                    kind: 'form',
                    form: {
                        action: 'object', title: t('deal.f.objectTitle'),
                        memoTitle: t('deal.f.objectMemoTitle'), memo: tl('deal.f.objectMemo'),
                        reason: { required: true, label: t('deal.f.objectReason'), maxLength: 2000 },
                        submitLabel: t('deal.f.objectSubmit'), submitVariant: 'danger',
                    },
                })];
            } else if (r === 'customer') {
                out.secondary = extendAction(deal);
            }
            break;

        case 'submitted':
            if (r === 'customer') {
                out.primary = A('approve', t('deal.a.acceptWork'), CircleCheck, 'primary',
                    { kind: 'action', action: 'approve', confirm: t('deal.confirm.acceptWork', { payout: deal.payout_amount }) });
                const left = (deal.max_revisions ?? 2) - (deal.revision_count ?? 0);
                if (left > 0) {
                    out.secondary = A('revision', `${t('deal.a.revision')} · ${t('deal.a.revisionLeft', { n: left })}`, RotateCcw, 'secondary', {
                        kind: 'form',
                        form: {
                            action: 'revision', title: t('deal.f.revisionTitle'),
                            memoTitle: t('deal.f.revisionMemoTitle'), memo: tl('deal.f.revisionMemo', { max: deal.max_revisions ?? 2 }),
                            reason: { required: true, label: t('deal.f.revisionReason'), maxLength: 1000 },
                            days: { initial: 3, min: 1, max: 30, label: t('deal.f.revisionDays') },
                            submitLabel: t('deal.a.revision'),
                        },
                    });
                }
                out.more = [disputeAction()];
            } else if (r === 'executor') {
                out.secondary = disputeAction();
            }
            break;

        case 'disputed': {
            const d = deal.dispute || {};
            if (r === 'customer' || r === 'executor') {
                const usage = d.statements?.[r];
                if (usage && usage.limit - usage.used > 0) {
                    out.primary = A('statement', t('deal.a.statement'), MessageSquarePlus, 'primary', { kind: 'statement' });
                }
            } else if (r === 'arbiter') {
                const isOwner = Boolean(deal.viewer?.is_owner);
                const assign = A('assign', t('deal.a.assign'), UserCog, 'secondary', { kind: 'assign' });
                if (d.arbiter_is_me) {
                    out.primary = A('decide', t('deal.a.decide'), Gavel, 'primary', { kind: 'decision' });
                    out.secondary = A('ask', t('deal.a.ask'), MessageCircleQuestion, 'secondary', { kind: 'question' });
                    out.more = [A('extend_review', t('deal.a.extendReview'), Clock, 'secondary', {
                        kind: 'form',
                        form: {
                            action: 'extend_review', title: t('deal.f.extendReviewTitle'), hint: t('deal.f.extendReviewHint'),
                            days: { initial: 7, min: 1, max: d.max_review_extension_days || 30, label: t('deal.f.days') },
                            submitLabel: t('deal.a.extendReview'),
                        },
                    })];
                    if (isOwner) out.more.push(assign);
                } else if (!d.arbiter_assigned) {
                    out.primary = A('take_case', t('deal.a.takeCase'), Handshake, 'primary', { kind: 'action', action: 'take_case' });
                    if (isOwner) out.more = [assign];
                } else if (isOwner) {
                    out.secondary = A('take_over', t('deal.a.takeOver'), Handshake, 'secondary',
                        { kind: 'action', action: 'take_case', confirm: t('deal.confirm.takeOver') });
                    out.more = [assign];
                }
            }
            break;
        }
        default:
            break;
    }
    return out;
}

export function hasAnyAction(acts) {
    return Boolean(acts.primary || acts.secondary || acts.more.length);
}
