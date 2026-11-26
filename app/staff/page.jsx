'use client'
// Staff (owner only): grant a role by Telegram ID or revoke it. One person may have
// several roles: arbiter - disputes (Arbitration), dispatcher - technical problems with money and escrows
// (Control), deputy - may turn on the payout pause, analyst - Analytics. Every action is saved in the database.
// Revoking a role releases open cases.
import { useCallback, useEffect, useState } from 'react';
import { UserMinus, UserPlus, Users } from 'lucide-react';
import Card from '../ui/Card';
import Field from '../ui/Field';
import Tabs from '../ui/Tabs';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Skeleton';
import { getTelegramInitData } from '../utils/telegram';
import { alertDialog, confirmDialog, haptic } from '../lib/telegram';
import { formatDay } from '../lib/format';
import { hasT, t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const ROLES = ['arbiter', 'dispatcher', 'deputy', 'analyst'];

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

async function errorText(r) {
    const data = await r.json().catch(() => ({}));
    if (r.status === 422) return t('staff.idError');
    const code = typeof data.detail === 'string' ? data.detail : null;
    return code && hasT(`staff.errors.${code}`) ? t(`staff.errors.${code}`) : (code || t('common.errorGeneric'));
}

export default function Staff() {
    const [staff, setStaff] = useState(null);
    const [error, setError] = useState(null);
    const [newId, setNewId] = useState('');
    const [newRole, setNewRole] = useState('arbiter');
    const [busy, setBusy] = useState(null);

    const load = useCallback(async () => {
        const r = await fetch(`${API_URL}/api/admin/staff`, { headers: headers() });
        if (!r.ok) { setError(await errorText(r)); return; }
        setStaff((await r.json()).staff);
        setError(null);
    }, []);
    useEffect(() => { load(); }, [load]);

    const grant = async (telegramId, role) => {
        setBusy(`${telegramId}:${role}`);
        const r = await fetch(`${API_URL}/api/admin/staff`, { method: 'POST', headers: headers(), body: JSON.stringify({ telegram_id: telegramId, role }) });
        setBusy(null);
        if (!r.ok) { haptic.notify('error'); await alertDialog(await errorText(r)); return false; }
        haptic.notify('success');
        load();
        return true;
    };

    const revoke = async (person, role) => {
        const extra = role === 'arbiter' && person.open_cases ? t('staff.revokeCases', { n: person.open_cases }) : '';
        if (!(await confirmDialog(t('staff.revokeConfirm', { role: t(`staff.${role}`).toLowerCase(), name: person.name }) + extra))) return;
        setBusy(`${person.telegram_id}:${role}`);
        const r = await fetch(`${API_URL}/api/admin/staff/${person.telegram_id}/${role}`, { method: 'DELETE', headers: headers() });
        setBusy(null);
        if (!r.ok) { haptic.notify('error'); await alertDialog(await errorText(r)); return; }
        load();
    };

    // Remove a staff member entirely - revoke all roles in one action
    const removePerson = async (person) => {
        const extra = person.roles.includes('arbiter') && person.open_cases ? t('staff.revokeCases', { n: person.open_cases }) : '';
        if (!(await confirmDialog(t('staff.removeConfirm', { name: person.name }) + extra))) return;
        setBusy(`${person.telegram_id}:all`);
        const r = await fetch(`${API_URL}/api/admin/staff/${person.telegram_id}`, { method: 'DELETE', headers: headers() });
        setBusy(null);
        if (!r.ok) { haptic.notify('error'); await alertDialog(await errorText(r)); return; }
        haptic.notify('success');
        load();
    };

    const idOk = /^\d+$/.test(newId.trim());

    return (
        <div className='page'>
            <div className='stack' style={{ gap: 4 }}>
                <h1 className='page-title'>{t('staff.title')}</h1>
                <span className='muted' style={{ fontSize: 14 }}>{t('staff.subtitle')}</span>
            </div>
            {error && !staff ? <EmptyState icon={Users} title={error} /> : (
                <>
                    <Card>
                        <div className='stack' style={{ gap: 12 }}>
                            <span className='caps'>{t('staff.give')}</span>
                            <span className='ui-hint'>{t('staff.giveHint')}</span>
                            <Field label={t('staff.idLabel')} inputMode='numeric' className='ui-input mono' value={newId}
                                onChange={(e) => setNewId(e.target.value.replace(/\s/g, ''))}
                                error={newId && !idOk ? t('staff.idError') : null} />
                            <div className='ui-field'>
                                <span className='ui-label'>{t('staff.roleLabel')}</span>
                                <Tabs wrap label={t('staff.roleLabel')} value={newRole} onChange={setNewRole}
                                    items={ROLES.map((r) => ({ value: r, label: t(`staff.${r}`) }))} />
                                <span className='ui-hint'>{t(`staff.${newRole}Hint`)}</span>
                            </div>
                            <Button block icon={UserPlus} disabled={!idOk} loading={busy === `${newId.trim()}:${newRole}`}
                                onClick={async () => { if (await grant(newId.trim(), newRole)) setNewId(''); }}>
                                {t('staff.grant')}
                            </Button>
                        </div>
                    </Card>

                    {!staff ? <SkeletonCard lines={3} /> : (
                        <div className='stack' style={{ gap: 10 }}>
                            {staff.map((p) => (
                                <Card key={p.telegram_id} variant='compact'>
                                    <div className='stack' style={{ gap: 10 }}>
                                        <div className='row-between'>
                                            <span style={{ fontWeight: 600 }}>{p.name}{p.is_owner ? ` · ${t('staff.owner')}` : ''}</span>
                                            <span className='mono muted' style={{ fontSize: 12 }}>{p.telegram_id}</span>
                                        </div>
                                        <span className='ui-hint'>
                                            {p.added_at ? `${t('staff.since', { date: formatDay(p.added_at) })} · ` : ''}{t('staff.openCases', { n: p.open_cases })}
                                        </span>
                                        {ROLES.map((role) => {
                                            const has = p.roles.includes(role);
                                            return (
                                                <label key={role} className='ui-check' style={{ minHeight: 36 }}>
                                                    <input type='checkbox' checked={has} disabled={p.is_owner || Boolean(busy)}
                                                        onChange={() => (has ? revoke(p, role) : grant(p.telegram_id, role))} />
                                                    <span><b style={{ color: 'var(--text)' }}>{t(`staff.${role}`)}</b> - {t(`staff.${role}Hint`)}</span>
                                                </label>
                                            );
                                        })}
                                        {p.is_owner ? <span className='ui-hint'>{t('staff.ownerAll')}</span> : (
                                            <Button variant='danger' size='sm' block icon={UserMinus}
                                                loading={busy === `${p.telegram_id}:all`} disabled={Boolean(busy)}
                                                onClick={() => removePerson(p)}>
                                                {t('staff.remove')}
                                            </Button>
                                        )}
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
