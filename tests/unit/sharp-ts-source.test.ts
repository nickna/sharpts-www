import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConformanceData } from '../../src/SharpTS.Www.SelfHost/conformance-data';
import { loadPerformanceData } from '../../src/SharpTS.Www.SelfHost/performance-data';
import { loadSharpTsSource, parseSharpTsSourceSettings } from '../../src/SharpTS.Www.SelfHost/sharp-ts-source';

const revision = '0123456789abcdef0123456789abcdef01234567';
const pin = `SHARPTS_SOURCE_REVISION=${revision}\nSHARPTS_RELEASE_VERSION=\n`;
const reader = path.resolve('scripts/read-sharpts-source.mjs');
const fixtures: string[] = [];

function fixture(contents: string): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'SharpTS source '));
    fixtures.push(root);
    fs.writeFileSync(path.join(root, 'sharpts-source.env'), contents);
    return root;
}

afterEach(() => {
    for (const root of fixtures.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe('SharpTS source pin', () => {
    it('reads comments, blank lines, CRLF and prereleases identically in Node and the generator', () => {
        const root = fixture(
            `# Source pin\r\n\r\nSHARPTS_RELEASE_VERSION=1.2.3-rc.1\r\nSHARPTS_SOURCE_REVISION=${revision}\r\n`
        );
        const source = loadSharpTsSource(root);
        expect(source).toMatchObject({ revision, releaseVersion: '1.2.3-rc.1' });
        const read = (...flags: string[]) =>
            execFileSync(process.execPath, [reader, root, ...flags], { encoding: 'utf8' }).trim();
        expect(JSON.parse(read())).toEqual(source);
        expect(read('--revision')).toBe(revision);
    });

    it.each([
        [pin + 'INVALID\n', /Malformed/],
        [pin + 'OTHER_KEY=value\n', /Unknown/],
        [pin + 'SHARPTS_RELEASE_VERSION=1.2.3\n', /Duplicate/],
        [pin.replace(revision, revision.toUpperCase()), /lowercase/],
        [pin.replace(revision, 'abcd'), /40-character/],
        [pin.replace('VERSION=', 'VERSION=v1.2.3'), /semantic version/],
        [pin.replace('VERSION=', 'VERSION=1.02.3'), /semantic version/],
        ['SHARPTS_RELEASE_VERSION=\n', /SHARPTS_SOURCE_REVISION/]
    ] as const)('rejects invalid settings %s', (contents, message) => {
        expect(() => parseSharpTsSourceSettings(contents)).toThrow(message);
    });

    it('rejects conflicting revisions before reading any conformance or performance evidence', () => {
        const root = fixture(pin + `SHARPTS_SOURCE_REVISION=${'a'.repeat(40)}\n`);
        const duplicate = /Duplicate SharpTS source setting: SHARPTS_SOURCE_REVISION/;
        expect(() => loadConformanceData(root)).toThrow(duplicate);
        expect(() => loadPerformanceData(root)).toThrow(duplicate);
        const result = spawnSync(process.execPath, [reader, root, '--revision'], { encoding: 'utf8' });
        expect(result.status).not.toBe(0);
        expect(result.stderr).toMatch(duplicate);
        expect(result.stdout).toBe('');
    });
});
