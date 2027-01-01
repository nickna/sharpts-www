import { get, type IncomingHttpHeaders } from 'node:http';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

interface StaticResponse {
    status: number | undefined;
    headers: IncomingHttpHeaders;
    body: Buffer;
}

// Keep the original wire bytes so that an incorrect Content-Encoding cannot
// be masked by transparent decompression in a browser or fetch client.
function readStatic(url: URL, encoding: string, etag?: string): Promise<StaticResponse> {
    const headers: Record<string, string> = { 'Accept-Encoding': encoding };
    if (etag) headers['If-None-Match'] = etag;
    return new Promise((resolve, reject) => {
        get(url, { headers }, (response) => {
            const chunks: Buffer[] = [];
            response.on('data', (chunk: Buffer) => chunks.push(chunk));
            response.on('error', reject);
            response.on('end', () =>
                resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) })
            );
        }).on('error', reject);
    });
}

test('Brotli and gzip decode to the original HTML, CSS, JS and JSON with per-asset cache policy', async ({
    baseURL
}) => {
    const manifest = await readStatic(new URL('/site-manifest.json', baseURL), 'identity');
    expect(manifest.status).toBe(200);
    const { stylesheet, browserEntry } = JSON.parse(manifest.body.toString('utf8'));
    const revalidate = 'public, max-age=0, must-revalidate';
    const immutable = 'public, max-age=31536000, immutable';
    for (const [file, type, cache] of [
        ['/', 'text/html', revalidate],
        ['/performance', 'text/html', revalidate],
        ['/conformance', 'text/html', revalidate],
        ['/docs/api/search-index.json', 'application/json', revalidate],
        ['/site-manifest.json', 'application/json', revalidate],
        [stylesheet, 'text/css', immutable],
        [browserEntry.style, 'text/css', immutable],
        [browserEntry.script, 'text/javascript', immutable]
    ]) {
        await test.step(file, async () => {
            const url = new URL(file, baseURL);
            const plain = await readStatic(url, 'identity');
            expect(plain.status).toBe(200);
            expect(plain.headers['content-encoding']).toBeUndefined();
            expect(plain.headers['cache-control']).toBe(cache);
            expect(plain.headers['content-type']).toContain(type);
            expect(plain.headers.vary).toContain('Accept-Encoding');
            expect(plain.headers.etag).toBeTruthy();
            expect(plain.body.length).toBeGreaterThan(0);
            const tags = new Set([plain.headers.etag]);
            for (const encoding of ['br', 'gzip']) {
                const compressed = await readStatic(url, encoding, plain.headers.etag);
                expect(compressed.status).toBe(200);
                expect(compressed.headers['content-encoding']).toBe(encoding);
                expect(compressed.headers['cache-control']).toBe(cache);
                expect(compressed.headers['content-type']).toBe(plain.headers['content-type']);
                expect(compressed.headers.vary).toContain('Accept-Encoding');
                expect(compressed.headers.etag).toBeTruthy();
                tags.add(compressed.headers.etag);
                const decode = encoding === 'br' ? brotliDecompressSync : gunzipSync;
                expect(decode(compressed.body).equals(plain.body)).toBe(true);
            }
            expect(tags.size).toBe(3);
        });
    }
});

test('the compiled host honors quality weights, exclusions, wildcard and conditional requests', async ({ baseURL }) => {
    const url = new URL('/', baseURL);
    for (const [header, encoding] of [
        ['gzip, br;q=0', 'gzip'],
        ['br;q=0.2, gzip;q=0.8', 'gzip'],
        ['br;q=0, *;q=1', 'gzip'],
        ['gzip, br', 'br'],
        ['br;q=0', undefined],
        ['br;q=0.3, gzip;q=0.5, identity;q=1', undefined]
    ] as const) {
        const result = await readStatic(url, header);
        expect(result.status, header).toBe(200);
        expect(result.headers['content-encoding'], header).toBe(encoding);
        expect(result.headers.vary).toContain('Accept-Encoding');
        expect(result.headers.etag).toBeTruthy();
        const cached = await readStatic(url, header, result.headers.etag);
        expect(cached.status, header).toBe(304);
        expect(cached.headers.vary).toContain('Accept-Encoding');
        expect(cached.body.length).toBe(0);
    }
});

test('static files return 406 when all available representations are unacceptable', async ({ baseURL }) => {
    for (const [file, encoding] of [
        ['/', 'br;q=0, gzip;q=0, identity;q=0'],
        ['/', '*;q=0'],
        ['/favicon.ico', 'br, gzip, identity;q=0']
    ]) {
        const result = await readStatic(new URL(file, baseURL), encoding);
        expect(result.status, file).toBe(406);
        expect(result.headers.vary).toContain('Accept-Encoding');
        expect(result.body.length).toBe(0);
    }
});
