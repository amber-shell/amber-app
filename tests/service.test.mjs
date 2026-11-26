// Service by link: an order in the requested status - buttons and "What's next" for the executor and the client.
import { fileURLToPath as __toPath } from 'node:url';
const CLIENT_URL = new URL('../', import.meta.url).href;   // repository root
const CLIENT = __toPath(CLIENT_URL);
globalThis.window = undefined;
const flow = await import(`${CLIENT_URL}app/deal/flow.js`);
const i18n = await import(`${CLIENT_URL}app/i18n/index.js`);

const NOW = Date.parse('2026-11-22T12:00:00Z');
const base = {
    status: 'requested', created_by: 'executor', service: { code: 'abc', status: 'active' }, amount: '50.5',
    payout_amount: '50', fee_amount: '0.5', fee_bps: 100, work_days: 5, terms_hash: 'ab'.repeat(32),
    customer: { first_name: 'Анна' }, executor: { first_name: 'Борис' }, events: [], chain_mode: 'testnet',
};
let ok = 0, fail = 0;
const check = (cond, msg) => { if (cond) ok++; else { fail++; console.log('  FAIL:', msg); } };
const ids = (a) => [a.primary, a.secondary, ...a.more].filter(Boolean).map((x) => x.id).sort().join(',');

for (const lang of ['en', 'ru']) {
    i18n.setLanguage(lang);
    const ex = { ...base, role: 'executor' };
    const a = flow.dealActions(ex, NOW);
    check(ids(a) === 'accept,decline', `${lang}: executor - confirm/decline the order (${ids(a)})`);
    check(a.secondary.confirm && !/deal\./.test(a.secondary.confirm), `${lang}: decline confirmation is translated`);
    const st = flow.nextStep(ex, NOW);
    check(st.key === 'requested_order_creator' && st.tone === 'amber' && st.text.includes('Анна'), `${lang}: "New order" with the client's name`);
    const cu = { ...base, role: 'customer' };
    const b = flow.dealActions(cu, NOW);
    check(ids(b) === 'cancel_order', `${lang}: client - only "Withdraw the order" (${ids(b)})`);
    const st2 = flow.nextStep(cu, NOW);
    check(st2.key === 'requested_order_customer' && st2.tone === 'neutral' && st2.text.includes('Борис'), `${lang}: the client waits for the executor`);
    for (const x of [st, st2]) check(!/\bdeal\.|\{\w+\}/.test(x.title + x.text), `${lang}: texts without keys`);
    // a regular "invoice" has not changed
    const plain = { ...base, service: null, role: 'executor' };
    check(ids(flow.dealActions(plain, NOW)) === 'accept,cancel,decline', `${lang}: a regular invoice - as before`);
    check(ids(flow.dealActions({ ...plain, role: 'customer' }, NOW)) === '', `${lang}: a regular invoice - no buttons for the client`);
    // an accepted order - like a regular deal
    const acc = flow.dealActions({ ...base, status: 'accepted', role: 'customer', escrow_state: 1 }, NOW);
    check(acc.primary?.id === 'deposit', `${lang}: after confirmation - deposit`);
}
console.log(`service flow: ${ok} checks passed, ${fail} failed`);
if (fail) process.exit(1);
