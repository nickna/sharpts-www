import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cacheControl, immutableAssets, selectEncoding } from '../../src/SharpTS.Www.SelfHost/static-policy';

describe('static response negotiation', () => {
    it.each([
        ['', ''],
        ['zstd', ''],
        ['gzip, br', 'br'],
        ['br;q=0.5, gzip;q=0.9', 'gzip'],
        ['GZIP;Q=0.25, BR; q=0.75', 'br'],
        ['br;q=0, x-gzip', 'gzip'],
        ['br;q=0', ''],
        ['br;q=0, gzip;q=0', ''],
        ['*', 'br'],
        ['*;q=0.8, br;q=0', 'gzip'],
        ['gzip;q=0.1, *;q=0.8', 'br'],
        ['*;q=0, gzip;q=0.5', 'gzip'],
        ['*;q=0, identity;q=0.5', ''],
        ['br;q=0.5, gzip;q=0.7, identity;q=1', ''],
        ['identity;q=0, br;q=0.001', 'br'],
        ['br;q=1.1, gzip;q=0.5', 'gzip'],
        ['br;q=invalid, gzip;q=0.0001', ''],
        ['*;q=0', null],
        ['gzip;q=0, br;q=0, identity;q=0', null]
    ] as const)('selects a representation for "%s"', (header, expected) => {
        expect(selectEncoding(header, true, true)).toBe(expected);
    });

    it('considers only available variants and respects explicit identity exclusions', () => {
        expect(selectEncoding('br, gzip;q=0.3', false, true)).toBe('gzip');
        expect(selectEncoding('gzip, *;q=0.3', true, false)).toBe('br');
        expect(selectEncoding('br, gzip', false, false)).toBe('');
        expect(selectEncoding('br, identity;q=0', false, true)).toBeNull();
        expect(selectEncoding('gzip, *;q=0', false, false)).toBeNull();
    });
});

describe('static cache policy', () => {
    it('uses the manifest for immutable names and revalidates unlisted text files', () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'static policy '));
        try {
            expect(immutableAssets(root).size).toBe(0);
            const stylesheet = 'css/site-12345678.css';
            const browserBundle = ['assets/browser/site-ABCDEFGH.js', 'assets/browser/site-ABCDEFGH.css'];
            fs.writeFileSync(path.join(root, 'site-manifest.json'), JSON.stringify({ stylesheet, browserBundle }));
            const assets = immutableAssets(root);
            const policy = (name: string) => cacheControl(path.extname(name), assets.has(path.resolve(root, name)));
            for (const file of [stylesheet, ...browserBundle]) {
                expect(policy(file)).toBe('public, max-age=31536000, immutable');
            }
            for (const file of [
                'site-manifest.json',
                'index.html',
                'css/site-deadbeef.css',
                'assets/browser/other.js'
            ]) {
                expect(policy(file)).toBe('public, max-age=0, must-revalidate');
            }
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
