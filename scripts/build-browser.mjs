import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { build } from 'esbuild';
import { precompressBrowserAsset } from './precompress.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..');
const outputRoot = path.resolve(
    process.env.SHARPTS_WWW_BROWSER_OUTPUT || path.join(repoRoot, 'artifacts', 'browser-assets')
);
const artifactRoot = path.join(repoRoot, 'artifacts') + path.sep;

if (fs.existsSync(outputRoot)) {
    if (!outputRoot.startsWith(artifactRoot))
        throw new Error(`Refusing to replace browser output outside ${artifactRoot}: ${outputRoot}`);
    fs.rmSync(outputRoot, { recursive: true, force: true });
}

const sourceRoot = path.join(repoRoot, 'src', 'SharpTS.Www.SelfHost', 'browser');
const options = {
    absWorkingDir: repoRoot,
    outdir: outputRoot,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2022'],
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    entryNames: '[name]-[hash]',
    metafile: true
};
const result = await build({
    ...options,
    entryPoints: ['site-entry.ts', 'docs-entry.ts'].map((name) => path.join(sourceRoot, name)),
    splitting: true,
    inject: [path.join(sourceRoot, 'prism-inject.ts')],
    chunkNames: 'chunks/[name]-[hash]',
    assetNames: 'fonts/[name]-[hash]',
    loader: {
        '.woff': 'file',
        '.woff2': 'file'
    }
});

// The explorers are independent of Prism and the editor.
const explorers = await build({
    ...options,
    entryPoints: ['conformance-entry.ts', 'performance-entry.ts'].map((name) => path.join(sourceRoot, name))
});

const outputs = Object.entries({ ...result.metafile.outputs, ...explorers.metafile.outputs });
const relativeOutput = (outputPath) =>
    path.relative(outputRoot, path.resolve(repoRoot, outputPath)).replaceAll(path.sep, '/');
const javascript = outputs.filter(([file]) => file.endsWith('.js'));
function entry(name) {
    const output = javascript.find(([, metadata]) => metadata.entryPoint?.endsWith(`browser/${name}-entry.ts`));
    if (!output) throw new Error(`Browser build did not emit the ${name} JavaScript entry.`);
    return output;
}
const [entryScriptPath, entryMetadata] = entry('site');
if (!entryMetadata.cssBundle) throw new Error('Browser build did not emit the site CSS entry.');
const manifest = {
    entry: {
        script: relativeOutput(entryScriptPath),
        style: relativeOutput(entryMetadata.cssBundle),
        conformanceScript: relativeOutput(entry('conformance')[0]),
        performanceScript: relativeOutput(entry('performance')[0]),
        docsScript: relativeOutput(entry('docs')[0])
    },
    imports: Object.fromEntries(
        javascript.map(([file, metadata]) => [
            relativeOutput(file),
            metadata.imports
                .filter((item) => item.path.endsWith('.js') && !item.external)
                .map((item) => ({ path: relativeOutput(item.path), kind: item.kind }))
        ])
    ),
    files: outputs.map(([outputPath]) => relativeOutput(outputPath)).sort()
};
for (const file of manifest.files.filter((file) => file.endsWith('.js') || file.endsWith('.css'))) {
    precompressBrowserAsset(path.join(outputRoot, file));
}
fs.writeFileSync(path.join(outputRoot, 'browser-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

console.log(`Built deterministic browser assets at ${outputRoot}`);
