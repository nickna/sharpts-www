import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { precompressBrowserAsset, precompressSite } from './precompress.mjs';

function fixture(t) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sharpts-precompress-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    function write(name, content) {
        const file = path.join(root, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content);
        return file;
    }
    return { root, write };
}

function variants(file) {
    const source = fs.readFileSync(file);
    const br = fs.readFileSync(`${file}.br`);
    const gz = fs.readFileSync(`${file}.gz`);
    assert.deepEqual(brotliDecompressSync(br), source);
    assert.deepEqual(gunzipSync(gz), source);
    return { br, gz };
}

test('the publish command precompresses text recursively and deterministically', (t) => {
    const { root, write } = fixture(t);
    const files = [
        write('index.html', '<main>Welcome</main>'),
        write('zh-Hans/conformance/index.html', '<main>你好</main>'),
        write('docs/api/search-index.json', '{"symbols":[]}'),
        write('css/site-12345678.css', 'body { margin: 0 }'),
        write('js/preload.js', 'document.body.hidden = false;')
    ];
    const skipped = ['img/logo.png', 'assets/browser/fonts/font.woff2', 'setup.sh', 'setup.ps1'];
    for (const name of skipped) write(name, 'unchanged');
    execFileSync(process.execPath, [path.join(import.meta.dirname, 'precompress.mjs'), root]);
    const first = files.map(variants);
    assert.equal(precompressSite(root), files.length);
    assert.deepEqual(files.map(variants), first);
    const siblings = fs.readdirSync(root, { recursive: true }).filter((name) => /\.(br|gz)$/.test(name));
    assert.equal(siblings.length, files.length * 2);
});

test('preserves browser budget variants, fills missing pairs and refreshes mutable files', (t) => {
    const { root, write } = fixture(t);
    const script = write('assets/browser/chunks/editor-12345678.js', 'let editor;'.repeat(100));
    const style = write('assets/browser/site-23456789.css', 'body { margin: 0 }');
    const manifest = write('assets/browser/browser-manifest.json', '{"files":[]}');
    precompressBrowserAsset(script);
    const original = variants(script);
    write('assets/browser/site-23456789.css.br', 'incomplete');
    assert.equal(precompressSite(root), 2);
    assert.deepEqual(variants(script), original);
    variants(style);
    variants(manifest);
    fs.writeFileSync(manifest, '{"files":["changed.js"]}');
    assert.equal(precompressSite(root), 1);
    variants(manifest);
});
