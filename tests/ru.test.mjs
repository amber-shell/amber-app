// Translation engine: plural forms, English fallback, locale; flow.js entirely in Russian.
import { fileURLToPath as __toPath } from 'node:url';
const CLIENT_URL = new URL('../', import.meta.url).href;   // repository root
const CLIENT = __toPath(CLIENT_URL);
const i18n = await import(`${CLIENT_URL}app/i18n/index.js`);
const flow = await import(`${CLIENT_URL}app/deal/flow.js`);
const { statusInfo } = await import(`${CLIENT_URL}app/ui/statuses.js`);
const fmt = await import(`${CLIENT_URL}app/lib/format.js`);
const { t, tl, setLanguage, locale } = i18n;
let ok = 0, fail = 0;
const check = (c, m) => { if (c) ok++; else { fail++; console.log('  FAIL:', m); } };

setLanguage('ru');
check(locale() === 'ru-RU', 'locale ru-RU');
const days = (n) => t('deal.a.approveExtension', { days: n });
check(days(1) === 'Продлить на 1 день' && days(3) === 'Продлить на 3 дня' && days(5) === 'Продлить на 5 дней'
    && days(11) === 'Продлить на 11 дней' && days(21) === 'Продлить на 21 день' && days(22) === 'Продлить на 22 дня',
    `plural forms: ${[1, 3, 5, 11, 21, 22].map(days).join(' | ')}`);
check(t('deal.showAll', { n: 12 }) === 'Показать все 12 событий', 'showAll 12');
check(t('status.in_progress') === 'В работе' && statusInfo('completed').label === 'Завершена', 'statuses in Russian');
check(tl('deal.steps')[3] === 'Работа', 'step list');
check(fmt.timeLeft(new Date(Date.now() + (2 * 86400 + 3 * 3600 + 120) * 1000).toISOString()).text === '2д 3ч', 'countdown 2d 3h');
check(/ноя/.test(fmt.formatDay('2026-11-14T10:00:00Z')), `date in Russian: ${fmt.formatDay('2026-11-14T10:00:00Z')}`);

setLanguage('en');
check(days(1) === 'Extend by 1 day' && days(4) === 'Extend by 4 days', 'en forms');
check(fmt.timeLeft(new Date(Date.now() + 3 * 3600e3 + 60e3).toISOString()).text.endsWith('m'), 'en countdown');
check(/Nov/.test(fmt.formatDay('2026-11-14T10:00:00Z')), `en date: ${fmt.formatDay('2026-11-14T10:00:00Z')}`);
setLanguage('xx');
check(i18n.getLanguage() === 'en', 'unknown language -> en');

// flow.js in Russian: not a single untranslated key, not a single English status label
setLanguage('ru');
const NOW = Date.parse('2026-11-20T12:00:00Z');
const base = { amount: '900', payout_amount: '891', fee_amount: '9', fee_bps: 100, work_days: 14, terms_hash: 'ab',
    customer: { username: 'a' }, executor: { username: 'b' }, events: [], max_revisions: 2, revision_count: 0,
    deposit_deadline: '2026-12-01T00:00:00Z', work_deadline: '2026-12-01T00:00:00Z', review_deadline: '2026-12-01T00:00:00Z',
    refund_deadline: '2026-12-01T00:00:00Z', extension_request: { days: 3, reason: 'x' }, viewer: { is_owner: true },
    dispute: { statements: { customer: { used: 0, limit: 5 }, executor: { used: 0, limit: 5 } }, arbiter_is_me: true, deadline: '2026-12-01T00:00:00Z' } };
for (const status of ['created', 'requested', 'accepted', 'funded', 'in_progress', 'refund_requested', 'submitted', 'disputed', 'releasing', 'refunding', 'completed', 'refunded', 'cancelled'])
    for (const role of ['customer', 'executor', 'visitor', 'arbiter']) {
        const d = { ...base, status, role };
        const a = flow.dealActions(d, NOW);
        const s = flow.nextStep(d, NOW);
        const texts = [s?.title, s?.text, flow.heroLabel(d), flow.heroDeadline(d, NOW)?.text,
            ...[a.primary, a.secondary, ...a.more].filter(Boolean).flatMap((x) => [x.label, x.form?.title, x.form?.submitLabel, x.form?.hint, ...(x.form?.memo || [])])].filter(Boolean);
        const bad = texts.filter((x) => /\b[a-z]+\.[a-zA-Z]/.test(x) && !/USDT|AmberShell|SHA|P2P/.test(x) || /\{\w+\}/.test(x));
        check(bad.length === 0, `${status}/${role}: ${bad.join(' | ')}`);
        check(!texts.some((x) => /^[A-Z][a-z]+ [a-z]/.test(x)), `${status}/${role}: looks like English: ${texts.filter((x) => /^[A-Z][a-z]+ [a-z]/.test(x)).join(' | ')}`);
    }
console.log(`i18n ru: ${ok} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
