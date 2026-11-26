// Checks of app/deal/flow.js: all statuses x roles without errors; the action set matches the expected one.
import { createRequire } from 'node:module';
import { fileURLToPath as __toPath } from 'node:url';
const CLIENT_URL = new URL('../', import.meta.url).href;   // repository root
const CLIENT = __toPath(CLIENT_URL);
globalThis.window = undefined;
const flow = await import(`${CLIENT_URL}app/deal/flow.js`);
const { t } = await import(`${CLIENT_URL}app/i18n/index.js`);

const NOW = Date.parse('2026-11-20T12:00:00Z');
const PAST = '2026-11-10T12:00:00Z', FUTURE = '2026-12-01T12:00:00Z';
const base = {
    amount: '900', payout_amount: '891', fee_amount: '9', fee_bps: 100, work_days: 14, terms_hash: 'ab'.repeat(32),
    customer: { username: 'anna' }, executor: { username: 'bob' }, events: [], max_revisions: 2, revision_count: 0,
    deposit_deadline: FUTURE, work_deadline: FUTURE, review_deadline: FUTURE, refund_deadline: FUTURE,
    chain_mode: 'testnet', escrow_address: '0:abc', escrow_state: 1, viewer: { is_owner: false },
};
let ok = 0, fail = 0;
const check = (cond, msg) => { if (cond) ok++; else { fail++; console.log('  FAIL:', msg); } };
const ids = (a) => [a.primary, a.secondary, ...a.more].filter(Boolean).map((x) => x.id).sort().join(',');

const STATUSES = ['created', 'requested', 'accepted', 'funding', 'funded', 'in_progress', 'refund_requested', 'submitted',
    'disputed', 'releasing', 'refunding', 'completed', 'refunded', 'cancelled'];
const ROLES = ['customer', 'executor', 'visitor', 'arbiter'];

// 1) all combinations: no exceptions, texts translated (no "deal." in the output)
for (const status of STATUSES) for (const role of ROLES) {
    const deal = { ...base, status, role, dispute: status === 'disputed' ? { statements: { customer: { used: 0, limit: 5 }, executor: { used: 5, limit: 5 } }, arbiter_assigned: false, arbiter_is_me: false, opened_by: 'customer' } : null };
    try {
        const acts = flow.dealActions(deal, NOW);
        const step = flow.nextStep(deal, NOW);
        flow.progress(deal); flow.heroDeadline(deal, NOW); flow.heroLabel(deal);
        const texts = [step?.title, step?.text, ...[acts.primary, acts.secondary, ...acts.more].filter(Boolean).map((a) => a.label)];
        check(!texts.some((x) => typeof x === 'string' && /\bdeal\.[a-zA-Z]|\{\w+\}/.test(x)), `${status}/${role}: untranslated text ${JSON.stringify(texts)}`);
        for (const a of [acts.primary, acts.secondary, ...acts.more].filter(Boolean)) {
            if (a.kind === 'form') check(a.form?.action && a.form.title && a.form.submitLabel && !/\bdeal\.[a-zA-Z]/.test(JSON.stringify(a.form)), `${status}/${role}: form ${a.id}`);
        }
    } catch (e) { check(false, `${status}/${role}: exception ${e.message}`); }
}

{
    const st = flow.nextStep({ ...base, status: 'accepted', role: 'customer', deposit_pending: true }, NOW);
    check(st.key === 'accepted_customer_sending' && st.tone === 'neutral' && !/deal\./.test(st.title + st.text),
          'accepted/customer: "Deposit in flight", not "your turn"');
}

// 2) parity with the expected action set
const expect = (status, role, extra, want, msg) => {
    const got = ids(flow.dealActions({ ...base, status, role, ...extra }, NOW));
    check(got === want.split(',').filter(Boolean).sort().join(','), `${msg || `${status}/${role}`}: expected [${want}], got [${got}]`);
};
expect('created', 'customer', {}, 'share,copy,cancel');
expect('created', 'visitor', {}, 'request');
expect('requested', 'customer', {}, 'accept,decline,cancel');
expect('requested', 'executor', {}, '');
expect('accepted', 'customer', {}, 'cancel,deposit', 'accepted/customer (testnet: escrow ready - deposit)');
expect('accepted', 'customer', { escrow_state: 0 }, '', 'accepted/customer: escrow still being created - neither deposit nor cancel');
expect('accepted', 'customer', { escrow_state: null }, '', 'accepted/customer: no escrow address yet - no cancel');
expect('accepted', 'executor', { created_by: 'executor', escrow_state: 0 }, '', 'accepted/"invoice": escrow being created - no cancel');
expect('accepted', 'executor', { created_by: 'executor' }, 'cancel', 'accepted/"invoice": escrow ready - cancel available');
expect('accepted', 'customer', { deposit_deadline: new Date(NOW + 29 * 60000).toISOString() }, 'cancel', 'accepted/customer: < 30 min until the window ends');
expect('accepted', 'customer', { deposit_deadline: new Date(NOW + 31 * 60000).toISOString() }, 'cancel,deposit', 'accepted/customer: 31 min until the window ends');
expect('accepted', 'customer', { chain_mode: 'simulate' }, 'cancel', 'accepted/customer: simulate without DEV');
expect('accepted', 'customer', { chain_mode: 'chain' }, 'cancel,deposit', 'accepted/customer: CHAIN_MODE=chain = testnet');
check(flow.chainOn({ chain_mode: 'chain' }) && flow.chainOn({ chain_mode: 'testnet' }) && !flow.chainOn({ chain_mode: 'simulate' }) && !flow.chainOn({}), 'chainOn: chain/testnet - yes, simulate/no field - no');
expect('accepted', 'customer', { deposit_pending: true }, 'cancel', 'accepted/customer: deposit in flight - no button');
expect('accepted', 'executor', {}, '');
expect('funded', 'executor', {}, 'start,request_extension,withdraw,dispute');
expect('funded', 'executor', { extension_request: { days: 2 } }, 'start,withdraw,dispute', 'funded/executor with a request');
expect('funded', 'customer', {}, 'extend,dispute');
expect('funded', 'customer', { work_deadline: PAST }, 'extend,request_refund,dispute', 'funded/customer deadline passed');
// Start deadline (24 h)
expect('funded', 'customer', { start_deadline: FUTURE }, 'extend,dispute', 'funded/customer: 24 h not passed yet - no refund');
expect('funded', 'customer', { start_deadline: PAST }, 'extend,refund_not_started,dispute', 'funded/customer: not started - refund');
expect('funded', 'customer', { start_deadline: PAST, work_deadline: PAST }, 'extend,refund_not_started,dispute', 'funded/customer: not started and deadline passed - one refund');
expect('funded', 'executor', { start_deadline: PAST }, 'start,request_extension,withdraw,dispute', 'funded/executor is late - "Start" stays');
check(flow.dealActions({ ...base, status: 'funded', role: 'customer', start_deadline: PAST }, NOW).primary?.id === 'refund_not_started',
    'not started: refund is the customer\'s main button');
check(flow.nextStep({ ...base, status: 'funded', role: 'customer', start_deadline: PAST }, NOW).key === 'funded_customer_not_started', 'customer: "the executor did not start"');
check(flow.nextStep({ ...base, status: 'funded', role: 'executor', start_deadline: PAST }, NOW).key === 'funded_executor_late', 'executor: "time is up"');
check(flow.heroDeadline({ ...base, status: 'funded', role: 'executor', start_deadline: FUTURE, work_deadline: FUTURE }, NOW).text.includes('Start by')
    || flow.heroDeadline({ ...base, status: 'funded', role: 'executor', start_deadline: FUTURE, work_deadline: FUTURE }, NOW).iso === FUTURE, 'card: "start by"');
expect('in_progress', 'executor', {}, 'submit,request_extension,withdraw,dispute');
expect('in_progress', 'customer', {}, 'extend,dispute');
expect('in_progress', 'customer', { work_deadline: PAST }, 'request_refund,extend,dispute', 'in_progress/customer deadline passed');
expect('in_progress', 'customer', { extension_request: { days: 3, reason: 'x' } }, 'approve_extension,decline_extension,extend,dispute', 'in_progress/customer request');
expect('refund_requested', 'executor', {}, 'submit,accept_refund,object');
expect('refund_requested', 'customer', {}, 'extend');
expect('submitted', 'customer', {}, 'approve,revision,dispute');
expect('submitted', 'customer', { revision_count: 2 }, 'approve,dispute', 'submitted/customer revision limit');
expect('submitted', 'executor', {}, 'dispute');
const disp = (extra) => ({ dispute: { statements: { customer: { used: 1, limit: 5 }, executor: { used: 5, limit: 5 } }, ...extra } });
expect('disputed', 'customer', disp({}), 'statement');
expect('disputed', 'executor', disp({}), '', 'disputed/executor statement limit');
expect('disputed', 'arbiter', disp({ arbiter_assigned: false }), 'take_case');
expect('disputed', 'arbiter', { ...disp({ arbiter_assigned: false }), viewer: { is_owner: true } }, 'take_case,assign', 'disputed/owner free case');
expect('disputed', 'arbiter', { ...disp({ arbiter_assigned: true }), viewer: { is_owner: true } }, 'take_over,assign', 'disputed/owner someone else\'s case');
expect('disputed', 'arbiter', disp({ arbiter_assigned: true }), '', 'disputed/arbiter someone else\'s case');
expect('disputed', 'arbiter', disp({ arbiter_assigned: true, arbiter_is_me: true }), 'decide,ask,extend_review');
for (const s of ['releasing', 'refunding', 'completed', 'refunded', 'cancelled']) for (const r of ROLES) expect(s, r, {}, '');

// 3) stages and "what's next"
check(flow.progress({ ...base, status: 'completed' }).tone === 'green', 'completed - green stage bar');
check(flow.progress({ ...base, status: 'disputed', events: [{ action: 'submit', details: { work: {} } }] }).current === 4, 'dispute after submission - stage 4');
check(flow.nextStep({ ...base, status: 'in_progress', role: 'executor', work_deadline: PAST }, NOW).key === 'in_progress_overdue_executor', 'executor overdue');
check(flow.heroDeadline({ ...base, status: 'in_progress', work_deadline: PAST }, NOW).overdue === true, 'deadline in the card - overdue');
check(t('deal.nextText.accepted_customer', { date: 'X' }).includes('X'), 'variable substitution');

// 4) GROW-01: deal from the executor ("invoice") - all combinations without exceptions and untranslated texts
for (const status of STATUSES) for (const role of ROLES) {
    const deal = { ...base, created_by: 'executor', status, role, dispute: status === 'disputed' ? { statements: { customer: { used: 0, limit: 5 }, executor: { used: 0, limit: 5 } } } : null };
    try {
        const acts = flow.dealActions(deal, NOW);
        const step = flow.nextStep(deal, NOW);
        const texts = [step?.title, step?.text, ...[acts.primary, acts.secondary, ...acts.more].filter(Boolean).map((a) => a.label)];
        check(!texts.some((x) => typeof x === 'string' && /\bdeal\.[a-zA-Z]|\{\w+\}/.test(x)), `x ${status}/${role}: untranslated text ${JSON.stringify(texts)}`);
    } catch (e) { check(false, `x ${status}/${role}: exception ${e.message}`); }
}
const X = { created_by: 'executor' };
expect('created', 'executor', X, 'share,copy,cancel', 'x created/executor (creator)');
expect('created', 'visitor', X, 'request', 'x created/visitor');
expect('created', 'customer', X, '', 'x created/customer (does not happen, but no buttons)');
expect('requested', 'executor', X, 'accept,decline,cancel', 'x requested/executor (confirms the customer)');
expect('requested', 'customer', X, '', 'x requested/customer (waits)');
expect('accepted', 'customer', X, 'deposit', 'x accepted/customer: deposit, cannot cancel');
expect('accepted', 'executor', X, 'cancel', 'x accepted/executor: cancel before the deposit');
expect('accepted', 'customer', {}, 'cancel,deposit', 'regular deal: the customer-creator cancels as before');
for (const [status, role] of [['funded', 'executor'], ['in_progress', 'customer'], ['submitted', 'customer'], ['submitted', 'executor']]) {
    check(ids(flow.dealActions({ ...base, ...X, status, role }, NOW)) === ids(flow.dealActions({ ...base, status, role }, NOW)),
          `x ${status}/${role}: after the deposit everything is as in a regular deal`);
}
{
    const a = flow.dealActions({ ...base, ...X, status: 'requested', role: 'executor' }, NOW);
    check(a.primary.label === t('deal.a.acceptCustomer') && a.secondary.confirm === t('deal.confirm.declineX'), 'x: "Confirm the customer", "Decline this customer?"');
    const st = (r, s) => flow.nextStep({ ...base, ...X, status: s, role: r }, NOW).key;
    check(st('executor', 'created') === 'created_executor_creator' && st('visitor', 'created') === 'created_visitor_x'
          && st('executor', 'requested') === 'requested_executor_creator' && st('customer', 'requested') === 'requested_customer_invitee',
          'x: "What\'s next" keys');
    check(flow.nextStep({ ...base, ...X, status: 'requested', role: 'executor', customer: { username: 'anna' } }, NOW).text.includes('anna'),
          'x: "{name} responded" - the customer\'s name');
    check(flow.nextStep({ ...base, ...X, status: 'created', role: 'executor' }, NOW).tone === 'amber', 'x: "Send the invoice" - your turn');
}

// 5) Addressed deal: the addressee accepts the terms or declines; the creator waits
for (const created_by of ['customer', 'executor']) for (const role of ROLES) {
    const deal = { ...base, created_by, addressed: true, status: 'created', role };
    try {
        const acts = flow.dealActions(deal, NOW);
        const step = flow.nextStep(deal, NOW);
        const texts = [step?.title, step?.text, ...[acts.primary, acts.secondary, ...acts.more].filter(Boolean).map((a) => a.label)];
        check(!texts.some((x) => typeof x === 'string' && /\bdeal\.[a-zA-Z]|\{\w+\}/.test(x)), `addr ${created_by}/${role}: untranslated text ${JSON.stringify(texts)}`);
    } catch (e) { check(false, `addr ${created_by}/${role}: exception ${e.message}`); }
}
const AD = { addressed: true };
expect('created', 'executor', AD, 'request,reject', 'addr (created by the customer) executor addressee: accept/decline');
expect('created', 'customer', AD, 'share,copy,cancel', 'addr (created by the customer) creator: as before');
expect('created', 'customer', { ...AD, created_by: 'executor' }, 'request,reject', 'addr (invoice) customer addressee: accept/decline');
expect('created', 'executor', { ...AD, created_by: 'executor' }, 'share,copy,cancel', 'addr (invoice) creator');
expect('created', 'visitor', AD, 'request', 'addr: the server will not give the deal to a stranger (403), the frontend is unchanged');
{
    const a = flow.dealActions({ ...base, ...AD, status: 'created', role: 'executor' }, NOW);
    check(a.primary.label === t('deal.a.acceptTerms') && a.primary.kind === 'consent' && a.secondary.confirm === t('deal.confirm.reject'),
          'addr: "Accept the terms" (consent) and "Decline" with confirmation');
    const st = (extra, role) => flow.nextStep({ ...base, ...AD, status: 'created', role, ...extra }, NOW);
    check(st({}, 'executor').key === 'created_addressee_executor' && st({}, 'executor').text.includes('891')
          && st({}, 'executor').title.includes('anna'), 'addr: to the executor "anna offers you a deal... you receive 891"');
    check(st({ created_by: 'executor' }, 'customer').key === 'created_addressee_customer' && st({ created_by: 'executor' }, 'customer').title.includes('bob'),
          'addr (invoice): to the customer "bob offers you a deal"');
    check(st({}, 'customer').key === 'created_addressed_creator' && st({}, 'customer').title.includes('bob') && st({}, 'customer').tone === 'neutral',
          'addr: to the creator "Waiting for an answer: bob", not "your turn"');
    check(st({}, 'executor').tone === 'amber', 'addr: to the addressee - "your turn"');
}

console.log(`\nflow.js: ${ok} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
