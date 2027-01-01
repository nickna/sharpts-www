import assert from 'node:assert/strict';
import test from 'node:test';
import { browserBudgetGroups } from './browser-budget.mjs';

function fixture() {
    const link = (path, kind = 'import-statement') => ({ path, kind });
    const imports = {
        'site.js': [link('shared.js'), link('bootstrap.js')],
        'bootstrap.js': [link('shared.js'), link('editor.js', 'dynamic-import')],
        'shared.js': [link('runtime.js')],
        'runtime.js': [link('shared.js')],
        'editor.js': [link('runtime.js'), link('highlight.js')],
        'highlight.js': [],
        'docs.js': [link('shared.js'), link('chunks/chunk-docs-only.js')],
        'chunks/chunk-docs-only.js': [],
        'conformance.js': [link('runtime.js')],
        'performance.js': []
    };
    return {
        entry: {
            script: 'site.js',
            docsScript: 'docs.js',
            conformanceScript: 'conformance.js',
            performanceScript: 'performance.js'
        },
        imports,
        files: [...Object.keys(imports), 'style.css']
    };
}

test('static budgets count the transitive imports of each entry once, independently of chunk names', () => {
    const { initial, docs, conformance, performance, total } = browserBudgetGroups(fixture());
    assert.deepEqual(initial, ['bootstrap.js', 'runtime.js', 'shared.js', 'site.js']);
    assert.deepEqual(docs, ['chunks/chunk-docs-only.js', 'docs.js', 'runtime.js', 'shared.js']);
    assert.deepEqual(conformance, ['conformance.js', 'runtime.js', 'shared.js']);
    assert.deepEqual(performance, ['performance.js']);
    assert.equal(total.length, 10);
    assert.ok(!total.includes('style.css'));
});

test('startup additionally includes the dynamically loaded editor and all its dependencies', () => {
    const { initial, startup } = browserBudgetGroups(fixture());
    assert.deepEqual(startup, [...initial, 'editor.js', 'highlight.js'].sort());
});

test('a missing chunk cannot silently reduce the budget', () => {
    const manifest = fixture();
    delete manifest.imports['highlight.js'];
    assert.throws(() => browserBudgetGroups(manifest), /Missing browser import metadata for highlight.js/);
});
