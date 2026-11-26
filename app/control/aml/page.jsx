'use client'
// Control -> "Addresses and lists" (SEC-15): address card (lists, checks, deals), blocklist and allowlist.
// Permissions are checked by the server: to the blocklist and "remove from allowlist" - any dispatcher, to the allowlist
// and "remove from blocklist" - owner.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Ban, Copy, RefreshCw, Search, ShieldCheck, ShieldOff } from 'lucide-react';
import Tabs from '../../ui/Tabs';
import Button from '../../ui/Button';
import EmptyState from '../../ui/EmptyState';
import Memo from '../../ui/Memo';
import Field from '../../ui/Field';
import { SkeletonCard } from '../../ui/Skeleton';
import FormSheet from '../../deal/sheets/FormSheet';
import { getTelegramInitData } from '../../utils/telegram';
import { alertDialog, copyText, haptic, openExternalLink } from '../../lib/telegram';
import { formatDateShort } from '../../lib/format';
import { hasT, t } from '../../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const TONVIEWER_URL = process.env.NEXT_PUBLIC_TONVIEWER_URL || 'https://testnet.tonviewer.com';
const LEVEL_TONE = { red: 'red', yellow: 'gold', unknown: 'neutral', green: 'green' };
const tt = (key, fallback) => (hasT(key) ? t(key) : fallback);

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

async function api(path, body) {
    const r = await fetch(`${API_URL}${path}`, body === undefined ? { headers: headers() }
        : { method: 'POST', headers: headers(), body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
        const code = typeof data.detail === 'string' ? data.detail : null;
        const err = new Error(code ? tt(`amlLists.errors.${code}`, tt(`control.errors.${code}`, code)) : t('common.errorGeneric'));
        err.status = r.status;
        throw err;
    }
    return data;
}

const short = (a) => (a && a.length > 16 ? `${a.slice(0, 6)}…${a.slice(-6)}` : a);

function LevelPill({ level }) {
    return <span className='ui-pill ui-pill--sm' data-tone={LEVEL_TONE[level] || 'neutral'}>{tt(`amlLists.level.${level}`, level)}</span>;
}

function ListPill({ kind }) {
    return (
        <span className='ui-pill ui-pill--sm' data-tone={kind === 'block' ? 'red' : kind === 'allow' ? 'green' : 'neutral'}>
            {t(`amlLists.status.${kind || 'none'}`)}
        </span>
    );
}

function findingText(f) {
    const base = hasT(`control.aml.codes.${f.code}`) ? t(`control.aml.codes.${f.code}`, f.details || {}) : f.code;
    return f.details?.name ? `${base} - "${f.details.name}"` : base;
}

function AddressCard({ data, onForm, onCheck, checking }) {
    const can = data.can || {};
    return (
        <article className='ui-card stack' style={{ gap: 14 }}>
            <div className='stack' style={{ gap: 6 }}>
                <div className='row-between' style={{ gap: 8 }}>
                    <ListPill kind={data.entry?.kind} />
                    <a className='ui-link' href={`${TONVIEWER_URL}/${data.display}`} target='_blank' rel='noreferrer'
                        onClick={(e) => { e.preventDefault(); openExternalLink(`${TONVIEWER_URL}/${data.display}`); }}>
                        {t('amlLists.explorer')}<ArrowUpRight size={13} aria-hidden='true' />
                    </a>
                </div>
                <button type='button' className='mono' style={{ all: 'unset', cursor: 'pointer', wordBreak: 'break-all', fontSize: 14 }}
                    onClick={async () => { await copyText(data.display); haptic.notify('success'); }}>
                    {data.display} <Copy size={13} aria-label={t('amlLists.copy')} />
                </button>
                {data.entry && (
                    <span className='muted' style={{ fontSize: 13 }}>
                        "{data.entry.note}" - {t('amlLists.addedBy', { who: data.entry.added_by || '-', date: formatDateShort(data.entry.added_at) })}
                    </span>
                )}
            </div>

            <div className='stack' style={{ gap: 8 }}>
                <Button variant='secondary' block icon={RefreshCw} loading={checking} onClick={onCheck}>{t('amlLists.checkNow')}</Button>
                {can.block && <Button variant='danger' block icon={Ban} onClick={() => onForm('block')}>{t('amlLists.toBlock')}</Button>}
                {can.allow && <Button variant='secondary' block icon={ShieldCheck} onClick={() => onForm('allow')}>{t('amlLists.toAllow')}</Button>}
                {can.remove && <Button variant='ghost' block icon={ShieldOff} onClick={() => onForm('remove')}>{t('amlLists.remove')}</Button>}
                {!can.is_owner && <span className='muted' style={{ fontSize: 12 }}>{t('amlLists.ownerOnlyNote')}</span>}
            </div>

            <section className='stack' style={{ gap: 8 }}>
                <span className='caps muted'>{t('amlLists.checks')}</span>
                {data.checks.length === 0 ? <span className='muted' style={{ fontSize: 14 }}>{t('amlLists.noChecks')}</span>
                    : data.checks.map((c) => (
                        <div key={c.id} className='stack' style={{ gap: 2 }}>
                            <div className='row' style={{ gap: 8, flexWrap: 'wrap' }}>
                                <LevelPill level={c.level} />
                                <span style={{ fontSize: 14 }}>{tt(`amlLists.context.${c.context}`, c.context)}</span>
                                <span className='muted' style={{ fontSize: 13 }}>{formatDateShort(c.checked_at)}</span>
                                {c.deal && <Link href={`/deals/${c.deal.id}`} className='mono' style={{ fontSize: 13 }}>{c.deal.number}</Link>}
                            </div>
                            {c.findings.length > 0 && (
                                <ul className='muted' style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                                    {c.findings.map((f, k) => <li key={k}>{findingText(f)}</li>)}
                                </ul>
                            )}
                        </div>
                    ))}
            </section>

            <section className='stack' style={{ gap: 8 }}>
                <span className='caps muted'>{t('amlLists.deals')}</span>
                {data.deals.length === 0 ? <span className='muted' style={{ fontSize: 14 }}>{t('amlLists.noDeals')}</span>
                    : data.deals.map((d) => (
                        <Link key={d.id} href={`/deals/${d.id}`} className='row' style={{ gap: 8, flexWrap: 'wrap', fontSize: 14 }}>
                            <span className='mono'>{d.number}</span>
                            <span>{d.title}</span>
                            <span className='muted'>· {t(`amlLists.role.${d.role}`)} · {d.status}</span>
                            {d.aml_level && d.aml_level !== 'green' && <LevelPill level={d.aml_level} />}
                        </Link>
                    ))}
            </section>

            {data.history.length > 0 && (
                <section className='stack' style={{ gap: 8 }}>
                    <span className='caps muted'>{t('amlLists.listHistory')}</span>
                    {data.history.map((h) => <EntryLine key={h.id} e={h} />)}
                </section>
            )}
        </article>
    );
}

function EntryLine({ e, onOpen }) {
    return (
        <div className='stack' style={{ gap: 2, fontSize: 13 }}>
            <div className='row' style={{ gap: 8, flexWrap: 'wrap' }}>
                <ListPill kind={e.kind} />
                {onOpen
                    ? <button type='button' className='ui-link mono' style={{ all: 'unset', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => onOpen(e.display)}>{short(e.display)}</button>
                    : <span className='mono'>{short(e.display)}</span>}
            </div>
            <span>"{e.note}" - {t('amlLists.addedBy', { who: e.added_by || '-', date: formatDateShort(e.added_at) })}</span>
            {e.removed_at && (
                <span className='muted'>{t('amlLists.removedBy', { who: e.removed_by || '-', date: formatDateShort(e.removed_at), note: e.removed_note || '' })}</span>
            )}
        </div>
    );
}

export default function AmlLists() {
    const [query, setQuery] = useState('');
    const [card, setCard] = useState(null);         // card of the found address
    const [searching, setSearching] = useState(false);
    const [checking, setChecking] = useState(false);
    const [view, setView] = useState('block');
    const [entries, setEntries] = useState(null);
    const [error, setError] = useState(null);
    const [form, setForm] = useState(null);          // 'block' | 'allow' | 'remove'
    const [acting, setActing] = useState(null);

    const loadLists = useCallback(async () => {
        try {
            const data = await api(`/api/control/aml/lists?view=${view === 'history' ? 'history' : 'active'}`);
            setEntries(view === 'history' ? data.entries : data.entries.filter((e) => e.kind === view));
            setError(null);
        } catch (e) {
            setError(e.status === 403 ? t('control.dispatchersOnly') : e.message);
        }
    }, [view]);

    useEffect(() => { setEntries(null); loadLists(); }, [loadLists]);

    const open = useCallback(async (address) => {
        const q = (address || '').trim();
        if (!q) return;
        setQuery(q);
        setSearching(true);
        try {
            setCard(await api(`/api/control/aml/address?q=${encodeURIComponent(q)}`));
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message);
        } finally {
            setSearching(false);
        }
    }, []);

    // Link from the incident card: /control/aml?address=...
    useEffect(() => {
        const a = new URLSearchParams(window.location.search).get('address');
        if (a) open(a);
    }, [open]);

    const checkNow = async () => {
        setChecking(true);
        try {
            await api('/api/control/aml/check', { address: card.address });
            haptic.notify('success');
            await open(card.display);
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message);
        } finally {
            setChecking(false);
        }
    };

    const doAction = async (action, body) => {
        setActing(action);
        try {
            if (action === 'remove') await api('/api/control/aml/lists/remove', { address: card.address, note: body.reason });
            else await api('/api/control/aml/lists', { address: card.address, kind: action, note: body.reason });
            haptic.notify('success');
            await open(card.display);
            loadLists();
            return true;
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message);
            return false;
        } finally {
            setActing(null);
        }
    };

    const formConfig = form && {
        action: form, title: t(`amlLists.form.${form}.title`), hint: t(`amlLists.form.${form}.hint`),
        reason: { required: true, label: t('amlLists.form.note'), maxLength: 2000 },
        submitLabel: t(`amlLists.form.${form}.submit`), submitVariant: form === 'block' ? 'danger' : undefined,
        confirm: t(`amlLists.form.${form}.confirm`),
    };

    return (
        <div className='page'>
            <div className='stack' style={{ gap: 4 }}>
                <h1 className='page-title'>{t('amlLists.title')}</h1>
                <span className='muted' style={{ fontSize: 14 }}>{t('amlLists.subtitle')}</span>
            </div>
            {error && !entries ? <EmptyState icon={ShieldCheck} title={error} /> : (
                <>
                    <form className='row' style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); open(query); }}>
                        <div style={{ flex: 1 }}>
                            <Field type='search' value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('amlLists.searchPlaceholder')}
                                aria-label={t('amlLists.searchPlaceholder')} enterKeyHint='search' autoComplete='off' spellCheck={false} />
                        </div>
                        <Button type='submit' variant='secondary' icon={Search} iconOnly loading={searching} aria-label={t('amlLists.find')} />
                    </form>
                    {card && <AddressCard data={card} onForm={setForm} onCheck={checkNow} checking={checking} />}
                    <Memo>{t('amlLists.memo')}</Memo>

                    <Tabs label={t('amlLists.title')} value={view} onChange={setView} items={[
                        { value: 'block', label: t('amlLists.tabs.block') },
                        { value: 'allow', label: t('amlLists.tabs.allow') },
                        { value: 'history', label: t('amlLists.tabs.history') },
                    ]} />
                    {!entries ? <SkeletonCard lines={3} /> : entries.length === 0
                        ? <EmptyState icon={ShieldCheck} title={t(`amlLists.empty.${view}`)} />
                        : (
                            <div className='ui-card stack' style={{ gap: 14 }}>
                                {entries.map((e) => <EntryLine key={e.id} e={e} onOpen={(a) => { open(a); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />)}
                            </div>
                        )}
                </>
            )}
            <FormSheet form={formConfig} open={Boolean(form)} onClose={() => setForm(null)} doAction={doAction} acting={acting} />
        </div>
    );
}
