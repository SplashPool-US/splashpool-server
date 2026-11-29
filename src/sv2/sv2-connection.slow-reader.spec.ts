import { EventEmitter } from 'events';

import { DEFAULT_MAX_SEND_BUFFER_BYTES, DEFAULT_WRITE_TIMEOUT_SECONDS, Sv2Connection } from './sv2-connection';

// A client that stops reading: our writes stall (the write callback never
// fires) and Node's send buffer grows. The connection must close, by the
// write timeout or the send-buffer cap, and never hold memory for it.
// Noise is stubbed (frames go out as they are); the socket is fake, with
// write callbacks and writableLength under the test's control.

class SlowSocket extends EventEmitter {
    remoteAddress = '192.0.2.9';
    destroyed = false;
    writableEnded = false;
    writableLength = 0;
    /** Callbacks of writes the client has not read yet. */
    stalled: ((err?: Error) => void)[] = [];
    /** When true, every write completes on the next tick (a healthy client). */
    healthy = false;
    writes: Buffer[] = [];
    write = jest.fn((data: Buffer, cb?: (err?: Error) => void) => {
        this.writes.push(data);
        if (this.healthy) {
            setImmediate(() => cb?.());
        } else {
            this.writableLength += data.length;
            this.stalled.push(cb);
        }
        return this.healthy;
    });
    setTimeout = jest.fn();
    destroy = jest.fn(() => {
        if (this.destroyed) return this;
        this.destroyed = true;
        // As Node does: unsent writes fail.
        const cbs = this.stalled.splice(0);
        setImmediate(() => cbs.forEach(cb => cb?.(new Error('ERR_STREAM_DESTROYED'))));
        return this;
    });
    /** The client reads everything waiting. */
    drainAll() {
        const cbs = this.stalled.splice(0);
        this.writableLength = 0;
        cbs.forEach(cb => cb?.());
    }
}

function makeConnection(options: { writeTimeoutSeconds?: number, maxSendBufferBytes?: number } = {}) {
    const socket = new SlowSocket();
    const reporter = { junk: jest.fn() };
    const conn = new Sv2Connection(socket as any, {} as any, {
        staticKey: { secretKey: Buffer.alloc(32, 1), publicKey: Buffer.alloc(64, 2) } as any,
        certificate: () => Buffer.alloc(74),
        logShares: false,
        connLog: true,
        authTimeoutSeconds: 0,
        writeTimeoutSeconds: options.writeTimeoutSeconds,
        maxSendBufferBytes: options.maxSendBufferBytes,
    }, reporter as any);
    clearTimeout((conn as any).handshakeTimer);
    (conn as any).noise = { encryptFrame: (f: Buffer) => f };
    (conn as any).state = 'setup';
    return { conn, socket, reporter };
}

const frame = (n = 100) => Buffer.alloc(n, 0xab);
const reason = (conn: Sv2Connection) => (conn as any).closeReason;

describe('Sv2Connection: clients that stop reading', () => {
    let logSpy: jest.SpyInstance;
    beforeEach(() => {
        logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });
    afterEach(() => {
        logSpy.mockRestore();
        jest.useRealTimers();
    });

    it('defaults: 30 s and 256 KiB', () => {
        expect(DEFAULT_WRITE_TIMEOUT_SECONDS).toBe(30);
        expect(DEFAULT_MAX_SEND_BUFFER_BYTES).toBe(256 * 1024);
    });

    it('a healthy client: 1,000 frames all written, nothing pending, never closed', async () => {
        const { conn, socket } = makeConnection();
        socket.healthy = true;
        const results = await Promise.all(Array.from({ length: 1000 }, () => conn.send(frame(5000))));
        expect(results.every(r => r === true)).toBe(true);
        expect((conn as any).pendingWrites.size).toBe(0);
        expect(socket.destroy).not.toHaveBeenCalled();
        expect(reason(conn)).toBeNull();
    });

    it('a stalled write closes the connection at 30 s, not before; the send resolves false', async () => {
        jest.useFakeTimers();
        const { conn, socket, reporter } = makeConnection();
        const p = conn.send(frame());
        await jest.advanceTimersByTimeAsync(29_999);
        expect(socket.destroy).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(1);
        expect(socket.destroy).toHaveBeenCalledTimes(1);
        expect(reason(conn)).toBe('write-timeout');
        await expect(p).resolves.toBe(false);
        // Not junk: a real miner on bad Wi-Fi can hit this too.
        expect(reporter.junk).not.toHaveBeenCalled();
        // Nothing more is written once closed.
        const before = socket.write.mock.calls.length;
        await expect(conn.send(frame())).resolves.toBe(false);
        expect(socket.write.mock.calls.length).toBe(before);
    });

    it('the timer follows the OLDEST unsent write', async () => {
        jest.useFakeTimers();
        const { conn, socket } = makeConnection();
        const first = conn.send(frame());
        await jest.advanceTimersByTimeAsync(10_000);
        socket.drainAll(); // the client reads the first one at 10 s
        await expect(first).resolves.toBe(true);
        await jest.advanceTimersByTimeAsync(10_000);
        void conn.send(frame()); // a second one at 20 s stalls
        await jest.advanceTimersByTimeAsync(20_000); // t = 40 s: 20 s since the second
        expect(socket.destroy).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(10_000); // t = 50 s: 30 s since the second
        expect(reason(conn)).toBe('write-timeout');
    });

    it('a client that keeps reading slowly but steadily is never closed', async () => {
        jest.useFakeTimers();
        const { conn, socket } = makeConnection();
        for (let i = 0; i < 100; i++) {
            void conn.send(frame());
            await jest.advanceTimersByTimeAsync(20_000);
            socket.drainAll();
        }
        expect(socket.destroy).not.toHaveBeenCalled();
        expect((conn as any).pendingWrites.size).toBe(0);
    });

    it('going over the send-buffer cap closes at once and writes nothing more', async () => {
        const { conn, socket } = makeConnection({ maxSendBufferBytes: 1000 });
        socket.writableLength = 990;
        const atCap = conn.send(frame(10)); // stalls (the client is not reading)
        // 990 + 10 = 1000: exactly at the cap is allowed.
        expect(socket.write).toHaveBeenCalledTimes(1);
        expect(socket.destroy).not.toHaveBeenCalled();
        const writes = socket.write.mock.calls.length;
        await expect(conn.send(frame(1))).resolves.toBe(false);
        expect(socket.write.mock.calls.length).toBe(writes);
        expect(reason(conn)).toBe('send-buffer-full');
        expect(socket.destroy).toHaveBeenCalledTimes(1);
        await expect(atCap).resolves.toBe(false); // closed before the client read it
    });

    it('the default cap holds about 50 extended jobs, then closes', async () => {
        const { conn, socket } = makeConnection();
        let sent = 0;
        while (!socket.destroyed && sent < 1000) {
            void conn.send(frame(5000));
            sent++;
        }
        expect(reason(conn)).toBe('send-buffer-full');
        expect(socket.writableLength).toBeLessThanOrEqual(DEFAULT_MAX_SEND_BUFFER_BYTES);
        expect(sent).toBe(Math.floor(DEFAULT_MAX_SEND_BUFFER_BYTES / 5000) + 1);
    });

    it('closing resolves every unsent write as false and leaves no timer behind', async () => {
        jest.useFakeTimers();
        const { conn } = makeConnection();
        const pending = [conn.send(frame()), conn.send(frame()), conn.send(frame())];
        expect(jest.getTimerCount()).toBe(1); // one timer for all of them
        await conn.onClosed(false, false);
        await expect(Promise.all(pending)).resolves.toEqual([false, false, false]);
        expect((conn as any).pendingWrites.size).toBe(0);
        expect(jest.getTimerCount()).toBe(0);
    });

    it('the reason shows in the Splash conn line', async () => {
        jest.useFakeTimers();
        const { conn } = makeConnection();
        void conn.send(frame());
        await jest.advanceTimersByTimeAsync(30_000);
        await conn.onClosed(false, false);
        const lines = logSpy.mock.calls.map(c => `${c[0]}`);
        expect(lines.some(l => l.startsWith('SV2: closing ip=192.0.2.9: a write waited 30 s'))).toBe(true);
        expect(lines.some(l => l.includes('Splash conn: ip=192.0.2.9') && l.includes('reason=write-timeout') && l.includes('proto=sv2'))).toBe(true);
    });

    it('a custom write timeout is used', async () => {
        jest.useFakeTimers();
        const { conn, socket } = makeConnection({ writeTimeoutSeconds: 5 });
        void conn.send(frame());
        await jest.advanceTimersByTimeAsync(4_999);
        expect(socket.destroy).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(1);
        expect(reason(conn)).toBe('write-timeout');
    });
});
