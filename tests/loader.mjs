// Module loader for checks in Node: the app code writes imports without an extension ('../i18n', './flow'),
// as is customary in Next.js. Here such an import resolves to a .js file or a folder with index.js, and .js from app/
// is loaded as an ES module. Registered in run.mjs via `node --import`.
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

export async function resolve(specifier, context, next) {
    // checks import app code by a direct file:///.../app/....js URL
    if (specifier.startsWith('file:') && new URL(specifier).pathname.endsWith('.js')) {
        return { url: specifier, format: 'module', shortCircuit: true };
    }
    if ((specifier.startsWith('.') || specifier.startsWith('/')) && context.parentURL?.startsWith('file:')) {
        const p = fileURLToPath(new URL(specifier, context.parentURL));
        for (const cand of [p, `${p}.js`, `${p}/index.js`]) {
            if (existsSync(cand) && statSync(cand).isFile()) return { url: pathToFileURL(cand).href, format: 'module', shortCircuit: true };
        }
    }
    return next(specifier, context);
}

if (!globalThis.__amberLoaderRegistered) {
    globalThis.__amberLoaderRegistered = true;
    register(import.meta.url);
}
