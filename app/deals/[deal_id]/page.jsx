'use client';
// Deal page. Top to bottom: header -> main card (amount, deadline) -> stage bar ->
// "What's next" -> tabs (Terms / Delivery / History) -> buttons at the bottom. Forms are sheets.
// What to show for a status and role - app/deal/flow.js; loading and actions - app/deal/useDeal.js.
import { Suspense, useState } from 'react';
import { useParams } from 'next/navigation';
import { SearchX } from 'lucide-react';
import { useDeal } from '@/app/deal/useDeal';
import { dealActions, OPEN_STATUSES } from '@/app/deal/flow';
import DealHeader from '@/app/deal/DealHeader';
import DealHero from '@/app/deal/DealHero';
import DealProgress from '@/app/deal/DealProgress';
import Celebrate from '../../deal/Celebrate';
import NextStepCard from '@/app/deal/NextStepCard';
import AntiFraud from '@/app/deal/AntiFraud';
import DealTabs from '@/app/deal/DealTabs';
import ActionBar from '@/app/deal/ActionBar';
import DevTimeMachine from '@/app/deal/DevTimeMachine';
import DealSkeleton from '@/app/deal/DealSkeleton';
import FormSheet from '@/app/deal/sheets/FormSheet';
import ConsentSheet from '@/app/deal/sheets/ConsentSheet';
import DepositSheet from '@/app/deal/sheets/DepositSheet';
import SubmitWorkSheet from '@/app/deal/sheets/SubmitWorkSheet';
import StatementSheet from '@/app/deal/sheets/StatementSheet';
import { AssignSheet, DecisionSheet, QuestionSheet } from '@/app/deal/sheets/ArbiterSheets';
import EmptyState from '@/app/ui/EmptyState';
import Button from '@/app/ui/Button';
import { useNow } from '@/app/lib/format';
import { confirmDialog, copyText, haptic, openTelegramLink } from '@/app/lib/telegram';
import { t } from '@/app/i18n';


function DealContent() {
    const { deal_id: dealId } = useParams();
    const { deal, loading, error, acting, doAction, refetch, devFund, devShift } = useDeal(dealId);
    const now = useNow();
    const [sheet, setSheet] = useState(null);   // { kind, action?, form? }
    const [copied, setCopied] = useState(false);
    const closeSheet = () => setSheet(null);

    if (loading && !deal) return <DealSkeleton />;
    if (!deal) {
        const forbidden = error?.status === 403;
        return (
            <div className='page'>
                <EmptyState icon={SearchX}
                    title={forbidden ? t('deal.notAvailable') : error?.status === 404 ? t('deal.notFound') : t('deal.loadError')}
                    action={!forbidden && error?.status !== 404 && <Button variant='secondary' onClick={refetch}>{t('common.retry')}</Button>}>
                    {forbidden ? (error?.code === 'deal_addressed' ? t('errors.deal_addressed') : t('deal.notAvailableText')) : error?.message}
                </EmptyState>
            </div>
        );
    }

    const actions = dealActions(deal, now);
    if (copied && actions.secondary?.kind === 'copy') actions.secondary = { ...actions.secondary, label: t('deal.a.linkCopied') };

    const run = async (a) => {
        switch (a.kind) {
            case 'action':
                if (a.confirm && !(await confirmDialog(a.confirm))) return;
                await doAction(a.action, a.body || {});
                return;
            case 'share':
                openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(deal.share_link)}&text=${encodeURIComponent(t('share.text'))}`);
                return;
            case 'copy':
                if (await copyText(deal.share_link)) {
                    haptic.notify('success');
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                }
                return;
            case 'devFund':
                await devFund();
                return;
            default:
                setSheet({ kind: a.kind, action: a.action, form: a.form });
        }
    };

    const sheetProps = { deal, onClose: closeSheet, doAction, acting };
    const showDev = deal.role !== 'visitor' && OPEN_STATUSES.has(deal.status);

    return (
        <div className='page deal-page' data-has-actions={Boolean(actions.primary || actions.secondary || actions.more.length)}>
            <DealHeader deal={deal} />
            <DealHero deal={deal} now={now} />
            <DealProgress deal={deal} />
            <AntiFraud deal={deal} />
            <NextStepCard deal={deal} now={now} />
            <Celebrate deal={deal} />
            <DealTabs deal={deal} />
            {showDev && <DevTimeMachine onShift={devShift} />}

            <ActionBar actions={actions} onRun={run} busy={acting} />

            <FormSheet form={sheet?.kind === 'form' ? sheet.form : null} open={sheet?.kind === 'form'} {...sheetProps} />
            <ConsentSheet action={sheet?.action} open={sheet?.kind === 'consent'} {...sheetProps} />
            {deal.role === 'customer' && <DepositSheet open={sheet?.kind === 'deposit'} {...sheetProps} />}
            {deal.role === 'executor' && <SubmitWorkSheet open={sheet?.kind === 'submit'} {...sheetProps} />}
            {deal.dispute && <StatementSheet open={sheet?.kind === 'statement'} {...sheetProps} />}
            {deal.role === 'arbiter' && (
                <>
                    <QuestionSheet open={sheet?.kind === 'question'} {...sheetProps} />
                    <AssignSheet open={sheet?.kind === 'assign'} {...sheetProps} />
                    <DecisionSheet open={sheet?.kind === 'decision'} {...sheetProps} />
                </>
            )}
        </div>
    );
}

export default function DealPage() {
    return (
        <Suspense fallback={<DealSkeleton />}>
            <DealContent />
        </Suspense>
    );
}
