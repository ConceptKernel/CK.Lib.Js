// smoke-ownership.mjs — v1.6.4 R24: the ownership pre-flight and the attribution render.
// TDD: written FIRST, RED against v1.6.3 (no ownedBy in writeResult; no pre-flight; no crossOwner).
// Spec: SPEC.CK-LIB-JS.v1.6.4 §3 R24 + §4; SPEC.CK-DOOR.v1.6.4 §13.4 (R-33).
//
// WHAT THIS SUITE IS AND IS NOT. It proves the CLIENT renders an exposure and refuses to
// ORIGINATE a foreign-row write. It proves nothing about the door: measured 2026-09-04, the
// write SUCCEEDS server-side and rewrites createdBy to the patcher. This is a pattern guard,
// never a control (R24.5). The negative controls below are what stop it becoming a lie.
// Run: node tests/smoke-ownership.mjs
import { ConceptKernel } from '../ck.js';

let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✅', n); } else { fail++; console.log('  ❌', n); } };
const store = { ingest() {}, retire() {}, get: () => undefined };

// Synthetic fixtures. Offline tests exercise CLIENT logic against fabricated replies —
// real realm participant ids would add nothing and put private-realm identifiers in a public repo.
const MINE  = '11111111-1111-4111-8111-111111111111';
const OTHER = 'urn:ckp:participant:22222222-2222-4222-8222-222222222222';
const P = 'https://conceptkernel.org/ontology/v3.11/core#';

// A handle whose transport records every dispatch, and whose auth carries a verified sub.
const mkKernel = (replies, { sub = MINE, st = store } = {}) => {
  const calls = [];
  const k = new ConceptKernel('ckp://Kernel#t', {
    auth: { claims: { sub } },
    async dispatch(verb, _kernel, payload) { calls.push({ verb, payload }); return replies(verb, payload); },
  }, st, [], {});
  return { k, calls };
};
// instance.get reply for a row created by `by`
const rowBy = (by) => ({ ok: true, instance: { id: 'urn:ckp:pgck/kernel', body: { '@id': 'urn:ckp:pgck/kernel', [P + 'createdBy']: by } } });

console.log('R24.1 — every write reply surfaces ownedBy beside the other four stamps');
try {
  const { k } = mkKernel(() => ({ ok: true, id: 'organ-1', verified: true,
    createdBy: 'urn:ckp:participant:' + MINE, producedBy: 'urn:ckp:t/kernel/ck',
    sealedAtEpoch: 0, conformsToShape: P + 'OrganShape',
    ownedBy: 'urn:ckp:participant:00000000-0000-0000-0000-000000000000' }));
  const w = await k.create(P + 'Organ', { label: 'x' });
  ok('ownedBy is surfaced verbatim (measured: it is the ONE stamp a client can forge)',
     w.ownedBy === 'urn:ckp:participant:00000000-0000-0000-0000-000000000000');
} catch (e) { ok(`ownedBy surfaced (threw: ${e.message})`, false); }
try {
  const { k } = mkKernel(() => ({ ok: true, id: 'organ-1', verified: true }));
  const w = await k.create(P + 'Organ', { label: 'x' });
  ok('absent ownedBy reads null — never invented, never true', w.ownedBy === null);
} catch (e) { ok(`ownedBy null-honest (threw: ${e.message})`, false); }

console.log('R24.2 — update/retire/transition refuse to ORIGINATE a write against a foreign row');
for (const [name, run] of [
  ['update',     (k) => k.update('urn:ckp:pgck/kernel', { label: 'x' })],
  ['retire',     (k) => k.retire('urn:ckp:pgck/kernel', 'reason')],
  ['transition', (k) => k.transition('urn:ckp:pgck/kernel', 'retired')],
]) {
  try {
    const { k, calls } = mkKernel((verb) => verb === 'instance.get' ? rowBy(OTHER) : { ok: true, id: 'x' });
    let err = null; await run(k).catch((e) => { err = e; });
    ok(`${name}() throws on a row created by another participant`, !!err);
    ok(`${name}() names the door rule that permits it (CK-DOOR R-33)`, !!err && /R-33/.test(err.message));
    ok(`${name}() dispatched NO write — only reads`, !calls.some((c) => c.verb === `instance.${name}`));
  } catch (e) { ok(`${name} foreign-row guard (threw: ${e.message})`, false); }
}

console.log('R24.2 NEGATIVE CONTROL — the guard must NOT fire on my own row');
for (const [name, run] of [
  ['update', (k) => k.update('urn:ckp:pgck/kernel', { label: 'x' })],
  ['retire', (k) => k.retire('urn:ckp:pgck/kernel', 'reason')],
]) {
  try {
    const { k, calls } = mkKernel((verb) => verb === 'instance.get'
      ? rowBy('urn:ckp:participant:' + MINE) : { ok: true, id: 'urn:ckp:pgck/kernel', verified: true });
    const w = await run(k);
    ok(`${name}() on my OWN row proceeds (a guard that fires always is not a guard)`, w.ok === true);
    ok(`${name}() actually dispatched the write`, calls.some((c) => c.verb !== 'instance.get'));
  } catch (e) { ok(`${name} own-row negative control (threw: ${e.message})`, false); }
}

console.log('R24.2a — the guard stands down when it cannot KNOW, and the write proceeds');
try {
  const { k } = mkKernel((verb) => verb === 'instance.get'
    ? { ok: false, refused: true, sqlstate: '42704', error: 'no instance resolves' } : { ok: true, id: 'x' });
  const w = await k.update('urn:ckp:pgck/kernel', { label: 'x' });
  ok('a REFUSED pre-flight read does not substitute for the write refusal', w.ok === true);
} catch (e) { ok(`pre-flight refusal stands down (threw: ${e.message})`, false); }
try {
  const { k } = mkKernel((verb) => verb === 'instance.get' ? rowBy(OTHER) : { ok: true, id: 'x' }, { sub: null });
  const w = await k.update('urn:ckp:pgck/kernel', { label: 'x' });
  ok('an undeterminable own-sub stands down rather than guessing', w.ok === true);
} catch (e) { ok(`unknown-sub stands down (threw: ${e.message})`, false); }

console.log('R24.3 — { crossOwner: true } is the explicit, per-call opt-out');
try {
  const { k, calls } = mkKernel((verb) => verb === 'instance.get' ? rowBy(OTHER) : { ok: true, id: 'x', verified: true });
  const w = await k.update('urn:ckp:pgck/kernel', { label: 'x' }, { crossOwner: true });
  ok('crossOwner:true proceeds to the write', w.ok === true && calls.some((c) => c.verb === 'instance.update'));
} catch (e) { ok(`crossOwner opt-out (threw: ${e.message})`, false); }

console.log('R24.4 — the local throw is NOT dressed as a wire verdict');
try {
  const { k } = mkKernel((verb) => verb === 'instance.get' ? rowBy(OTHER) : { ok: true, id: 'x' });
  let err = null; await k.update('urn:ckp:pgck/kernel', { label: 'x' }).catch((e) => { err = e; });
  ok('refused is false — no server refused this; the client declined to send', !!err && err.refused === false);
  ok('sqlstate is null — a local refusal carries no substrate class', !!err && err.sqlstate === null);
  ok('no `reply` is attached — there is no reply, and inventing one would be the lie', !!err && err.reply === undefined);
} catch (e) { ok(`local-throw shape (threw: ${e.message})`, false); }

console.log('R24.5 — the guard says out loud that it is a pattern, not a control');
try {
  const { k } = mkKernel((verb) => verb === 'instance.get' ? rowBy(OTHER) : { ok: true, id: 'x' });
  let err = null; await k.update('urn:ckp:pgck/kernel', { label: 'x' }).catch((e) => { err = e; });
  ok('the message states the write WOULD SUCCEED (it does — that is the finding)', !!err && /would\s+SUCCEED/i.test(err.message));
  ok('the message names the attribution rewrite', !!err && /createdBy/.test(err.message));
  ok('the message names the escape hatch', !!err && /crossOwner/.test(err.message));
} catch (e) { ok(`guard honesty text (threw: ${e.message})`, false); }

// Issue #21 part 1. From pgCK 0.5.3 the AUTHOR of a record is the workspace; the chat is a label on
// the login. From 0.5.6 the door itself decides who may change a record and says so in its registry.
const WS = 'local-0123456789abcdef-notes', CHAT2 = `${WS}_chat-2`;
const door = ({ by, identity = null, codes = [], refusalsFail = false }) => (verb) => ({
  'instance.get': rowBy(by),
  'authority.mine': { ok: true, ...(identity ? { you: { identity } } : {}) },
  'surface.refusals': refusalsFail ? { ok: false, refused: true, sqlstate: '42704', error: 'unknown_affordance' }
    : { ok: true, refusals: codes.map((code) => ({ code })) },
}[verb] ?? { ok: true, id: 'r', verified: true });
const attempt = async (reply, act = (k) => k.update('r', { text: 'x' }), opts = { sub: CHAT2 }) => {
  const { k, calls } = mkKernel(reply, opts);
  let err = null; const w = await act(k).catch((e) => { err = e; });
  return { w, err, k, calls, wrote: calls.some((c) => /^instance\.(update|retire|transition)$/.test(c.verb)) };
};

console.log('#21 — a second chat may change what its own workspace made');
for (const [name, act] of [
  ['update', (k) => k.update('r', { text: 'x' })], ['retire', (k) => k.retire('r', 'why')], ['transition', (k) => k.transition('r', 'done')],
]) {
  const r = await attempt(door({ by: `urn:ckp:participant:${WS}`, identity: `urn:ckp:participant:${WS}` }), act);
  ok(`${name}() goes to the door`, !r.err && r.wrote);
}
{
  const r = await attempt(door({ by: 'urn:ckp:participant:local-0123456789abcdef-notes2', identity: `urn:ckp:participant:${WS}` }));
  ok('NEGATIVE CONTROL — another workspace of the same computer is still stopped (R24)', r.err?.localGuard === 'R24' && !r.wrote);
}

console.log('#21 — where the door judges, this client does not');
{
  const foreign = { by: OTHER, identity: `urn:ckp:participant:${WS}` };
  const refusal = { ok: false, refused: true, error: 'not_your_record', sqlstate: '42501', kernel: 'other-workspace' };
  const judging = door({ ...foreign, codes: ['not_your_record'] });
  const r = await attempt((verb) => (verb === 'instance.update' ? refusal : judging(verb)));
  ok("the door's refusal is returned, not a local guess", !r.err && r.w?.refused === true && r.w.kernel === 'other-workspace');
  const { k, calls } = mkKernel(judging, { sub: CHAT2 });
  await k.update('r', { text: 'x' }).catch(() => {}); await k.update('r', { text: 'y' }).catch(() => {});
  ok('the registry is read once per handle', calls.filter((c) => c.verb === 'surface.refusals').length === 1);
  const silent = await attempt(door({ ...foreign, codes: ['role_required'] }));
  ok('NEGATIVE CONTROL — a registry without the code keeps the guard', silent.err?.localGuard === 'R24' && !silent.wrote);
  const old = await attempt(door({ ...foreign, refusalsFail: true }));
  ok('NEGATIVE CONTROL — a door that has no registry keeps the guard', old.err?.localGuard === 'R24' && !old.wrote);
}

console.log('a write sends no reads whose answer changes nothing');
{
  const verbs = (calls) => calls.map((c) => c.verb).join(), mine = `urn:ckp:participant:${WS}`;
  // where the door judges, the write is sent whoever made the record, so nobody asks who did
  const { k, calls } = mkKernel(door({ by: mine, identity: mine, codes: ['not_your_record'] }), { sub: CHAT2 });
  await k.update('r', { text: 'x' });
  ok('the first write of a handle reads the registry and nothing else', verbs(calls) === 'surface.refusals,instance.update');
  calls.length = 0; await k.update('r', { text: 'y' }); await k.retire('r', 'why'); await k.transition('r', 'done');
  ok('every later one is one call: update, retire, transition', verbs(calls) === 'instance.update,instance.retire,instance.transition');

  const many = mkKernel(door({ by: OTHER, codes: ['not_your_record'] }), { sub: CHAT2 });
  await Promise.all([1, 2, 3].map((n) => many.k.update('r', { n })));
  ok('three first writes at once share one read of the registry', many.calls.filter((c) => c.verb === 'surface.refusals').length === 1 && many.calls.length === 4);

  // a registry that could not be read is no answer: it is asked again, and then counts
  let broken = true; const reply = door({ by: OTHER, codes: ['not_your_record'] });
  const later = mkKernel((verb) => { if (verb === 'surface.refusals' && broken) throw new Error('timed out'); return reply(verb); }, { sub: CHAT2 });
  const first = await later.k.update('r', { text: 'x' }).catch((e) => e); broken = false;
  const second = await later.k.update('r', { text: 'x' }).catch((e) => e);
  ok('an unreadable registry keeps the guard once, and is asked again', first.localGuard === 'R24' && second.ok === true);

  const plain = mkKernel(door({ by: `urn:ckp:participant:${MINE}`, codes: ['role_required'] }));
  await plain.k.update('r', { text: 'x' }); await plain.k.update('r', { text: 'y' });
  ok('NEGATIVE CONTROL — a door that does not judge: the record is read before each write', verbs(plain.calls) === 'surface.refusals,instance.get,instance.update,instance.get,instance.update');
  const cross = mkKernel(door({ by: OTHER }), { sub: CHAT2 }); await cross.k.update('r', { text: 'x' }, { crossOwner: true });
  ok('crossOwner: true asks nothing at all', verbs(cross.calls) === 'instance.update');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
