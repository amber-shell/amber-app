// OPS-06: the seven rules items are built in both languages without unfilled {...}; the page URL - only if set.
import { fileURLToPath as __toPath } from 'node:url';
const CLIENT_URL = new URL('../', import.meta.url).href;   // repository root
const CLIENT = __toPath(CLIENT_URL);
let ok = 0, bad = 0;
const check = (cond, msg) => { if (cond) ok++; else { bad++; console.log('FAIL', msg); } };

for (const url of ['', 'https://example.github.io/lifeline/']) {
    process.env.NEXT_PUBLIC_LIFELINE_URL = url;
    const q = `?u=${encodeURIComponent(url)}`;
    const i18n = await import(`${CLIENT_URL}app/i18n/index.js`);
    const official = await import(`${CLIENT_URL}app/lib/official.js${q}`);
    // terms.js imports official.js without a parameter - the parameter assembly is checked by hand via official
    for (const lang of ['en', 'ru']) {
        i18n.setLanguage(lang);
        for (let n = 1; n <= 7; n++) {
            const params = { bot: official.officialLinks.bot, lifeline: official.officialLinks.lifeline ? ` (${official.officialLinks.lifeline})` : '' };
            const title = i18n.t(`onboarding.t${n}Title`);
            const text = i18n.t(`onboarding.t${n}Text`, params);
            check(title && title !== `onboarding.t${n}Title`, `${lang} t${n}Title`);
            check(text && !/\{\w+\}/.test(text), `${lang} t${n}Text: ${text}`);
            if (n === 6) check(url ? text.includes(url) : !text.includes('http'), `${lang} t6 url=${url}: ${text}`);
        }
        const link = official.lifelineLink('0:ab');
        check(url ? link === `${url}?address=0%3Aab&net=testnet` : link === null, `${lang} lifelineLink ${link}`);
    }
}
const terms = await import(`${CLIENT_URL}app/lib/terms.js`);
check(terms.termsRules().length === 7, 'termsRules length');
console.log(`terms: ${ok} checks passed, ${bad} failed`);
process.exit(bad ? 1 : 0);

