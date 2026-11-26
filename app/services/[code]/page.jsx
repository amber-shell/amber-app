'use client'
// Service-by-link card. Opens via the link startapp=offer_<code> (shell/useStartParam.js)
// or from "Deals -> Services". For the client - the terms and "Order" (consent to the terms + wallet -> their own order
// deal, which the executor confirms). For the executor - the link, order counters, pause, close, "Create similar".
// The client writes the acceptance criteria and spec in the order sheet; the executor's PDF is "About the service".
// "How an order works" - four icons in a row (full text - behind "?"), order counters
// as tiles, card headers with icons, cards appear one after another.
import { Fragment, useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Check, Copy, Pause, Play, Send, ShoppingBag, Store, X as XIcon, CopyPlus, ArrowRight, ChevronRight,
    UserCheck, Lock, BadgeCheck, Hourglass, Hammer, CircleCheck, Route, Settings2, Inbox } from 'lucide-react';
import Card from '../../ui/Card';
import Button from '../../ui/Button';
import Amount from '../../ui/Amount';
import Avatar from '../../ui/Avatar';
import SectionHead from '../../ui/SectionHead';
import StickyBar from '../../ui/StickyBar';
import EmptyState from '../../ui/EmptyState';
import { SkeletonCard } from '../../ui/Skeleton';
import { TermsTab } from '../../deal/DealTabs';
import ConsentSheet from '../../deal/sheets/ConsentSheet';
import LinksEditor from '../../deal/sheets/LinksEditor';
import Field from '../../ui/Field';
import HelpTip from '../../ui/HelpTip';
import { hasLink } from '../../lib/links';
import { useMe } from '../../providers/MeProvider';
import AttachmentPicker from '../../deal/AttachmentPicker';
import ListEditor from '../../deal/ListEditor';
import { ServiceStatus } from '../../deal/ServiceRow';
import { errorMessage } from '../../deal/useDeal';
import { getTelegramInitData } from '../../utils/telegram';
import { alertDialog, confirmDialog, copyText, haptic, openTelegramLink } from '../../lib/telegram';
import { personName } from '../../lib/format';
import { hasT, t, tl } from '../../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const HEADERS = () => ({ 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' });

// How an order works: order -> executor confirmation -> deposit -> acceptance
const ORDER_FLOW = [['order', ShoppingBag, 'amber'], ['confirm', UserCheck, 'indigo'], ['deposit', Lock, 'gold'],
    ['accept', BadgeCheck, 'green']];

function OrderFlow() {
    return (
        <div className='steps-row steps-row--4'>
            {ORDER_FLOW.map(([key, Icon, tone], i) => (
                <Fragment key={key}>
                    <div className='steps-row__item'>
                        <span className='ui-icon-tile fx-pop' data-tone={tone} style={{ '--i': i + 1 }}><Icon size={20} aria-hidden='true' /></span>
                        <span className='steps-row__label'>{t(`service.flow.${key}`)}</span>
                    </div>
                    {i < ORDER_FLOW.length - 1 && <ChevronRight size={14} className='steps-row__arrow' aria-hidden='true' />}
                </Fragment>
            ))}
        </div>
    );
}

function StatTile({ icon: Icon, tone, value, label }) {
    return (
        <div className='stat-tile'>
            <span className='ui-icon-tile' data-tone={tone}><Icon size={16} aria-hidden='true' /></span>
            <b className='mono stat-tile__value'>{value}</b>
            <span className='stat-tile__label'>{label}</span>
        </div>
    );
}

export default function ServicePage() {
    const router = useRouter();
    const { code } = useParams();
    const [svc, setSvc] = useState(null);
    const [error, setError] = useState(null);
    const [consentOpen, setConsentOpen] = useState(false);
    const [acting, setActing] = useState(null);
    const [copied, setCopied] = useState(false);
    // Order description (part of the deal terms) and links to materials (to the log, not to the terms)
    const [brief, setBrief] = useState('');   // required: without a description the executor cannot assess the order
    const [briefTouched, setBriefTouched] = useState(false);
    const [materials, setMaterials] = useState([]);
    const [criteria, setCriteria] = useState(['']);   // the client writes the acceptance criteria - at least one
    const [criteriaTouched, setCriteriaTouched] = useState(false);
    const [file, setFile] = useState(null);   // The client's PDF (their spec): { id, name, size, sha256 } after upload
    const { me } = useMe();

    const load = useCallback(async () => {
        if (!code) return;
        try {
            const r = await fetch(`${API_URL}/api/services/${encodeURIComponent(code)}`, { headers: HEADERS() });
            if (!r.ok) {
                const data = await r.json().catch(() => ({}));
                setError(typeof data.detail === 'string' ? data.detail : 'generic');
                return;
            }
            setSvc(await r.json());
        } catch {
            setError('generic');
        }
    }, [code]);
    useEffect(() => { load(); }, [load]);

    if (error) {
        return (
            <div className='page'>
                <EmptyState icon={Store} title={t('service.notFound')}>
                    {error === 'service_not_found' ? t('service.notFoundText') : t('common.errorGeneric')}
                </EmptyState>
            </div>
        );
    }
    if (!svc) return <div className='page'><SkeletonCard lines={6} /></div>;

    // Terms in the same form they will have in the order deal (the deal's "Terms" tab)
    const asDeal = {
        ...svc,
        id: null,
        is_service_card: true,
        attachment_send_url: `/api/services/${encodeURIComponent(svc.code)}/attachment/send`,
        created_by: 'executor',
        addressed: false,
        fee_on_top: true,
        executor: svc.owner,
        customer: null,
    };

    const order = async (_action, body) => {
        setActing('request');
        try {
            const r = await fetch(`${API_URL}/api/services/${encodeURIComponent(svc.code)}/order`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...HEADERS() },
                body: JSON.stringify({
                    ...body,
                    brief: brief.trim(),
                    criteria: criteria.map((c) => c.trim()).filter(Boolean),
                    materials: materials.map((m) => ({ label: m.label.trim(), value: m.value.trim() })).filter((m) => m.value),
                    attachment_id: file ? file.id : null,
                }),
            });
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(errorMessage(data.detail));
            haptic.notify('success');
            setConsentOpen(false);
            router.push(`/deals/${data.deal_id}`);
            return true;
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message || t('common.errorGeneric'));
            load();
            return false;
        } finally {
            setActing(null);
        }
    };

    const setStatus = async (status) => {
        if (status === 'closed' && !(await confirmDialog(t('service.confirmClose')))) return;
        setActing(status);
        try {
            const r = await fetch(`${API_URL}/api/services/${svc.id}/status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...HEADERS() },
                body: JSON.stringify({ status }),
            });
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(errorMessage(data.detail));
            haptic.notify('success');
            await load();
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message || t('common.errorGeneric'));
        } finally {
            setActing(null);
        }
    };

    const share = () => openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(svc.link)}&text=${encodeURIComponent(
        t('service.shareText', { title: svc.title }))}`);
    const copy = async () => {
        if (await copyText(svc.link)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };

    const problemText = svc.order_problem && (hasT(`errors.${svc.order_problem}`) ? t(`errors.${svc.order_problem}`)
        : t('common.errorGeneric'));
    const counts = svc.counts;
    const criteriaOk = criteria.some((c) => c.trim()) && !criteria.some(hasLink);

    return (
        <div className='page'>
            <header className='deal-head'>
                <div className='row-between'>
                    <span className='caps'>{t('service.label')}</span>
                    <ServiceStatus status={svc.status} />
                </div>
                <h1 className='deal-title'>{svc.title}</h1>
                <div className='row' style={{ gap: 10, alignItems: 'center' }}>
                    <Avatar user={svc.owner} size={28} />
                    <span className='deal-parties-line'>
                        {t('deal.executor')} <span className='deal-party-name'>{personName(svc.owner)}</span>
                        {svc.is_owner && <span className='muted'> ({t('deal.you')})</span>}
                    </span>
                </div>
            </header>

            <Card variant='hero' className='fx-rise'>
                <div className='stack' style={{ gap: 6 }}>
                    <span className='muted' style={{ fontSize: 14 }}>{svc.is_owner ? t('deal.youReceive') : t('deal.youPay')}</span>
                    <Amount value={svc.is_owner ? svc.payout_amount : svc.amount} size='lg' />
                    <span className='ui-hint'>
                        {svc.is_owner
                            ? t('service.heroOwner', { amount: svc.amount, fee: svc.fee_amount })
                            : t('service.heroClient', { payout: svc.payout_amount, fee: svc.fee_amount })}
                        {' · '}{t('deal.moneyTermValue', { days: svc.work_days })}
                    </span>
                </div>
            </Card>

            {svc.is_owner && counts && (
                <Card className='fx-rise' style={{ '--i': 1 }}>
                    <div className='stack' style={{ gap: 12 }}>
                        <SectionHead icon={Inbox} tone='amber' title={t('service.ordersTitle')} />
                        <div className='stat-tiles'>
                            <StatTile icon={Hourglass} tone={counts.pending ? 'amber' : 'neutral'} value={counts.pending}
                                label={t('service.countPending')} />
                            <StatTile icon={Hammer} tone='indigo' label={t('service.countBusy')}
                                value={svc.capacity ? `${counts.busy}/${svc.capacity}` : counts.busy} />
                            <StatTile icon={CircleCheck} tone='green' value={counts.completed} label={t('service.countCompleted')} />
                        </div>
                        <span className='ui-hint'>{t('service.ordersHint')}</span>
                        <Button variant='link' size='sm' icon={ArrowRight} href='/deals'>{t('service.toDeals')}</Button>
                    </div>
                </Card>
            )}

            {!svc.is_owner && (
                <Card className='fx-rise' style={{ '--i': 1 }}>
                    <div className='stack' style={{ gap: 14 }}>
                        <SectionHead icon={Route} tone='neutral' title={t('service.howTitle')} aside={(
                            <HelpTip title={t('service.howTitle')}>
                                <ol className='prohibited-list'>{tl('service.how').map((x, i) => <li key={i}>{x}</li>)}</ol>
                            </HelpTip>
                        )} />
                        <OrderFlow />
                    </div>
                </Card>
            )}

            <Card className='fx-rise' style={{ '--i': 2 }}>
                <TermsTab deal={asDeal} />
            </Card>

            {svc.is_owner && (
                <Card className='fx-rise' style={{ '--i': 3 }}>
                    <div className='stack' style={{ gap: 10 }}>
                        <SectionHead icon={Settings2} tone='neutral' title={t('service.manageTitle')} />
                        {svc.outdated && svc.status !== 'closed' && <span className='ui-error'>{t('service.outdatedOwner')}</span>}
                        {svc.status === 'active' && (
                            <Button variant='secondary' block icon={Pause} loading={acting === 'paused'} onClick={() => setStatus('paused')}>
                                {t('service.pause')}</Button>
                        )}
                        {svc.status === 'paused' && (
                            <Button variant='secondary' block icon={Play} loading={acting === 'active'} onClick={() => setStatus('active')}>
                                {t('service.resume')}</Button>
                        )}
                        <Button variant='secondary' block icon={CopyPlus} href={`/createdeal/service?from=${encodeURIComponent(svc.code)}`}>
                            {t('service.similar')}</Button>
                        {svc.status !== 'closed' && (
                            <Button variant='danger' block icon={XIcon} loading={acting === 'closed'} onClick={() => setStatus('closed')}>
                                {t('service.close')}</Button>
                        )}
                        <span className='ui-hint'>{t('service.manageHint')}</span>
                    </div>
                </Card>
            )}

            <StickyBar>
                {svc.is_owner ? (
                    svc.status === 'closed' ? (
                        <span className='ui-hint' style={{ textAlign: 'center' }}>{t('service.closedOwner')}</span>
                    ) : (
                        <div className='action-bar__row has-more' style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)' }}>
                            <Button size='lg' block icon={Send} onClick={share}>{t('service.share')}</Button>
                            <Button size='lg' variant='secondary' block icon={copied ? Check : Copy} onClick={copy}
                                aria-label={t('deal.a.copyLink')}>{copied ? t('deal.a.linkCopied') : t('common.copy')}</Button>
                        </div>
                    )
                ) : svc.my_pending_deal_id ? (
                    <>
                        <Button size='lg' block icon={ArrowRight} href={`/deals/${svc.my_pending_deal_id}`}>{t('service.openMyOrder')}</Button>
                        <span className='ui-hint' style={{ textAlign: 'center' }}>{t('service.pendingHint')}</span>
                    </>
                ) : (
                    <>
                        <Button size='lg' block icon={ShoppingBag} disabled={Boolean(svc.order_problem)}
                            onClick={() => { haptic.select(); setConsentOpen(true); }}>
                            {t('service.order', { amount: svc.amount })}</Button>
                        {problemText && <span className='ui-hint' style={{ textAlign: 'center' }}>{problemText}</span>}
                    </>
                )}
            </StickyBar>

            {!svc.is_owner && (
                <ConsentSheet deal={asDeal} action='request' open={consentOpen} onClose={() => setConsentOpen(false)}
                    doAction={order} acting={acting} blocked={hasLink(brief) || !brief.trim() || !criteriaOk}>
                    <div className='stack' style={{ gap: 8 }}>
                        <Field multiline rows={4} label={t('service.briefLabel')} placeholder={t('service.briefPlaceholder')}
                            value={brief} maxLength={2000} counter hint={t('service.briefHint')}
                            error={hasLink(brief) ? t('service.briefLinkError') : briefTouched && !brief.trim() ? t('service.briefRequired') : null}
                            onBlur={() => setBriefTouched(true)}
                            onChange={(e) => setBrief(e.target.value)} />
                    </div>
                    <div className='stack' style={{ gap: 6 }} onBlur={() => setCriteriaTouched(true)}>
                        <span className='ui-label'>{t('service.criteriaLabel')}</span>
                        <span className='ui-hint'>{t('service.criteriaHint')}</span>
                        <ListEditor items={criteria} onChange={setCriteria} min={1} maxLength={500}
                            placeholderFirst={t('service.criterionPlaceholder')} placeholderMore={t('create.criterionMore')}
                            addLabel={t('create.addCriterion')} removeLabel={t('create.removeCriterion')} checkLinks />
                        {criteriaTouched && !criteria.some((c) => c.trim()) && (
                            <span className='ui-error'>{t('service.criteriaRequired')}</span>)}
                    </div>
                    {me?.files_enabled && (
                        <div className='stack' style={{ gap: 6 }}>
                            <span className='ui-label'>{t('service.fileLabel')}</span>
                            <span className='ui-hint'>{t('service.fileHint')}</span>
                            <AttachmentPicker value={file} onChange={setFile} maxMb={me.max_file_mb || 20} />
                        </div>
                    )}
                    <div className='stack' style={{ gap: 6 }}>
                        <span className='ui-label'>{t('service.materialsLabel')}</span>
                        <span className='ui-hint'>{t('service.materialsHint')}</span>
                        <LinksEditor value={materials} onChange={setMaterials} max={10} />
                    </div>
                </ConsentSheet>
            )}
        </div>
    );
}
