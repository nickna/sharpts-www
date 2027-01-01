import * as fs from 'fs';
import * as path from 'path';

/** Only the generated manifest knows which names change with their content. */
export function immutableAssets(contentRoot: string): Set<string> {
    const assets = new Set<string>();
    const manifest = path.join(contentRoot, 'site-manifest.json');
    if (!fs.existsSync(manifest)) return assets;
    const site = JSON.parse(String(fs.readFileSync(manifest, 'utf8'))) as {
        stylesheet: string;
        browserBundle: string[];
    };
    for (const file of [site.stylesheet, ...site.browserBundle])
        assets.add(path.resolve(contentRoot, file));
    return assets;
}

const compressibleExtensions: string[] = ['.js', '.css', '.html', '.json'];

export function canCompress(extension: string): boolean {
    return compressibleExtensions.includes(extension);
}

export function cacheControl(extension: string, immutable: boolean): string {
    if (immutable) return 'public, max-age=31536000, immutable';
    if (canCompress(extension) || extension === '.sh' || extension === '.ps1')
        return 'public, max-age=0, must-revalidate';
    return 'public, max-age=3600';
}

function quality(parameters: string[]): number {
    for (const parameter of parameters) {
        const parts = parameter.trim().split('=');
        if (parts[0].trim() !== 'q') continue;
        if (parts.length !== 2 || !/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(parts[1].trim())) return 0;
        return Number(parts[1].trim());
    }
    return 1;
}

/** Prefer Brotli on a tie. Identity is a fallback unless explicitly weighted. */
export function selectEncoding(header: string, hasBrotli: boolean, hasGzip: boolean): string | null {
    if (!header.trim()) return '';
    let br = -1;
    let gzip = -1;
    let identity = -1;
    let wildcard = -1;
    for (const item of header.toLowerCase().split(',')) {
        const parts = item.split(';');
        const name = parts[0].trim();
        const weight = quality(parts.slice(1));
        if (name === 'br') br = weight;
        else if (name === 'gzip' || name === 'x-gzip') gzip = weight;
        else if (name === 'identity') identity = weight;
        else if (name === '*') wildcard = weight;
    }
    if (br < 0) br = wildcard;
    if (gzip < 0) gzip = wildcard;
    if (!hasBrotli) br = 0;
    if (!hasGzip) gzip = 0;
    if (br > 0 && br >= gzip && br >= identity) return 'br';
    if (gzip > 0 && gzip >= identity) return 'gzip';
    if (identity === 0 || (identity < 0 && wildcard === 0)) return null;
    return '';
}
