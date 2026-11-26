'use client'
// UX-05 "Practice deal": the same screens and buttons as a real deal, but everything happens only on the phone: no
// money, no wallet, no server records, no messages to other people. First the choice "I am the customer / I am the
// executor", then the real deal page with a hint at the top; the other party is played by a practice character (engine -
// tutorial/engine.js). At the end - a summary, a note about disputes and the buttons "Create a real deal" / "Play the
// other side".
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
    Bell, BriefcaseBusiness, ChevronRight, CircleCheck, Fingerprint, GraduationCap, Lock, PartyPopper, Scale,
    ShieldCheck, ShoppingBag, Truck, Wallet, X,
} from 'lucide-react';
import DealHeader from '../deal/DealHeader';
import DealHero from '../deal/DealHero';
import DealProgress from '../deal/DealProgress';
import AntiFraud from '../deal/AntiFraud';
import NextStepCard from '../deal/NextStepCard';
import Celebrate from '../deal/Celebrate';
import DealTabs from '../deal/DealTabs';
import ActionBar from '../deal/ActionBar';
import FormSheet from '../deal/sheets/FormSheet';
import ConsentSheet from '../deal/sheets/ConsentSheet';
import SubmitWorkSheet from '../deal/sheets/SubmitWorkSheet';
import Sheet from '../ui/Sheet';
import Button from '../ui/Button';
import Memo from '../ui/Memo';
import Spinner from '../ui/Spinner';
import { InfoRow, InfoRows, SumHero } from '../ui/InfoRows';
import { useMe } from '../providers/MeProvider';
import { applyUser, botMove, coachKey, createDemoDeal, demoActions, stageOf, stepIndex } from './engine';
import { markTutorialDone } from './useTutorialPrefs';
import { markReplace } from '../shell/navStack';
import { officialLinks } from '../lib/official';
import { useNow } from '../lib/format';
import { confirmDialog, haptic } from '../lib/telegram';
import { t, tl } from '../i18n';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FINISH_AFTER_MS = 2600;   // first the celebration (Celebrate, 2.2 s), then the summary

// ------------------------------------------------------------------ role choice
function RoleCard({ icon: Icon, tone, title, text, onPick, i }) {
    return (
        <button type='button' className='choice-card fx-rise' style={{ '--i': i }} onClick={() => { haptic.select(); onPick(); }}>
            <span className='ui-icon-tile fx-pop' data-tone={tone} style={{ '--i': i }}><Icon size={20} aria-hidden='true' /></span>
            <span className='choice-card__body'>
                <span className='choice-card__title'>{title}</span>
                <span className='choice-card__text'>{text}</span>
            </span>
            <ChevronRight size={18} className='choice-card__chevron' aria-hidden='true' />
        </button>
    );
}

function RoleChoice({ onPick }) {
    return (
        <div className='page create-page'>
            <div className='tutorial-intro fx-rise'>
                <span className='ui-icon-tile tutorial-intro__icon fx-float' data-tone='amber'><GraduationCap size={28} aria-hidden='true' /></span>
                <h1 className='page-title' style={{ margin: 0 }}>{t('tutorial.title')}</h1>
                <span className='muted' style={{ fontSize: 15, lineHeight: '22px' }}>{t('tutorial.subtitle')}</span>
            </div>
            <div className='stack' style={{ gap: 12 }}>
                <RoleCard i={1} icon={ShoppingBag} tone='amber' title={t('tutorial.roleCustomer')} text={t('tutorial.roleCustomerText')}
                    onPick={() => onPick('customer')} />
                <RoleCard i={2} icon={BriefcaseBusiness} tone='indigo' title={t('tutorial.roleExecutor')} text={t('tutorial.roleExecutorText')}
                    onPick={() => onPick('executor')} />
            </div>
            <div className='fx-rise' style={{ '--i': 3 }}>
                <Memo icon={ShieldCheck} title={t('tutorial.safeTitle')}><span>{t('tutorial.safeText')}</span></Memo>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------ hint at the top
function CoachCard({ deal, msg, waiting, onExit, onFinish }) {
    const key = coachKey(deal);
    const { n, total } = stepIndex(deal);
    const done = stageOf(deal) === 'done' && deal.status === 'completed';
    const botName = deal._bot.first_name;
    return (
        <section className='ui-card ui-card--compact coach' aria-live='polite' aria-label={t('tutorial.badge')}>
            <div className='row-between'>
                <span className='coach__badge'>
                    <GraduationCap size={14} aria-hidden='true' />{t('tutorial.badge')}
                    <span className='mono coach__step'>{t('tutorial.step', { n, total })}</span>
                </span>
                <button type='button' className='coach__exit' onClick={onExit} aria-label={t('tutorial.exit')}>
                    <X size={16} aria-hidden='true' />
                </button>
            </div>
            <div className='coach__bar' aria-hidden='true'><span style={{ width: `${Math.round((n / total) * 100)}%` }} /></div>
            <div className='coach__body fx-rise' key={key}>
                {msg && (
                    <div className='coach__msg'>
                        <Bell size={14} aria-hidden='true' />
                        <span className='stack' style={{ gap: 2, minWidth: 0 }}>
                            <span className='coach__msg-from'>{t('tutorial.msgFrom', { bot: officialLinks.bot })}</span>
                            <span>{t(`tutorial.msg.${msg}`, { name: botName, payout: deal.payout_amount, amount: deal.amount })}</span>
                        </span>
                    </div>
                )}
                <b className='coach__title'>{t(`tutorial.coach.${key}.title`, { name: botName })}</b>
                <span className='coach__text'>{t(`tutorial.coach.${key}.text`, { name: botName, amount: deal.amount, payout: deal.payout_amount })}</span>
                {waiting && (
                    <span className='coach__wait' role='status'><Spinner size={14} />{t('tutorial.waiting', { name: botName })}</span>
                )}
                {done && <Button size='sm' variant='secondary' icon={PartyPopper} onClick={onFinish}>{t('tutorial.finish.open')}</Button>}
            </div>
        </section>
    );
}

// ------------------------------------------------------------------ practice deposit
const DEMO_FLOW = [['sign', Fingerprint], ['deliver', Truck], ['safe', Lock]];

function DemoDepositSheet({ deal, open, onClose, doAction }) {
    const [at, setAt] = useState(-1);   // diagram step: -1 not started, 0 signature, 1 delivery, 2 in the escrow
    useEffect(() => { if (open) setAt(-1); }, [open]);
    const busy = at >= 0;

    const pay = async () => {
        setAt(0);
        await sleep(900);
        setAt(1);
        await sleep(900);
        setAt(2);
        await sleep(500);
        await doAction('deposit');
        onClose();
    };

    return (
        <Sheet open={open} onClose={busy ? () => {} : onClose} title={t('tutorial.deposit.title')} footer={(
            <Button size='lg' block icon={Wallet} loading={busy} onClick={pay}>{t('tutorial.deposit.confirm', { amount: deal.amount })}</Button>
        )}>
            <SumHero label={t('deal.youPay')} value={deal.amount} />
            <InfoRows>
                <InfoRow icon={Wallet} label={t('tutorial.deposit.from')}>{t('tutorial.deposit.demoWallet')}</InfoRow>
                <InfoRow icon={Lock} label={t('tutorial.deposit.to')}>{t('tutorial.deposit.safe')}</InfoRow>
            </InfoRows>
            <div className='steps-row deposit-flow' role='group' aria-label={t('deposit.flowLabel')}>
                {DEMO_FLOW.map(([key, Icon], i) => {
                    const state = i < at ? 'done' : i === at ? 'current' : 'next';
                    const tone = state === 'done' ? 'green' : state === 'current' || at < 0 ? 'amber' : 'neutral';
                    return (
                        <Fragment key={key}>
                            <div className='steps-row__item' data-state={state}>
                                <span className={`ui-icon-tile ${state === 'current' ? 'fx-breathe' : 'fx-pop'}`} data-tone={tone} style={{ '--i': i }}>
                                    {state === 'done' ? <CircleCheck size={22} aria-hidden='true' /> : <Icon size={22} aria-hidden='true' />}
                                </span>
                                <span className='steps-row__label'>{t(`deposit.flow.${key}`)}</span>
                            </div>
                            {i < DEMO_FLOW.length - 1 && <ChevronRight size={16} className='steps-row__arrow' aria-hidden='true' />}
                        </Fragment>
                    );
                })}
            </div>
            <Memo icon={GraduationCap} title={t('tutorial.deposit.memoTitle')} items={tl('tutorial.deposit.memo', { amount: deal.amount })} />
        </Sheet>
    );
}

// ------------------------------------------------------------------ summary
function FinishSheet({ open, onClose, role, onOther, onHome }) {
    return (
        <Sheet open={open} onClose={onClose} title={t('tutorial.finish.title')} footer={(
            <>
                <Button size='lg' block href='/createdeal' className='fx-shine'>{t('tutorial.finish.create')}</Button>
                <Button variant='secondary' block onClick={onOther}>
                    {role === 'customer' ? t('tutorial.finish.asExecutor') : t('tutorial.finish.asCustomer')}
                </Button>
                <Button variant='ghost' block onClick={onHome}>{t('tutorial.finish.home')}</Button>
            </>
        )}>
            <div className='tutorial-finish__hero'>
                <span className='ui-icon-tile fx-pop' data-tone='green'><PartyPopper size={26} aria-hidden='true' /></span>
                <span className='muted' style={{ fontSize: 15, lineHeight: '22px', textAlign: 'center' }}>{t('tutorial.finish.text')}</span>
            </div>
            <ul className='tutorial-learned'>
                {tl(`tutorial.finish.learned_${role}`).map((s, i) => (
                    <li key={i} className='fx-rise' style={{ '--i': i + 1 }}>
                        <CircleCheck size={16} aria-hidden='true' /><span>{s}</span>
                    </li>
                ))}
            </ul>
            <Memo icon={Scale} title={t('tutorial.finish.disputeTitle')} items={tl('tutorial.finish.dispute')} />
        </Sheet>
    );
}

// ------------------------------------------------------------------ practice deal
function TutorialDeal({ role, onRestart }) {
    const router = useRouter();
    const { me } = useMe();
    const now = useNow(30000);
    const [deal, setDeal] = useState(() => createDemoDeal(role, me));
    const [sheet, setSheet] = useState(null);   // { kind, action?, form? }
    const [acting, setActing] = useState(null);
    const [msg, setMsg] = useState(null);       // the last "bot message" (tutorial.msg.*)
    const [finish, setFinish] = useState(false);
    const dealRef = useRef(deal);
    dealRef.current = deal;
    const closeSheet = () => setSheet(null);

    // Character's move: a timer is set on stage change; leaving the page or a stage change cancels the timer
    const stepKey = `${deal.status}|${deal._shared}|${deal.revision_count}`;
    const pending = botMove(deal);
    useEffect(() => {
        const bm = botMove(dealRef.current);
        if (!bm) return undefined;
        const timer = setTimeout(() => {
            setDeal((d) => bm.apply(d, Date.now()));
            setMsg(bm.msg);
            haptic.notify('success');
        }, bm.delay);
        return () => clearTimeout(timer);
    }, [stepKey]);

    // New stage - scroll up to the hint (otherwise it is not visible on a long page)
    useEffect(() => {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* old WebView */ }
    }, [stepKey]);

    // Highlight the main bottom button while the practice deal runs
    useEffect(() => {
        document.body.classList.add('tutorial-active');
        return () => document.body.classList.remove('tutorial-active');
    }, []);

    useEffect(() => {
        if (deal.status !== 'completed') return undefined;
        markTutorialDone();
        const timer = setTimeout(() => setFinish(true), FINISH_AFTER_MS);
        return () => clearTimeout(timer);
    }, [deal.status]);

    // Like POST /api/deals/{id}/{action}, only in memory; a short pause so it is visible that the tap worked
    const doAction = useCallback(async (action, body = {}) => {
        setActing(action);
        await sleep(450);
        setDeal((d) => applyUser(d, action, body, Date.now()));
        setMsg(null);
        setActing(null);
        haptic.notify('success');
        return true;
    }, []);

    const actions = demoActions(deal, now);
    const run = async (a) => {
        switch (a.kind) {
            case 'share':
            case 'copy':
                await doAction('share');
                return;
            case 'action':
                if (a.confirm && !(await confirmDialog(a.confirm))) return;
                await doAction(a.action, a.body || {});
                return;
            default:
                setSheet({ kind: a.kind, action: a.action, form: a.form });
        }
    };

    const goHome = () => { markReplace(); router.replace('/'); };
    const exit = async () => {
        if (deal.status === 'completed' || await confirmDialog(t('tutorial.exitConfirm'))) goHome();
    };

    const sheetProps = { deal, onClose: closeSheet, doAction, acting };
    return (
        <div className='page deal-page tutorial-page' data-has-actions={Boolean(actions.primary)}>
            <CoachCard deal={deal} msg={msg} waiting={Boolean(pending) && !actions.primary} onExit={exit} onFinish={() => setFinish(true)} />
            <DealHeader deal={deal} />
            <DealHero deal={deal} now={now} />
            <DealProgress deal={deal} />
            <AntiFraud deal={deal} />
            <NextStepCard deal={deal} now={now} />
            <Celebrate deal={deal} remember={false} />
            <DealTabs key={deal.status} deal={deal} />

            <ActionBar actions={actions} onRun={run} busy={acting} />

            <FormSheet form={sheet?.kind === 'form' ? sheet.form : null} open={sheet?.kind === 'form'} {...sheetProps} />
            <ConsentSheet demo action={sheet?.action} open={sheet?.kind === 'consent'} {...sheetProps} />
            {role === 'customer' && <DemoDepositSheet open={sheet?.kind === 'deposit'} {...sheetProps} />}
            {role === 'executor' && <SubmitWorkSheet open={sheet?.kind === 'submit'} {...sheetProps} />}
            <FinishSheet open={finish} onClose={() => setFinish(false)} role={role}
                onOther={() => { setFinish(false); onRestart(role === 'customer' ? 'executor' : 'customer'); }}
                onHome={goHome} />
        </div>
    );
}

export default function TutorialPage() {
    const [run, setRun] = useState(null);   // { role, n } - n changes the key so "play again" starts from scratch
    if (!run) return <RoleChoice onPick={(role) => setRun({ role, n: 1 })} />;
    return <TutorialDeal key={`${run.role}-${run.n}`} role={run.role}
        onRestart={(role) => setRun((r) => ({ role, n: (r?.n || 0) + 1 }))} />;
}
