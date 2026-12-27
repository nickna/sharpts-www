import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    isSharpTsReleaseVersion,
    loadSharpTsSource,
    sharpTsSourceReference
} from '../src/SharpTS.Www.SelfHost/sharp-ts-source.ts';

export function verifySharpTsSource(repoRoot, allowDirtySharpTS = false) {
    const source = loadSharpTsSource(repoRoot);
    const { revision, releaseVersion } = source;
    const submoduleRoot = path.join(repoRoot, 'lib', 'SharpTS');
    if (!fs.existsSync(path.join(submoduleRoot, '.git')))
        throw new Error('The SharpTS submodule is missing. Run git submodule update --init lib/SharpTS.');
    const git = (...args) =>
        execFileSync('git', ['-c', `safe.directory=${submoduleRoot}`, '-C', submoduleRoot, ...args], {
            cwd: repoRoot,
            encoding: 'utf8'
        }).trim();
    const checkout = git('rev-parse', 'HEAD');
    if (checkout !== revision)
        throw new Error(`The checked-out SharpTS submodule is ${checkout}; expected ${revision}.`);

    const releaseTags = git('tag', '--points-at', 'HEAD', '--list', 'v*')
        .split(/\r?\n/)
        .filter((tag) => tag.startsWith('v') && isSharpTsReleaseVersion(tag.slice(1)));
    if (releaseVersion && !releaseTags.includes(`v${releaseVersion}`))
        throw new Error(`SharpTS ${revision} is not tagged v${releaseVersion}.`);
    if (!releaseVersion && releaseTags.length)
        throw new Error(
            `SharpTS ${revision} is released as ${releaseTags.join(', ')}; SHARPTS_RELEASE_VERSION must identify it.`
        );

    const status = git('status', '--porcelain');
    if (status && !allowDirtySharpTS)
        throw new Error('The checked-out SharpTS submodule contains uncommitted changes.');
    if (status) console.warn('Using a modified SharpTS checkout for this local development build.');

    console.log(`Verified SharpTS at ${sharpTsSourceReference(source)}.`);
    return source;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
    verifySharpTsSource(path.resolve(import.meta.dirname, '..'), process.argv.includes('--allow-dirty-sharpts'));
