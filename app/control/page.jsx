'use client'
// Control: technical problems with money and escrows. Visible to the owner and dispatchers.
// One row = one problem (recurred - the counter grows). "Take" - any dispatcher; actions ("Resolve", money
// buttons) - only on an incident taken by yourself and while the deal has no active worker operation (the server checks
// the same). Buttons that move money - owner only: they enqueue a worker operation, the incident closes itself when it
// completes.
// SEC-02: at the top - the "Payout protection" card: the pause (who/why, how many tasks wait) and circuit breaker
// limit usage per hour and day; turn on - owner or deputy, turn off - owner only; with a note
// and confirmation.
// Filters: severity, "taken by" (open only), search by deal number
// and title, problem kind, incident number. The already loaded list is filtered; the choice is remembered on the device.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Check, CheckCheck, Copy, ListChecks, Pause, Play, Search, ShieldCheck } from 'lucide-react';
import Tabs from '../ui/Tabs';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import Memo from '../ui/Memo';
import { SkeletonCard } from '../ui/Skeleton';
import Field from '../ui/Field';
import Chips from '../ui/Chips';
import FormSheet from '../deal/sheets/FormSheet';
import { getTelegramInitData } from '../utils/telegram';
import { alertDialog, copyText, haptic, openExternalLink, localGet, localSet } from '../lib/telegram';
import { formatDateShort } from '../lib/format';
import { hasT, t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const TONVIEWER_URL = process.env.NEXT_PUBLIC_TONVIEWER_URL || 'https://testnet.tonviewer.com';
const REFRESH_MS = 20000;
const HIDDEN_DETAILS = new Set(['actions', 'balance', 'jetton_wallet', 'emergency_at', 'emergency_target', 'deal_id',
    'needed', 'emergency_cap', 'reasons', 'aml_accept', 'aml_deposit', 'aml_payout', 'words', 'categories']);
const AML_CONTEXTS = ['accept', 'deposit', 'payout'];
const SEVERITY_TONE = { critical: 'red', warning: 'gold', info: 'blue' };

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

const tt = (key, fallback) => (hasT(key) ? t(key) : fallback);
const FILTER_KEY = 'ambershell_control_filters';
const SEVERITIES = ['critical', 'warning', 'info'];

function loadFilters() {
    try { return { sev: 'all', who: 'all', ...JSON.parse(localGet(FILTER_KEY) || '{}') }; } catch { return { sev: 'all', who: 'all' }; }
}

function matches(i, q) {
    if (!q) return true;
    const hay = [String(i.id), i.deal?.number, i.deal?.title, tt(`control.kinds.${i.kind}.title`, i.kind), i.kind]
        .filter(Boolean).join(' ').toLowerCase();
    return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

function Explorer({ href, children }) {
    return (
        <a className='ui-link' href={href} target='_blank' rel='noreferrer' onClick={(e) => { e.preventDefault(); openExternalLink(href); }}>
            {children}<ArrowUpRight size={13} aria-hidden='true' />
        </a>
    );
}

// SEC-15: AML findings - by context ("Accept", deposit, before payout), whose and what was found
function shortAddr(a) {
    return a && a.length > 16 ? `${a.slice(0, 6)}…${a.slice(-6)}` : a;
}

function AmlFindings({ details }) {
    const blocks = AML_CONTEXTS.filter((c) => Array.isArray(details?.[`aml_${c}`]) && details[`aml_${c}`].length);
    if (!blocks.length) return null;
    return blocks.map((c) => (
        <div key={c} className='stack' style={{ gap: 6 }}>
            <span className='caps muted'>{tt(`control.aml.context.${c}`, c)}</span>
            {details[`aml_${c}`].map((it, n) => (
                <div key={n} className='stack' style={{ gap: 2 }}>
                    <div className='row' style={{ gap: 8, flexWrap: 'wrap' }}>
                        <span className='ui-pill ui-pill--sm' data-tone={it.level === 'red' ? 'red' : it.level === 'yellow' ? 'gold' : 'neutral'}>
                            {tt(`control.aml.level.${it.level}`, it.level)}
                        </span>
                        <span>{tt(`control.aml.role.${it.role}`, it.role)}</span>
                        <Explorer href={`${TONVIEWER_URL}/${it.display}`}><span className='mono'>{shortAddr(it.display)}</span></Explorer>
                        <Link href={`/control/aml?address=${encodeURIComponent(it.display)}`} className='ui-link' style={{ fontSize: 13 }}>{t('control.aml.openAddress')}</Link>
                    </div>
                    <ul className='muted' style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                        {(it.findings || []).map((f, k) => (
                            <li key={k}>{hasT(`control.aml.codes.${f.code}`) ? t(`control.aml.codes.${f.code}`, f.details || {}) : f.code}
                                {f.details?.name ? ` - "${f.details.name}"` : ''}</li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    ));
}

// LEG-03: suspicious words in the deal terms - where found, what, and which prohibited-list item they belong to
function WordFindings({ details }) {
    const words = Array.isArray(details?.words) ? details.words : [];
    if (!words.length) return null;
    return (
        <div className='stack' style={{ gap: 6 }}>
            <span className='caps muted'>{t('control.words.title')}</span>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
                {words.map((w, n) => (
                    <li key={n}>
                        <b className='mono'>"{w.match}"</b>{' - '}
                        {tt(`prohibited.cat.${w.category}`, w.category)}
                        <span className='muted'> · {t(`control.words.field.${w.field}`, { n: w.index })}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

// Operator wallet: TON reserve for gas and the "days left" forecast (app/operator_funds.py)
function OperatorFundsCard({ f }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        if (await copyText(f.address)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };
    const days = f.days_left;
    return (
        <article className='ui-card stack' style={{ gap: 8 }}>
            <div className='row-between'>
                <span className='caps muted'>{t('control.funds.title')}</span>
                <span className='ui-pill ui-pill--sm' data-tone={f.running_low ? 'gold' : 'green'}>
                    {f.running_low ? t('control.funds.low') : t('control.funds.ok')}
                </span>
            </div>
            <span style={{ fontSize: 15, fontWeight: 600 }}>
                {days != null
                    ? t('control.funds.line', { balance: f.balance, days: Math.floor(days) })
                    : t('control.funds.lineNoForecast', { balance: f.balance })}
            </span>
            <span className='ui-hint'>
                {f.per_day
                    ? t('control.funds.perDay', { perDay: f.per_day, warn: f.forecast_days })
                    : t('control.funds.learning', { hours: f.span_hours })}
            </span>
            {f.address && (
                <button type='button' className='fingerprint' onClick={copy} aria-label={t('common.copy')}>
                    <span className='mono'>{f.address.slice(0, 10)}…{f.address.slice(-8)}</span>
                    {copied ? <Check size={15} aria-hidden='true' /> : <Copy size={15} aria-hidden='true' />}
                </button>
            )}
            <span className='ui-hint'>{t('control.funds.topUpHint')}</span>
        </article>
    );
}

function SafetyCard({ s, onToggle }) {
    const b = s.breach;
    return (
        <article className='ui-card safety-card stack' data-paused={s.paused ? 'true' : 'false'} style={{ gap: 10 }}>
            <div className='row-between'>
                <span className='caps muted'>{t('control.safety.title')}</span>
                <span className='ui-pill ui-pill--sm' data-tone={s.paused ? 'red' : 'green'}>
                    {s.paused ? t('control.safety.paused') : t('control.safety.running')}
                </span>
            </div>
            {s.paused ? (
                <>
                    <span style={{ fontSize: 15, fontWeight: 600 }}>
                        {s.reason === 'limit'
                            ? t('control.safety.byLimit', { date: formatDateShort(s.at) })
                            : t('control.safety.byOwner', { name: s.by || '-', date: formatDateShort(s.at) })}
                    </span>
                    {b && (
                        <span className='text-2' style={{ fontSize: 14 }}>
                            {t(b.what === 'usdt' ? 'control.safety.breachUsdt' : 'control.safety.breachCount',
                                { value: b.value, limit: b.limit, window: t(`control.safety.window.${b.window}`) })}
                        </span>
                    )}
                    {s.note && <span className='ui-hint'>"{s.note}"</span>}
                    <Memo>{t('control.safety.pausedMemo', { n: s.waiting })}</Memo>
                </>
            ) : <span className='ui-hint'>{t('control.safety.runningHint')}</span>}
            <div className='kv'>
                {['hour', 'day'].map((w) => (
                    <div key={w} className='kv__row'>
                        <span className='kv__k'>{t(`control.safety.${w}`)}</span>
                        <span className='kv__v mono'>{t('control.safety.usage', {
                            count: s.usage[w].count, countLimit: s.usage[w].count_limit,
                            usdt: s.usage[w].usdt, usdtLimit: s.usage[w].usdt_limit,
                        })}</span>
                    </div>
                ))}
            </div>
            <span className='ui-hint'>{t('control.safety.usageHint')}</span>
            {/* Turn the pause on - owner or deputy; turn it off - owner only (OPS-05) */}
            {!s.paused && s.can_pause && (
                <Button variant='danger' block icon={Pause} onClick={() => onToggle('pause')}>{t('control.safety.pause')}</Button>
            )}
            {s.paused && s.can_resume && (
                <Button variant='primary' block icon={Play} onClick={() => onToggle('resume')}>{t('control.safety.resume')}</Button>
            )}
            {s.paused && !s.can_resume && s.can_pause && <span className='ui-hint'>{t('control.safety.resumeOwnerOnly')}</span>}
        </article>
    );
}

function IncidentCard({ i, reload, onForm }) {
    const [acting, setActing] = useState(null);
    const details = Object.entries(i.details || {}).filter(([k]) => !HIDDEN_DETAILS.has(k));
    const canAct = i.assignee?.is_me && !i.active_task;
    const open = i.status === 'open';
    // "Trust and payout review": the payout awaits confirmation - a "Confirm payout" button instead of "Resolve"
    const reviewActions = i.review_actions || [];
    const reasons = Array.isArray(i.details?.reasons) ? i.details.reasons : [];

    const take = async () => {
        setActing('take');
        const r = await fetch(`${API_URL}/api/control/incidents/${i.id}/take`, { method: 'POST', headers: headers(), body: '{}' });
        setActing(null);
        if (!r.ok) {
            const data = await r.json().catch(() => ({}));
            haptic.notify('error');
            await alertDialog(tt(`control.errors.${data.detail}`, data.detail || t('common.errorGeneric')));
        } else haptic.notify('success');
        reload();
    };

    return (
        <article className='ui-card incident' data-severity={i.severity}>
            <div className='row-between'>
                <span className='ui-pill ui-pill--sm' data-tone={i.auto ? 'green' : SEVERITY_TONE[i.severity] || 'neutral'}>
                    {i.auto ? t('control.doneBySystem') : tt(`control.severity.${i.severity}`, i.severity)}
                </span>
                <span className='mono muted' style={{ fontSize: 12 }}>#{i.id}</span>
            </div>
            <h3 className='incident__title'>{tt(`control.kinds.${i.kind}.title`, i.kind)}</h3>
            {i.deal && (
                <Link href={`/deals/${i.deal.id}`} className='incident__deal'>
                    <span className='mono'>{i.deal.number}</span> · {i.deal.title} <span className='muted'>({i.deal.status})</span>
                </Link>
            )}
            {open && hasT(`control.kinds.${i.kind}.hint`) && <Memo>{t(`control.kinds.${i.kind}.hint`)}</Memo>}

            {reasons.length > 0 && (
                <Memo title={t('control.reasonsTitle')}
                    items={reasons.map((r) => (hasT(`control.reasons.${r.code}`) ? t(`control.reasons.${r.code}`, r) : r.code))} />
            )}
            <AmlFindings details={i.details} />
            <WordFindings details={i.details} />
            {details.length > 0 && (
                <div className='kv'>
                    {details.map(([k, v]) => (
                        <div key={k} className='kv__row'>
                            <span className='kv__k'>{tt(`control.details.${k}`, k)}</span>
                            <span className='kv__v mono'>{String(v)}</span>
                        </div>
                    ))}
                </div>
            )}
            {(i.details?.jetton_wallet || i.deal?.escrow_address) && (
                <div className='row' style={{ gap: 16, flexWrap: 'wrap' }}>
                    {i.details?.jetton_wallet && <Explorer href={`${TONVIEWER_URL}/${i.details.jetton_wallet}`}>{t('control.walletLink')}</Explorer>}
                    {i.deal?.escrow_address && <Explorer href={`${TONVIEWER_URL}/${i.deal.escrow_address}`}>{t('control.escrowLink')}</Explorer>}
                </div>
            )}

            <span className='ui-hint'>
                {t('control.firstSeen', { date: formatDateShort(i.first_seen_at) })}
                {i.seen_count > 1 ? ` · ${t('control.seenTimes', { n: i.seen_count, date: formatDateShort(i.last_seen_at) })}` : ''}
            </span>
            {(i.details?.actions || []).map((a) => (
                <span key={`${a.action}-${a.op_id}-${a.at}`} className='ui-hint'>
                    {a.op_id
                        ? t('control.ownerAction', { label: tt(`control.actions.${a.action}.label`, a.action), id: a.op_id, note: a.note })
                        : t('control.staffAction', { label: tt(`control.actions.${a.action}.label`, a.action), note: a.note })}
                </span>
            ))}

            {open ? (
                <div className='stack' style={{ gap: 8 }}>
                    <span className='ui-hint'>
                        {i.assignee ? t('control.inWork', { name: i.assignee.is_me ? t('control.you') : i.assignee.name }) : t('control.nobody')}
                    </span>
                    {!i.assignee?.is_me && (
                        <Button variant='secondary' block loading={acting === 'take'} onClick={take}>
                            {i.assignee ? t('control.takeOver') : t('control.take')}
                        </Button>
                    )}
                    {i.assignee?.is_me && i.active_task && (
                        <Memo>{t('control.taskRunning', { id: i.active_task.op_id, kind: tt(`control.tasks.${i.active_task.kind}`, i.active_task.kind) })}</Memo>
                    )}
                    {canAct && i.owner_actions.map((a) => (
                        <Button key={a} variant='secondary' block onClick={() => onForm(i, a)}>
                            {a === 'return_to_customer' && i.details?.balance_usdt
                                ? t('control.returnAmount', { amount: i.details.balance_usdt })
                                : tt(`control.actions.${a}.label`, a)}
                        </Button>
                    ))}
                    {canAct && reviewActions.includes('approve_payout') && (
                        <Button variant='primary' block icon={CheckCheck} onClick={() => onForm(i, 'approve_payout')}>
                            {t('control.actions.approve_payout.label')}
                        </Button>
                    )}
                    {canAct && reviewActions.includes('reject_payout') && (
                        <Button variant='danger' block onClick={() => onForm(i, 'reject_payout')}>
                            {t('control.actions.reject_payout.label')}
                        </Button>
                    )}
                    {canAct && reviewActions.includes('cancel_deal') && (
                        <Button variant='danger' block onClick={() => onForm(i, 'cancel_deal')}>
                            {t('control.actions.cancel_deal.label')}
                        </Button>
                    )}
                    {i.kind.startsWith('prohibited_words') && i.assignee?.is_me && !reviewActions.length && i.deal
                        && !['created', 'requested', 'accepted', 'cancelled'].includes(i.deal.status) && (
                        <span className='ui-hint'>{t('control.wordsFundedNote')}</span>
                    )}
                    {i.kind === 'payout_review' && i.assignee?.is_me && !i.active_task && !reviewActions.length && (
                        <span className='ui-hint'>{t('control.reviewPartyNote')}</span>
                    )}
                    {canAct && i.kind !== 'payout_review' && <Button variant='primary' block icon={CheckCheck} onClick={() => onForm(i, 'resolve')}>{t('control.resolve')}</Button>}
                </div>
            ) : (
                <span className='ui-hint'>
                    {t('control.resolvedBy', { date: formatDateShort(i.resolved_at), who: i.resolved_by === 'system' ? t('control.theSystem') : i.resolved_by })}
                    {i.resolution_note ? ` - "${i.resolution_note}"` : ''}
                </span>
            )}
        </article>
    );
}

export default function Control() {
    const [view, setView] = useState('open');
    const [items, setItems] = useState(null);
    const [error, setError] = useState(null);
    const [form, setForm] = useState(null);       // { incident, action }
    const [acting, setActing] = useState(null);
    const [safety, setSafety] = useState(null);
    const [funds, setFunds] = useState(null);
    const [filters, setFilters] = useState({ sev: 'all', who: 'all' });
    const [query, setQuery] = useState('');
    useEffect(() => { setFilters(loadFilters()); }, []);
    const setFilter = (key, v) => setFilters((f) => {
        const next = { ...f, [key]: v };
        localSet(FILTER_KEY, JSON.stringify(next));
        return next;
    });

    // Counts by severity - taking the other filters into account, so the numbers match what will be shown
    const base = useMemo(() => (items || []).filter((i) => matches(i, query.trim())
        && (view !== 'open' || filters.who === 'all' || (filters.who === 'free' ? !i.assignee : i.assignee?.is_me))), [items, query, filters.who, view]);
    const shown = useMemo(() => base.filter((i) => filters.sev === 'all' || i.severity === filters.sev), [base, filters.sev]);
    const filtered = filters.sev !== 'all' || query.trim() || (view === 'open' && filters.who !== 'all');
    const resetFilters = () => { setQuery(''); setFilter('sev', 'all'); setFilter('who', 'all'); };

    const load = useCallback(async () => {
        fetch(`${API_URL}/api/control/safety`, { headers: headers() })
            .then((r) => (r.ok ? r.json() : null)).then((s) => s && setSafety(s)).catch(() => {});
        fetch(`${API_URL}/api/control/operator`, { headers: headers() })
            .then((r) => (r.ok ? r.json() : null)).then((f) => f && setFunds(f)).catch(() => {});
        try {
            const r = await fetch(`${API_URL}/api/control/incidents?view=${view}`, { headers: headers() });
            if (r.status === 403) throw new Error(t('control.dispatchersOnly'));
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            setItems((await r.json()).incidents);
            setError(null);
        } catch (e) {
            setError(e.message);
        }
    }, [view]);

    useEffect(() => {
        setItems(null);
        load();
        const timer = setInterval(load, REFRESH_MS);   // Control events do not arrive over the socket - refresh ourselves
        return () => clearInterval(timer);
    }, [load]);

    // FormSheet sends { reason } - in Control this field is note
    const doAction = async (action, body) => {
        const inc = form?.incident;
        if (!inc && action !== 'pause' && action !== 'resume') return false;
        setActing(action);
        try {
            const r = (action === 'pause' || action === 'resume')
                ? await fetch(`${API_URL}/api/control/safety`, { method: 'POST', headers: headers(), body: JSON.stringify({ paused: action === 'pause', note: body.reason }) })
                : action === 'resolve' || action === 'approve_payout' || action === 'reject_payout' || action === 'cancel_deal'
                ? await fetch(`${API_URL}/api/control/incidents/${inc.id}/${action}`, { method: 'POST', headers: headers(), body: JSON.stringify({ note: body.reason }) })
                : await fetch(`${API_URL}/api/control/incidents/${inc.id}/action`, { method: 'POST', headers: headers(), body: JSON.stringify({ action, note: body.reason }) });
            if (!r.ok) {
                const data = await r.json().catch(() => ({}));
                throw new Error(tt(`control.errors.${data.detail}`, data.detail || t('common.errorGeneric')));
            }
            haptic.notify('success');
            return true;
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message);
            return false;
        } finally {
            setActing(null);
            load();
        }
    };

    const formConfig = form && ((form.action === 'pause' || form.action === 'resume')
        ? { action: form.action, title: t(`control.safety.${form.action}Title`),
            reason: { required: true, label: t(`control.safety.${form.action}Note`), maxLength: 2000 },
            submitLabel: t(`control.safety.${form.action}`), submitVariant: form.action === 'pause' ? 'danger' : undefined,
            confirm: t(`control.safety.${form.action}Confirm`) }
        : form.action === 'resolve'
        ? { action: 'resolve', title: t('control.resolveTitle'), reason: { required: true, label: t('control.resolveNote'), maxLength: 2000 }, submitLabel: t('control.resolve') }
        : form.action === 'cancel_deal'
        ? { action: 'cancel_deal', title: t('control.actions.cancel_deal.label'), hint: t('control.cancelDealHint'),
            reason: { required: true, label: t('control.cancelDealNote'), maxLength: 2000 },
            submitLabel: t('control.actions.cancel_deal.label'), submitVariant: 'danger',
            confirm: t('control.actions.cancel_deal.confirm') }
        : form.action === 'approve_payout' || form.action === 'reject_payout'
        ? { action: form.action, title: t(`control.actions.${form.action}.label`),
            hint: form.action === 'reject_payout' ? t('control.rejectHint') : undefined,
            reason: { required: true, label: t(form.action === 'reject_payout' ? 'control.rejectNote' : 'control.approveNote'), maxLength: 2000 },
            submitLabel: t(`control.actions.${form.action}.label`),
            submitVariant: form.action === 'reject_payout' ? 'danger' : undefined,
            confirm: t(`control.actions.${form.action}.confirm`) }
        : { action: form.action, title: tt(`control.actions.${form.action}.label`, form.action),
            reason: { required: true, label: t('control.actionNote'), maxLength: 2000 },
            submitLabel: t('control.sendTask'), confirm: tt(`control.actions.${form.action}.confirm`, null) });

    return (
        <div className='page'>
            <div className='stack' style={{ gap: 4 }}>
                <h1 className='page-title'>{t('control.title')}</h1>
                <span className='muted' style={{ fontSize: 14 }}>{t('control.subtitle')}</span>
            </div>
            {safety && <SafetyCard s={safety} onToggle={(action) => setForm({ incident: null, action })} />}
            {funds?.enabled && <OperatorFundsCard f={funds} />}
            <Button variant='secondary' block icon={ListChecks} href='/control/aml'>{t('amlLists.open')}</Button>
            {error && !items ? <EmptyState icon={ShieldCheck} title={error} /> : (
                <>
                    <Tabs label={t('control.title')} value={view} onChange={setView} items={[
                        { value: 'open', label: t('control.open') },
                        { value: 'resolved', label: t('control.resolved') },
                    ]} />
                    {items && items.length > 0 && (
                        <div className='stack' style={{ gap: 8 }}>
                            <Chips label={t('control.filters.severity')} value={filters.sev} onChange={(v) => setFilter('sev', v)} items={[
                                { value: 'all', label: t('control.filters.all'), count: base.length },
                                ...SEVERITIES.map((sv) => ({ value: sv, tone: { critical: 'red', warning: 'gold', info: 'blue' }[sv],
                                    label: t(`control.filters.sev.${sv}`), count: base.filter((i) => i.severity === sv).length })),
                            ]} />
                            {view === 'open' && (
                                <Chips label={t('control.filters.who')} value={filters.who} onChange={(v) => setFilter('who', v)} items={[
                                    { value: 'all', label: t('control.filters.anyone') },
                                    { value: 'free', label: t('control.filters.free') },
                                    { value: 'mine', label: t('control.filters.mine') },
                                ]} />
                            )}
                            <Field type='search' value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('control.filters.search')}
                                aria-label={t('control.filters.search')} enterKeyHint='search' />
                        </div>
                    )}
                    {!items ? <SkeletonCard lines={4} /> : items.length === 0 ? (
                        view === 'open'
                            ? <EmptyState icon={ShieldCheck} title={t('control.emptyOpen')}>{t('control.emptyOpenText')}</EmptyState>
                            : <EmptyState icon={ShieldCheck} title={t('control.emptyResolved')} />
                    ) : shown.length === 0 ? (
                        <EmptyState icon={Search} title={t('control.filters.nothing')}>
                            {filtered && <Button variant='secondary' onClick={resetFilters}>{t('control.filters.reset')}</Button>}
                        </EmptyState>
                    ) : (
                        <div className='stack' style={{ gap: 12 }}>
                            {shown.map((i) => <IncidentCard key={i.id} i={i} reload={load} onForm={(incident, action) => setForm({ incident, action })} />)}
                        </div>
                    )}
                </>
            )}
            <FormSheet form={formConfig} open={Boolean(form)} onClose={() => setForm(null)} doAction={doAction} acting={acting} />
        </div>
    );
}
