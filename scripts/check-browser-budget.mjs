import fs from 'node:fs';
import path from 'node:path';
import { browserBudgetGroups } from './browser-budget.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..');
const browserRoot = path.resolve(
    process.env.SHARPTS_WWW_BROWSER_OUTPUT || path.join(repoRoot, 'artifacts', 'browser-assets')
);
const manifest = JSON.parse(fs.readFileSync(path.join(browserRoot, 'browser-manifest.json'), 'utf8'));
const groups = browserBudgetGroups(manifest);
const budgets = {
    initial: { raw: 60 * 1024, brotli: 25 * 1024 },
    startup: { raw: 575 * 1024, brotli: 165 * 1024 },
    conformance: { raw: 18 * 1024, brotli: 7 * 1024 },
    performance: { raw: 18 * 1024, brotli: 7 * 1024 },
    docs: { raw: 34 * 1024, brotli: 13 * 1024 },
    total: { raw: 600 * 1024, brotli: 180 * 1024 }
};

const failures = [];
const report = {};
for (const [name, budget] of Object.entries(budgets)) {
    const files = groups[name];
    const size = (suffix) =>
        files.reduce((sum, file) => sum + fs.statSync(path.join(browserRoot, file + suffix)).size, 0);
    const actual = { raw: size(''), brotli: size('.br') };
    report[name] = { files, ...actual };
    for (const [format, limit] of Object.entries(budget)) {
        if (actual[format] > limit) failures.push(`${name} ${format} ${actual[format]} > ${limit}`);
    }
}
console.log(JSON.stringify({ ...report, budgets }, null, 2));
if (failures.length) throw new Error(`Browser bundle budget exceeded:\n${failures.join('\n')}`);
