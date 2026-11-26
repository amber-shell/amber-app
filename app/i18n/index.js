// Translations. Languages: en (fallback) and ru. The current language is set by LanguageProvider (from Telegram or the
// choice in Profile) BEFORE the app's first render.
// t('nav.home') -> 'Home'; t('nav.attention', { n: 3 }) -> '3 items need attention'.
// An object value { one, few, many, other } - plural forms: the form is chosen by Intl.PluralRules
// from the first numeric variable (n, days, hours, left, count). A key missing in the current language - English is
// used, missing there too - the key itself is returned (so a forgotten translation is visible).
import en from './en';
import ru from './ru';

export const LANGUAGES = ['en', 'ru'];
const DICTS = { en, ru };
const LOCALES = { en: 'en-GB', ru: 'ru-RU' };
const COUNT_VARS = ['n', 'days', 'hours', 'left', 'count'];
let current = 'en';

export function setLanguage(lang) {
    current = LANGUAGES.includes(lang) ? lang : 'en';
    if (typeof document !== 'undefined') document.documentElement.setAttribute('lang', current);
}

export function getLanguage() {
    return current;
}

// Locale for dates and numbers - the interface language, not the device language
export function locale() {
    return LOCALES[current] || 'en-GB';
}

function lookup(dict, key) {
    return key.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), dict);
}

function interpolate(text, vars) {
    return vars ? text.replace(/\{(\w+)\}/g, (_, name) => (vars[name] ?? `{${name}}`)) : text;
}

function pluralForm(forms, vars) {
    const name = COUNT_VARS.find((v) => typeof vars?.[v] === 'number' || /^\d+$/.test(String(vars?.[v] ?? '')));
    const count = name ? Number(vars[name]) : 0;
    const category = new Intl.PluralRules(LOCALES[current] || 'en-GB').select(count);
    return forms[category] ?? forms.other ?? forms.many ?? forms.one;
}

function resolve(key) {
    const value = lookup(DICTS[current], key);
    return value !== undefined ? value : lookup(DICTS.en, key);
}

const isPlural = (v) => v && typeof v === 'object' && !Array.isArray(v) && typeof v.other === 'string';

export function t(key, vars) {
    let value = resolve(key);
    if (isPlural(value)) value = pluralForm(value, vars);
    if (typeof value !== 'string') return key;
    return interpolate(value, vars);
}

// List of strings (steps, memo items): tl('deal.f.disputeMemo') -> ['...', '...']; variables are substituted into each
export function tl(key, vars) {
    const value = resolve(key);
    if (!Array.isArray(value)) return [];
    return value.map((item) => interpolate(item, vars));
}

// Whether such a key exists (for captions that may be missing - new log events)
export function hasT(key) {
    const value = resolve(key);
    return typeof value === 'string' || isPlural(value);
}

export function useT() {
    return t;
}
