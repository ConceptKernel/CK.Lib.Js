# Changelog

All notable changes to CK.Lib.Js are documented here.

## [1.8.0] — 2027-01-01

**Fewer calls, and a page that waits only for itself.** 16 suites, 533 checks, 0 failed. Update from 1.7.0 if you call `get()` after
`match()` or `snapshot()`: 1.7.0 can hand you the search row instead of the record.

Three things can break an app: `hydrate: true` throws, `snapshot()` throws when it is given a `scope`, and the receipt of
`adoption.propose()` has no `dryRun` any more.

- **Fewer calls for a write.** `update()`, `retire()` and `transition()` first read a record the page did not have yet, and a chat
  of a workspace also asked who it is, before every write. Where the door itself decides who may change a record
  (`not_your_record`, from pgCK 0.5.6) the write was sent whatever the answer, so these reads are gone: one call instead of two
  or three, after one read of the door's refusals per handle. For a record the page had just made with `create()` it was one call
  before too. Doors that do not decide it keep the client's guard and its reads.
- **`adoption.propose()` is one call.** It made four checks of its own first, and the door (pgCK 0.6.2) makes them all when a
  change is proposed. What was thrown before is now the door's refusal and comes back whole: `unknown_module`,
  `digest_mismatch`, or `missing_param` where the door noted no digest and you have to give `sourceDigest`. The receipt has no
  `dryRun` any more, and `digestSource` is `recorded` or, for a digest you gave, `supplied`. `transcribed` is not needed here.
  `replaces` goes to the door as you give it, a module name there is refused with `unknown_instance`.
  To look before proposing there is `adoption.dryRun()`. `adoption.adopt()` checks as before.
- **`adoption.adopt()` is four calls instead of six** on a door with pgCK 0.6.4 or newer, and `adoption.dryRun()`
  two instead of four. `adoption.check` says the kernel's epoch and the digest of a module that is not adopted yet (`available`)
  there, so `surface.check` and one of the two validations go. Older doors are asked as before. `seat.state` in the report is
  `null` where `surface.check` was not needed.
- **`get()` gives the record after `match()` and `snapshot()` too.** Their rows only name records (`{id, label, rank}` and
  `{id, type}`), but they were put in the cache, and `get()` then handed out that row and did not ask the door. They are not put
  there any more.
- **A page start is one call less.** `CK.activate()` asked for `instance.snapshot` every time. Until pgCK 0.6.3 the door refused it
  to every page, and it never held the records, only their ids and types. `hydrate: false` is still accepted and says what every
  start does now. `hydrate: true` throws. To fill the cache, read what the page shows with `query()`.
- **A page can have a name, and then waits only for itself.** The door keeps the order of all calls of a login, so two tabs of one
  person wait for each other. The new option `client` goes with every call as the header `Ck-Client`, and from pgCK 0.6.5
  the order is kept per login and name. Keep the name across a reload of the page; the README shows how. Without
  the option nothing changes: the library makes no name up. A name the door could not use throws when the client is made. The
  header `X-Kernel-ID`, a random id that nothing read, is gone.
- **`snapshot()` collects a list that comes in parts.** Over 1 MB, about 10,000 records, the list never arrived and the call ran into
  its timeout. From pgCK 0.6.5 the door gives it in parts to whoever asks for them. `snapshot()` asks, and returns them as one list
  or throws if a part fails. It no longer takes a `scope`, which no door ever read, and throws if it gets one.
- README: how to load a second version of the library in a running process, and why a tab waits for another one with the same login.

## [1.7.0] — 2026-12-30

**The app owns the token, and a module can be adopted by agreement.** 16 suites, 488 checks, 0 failed. Update from any
earlier version: before this one the login token was in the headers of every message a client sent.

**Security**

- **The token is no longer in every message.** `ck-client.js` put `Authorization: Bearer <token>` in the headers of each call.
  It is now shown once, when connecting, and appears in no message.

**Removed — this can break an app**

- `login()`, `logout()` and the options `authEndpoint`, `realm`, `clientId` and `authenticator`. The client holds no password and
  no refresh token and makes no HTTP call. Pass **`tokenProvider`**, a function that returns the current token. It is required, and
  an option that no longer exists is refused by name. (#14)
- `germinate()` no longer insists on `projectKind`. It sends what it is given; a door that needs the value says so.

**Added**

- `adoption.propose()` and `adoption.proposeDrop()`: adopt or remove a module by agreement, for a kernel where others have a say
  (**needs pgCK 0.6.2**). `state` is `applied` or `pending`; while it is `pending` there is nothing to load. A plain `adopt()` in such
  a kernel comes back with the door's refusal `needs_agreement`, whole.
- `proposals()`: what waits for an agreement, why it was proposed, who has agreed and what it would change, as the door says
  it. `proposeDrop()` takes a list as well. (**Both need pgCK 0.6.3**, which is not released yet. A door without them refuses, and
  `proposals()` then throws. It never returns an empty list for a refusal.)
- `vote()`, `propose()`, `govern()`, `adoption.propose()` and `adoption.proposeDrop()` take a `reason`. A kernel can demand one of
  every vote.
- `adoption.dryRun()` reports `door_refuses` when the door says beforehand that it would refuse (pgCK 0.6.1).

**Changed**

- **Lost lines.** `tokenProvider` is asked again for every try, so an expired token is not shown twice. The waits double up to 10 s,
  ten tries last 75 s, and tries made while the computer slept do not count. A call that was waiting for a reply learns at once
  that the line is gone.
- **A refusal by the broker** ends the call it belongs to at once, instead of at its timeout. (#20)
- **Replies come back whole**, refusals and successful writes alike. A fixed list of fields used to drop what the door learned to say
  later. Errors carry the door's `code`. (#21)
- **Whose record it is** is for the door to say, where it does (`not_your_record`, from pgCK 0.5.6). The client's own guard stays for
  doors that do not. (#21)
- `surface.same()` believes the door's `exists` (pgCK 0.6.0) and gives no verdict on a graph that is not there.
- `govern()` throws with the door's own reason when a vote is counted but the change is turned down.

**Fixed**

- **Connecting twice opened two lines.** `CK.activate(kernel, { transport })` dialled again when the app had already connected that
  transport. Every event then arrived twice, and the first line stayed open after `close()`. `connect()` on a connected client is now
  the same line; for a new token, `disconnect()` and `connect()`.
- The options `hydrate`, `discoveryTimeout`, `replaceById`, `dedupBySeq` and `recentCapacity` of `CK.activate()` were refused as unknown
  unless a transport was passed in.
- `surface`, `clock` and `adoption` of a handle derived with `Object.create()` spoke for the original handle.

**Confirmed on a live door.** `door-confirm`, `door-suite` and the new `release-confirm-1.7.0`, all read-only, on pgCK 0.6.2. The
calls for modules by agreement and for proposals were tried on a test door with pgCK 0.6.2 and with 0.6.3 before its release.
Not tried: a page in a browser.

## [1.6.6] — 2026-09-12

**The alignment release — two documents that were never written, and a header that described the
wrong version.** Built against `SPEC.CK-DOOR.v1.6.6` and pgCK's `to-CKLIBJS-PASS-17` (fourteen
answers to two unanswered letters) and `to-PGCK-MCP-4` (the uptake note measuring that a client
embedding this library exposes none of its facades). 15 suites, **372 passed / 0 failed**, every
change RED-first.

**Wire-confirmed 2026-09-12 on `pgck.localhost`** (extversion **0.4.112**, `engineIdentity` agree,
law structural `2a7b14d81aab3037…` / 31 NodeShapes, registry `a6241916879c67e9…` / 65 codes). The
bench had been rebuilt on 2026-09-10 and taken the seat with it, so the kernel was **re-germinated
first** — `urn:ckp:project:ck-lib-js` (`projectKind "shared"`) and `urn:ckp:ck-lib-js/kernel`,
`kernel_graph` 0 → 30 quads, `state` named → germinated. Gate 1 **exit 0**; gate 2 **PROVEN** with
the `>` canary **REFUSED** (so the GRANTED rows mean something); `release-confirm-1.6.6` **9 / 0**.
Gate 2 asserts the door serves the exact tree under test, so those results speak for v1.6.6.

**The release confirmation went RED first, and that is the point.** Its negative control — *an
absent graph must never yield a verdict* — **failed**, because the door **minted the graph during
that very read** and answered a row for it, leaving the client one step from returning `DIFFERENT`
with `proof: true` about a graph that did not exist until the assertion ran. That is CK-DOOR
**R-40**, which until today was `[source]` (pgCK reading their own SQL) and is now **reproduced on
the wire from the client side**. The offline suite could never have caught it: this kit's fake
dispatcher returns no row for an unknown IRI — the *correct* behaviour — so the fake was more
honest than the substrate. Fixed client-side below; the door defect is filed and is pgCK's.

**Added**

- **`k.surface.same(iriA, iriB)`** — graph comparison as a **labelled two-plane verdict, never a
  boolean**. Two `surface.grounding` reads, two digest planes: unequal *structural* digests
  **prove** two graphs differ (`verdict:'DIFFERENT'`, `proof:true`); equal ones are strong
  evidence of isomorphism and **not** proof (`'ISOMORPHIC_LIKELY'`, `proof:false`) — first-degree
  blank-node signatures, not RDFC-1.0. `copyDigest` equality adds "byte-identical in this store"
  and moves on reload, so it is never cross-bench identity. The method is named beside every
  number and the door's own `verdictAsymmetry` text rides verbatim. A graph the door answers no
  row for **throws** — nothing to compare is not a verdict. The client composes no digest and
  upgrades no verdict.
- **`k.clock.tick().scoreKind`** — the score's *kind*, read **structurally off the reply's own
  `law`**, never computed and never a threshold: `'decayed'` only when the law names a decay
  constant, `'undecayed-sum'` otherwise, with a note carrying the containment (nothing acts on a
  score). A consumer renders an undecayed sum as a counter under quarantine, never as a bounded
  score.

**Documented — the release is mostly this**

- **`SPEC.CK-OPERATIONS.v1.6.6` §5, the wrapping contract.** For the consumer §§1–4 never
  addressed: a program that embeds a kernel handle and re-exposes it to someone else. Names every
  facade, **what each receipt carries that a raw dispatch does not**, and the rule that a wrapper
  exposing only the raw verb has re-exposed the wire while withholding every rung this library
  exists to add. States capability probing client-side — **probe the object, never a version
  string** — and warns that `k.capabilities()` reports the *door's* affordances and is not a
  facade probe.
- **`SPEC.CK-DOOR.v1.6.6`**, a forward index rather than a copy, because copying is how the
  previous one broke: **v1.6.5's header was byte-identical to v1.6.4's**, naming the wrong client
  version, the wrong supersedes chain and a substrate floor two patch levels below the one its
  own new section was measured at. Also marks **R-29.1 UNMET** (a requirement this project had
  asserted as met — measured absent across five calls on two seats), adds **R-40** (a read must
  not mint substrate state), records the decided cure for R-39, and refines the germination row:
  germination is existence *for a name the door can already admit*.

**Fixed**

- **`PROVENANCE.md`'s release checklist named two of four version carriers.** It omitted
  `ck.js::VERSION` — the one a wrapping client gates on, reading `mod.VERSION` off the served
  bundle to enforce its operating floor — and `ck-client.js::VERSION`, which self-identifies
  because the door serves the transport separately. The checklist now names all four, and records
  which are enforced: `tests/smoke-ck-client.mjs` pins `package.json ≡ ck.js ≡ ck-client.js` and
  caught this release's own bump mid-flight when it moved three of them. The `Dockerfile` label
  is the carrier no test checks, and the one that measurably rotted — `1.5.10` through four
  releases.

## [1.6.5] — 2026-09-04

**The ladder release — the client becomes the rung where a wrong digest never leaves the seat.**
Built against `SPEC.CK-DOOR.v1.6.5` §14 (R-34…R-39) and pgCK's `to-CKLIBJS-PASS-15` (the four-rung
validation ladder for digest-bearing seals; *the client rung is yours: derive, never transcribe*)
**and `PASS-16`, which arrived mid-build with the substrate's PRE/AT rungs already shipped
(pgCK 0.4.112)** — retiring the wire-side dry-run approximation this release had drafted before
it shipped. 14 suites, **361 passed / 0 failed**, every change RED-first. **No test in this
release types a digest; every one is read off the door in the same run.**

**Added**

- **`k.adoption.recorded(iri)`** — the loader's recorded digest for a module, **before adoption**,
  one read, zero writes, no digest sent: `instance.validate {type: core#Adoption, adopts}`
  answers `reference.sourceRecorded` beside the SHACL report (measured: `f4ad27ce…` for `wave`
  on a seat that had never adopted it). A door without the band answers `reference:null` and a
  note — the door's capability, never a guess. (R25)
- **`k.adoption.dryRun({adopts, sourceDigest?, transcribed?})`** — `instance.validate` **is** the
  dry-run. Composes the body (`intoProject` from the seat, `intoEpoch` from `surface.check`,
  `sourceDigest` derived from the record), passes it through, and returns a report: the door's
  `reference` + check-keyed `warnings` verbatim, plus findings named for the census verdict they
  predict — `module_absent` ⇒ would seal *malformed*, `target_no_graphs` ⇒ would seal *orphaned*,
  `digest_disagrees` / `digest_underivable` / `digest_malformed`, `shape_violation`. Never throws
  on a finding; a wire refusal throws verbatim. (R26)
- **`k.adoption.adopt({adopts, …})`** — dry-run → seal → confirm, one gesture. A `refuse` finding
  throws **locally** (`refused:false`, `sqlstate:null`, `localGuard:'R25'`, `findings[]`) before
  any I/O; the seal reply's **AT band** (`reference` + `warnings`) rides on the receipt with zero
  extra round-trips; the seat's `adoption.check` row follows as confirmation with the R17.3
  verdict. A confirmation that cannot run never hides a landed seal. (R27)
- **The digest rule.** A record on the door **beats** a caller's value unconditionally — a
  disagreeing value is refused naming both, and `transcribed:true` does not override it. With no
  record readable (an unrecorded load, pgRDF#120; or a pre-band door) the client **stops by
  name**; the only way past is `{ sourceDigest, transcribed: true }`, which rides on the receipt
  as `digestSource:'transcribed'` and is judged by the door at the act. Derivation, not a
  failover: one path, and an absence is named, never worked around. (R25.2)
- **`k.create(core#Adoption, …)` takes the same ladder.** One way through the facade, and it is
  the checked one; `k.do('instance.create', …)` remains the raw door, by name. (R28)
- **`k.adoption.supersede(id)`** — the repair. Reads the Adoption's **sealed `@id` off the door**
  and cites it verbatim; a module IRI is refused locally by name (SPORE §5.1b). Measured on the
  way here: `supersedes` is `sh:nodeKind IRI` (a bare receipt id is refused as a literal), and
  the census joins on the exact `@id` string — a Supersession citing E-5's equally-valid
  `urn:ckp:instance:` form **conforms, seals, verifies and supersedes nothing** (specimen
  `supersession-1788559143211182000`). Cite what the door returned. (R32)
- **`k.adoption.row(iri)`** — the seat's adoption row from `adoption.check`, filtered client-side
  (the verb ignores its payload); `null` until the seat adopts. The only carrier of `sourceLoads`,
  `drifted` and the pin planes. (R25.3)
- **`k.adoption.census()`** (`fleet.adoptions`) and **`k.integrity()`** (`integrity.check`) —
  the downstream rung, facaded. (R29)
- **`k.validate()` carries two bands and folds neither**: `conforms`/`violations` (the law's
  shape) and `reference` / `referenceWarnings` / `shapeWarnings` (the store's state; `null` for
  any non-Adoption body or pre-band door). **A wrong digest is `conforms:true`** — and the v1.6.4
  facade dropped `reference` and `warnings`, so it read `{conforms:true, violations:[]}`. That is
  the defect this fixes. (R30)
- **`writeResult` passes `reference` and `warnings` through on every write**, null-honest. (R27.3)
- **`k.doorIdentity()` gains `lawSurface` (= `extversion`) and, when `diverged`, a `note`** naming
  the documented lag and its cure. Measured: extversion 0.4.112 with every capability live while
  `version()` read 0.4.111 — **a version string is not a law surface, and neither is
  `version()`**; capability is probed by reply shape. `agreement` is passed through untouched.
  (R31)

**Fixed**

- **`Dockerfile`** — the tracked header still narrated a retired doctrine ("CKP v3.9", "the
  v3.8→v3.9 shim") and its `org.opencontainers.image.version` label read **`1.5.10`** through
  four releases. Rewritten v3.11-and-forward, label `1.6.5`; the old file archived.

**Retracted during the build** (recorded so it is not repeated)

- The first draft inferred *orphaned* from seat state (`state !== 'germinated'`). Measured: a
  `named` seat answers `targetHasGraphs:true` — a ghost project holds graphs. The door's own
  check replaced the inference before it shipped.
- A wire log filtered with `grep -v Warning` lost every `sh:Warning` reply it was measuring. An
  instrument error, fixed by re-measuring.

**Findings filed upstream** (`SPEC.CK-LIB-JS.v1.6.5-to-PGCK-1`)

- `adoption.check` still discards its payload silently (R-35).
- The reference band lacks `sourceLoads`; the code gate needs it before the seal (R-34.1).
- The census joins Supersession→Adoption on the `@id` **string**, so E-5's one id vocabulary
  does not hold in joins (R-39); and a seal-gate shape refusal arrives as `error` prose with the
  SHACL report embedded (`sqlstate P0001`), not as `violations[]` (R-39.1).
- `adoption.check` reports the **latest** Adoption's claim and is blind to Supersession — after
  a wrong Adoption is superseded and a clean one stands, `row()` can still read the wrong claim
  while the census shows only the clean row (Q-6).
- PASS-16 §2 and the `op_has_no_projector` `teaches` text name `adoption.check` as the record to
  derive from; for a first adoption that read is empty — the derivable one is the PRE band (C-1).

**Wire-confirmed 2026-09-04 on `pgck.localhost`** (extversion **0.4.112**, `version()` 0.4.111,
`engineIdentity diverged` — the documented lag, T1) through `tests/wire/release-confirm-1.6.5.mjs`,
PASS-16's T1–T6 through the released surface: reads **16 / 0**; `CK_BEAT=1` **24 / 0 / 2
skipped**. T2 wrong digest → `conforms:true` + `sourceDigestMatch:false` + one check-keyed
warning · T3 the door-read digest → all three reference fields true, zero warnings · T4 dangling
target → `targetHasGraphs:false` · T5 a wrong digest sealed through the **raw** door →
`ok:true` **and** `sourceDigestMatch:false` in the same reply, then superseded through the
facade and gone from the census · the clean `adopt(wave)` derived off the door →
`digestSource:'recorded'`, AT band all-true, confirmation **`sourceDigestMatch:true · sourceLoads
1 → verified`** — the first real value of that flag this kit has measured (v1.6.4 §13.6 left it
synthesised) · T6 `adopt_module` refused `op_has_no_projector` with a hint routing to
`core#Adoption` + `instance.validate`. Bench left with one clean adoption of `wave` into
`ck-lib-js` as the working state; every wrong or duplicate one superseded in-run or by hand.

## [1.6.4] — 2026-09-04

**The measured release — PASS-14 driven back through the client with a second and third bearer,
which found an ownership floor that four documents record as held and this instrument cannot
find.** Built against `SPEC.CK-DOOR.v1.6.4` §13 (R-26…R-33) and pgCK's `to-CKLIBJS-PASS-14`.
13 suites, **306 passed / 0 failed**, every change RED-first. Bench **re-virgined first**
(`SPEC.VOLUME-RESET`, operator authorised) so nothing is an artefact of accumulated state.

**Added**

- **`k.adoption.check()`** — the verify-then-load verb, through the same `_nsCall` as
  `surface.*`/`clock.*` so the refusal contract cannot drift. Plus **`k.adoption.loadable()`**:
  a structural verdict (`verified`/`refused`/`unknown`), never a boolean. `verified` requires
  `sourceDigestMatch === true` **and** `sourceLoads === 1`; `null` carries the pgRDF#120 limit —
  for anything loading code, treat it exactly like `false`. (R17)
- **`k.capabilities()`** → `{declared, routed, unsealed, gap}`. An empty `affordances[]` is **not**
  "no capabilities": measured 0 sealed / **40 routed** on this bench. Never gate UI on
  `declared.length`; render "declared: none yet · routed: 40". (R18)
- **`k.surface.key()` / `k.surface.refusalsKey()` / `k.doorIdentity()`** — the only honest cache
  keys, and `build_id` beside `version`. `surface.*` is **seat-scoped**, so the key binds
  `(kernel, surfaceDigest)`; the refusal registry keys on `registryDigest`, never the count.
  (R20, R21)
- **`ownedBy`** joins the stamp pass-through on every write reply — the one stamp measured
  **client-assertable**: a forged `urn:ckp:participant:00000000-…` sealed verbatim. (R24.1)
- **The ownership pre-flight.** `update`/`retire`/`transition` read the row first and throw
  locally rather than originate a write against a row this connection did not create, escapable
  per-call with `{ crossOwner: true }`. **A pattern guard, not a control** — one `k.do()`
  bypasses it, the throw carries `refused:false`/`sqlstate:null` because no server refused
  anything, and its message says the write **would have succeeded**. (R24)

**Changed**

- `instance.query`'s `shaped` is surfaced as **`filterKeysConstrained`** and the word `shaped` is
  no longer re-exposed — it means "are filter keys constrained here", not "is this type judged".
  Measured live in one call: `typecheck.shaped=true` while `query.filterKeysConstrained=false`,
  same type, same seat. "Is this type judged?" routes to `k.surface.typecheck()` only. (R19)
- `k.clock.boundary` documents its payload contract `{about, dwellMillis, events}`, and
  deliberately adds **no** local requiredness check — the substrate's hint beats an invented one.
  (R23)

**Pinned, not changed**

- The dual `rows[]`/`result[]` query shape was **already correct** (`normalizeReply`/`flattenRow`
  flatten `rows` and prefer `result`). Its tests passed on first run and are recorded as a
  regression pin; **no implementation was written and none is claimed.** (R22)

**Corrections owed upstream** (`SPEC.CK-LIB-JS.v1.6.4-to-PGCK-1`)

- PASS-14 §5/§C-2's composed counts (48 NodeShapes, 13 unshaped, 11 `lexicon#`) are **seat**
  facts written as **door** facts — `surface.*` answers about the acting kernel's composed
  surface, and the verdict moved on this seat mid-session as its surface changed.
- PASS-14 §3's unfacaded-verb list is missing seven routed verbs.

**Security — filed, not fixed here** (`-to-PGCK-1` §4; CK-DOOR v1.6.4 R-33, declared **UNMET**)

Three distinct verified bearers on one door. One bearer patched and retired another's sealed
Kernel; the patch **rewrote `createdBy` to the patcher**; `ownedBy` was forgeable at create; and a
non-owner relaxed an Organ's **`writeAuthority` from `governed-only` to `readwrite`** — a
permission-shaped field inside the ordinary patch allowlist. The 42501 `ownership_not_patchable`
gate was **never observed**. Horizontal privilege between verified peers; **no client closes it.**

**Wire-confirmed 2026-09-04 on `pgck.localhost`** (engine 0.4.109, `engineIdentity agree`, law
`2a7b14d8…`/31, registry `a6241916…`/65 on a fresh `CREATE EXTENSION`): gate 1 exit 0 · gate 2
**PROVEN** (canary REFUSED) · `release-confirm-1.6.4` **17 rungs / 0 failed / 1 honestly skipped**
(no adoptions on this seat, so `loadable()` verdicts stay synthesised and are not claimed).

## [1.6.3] — 2026-09-02

**The floor release — pgCK settled 24 obligations (v0.4.94→0.4.109, one day, ledger armed as a
gate); this client makes them land.** Built against `SPEC.CK-DOOR.v1.6.3` §11 and pgCK's
`to-CKLIBJS-PASS-13` (six behaviour changes, named). 10 suites, **227 passed / 0 failed**, every
change RED-first. **No tag skipped a document index: v1.6.2 was a spec-only cut of the door
contract; the client line re-aligns here.** **Wire-confirmed 2026-09-02 on `pgck.localhost`
at pgCK 0.4.109 (`engineIdentity agree`, law `2a7b14d8…`/31 pinned):** gate 1 CONFIRMED ·
gate 2 PROVEN · gate 3 **33 rungs / 0 failed / seal-and-prove PROVEN** ·
`release-confirm-1.6.3` **21/21 through the released surface** — five stamps with a forged
`onBehalfOf` claim STRIPPED, quorum floor refuse@1/accept@2 in-seat, virgin epoch 0→1 twice,
tick drafted-and-moved-nothing, never-saw free, `no_orbit_declared` by name, all three id
forms + 42704 on nonexistent, server `rehearsal` + quorum pair read back live. Two honest
gaps: role narrowing and park-at-five await the two-party pass. One finding filed upstream:
the case-07 seam extends to the quorum floor at propose (cross-context reads the acting
kernel; standing recheck ships as door-beat W15c). `ckdev`/`ckone` still pre-floor — anything
a ≥0.4.109 door refuses that PASS-13 says lands is a **ledger regression, filed with the
reply verbatim** (CK-DOOR §11.10).

### Breaking
- **`get()` throws on a refusal** instead of returning `null`. pgCK E-5 (0.4.102) gave the
  substrate one id vocabulary — `instance.get` now REFUSES an unresolvable id (`unknown_instance`,
  42704, hint naming the accepted forms) where it answered a confident null. A caller reading
  `null` as *not found* was reading a gate verdict as an absence; `null` now only ever means a
  pre-floor door's honest `{ok:true, instance:null}` miss. Charter §2, applied.
- **`outcomeOf()` has four outcomes**: `result · refusal · fault · delegated`. sqlstate `0A000`
  is the delegate seam (`verb_delegated` — *not refused-by-law, not served at THIS tier*), and an
  `ok:false` with a registered non-XX sqlstate classifies as a **refusal even without the flag**
  (pgRDF's rule: XX is the only class a genuine fault carries; evaluable since pgCK 0.4.106 took
  89 untyped refusal sites to zero). No-sqlstate faults (timeouts) are unchanged.
- **Four reads join the throwing side** (final charter-§2 audit): `verify()` / `provenance()` /
  `snapshot()` / `match()` now THROW on a refusal — they were v1.6.1 leftovers rendering one as
  verdict-unknown / a raw body / `[]` / `[]`. And **`validate()` stops flattening the planes**
  (R5.4): a reply carrying `violations` is the SHACL report, `conforms:false` verbatim as
  before; a PROCEDURAL refusal now throws instead of manufacturing a `conforms:false` the gate
  never reached. Writes are unchanged (verdict-shaped results, T-D2).
- **`govern()` reads the verdict back**: when apply's success path carries the quorum pair
  (pgCK 0.4.90+), the returned `rehearsal` is the **server's**, `rehearsalSource:'server'`, and
  `approvals` / `quorum` / `quorumNote` ride along — an approval count without the bar it cleared
  is not a number. The client derivation survives only as the labelled fallback
  (`'client-derived'`) for doors that do not send one.

### Added
- **`k.clock.{next,tick,boundary}`** — the clock surface (pgCK 0.4.108/109: `orbit.next`,
  `score.tick`, `signal.boundary`), zero interpretation, one rendered limit: **the tick may
  DRAFT only**. `tick()` throws naming CK-DOOR R-20 if a door ever reports
  `epochUnchanged:false` — a tick that advances the epoch is a door violation, not a result.
  `no_orbit_declared` throws verbatim (*no orbit is a real answer, not a zero*);
  `{sealed:false, reason:'never_saw'}` returns as the SUCCESS it is (absence of a Signal is
  correctly free). The `law` object renders which value governed each number; defer/discard
  banding and decay are **not computed** by the substrate and are presented as exactly that.
- **The fifth stamp**: `onBehalfOf` passes through `writeResult` and every bus frame (flat
  camelCase on result replies, FULL-IRI key on event bodies, never headers — the Q-4 contract).
  **Absence is the signal**: `null` renders *acted directly*, never unknown. Never aggregated;
  never asserted in a payload (the substrate strips all five server-derived stamps).
- Governance surfaces expect **`role_required` on all three verbs** (pgCK 0.4.107 role
  narrowing) and never fault on **`proposalState 'draft'`** (pass-3 law) — a draft carries no
  votes, meets no quorum, and its one affordance is a person's own PROMOTE.
- `k.surface` and `k.clock` are **memoized with one shared call helper** — stable identity
  (`k.clock === k.clock`), zero per-access allocation, and the refusal contract cannot drift
  between namespaces.
- `door-confirm` gains **FLOOR reads** (informational): `surface.check` epoch ·
  `roster.union` (never `guc` alone) · `engineIdentity` (divergence REPORTED, never restarted
  away) · `surface.refusals` `registryDigest` (the cache key; the count never is).

### Changed
- The refusal-registry comment cites `registryDigest`, not a code count — the registry moved
  (C-15 added five codes alone) and a count is a coincidence waiting to happen.
- `match()` carries its honesty caveat in-source: `concept.match` cannot see sealed instances
  (F-P2-1, unchanged through 0.4.109) — it is not a search over sealed facts.
- Germination stamps: both spellings accepted (`ckp:epoch` pre-rename, `ckp:germinatedAtEpoch`
  from wave-3.12-pass-2 — the emitter follows the LOADED law), **neither read as live** — the
  live epoch comes from epoch reads (`surface.check`, apply receipts), never a sealed Kernel.

### Retired
- The `+2 measured, +1 real` virgin-epoch caveat — pgCK 0.4.90+ made the first apply an honest
  0→1; the caveat now describes nothing and is deleted rather than carried as history
  (purge-gated in `smoke-purge`, alongside a gate that its first cut could not fail — it missed
  a line-wrapped count and now flattens comment continuations first; build rule 6, kept).

## [1.6.1] — 2026-08-29

**The determinism release — it works, or it errors, and the error says which.** Built to the
charter ruled 2026-08-28 (no pre-v3.11 traced · no failovers · no defaults · one identity
posture · promise-based events without topics), against `SPEC.CK-DOOR.v1.6.1` — the contract
other-language SDKs (Rust next) build from. Bilaterally agreed ladder with pgCK (their PASS-5);
9 suites, **196 passed / 0 failed**; gates 1+2 PROVEN live; beat ladder seal-and-prove PROVEN.

### Breaking
- **Refusals THROW, verbatim** (`refused`, `sqlstate`, untouched `reply`) — `query`/`reach`/
  `govern` never again return `[]`/`null` for a refusal. An honest empty read still returns `[]`.
- **`kernel` is required; unknown constructor options throw, naming the key.** Retired options
  (`dispatchMode`, `claimSub`, `stateEndpoint`, `dictVersion`, `topicDefs`) are refused, not ignored.
- **`gov` derives from the activated kernel** — the hardcoded uppercase literal the substrate
  refuses by name is gone (M-1, found by pgCK). `slugKernel` lowercases unconditionally.
- **id-form is the only publish** (`input.kernel.<gov>.id.<sub>.action.<verb>`); an
  admitted-unverified connection throws at `connect()` — there is no anonymous tier.
- **Deleted**: pre-v3.11 short-form subjects (three refused subscriptions per connect, measured) ·
  the foreign-kernel dictionary feed · `saveState`/`loadState` (a REST path carrying the bearer,
  shipped since v1.0.0) · `send()` · `instances.list` fallback · `kernels.list` adapter ·
  `unknown_verb` widening · `list()` · `notify()` · `ckOn`/`wireCkOn` · the `./client` export alias.

### Added
- **`k.germinate({projectKind})`** — act one, first-class; throws locally when unsupplied.
- **`k.surface.{check,refusals,typecheck,declared,unshaped,grounding}`** — the checker surface,
  learnable before writing.
- **The promise-first, subject-free bus**: `k.next()` (rejects on timeout) · `k.stream()` ·
  `k.on/off/once` with semantic selectors (kind · verb · type · `mine`) · `late` (the reply that
  arrived after its timeout — observation, never a retry) · `sealedAtEpoch` on every frame ·
  `subjects()` as the single diagnostic accessor. No consumer types a NATS subject — so no
  consumer can forge one.
- **Completeness surfaced**: `rows.completeness` (non-enumerable) + `queryWithVerdict()`.
- **`govern()` says rehearsal** — `rehearsal: true, rehearsalSource: 'client-derived'` on every
  single-actor act, until pgCK stamps it server-side.
- **Correlation hardened** (door §5): UUID trace ids (the 24-bit id collided at 8,036 dispatches,
  measured) + the verb verified against the full reply-subject suffix before a published reply
  resolves a pending dispatch.

### Instruments
- W0 admission is **measured** (`sub`/`iss`/`aud` from the connection), never env-derived.
- Violations read from top-level `permissionContext` — the v1.5.x suite could never print
  REFUSED and reported PROVEN while the broker logged violations. A canary-blind run now exits
  BROKEN. Digest pins are env-only. Gate 2 proves per-run that the door serves the exact client
  under test.

## [1.5.15] — 2026-08-27

The catch-up release for pgCK v0.4.83–v0.4.87 (the five-release night that closed every
issue our PASS-2 filed). Measured first, changed second; TDD throughout — full chain
**151 passed / 0 failed**. And the milestone this line existed for: **the door-beat ladder
is PROVEN through the shipped client** (run `beat-mtazk1yg`, kernel `ck-lib-js`, claimed sub
`bot-ck-lib-js`): germinate → propose → vote → apply (epoch 2) → seal with declared stamps →
verify → provenance — 16 rungs, 0 transport faults.

- **D9 — the snake_case stamp shim is RETIRED** (T-D9). Its stated removal condition arrived:
  pgck 0.4.84 (`ckp._stamped`) declares the write-reply envelope; measured keys are camelCase
  (`createdBy · producedBy · sealedAtEpoch` + `verified`/`proof_digest`). Snake-only stamps
  now read null-honest. The v1.5.12 promise ("drop it the release after the envelope is
  declared") kept exactly.
- **No other code change was needed — measured, not assumed:** `outcomeOf` classifies the new
  typed refusal registry (0.4.83: `refused:true` + `sqlstate` + `hint`, 52 declared codes,
  readable via `surface.refusals`) correctly as-is; the facade's `vote()/apply()` already
  sent `{about}` — the wire's new teaching refusal confirmed the contract and exposed that
  PASS-2's `invalid_about` was our ladder rung's raw payload, not the client.
- **Docs at v1.5.15:** `SPEC.CK-OPERATIONS.v1.5.15.md` — the agent handout, updated with the
  registry law ("an ok:false whose error is not in the set is fault-shaped"), the governance
  contract, declared stamps, the ghost-read guard (0.4.86 `module_not_adopted`), and the CKN
  axis map now reading Tier-1/SEAL/VALIDATE/PROVE/EPOCH as wire-proven. Plus
  `GUIDE.v1.5.15.md`. Pass record: `CKP.v3.12.CK.Lib.Js.PASS-3.md`.

**Known residue, tracked not hidden:** pgCK's pinned RED case 31 (`ckp.seal` shape-gate /
not-admitted refusals still prose, no flag) — those classify fault-shaped until it closes;
module placement stays bench-side until governed ingestion lands (v3.12-⏳).

## [1.5.14] — 2026-08-26

The client learns the wire's true protocol, measured the same day on the live v3.12 bench
(pgck 0.4.82 · pgrdf 0.6.34 · v3.12 FINAL — confirmed by this component, both halves).
TDD-first: every delta RED before its fix; full chain **149 passed / 0 failed** (six suites).

- **`claimSub` (T-D6)** — the id-form write path decoupled from CONNECT credentials. Wire
  law, measured: writes ride `input.kernel.<k>.id.<sub>.action.<verb>`; a no-callout broker
  REFUSES bearers at CONNECT (`Authorization Violation`), so identity is the subject segment,
  credential-less. Before: writes were unreachable through the shipped client on anonymous
  shells. Now: `{claimSub: '<sub>'}` builds the id-form when anonymous — CLAIMED ≠ VERIFIED,
  never minted into auth, never sent to CONNECT; OIDC benches enforce the segment. Proven
  live: the door-beat ladder germinated + transacted through the shipped client.
- **`dispatchMode:'v3.9'` retired loudly (T-D7)** — `ckp.dispatch` is dead on the substrate
  (broker-certified zero subscribers; ruled permanent by pgCK). Constructor now throws with
  the teaching text instead of guaranteeing a first-dispatch timeout.
- **`hint` survives the envelope (T-D2 ext)** — measured refusal envelope is
  `{ok:false, req, hint, error}`; the hint is the substrate teaching the cure and now passes
  through `writeResult` verbatim. Substrate gap flagged (PASS-2, not papered over): this path
  emits no `refused`/`sqlstate` yet, so refusal-shaped answers classify as `'fault'` until
  pgCK emits the flag — the client will not manufacture it from text.
- **Docs:** `SPEC.CK-OPERATIONS.v1.5.14.md` is THE agent handout for driving a kernel over
  the wire (grammars, published-replies law, envelope truths, roster/warm-up rules, CKN
  capability coverage map, worked session). Plus `GUIDE.v1.5.14.md` and the
  `SPEC.CK-LIB-JS.v1.5.14.md` delta.

**Wire evidence this release rests on (same day):** v3.12 FINAL confirmed (wire
`composed_nodeshapes:30` + served file/sidecar `7de02b35…` == tag v0.4.82) · kernel
`ck-lib-js` germinated over the wire (id-form, claimed `bot-ck-lib-js`) · beat-ladder run
`beat-mta445t7`: 14 rungs, reads/germinate/propose transacting; vote/apply `invalid_about`
and the missing refusal-flag filed for PASS-2.

## [1.5.13] — 2026-08-26

Four honesty fixes, TDD-first, plus the wire gate. Written against the CKP v3.12 corpus
(spec set: `SPEC.CK-LIB-JS.v1.5.13.md` · `SPEC.CK-OPERATIONS.v1.5.13.md` · `GUIDE.v1.5.13.md`,
local). `tests/smoke-honesty.mjs` was written first and ran **RED against v1.5.12: 14 failures**
across exactly the four defects; all 24 asserts green after the fixes. Full chain:
**136 passed, 0 failed** across six suites.

- **D1 — `verify()` stops manufacturing a verdict.** `verified: r?.verified ?? !!r?.proof_digest`
  (`ck.js` verify) was the exact U7 defect #16 removed from `writeResult` in v1.5.11, alive at a
  second site. Now verbatim; absent = `null`, never `true`. **Observable change:** a reply
  carrying `proof_digest` and no `verified` previously reported `true`, now `null` (falsy either
  way for `if (v.verified)`).
- **D2 — the refusal class survives the envelope.** The `ok:false` branch of `writeResult`
  dropped `refused` and `sqlstate`, erasing the substrate's refusal-vs-fault distinction one
  function above every consumer — the v3.12 pump contract was unimplementable over it. Both now
  pass through verbatim; `refused` absent ⇒ `null` (unknown), never `false`-by-default. Additive.
- **D3 — the refresh loop backs off and gives up loudly.** The network-failure path retried a
  dead auth endpoint every tick, unbounded, silently (third-party measured; acknowledged in
  finding-1787228066092025000). Now: 30s→60s→120s→300s backoff, terminal after 5 consecutive
  failures — anonymous fallback (v1.3 rule) + exactly one status emission carrying
  `auth.refreshExhausted: true`. A success resets the counter. Re-auth is the app's move.
- **D4 — an identity downgrade is loud.** Status events gain derived `auth.tier`
  (`verified | anonymous`); a tier change carries top-level `tierChanged: {from, to}` on the
  same event — as loud as a disconnect, because every write after it attributes differently.
  The v1.5.11 redaction allowlist is unchanged: no credential on any event (regression-asserted).
- **NEW `outcomeOf(reply)` export (T-D5)** — the three-outcome split as data:
  `'result' | 'refusal' | 'fault'`. A pure structural read of flags the substrate sent
  (zero authority — decides nothing, computes nothing); the raw material every consumer needs
  to stop collapsing refusals into faults. RED-first like the rest.
- **NEW `tests/wire/door-suite.mjs`** — the wire gate (operator's north star): structural
  (subject-grammar grants, probed per-subject, with a `>` canary that marks all GRANTED
  *uncertain* if it fails to refuse) + post-structural (bi-directional dispatch: typed read,
  must-refuse negative control, sealed-event plane on a granted tier). Three-state honesty:
  a REFUSED is a result; only FAULT fails the run. First run 2026-08-26 against the
  operator-flagged out-of-sync door: **NOT-PROVEN, honestly** (canary granted ⇒ grant surface
  uncertain; dispatch replies absent). Re-run owed against a synced bench before this tag ships.

**Verification:** `npm test` — smoke-ck 28 · smoke-ck-store 24 · smoke-ck-client 35 (incl.
version asserts at 1.5.13) · smoke-derived 13 · smoke-ergonomics 12 · smoke-honesty 30 —
**142/0**. Real-path + wire runs against a live, in-sync pgCK/pgRDF bench are the remaining
release-gate items (SPEC.CK-LIB-JS.v1.5.13 §4.3).

**Grounding (measured / reported):** pgCK ext **v0.4.81** published (LATEST.md, CI 2026-08-22);
CKP v3.12 RC2 root `7de02b35…` (reported from the pgCK working tree); the pgck.localhost door
was operator-flagged out-of-sync during this release's authoring — no kernel-plane claims were
refreshed past 2026-08-26 morning.

## [1.5.12] — 2026-08-18

Makes the artifact self-identifying. Small change, and it closes a class of defect rather than an
instance of one.

- **`VERSION` is now exported from `ck.js` and `ck-client.js`, and surfaced as `CK.VERSION`.**
  Through v1.5.11 cklib shipped **no version identifier at all** — measured: no version string in
  `ck.js` / `ck-client.js` / `ck-store.js`, no manifest at the door's `/cklib/`, none in the client
  cache. A consumer holding the exact bytes could not name its own release, so **every version claim
  about cklib was out-of-band and unverifiable.**
  - **What that cost, observed live:** `ck_doctor` reported `cklib CK.Lib.Js 1.5.10` on the same
    line as the digest `b99b06ad…` it had just computed — which *is* v1.5.11's `ck.js`,
    byte-identical. The label and the measurement beside it disagreed, and nothing in the artifact
    could settle it. A label that lives **beside** the bytes drifts from them; one that lives **in**
    the bytes cannot.
  - **Pinned, not merely added.** `tests/smoke-ck-client.mjs` asserts both constants equal
    `package.json.version` and each other, so the release ritual fails loudly rather than shipping a
    mislabelled artifact. **Falsified before trusting it:** deliberately setting `ck.js` to `1.5.11`
    against a `1.5.12` package produces **3 failures**, not a silent pass.

**Verification:** `tests/smoke-ck-client.mjs` — **35 passed, 0 failed** (was 29; +6 version asserts).

**Grounding (measured / reported):** pgck-mcp **0.2.109** (measured, `ck_doctor`, after reconnect) ·
door-served cklib confirmed at v1.5.11 bytes before this release (`ck.js` `b99b06ad…`; served
`ck-client.js` carries the redaction and **zero** `{...this.auth}` spreads) · pgCK **0.4.76**
(reported). No substrate change required: this release adds no wire surface and no verb.

> **npm is not a delivery channel for cklib** (operator ruling, 2026-08-18). Publishing is disabled
> deliberately, not pending: the workflow gate is off *and* `package.json` carries `"private": true`,
> so a stray repo var cannot publish by itself. **Ship via the OCI bundle (`ghcr.io/conceptkernel/
> ck-lib-js`) or the door's `/cklib/`** — both are current and byte-verified at every release.
>
> **One hazard worth naming, since it outlives the ruling:** `@conceptkernel/cklib@1.0.0` *is* on the
> public registry and `dist-tags.latest` still resolves to it, so `npm i @conceptkernel/cklib` returns
> a 2026-era build that is **not a supported artifact** and has none of the security work. Deprecating
> or unpublishing it needs registry credentials this repo does not hold — flagged, not actioned.

## [1.5.11] — 2026-08-17

A security fix and a routing fix. The first is the reason to upgrade promptly.

- **SECURITY — status events carry no credential.** Through v1.5.10 `_emitStatus` spread the entire
  auth object (`auth: { ...this.auth }`) to every in-process `status` listener — the **raw bearer**,
  and on the `login()` path the **refresh token** — and a consumer app faithfully rendered a person's
  live credentials into its visible log. Now an allowlist: `{anonymous, userId, exp, hasToken}`, no
  spread. A status event answers *am I connected, as whom, until when* — never *with what*. **No
  spread here, ever:** a spread leaks every **future** auth field by default, so the allowlist is the
  contract rather than a filter.
  - **`tokenProvider` (#14 Mode A) did not retire this.** It removed the refresh token from the
    spread and **left the bearer in it**, so the recommended path was affected too.
  - **Blast radius widened ~72×** when fleet bearers moved 10 h → 30 d: a leaked bearer is now
    replayable for a month rather than dead by the next session.
  - Filed by pgCK as `finding-1786649692677093000`; **confirmed against the shipped artifact**
    (`git show v1.5.10:ck-client.js`) and independently re-confirmed by pgCK. Ruled and sealed here
    as `finding-1786968168282526000`.
  - **Covered:** a smoke fixture plants `SECRET-BEARER` + `SECRET-REFRESH` in `this.auth` and asserts
    neither appears anywhere in the emitted event, while `userId` / `exp` / `hasToken` survive.
- **The kernel segment is slugged for the wire only** (`CK.Lib.Js` → `ck-lib-js`). A dotted name can
  never be granted, so every publish under it was dropped unanswered. Names that already route pass
  through **byte-identical** (`pgCK`, `Dictionary`, `demo`); an all-separator name throws.
  Facts keep their original casing — only the subject is slugged. `SPEC.CK-LIB-JS.v1.5.11` §3.2.
  - ~~Live census this release: `ck_do naming.dotted {}` → 2 rows, **`CK.Lib.Js`** and **`pgCK.MCP`**.
    The trap is current, not historical.~~
  - **ERRATUM (2026-08-18, `finding-1787016167395405000`).** The struck line above is a misreading and
    the claim is withdrawn. `naming.dotted` returns 2 rows, but both carry an **already-slugged kernel
    URN** — `{label: "CK.Lib.Js", kernel: "urn:ckp:ck-lib-js/kernel"}` and `{label: "pgCK.MCP", kernel:
    "urn:ckp:pgck-mcp/kernel"}`. The dotted form survives only in `rdfs:label`, and a label does not
    form a NATS subject. **2 hits, zero at risk.** I read a non-zero count as a defect count without
    reading the second column, which was in the output on both runs. This CONFIRMS pgRDF.MCP
    `finding-1786713098522282000` ("zero true positives") rather than refuting it.
  - **What survives:** the slug change is still correct and is not withdrawn — an app or config will
    reasonably pass the display form `CK.Lib.Js`, and slugging that for the wire is right. Only the
    *justification* changes: **defence in depth against a caller supplying a display name, not repair
    of a live outage.** No kernel URN on this bench is currently dotted.

**Verification:** `tests/smoke-ck-client.mjs` — **29 passed, 0 failed**.

**Grounding (measured / reported):** pgck-mcp **0.2.97**, cklib **1.5.10**, surface `epoch 4 · 42
nodeshapes · f89d919a…`, modules `wave/v3.11 + lexicon/v3.11` (all measured here via `ck_doctor`) ·
pgCK **0.4.76** (reported). No substrate floor change is required by this release: both fixes are
client-side and neither adds a wire surface.

## [1.5.10] — 2026-08-11

Takes cklib out of the token path — `tokenProvider` (#14 Mode A). The last self-contained client
identity item.

- **`tokenProvider` — the app owns the token, cklib forwards it (#14 Mode A).**
  `CK.activate(k, { tokenProvider: async () => jwt })` — cklib re-invokes the provider on every
  (re)connect, forwards the token into the NATS `CONNECT` frame, parses `sub` **only** to form the
  id-scoped subject, and holds **no** refresh lifecycle (`refreshToken` stays null). It never mints,
  stores long-term, or validates. `login()` (password grant, holds tokens) is retired from the
  recommended path. Mode B (inject-`nc`) stays architecturally blocked (no claims → anon).
- **Client-half measured** (`new CKClient({tokenProvider})`): provider invoked, token forwarded
  verbatim, `auth.claims.sub` populated, id-scoped subject forms, `refreshToken` null.

**Grounding (measured / reported):** pgRDF **0.6.27** (measured, `pgrdf_status`) · pgck-mcp **0.2.3** ·
og#29 verified-tier delivery (JWKS-at-init) landed · pgCK **0.4.39** (reported). **Requirement floor
unchanged: pgCK ≥ 0.4.24.**

**End-to-end status, stated honestly:** `tokenProvider`'s *client half* is verified. The *end-to-end*
confirmation — a `tokenProvider` connection sealing `created_by` = the token's identity — is gated on
the bench granting the `CK.Lib.Js` kernel segment (`pgck.kernels` + per-identity grant); measured
2026-08-11, that dispatch is still refused. Shipping the client capability now, as `authenticator`
shipped in 1.5.6 ahead of the verified tier; the e2e gate is a substrate/registration step, not a cklib
change.

Byte-set (file list) unchanged: `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js`
+ README + LICENSE. `ck-client.js` changes; behaviour-additive (a new opt). Requires **pgCK ≥ 0.4.24**.

## [1.5.9] — 2026-08-10

`activate` degrades on a refused grant in seconds instead of hanging, and a broker refusal is surfaced
immediately instead of silently. Completes the fault-model work #17 began; confirmed on the anonymous
tier — the case that previously hung ~95s and returned nothing.

- **Fix — a broker permission violation is never silent (#19).** `_onProtocolError` surfaces every
  `PERMISSIONS_VIOLATION` on the `error` channel the moment it arrives, for **any** dispatch. A consumer
  that listens sees the refusal at once.
- **Fix — `activate` degrades bounded, not on the full timeout (#19).** Its own best-effort discovery
  calls (`affordances`, `snapshot`) are bounded to `discoveryTimeout` (default 5s). An
  anonymous/restricted connection returns a subscribe-only handle in **~10s** (2×5s, measured), where it
  previously hung ~95s. A granted substrate answers in ms, so the healthy path is untouched. Tunable via
  `opts.discoveryTimeout`.

**Scope, stated explicitly:**
- **In scope:** the *never-silent emit* covers **all** dispatches; the *bounded wait* covers
  **`activate`'s own discovery calls**.
- **Out of scope → tracked as #20:** an arbitrary user dispatch (e.g. `instance.query`) on a refused
  subject still waits the full `dispatchTimeout` before its promise rejects with "timed out". The
  refusal *is* emitted immediately on the `error` channel, but the promise is not rejected early —
  the client-side violation carries **no subject** (measured), so it cannot be correlated to the
  specific pending dispatch. From a consumer's seat this is "connected, then a full `dispatchTimeout` of
  silence per refused read" — real, one layer below `activate`. The clean fix needs a subject on the
  wire / the reply envelope; it is deliberately its own ticket, not folded in here.

Byte-set (file list) unchanged. `ck.js` and `ck-client.js` contents change; behaviour-affecting.
Requires **pgCK ≥ 0.4.24**.

## [1.5.8] — 2026-08-10

Completes the 1.5.7 fault-isolation and reply-envelope work, and repairs a regression 1.5.7 shipped.

- **Fix — anonymous clients no longer crash on connect (completes #17).** 1.5.7 hardened `_sub` but
  `_subDict` kept its own raw `nc.subscribe()` + bare async IIFE, bypassing both guards — on
  `event.kernel.Dictionary.>`, the one internal subject an anonymous grant excludes. So every anonymous
  client (the only tier that connects today) died on connect as an unhandled rejection. `_sub` and
  `_subDict` now route through a single `_guardedSubscribe`; a refused subject is reported on the
  `error` channel and the rest survive. Measured: an admitted-but-restricted anonymous connection stays
  alive, four refusals reported not fatal. Two copies of a guard is one guard.
- **Reply stamps extended two → four (#15).** `writeResult` now surfaces `producedBy` and
  `conformsToShape` alongside `createdBy` and `sealedAtEpoch` — all pass-through, uninterpreted, `null`
  when absent. `conformsToShape` names which shape gated the body; its absence is itself signal (a
  vacuous / pre-adoption seal), never hidden. Against an A3-adopted kernel these are substrate-derived
  and required by `InstanceShape`.
- **Fix — Dockerfile image label.** 1.5.7 shipped `org.opencontainers.image.version="1.5.6"`; corrected
  to track the release.

Byte-set (file list) unchanged: `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js`
+ README + LICENSE. `ck.js` and `ck-client.js` contents change; behaviour-affecting. Requires
**pgCK ≥ 0.4.24**.

## [1.5.7] — 2026-08-09

> **✅ RELEASED 2026-08-09 — attested-success.** CI run `31331795341` → `ghcr.io/conceptkernel/ck-lib-js:1.5.7`
> (subject `sha256:dabecd7da9f4f97f…`); `gh attestation verify` exit 0, signed by the v1.5.7 `oci-publish` workflow
> and negative-controlled (wrong owner and absent tag both exit 1, so the pass is not vacuous); `LATEST.md`
> advanced to v1.5.7; GitHub Release live. **Byte-set unchanged** from 1.5.6 — behaviour-only release.

Reply-envelope truth and per-subject fault isolation. The client stops making claims the substrate did not make, starts surfacing signal it did, and no longer lets one refused subject take down the rest. Byte-set unchanged.

### Fixed — `verified` means validated, never hashed (#16)
- `writeResult` derived `verified` as `reply.verified ?? !!reply.proof_digest`, manufacturing a **conformance** claim out of an **integrity** artifact. A proof digest attests that bytes were hashed and chained; it says nothing about whether a shape gated the body. Absent `verified` is now **UNKNOWN (`null`), never `true`**.
- **Observable change:** a reply carrying a `proof_digest` and no `verified` used to report `true` and now reports `null`. Falsy either way for `if (w.verified)`, but no longer an affirmative claim. Consumers asserting `verified === true` on such replies will see the difference — that is the point.

### Added — the substrate-derived identity is surfaced (#15)
- `createdBy` and `sealedAtEpoch` pass through **verbatim, never interpreted, `null` when absent**. `createdBy` is the substrate-derived participant (CKP v3.11 RULE-5): a caller comparing what it sent against what comes back learns its own identity claim had no effect, with **no differential refusal** for an attacker to use as an oracle. `sealedAtEpoch` lets the L1 cache detect it holds pre-change data instead of serving it as current.
- The snake_case reads are a **shim with a removal condition** — they exist only because the reply envelope is not yet a declared contract (pgCK owes it). Drop them the moment it is declared; same discipline as the v3.8 subject-grammar shim, not an open-ended fallback.

### Fixed — a refused subject no longer kills every subscription (#17)
- Two unguarded failure points, both reachable with an anonymous grant that does not cover every declared subject. `nc.subscribe()` throwing **synchronously** aborted the whole subscribe sequence — and because the deprecated short form `result.<K>` is subscribed **before** the canonical `result.kernel.<K>.>`, a refusal on the alias meant the canonical subject was never subscribed and **no result ever arrived**: a total outage caused by a subject carried only for v1.2 back-compat. Separately, the `for await` rejecting escaped into an un-awaited async IIFE — an unhandled rejection, invisible to the client's own `error` channel.
- Each subject now **stands or falls alone**, and a refusal is **reported** on the `error` channel rather than fatal or silent. A refusal on a deprecated alias is degradation; on a canonical subject it is a real defect — either way the consumer is told, and the client keeps whatever it was granted.

### Changed — documentation policy (CKP v3.11 §11)
- `CK*.md` / `SPEC*.md` / `GUIDE*.md` are ignored and the matching files untracked; pgRDF's negated-path exception form is kept for legitimately public component specs. **Deliberately not done:** five `SPEC.CK-*.md` files committed under the old policy remain in history and on the public remote — an ignore rule does not retract them, consumers may link them, and removal is a separate decision (second-pass P1).

### Alignment
- pgCK **0.4.24** (pg18) · ck-allinone **v0.7.32** · CKP **v3.11**. Byte-set: `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js` + README + LICENSE. No new in-repo docs — specs are no longer tracked here per the policy change above.

## [1.5.6] — 2026-07-28

> **✅ RELEASED 2026-07-28 — attested-success.** CI run `30378825570` → `ghcr.io/conceptkernel/ck-lib-js:1.5.6`
> (index `sha256:c405f90c…`); `gh attestation verify` exit 0; `LATEST.md` advanced to v1.5.6; GitHub Release live.
> **Byte-verified:** image content = exactly `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js`
> + README + LICENSE. **OCI-only** — npm steps skipped (deferred; `NPM_PUBLISH` off). **Live-gate:** id-scoped
> dispatch verified vs ck-allinone v0.7.32 — the client builds `input.kernel.pgCK.id.<sub>.action.<verb>`, it
> routes + seals, and an unheld id is not attributed (broker-enforced; can't forge).

Identity-scoped dispatch subject (#11) — a verified connection's governed dispatches seal the real `created_by`. OCI-only release; byte-set unchanged.

### Added — identity-scoped dispatch subject (#11)
- When the connection is **verified**, governed dispatches publish on the broker-enforced id segment `input.kernel.pgCK.id.<sub>.action.<verb>`, where `<sub>` is the connection's **own** verified identity (surfaced from its token via the handle) — **not a client claim**. So the seal records the real `created_by` and delivered events carry the true `by:`. Anonymous connections and delegated `agent.*` verbs use the legacy subject (anonymous seal; back-compat).
- **Never-assert preserved** — the payload stays `{verb, kernel_urn, payload}`; the id segment is addressing the broker already permits. Live-verified against `ck-allinone v0.7.32`: the client builds `input.kernel.pgCK.id.<sub>.action.<verb>`, it routes + seals, and publishing on an unheld id does **not** attribute (broker-enforced — the client cannot forge). Enabled by pgCK 0.4.24. + 4 mock unit tests.

### Alignment
- pgCK **0.4.24** (pg18) · pgRDF **0.6.20** · ck-allinone **v0.7.32**. Protocol pointer moves to **CKP v3.9.2** (omission-restoration of v3.9.1 — behaviour unchanged, teleology + harness-contact-point restored).

Byte-set: `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js` + README + LICENSE. Requires **pgCK ≥ 0.4.24** for verified id-scoped dispatch. New docs: `SPEC.CK-LIB-JS.v1.5.6.md` + `GUIDE.v1.5.6.md`.

## [1.5.5] — 2026-07-16

> **✅ RELEASED 2026-07-16 — attested-success.** CI run `29503338516` → `ghcr.io/conceptkernel/ck-lib-js:1.5.5`
> (index `sha256:385bc2c9…`); `gh attestation verify` exit 0; `LATEST.md` advanced to v1.5.5; GitHub Release live.
> **Byte-verified:** image content = exactly `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js`
> + README + LICENSE. **OCI-only** — npm steps skipped (deferred; `NPM_PUBLISH` off). **Live-gate:** `msg.by` read
> verified over WSS → pgCK 0.4.22-pg18 (two identities, correct `by`/`seq`); Layer 1a verified vs pgCK 0.4.21.

Client ergonomics (Layer 1a) + server-attributed sender (`msg.by`), aligned to the first **pg18** substrate. OCI-only release; byte-set unchanged.

### Added — client ergonomics (Layer 1a)
- **Typed callable `Ref`** — `create()` returns a Ref with `.urn`/`.local` (no `bare()` surgery) plus bound `.transition`/`.update`/`.link`/`.verify`/`.get` (no id juggling).
- **Lossless `transition()`** — surfaces `{from, to, source}` (and `allowed` when the substrate sends it) verbatim; no dropping to raw `do()`.
- **Single-actor governance** — `k.govern(op, detail)` / `k.setTransitionMap(type, map)` collapse propose→vote→apply at quorum 1; `propose()` normalizes a stable `.iri`.
- Non-breaking (data fields preserved; methods additive). Live-verified over WSS vs pgCK 0.4.21.

### Added — server-attributed sender (`msg.by`)
- Every delivered event/result carries **`msg.by`** (the server-attributed sender, `urn:ckp:participant:<id>`) + **`msg.seq`** (ledger `Ck-Seq`), read from the NATS headers. **Read-only** — the client never asserts, verifies, or derives identity; the send path stays `{verb, kernel_urn, payload}` (there is no identity field to set). Enabled by pgCK 0.4.22 (server-derived identity). Live-verified over WSS vs pgCK **0.4.22-pg18** (two identities, correct `by`/`seq`) + 4 mock unit tests.

### Alignment
- First **pg18** cklib release: pgCK **0.4.22** · pgRDF **0.6.20** · first pg18/trixie `ck-allinone` bundle. cklib ships `FROM scratch` (no glibc), so the trixie base is transparent to the client.

Byte-set: `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js` + README + LICENSE. Requires **pgCK ≥ 0.4.22** for the `msg.by` sender surface (≥ 0.4.19 for derived reads). New docs: `SPEC.CK-LIB-JS.v1.5.5.md` + `GUIDE.v1.5.5.md`.

## [1.5.4] — 2026-07-06

> **✅ RELEASED 2026-07-06 — attested-success.** CI run `28785133410` → `ghcr.io/conceptkernel/ck-lib-js:1.5.4`
> (index `sha256:506dc60a…`); `gh attestation verify` exit 0; `LATEST.md` advanced to v1.5.4; GitHub Release live.
> **Byte-verified:** image content = exactly `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js`
> + README + LICENSE. **OCI-only** — npm steps skipped (deferred; `NPM_PUBLISH` off). **Live-gate:** the real
> 1.5.4 `ck.js` over NATS-WSS → pgCK 0.4.20 (`plane='derived'`) returned the derived value fresh and after a
> watermark advance (never stale); base surface round-tripped.

Scoring-loop client surface — honest recompute handling over the substrate's derived-read plane. OCI-only release; byte-set unchanged.

### Added — derived reads (`doFresh` / `isRecomputing`)
- **`k.doFresh(verb, payload, {attempts, delayMs, factor, maxDelayMs, onRecomputing})`** — dispatches a governed derived read and, while the substrate answers the honest `{ok, recompute_in_progress: true}` degrade, re-dispatches with exponential backoff. A re-dispatch **joins** the in-flight build (per-scope dedup — pgCK#4 contract), so polling is safe; it decides *when* to ask again, never *what* the value is. On budget exhaustion the last honest reply is returned verbatim — never a stale, cached, or interpolated value.
- **`isRecomputing(reply)`** — recognizes the substrate's honest `recompute_in_progress` degrade.
- **Verb-generic:** the client reads `ok` / `value` / `recompute_in_progress`; declared extras (`scored`, `freshness`, `net`/`volume`) pass through untouched. No consumer math, formula, or band ever enters the client.

### Live-verified (verify-don't-assert)
Real `ck.js` over real NATS-WSS → pgCK **0.4.20** (`plane='derived'`): the base surface (create → seal → verify → query) round-trips; `doFresh` returns the derived value; a watermark advance yields the **updated** value (fresh-only, never stale). The `recompute_in_progress` re-dispatch branch is covered by `smoke-derived` (13/13) + the two-sided contract confirmation.

### Also
- README currency — version + Docker-pull default corrected, npm status stated truthfully; the Release-state table now defers to `LATEST.md` rather than duplicating a number.
- CI — publish-path actions bumped to Node-24 runtimes.

Byte-set: `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js` + README + LICENSE. Requires **pgCK ≥ 0.4.19** (derived-read plane).

## [1.5.3] — 2026-07-01

> **✅ RELEASED 2026-07-01 — attested-success.** CI run `28545233818` → `ghcr.io/conceptkernel/ck-lib-js:1.5.3`
> (index `sha256:0ceeb30b…`); `gh attestation verify` exit 0; `LATEST.md` advanced to v1.5.3; GitHub Release
> live (Latest). **Byte-verified:** image layer = exactly `ck.js` + `ck-client.js` + `ck-store.js` +
> `vendor/{nats.ws,msgpack}.js` + README/LICENSE. **OCI-only** — npm steps skipped (deferred; `NPM_PUBLISH` off).

Public-surface hygiene + npm publish-on-tag wiring (deferred). OCI-only release; byte-set unchanged.

### Changed
- Removed non-public material and scrubbed internal working-coordination / unreleased-internal-spec references from the tracked tree — the shipped `ck.js` comment, the smoke tests, compose docs, PROVENANCE, the operations spec, and CHANGELOG history; example identifiers now use generic `demo` URNs.
- README + COMPLIANCE: version currency; corrected npm publish status.
- PROVENANCE: added the cross-repo public-disclosure policy.
- Un-tracked the unreleased FUTURE/roadmap specs — the roadmap now lives in the GitHub project board + release milestones.
- Git author identity corrected to `peter@conceptkernel.org`.

### Added — npm publish-on-tag (deferred)
- CI publishes to npm on tag with Sigstore/OIDC provenance + a `latest`-confirmation gate, **flag-gated** on repo var `NPM_PUBLISH` (default off). OCI-only until npm auth lands.

Byte-set: `ck.js` + `ck-client.js` + `ck-store.js` + `vendor/{nats.ws,msgpack}.js` + README + LICENSE. Requires **pgCK ≥ 0.4.13**.

## [1.5.2] — 2026-06-19

> **✅ RELEASED 2026-06-19 — attested-success.** CI run `27817676032` (publish in 52s) →
> `ghcr.io/conceptkernel/ck-lib-js:1.5.2`; `gh attestation verify` exit 0; `LATEST.md` advanced to v1.5.2;
> GitHub Release live (09:33:16Z). **Byte-verified:** bundle = exactly `ck.js` + `ck-client.js` +
> `ck-store.js` + `vendor/{nats.ws,msgpack}.js` + README/LICENSE. Terminal status logged (Rule 3/4).
> **Regression fix verified real-path** vs ociger v0.7.20 / pgCK 0.4.14 (`tests/real-path/`).

Regression fix + verification against **real enforcement**. Requires **pgCK ≥ 0.4.13** (ociger ≥ v0.7.20
for non-vacuous demo enforcement).

### Fixed
- **`create` no longer strips `target_kernel`** (or any caller field). v1.5.1 dropped it (wrongly assumed
  server-scoped), but a kernel's declared shape can require it — so under real enforcement every such
  create failed `ckp.seal: missing required …`. `create()` now passes **all** caller fields through; the
  caller owns the shape-required set. (Found by the oci-germination v0.7.20 integration.)

### Verified (real enforcement — ociger v0.7.20 / pgCK 0.4.14)
- Real-path harness: `allFormsProven` **and** `enforcementReal` — a shape-complete create seals, an
  **incomplete** create is **rejected**, the declared short-key filter **resolves**. The harness no longer
  false-greens against vacuous enforcement.
- Unit guard added: `create` must pass `target_kernel` through — the v1.5.1 strip cannot recur.
- Upstream-resolved + confirmed real-path: **BLK-1** (demo shapes now in `kernel/ck`; enforcement real)
  and **FIX-C** (`reach` returns the linked target).

## [1.5.1] — 2026-06-18

> **✅ RELEASED 2026-06-18 — attested-success.** CI run `27790532785` (publish in 50s) →
> `ghcr.io/conceptkernel/ck-lib-js:1.5.1`; `gh attestation verify` exit 0; `LATEST.md` advanced to v1.5.1;
> GitHub Release live (21:31:20Z). **Byte-verified:** bundle = exactly `ck.js` + `ck-client.js` +
> `ck-store.js` + `vendor/{nats.ws,msgpack}.js` + README/LICENSE (no `tests/`, no `SPEC.*`). Terminal
> status logged; the next tag is unblocked (PROVENANCE Rule 3/4). **Forms proven real-path** — see
> `tests/real-path/`; the disclosed gaps (BLK-1 enforcement, FIX-C reach) are server/bundle-side, v1.6.0.

First release of the **typed-edge forms** — kernel-derived typed operations mirroring pgCK v0.5 tracks
T1–T6 — plus client bug fixes and the canonical NATS wire-contract spec. Requires **pgCK ≥ 0.4.13**.

### Added — typed-edge forms
- `create(type, fields)` — uniform type-first body; drops the `task`/`name` payload-key nesting (TE-10).
- `query(type, filter)` — derived-QueryShape reads: declared-IRI type, short filter keys, flattened rows (TE-9).
- `transition(id, toState)` — native sealed-map transition; surfaces the `allowed` states (TE-7).
- `update(id, patch)` — declared-shape patch `{id, patch:{…}}` (TE-6).
- `validate(body)` — full SHACL `ValidationReport` (no boolean-grade reduction) (TE-5).
- `match(term)` — governed `concept.match`; binds `{term}` into the sealed query, returns `candidates` (TE-4).

### Fixed
- **Gov-door routing (G5a):** governed verbs route to `input.kernel.<gov>.action.*` and the gov reply is
  subscribed — fixes `CK.activate(<non-gov kernel>).create()` (and all governed verbs) timing out.
- `notify(from, predicate, to, body?)` now seals the cross-kernel edge — was missing `target` (FIX-A).
- `link(source, predicate, target)` — `target` is a plain IRI; an `{'@id'}` wrapper turtle-errored (TE-8).
- Discovery verb `kernel.affordances` → `affordances` (FIX-B).
- Read reply-field normalization corrected to pgCK's pinned per-verb fields; read rows flatten to instances.

### Verified
- All forms proven **real-path** (browser → wss → relay → pgCK 0.4.13), not mock/psql — see `tests/real-path/`.

### Known (server/bundle-side, tracked for v1.6.0)
- Declared-shape **enforcement is vacuous on the demo bundle** — its shapes are seeded into
  `urn:ckp:demo/kernel/board` while pgCK reads `…/kernel/ck` (BLK-1). Enforcement works on a
  correctly-seeded kernel.
- `reach` degrades to `[]` pending a pgCK bare-id fix (FIX-C).

### Breaking vs 1.5.0
- `notify` signature gains `from` as the first argument.
- `create` drops the `{task:{…}}` wrapper (pass fields directly).
- `query` filters use declared property localnames (QueryShape).

## [1.5.0] — 2026-06-11

> **✅ RELEASED 2026-06-11 — attested-success.** CI run `27374736960` → `ghcr.io/conceptkernel/ck-lib-js:1.5.0`
> @ `sha256:195c20713314653b5a6f0078be5783520754ba7010f457c87ad2da66d771117d`; `gh attestation verify` ✓;
> `LATEST.md` advanced; GitHub Release live. **Byte-verified:** bundle = exactly `ck.js` + `ck-client.js` +
> `ck-store.js` + `vendor/{nats.ws,msgpack}.js` + README/LICENSE (no `index.html`/`ck-page` — the legacy
> console is gone). Terminal status logged; the next tag is unblocked (PROVENANCE Rule 3/4).

**Dispatch-only concept-kernel surface — aligned to CKP v3.9 Critical Isolation.** The client becomes
dispatch-only: it authenticates and dispatches typed payloads, and nothing else crosses. There is **no
RDF, no quad store, no SPARQL, no query engine** on the client — it addresses URNs and typed instances,
never triples, graphs, or storage layout (`SPEC.CK-LIB-JS.v1.5.0.md` §0, §0.1). Built on the **v1.4.2
vendored base** (`ck-client.js` imports `./vendor/*`; no runtime CDN — air-gapped, supply-chain closed).

### Added / Changed — facade adapted to pgCK 0.4.2's live wire (verified vs ociger-ck-allinone v0.7.17)
- **`ck.js` (`CK`/`ConceptKernel`):** `create` nests `{task:{target_kernel,…}}` + optimistic cache-insert
  (the sealed reply is a receipt; the sealed event reconciles via replace-by-id); `query` emits
  `{type:<IRI>, filter:[{op,key,value}]}`; a per-verb reply normalizer maps `rows`/`kernels`/`instances`/
  `reached`/`candidates` → `.result` so the typed cache ingests; governance `propose(op,detail,requires_quorum)`
  / `vote(iri,value)` / `apply(iri)`; discovery verb `affordances`.
- **`ck-client.js`:** scrubbed the legacy production-endpoint defaults (`wss://stream.tech.games`,
  `id.tech.games`, realm `techgames`) — endpoints derive same-origin (`wss://<host>/wss`) or are
  explicit-required (throws). No client auto-targets a fixed host.
- **Verified LIVE** vs pgCK 0.4.2 over NATS-WSS: governed seals (`proof_digest`), typed reads ingest,
  governance round-trips (propose→vote→apply, epoch advance). Open wire-contract questions (reply-envelope
  normalization, `instance.create` routing) filed with pgCK; `normalizeReply` is forward-compatible (only
  fills an absent `.result`).

> Unreleased — no `1.5.0` tag until a built + attested `ghcr.io/conceptkernel/ck-lib-js:1.5.0` image
> verifies (`PROVENANCE.md`). The transport flip to the `ckp.dispatch` four-tuple ingress is **deferred**
> — v1.5.0 ships the dispatch surface over the **current per-verb wire** via the v3.8→v3.9 shim and the
> `instance.*` aliases; the four-tuple flip lands when pgCK CI-B presents `ckp.dispatch` natively.

### Added — the L2 concept-kernel surface (`ck.js`)
- **`ck.js`** — exports `CK` / `ConceptKernel` (default + named) + `ckOn` (decorator). `CK.activate(kernel)`
  brings a concept kernel to life (authenticate + subscribe granted scope) and returns a live
  `ConceptKernel` handle. App code names concept kernels and concepts (URNs) — never NATS subjects,
  codecs, handles, trace ids, quads, graph ids, or query strings.
- **Explicit operation→verb table** maps the stable handle floor (`create`/`update`/`transition`/`link`/
  `list`/`query`/`get`/`reach`/`verify`/`provenance`/`snapshot`/`validate`/`retire`/`propose`/`vote`/
  `apply`) to v3.9 `instance.*` / `kernel.*` verbs. Honest-degradation fallbacks (transition→update,
  query→instances.list, governance `{ ok:false, gov_plane_unavailable }`) now have real server backing
  but degrade honestly until the pgCK CI gates land.

### Added — the L1 typed-instance cache (`ck-store.js`)
- **`ck-store.js`** — `CKStore` (default), a Map of `@id`/URN → typed JSONB instance fed only by dispatch
  replies + granted-scope events. **Not an RDF store**: no quads, no 6-way hex index, no DatasetCore, no
  SPARQL, no `toQuads`. Carries the former hex-store's *instance* projection (replace-by-id, dedup-by-seq,
  recent ring); the *triple* projection is gone. Reactive reads via `view`/`urn`/`bind` (`CKView`,
  `CKSubject`, `ckBind`). There is **no legacy ck-store** — this is `ck-store.js`.

### Changed — `ck-client.js` gains the dispatch transport (on the v1.4.2 vendored base)
- **`ck-client.js`** — the vendored v1.4.2 NATS WSS client gains the L0 dispatch surface the `ck.js`
  facade composes: a constructor dispatch-state block (`_pending` / `_scopeListeners` / `_dispatchMode` /
  `_dispatchIngress` / `_dispatchTimeout`), `disconnect()` pending/scope cleanup, Trace-Id correlation +
  granted-scope delivery in the subscription loop, and the methods `dispatch` / `_resolvePending` /
  `subscribe` / `affordances` / `close`. `dispatch()` carries the four-tuple ⟨verb, kernel_urn, payload,
  identity⟩; against a pre-CI-B pgCK the transitional `v3.8` shim maps each verb to its per-verb subject
  (removed at pgCK CI-B). The `./vendor/*` imports are unchanged — **no esm.sh, air-gapped**.

### Package / bundle
- **`package.json`** — `version` → `1.5.0`; `main` → `ck.js`; `exports`: `.` → `./ck.js`,
  `./internal/client` → `./ck-client.js`, `./internal/store` → `./ck-store.js`, `./client` →
  `./ck-client.js`; `files` adds `ck.js` + `ck-store.js`.
- **`Dockerfile`** — `COPY ck.js ck-client.js ck-store.js /` + `COPY vendor /vendor`; version label →
  `1.5.0`; header → v3.9 dispatch-only (vendored, air-gapped).

---

## [1.4.3] — 2026-06-11

**Corrective release — the first OCI bundle that actually ships the stripped client.**

### Fixed — release pipeline built `main`, not the tag (CRITICAL packaging integrity)
- `oci-publish.yml` checked out `ref: main` (since the v1.3.9 pipeline collapse). Releases v1.4.1/v1.4.2
  were tagged on a task branch (per the LOCKS discipline — release commits never land on `main`), so their
  CI builds packaged **main's stale v1.4.0 tree**: the published `:1.4.1` and `:1.4.2` OCI bundles are
  byte-identical to `:1.4.0` — the full pre-strip 18-file set (incl. `ck-hex-store.js`, `ck-rdf-bridge.js`,
  `ck-page.js`, `vendor/anime.esm.min.js`, and the esm.sh-importing client). **The strip announced in
  [1.4.1]/[1.4.2] never reached the published artifacts.** Found by oci-germination's byte-level bundle
  audit (verified 3×). The attestations are valid signatures over the wrong content — SLSA provenance binds
  digest↔workflow-run, not digest↔intended source tree.
- Fix: checkout now defaults to the **pushed tag**; `LATEST.md` is committed to `main` via an explicit
  `origin/main` checkout in the final step (never pushing the tag's tree to `main`).
- **Consumer guidance:** treat `:1.4.1`/`:1.4.2` as equivalent to `:1.4.0` (pre-strip). Pin **`:1.4.3`**
  for the stripped surface. Tags remain immutable on GHCR — no re-cuts.

### Changed
- `ck-client.js`: long-form result subscription broadened `result.kernel.<K>.action.>` →
  `result.kernel.<K>.>` (grammar-agnostic, mirrors the event-side breadth; Trace-Id is the correlator).
  Required for v3.9 relays, which publish `result.kernel.<K>.<verb>` without the v3.8 `.action.` shim segment.

Content is otherwise exactly the [1.4.2] claim: single `ck-client.js` with vendored `nats.ws` + `@msgpack`
under `vendor/` — no client RDF tier, no esm.sh, air-gapped.

---

## [1.4.2] — Unreleased

**Hardening — vendored transport; no runtime CDN; air-gapped.** Closes the last supply-chain vector
called out in v1.4.1: `ck-client.js` no longer runtime-loads `nats.ws` + `@msgpack/msgpack` from
**esm.sh**. Both are now **vendored locally** under `vendor/` as self-contained browser ESM bundles,
so the client has zero external runtime dependencies and runs air-gapped. No behavioural change — the
NATS WSS + Keycloak JWT surface is byte-for-byte the v1.4.1 client; only the import source moved from
CDN to local.

> Unreleased — no `1.4.2` tag until a built + attested `ghcr.io/conceptkernel/ck-lib-js:1.4.2` image
> verifies (`PROVENANCE.md`).

### Changed — vendored NATS transport (closes the esm.sh supply-chain vector)
- **`vendor/nats.ws.js`** — `nats.ws@1.30.3` + all transitive deps bundled to a single self-contained
  browser ESM (esbuild `--bundle --format=esm --platform=browser --target=es2020 --minify`). Exposes
  only the consumed named exports `{ connect, JSONCodec, headers }`. Node's built-in `crypto` is stubbed
  empty at bundle time — its only reference is a dead `require('crypto')` PRNG fallback unreachable in
  browsers (which use `globalThis.crypto.getRandomValues`).
- **`vendor/msgpack.js`** — `@msgpack/msgpack@3.0.0` bundled the same way; exposes `{ encode, decode }`.
- **`ck-client.js`** — imports rewritten from `https://esm.sh/nats.ws@1.30.3` /
  `https://esm.sh/@msgpack/msgpack@3.0.0` to `./vendor/nats.ws.js` / `./vendor/msgpack.js`. No `esm.sh`
  reference remains in the shipped module.
- **`package.json`** — `version` → `1.4.2`; `vendor/` re-added to `files` (publishes with the package).
- **`Dockerfile`** — `COPY vendor /vendor`; version label → `1.4.2`; header notes the vendored
  no-CDN/air-gapped posture.

---

## [1.4.1] — Unreleased (pending built + attested OCI image)

**Stripped intermediary — the "Critical Isolation Alpha" client half.** Removes the client RDF tier
and all unused/attack surface; keeps the NATS WSS client + Keycloak **JWT auth working exactly as
v1.4.0** (the current verb wire). `web2/` develops against this stripped client while the full
dispatch-only **v1.5.0** lands on its own staged, pgCK-gate-aligned thread.

> Unreleased — no `1.4.1` tag until a built + attested `ghcr.io/conceptkernel/ck-lib-js:1.4.1` image
> verifies (`PROVENANCE.md`). Coordinated via NOTIFIES with **pgCK** (`intermediary-isolation-alpha-release`,
> AGREED) + **oci-germination** (`intermediary-stripped-release`, confirmed: pipeline unchanged for the
> smaller bundle — bundle spec is a layout-agnostic full-root merge).

### Removed — client RDF tier + unused surface (archived locally, never in history)
- **`ck-rdf-bridge.js`** (`toQuads`, `dataFactory`, `makeNativeDatasetCore`) + **`ck-hex-store.js`**
  (the 6-way hex-indexed RDF graph mirror, `toRdfJs`, `DatasetCore`) — no client RDF/quad surface remains.
- **`vendor/anime.esm.min.js`** (vendored 3rd-party — supply-chain) + **`scripts/`** (dev tooling).
- **Unused render/page modules**: `ck-page`, `ck-bus`, `ck-kernel`, `ck-runtime`, `ck-registry`,
  `ck-shapes`, `ck-anim`, `ck-anim-grammar`, `ck-sound`, `ck-materializer`, `ck-store`, `index.html`.
- `package.json` `exports` reduced to `.` / `./client` → `ck-client.js`; `files` to `ck-client.js` + docs;
  Dockerfile ships `ck-client.js` only.

### Unchanged — "JWT as usual"
- **`ck-client.js`** — the v1.3 NATS WSS client (Keycloak JWT login/refresh, per-verb subject grammar,
  codec, dedup, dictionary, reconnect). No behavioural change; web2 imports `CKClient` exactly as today.

### Known remaining vector (tracked) — RESOLVED in 1.4.2
- `ck-client.js` runtime-loads `nats.ws` + `@msgpack/msgpack` from **esm.sh** (CDN) — needed for NATS;
  vendoring to close the last supply-chain vector is the immediate next step (coordinated with
  oci-germination). **Closed in [1.4.2]** by vendoring both into `vendor/*.js` (no runtime CDN).

---

## [1.4.0] — 2026-06-05

### Added — CKHexStore at repo root (`ck-hex-store.js`)
The native, 6-way hex-indexed in-memory quad store lands at root and ships in the OCI bundle. Skeleton was incubated under `ck-hex-store/` since commit `36629b7`; promoted now per pgCK's APPROVAL of the design (coordinated with pgCK).

**Public API (per pgCK-RESPONSE §3 — web2 placeholder migration is a pure import-swap):**

| Surface | Returns |
|---|---|
| `new CKHexStore(ck, opts?)` | instance — closes over CKClient for handles + dispatch |
| `insert(msg)` | `bigint[]` — newly added quadIds (drops, dedups, or applies replace-by-subject) |
| `remove(quadId)` / `removeBySubject(iriOrHandle)` | `boolean` / `number` |
| `match({ s?, p?, o?, g? })` | `bigint[]` quadIds, selectivity-aware over 6 indexes |
| `inflate(quadId)` / `inflateAll(qids)` | `{s, p, o, g}` IRI / literal records |
| `size` | total quad count |
| `subjects` | distinct-subject count |
| `predicates()` | `[{predicate, count}, …]` |
| `classes()` / `types()` | `[{type, count}, …]` distinct rdf:type objects |
| `recent(n)` | last n inflated quads in insertion order (bounded ring buffer, default 1024) |
| `toRdfJs()` | W3C RDF/JS spec-compliant DatasetCore view — **native, zero deps** |
| `bind(urn, fn, opts?)` / `bindOnce` | URN-pattern dispatch for sealed events / actions |
| `invoke(urn, payload, opts?)` / `ask(urn, params, opts?)` | trace-correlated request/reply over `ck.send()` |
| `view(iri)` | reactive `CKView` materializer (microtask-batched `change` events) |
| `on('insert'/'remove'/'remap', fn)` | low-level diagnostic events |

### Default ingest semantics — **replace-by-subject** (per pgCK-RESPONSE §3 Q3)
Re-seals (same `@id` arriving with a new body) now `removeBySubject(@id)` then re-insert, so stale quads don't accrete across updates. Opt out via `{ replaceBySubject: false }` for append-only / event-sourced consumers.

### Object handling — predicate-tail whitelist for refs (per pgCK-RESPONSE §2 Q2)
Bare strings at these predicate tails always resolve to NamedNode refs:
- `target_kernel` (e.g. `"pgCK"`)
- `part_of_goal` (e.g. `"backlog:pgCK"`)
- `created_by` (e.g. `"urn:ckp:participant:peter"`)

All other strings → literals. The IRI-shape heuristic (`https?://`, `urn:`, `ckp:`, `did:`, `tag:`) is NOT trusted for pgCK's bare-string values — only this whitelist forces NamedNode resolution. Plus the explicit `{"@id": "…"}` shape continues to be a NamedNode ref everywhere.

### Zero runtime dependencies (the through-line)
`toRdfJs()` imports the W3C-spec DataFactory from sibling `ck-rdf-bridge.js` (also dependency-free, hand-rolled). The returned DatasetCore is a small native implementation (~30 lines, set-based identity dedup, full match/add/delete/has/iterator surface). **No `@rdfjs/*` packages, no `esm.sh`, no `import()` of any URL — in the RDF/store layer** (`ck-rdf-bridge.js`, `ck-hex-store.js`). Those modules have an offline / air-gapped / attested-bundle posture.

> **Correction (2026-06-06):** an earlier wording read *"No esm.sh anywhere … as the rest of the stack,"* which is **not accurate for the transport**: `ck-client.js` still runtime-loads `nats.ws@1.30.3` + `@msgpack/msgpack@3.0.0` from esm.sh (lines 43–44). The zero-dependency / air-gapped posture is true for the RDF/store layer only. Vendoring the transport to close the gap is tracked for v1.10. Canonical current-state: [`SPEC.CK-LIB-JS.v1.4.0.md` §2.4](./SPEC.CK-LIB-JS.v1.4.0.md).

### Package
- `"./hex-store": "./ck-hex-store.js"` added to `package.json` exports.
- Dockerfile's existing `COPY ck-*.js index.html /` picks up `ck-hex-store.js` automatically. Bundle size impact: ~5 KB added (the file is 935 LOC, mostly comments and the 6-index plumbing).

### Coordination
Implements the v1.4 commitment from:
- The CKHexStore decision + locked roadmap, coordinated with pgCK.
- The CKHexStore spec review, coordinated with pgCK (APPROVED; 6 answers locked; esm.sh blocker eliminated).
- Offline testability — esm.sh removal closes the gap; smoke can now exercise `toRdfJs()` end-to-end.

### Not in scope for v1.4 (deferred)
- Real-pgCK corpus capture (testing spec T1) — needs live pgCK or pgCK-side CI publish (T4 ask in NOTIFY)
- `event.kernel.pgCK.snapshot` bulk-replay verb (pgCK side, non-blocking)
- pgCK `Dictionary.snapshot` publish (pgCK v0.2 line; CKHexStore self-allocates local handles until then)

---

## [1.3.14] — 2026-06-05

### Changed — `ck-rdf-bridge.js` re-cut with native DataFactory (zero runtime deps)
Per pgCK NOTIFY thread `v1.3.11.rdfjs-typed-message-store` RESPONSE-RESPONSE (4 Jun): **drop ALL external RDF libraries, including lazy-loaded `@rdfjs/data-model` from esm.sh.** A runtime CDN dependency breaks the offline / air-gapped / attested-bundle posture.

- `ck-rdf-bridge.js` now ships a hand-rolled, W3C-spec-compliant DataFactory (~60 lines: `NamedNode` / `BlankNode` / `Literal` / `Variable` / `DefaultGraph` / `Quad`). Zero `import()` calls. No esm.sh. No `@rdfjs/*` packages.
- `dataFactory` is now exported alongside `toQuads` for consumers who want spec-compliant RDF/JS terms without an external library.
- `toQuads()` is now **synchronous** (the previous async signature was only needed for the async esm.sh import). Backward compatibility: `await toQuads(msg)` still works since the value is just a synchronous return.

### Added — `@id`-absent defensive fallback in `_deriveEnvelope`
Per pgCK NOTIFY thread §2: when `data['@id']` is absent, derive `subjectIri` from `conceptType` + the type's id predicate (e.g. for `Task` type, look for body key ending in `task_id`). **Never pick `urn:ckp:participant:*` values** as the subject — those identify the actor of the action, not the affected resource. Safe complement to pgCK's `ckp.seal` projection that stamps `@id` for sealed events.

### Fixed — broken `SPEC.CK.LIB.JS.PUBLIC.v1.0.md` link in LATEST.md template
Internal SPEC drafts moved out of the public tree today. LATEST.md template in `oci-publish.yml` updated to drop the now-broken link.

### Coordination
Closes pgCK's review corrections. Next: v1.4 CKHexStore promotion from the incubated skeleton to root, using the same native DataFactory.

---

## [1.3.13] — 2026-06-04

### Added — `ck-rdf-bridge.js` (optional RDF/JS Quad bridge)
New file `ck-rdf-bridge.js` exposes:

- **Static** `toQuads(msg, opts)` — convert a CKClient envelope into an array of rdf.js Quads. Lazy-loads `@rdfjs/data-model@2.1.0` from `esm.sh` on first call (same CDN-import pattern as `nats.ws` and `@msgpack/msgpack`).
- **Instance** `ck.toQuads(msg, opts)` — added to `CKClient.prototype` when the bridge file is imported. Closes over `this.iriForHandle()` so binary-delta wire path auto-resolves dictionary handles.

Handles both envelope shapes:

| Shape | Body looks like | Behavior |
|---|---|---|
| JSON-LD body (v1.2 / v1.3 JSON path) | `{ "@id": "…", "type": "…", "<predIri>": <value>, … }` | One quad per non-control property + rdf:type quads from `msg.conceptType` (v1.3.12) |
| Binary delta (v1.3 binary path) | `{ e, p, o, g?, seq? }` | Single quad; `e`/`p`/`o`/`g` either inline IRI strings or uint32 handles inflated via dictionary |

Literal typing: strings → `xsd:string` (or `namedNode` if they look IRI-shaped per `https?://`, `urn:`, `ckp:`, `did:`, `tag:` heuristic); integers → `xsd:integer`; non-integers → `xsd:decimal`; booleans → `xsd:boolean`. Object refs detected via `{"@id":"…"}` shape → `namedNode`.

### Compatibility
- **Zero bundle cost when not imported.** Consumers who do not `import './ck-rdf-bridge.js'` pay nothing — neither the bridge code (~3.5 KB raw) nor the lazy `@rdfjs/data-model` CDN load.
- **No CKClient changes.** Bridge is purely additive on `CKClient.prototype` and pulls only from the v1.3.12 typed-envelope fields + dictionary API already shipped in v1.3.x.
- **No new wire/contract behavior.** This is a converter, not a protocol change.

### Package entry
New export added: `import { toQuads } from '@conceptkernel/cklib/rdf-bridge'` (npm staging) or `import { toQuads } from '/cklib/ck-rdf-bridge.js'` (OCI bundle).

### Coordination
Closes the v1.3.13 commitment from the CKHexStore design coordination with pgCK. The `toQuads()` bridge stays even though pgCK locked CKHexStore as the in-client store flavor (the bridge serves per-message conversion / export needs orthogonal to the store choice). If pgCK confirms the bridge is redundant given upcoming `CKHexStore.toRdfJs()`, it can be deprecated in v1.4+ — no removal in v1.3.x line.

### Next
- v1.4: `ck-hex-store.js` (CKHexStore — 6-way hex index over uint32 dictionary handles, no library dep, ~5 KB inline). Will be preceded by `SPEC.CK.LIB.JS.HEXSTORE.v0.1.md` for pgCK review.

---

## [1.3.12] — 2026-06-04

### Added — Typed envelope on delivered messages (additive)
Per coordination with pgCK on the typed-message store, the `event` / `result` / `broadcast` / `error` channels now deliver five additional fields alongside the existing `{ subject, headers, data, traceId }`:

| Field | Derivation | Use |
|---|---|---|
| `msg.kind` | the channel name (`event` / `result` / `broadcast` / `error`) | what kind of message this is, without re-deriving from subject grammar |
| `msg.subjectIri` | `data['@id']` when present; else `null` | the IRI/URN of the sealed instance — populated for events from pgCK seal projection (their commit `7e94893` stamps `@id = ckp://<Type>#<id>`) |
| `msg.conceptType` | `data['@type'] ?? data['type']` | the SHACL/concept type (string or array of strings) |
| `msg.kernel` | parsed from NATS subject: long-form `<kind>.kernel.<K>.<verb>` (strips trailing `.action` for input/result) or short-form `<kind>.<K>` fallback | the kernel name (e.g. `pgCK.Task`) without splitting on `.` ambiguity |
| `msg.verb` | last segment in long-form (e.g. `sealed`, `created`); `null` in short-form / broadcast | the event/action verb |

### Compatibility
- **No breaking changes.** All v1.3.x consumers that read only `subject` / `headers` / `data` / `traceId` continue to work unchanged.
- New fields are derived once at delivery time from the NATS subject + decoded body. The body remains the source of truth — these fields are caches/projections.
- For pre-`@id`-stamped bodies (non-sealed paths, transient errors, legacy events), `subjectIri` is `null`. Consumers fall back to body inspection if needed.

### Coordination
Locks the v1.3.12 commitment from the CKHexStore design coordination with pgCK. pgCK web2's placeholder `rdfjs/engine.js` can pivot on `msg.subjectIri` and `msg.conceptType` directly; no need to re-grep subject grammar. Next: v1.3.13 ships `ck-rdf-bridge.js` (the `toQuads()` per-message bridge), v1.4 ships `ck-hex-store.js` (CKHexStore — the locked in-client store flavor).

---

## [1.3.11] — 2026-05-29

### Changed
- Aligned to [`SPEC.OCI.BUNDLE.v0.3`](https://github.com/sporaxis-com/oci-germination/blob/main/SPEC.OCI.BUNDLE.v0.3.md) — supersedes v0.2 as the authoritative packaging protocol for the fleet. CK.Lib.Js is recognized under v0.3 as a **Shape A (filesystem-layer OCI image)** artifact (§1.1) — already the shape we shipped from `FROM scratch` since v1.2.0, no Dockerfile restructure required.
- `Dockerfile` adds `LABEL org.opencontainers.image.licenses=MIT` per v0.3 §2.1 (Recommended manifest labels for Shape A).
- `.github/workflows/oci-publish.yml` build step now injects `org.opencontainers.image.revision` (git SHA), `org.opencontainers.image.created` (commit timestamp), and `org.opencontainers.image.licenses` labels per v0.3 §2.1 Required + Recommended set.
- `LATEST.md` render template (in `oci-publish.yml`) updated: spec link points to `SPEC.OCI.BUNDLE.v0.3.md`; bundle.yaml example bumped to `spec_version: 0.3` and now shows BOTH the v0.2-compatible `static_web[]` form AND the new v0.3 `layer_sources[]` form, each with the required `attestation_repo: ConceptKernel/CK.Lib.Js` field per v0.3 §3.2 / §3.4; an explicit reference to the v0.3 §4 build-time `gh attestation verify` gate added.
- `COMPLIANCE.md` reference updated from `SPEC.OCI.BUNDLE.v0.1.md` to `SPEC.OCI.BUNDLE.v0.3.md` with explicit Shape A designation note.

### Compatibility
- No wire-format change. The pulled image is byte-for-byte identical in shape and content to v1.3.10 (apart from the added OCI labels and the version string). Existing `static_web:` declarations in downstream `bundle.yaml` files continue to render correctly under v0.3 generators (§10 backwards compatibility).
- Downstream consumers (`oci-germination`'s `bundle-ck-allinone`, `bundle-pg17-pgrdf-pgck-web-cklib`, `bundle-pg17-pgrdf-pgck-static-cklib`) MAY bump their `spec_version: 0.2` → `0.3` and add `attestation_repo: ConceptKernel/CK.Lib.Js` to the CK.Lib.Js entry to opt into v0.3's pre-build attestation gate. Bumping is non-blocking.

---

## [1.3.10] — 2026-05-28

### Changed
- `LATEST.md` template (rendered by `oci-publish.yml`) rewritten to match pgRDF's `LATEST.md` structure: introduces per-arch table with Created (UTC) column, consolidated properties table (artifact type / aggregate index / aggregate digest / provenance / verify CLI / release notes / repo packages view), "Verifying any artifact above" section with both multi-arch and per-arch leaf verify commands + explanation of what successful verify means, "Pin policy" section.
- No code or runtime change.

---

## [1.3.9] — 2026-05-28

### Pipeline iteration #9 — collapsed pipeline (one workflow, end-to-end)
- v1.3.8 confirmed GHA build + push + SLSA attestation works; `gh attestation verify` accepts the v1.3.8 digest. However the chained `workflow_run` event from `oci-publish` → `update-latest-md` was blackholed (no run created), so LATEST.md was not auto-updated.
- v1.3.9 collapses everything into a single workflow `oci-publish.yml`: build → push → attest → `gh attestation verify` (Rule 2 gate) → render LATEST.md → `gh release create` → commit LATEST.md to main. No chained workflow event needed.
- `update-latest-md.yml` deleted.
- `PROVENANCE.md` Rule 3 amended to permit any workflow that gates on attestation in the same job (instead of naming a specific separate workflow). Single-workflow setup is the canonical path for this repo.

---

## [1.3.8] — 2026-05-28

### Adopted PROVENANCE.md release policy
- New file `PROVENANCE.md` adapted from pgCK's pattern: 5 hard rules (GHA-only builds, LATEST.md attestation gate, workflow-only LATEST.md writes, previous-tag-in-LATEST gate, release-often discipline) + bootstrap table + enforcement matrix + verify recipe.
- `LATEST.md` rewritten to state "no attested release yet" per Rule 2; will be auto-populated by `update-latest-md.yml` after the first attested release.

### Pipeline wiring
- `oci-publish.yml` adds `actions/attest-build-provenance@v1` step → issues SLSA Build Provenance v1 attestation, signed by GitHub's Fulcio CA, recorded in Sigstore Rekor, pushed as OCI referrer. Requires new permissions: `id-token: write`, `attestations: write`.
- New workflow `update-latest-md.yml` — the only allowed writer of `LATEST.md` per PROVENANCE Rule 3. Triggered by `workflow_run` of `oci-publish` on success. Verifies attestation via `gh attestation verify`; if accepted, renders and commits `LATEST.md` with version + per-arch digests + run URL + verify command.

### Pipeline iteration #8
- v1.3.4 → v1.3.7 attempts: tag-push events silently dropped (no GHA runs created) whenever the workflow included an in-pipeline `gh release create` step. v1.3.8 removes the release-create step (will be added via a separate workflow later if Rule 3 needs it) and adds the attestation step which is the higher-priority provenance contract.
- Expected outcome: tag v1.3.8 push → `oci-publish` runs → builds + pushes + attests → `update-latest-md` fires on completion → verifies + writes LATEST.md.

---

## [1.3.7] — 2026-05-28

### Pipeline iteration #7
- v1.3.6 used `publish.yml` — but GitHub recycled the OLD workflow_id `256288279` (from the original Apr 4 publish.yml). Recycled-id may carry stale routing state. Tag-push event still silently dropped.
- v1.3.7: workflow renamed to `oci-publish.yml` — a filename that has NEVER existed in this repo's history. Expected to receive a brand-new workflow_id from GitHub and a fresh event-routing registration.

---

## [1.3.6] — 2026-05-28

### Pipeline iteration #6
- v1.3.5 (no workflow edit) also didn't trigger — busts the "edit-breaks-routing" hypothesis.
- v1.3.6: rename workflow `release-pipeline.yml` → `publish.yml` (fresh filename = new workflow_id = fresh GitHub registration) AND remove the `concurrency:` block (possible source of event dedupe). Workflow content otherwise unchanged from v1.3.4 (build+push+in-pipeline-release-create).

---

## [1.3.5] — 2026-05-28

### Pipeline iteration #5
- v1.3.4 attempt: workflow file edit (added in-pipeline `gh release create` step) appears to have broken the tag-event routing — tag push to `v1.3.4` did not generate any GHA run (only branch-push from main commit, filtered).
- Hypothesis: GitHub's workflow registration goes into a temporarily-broken state immediately after a workflow file edit. v1.3.3 worked because the workflow had just been created in a fresh state; v1.3.4 broke because the edit triggered re-parsing.
- v1.3.5 tests the hypothesis: **no workflow file change**. Only version files bumped. If the v1.3.5 tag triggers the workflow (which still has the in-pipeline release-create step from v1.3.4), the hypothesis is confirmed AND the release-create step gets exercised.

---

## [1.3.4] — 2026-05-28

### Pipeline iteration #4
- v1.3.3 confirmed end-to-end GHA build+push works (run #26591475079, 24s, success). However the v1.3.3 GitHub Release object was created manually via `gh release create` from local CLI — a violation of the rule that ALL release operations happen inside GHA.
- v1.3.4 adds a `gh release create` step to `release-pipeline.yml` so the Release object is created by the workflow itself with a clean bare-tag title (`v1.3.4`, no decorations) and notes that include the run URL, commit SHA, and index digest as built-in provenance.
- The v1.3.3 release was deleted; the v1.3.3 tag and image remain on GHCR as the historical record of the first GHA-built image.

---

## [1.3.3] — 2026-05-28

### Pipeline iteration #3
- v1.3.2 attempt #2 progress: workflow file `release-pipeline.yml` correctly registered, tag-event routed (19s run on `v1.3.2`), multi-platform build succeeded. **But** the push step failed with `denied: permission_denied: write_package` — the GHCR package `ck-lib-js` had no Actions-access grant for the workflow.
- **Fix between v1.3.2 and v1.3.3:** maintainer added `CK.Lib.Js` repo with `Write` role under https://github.com/orgs/ConceptKernel/packages/container/ck-lib-js/settings → "Manage Actions access".
- v1.3.3 retests the full pipeline with the same workflow that built successfully in v1.3.2. Expected: GHA pushes `ck-lib-js:1.3.3` + `:latest` to GHCR with attached build provenance attestation, satisfying the LATEST.md GitHub-provenance requirement.

---

## [1.3.2] — 2026-05-28

### Pipeline iteration #2
- v1.3.1 attempt #1 failed: `release: published` event also blackholed (only branch-push events fire workflows in this repo).
- v1.3.2 attempt #2: fresh workflow filename `release-pipeline.yml` (deletes `gha-build-and-push.yml`), single trigger `push: tags: ["v*"]`, `concurrency: group: release-${{ github.ref }}` to break any potential stuck lock, no `if:` guard, minimal job surface.
- No source-code change.

---

## [1.3.1] — 2026-05-28

### Changed
- **Pipeline-only bump** — no source-code change. v1.3.1 exists solely to iterate the GitHub Actions release pipeline (the v1.3.0 tag did not pair with a GHA-built artifact due to a tag-push event routing issue; v1.3.1 attempts the `release: published` event as a different trigger bus).

### Pipeline iteration #1
- Workflow `.github/workflows/gha-build-and-push.yml` now responds to three event types:
  - `release: types: [published]` (primary — different event bus, may bypass cached routing)
  - `push: tags: ["v*"]` (kept as fallback)
  - `workflow_dispatch` (kept for manual)
- `Resolve version` step handles all three event sources.
- `Create GitHub Release` step suppressed when triggered by `release: published` (release already exists in that path).

---

## [1.3.0] — 2026-05-28

### Added — Long-Form Subject Support (v3.8 Canonical)
- **Dual-subscribe** on `result.<K>` (short) AND `result.kernel.<K>.action.>` (long, v3.8 canonical)
- **Dual-subscribe** on `event.<K>` (short) AND `event.kernel.<K>.>` (long)
- **Dual-publish** on `input.<K>` (short) AND `input.kernel.<K>.action.<verb>` (long, when `data.action` is present)
- Short-form subjects marked **deprecated**; will be removed in v2.0

### Added — Display / Broadcast / Observer Roles
- **`subscribe:` constructor option** — opt out of `result` channel for broadcast-only roles (e.g. `subscribe: ['event']`). Default `['event','result']` preserves v1.2 behavior.
- **`extraSubjects:` constructor option** — subscribe to non-kernel-derived subjects (e.g. `broadcast.<project>.<channel>`, `event.CK.Compliance.violation`). Emits via `ck.on('broadcast', ...)`.
- **`topicDefs:` constructor option** — advanced callers can override the kernel-derived topic list entirely.

### Added — Binary Wire Profile (Codec-Transparent)
- **MessagePack codec support** for `event.kernel.*` and `stream.kernel.*` messages
- Codec selection via `Content-Encoding: msgpack` header (JSON when absent)
- `ck.on('event', handler)` signature unchanged across codec swap; `msg.data` always exposes decoded payload
- MessagePack loaded from `https://esm.sh/@msgpack/msgpack@3.0.0` (same CDN pattern as nats.ws)

### Added — Per-Subject Deduplication
- Reads `Ck-Seq` header on incoming messages, dedups against per-subject `Set<seq>`
- Cap of 1000 entries per subject; LRU-style eviction at threshold
- Graceful degrade: if `Ck-Seq` header is absent, no dedup (v1.2-compatible behavior)
- `seq` source is publisher-assigned (per pgCK §C lock: `ckp.ledger.id`); browser doesn't generate

### Added — IRI Dictionary (Per-Project) Auto-Sync
- Auto-subscribes to `event.kernel.Dictionary.v_bumped` + `.snapshot` when `kernel:` is set
- Maintains internal `handles` ↔ `reverse` map (int → IRI both directions)
- `dictVersion: <N>` constructor option (default 0); embedded in NATS CONNECT `name` field for server-side snapshot delivery
- New public API: `ck.handleForIri(iri)` / `ck.iriForHandle(handle)` / `ck.dictVersion`
- Dictionary messages do NOT emit on `'event'` channel — internal infrastructure

### Added — Per-Kernel Error Broadcast
- Auto-subscribes to `event.kernel.<K>.error` when `kernel:` is set
- Emits via `ck.on('error', handler)` (existing channel; new traffic source)

### Changed — Reconnect on Auth Upgrade
- `ck.login(user, pass)` now closes NATS and reconnects with JWT in CONNECT options (was: in-place token update)
- `ck.logout()` reconnects as anonymous (drops authenticated permissions cleanly)
- Token refresh (`_maybeRefreshToken`) also reconnects to refresh server-side permission ACLs
- Locked per pgCK §G.3 + §15 (consistent reconnect strategy across all auth state changes)

### Changed — Default `clientId`
- Default client_id changed from `ck-web` to `ck-browser` (per pgCK §11 confirmation)
- Override via `clientId:` constructor option (e.g., per-tenant in marketplace SKU)

### Changed — README Subject Family Table
- Long-form subjects now documented as canonical
- Short-form aliases explicitly marked deprecated with v2.0 removal target
- Added v1.3 additions: `event.kernel.<K>.error`, `event.kernel.Dictionary.*`, `event.CK.Compliance.violation`

### Compatibility
- **No breaking changes from v1.2.x.** All existing CKClient code continues to work.
- v1.2.x callers that subscribed only to short-form subjects continue to receive events.
- Dictionary + binary paths activate transparently when pgCK starts publishing the relevant messages (pgCK v0.2 dependency).

### Coordination
- v1.3.0 design surface fully locked via design coordination with pgCK (transport / binary / identity alignment).
- Per pgCK §F: requires pgCK v0.2 for `ckp.dictionary` table + `ckp.ledger.id` → wire-seq plumbing. CKClient v1.3.0 ships with graceful JSON fallback when those server-side pieces aren't yet shipped.

---

## [1.2.1] — 2026-05-28

### Fixed
- **OCI Bundle Layout** — Files now land at image root (`/ck-client.js`, `/index.html`, `/vendor/`) instead of nested under `/ck-lib-js/`. Consumers using the spec-standard `COPY --from=cklib_source / dest/` pattern get the expected layout without manual path adjustments. Resolves runtime 404s in oci-germination composites (`bundle-ck-allinone`, `bundle-pg17-pgrdf-pgck-web-cklib`) where `/cklib/ck-client.js` was resolving to a missing path.

### Removed
- **Dead-Weight `node_modules/`** — `npm install --production` step removed from Dockerfile. The published bundle no longer ships `node_modules/{nats.ws,nkeys.js,tweetnacl}/`. `ck-client.js:31` loads `nats.ws` from `https://esm.sh/nats.ws@1.30.3` at runtime; bundling these modules was unused weight.
- **`package.json` / `package-lock.json`** — No longer copied into the OCI bundle. They remain in the source repo for npm package metadata, but are not part of the static artifact.
- **`builder` stage** — Dockerfile is now a single `FROM scratch` with direct `COPY` of source files. No multi-stage build needed.

### Changed
- **Bundle Size** — Reduced from 2.07 MB to ~80 KB (96% smaller).

### Migration Note for Consumers
If you were using the v1.2.0 workaround `COPY --from=cklib_source /ck-lib-js/ dest/`, switch back to the spec-standard root copy:
```diff
- COPY --from=cklib_source /ck-lib-js/ /app/cklib/
+ COPY --from=cklib_source / /app/cklib/
```
Pin `bundle.yaml` `source_image:` to `ghcr.io/conceptkernel/ck-lib-js:1.2.1`.

---

## [1.2.0] — 2026-05-26

### Added
- **OCI Bundle Release** — Static artifact published to GHCR (`ghcr.io/conceptkernel/ck-lib-js:1.2.0`)
- **Multi-Platform Support** — Images built for linux/amd64 and linux/arm64
- **GitHub Actions Automation** — Workflow-dispatch-based release pipeline via `workflow_dispatch` inputs
- **Sporaxis Compliance** — Bundle adheres to SPEC.OCI.BUNDLE.v0.1; static-only (ckp:static designation)

### Changed
- **Removed Dev Target** — Eliminated 145MB http-server variant; bundle is now 2.07MB static artifact only
- **Simplified Dockerfile** — Single `FROM scratch` target for folder mounting (no Node runtime in bundle)

### Fixed
- **Multi-Platform Manifest** — Corrected per-architecture digest handling (amd64 and arm64 now properly differentiated)
- **Public Access** — Bundle is anonymous-accessible via GHCR (no authentication required for pulls)

### Technical Details
- **Bundle Size:** 2.07MB (JS source + nats.ws deps)
- **Artifact Type:** ckp:static (mount-friendly filesystem layer)
- **Transport:** NATS WSS v2.14+ (input.kernel.* → result.kernel.* affordance pattern)
- **Compliance:** CKP v3.8 Core JSON profile (v1.1.0); binary optimization deferred to v1.3.0

---

## [1.1.0] — 2026-05-20

### Initial Release
- Core JSON message profile for NATS WSS browser client
- Affordance request/reply pattern (input.kernel.* → result.kernel.*)
- Event subscription (event.kernel.*, stream.kernel.*)
- nats.ws v1.30.3 as sole dependency

---

## Versioning Roadmap

| Version | Focus | Status |
|---------|-------|--------|
| **1.1.0** | Core JSON profile | ✓ Released |
| **1.2.0** | OCI bundle + GHCR publishing | ✓ Released |
| **1.2.1** | OCI layout fix + bundle slim-down | ✓ Released |
| **1.3.0** | Binary codec + dedup + display roles + long-form subjects | ✓ Released |
| **1.4.0** | Keycloak / JWT identity plumbing (per-tenant realm) | ⧗ Planned |
| **2.0.0** | TypeScript definitions + remove short-form subjects (no REST API, ever) | ⧗ Planned |

---

**Repository:** https://github.com/ConceptKernel/CK.Lib.Js  
**Package:** https://ghcr.io/conceptkernel/ck-lib-js  
**License:** MIT
