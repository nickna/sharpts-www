import { loadSharpTsSource } from '../src/SharpTS.Www.SelfHost/sharp-ts-source.ts';

// Docker needs the commit alone. PowerShell consumes the full identity as JSON.
const [repoRoot, format] = process.argv.slice(2);
if (!repoRoot || (format && format !== '--revision'))
    throw new Error('Usage: node scripts/read-sharpts-source.mjs <repo-root> [--revision]');
const source = loadSharpTsSource(repoRoot);
console.log(format === '--revision' ? source.revision : JSON.stringify(source));
