// 1) All literal keys t('...') / tl('...') in app/**/*.js(x) exist in BOTH dictionaries (en and ru).
// 2) The en and ru key sets match (plural forms are one "leaf"); lists have the same length.
// 3) Plural forms: en has one+other, ru has one+few+many+other; {...} variables match.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath as __toPath } from 'node:url';
const CLIENT_URL = new URL('../', import.meta.url).href;   // repository root
const CLIENT = __toPath(CLIENT_URL);
const en = (await import(`${CLIENT_URL}app/i18n/en.js`)).default;
const ru = (await import(`${CLIENT_URL}app/i18n/ru.js`)).default;

const isPlural = (v) => v && typeof v === 'object' && !Array.isArray(v) && typeof v.other === 'string';
function leaves(obj, prefix = '', out = {}) {
    for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (typeof v === 'string' || Array.isArray(v) || isPlural(v)) out[key] = v;
        else leaves(v, key, out);
    }
    return out;
}
const vars = (v) => [...new Set((Array.isArray(v) ? v.join(' ') : isPlural(v) ? Object.values(v).join(' ') : v).match(/\{\w+\}/g) || [])].sort().join(',');
const L = { en: leaves(en), ru: leaves(ru) };
const problems = [];

for (const k of Object.keys(L.en)) if (!(k in L.ru)) problems.push(`missing in ru: ${k}`);
for (const k of Object.keys(L.ru)) if (!(k in L.en)) problems.push(`extra in ru: ${k}`);
for (const k of Object.keys(L.en)) {
    if (!(k in L.ru)) continue;
    const a = L.en[k], b = L.ru[k];
    if (Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && a.length !== b.length)) problems.push(`lists differ: ${k}`);
    if (isPlural(a) && !('one' in a && 'other' in a)) problems.push(`en forms: ${k}`);
    if (isPlural(b) && !['one', 'few', 'many', 'other'].every((f) => f in b)) problems.push(`ru forms: ${k}`);
    // variables: ru may omit {n} in the "one" form, so they are compared only for non-plural values
    if (!isPlural(a) && !isPlural(b) && vars(a) !== vars(b)) problems.push(`variables differ: ${k} en[${vars(a)}] ru[${vars(b)}]`);
}

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p, out);
        else if (/\.(jsx?|mjs)$/.test(name)) out.push(p);
    }
    return out;
}
let checked = 0;
for (const file of walk(join(CLIENT, 'app'))) {
    if (file.includes(`${join('app', 'i18n')}`)) continue;
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/\b(t|tl)\(\s*'([a-zA-Z][\w.]*)'/g)) {
        const [, fn, key] = m;
        checked++;
        for (const lang of ['en', 'ru']) {
            const v = L[lang][key];
            const ok = fn === 'tl' ? Array.isArray(v) : (typeof v === 'string' || isPlural(v));
            if (!ok) problems.push(`${lang}: ${file.replace(CLIENT, '')}: ${fn}('${key}')`);
        }
    }
}
console.log(problems.join('\n'));
console.log(`keys in code: ${checked}; in the en dictionary: ${Object.keys(L.en).length}, ru: ${Object.keys(L.ru).length}; problems: ${problems.length}`);
process.exit(problems.length ? 1 : 0);
