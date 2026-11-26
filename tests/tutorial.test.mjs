// UX-05 "Practice deal": both scenarios from start to finish - buttons, character moves, hints, texts in two languages.
import { fileURLToPath as __toPath } from 'node:url';
const CLIENT_URL = new URL('../', import.meta.url).href;   // repository root
const CLIENT = __toPath(CLIENT_URL);
globalThis.window = undefined;
const flow = await import(`${CLIENT_URL}app/deal/flow.js`);
const eng = await import(`${CLIENT_URL}app/tutorial/engine.js`);
const i18n = await import(`${CLIENT_URL}app/i18n/index.js`);
const af = await import(`${CLIENT_URL}app/deal/AntiFraud.jsx`).catch(() => null);

let ok = 0, fail = 0;
const check = (cond, msg) => { if (cond) ok++; else { fail++; console.log('  FAIL:', msg); } };
const clean = (s) => typeof s === 'string' && !/\btutorial\.[a-z]|\bdeal\.[a-z]|\{\w+\}/.test(s);

const ME = { first_name: 'Тест', username: 'tester' };
let clock = Date.parse('2026-11-24T10:00:00Z');
const tick = (ms = 1000) => (clock += ms);

function checkScreen(deal, lang, label) {
    const ck = eng.coachKey(deal);
    const title = i18n.t(`tutorial.coach.${ck}.title`, { name: 'X' });
    const text = i18n.t(`tutorial.coach.${ck}.text`, { name: 'X', amount: deal.amount, payout: deal.payout_amount });
    check(clean(title) && clean(text), `${lang} ${label}: hint ${ck} is translated (${title})`);
    const st = flow.nextStep(deal, clock);
    check(st && clean(st.title) && clean(st.text), `${lang} ${label}: "What's next" is translated (${st?.key})`);
    const p = flow.progress(deal);
    check(p && typeof p.done === 'number', `${lang} ${label}: stage bar`);
    flow.heroDeadline(deal, clock);
    flow.heroLabel(deal);
}

function botStep(deal, expectMsg, lang, label) {
    const bm = eng.botMove(deal);
    check(bm && bm.msg === expectMsg, `${lang} ${label}: character move ${expectMsg} (${bm?.msg})`);
    if (!bm) return deal;
    check(bm.delay >= 1000 && bm.delay <= 6000, `${lang} ${label}: delay ${bm.delay} ms`);
    const m = i18n.t(`tutorial.msg.${bm.msg}`, { name: 'X', payout: deal.payout_amount, amount: deal.amount });
    check(clean(m), `${lang} ${label}: bot message is translated`);
    return bm.apply(deal, tick());
}

function userStep(deal, expectId, action, body, lang, label) {
    const a = eng.demoActions(deal, clock);
    check(a.primary?.id === expectId, `${lang} ${label}: main button ${expectId} (${a.primary?.id})`);
    check(!a.secondary && a.more.length === 0, `${lang} ${label}: no extra buttons`);
    check(clean(a.primary?.label), `${lang} ${label}: button label is translated (${a.primary?.label})`);
    check(eng.botMove(deal) === null, `${lang} ${label}: the character waits for the newcomer`);
    return eng.applyUser(deal, action, body, tick());
}

const noButtons = (deal, lang, label) => {
    const a = eng.demoActions(deal, clock);
    check(!a.primary && !a.secondary && a.more.length === 0, `${lang} ${label}: no buttons, waiting for the character`);
};

for (const lang of ['en', 'ru']) {
    i18n.setLanguage(lang);

    // ---------------- customer
    let d = eng.createDemoDeal('customer', ME, clock);
    check(d.status === 'created' && d.role === 'customer' && d.executor === null, `${lang} c: start`);
    check(d.demo && d.chain_mode === 'simulate' && !d.escrow_address, `${lang} c: no blockchain`);
    check(d.amount === '101' && d.payout_amount === '100' && d.fee_on_top, `${lang} c: 100 + 1 % on top`);
    check(d.acceptance_criteria.length === 3 && d.delivery_fields.length === 1 && clean(d.title), `${lang} c: terms in the language`);
    check(eng.stepIndex(d).n === 1 && eng.stepIndex(d).total === 9, `${lang} c: step 1 of 9`);
    checkScreen(d, lang, 'c created');
    d = userStep(d, 'share', 'share', {}, lang, 'c created');
    check(d._shared && d.status === 'created', `${lang} c: link "sent"`);
    noButtons(d, lang, 'c shared');
    checkScreen(d, lang, 'c shared');
    d = botStep(d, 'requested', lang, 'c shared');
    check(d.status === 'requested' && d.executor?.first_name === i18n.t('tutorial.botExecutor'), `${lang} c: the character responded`);
    checkScreen(d, lang, 'c requested');
    d = userStep(d, 'accept', 'accept', { terms_hash: d.terms_hash }, lang, 'c requested');
    check(d.status === 'accepted' && d.deposit_deadline, `${lang} c: accepted, deposit deadline set`);
    checkScreen(d, lang, 'c accepted');
    d = userStep(d, 'deposit', 'deposit', {}, lang, 'c accepted');
    check(d.status === 'funded' && d.start_deadline && d.work_deadline, `${lang} c: funded`);
    check(d.events.at(-1).to_status === 'funded', `${lang} c: event for the celebration`);
    noButtons(d, lang, 'c funded');
    checkScreen(d, lang, 'c funded');
    d = botStep(d, 'started', lang, 'c funded');
    check(d.status === 'in_progress', `${lang} c: started`);
    noButtons(d, lang, 'c progress');
    checkScreen(d, lang, 'c progress');
    d = botStep(d, 'submitted', lang, 'c progress');
    check(d.status === 'submitted' && flow.submissions(d).length === 1, `${lang} c: submitted`);
    checkScreen(d, lang, 'c review');
    const rev = eng.demoActions(d, clock).primary;
    check(rev?.kind === 'form' && rev.form?.action === 'revision' && rev.form.reason?.required, `${lang} c: revision - a sheet with a reason`);
    d = userStep(d, 'revision', 'revision', { reason: 'Крупнее', days: 3 }, lang, 'c review');
    check(d.status === 'in_progress' && d.revision_count === 1, `${lang} c: returned for revision`);
    check(d.events.at(-1).details.reason === 'Крупнее', `${lang} c: reason in the log`);
    check(eng.stageOf(d) === 'progress2', `${lang} c: stage progress2`);
    checkScreen(d, lang, 'c progress2');
    d = botStep(d, 'submitted2', lang, 'c progress2');
    check(d.status === 'submitted' && flow.submissions(d).length === 2, `${lang} c: submitted again`);
    checkScreen(d, lang, 'c review2');
    const ap = eng.demoActions(d, clock).primary;
    check(ap?.kind === 'action' && clean(ap.confirm), `${lang} c: "Accept work" with confirmation`);
    d = userStep(d, 'approve', 'approve', {}, lang, 'c review2');
    check(d.status === 'releasing', `${lang} c: payout`);
    checkScreen(d, lang, 'c releasing');
    d = botStep(d, 'paidCustomer', lang, 'c releasing');
    check(d.status === 'completed', `${lang} c: completed`);
    check(eng.botMove(d) === null && !eng.demoActions(d, clock).primary, `${lang} c: the end - nothing happens`);
    check(eng.stepIndex(d).n === 9, `${lang} c: step 9 of 9`);
    checkScreen(d, lang, 'c done');
    const names = d.events.map((e) => e.action).join(',');
    check(names === 'create,request,accept,deposit_confirmed,start,submit,revision,submit,approve,release_confirmed', `${lang} c: log (${names})`);
    check(new Set(d.events.map((e) => e.id)).size === d.events.length, `${lang} c: event ids are unique`);

    // extra actions do not break the deal
    check(eng.applyUser(d, 'deposit', {}, tick()) === d, `${lang} c: a foreign action - no changes`);

    // ---------------- executor
    let e = eng.createDemoDeal('executor', ME, clock);
    check(e.role === 'visitor' && e.customer.first_name === i18n.t('tutorial.botCustomer'), `${lang} e: visitor of the character's deal`);
    if (af) check(af.showAntiFraud(e), `${lang} e: the screenshot warning is visible`);
    checkScreen(e, lang, 'e created');
    const req = eng.demoActions(e, clock).primary;
    check(req?.kind === 'consent' && req.action === 'request', `${lang} e: response via the consent sheet`);
    e = userStep(e, 'request', 'request', { terms_hash: e.terms_hash }, lang, 'e created');
    check(e.status === 'requested' && e.role === 'executor' && e.executor?.first_name === 'Тест', `${lang} e: responded`);
    noButtons(e, lang, 'e requested');
    checkScreen(e, lang, 'e requested');
    e = botStep(e, 'accepted', lang, 'e requested');
    check(e.status === 'accepted', `${lang} e: confirmed`);
    if (af) check(af.showAntiFraud(e), `${lang} e: warning before the deposit`);
    noButtons(e, lang, 'e accepted');
    checkScreen(e, lang, 'e accepted');
    e = botStep(e, 'funded', lang, 'e accepted');
    check(e.status === 'funded', `${lang} e: funded`);
    if (af) check(!af.showAntiFraud(e), `${lang} e: no warning after the deposit`);
    checkScreen(e, lang, 'e funded');
    e = userStep(e, 'start', 'start', {}, lang, 'e funded');
    check(e.status === 'in_progress', `${lang} e: started`);
    checkScreen(e, lang, 'e progress');
    const sub = eng.demoActions(e, clock).primary;
    check(sub?.kind === 'submit', `${lang} e: delivery - the form sheet`);
    check(eng.applyUser(e, 'submit', {}, tick()) === e, `${lang} e: cannot submit without the form`);
    const work = { text: 'Сделал', fields: ['ссылка'], extra_links: [] };
    e = userStep(e, 'submit', 'submit', { work }, lang, 'e progress');
    check(e.status === 'submitted', `${lang} e: submitted`);
    noButtons(e, lang, 'e review');
    checkScreen(e, lang, 'e review');
    e = botStep(e, 'revision', lang, 'e review');
    check(e.status === 'in_progress' && e.revision_count === 1 && clean(e.events.at(-1).details.reason), `${lang} e: returned with a reason`);
    checkScreen(e, lang, 'e progress2');
    e = userStep(e, 'submit', 'submit', { work }, lang, 'e progress2');
    checkScreen(e, lang, 'e review2');
    e = botStep(e, 'approved', lang, 'e review2');
    check(e.status === 'releasing', `${lang} e: accepted`);
    checkScreen(e, lang, 'e releasing');
    e = botStep(e, 'paidExecutor', lang, 'e releasing');
    check(e.status === 'completed', `${lang} e: payout`);
    checkScreen(e, lang, 'e done');

    // page texts
    for (const k of ['title', 'subtitle', 'roleCustomer', 'roleExecutor', 'safeText', 'offerTitle', 'offerText', 'offerGo', 'offerHide',
        'offerHint', 'profileSub', 'exitConfirm', 'waiting', 'deposit.title', 'deposit.confirm', 'finish.title', 'finish.create',
        'finish.asExecutor', 'finish.asCustomer', 'finish.disputeTitle']) {
        check(clean(i18n.t(`tutorial.${k}`)), `${lang}: tutorial.${k}`);
    }
    check(clean(i18n.t('tutorial.msgFrom', { bot: '@x' })), `${lang}: msgFrom`);
    for (const k of ['deposit.memo', 'finish.learned_customer', 'finish.learned_executor', 'finish.dispute']) {
        const l = i18n.tl(`tutorial.${k}`, { amount: '101' });
        check(Array.isArray(l) && l.length >= 3 && l.every(clean), `${lang}: list tutorial.${k}`);
    }
}

console.log(`tutorial: ${ok} ok, ${fail} fail`);
if (fail) process.exit(1);
