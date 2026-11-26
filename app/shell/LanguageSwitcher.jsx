'use client'
// Language switcher: System (as in Telegram) / English / Russian. Language names are written in the languages themselves.
import { Globe, Languages } from 'lucide-react';
import SectionHead from '../ui/SectionHead';
import { useLanguage } from '../providers/LanguageProvider';
import Tabs from '../ui/Tabs';
import Card from '../ui/Card';
import { t } from '../i18n';

export default function LanguageSwitcher() {
    const { pref, setPref } = useLanguage();
    return (
        <Card>
            <div className='stack' style={{ gap: 12 }}>
                <SectionHead icon={Languages} tone='blue' title={t('language.title')} />
                <Tabs label={t('language.title')} value={pref} onChange={setPref} items={[
                    { value: 'system', label: t('language.system'), icon: Globe },
                    { value: 'en', label: 'English' },
                    { value: 'ru', label: 'Русский' },
                ]} />
                <span className='ui-hint'>{t('language.hint')}</span>
            </div>
        </Card>
    );
}
