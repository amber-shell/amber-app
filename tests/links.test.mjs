// The same cases as amber-api/tests/test_links.py - the rule on the frontend and on the server must match.
import { fileURLToPath as __toPath } from 'node:url';
const CLIENT_URL = new URL('../', import.meta.url).href;   // repository root
const CLIENT = __toPath(CLIENT_URL);
const { hasLink } = await import(`${CLIENT_URL}app/lib/links.js`);
const LINKS = [
    'как на https://example.com', 'http://site.ru/page', 'www.example.org', 'смотри t.me/channel', 'telegram.me/x',
    'сайт example.com', 'Example.com/путь', 'макет на figma.io', 'домен сайт.рф', 'a.b.c.dev', 'HTTPS://EXAMPLE.COM',
];
const NOT_LINKS = [
    'Логотип в SVG', 'версия 1.2', 'Node.js и Vue.js', 'ASP.NET Core', 'и т.д.', 'т.е. всё', '3.5 часа', 'e.g. this',
    'Сайт компании Example', '@username', 'почта me@site.ru', 'файл.pdf', 'ООО "Ромашка"', '', null,
];
let ok = 0, fail = 0;
for (const s of LINKS) { if (hasLink(s)) ok++; else { fail++; console.log('  FAIL (link not found):', s); } }
for (const s of NOT_LINKS) { if (!hasLink(s)) ok++; else { fail++; console.log('  FAIL (false link):', s); } }
console.log(`links.js: ${ok} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
