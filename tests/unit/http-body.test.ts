import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { loadServerConfig } from '../../src/SharpTS.Www.SelfHost/config';
import { createHttpServer } from '../../src/SharpTS.Www.SelfHost/http-server';
import type { Supervisor } from '../../src/SharpTS.Www.SelfHost/supervisor-runtime';

function begin(execute: Supervisor['execute']) {
    const request = Object.assign(new EventEmitter(), {
        socket: { remoteAddress: '127.0.0.1' },
        headers: { 'content-type': 'application/json' },
        method: 'POST',
        url: '/api/run',
        destroy: vi.fn()
    });
    const response = { end: vi.fn(), setHeader: vi.fn(), statusCode: 0 };
    createHttpServer(
        loadServerConfig({ SHARPTS_WWW_MAX_BODY_BYTES: '1024' }),
        { execute, isReady: () => true, beginShutdown: vi.fn(), killAllWorkers: vi.fn() },
        {
            createServer(handler) {
                handler(request, response);
                return {} as never;
            },
            log: vi.fn()
        }
    );
    return { request, response };
}

describe('POST /api/run body handling', () => {
    it('decodes UTF-8 once even when every byte arrives separately', () => {
        const execute = vi.fn(() => ({ cancel: vi.fn() }));
        const { request } = begin(execute);
        const source = 'console.log("你好 🌍")';
        for (const byte of Buffer.from(JSON.stringify({ source }))) request.emit('data', Buffer.from([byte]));
        request.emit('end');
        expect(execute).toHaveBeenCalledWith(
            { source },
            expect.any(String),
            expect.any(Function),
            expect.any(Function)
        );
    });

    it('rejects over-budget bytes before decoding, even if fewer characters were received', () => {
        const execute = vi.fn();
        const { request, response } = begin(execute);
        request.emit('data', Buffer.from('你'.repeat(340)));
        request.emit('data', Buffer.from('世界'));
        request.emit('end');
        expect(request.destroy).toHaveBeenCalledOnce();
        expect(response.statusCode).toBe(413);
        expect(response.end).toHaveBeenCalledOnce();
        expect(execute).not.toHaveBeenCalled();
    });

    it('distinguishes invalid JSON from downstream exceptions', () => {
        const execute = vi.fn(() => {
            throw new Error('supervisor failure');
        });
        const malformed = begin(execute);
        malformed.request.emit('data', Buffer.from('{'));
        malformed.request.emit('end');
        expect(malformed.response.statusCode).toBe(400);
        expect(execute).not.toHaveBeenCalled();
        const valid = begin(execute);
        valid.request.emit('data', Buffer.from('{"source":"ok"}'));
        expect(() => valid.request.emit('end')).toThrow('supervisor failure');
        expect(valid.response.end).not.toHaveBeenCalled();
    });
});
