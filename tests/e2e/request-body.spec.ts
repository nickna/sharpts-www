import { expect, test } from '@playwright/test';

test('the compiled host preserves a multibyte character across its 16 KiB read boundary', async ({ request }) => {
    const json = JSON.stringify({ source: 'console.log("你好 🌍");' });
    // Leading JSON whitespace places the first byte of 你 at the end of the first buffer.
    const body = ' '.repeat(16383 - Buffer.from(json).indexOf('你')) + json;
    const response = await request.post('/api/run', { data: body, headers: { 'Content-Type': 'application/json' } });
    expect(response.status()).toBe(200);
    const result = await response.json();
    expect(result.success).toBe(true);
    expect(result.output.trim()).toBe('你好 🌍');
});
