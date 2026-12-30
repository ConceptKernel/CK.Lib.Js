// smoke-ergonomics.mjs — Layer-1a ergonomics (#10): kill the verbosity the v1.5.4 proof gate exposed.
//   • lossless transition()  → { ok, from, to, allowed }  (no dropping to raw do())
//   • typed Ref fields       → result.urn / result.local  (no bare() surgery, no id-guessing)
//   • single-actor govern    → k.setTransitionMap / k.govern = propose→vote→apply q1 (no piri 5-way guess)
// Non-breaking: existing writeResult fields ({ok,id,verified,proof_digest}) stay; these are additive.
import { CK, ConceptKernel } from '../ck.js';

let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('  ✅', n); } else { fail++; console.log('  ❌', n); } };

// Mock pgCK: create returns a full @id; transition returns from/to (or allowed on illegal);
// governance simulates propose→vote→apply, deliberately returning the proposal id under ONE
// of the many field names to prove the client normalizes it.
function mockTransport() {
  const TASK = 'urn:ckp:demo/type/Task';
  return {
    async connect() {}, async close() {}, async affordances() { return []; }, subscribe() { return () => {}; },
    async dispatch(verb, kernelUrn, payload) {
      switch (verb) {
        case 'instance.create': {
          const id = 'task-1', at = payload.type + '#' + id;
          return { ok: true, id, verified: true, proof_digest: 'pf:' + id, result: { '@id': at, '@type': payload.type, ...payload } };
        }
        case 'instance.transition': {
          // Shapes grounded in the LIVE pgCK 0.4.21 seal-gate output: success = {ok,id,from,to,source,verified};
          // reject = {ok:false,error,from,to,source}. NB: the live reject did NOT carry `allowed` — so the client
          // treats `allowed` as OPTIONAL passthrough. This mock adds it to prove the client surfaces it WHEN sent.
          const ALLOWED = ['sealed', 'discarded'];
          if (!ALLOWED.includes(payload.to_state)) return { ok: false, error: 'invalid_transition', from: 'pending', to: payload.to_state, source: 'kernel', allowed: ALLOWED };
          return { ok: true, id: payload.id, from: 'pending', to: payload.to_state, source: 'kernel', verified: true };
        }
        case 'instance.update': return { ok: true, id: payload.id, verified: true, proof_digest: 'pf:up' };
        case 'kernel.propose_change': return { ok: true, op: payload.op, proposal_iri: 'ckp://Proposal#p-42', verified: true }; // only proposal_iri set
        case 'kernel.vote': return { ok: true, about: payload.about, quorum_met: true };
        case 'kernel.apply': return { ok: true, about: payload.about, state: 'applied', epoch: 2 };
        default: return { ok: false, error: 'unknown_affordance' };
      }
    },
  };
}

const activate = () => CK.activate('pgCK', { transport: mockTransport(), hydrate: false });
const TASK = 'urn:ckp:demo/type/Task';

console.log('lossless transition — { ok, from, to, allowed }');
{
  const k = await activate();
  const good = await k.transition('task-1', 'sealed');
  ok('legal move: ok + from + to surfaced', good.ok === true && good.from === 'pending' && good.to === 'sealed');
  const bad = await k.transition('task-1', 'nope');
  ok('illegal move: ok:false + allowed set surfaced', bad.ok === false && Array.isArray(bad.allowed) && bad.allowed.includes('sealed'));
  ok('from surfaced on the rejection too', bad.from === 'pending');
  await k.close();
}

console.log('typed Ref fields — result.urn / result.local (no bare() surgery)');
{
  const k = await activate();
  const c = await k.create(TASK, { title: 'probe' });
  ok('id preserved (non-breaking)', c.id === 'task-1');
  ok('.urn is the full @id', c.urn === TASK + '#task-1');
  ok('.local is the bare local part', c.local === 'task-1');
  await k.close();
}

console.log('single-actor governance sugar — propose→vote→apply q1, no piri guessing');
{
  const k = await activate();
  const p = await k.propose('set_transition_map', { targetClass: TASK, map: { pending: ['sealed'] } }, 1);
  ok('propose() exposes a normalized .iri', p.iri === 'ckp://Proposal#p-42');
  const applied = await k.setTransitionMap(TASK, { pending: ['sealed', 'discarded'] });
  ok('setTransitionMap runs the full dance → applied', applied.ok === true && applied.state === 'applied' && applied.epoch === 2);
  ok('applied carries the resolved proposal id', applied.proposal === 'ckp://Proposal#p-42');
  await k.close();
}

{
  // pgCK 0.6.2: the yes is recorded (ok:true), but what was agreed on is not what is here any more.
  const NO = { code: 'module_changed', sqlstate: '55000', hint: 'propose it again' }, asked = [];
  const k = new ConceptKernel('demo', { dispatch: async (v) => { asked.push(v);
    if (v === 'kernel.propose_change') return { ok: true, state: 'pending', proposal_iri: 'ckp://Proposal#p1' };
    if (v === 'kernel.vote') return { ok: true, state: 'rejected', value: 'approve', proposal: 'ckp://Proposal#p1', refusal: NO };
    return { ok: false, refused: true, sqlstate: '55000', error: 'proposal_not_pending' }; } }, { ingest() {}, retire() {}, get: () => undefined }, [], {});
  let e = null; try { await k.govern('adopt_module', { adopts: 'urn:ckp:module:x' }); } catch (x) { e = x; }
  ok('govern: a change turned down in the vote throws with the door\'s own reason, not with a later one', e?.code === 'module_changed' && e.sqlstate === '55000' && /propose it again/.test(e.message));
  ok('…and is not applied afterwards', !asked.includes('kernel.apply'));
  const raw = await k.vote('ckp://Proposal#p1', 'approve');
  ok('vote() itself gives the door\'s reply back whole', raw.ok === true && raw.state === 'rejected' && raw.refusal === NO);
}

{
  // A kernel may ask a reason of every vote (seen on pgCK's test door with try-strict), and a proposal is its proposer's yes.
  const sent = [], k = new ConceptKernel('demo', { dispatch: async (v, _u, p) => { sent.push([v, p]); return { ok: true, state: 'applied', proposal_iri: 'ckp://Proposal#p1' }; } }, { ingest() {}, retire() {}, get: () => undefined }, [], {});
  const last = () => JSON.stringify(sent.at(-1));
  await k.vote('ckp://Proposal#p1', 'reject', { reason: 'too early' });
  ok('vote() sends the reason', last() === JSON.stringify(['kernel.vote', { about: 'ckp://Proposal#p1', value: 'reject', reason: 'too early' }]));
  await k.vote('ckp://Proposal#p1', 'approve');
  ok('…and none when there is none', last() === JSON.stringify(['kernel.vote', { about: 'ckp://Proposal#p1', value: 'approve' }]));
  await k.propose('add_class', { class: 'urn:x' }, 1, { reason: 'needed' });
  ok('propose() sends it beside the detail', last() === JSON.stringify(['kernel.propose_change', { op: 'add_class', requires_quorum: 1, detail: { class: 'urn:x' }, reason: 'needed' }]));
  sent.length = 0;
  await k.govern('add_class', { class: 'urn:x' }, { reason: 'needed' });
  ok('govern() gives it to both its proposal and its vote', sent.length === 3 && sent[0][1].reason === 'needed' && sent[1][1].reason === 'needed' && !('reason' in sent[2][1]));
}

console.log('proposals() — what waits for an agreement (pgCK 0.6.3, tried on pgck\'s test door on 2026-12-30)');
{
  const sent = [], REPLY = { ok: true, kernel: 'demo', counts: { pending: 1, needsPerson: 1 }, more: 0, proposals: [{ id: 'ckp://Proposal#p1', op: 'add_property', state: 'pending', reason: 'why', shows: { records: { count: 2, unmet: 2 } } }] };
  let answer = REPLY;
  const k = new ConceptKernel('demo', { dispatch: async (v, _u, p) => { sent.push([v, p]); return answer; } }, { ingest() {}, retire() {}, get: () => undefined }, [], {});
  const last = () => JSON.stringify(sent.at(-1));
  const all = await k.proposals();
  ok('proposals() asks the door, and leaves the filter to it', last() === '["proposal.recall",{}]');
  ok('…and gives the reply back whole', all === REPLY);
  await k.proposals({ state: 'rejected', limit: 5 });
  ok('state and limit go along', last() === '["proposal.recall",{"state":"rejected","limit":5}]');
  await k.proposals({ id: 'ckp://Proposal#p1' });
  ok('one by its id', last() === '["proposal.recall",{"id":"ckp://Proposal#p1"}]');
  answer = { ok: false, refused: true, sqlstate: '42704', error: 'unknown_affordance', code: 'unknown_affordance', verb: 'proposal.recall' };
  let e = null; try { await k.proposals(); } catch (x) { e = x; }
  ok('a door that has no such read is a refusal, never an empty list', e?.refused === true && e.code === 'unknown_affordance');
}

console.log('callable Ref — create() returns a live handle bound to the new instance');
{
  const k = await activate();
  const t = await k.create(TASK, { title: 'probe' });
  ok('ref still carries the data fields (non-breaking)', t.ok === true && t.local === 'task-1');
  const tr = await t.transition('sealed');        // routes to k.transition(t.id, 'sealed') — no id juggling
  ok('ref.transition() works + stays lossless', tr.ok === true && tr.from === 'pending' && tr.to === 'sealed');
  const up = await t.update({ title: 'renamed' }); // routes to k.update(t.id, …)
  ok('ref.update() works', up.ok === true);
  await k.close();
}

{
  // Found by pgck-mcp on 2026-12-30: a handle derived with Object.create(k) was bypassed once somebody had asked
  // for k.adoption on the original, because the namespace is built once and bound to whoever asks first.
  const said = [], as = (who) => async (v) => { said.push(who + ' ' + v); return { ok: true, modules: [] }; };
  const k = new ConceptKernel('demo', { dispatch: as('original') }, { ingest() {}, retire() {}, get: () => undefined }, [], {});
  const first = { surface: k.surface, clock: k.clock, adoption: k.adoption };
  const d = Object.create(k); d.do = as('derived');
  await d.adoption.check(); await d.surface.check(); await d.clock.next({});
  ok('a derived handle speaks for itself in adoption, surface and clock, also when the original was asked first', said.length === 3 && said.every((x) => x.startsWith('derived ')));
  ok('…and each handle still gives the same object every time', k.adoption === first.adoption && k.surface === first.surface && k.clock === first.clock && d.adoption === d.adoption && d.adoption !== k.adoption);
}

console.log(`\nsmoke-ergonomics: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
