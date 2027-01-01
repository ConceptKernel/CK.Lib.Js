// smoke-connection.mjs — whose token, when, and what happens when the line is lost (#14).
// The REAL vendored NATS client runs here; only the socket is replaced, by a small door that speaks the
// protocol, takes the tokens it is told to take, and can close a live line.  Run: node tests/smoke-connection.mjs
import { CKClient } from '../ck-client.js';

let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✅', n); } else { fail++; console.log('  ❌', n); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 1500) => { for (const end = Date.now() + ms; Date.now() < end; await wait(5)) if (f()) return true; return false; };
const jwt = (sub, n = 1) => `h.${Buffer.from(JSON.stringify({ sub, n, exp: 9999999999 })).toString('base64url')}.s`;
const said = async (p) => { try { await p; return null; } catch (e) { return String(e?.message ?? e); } };

const door = { good: new Set(), shown: [], live: [], subs: [], sids: {}, published: [], raw: '', up: true };
const reset = (...good) => Object.assign(door, { good: new Set(good), shown: [], live: [], subs: [], sids: {}, published: [], raw: '', up: true });
globalThis.WebSocket = class {
  bufferedAmount = 0;
  constructor() {
    setTimeout(() => {
      if (!door.up) { this.onerror?.({ message: 'connection refused' }); return; }
      this.onopen?.(); this.say('INFO {"server_id":"x","version":"2.10.0","proto":1,"headers":true,"max_payload":1048576,"auth_required":true}\r\n');
    }, 0);
  }
  say(t) { this.onmessage?.({ data: new TextEncoder().encode(t).buffer }); }
  send(buf) {
    door.raw += new TextDecoder().decode(buf);
    for (const line of new TextDecoder().decode(buf).split('\r\n')) {
      if (line.startsWith('CONNECT ')) {
        const token = JSON.parse(line.slice(8)).auth_token ?? null;
        door.shown.push(token);
        if (!door.good.has(token)) { this.say("-ERR 'Authorization Violation'\r\n"); return this.end(); }
        door.live.push(this);
      } else if (line === 'PING') this.say('PONG\r\n');
      else if (line.startsWith('SUB ')) { const [, subject, sid] = line.split(' '); door.subs.push(subject); door.sids[subject] = sid; }
      else if (/^H?PUB /.test(line)) door.published.push(line.split(' ')[1]);
    }
  }
  end() { door.live = door.live.filter((s) => s !== this); setTimeout(() => this.onclose?.({ wasClean: false, reason: 'gone' }), 0); }
  close() { door.live = door.live.filter((s) => s !== this); }
};
const mk = (o = {}) => {
  const c = new CKClient({ kernel: 'demo', wssEndpoint: 'wss://test/wss', reconnectDelay: 20, dispatchTimeout: 400, ...o });
  c.errors = []; c.states = []; c.on('error', (e) => c.errors.push(e)); c.on('status', (s) => { if (c.states.at(-1) !== s.connection) c.states.push(s.connection); });
  return c;
};

console.log('ck-client.js — a connection needs a token, and says why there is none');
{
  reset(jwt('me'));
  ok('no tokenProvider: connect names it', /tokenProvider/.test(await said(mk().connect()) ?? ''));
  const why = await said(mk({ tokenProvider: async () => { throw new Error('the login page is down'); } }).connect());
  ok('a failing provider: its own error reaches the caller', /the login page is down/.test(why ?? ''));
  ok('a provider without a token: connect says so', /tokenProvider.*no token/i.test(await said(mk({ tokenProvider: async () => null }).connect()) ?? ''));
  ok('…and in none of these was the door contacted', door.shown.length === 0);
  reset(jwt('me'));
  ok('control: a token the door does not take is still the door\'s refusal', /authorization violation/i.test(await said(mk({ tokenProvider: async () => jwt('stranger') }).connect()) ?? '') && door.shown.length === 1);
}

console.log('ck-client.js — connect() on a client that is connected is the same line');
{
  // CK.activate(kernel, { transport }) connects the transport it is given, also when the app did so already.
  reset(jwt('me'));
  let asked = 0, events = 0;
  const c = mk({ tokenProvider: async () => { asked++; return jwt('me'); } });
  c.on('event', () => events++);
  const both = await Promise.all([c.connect(), c.connect()]);
  const subs = door.subs.length;
  ok('two at the same time: one dial, and both are told', both.join() === 'true,true' && asked === 1 && door.live.length === 1);
  ok('once more: true, without asking for a token or dialling', await c.connect() === true && asked === 1 && door.live.length === 1 && door.subs.length === subs && c.isConnected);
  await c.disconnect();
  ok('after disconnect() it dials anew', await c.connect() === true && asked === 2 && door.live.length === 1);
  await c.disconnect();
  ok('…and nothing stays open', door.live.length === 0);

  const d = mk({ reconnectDelay: 30_000, dispatchTimeout: 400, tokenProvider: async () => jwt('me') });
  await d.connect(); door.live[0].end();
  await until(() => d.connection === 'connecting');
  ok('during a redial it does not sit out the wait: the app said now', await Promise.race([d.connect(), wait(300).then(() => 'still waiting')]) === true && door.live.length === 1 && d.isConnected);
  door.published = []; d.dispatch('affordances', 'ckp://Kernel#demo', {}).catch(() => {});
  ok('…and a call goes out at once', await until(() => door.published.some((x) => x.endsWith('.action.affordances')), 200));
  await d.disconnect();

  const e = mk({ tokenProvider: async () => jwt('me') });
  const first = said(e.connect()); await e.disconnect();
  ok('disconnect() while connecting, then connect(): the second one counts', await e.connect() === true && /disconnected while connecting/.test(await first ?? '') && e.isConnected && door.live.length === 1);
  ok('…and the app is not shown an error of the first', !e.states.includes('error'));
  e.states = [];
  const leaving = e.disconnect(), back = e.connect();                 // a page that is left and opened again at once
  await leaving; await back; await wait(30);
  ok('connect() while disconnect() is still at it: connecting, connected, and one line', e.states.join(' ') === 'connecting connected' && door.live.length === 1);
  await e.disconnect();
}

console.log('ck-client.js — a lost line comes back with a NEW token');
{
  const first = jwt('me', 1), second = jwt('me', 2);
  reset(first);
  let asked = 0;
  const c = mk({ tokenProvider: async () => (++asked === 1 ? first : second) });
  await c.connect();
  const subs = door.subs.length;
  door.good = new Set([second]);                                     // the first one has expired
  const line = door.live[0]; line.say("-ERR 'User Authentication Expired'\r\n"); line.end();
  ok('it is up again', await until(() => door.live.length === 1 && c.isConnected && door.shown.length > 1));
  ok('the provider was asked again and its new token was shown', asked === 2 && door.shown.at(-1) === second);
  ok('the subscriptions are there again', await until(() => door.subs.length === subs * 2) && subs > 0);
  ok('the states say what happened', c.states.join(' ') === 'connecting connected disconnected connecting connected');
  c.dispatch('affordances', 'ckp://Kernel#demo', {}).catch(() => {});
  ok('a call goes out on the new line', await until(() => door.published.some((s) => s.endsWith('.action.affordances'))));
  await c.disconnect();
}
{
  reset(jwt('me'));
  let asked = 0;
  const c = mk({ tokenProvider: async () => { if (++asked === 2) throw new Error('offline for a moment'); return jwt('me'); } });
  await c.connect(); door.live[0].end();
  ok('a provider that fails once is asked again', await until(() => asked === 3 && c.isConnected && door.live.length === 1));
  ok('…and the failure was reported', c.errors.some((e) => /offline for a moment/.test(e.error)));
  door.live[0].end(); await until(() => !c.isConnected);
  const call = c.dispatch('instance.query', 'ckp://Kernel#demo', {}); call.catch(() => {});
  ok('a call made while the line is down goes out once it is back', await until(() => door.published.some((s) => s.endsWith('.action.instance.query'))));
  await c.disconnect();
}
{
  reset(jwt('me'));
  const c = mk({ tokenProvider: async () => jwt('me'), maxReconnectAttempts: 3 });
  await c.connect(); door.up = false; door.live[0].end();
  await until(() => c.states.at(-1) === 'connecting');
  const call = said(c.dispatch('affordances', 'ckp://Kernel#demo', {}, { timeout: 5000 }));
  ok('it gives up after maxReconnectAttempts and says so', await until(() => c.connection === 'disconnected' && c.errors.some((e) => e.scope === 'reconnect' && /3/.test(e.error))));
  ok('a call that waited for the line is told it was not sent', /not sent/i.test(await Promise.race([call, wait(300).then(() => 'still waiting')]) ?? ''));
}
{
  // Measured 2026-12-30: after a laptop woke, the clock of a door in Docker stayed behind for 21 to 43 s, and
  // the door refuses a token made now as one from the future. Ten tries a second apart were over before that.
  reset(jwt('me'));
  const c = mk({ tokenProvider: async () => jwt('me') });
  await c.connect(); door.good = new Set(); door.live[0].end();
  setTimeout(() => { door.good = new Set([jwt('me')]); }, 30 * 20);              // refused for 30 times the first wait
  ok('a door that refuses for a while after a sleep is still being dialled when it takes the token again', await until(() => c.isConnected && door.shown.length > 2, 3000));
  await c.disconnect();
  const waits = Array.from({ length: 10 }, (_, i) => new CKClient({ kernel: 'demo', wssEndpoint: 'wss://test/wss' })._redialDelay?.(i + 1) ?? NaN);
  ok('as shipped: the first try comes after 1 s, and the ten together last over a minute', waits[0] === 1000 && waits.reduce((a, b) => a + b) > 60_000);
  ok('…and no wait is longer than a call waits for its reply', Math.max(...waits) <= 10_000);
  const slow = new CKClient({ kernel: 'demo', wssEndpoint: 'wss://test/wss', reconnectDelay: 30_000 });
  ok('…except when the app itself asked for longer ones', slow._redialDelay?.(1) === 30_000 && slow._redialDelay?.(5) === 30_000);
}
{
  // Seen 2026-12-30: a sleeping laptop wakes for two seconds about every 15 minutes, and the wait that ran out
  // meanwhile ends at once. Each of those wakes cost a try, so a night used up all of them.
  reset(jwt('me'));
  const now = Date.now; let slept = 0, night = true;
  const c = mk({ tokenProvider: async () => { if (night) slept += 15 * 60_000; return jwt('me'); }, maxReconnectAttempts: 3 });
  const tries = () => c.errors.filter((e) => e.attempt).length;
  const soon = async (f, ms = 2000) => { for (const end = performance.now() + ms; performance.now() < end; await wait(5)) if (f()) return true; return false; };
  await c.connect(); Date.now = () => now() + slept;
  try {
    door.up = false; door.live[0].end();
    ok('tries made while the computer sleeps do not count: after 8 of 3 it is still dialling', await soon(() => tries() >= 8) && c.connection === 'connecting');
    night = false; const before = tries();
    ok('…once it is awake the count is the usual one, and it gives up', await soon(() => c.connection === 'disconnected' && c.errors.some((e) => /did not come back/.test(e.error))) && tries() - before <= 3);
    ok('a wait that a hidden browser tab stretches to a minute is not a sleep', await (async () => {
      reset(jwt('me')); let late = 0; const d = mk({ tokenProvider: async () => { late += 60_000; return jwt('me'); }, maxReconnectAttempts: 3 });
      await d.connect(); slept = 0; Date.now = () => now() + late; door.up = false; door.live[0].end();
      return await soon(() => d.connection === 'disconnected' && d.errors.some((e) => /did not come back/.test(e.error))) && d.errors.filter((e) => e.attempt).length === 3;
    })());
  } finally { Date.now = now; await c.disconnect(); }
}
{
  reset(jwt('me'));
  const c = mk({ tokenProvider: async () => jwt('me') });
  await c.connect(); await c.disconnect(); await wait(80);
  ok('disconnect() is final: nobody dials again', door.live.length === 0 && door.shown.length === 1 && c.connection === 'disconnected');
  const d = mk({ tokenProvider: async () => jwt('me') });
  await d.connect(); door.live[0].end(); await until(() => d.states.at(-1) === 'connecting'); await d.disconnect(); await wait(80);
  ok('…also when it comes in the middle of a redial', door.live.length === 0 && d.connection === 'disconnected');
  const e = mk({ tokenProvider: async () => jwt('me') });
  await e.connect(); const open = said(e.dispatch('instance.create', 'ckp://Kernel#demo', {}));
  await until(() => door.published.some((x) => x.endsWith('.action.instance.create'))); await e.disconnect();
  ok('a call still waiting for its reply is told so, and that it may have happened', /closed.*may have happened/i.test(await Promise.race([open, wait(600).then(() => 'still waiting')]) ?? ''));
}

console.log('ck-client.js — a call that was on its way when the line broke');
{
  reset(jwt('me'));
  const c = mk({ tokenProvider: async () => jwt('me'), dispatchTimeout: 3000 }); const late = []; c.on('late', (m) => late.push(m));
  await c.connect(); const open = said(c.dispatch('instance.create', 'ckp://Kernel#demo', {}));
  await until(() => door.published.length === 1);
  const sent = door.raw.slice(door.raw.indexOf('HPUB'));
  ok('the token is shown to connect and is in no message (CK-DOOR C7)', sent.includes('Trace-Id') && !sent.includes(jwt('me')) && !/authorization/i.test(sent));
  door.live[0].end();
  ok('it is told at once, and that it may have happened', /lost.*may have happened/i.test(await Promise.race([open, wait(300).then(() => 'still waiting')]) ?? ''));
  await until(() => c.isConnected && door.live.length === 1);
  const trace = /([\w-]+): (tx-[\w-]+)/.exec(door.raw), head = `NATS/1.0\r\n${trace[1]}: ${trace[2]}\r\n\r\n`, body = '{"ok":true,"id":"n1"}';
  door.live[0].say(`HMSG result.kernel.demo.instance.create ${door.sids['result.kernel.demo.>']} ${head.length} ${head.length + body.length}\r\n${head}${body}\r\n`);
  ok('…and its reply, when it still comes, is reported as late', await until(() => late.length === 1, 300) && JSON.stringify(late[0]).includes('n1'));
  await c.disconnect();
}

console.log('ck-client.js — it holds no password and no refresh token');
{
  const c = mk({ tokenProvider: async () => jwt('me') });
  ok('login() and logout() are gone', c.login === undefined && c.logout === undefined);
  for (const o of ['authEndpoint', 'realm', 'clientId', 'authenticator']) {
    let e = null; try { mk({ [o]: 'x' }); } catch (x) { e = x; }
    ok(`option '${o}' is refused by name`, new RegExp(`unknown option '${o}'`).test(e?.message ?? ''));
  }
}

console.log('ck-client.js — `client` names a page, so the door need not make it wait for another one of the same login');
{
  const heads = () => door.raw.split('HPUB ').slice(1).map((m) => m.split('\r\n\r\n')[0]);     // the headers of each call
  const call = async (c) => { const n = door.published.length; c.dispatch('affordances', 'ckp://Kernel#demo', {}).catch(() => {}); await until(() => door.published.length > n); };
  reset(jwt('me'));
  const named = mk({ client: 'tab-1', tokenProvider: async () => jwt('me') });
  await named.connect(); await call(named);
  door.live[0].end(); await until(() => door.shown.length === 2 && named.isConnected);
  await call(named);
  ok('its name goes with every call, also after the line was lost', heads().length === 2 && heads().every((h) => /^Ck-Client: tab-1$/m.test(h.replace(/\r/g, ''))));
  await named.disconnect();

  reset(jwt('me'));
  const plain = mk({ tokenProvider: async () => jwt('me') });
  await plain.connect(); await call(plain);
  ok('without a name none is made up: the door keeps the order of the whole login', heads().length === 1 && !/Ck-Client/i.test(heads()[0]));
  ok('…and no random id goes out under another name', !/X-Kernel-ID/i.test(heads()[0]));
  await plain.disconnect();

  const refused = (client) => { try { mk({ client }); return ''; } catch (e) { return e.message; } };
  // null is what sessionStorage gives for a name nobody stored; the door takes one that is too long for none
  for (const [what, v] of [['null', null], ['an empty one', ''], ['a number', 7], ['one with a space', 'tab 1'], ['one with a line break', 'a\r\nTrace-Id: x'], ['one of 129 characters', 'x'.repeat(129)]])
    ok(`a name that would not count is refused at once: ${what}`, /`client`/.test(refused(v)));
  ok('CONTROL — 128 characters are a name, and undefined is none given', refused('x'.repeat(128)) === '' && refused(undefined) === '');
}

console.log(`\n${fail === 0 ? '✅ PASS' : '❌ FAIL'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
