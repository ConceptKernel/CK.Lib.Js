// tests/wire/release-confirm-1.8.0.mjs — v1.8.0 through the released surface, READ-ONLY.
//
// Confirms what 1.8.0 changes and a door can show without a write: a page start asks for no snapshot, a page can have a
// name and it goes with every call, what was taken out is refused by name, get() gives the record after match(), and the
// dry run of an adoption takes two calls where the door says enough (pgCK 0.6.4).
// The writes are covered offline (tests/smoke-ownership.mjs, tests/smoke-adopt-ladder.mjs), and so is the list that comes
// in parts (tests/smoke-ck.mjs), because it needs the permission `snapshot`.
//
//   export NODE_EXTRA_CA_CERTS="$(mkcert -CAROOT)/rootCA.pem"
//   CK_DOOR=wss://<host>/wss CK_KERNEL=<seat> CK_TOKEN=<fresh bearer> node tests/wire/release-confirm-1.8.0.mjs
//   CK_MODULE = a module graph on this door (urn:ckp:module:wave when left out) · CK_WORD = a word match() finds
//
// READ-ONLY: no seal, no govern, no CK_BEAT. Safe on production.
// Exit: 0 GREEN · 44 RED-measured · anything else BROKEN.
import { CK, VERSION } from '../../ck.js';
import { CKClient } from '../../ck-client.js';

const { CK_DOOR: DOOR, CK_KERNEL: KERNEL, CK_TOKEN: TOKEN, CK_MODULE: MODULE = 'urn:ckp:module:wave', CK_WORD: WORD } = process.env;
if (!DOOR || !KERNEL || !TOKEN) { console.log('BROKEN — CK_DOOR, CK_KERNEL and CK_TOKEN are required'); process.exit(1); }

let pass = 0, fail = 0, open = 0;
const ok = (id, name, c, detail = '') => { (c ? pass++ : fail++); console.log(`  ${c ? '✅' : '❌'} ${id} ${name}${detail ? ' — ' + detail : ''}`); };
const not = (id, name, why) => { open++; console.log(`  ·  ${id} ${name} — NOT EXERCISED: ${why}`); };
const attempt = async (fn) => { try { return { v: await fn(), e: null }; } catch (e) { return { v: null, e }; } };
const tokenProvider = async () => TOKEN;

console.log(`release-confirm 1.8.0 — ${DOOR} · seat ${KERNEL} · lib ${VERSION}\n`);
ok('V1', 'VERSION is 1.8.0', VERSION === '1.8.0' && CK.VERSION === '1.8.0', VERSION);

// Every call that leaves, with its headers: the verb is the end of the subject.
const watch = (c) => {
  const sent = [], publish = c.nc.publish.bind(c.nc);
  c.nc.publish = (s, d, o) => { sent.push({ verb: s.split('.action.').pop(), head: Object.fromEntries((o?.headers?.keys() ?? []).map((h) => [h, o.headers.get(h)])) }); return publish(s, d, o); };
  return sent;
};
const start = async (more) => {
  const c = new CKClient({ kernel: KERNEL, wssEndpoint: DOOR, tokenProvider, ...more });
  await c.connect(); const sent = watch(c), k = await CK.activate(KERNEL, { transport: c });
  return { k, sent };
};

console.log('a page start, and its name');
const name = `release-confirm-${crypto.randomUUID()}`;
let k, sent;
try { ({ k, sent } = await start({ client: name })); } catch (e) { console.log(`BROKEN — connect failed: ${e.message}`); process.exit(1); }
ok('V2', 'it asks for no snapshot', sent.length > 0 && !sent.some((x) => x.verb === 'instance.snapshot'), sent.map((x) => x.verb).join(' '));
{
  const { v, e } = await attempt(() => k.doorIdentity());
  ok('V3', 'the door answers a page that has a name', !e && v?.extversion != null && v.lawSurface === v.extversion, e ? e.message.slice(0, 90) : `extversion ${v.extversion} · build ${v.buildId ?? '?'}`);
  ok('V4', 'the name goes with every call, and X-Kernel-ID with none', sent.every((x) => x.head['Ck-Client'] === name && !('X-Kernel-ID' in x.head)), `${sent.length} sent`);
  const plain = await start({}); await plain.k.close?.();
  ok('V5', 'without the option no name is made up', plain.sent.length > 0 && plain.sent.every((x) => !('Ck-Client' in x.head)), `${plain.sent.length} sent`);
}

console.log('refused by name, before anything is sent');
{
  const before = sent.length;
  const { e: a } = await attempt(async () => new CKClient({ kernel: KERNEL, wssEndpoint: DOOR, tokenProvider, client: 'two words' }));
  ok('V6', 'a page name the door could not use', /`client` must be/.test(a?.message ?? ''));
  const { e: b } = await attempt(() => CK.activate(KERNEL, { wssEndpoint: DOOR, tokenProvider, hydrate: true }));
  ok('V7', 'hydrate: true', /hydrate cannot be true/.test(b?.message ?? ''));
  const { e: s } = await attempt(() => k.snapshot('mine'));
  ok('V8', 'snapshot() with a scope', /takes no scope/.test(s?.message ?? '') && sent.length === before);
}

console.log('get() after match()');
{
  const { v: rows, e } = await attempt(() => k.match(WORD ?? KERNEL));
  const row = (Array.isArray(rows) ? rows : []).find((r) => r?.id ?? r?.['@id']);
  if (e || !row) not('V9', 'it gives the record, not the search row', e ? `match() was refused: ${e.code ?? e.message.slice(0, 60)}` : 'nothing found, give CK_WORD');
  else {
    const { v, e: g } = await attempt(() => k.get(row.id ?? row['@id']));
    ok('V9', 'it gives the record, not the search row', !g && !!v && !('rank' in v) && Object.keys(v).length > 3, g ? g.message.slice(0, 90) : `${Object.keys(v ?? {}).length} fields`);
  }
}

console.log('the dry run of an adoption');
{
  const before = sent.length, { v, e } = await attempt(() => k.adoption.dryRun({ adopts: MODULE })), verbs = sent.slice(before).map((x) => x.verb);
  const { v: said } = await attempt(() => k.adoption.check({ adopts: MODULE }));
  if (e) ok('V10', 'it comes back', false, e.message.slice(0, 90));
  else if (said?.epoch == null || said?.available === undefined) ok('V10', 'it comes back; this door says less than pgCK 0.6.4, or the module is adopted, so it is asked as before', Array.isArray(v.findings), `${verbs.length} calls: ${verbs.join(' ')}`);
  else ok('V10', 'two calls, where the door says enough', Array.isArray(v.findings) && verbs.length === 2, verbs.join(' '));
}

await k.close?.();
console.log(`\n${pass} passed, ${fail} failed${open ? `, ${open} not exercised` : ''}`);
process.exit(fail ? 44 : 0);
