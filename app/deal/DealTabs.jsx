'use client'
// Tabs: Terms (the contract) - Delivery (what the executor delivered) - History (3 latest events + "show all" in a sheet).
// The default tab depends on context: under review for the customer - "Delivery", otherwise - "Terms".
import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import Tabs from '../ui/Tabs';
import Sheet from '../ui/Sheet';
import HelpTip from '../ui/HelpTip';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import AnimatedEmoji from '../ui/AnimatedEmoji';
import Timeline from './Timeline';
import WorkView from './WorkView';
import { submissions } from './flow';
import { formatDateShort, formatDay } from '../lib/format';
import { copyText, haptic, openExternalLink } from '../lib/telegram';
import Attachment from './Attachment';
import SafeValue from '../ui/SafeValue';
import { shortAddress } from '../wallet/WalletCard';
import { lifelineLink } from '../lib/official';
import { t } from '../i18n';
import { Package } from 'lucide-react';

const HISTORY_PREVIEW = 3;

function Section({ title, aside, children }) {
    return (
        <div className='terms-section'>
            <div className='row-between'>
                <span className='caps'>{title}</span>
                {aside}
            </div>
            {children}
        </div>
    );
}

function Fingerprint({ hash }) {
    const [copied, setCopied] = useState(false);
    if (!hash) return null;
    const copy = async () => {
        if (await copyText(hash)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };
    return (
        <Section title={t('deal.fingerprint')} aside={(
            <HelpTip title={t('deal.fingerprintHelpTitle')}>
                <p>{t('deal.fingerprintHelp1')}</p>
                <p>{t('deal.fingerprintHelp2')}</p>
            </HelpTip>
        )}>
            <button type='button' className='fingerprint' onClick={copy} aria-label={t('common.copy')}>
                <span className='mono'>{hash.slice(0, 12)}…{hash.slice(-12)}</span>
                {copied ? <Check size={15} aria-hidden='true' /> : <Copy size={15} aria-hidden='true' />}
            </button>
        </Section>
    );
}

// OPS-06 emergency exit: the deal smart contract address and the emergency deadline - in case AmberShell disappears.
// The emergency refund page lives outside our infrastructure (amber-emergency/index.html, NEXT_PUBLIC_LIFELINE_URL,
// the link is built in lib/official.js).

function EmergencySection({ deal }) {
    const [copied, setCopied] = useState(false);
    if (!deal.escrow_address || !deal.emergency_at) return null;
    const copy = async () => {
        if (await copyText(deal.escrow_address)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };
    const link = lifelineLink(deal.escrow_address);
    return (
        <Section title={t('deal.lifeline.title')} aside={(
            <HelpTip title={t('deal.lifeline.helpTitle')}>
                <p>{t('deal.lifeline.help1')}</p>
                <p>{t('deal.lifeline.help2')}</p>
                <p>{t('deal.lifeline.help3')}</p>
            </HelpTip>
        )}>
            <div className='money-table'>
                <div><span>{t('deal.lifeline.deadline')}</span><span>{formatDateShort(deal.emergency_at)}</span></div>
            </div>
            <button type='button' className='fingerprint' onClick={copy} aria-label={t('common.copy')}>
                <span className='mono'>{deal.escrow_address.slice(0, 14)}…{deal.escrow_address.slice(-10)}</span>
                {copied ? <Check size={15} aria-hidden='true' /> : <Copy size={15} aria-hidden='true' />}
            </button>
            <div className='lifeline-row'>
                <AnimatedEmoji name='lifebuoy' size={48} />
                <span className='ui-hint'>{t('deal.lifeline.hint')}</span>
            </div>
            {link && (
                <a className='ui-link' href={link}
                    onClick={(e) => { e.preventDefault(); openExternalLink(link); }}>{t('deal.lifeline.open')}</a>
            )}
        </Section>
    );
}

// Exported for the service-by-link card (services/[code]): the same terms that will later be in the order deal
export function TermsTab({ deal }) {
    const criteria = deal.acceptance_criteria || [];
    const fields = deal.delivery_fields || [];
    const pct = deal.fee_bps / 100;
    const service = Boolean(deal.service || deal.is_service_card);   // a service order or a service card
    return (
        <div className='tab-panel'>
            {deal.description && (
                <Section title={t('deal.description')}>
                    <p className='terms-text pre-wrap'>{deal.description}</p>
                </Section>
            )}
            {deal.customer_brief && (
                // Service by link: the client's order description - part of the terms (in the fingerprint, format v6)
                <Section title={t('deal.customerBrief')}>
                    <p className='terms-text pre-wrap'>{deal.customer_brief}</p>
                </Section>
            )}
            {deal.customer_attachment && (
                // The PDF the client attached to the order (their spec) - part of the terms (format v7)
                <Section title={t('deal.customerAttachment')}>
                    <Attachment deal={deal} file={deal.customer_attachment}
                        sendUrl={`/api/deals/${deal.id}/customer_attachment/send`} />
                </Section>
            )}
            {deal.customer_materials?.length > 0 && (
                <Section title={t('deal.customerMaterials')}>
                    <ul className='num-list num-list--dots'>
                        {deal.customer_materials.map((m, i) => (
                            <li key={i}><span className='num-list__n'>•</span>
                                <span className='stack' style={{ gap: 2, minWidth: 0 }}>
                                    {m.label && <span className='muted' style={{ fontSize: 13 }}>{m.label}</span>}
                                    <SafeValue value={m.value} />
                                </span>
                            </li>
                        ))}
                    </ul>
                    <span className='ui-hint'>{t('deal.customerMaterialsHint')}</span>
                </Section>
            )}
            {deal.attachment && (
                // For a service the executor's PDF is "About the service" (a detailed description), not a spec
                <Section title={service ? t('deal.aboutServiceTitle') : t('deal.attachmentTitle')}>
                    <Attachment deal={deal} />
                </Section>
            )}
            {criteria.length > 0 && (
                <Section title={service ? t('deal.criteriaByClient') : t('deal.criteria')}>
                    <ol className='num-list'>
                        {criteria.map((c, i) => (
                            <li key={i}><span className='mono num-list__n'>{String(i + 1).padStart(2, '0')}</span><span>{c}</span></li>
                        ))}
                    </ol>
                </Section>
            )}
            {fields.length > 0 && (
                <Section title={t('deal.deliveryForm')}>
                    <ul className='num-list num-list--dots'>
                        <li><span className='num-list__n'>•</span><span>{t('deal.deliveryDescription')}</span></li>
                        {fields.map((f, i) => <li key={i}><span className='num-list__n'>•</span><span>{f}</span></li>)}
                    </ul>
                </Section>
            )}
            <Section title={t('deal.money')}>
                <div className='money-table'>
                    {deal.fee_on_top ? (
                        // MON-01 (contract v3): the executor receives exactly the amount, the fee is on top, the customer deposits the total
                        <>
                            <div><span>{t('deal.moneyPayout')}</span><span className='mono'>{deal.payout_amount} USDT</span></div>
                            <div><span>{t('deal.moneyFeeOnTop', { pct })}</span><span className='mono'>{deal.fee_amount} USDT</span></div>
                            <div className='is-total'><span>{t('deal.moneyDeposit')}</span><span className='mono'>{deal.amount} USDT</span></div>
                        </>
                    ) : (
                        <>
                            <div><span>{t('deal.moneyAmount')}</span><span className='mono'>{deal.amount} USDT</span></div>
                            <div><span>{t('deal.moneyFee', { pct })}</span><span className='mono'>{deal.fee_amount} USDT</span></div>
                            <div className='is-total'><span>{t('deal.moneyPayout')}</span><span className='mono'>{deal.payout_amount} USDT</span></div>
                        </>
                    )}
                    {deal.work_days && (
                        <div><span>{t('deal.moneyTerm')}</span><span>{t('deal.moneyTermValue', { days: deal.work_days })}</span></div>
                    )}
                    {/* Addresses recorded in the escrow on "Accept": the money can only go here (and the fee) */}
                    {deal.executor_wallet && (
                        <div><span>{t('deal.f.payoutTo')}</span><span className='mono'>{shortAddress(deal.executor_wallet)}</span></div>
                    )}
                    {deal.customer_wallet && (
                        <div><span>{t('deal.f.refundTo')}</span><span className='mono'>{shortAddress(deal.customer_wallet)}</span></div>
                    )}
                </div>
                <span className='ui-hint'>{t(deal.fee_on_top ? 'deal.refundNoteOnTop' : 'deal.refundNote')}</span>
            </Section>
            <EmergencySection deal={deal} />
            <Fingerprint hash={deal.terms_hash} />
            <span className='ui-hint'>
                {t('deal.createdOn', { date: formatDay(deal.created_at) })} · {service ? t('deal.termsByService')
                    : deal.created_by === 'executor' ? t('deal.termsByExecutor') : t('deal.termsByCustomer')}
            </span>
        </div>
    );
}

function DeliveryTab({ deal }) {
    const list = submissions(deal);
    if (!list.length) {
        return (
            <div className='tab-panel'>
                <EmptyState icon={Package} title={t('deal.noSubmission')}>{t('deal.noSubmissionText')}</EmptyState>
            </div>
        );
    }
    const last = list[list.length - 1];
    return (
        <div className='tab-panel'>
            <div className='row-between'>
                <span className='caps'>{t('deal.submittedOn', { date: formatDateShort(last.at) })}</span>
                {list.length > 1 && <span className='mono muted' style={{ fontSize: 12 }}>{t('deal.submissionN', { n: list.length, total: list.length })}</span>}
            </div>
            <WorkView work={last.details.work} />
        </div>
    );
}

function HistoryTab({ deal }) {
    const [open, setOpen] = useState(false);
    const events = deal.events || [];
    return (
        <div className='tab-panel'>
            <Timeline events={events.slice(-HISTORY_PREVIEW)} />
            {events.length > HISTORY_PREVIEW && (
                <Button variant='secondary' block onClick={() => setOpen(true)}>{t('deal.showAll', { n: events.length })}</Button>
            )}
            <Sheet open={open} onClose={() => setOpen(false)} title={t('deal.history')}>
                <Timeline events={events} />
            </Sheet>
        </div>
    );
}

export default function DealTabs({ deal }) {
    const visitor = deal.role === 'visitor';
    const hasWork = submissions(deal).length > 0;
    const [tab, setTab] = useState(deal.status === 'submitted' && deal.role === 'customer' && hasWork ? 'delivery' : 'terms');

    // A stranger (before responding) sees only the terms: the backend does not give them the log
    const items = visitor
        ? [{ value: 'terms', label: t('deal.tabTerms') }]
        : [
            { value: 'terms', label: t('deal.tabTerms') },
            { value: 'delivery', label: t('deal.tabDelivery'), count: hasWork ? submissions(deal).length : undefined },
            { value: 'history', label: t('deal.tabHistory'), count: (deal.events || []).length },
        ];

    return (
        <section className='deal-tabs'>
            {items.length > 1 && <Tabs label={t('deal.tabTerms')} items={items} value={tab} onChange={setTab} />}
            {tab === 'terms' && <TermsTab deal={deal} />}
            {tab === 'delivery' && <DeliveryTab deal={deal} />}
            {tab === 'history' && <HistoryTab deal={deal} />}
        </section>
    );
}
