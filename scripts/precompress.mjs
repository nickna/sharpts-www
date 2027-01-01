import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const textExtensions = new Set(['.html', '.css', '.js', '.json']);

function precompressFile(file, quality) {
    const content = fs.readFileSync(file);
    fs.writeFileSync(
        `${file}.br`,
        brotliCompressSync(content, { params: { [constants.BROTLI_PARAM_QUALITY]: quality } })
    );
    fs.writeFileSync(`${file}.gz`, gzipSync(content, { level: 9 }));
}

export function precompressBrowserAsset(file) {
    precompressFile(file, 11);
}

export function precompressSite(publicRoot) {
    const root = path.resolve(publicRoot);
    const browserRoot = path.join(root, 'assets', 'browser') + path.sep;
    let count = 0;
    for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
        const extension = path.extname(entry.name);
        if (!entry.isFile() || !textExtensions.has(extension)) continue;
        const file = path.join(entry.parentPath, entry.name);
        // Fingerprinted browser assets already carry the variants measured by the browser budget.
        if (file.startsWith(browserRoot) && (extension === '.js' || extension === '.css')) {
            if (fs.existsSync(`${file}.br`) && fs.existsSync(`${file}.gz`)) continue;
            precompressBrowserAsset(file);
        } else {
            precompressFile(file, 8);
        }
        count++;
    }
    return count;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    if (process.argv.length !== 3 || !process.argv[2])
        throw new Error('Usage: node scripts/precompress.mjs <public-root>');
    const count = precompressSite(process.argv[2]);
    console.log(`Precompressed ${count} site files with Brotli and gzip.`);
}
