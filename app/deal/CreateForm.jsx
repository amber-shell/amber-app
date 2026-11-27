'use client'
// Terms form: creating a deal (mode='deal', /createdeal/new) and a service by link (mode='service', /createdeal/service).
// The deal card = the contract: what to do, acceptance criteria, delivery form, amount and deadline.
// A service has no criteria: the client writes them when ordering; the service PDF is "About the service", not a spec.
// Checks mirror the backend (schemas.DealCreate / ServiceCreate); the backend has the final say.
// GROW-01: in a deal "Who are you" - customer or executor ("invoice"). A service is always from the executor:
// describe once -> a link for a channel -> each client creates their own deal. ?from=<code> - "Create similar"
// (a service cannot be edited): the form is filled with the data of a closed/old service.
// Each card has a header with an icon (SectionHead), hints - one line,
// the amount total is large + a fee line, calculation details - under "Details"; cards appear one after another.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, Copy, Send, Check, Wallet, X as XIcon, Users, PenLine, FileText, ListChecks,
    ClipboardCheck, Coins, Gauge, UserRound, CopyPlus, Percent } from 'lucide-react';
import Field from '../ui/Field';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Sheet from '../ui/Sheet';
import Amount from '../ui/Amount';
import More from '../ui/More';
import SectionHead from '../ui/SectionHead';
import { InfoRow, InfoRows } from '../ui/InfoRows';
import Tabs from '../ui/Tabs';
import StickyBar from '../ui/StickyBar';
import { getTelegramInitData } from '../utils/telegram';
import { alertDialog, copyText, haptic, openTelegramLink } from '../lib/telegram';
import { markReplace } from '../shell/navStack';
import { errorMessage } from './useDeal';
import { useWallet } from '../wallet/WalletProvider';
import { personName } from '../lib/format';
import { hasLink } from '../lib/links';
import { useMe } from '../providers/MeProvider';
import AttachmentPicker from './AttachmentPicker';
import ListEditor from './ListEditor';
import AnimatedEmoji, { preloadEmoji } from '../ui/AnimatedEmoji';
import { t, tl } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
// Must match FEE_BPS on the backend (100 = 1%). Used here only for the amount preview.
const FEE_BPS = 100;
// MON-01 (contract v3): the executor amount is entered - a whole number of USDT only; the 1 % fee on top, always exact
const AMOUNT_RE = /^\d+$/;
const HEADERS = () => ({ 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' });

// Preview in integer minimal units (like the backend, app/money.py): the executor receives exactly what was entered,
// the customer deposits amount + fee. 37 -> fee 0.37 -> deposit 37.37.
function payoutPreview(amount) {
    if (!AMOUNT_RE.test(amount) || Number(amount) <= 0) return null;
    const units = BigInt(amount) * BigInt(1000000);
    const fee = (units * BigInt(FEE_BPS)) / BigInt(10000);
    const fmt = (u) => {
        const s = u.toString().padStart(7, '0');
        const f = s.slice(-6).replace(/0+$/, '');
        return f ? `${s.slice(0, -6)}.${f}` : s.slice(0, -6);
    };
    return { fee: fmt(fee), payout: fmt(units), deposit: fmt(units + fee) };
}

function queryParam(name) {
    try { return new URLSearchParams(window.location.search).get(name); } catch { return null; }
}

export default function CreateForm({ mode = 'deal' }) {
    const service = mode === 'service';
    const router = useRouter();
    const [roleChoice, setRole] = useState('customer');   // who creates the deal: customer | executor
    const role = service ? 'executor' : roleChoice;
    // Addressed deal: ?invite=<code> from the "Deal with me" link - the other party is known immediately
    const [invite, setInvite] = useState(null);      // { code, inviter, isMe } | { code, error }
    const wallet = useWallet();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [criteria, setCriteria] = useState(['']);
    const [fields, setFields] = useState([]);
    const [amount, setAmount] = useState('');
    const [days, setDays] = useState('');
    const [capacity, setCapacity] = useState('');    // service: how many orders in progress at once (empty - unlimited)
    const [copiedFrom, setCopiedFrom] = useState(null);   // service: "Create similar" - the original's title
    useEffect(() => {
        if (service) {
            const from = queryParam('from');
            if (!from) return;
            (async () => {
                try {
                    const r = await fetch(`${API_URL}/api/services/${encodeURIComponent(from)}`, { headers: HEADERS() });
                    if (!r.ok) return;
                    const s = await r.json();
                    setTitle(s.title || '');
                    setDescription(s.description || '');
                    setFields(s.delivery_fields || []);
                    setAmount(String(s.payout_amount || '').split('.')[0]);
                    setDays(String(s.work_days || ''));
                    setCapacity(s.capacity ? String(s.capacity) : '');
                    setCopiedFrom({ title: s.title, hadFile: Boolean(s.attachment) });
                } catch { /* without prefill - an empty form */ }
            })();
            return;
        }
        const code = queryParam('invite');
        if (!code) return;
        (async () => {
            try {
                const r = await fetch(`${API_URL}/api/invite/${encodeURIComponent(code)}`, { headers: HEADERS() });
                if (!r.ok) throw new Error();
                const data = await r.json();
                setInvite({ code, inviter: data.inviter, isMe: data.is_me });
            } catch {
                setInvite({ code, error: true });
            }
        })();
    }, [service]);
    const addressed = Boolean(invite?.inviter && !invite.isMe);
    // Wallet right away: for an addressed deal ("Accepted" happens without the creator) and a service (the executor
    // confirms orders)
    const needWallet = (addressed || service) && wallet.loaded && !wallet.address;
    const [touched, setTouched] = useState({});
    const [attachment, setAttachment] = useState(null);   // Spec as a file: { id, name, size, sha256 } after upload
    const [prohibitedAck, setProhibitedAck] = useState(false);   // LEG-03: "the deal is not on the prohibited list"
    const [prohibitedOpen, setProhibitedOpen] = useState(false);
    const { me } = useMe();
    const [sending, setSending] = useState(false);
    const [created, setCreated] = useState(null);   // deal: { id, number, share_link }; service: { id, code, link }
    const [copied, setCopied] = useState(false);
    // The "created" sheet shows the hatching chick - warm it up while the form is being filled
    useEffect(() => { preloadEmoji('chick'); }, []);

    const amountClean = amount.trim().replace(',', '.');
    const preview = payoutPreview(amountClean);
    // SEC-03: pilot amount limits (the server checks itself; here - so the person sees them in advance)
    const limits = me?.limits;
    const amountOut = Boolean(preview && limits) && (Number(amountClean) < Number(limits.min_amount)
        || Number(amountClean) > Number(limits.max_amount));
    const daysNum = Number(days);
    const daysOk = Number.isInteger(daysNum) && daysNum >= 1 && daysNum <= 365;
    const capacityNum = capacity ? Number(capacity) : null;
    const capacityOk = capacityNum === null || (capacityNum >= 1 && capacityNum <= 100);
    const cleanCriteria = criteria.map((c) => c.trim()).filter(Boolean);
    // Ban on links: highlighted immediately, the server has the final say
    const linkInTerms = hasLink(title) || hasLink(description) || (!service && criteria.some(hasLink));
    const valid = title.trim().length >= 3 && (service || cleanCriteria.length > 0) && preview && !amountOut && daysOk
        && capacityOk && !needWallet && !linkInTerms && prohibitedAck;

    const submit = async () => {
        setTouched({ title: true, amount: true, days: true, criteria: true });
        if (!valid || sending) return;
        setSending(true);
        const terms = {
            title: title.trim(),
            description: description.trim() || null,
            ...(service ? {} : { acceptance_criteria: cleanCriteria }),   // for a service the client writes the criteria
            delivery_fields: fields.map((f) => f.trim()).filter(Boolean),
            amount: amountClean,                 // as a string: the backend accepts Decimal without precision loss
            work_days: daysNum,
            attachment_id: attachment ? attachment.id : null,
            prohibited_ack: prohibitedAck,
        };
        try {
            const r = await fetch(`${API_URL}${service ? '/api/services' : '/api/deals'}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...HEADERS() },
                body: JSON.stringify(service ? { ...terms, capacity: capacityNum }
                    : { ...terms, created_by: role, invite_code: addressed ? invite.code : null }),
            });
            if (!r.ok) {
                const data = await r.json().catch(() => ({}));
                throw new Error(errorMessage(data.detail));
            }
            haptic.notify('success');
            setCreated(await r.json());
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message || t('common.errorGeneric'));
        } finally {
            setSending(false);
        }
    };

    const link = created ? (service ? created.link : created.share_link) : '';
    const share = () => openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(
        service ? t('service.shareText', { title: title.trim() }) : t('share.text'))}`);
    const copy = async () => {
        if (await copyText(link)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };
    // The create screen is replaced by the deal/service: "Back" goes to where creation started, not to an empty form
    const openCreated = () => {
        markReplace();
        router.replace(service ? `/services/${created.code}` : `/deals/${created.id}`);
    };

    let n = 0;   // card sequence number for staggered appearance
    const rise = () => ({ className: 'fx-rise', style: { '--i': n++ } });

    return (
        <div className='page create-page'>
            <div className='stack' style={{ gap: 4 }}>
                <h1 className='page-title'>{service ? t('service.createTitle') : t('create.title')}</h1>
                <span className='muted' style={{ fontSize: 14, lineHeight: '20px' }}>
                    {service ? t('service.createSubtitle') : t('create.subtitle')}</span>
            </div>

            {copiedFrom && (
                <Card {...rise()}>
                    <div className='stack' style={{ gap: 8 }}>
                        <SectionHead icon={CopyPlus} tone='blue' title={t('service.copiedFrom', { title: copiedFrom.title })} />
                        <span className='ui-hint'>{copiedFrom.hadFile ? t('service.copiedFileHint') : t('service.copiedHint')}</span>
                    </div>
                </Card>
            )}

            {invite && (
                <Card {...rise()}>
                    <div className='stack' style={{ gap: 10 }}>
                        <SectionHead icon={UserRound} tone='indigo' title={t('create.addressedTitle')} aside={addressed && (
                            <button type='button' className='ui-btn ui-btn--link' onClick={() => setInvite(null)}
                                aria-label={t('create.addressedRemove')}>
                                <span className='ui-btn__label'><XIcon size={16} aria-hidden='true' /></span>
                            </button>
                        )} />
                        {invite.error ? <span className='ui-error'>{t('errors.invite_not_found')}</span>
                            : invite.isMe ? <span className='ui-error'>{t('errors.invite_self')}</span> : (
                                <>
                                    <b>{t('create.addressedWith', { name: personName(invite.inviter) })}</b>
                                    <span className='ui-hint'>{t('create.addressedHint', { name: personName(invite.inviter) })}</span>
                                </>
                            )}
                    </div>
                </Card>
            )}

            {needWallet && (
                <Card {...rise()}>
                    <div className='stack' style={{ gap: 10 }}>
                        <SectionHead icon={Wallet} tone='amber' title={t('wallet.none')} />
                        <span className='ui-hint'>{service ? t('service.walletHint') : t('create.addressedWallet')}</span>
                        <Button variant='secondary' block icon={Wallet} loading={wallet.status !== 'idle'} onClick={wallet.connect}>
                            {t('wallet.connect')}
                        </Button>
                    </div>
                </Card>
            )}

            {!service && (
                <Card {...rise()}>
                    <div className='stack' style={{ gap: 12 }}>
                        <SectionHead icon={Users} tone='neutral' title={t('create.roleTitle')} />
                        <Tabs label={t('create.roleTitle')} value={role} onChange={setRole} items={[
                            { value: 'customer', label: t('create.roleCustomer') },
                            { value: 'executor', label: t('create.roleExecutor') },
                        ]} />
                        <span className='ui-hint'>{role === 'executor' ? t('create.roleHintExecutor') : t('create.roleHintCustomer')}</span>
                    </div>
                </Card>
            )}

            <Card {...rise()}>
                <div className='stack' style={{ gap: 14 }}>
                    <SectionHead icon={PenLine} title={service ? t('service.whatTitle') : t('create.whatTitle')} />
                    <Field label={t('create.titleLabel')} placeholder={service ? t('service.titlePlaceholder') : t('create.titlePlaceholder')}
                        value={title} maxLength={255}
                        onChange={(e) => setTitle(e.target.value)} onBlur={() => setTouched((x) => ({ ...x, title: true }))}
                        error={hasLink(title) ? t('create.linkError') : touched.title && title.trim().length < 3 ? t('create.titleError') : null} />
                    <Field multiline rows={5} label={t('create.descLabel')} placeholder={t('create.descPlaceholder')}
                        value={description} maxLength={5000} counter hint={service ? t('service.descHint') : t('create.descHint')}
                        error={hasLink(description) ? t('create.linkError') : null}
                        onChange={(e) => setDescription(e.target.value)} />
                </div>
            </Card>

            {me?.files_enabled && (
                <Card {...rise()}>
                    <div className='stack' style={{ gap: 12 }}>
                        <SectionHead icon={FileText} tone='blue' title={service ? t('service.aboutTitle') : t('create.fileTitle')}
                            help={t('create.fileHelp')} helpTitle={t('create.fileHelpTitle')} />
                        <span className='ui-hint'>{service ? t('service.aboutHint') : t('create.fileHint')}</span>
                        <AttachmentPicker value={attachment} onChange={setAttachment} maxMb={me.max_file_mb || 20} />
                    </div>
                </Card>
            )}

            {service ? (
                <Card {...rise()}>
                    <div className='stack' style={{ gap: 8 }}>
                        <SectionHead icon={ListChecks} tone='green' title={t('create.criteriaTitle')} />
                        <span className='ui-hint'>{t('service.criteriaByClient')}</span>
                    </div>
                </Card>
            ) : (
            <Card {...rise()}>
                <div className='stack' style={{ gap: 12 }}>
                    <SectionHead icon={ListChecks} tone='green' title={t('create.criteriaTitle')}
                        help={t('create.criteriaHelp')} helpTitle={t('create.criteriaHelpTitle')} />
                    <ListEditor items={criteria} onChange={setCriteria} min={1} maxLength={500}
                        placeholderFirst={t('create.criterionPlaceholder')} placeholderMore={t('create.criterionMore')}
                        addLabel={t('create.addCriterion')} removeLabel={t('create.removeCriterion')} checkLinks />
                </div>
            </Card>
            )}

            <Card {...rise()}>
                <div className='stack' style={{ gap: 12 }}>
                    <SectionHead icon={ClipboardCheck} tone='teal' title={t('create.deliveryTitle')}
                        help={t('create.deliveryHelp')} helpTitle={t('create.deliveryHelpTitle')} />
                    <span className='ui-hint'>{role === 'executor' ? t('create.deliveryHintX')
                        : `${t('deal.deliveryDescription')} - ${t('deal.f.requiredByCustomer')}`}</span>
                    <ListEditor items={fields} onChange={setFields} min={0} maxLength={100}
                        placeholderFirst={service ? t('service.fieldPlaceholder') : t('create.fieldPlaceholder')}
                        placeholderMore={service ? t('service.fieldPlaceholder') : t('create.fieldPlaceholder')}
                        addLabel={t('create.addField')} removeLabel={t('create.removeField')} />
                </div>
            </Card>

            <Card {...rise()}>
                <div className='stack' style={{ gap: 14 }}>
                    <SectionHead icon={Coins} tone='gold' title={t('create.moneyTitle')} />
                    <div className='create-money'>
                        <div className='ui-field'>
                            <label className='ui-label' htmlFor='amount'>
                                {role === 'executor' ? t('create.amountLabelX') : t('create.amountLabel')}
                            </label>
                            <div className='amount-input'>
                                <input id='amount' className='ui-input mono amount-input__field' inputMode='numeric' autoComplete='off'
                                    placeholder={t('create.amountPlaceholder')} value={amount}
                                    onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
                                    onBlur={() => setTouched((x) => ({ ...x, amount: true }))}
                                    aria-invalid={(touched.amount && !preview) || amountOut ? 'true' : undefined} />
                                <span className='mono amount-input__unit'>USDT</span>
                            </div>
                            {touched.amount && !preview && <span className='ui-error'>{t('create.amountError')}</span>}
                            {amountOut && <span className='ui-error'>{t('create.amountRange', { min: limits.min_amount, max: limits.max_amount })}</span>}
                            {limits && !amountOut && <span className='ui-hint'>{t('create.amountRangeHint', { min: limits.min_amount, max: limits.max_amount })}</span>}
                        </div>
                        <Field label={t('create.daysLabel')} inputMode='numeric' className='ui-input mono' placeholder='14'
                            value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))}
                            onBlur={() => setTouched((x) => ({ ...x, days: true }))}
                            hint={service ? t('service.daysHint') : t('create.daysHint')}
                            error={touched.days && !daysOk ? t('create.daysError') : null} />
                    </div>
                    <div className='pay-total'>
                        <span className='muted'>{role === 'executor' ? t('create.customerPays') : t('create.youPay')}</span>
                        <Amount value={preview ? preview.deposit : '0'} size='lg' />
                    </div>
                    <InfoRows>
                        <InfoRow icon={Percent} label={t('create.feeRow', { pct: FEE_BPS / 100 })}>
                            <span className='mono'>{preview ? preview.fee : '0'} USDT</span>
                        </InfoRow>
                    </InfoRows>
                    <More label={t('create.howCounted')}>
                        <p>{t('create.feeLine', { pct: FEE_BPS / 100, fee: preview ? preview.fee : '0',
                            payout: preview ? preview.payout : '0' })}</p>
                        <p>{t('create.gasLine')}</p>
                    </More>
                </div>
            </Card>

            {service && (
                <Card {...rise()}>
                    <div className='stack' style={{ gap: 12 }}>
                        <SectionHead icon={Gauge} tone='indigo' title={t('service.capacityTitle')} help={t('service.capacityHelp')} />
                        <Field label={t('service.capacityLabel')} inputMode='numeric' className='ui-input mono'
                            placeholder={t('service.capacityPlaceholder')} value={capacity}
                            onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ''))}
                            hint={t('service.capacityHint')} error={capacityOk ? null : t('service.capacityError')} />
                        <span className='ui-hint'>{t('service.confirmNote')}</span>
                    </div>
                </Card>
            )}

            {/* LEG-03: the list of prohibited deals is shown on creation; without confirmation the server will not create the deal */}
            <Card {...rise()}>
                <div className='stack' style={{ gap: 12 }}>
                    <SectionHead icon={Ban} tone='red' title={t('prohibited.title')} />
                    <span className='ui-hint'>{t('prohibited.summary')}</span>
                    <button type='button' className='ui-btn ui-btn--link' style={{ alignSelf: 'flex-start' }}
                        onClick={() => { haptic.select(); setProhibitedOpen(true); }}>
                        <span className='ui-btn__label'>{t('prohibited.showList', { n: tl('prohibited.items').length })}</span>
                    </button>
                    <label className='ui-check'>
                        <input type='checkbox' checked={prohibitedAck}
                            onChange={(e) => { haptic.select(); setProhibitedAck(e.target.checked); }} />
                        <span>{t('prohibited.ack')}</span>
                    </label>
                </div>
            </Card>

            <Sheet open={prohibitedOpen} onClose={() => setProhibitedOpen(false)} title={t('prohibited.title')}>
                <div className='stack text-2' style={{ gap: 10, fontSize: 14, lineHeight: '21px' }}>
                    <p>{t('prohibited.intro')}</p>
                    <ol className='prohibited-list'>
                        {tl('prohibited.items').map((item, i) => <li key={i}>{item}</li>)}
                    </ol>
                    <p>{t('prohibited.consequence')}</p>
                </div>
            </Sheet>

            <StickyBar>
                <Button size='lg' block disabled={!valid} loading={sending} haptic='medium' onClick={submit}>
                    {service ? t('service.submit') : t('create.submit')}</Button>
                <span className='ui-hint' style={{ textAlign: 'center' }}>
                    {service ? t('service.lockedNote') : t('create.lockedNote')}</span>
            </StickyBar>

            <Sheet open={Boolean(created)} onClose={openCreated}
                title={service ? t('service.createdTitle') : t('create.createdTitle')} footer={created && (
                <>
                    <Button size='lg' block icon={Send} onClick={share}>{service ? t('service.share') : t('deal.a.share')}</Button>
                    <div className='action-bar__row has-more' style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
                        <Button variant='secondary' block icon={copied ? Check : Copy} onClick={copy}>
                            {copied ? t('deal.a.linkCopied') : t('deal.a.copyLink')}
                        </Button>
                        <Button variant='secondary' block onClick={openCreated}>
                            {service ? t('service.open') : t('create.open')}</Button>
                    </div>
                </>
            )}>
                {created && (
                    <div className='created-box'>
                        <AnimatedEmoji name='chick' size={88} />
                        {!service && <span className='mono muted'>{created.number}</span>}
                        <p className='text-2' style={{ fontSize: 15, lineHeight: '22px' }}>
                            {service ? t('service.createdText')
                                : created.addressed ? t('create.createdAddressed', { name: personName(invite?.inviter) })
                                    : role === 'executor' ? t('create.createdTextX') : t('create.createdText')}</p>
                    </div>
                )}
            </Sheet>
        </div>
    );
}
