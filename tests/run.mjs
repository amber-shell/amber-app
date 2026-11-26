// Runs all UI checks: `npm test` (from the repository root). Each check is a separate process,
// so the state of one (selected language, environment variables) does not affect another.
// A single check: node --import ./tests/loader.mjs tests/flow.test.mjs
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('./', import.meta.url));
const loader = new URL('./loader.mjs', import.meta.url).href;
const only = process.argv[2];                       // npm test -- flow  -> only flow.test.mjs
const files = readdirSync(dir).filter((f) => f.endsWith('.test.mjs') && (!only || f.includes(only))).sort();

const failed = [];
for (const f of files) {
    console.log(`\n── ${f}`);
    const r = spawnSync(process.execPath, ['--import', loader, `${dir}${f}`], { stdio: 'inherit' });
    if (r.status !== 0) failed.push(f);
}
console.log(`\n${files.length - failed.length} of ${files.length} check suites passed${failed.length ? `; failed: ${failed.join(', ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
