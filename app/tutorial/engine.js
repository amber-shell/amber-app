// UX-05 "Practice deal" - the engine. The whole deal lives in the phone's memory: there is no money, escrow, database
// records or bot messages. The deal object has the same shape as GET /api/deals/{id} returns, so the screen is built
// from the REAL deal page blocks (header, amount, stage bar, "What's next", tabs, sheets) - a newcomer learns on the same
// buttons. The other party is played by a practice character: its move (botMove) happens by itself after a couple of seconds.
// Scenario: the main path + one revision; the dispute - only told about at the end.
//   customer:  send the link -> confirm the executor -> deposit -> [the executor works and submits]
//              -> return for revision -> [the executor submits again] -> accept the work -> payout
//   executor:  respond -> [the customer confirms and deposits] -> start -> submit work
//              -> [the customer returns it for revision] -> submit again -> [the customer accepts] -> payout
// Everything here is pure functions (checked in Node without a browser).
import { Wallet } from 'lucide-react';
import { dealActions } from '../deal/flow';
import { t, tl } from '../i18n';

export const DEMO_PAYOUT = '100';
export const DEMO_FEE = '1';
export const DEMO_AMOUNT = '101';
const WORK_DAYS = 5;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
// Practice "terms fingerprint": not a real SHA-256 - the practice deal has no contract to protect
const DEMO_HASH = 'de6000000000000000000000000000000000000000000000000000000000de60';

const iso = (ms) => new Date(ms).toISOString();

// Scenario stages per role - for the "step N of M" counter and hints
export const STAGES = {
    customer: ['created', 'requested', 'accepted', 'funded', 'progress', 'review', 'progress2', 'review2', 'done'],
    executor: ['created', 'requested', 'accepted', 'funded', 'progress', 'review', 'progress2', 'review2', 'done'],
};

// Which buttons are available at each stage (the other buttons of the real page are hidden in the practice deal)
const ALLOWED = {
    customer: { created: ['share'], requested: ['accept'], accepted: ['deposit'], review: ['revision'], review2: ['approve'] },
    executor: { created: ['request'], funded: ['start'], progress: ['submit'], progress2: ['submit'] },
};

// me - the user from /api/me (for the name in the log); role - whom the newcomer plays
export function createDemoDeal(role, me, now = Date.now()) {
    const meUser = { first_name: me?.first_name || t('tutorial.you'), username: me?.username || null, photo_url: me?.photo_url || null };
    const bot = { first_name: t(role === 'customer' ? 'tutorial.botExecutor' : 'tutorial.botCustomer'), username: null, photo_url: null };
    const deal = {
        id: `tutorial-${role}`,
        demo: true,
        number: t('tutorial.number'),
        status: 'created',
        created_by: 'customer',
        role: role === 'customer' ? 'customer' : 'visitor',
        title: t('tutorial.deal.title'),
        description: t('tutorial.deal.description'),
        acceptance_criteria: tl('tutorial.deal.criteria'),
        delivery_fields: [t('tutorial.deal.field')],
        amount: DEMO_AMOUNT,
        payout_amount: DEMO_PAYOUT,
        fee_amount: DEMO_FEE,
        fee_bps: 100,
        fee_on_top: true,
        work_days: WORK_DAYS,
        terms_hash: DEMO_HASH,
        created_at: iso(now),
        chain_mode: 'simulate',
        escrow_address: null,
        escrow_state: null,
        has_wallet: true,
        invitee_has_wallet: true,
        share_link: '',
        revision_count: 0,
        max_revisions: 2,
        extension_request: null,
        customer: role === 'customer' ? meUser : bot,
        executor: null,
        events: [],
        // internal engine state
        _me: meUser,
        _bot: bot,
        _player: role,
        _shared: false,
    };
    return addEvent(deal, { action: 'create', actor_role: 'customer', to_status: 'created' }, now);
}

function actorName(deal, role) {
    if (role === 'system') return null;
    const u = role === 'customer' ? deal.customer : deal.executor;
    return u?.first_name || null;
}

function addEvent(deal, { action, actor_role, from_status = deal.status, to_status, details = {} }, now) {
    const id = (deal.events.at(-1)?.id || 0) + 1;
    const ev = {
        id, action, at: iso(now), actor_role, actor_name: actorName(deal, actor_role),
        is_former_participant: false, from_status: action === 'create' ? null : from_status, to_status: to_status ?? deal.status, details,
    };
    return { ...deal, events: [...deal.events, ev] };
}

function move(deal, action, actorRole, to, now, details = {}, patch = {}) {
    const next = { ...deal, ...patch };
    return { ...addEvent(next, { action, actor_role: actorRole, from_status: deal.status, to_status: to, details }, now), status: to };
}

// Which scenario stage it is now
export function stageOf(deal) {
    const s = deal.status;
    const second = (deal.revision_count || 0) > 0;
    if (s === 'created') return 'created';
    if (s === 'requested') return 'requested';
    if (s === 'accepted') return 'accepted';
    if (s === 'funded') return 'funded';
    if (s === 'in_progress') return second ? 'progress2' : 'progress';
    if (s === 'submitted') return second ? 'review2' : 'review';
    return 'done';   // releasing, completed
}

export function stepIndex(deal) {
    const list = STAGES[deal._player];
    return { n: Math.max(list.indexOf(stageOf(deal)), 0) + 1, total: list.length };
}

// Stage buttons: of the real page buttons keep only the one the scenario needs and make it primary.
// "Deposit" is built here: on the real page it exists only with a live blockchain.
export function demoActions(deal, now) {
    const out = { primary: null, secondary: null, more: [] };
    if (deal._player === 'customer' && deal.status === 'created' && deal._shared) return out;   // the link has already been "sent"
    const allowed = ALLOWED[deal._player][stageOf(deal)] || [];
    if (!allowed.length) return out;
    if (allowed.includes('deposit')) {
        out.primary = { id: 'deposit', label: t('deal.a.deposit', { amount: deal.amount }), icon: Wallet, variant: 'primary', kind: 'deposit' };
        return out;
    }
    const real = dealActions(deal, now);
    const pick = [real.primary, real.secondary, ...real.more].find((a) => a && allowed.includes(a.id));
    if (pick) out.primary = { ...pick, variant: 'primary' };
    return out;
}

// The newcomer's move: the same actions as POST /api/deals/{id}/{action}, but in memory. An unknown action - the deal is unchanged.
export function applyUser(deal, action, body = {}, now = Date.now()) {
    const p = deal._player;
    if (p === 'customer') {
        switch (action) {
            case 'share':
                return deal.status === 'created' ? { ...deal, _shared: true } : deal;
            case 'accept':
                if (deal.status !== 'requested') return deal;
                return move(deal, 'accept', 'customer', 'accepted', now, { terms_hash: deal.terms_hash },
                    { deposit_deadline: iso(now + 12 * HOUR) });
            case 'deposit':
                if (deal.status !== 'accepted') return deal;
                return move(deal, 'deposit_confirmed', 'system', 'funded', now, {}, {
                    deposit_deadline: null, start_deadline: iso(now + DAY), work_deadline: iso(now + WORK_DAYS * DAY),
                });
            case 'revision':
                if (deal.status !== 'submitted' || deal.revision_count >= deal.max_revisions) return deal;
                return move(deal, 'revision', 'customer', 'in_progress', now,
                    { reason: body.reason || '', days: body.days || 3 },
                    { revision_count: deal.revision_count + 1, review_deadline: null,
                        work_deadline: iso(Math.max(new Date(deal.work_deadline).getTime(), now + (body.days || 3) * DAY)) });
            case 'approve':
                if (deal.status !== 'submitted') return deal;
                return move(deal, 'approve', 'customer', 'releasing', now, {}, { review_deadline: null });
            default:
                return deal;
        }
    }
    switch (action) {
        case 'request':
            if (deal.status !== 'created') return deal;
            return move({ ...deal, executor: deal._me, role: 'executor' }, 'request', 'executor', 'requested', now,
                { terms_hash: deal.terms_hash });
        case 'start':
            if (deal.status !== 'funded') return deal;
            return move(deal, 'start', 'executor', 'in_progress', now, {}, { start_deadline: null });
        case 'submit':
            if (deal.status !== 'in_progress' || !body.work) return deal;
            return move(deal, 'submit', 'executor', 'submitted', now, { work: body.work }, { review_deadline: iso(now + 7 * DAY) });
        default:
            return deal;
    }
}

function botWork(deal, second) {
    return {
        text: t(second ? 'tutorial.bot.workText2' : 'tutorial.bot.workText'),
        fields: [{ label: deal.delivery_fields[0], value: t('tutorial.bot.workLink') }],
        extra_links: [],
    };
}

// The practice character's (or the system's) move: { delay, msg, apply(deal, now) } or null - waiting for the newcomer.
// msg - the "bot message" key (tutorial.msg.*): this is how a notification from @bot arrives in a real deal.
export function botMove(deal) {
    const p = deal._player;
    const s = deal.status;
    if (s === 'releasing') {
        return { delay: 1800, msg: p === 'executor' ? 'paidExecutor' : 'paidCustomer',
            apply: (d, now) => move(d, 'release_confirmed', 'system', 'completed', now) };
    }
    if (p === 'customer') {
        if (s === 'created' && deal._shared) {
            return { delay: 2200, msg: 'requested',
                apply: (d, now) => move({ ...d, executor: d._bot }, 'request', 'executor', 'requested', now, { terms_hash: d.terms_hash }) };
        }
        if (s === 'funded') {
            return { delay: 3200, msg: 'started', apply: (d, now) => move(d, 'start', 'executor', 'in_progress', now, {}, { start_deadline: null }) };
        }
        if (s === 'in_progress') {
            const second = deal.revision_count > 0;
            return { delay: second ? 4000 : 4200, msg: second ? 'submitted2' : 'submitted',
                apply: (d, now) => move(d, 'submit', 'executor', 'submitted', now, { work: botWork(d, second) },
                    { review_deadline: iso(now + 7 * DAY) }) };
        }
        return null;
    }
    // the newcomer is the executor, the character is the customer
    if (s === 'requested') {
        return { delay: 2600, msg: 'accepted',
            apply: (d, now) => move(d, 'accept', 'customer', 'accepted', now, { terms_hash: d.terms_hash },
                { deposit_deadline: iso(now + 12 * HOUR) }) };
    }
    if (s === 'accepted') {
        return { delay: 4200, msg: 'funded',
            apply: (d, now) => move(d, 'deposit_confirmed', 'system', 'funded', now, {}, {
                deposit_deadline: null, start_deadline: iso(now + DAY), work_deadline: iso(now + WORK_DAYS * DAY),
            }) };
    }
    if (s === 'submitted' && deal.revision_count === 0) {
        return { delay: 3800, msg: 'revision',
            apply: (d, now) => move(d, 'revision', 'customer', 'in_progress', now,
                { reason: t('tutorial.bot.revisionReason'), days: 3 },
                { revision_count: 1, review_deadline: null }) };
    }
    if (s === 'submitted') {
        return { delay: 3600, msg: 'approved', apply: (d, now) => move(d, 'approve', 'customer', 'releasing', now, {}, { review_deadline: null }) };
    }
    return null;
}

// Stage hint: tutorial.coach.<role>.<stage> (+ ".wait" while it is the character's turn)
export function coachKey(deal) {
    const stage = stageOf(deal);
    if (deal._player === 'customer' && stage === 'created' && deal._shared) return 'customer.shared';
    if (deal.status === 'releasing') return `${deal._player}.releasing`;
    return `${deal._player}.${stage}`;
}
