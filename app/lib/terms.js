// Service rules items - one place for the first-visit window (shell/TermsGate.jsx) and Profile (profile/page.jsx).
// Texts - onboarding.t<N>Title / onboarding.t<N>Text in i18n. Changed the items or their text -> bump TERMS_VERSION
// in amber-api/app/legal.py (everyone sees the rules window again).
import { t } from '../i18n';
import { officialLinks } from './official';

export const TERMS_RULES = [1, 2, 3, 4, 5, 6, 7];

export function termsRules() {
    const params = {
        bot: officialLinks.bot,
        // OPS-06: the emergency refund page URL - if it is published
        lifeline: officialLinks.lifeline ? ` (${officialLinks.lifeline})` : '',
    };
    return TERMS_RULES.map((n) => ({
        n,
        title: t(`onboarding.t${n}Title`),
        text: t(`onboarding.t${n}Text`, params),
    }));
}
