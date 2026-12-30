// tests/wire/release-confirm-1.7.0.mjs — v1.7.0 through the released surface, READ-ONLY.
//
// Confirms what 1.7.0 changes and a door can show: the app owns the token and it stays out of every message, a
// refusal arrives whole, a graph that is not there gives no verdict, and what waits for an agreement can be read.
// What needs a write or a lost line is covered offline (tests/smoke-connection.mjs, tests/smoke-adopt-ladder.mjs).
//
//   export NODE_EXTRA_CA_CERTS="$(mkcert -CAROOT)/rootCA.pem"
//   CK_DOOR=wss://<host>/wss CK_KERNEL=<seat> CK_TOKEN=<fresh bearer> node tests/wire/release-confirm-1.7.0.mjs
//
// READ-ONLY: no seal, no govern, no CK_BEAT. Safe on production.
// Exit: 0 GREEN · 44 RED-measured · anything else BROKEN.
import { CK, VERSION } from '../../ck.js';
import { CKClient } from '../../ck-client.js';

const { CK_DOOR: DOOR, CK_KERNEL: KERNEL, CK_TOKEN: TOKEN } = process.env;
if (!DOOR || !KERNEL || !TOKEN) { console.log('BROKEN — CK_DOOR, CK_KERNEL and CK_TOKEN are required'); process.exit(1); }

let pass = 0, fail = 0;
const ok = (id, name, c, detail = '') => { (c ? pass++ : fail++); console.log(`  ${c ? '✅' : '❌'} ${id} ${name}${detail ? ' — ' + detail : ''}`); };
const attempt = async (fn) => { try { return { v: await fn(), e: null }; } catch (e) { return { v: null, e }; } };

console.log(`release-confirm 1.7.0 — ${DOOR} · seat ${KERNEL} · lib ${VERSION}\n`);
ok('V1', 'VERSION is 1.7.0', VERSION === '1.7.0' && CK.VERSION === '1.7.0', VERSION);

console.log('the app owns the token');
{
  const { e } = await attempt(() => new CKClient({ kernel: KERNEL, wssEndpoint: DOOR }).connect());
  ok('V2', 'without a tokenProvider nothing is dialled: an error that names it', /tokenProvider/.test(e?.message ?? ''));
  const { e: e2 } = await attempt(() => new CKClient({ kernel: KERNEL, wssEndpoint: DOOR, authenticator: () => ({}) }));
  ok('V3', 'an option that is gone is refused by name, not ignored', /authenticator/.test(e2?.message ?? ''));
}
let asked = 0, k; const c = new CKClient({ kernel: KERNEL, wssEndpoint: DOOR, tokenProvider: async () => { asked++; return TOKEN; } });
try { await c.connect(); k = await CK.activate(KERNEL, { transport: c, hydrate: false }); }
catch (e) { console.log(`BROKEN — connect failed: ${e.message}`); process.exit(1); }
{
  const publish = c.nc.publish.bind(c.nc), carrying = []; let sent = 0;
  c.nc.publish = (s, d, o) => { sent++; for (const h of o?.headers?.keys() ?? []) if (o.headers.get(h).includes(TOKEN)) carrying.push(h); if (new TextDecoder().decode(d).includes(TOKEN)) carrying.push('(body)'); return publish(s, d, o); };
  const { v, e } = await attempt(() => k.doorIdentity());
  ok('V4', 'the door answers, and lawSurface === extversion', !e && v?.extversion != null && v.lawSurface === v.extversion, e ? e.message.slice(0, 90) : `extversion ${v.extversion} · build ${v.buildId ?? '?'}`);
  ok('V5', 'the token is asked for once per connect and is in no message', asked === 1 && sent > 0 && carrying.length === 0, carrying.length ? `IN ${carrying.join(' ')}` : `${sent} sent`);
}

console.log('a refusal arrives whole');
{
  const { e } = await attempt(() => k.get('urn:ckp:nothing:here'));
  ok('V6', "it throws with the door's code, its sqlstate and the full reply", e?.refused === true && !!e.code && !!e.sqlstate && e.reply?.ok === false, `${e?.code} · ${e?.sqlstate}`);
}

console.log('a graph that is not there');
{
  const { e } = await attempt(() => k.surface.same('urn:ckp:core', `urn:ckp:module:nothere-${Date.now()}`));
  ok('V7', 'gives no verdict', /exists:false|no row|R-40/.test(e?.message ?? ''), e ? e.message.slice(14, 90) : 'RETURNED A VERDICT');
}

console.log('what waits for an agreement (pgCK 0.6.3)');
{
  // A door before 0.6.3 has no such read. That is a refusal; an empty list would say that nothing waits.
  const { v, e } = await attempt(() => k.proposals());
  ok('V8', 'proposals() is the reply of the door, or its refusal', e ? e.code === 'unknown_affordance' && e.refused === true : v?.ok === true && Array.isArray(v.proposals) && v.counts != null,
     e ? `this door does not have it: ${e.code}` : `${v.proposals.length} shown · ${JSON.stringify(v.counts)}`);
}

await k.close?.();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 44 : 0);
