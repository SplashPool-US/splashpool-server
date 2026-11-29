import { EventEmitter } from 'events';

import { ellswiftKeygen } from './ellswift';
import { NoiseInitiator } from './noise';
import { looksLikeJsonLine, Sv2Connection } from './sv2-connection';

class FakeSocket extends EventEmitter {
    destroyed = false;
    remoteAddress = '::ffff:203.0.113.5';
    written: Buffer[] = [];
    destroy() {
        if (!this.destroyed) {
            this.destroyed = true;
            this.emit('close', false);
        }
    }
    write(b: Buffer) {
        this.written.push(b);
        return true;
    }
    setNoDelay() { return this; }
}

describe('Sv2Connection: wrong protocol on the SV2 port', () => {
    let socket: FakeSocket;
    let reporter: { accepted: jest.Mock, junk: jest.Mock };
    let log: jest.SpyInstance;
    const staticKey = ellswiftKeygen();
    const make = () => new Sv2Connection(socket as any, {} as any,
        { staticKey, certificate: () => Buffer.alloc(74), logShares: false, connLog: true, authTimeoutSeconds: 0 }, reporter);

    beforeEach(() => {
        socket = new FakeSocket();
        reporter = { accepted: jest.fn(), junk: jest.fn() };
        log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });
    afterEach(() => jest.restoreAllMocks());

    it('a V1 miner (JSON subscribe) is closed as a protocol mismatch', async () => {
        const c = make();
        socket.emit('data', Buffer.from(JSON.stringify({ id: 1, method: 'mining.subscribe', params: ['bitaxe'] }) + '\n'));
        expect(socket.destroyed).toBe(true);
        expect(reporter.junk).toHaveBeenCalledWith('protocol');
        await c.onClosed(false, false);
        expect(log.mock.calls.map(a => a[0]).join('\n')).toContain('reason=wrong-protocol-v1');
    });

    it('a real SV2 handshake is not touched', () => {
        make();
        socket.emit('data', new NoiseInitiator().act1());
        expect(socket.destroyed).toBe(false);
        expect(reporter.junk).not.toHaveBeenCalled();
        expect(socket.written.length).toBe(1);
    });

    it("a real SV2 handshake whose random key starts with '{' is not mistaken for V1", () => {
        let act1: Buffer;
        for (let i = 0; i < 20000; i++) {
            act1 = new NoiseInitiator().act1();
            if (act1[0] === 0x7b) break;
        }
        expect(act1[0]).toBe(0x7b);
        make();
        socket.emit('data', act1);
        expect(socket.destroyed).toBe(false);
        expect(reporter.junk).not.toHaveBeenCalled();
        expect(socket.written.length).toBe(1);
    });
});

describe('looksLikeJsonLine', () => {
    it.each([
        ['a V1 subscribe line', Buffer.from('{"id":1,"method":"mining.subscribe","params":["bitaxe"]}\n'), true],
        ['a partial JSON chunk', Buffer.from('{"id":1,"met'), true],
        ["'{' then binary", Buffer.concat([Buffer.from([0x7b]), Buffer.alloc(63, 0x00)]), false],
        ["'{' then high bytes", Buffer.from([0x7b, 0x22, 0xff, 0x80]), false],
        ['not starting with {', Buffer.from('GET / HTTP/1.1\r\n'), false],
        ['empty', Buffer.alloc(0), false],
    ])('%s -> %s', (_what, data, expected) => {
        expect(looksLikeJsonLine(data)).toBe(expected);
    });
});
