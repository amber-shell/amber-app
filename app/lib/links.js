// Ban on links in the deal terms - the SAME rule as on the server
// (amber-api/app/links.py; the server decides, here - real-time highlighting). Change together, tests with identical
// cases: amber-api/tests/test_links.py and tests/links.test.mjs.
// Link: http(s)://, www., t.me/ and "word.zone" from a list of zones (zone in lowercase: "ASP.NET" is not caught).
// An email address (me@site.ru) is not a link. No lookbehind (?<!...): old iOS WebViews do not support it -
// instead a "start of string or non-letter" boundary at the start of the pattern.
const TLDS = 'com|ru|org|net|io|dev|app|me|info|biz|co|xyz|site|online|store|shop|tech|ai|su|ua|by|kz|uk|de|fr|us|eu|tv|gg|'
    + 'ly|cc|cloud|website|ton|рф|онлайн|сайт';
const WD = '[\\p{L}\\p{N}_-]';
const LINK_RE = new RegExp(
    '(?:[hH][tT][tT][pP][sS]?://|[wW]{3}\\.)'
    + `|(?:^|[^\\p{L}\\p{N}_.-])(?:[tT]|[tT][eE][lL][eE][gG][rR][aA][mM])\\.[mM][eE]/`
    + `|(?:^|[^\\p{L}\\p{N}_@.-])${WD}+(?:\\.${WD}+)*\\.(?:${TLDS})(?!${WD})`,
    'u',
);

export function hasLink(text) {
    return Boolean(text) && LINK_RE.test(text);
}
