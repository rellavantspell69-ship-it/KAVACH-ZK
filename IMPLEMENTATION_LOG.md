# Implementation log

## Milestone 0 · baseline accepted

Inspected the source tree, dependency locks, generated artifact layout, test suite, both API routes and running localhost UI. The repository initially had no commits. Node 24.19.0. TypeScript passed, Vitest passed 7/7, Foundry passed 2/2. Local Anvil accepted one report and rejected five negative cases. The existing browser lab and sample controls were present.

| Component | Baseline classification | Evidence or limitation |
| --- | --- | --- |
| Layout, Header, Action, Hero, FinalProtocolSeal | Functional | Navigation, protocol reader and source links |
| ProtocolPreloader, ContinuousLightPath, useSpring, Logo, MechanicalLogo, ScrollFocusSection | Functional | Local motion and reduced-motion controls |
| GlassWorkflowWindow, Diagram | Simulated | Illustrative steps, independent of the prover |
| ProtocolDashboard, PerformanceMeter | Partially functional | Three measured fixtures and session runs, no durable registry |
| PrivacyComparison | Simulated | Example disclosure fields alongside real public signals |
| ProofLaboratory, Page, API run, API source | Functional | Local demo streams stages and results, allowlisted source reader |
| Merkle stage | Placeholder | Explicitly skipped by the current circuit |
| SDK simulatedBank | Simulated | Ephemeral issuer with real EdDSA-Poseidon |
| SDK prove, verify, calldata, Credential and Transaction circuits | Functional | Real witness and Groth16 verification for the existing statement |
| Reports, generated verifier, setup, contracts and demo scripts, tests | Functional | Single issuer and temporary chain, local development ceremony |
| Persistent banks, switch, accounts, explorer, reporting from payments | Not implemented | First four belong to M1, reporting belongs to M2 |
| ML, graph, private registry, interbank messages, security UI and sharding | Not implemented | Deferred in milestone order |

Decision: keep Phase I intact. Add a separate Next.js workspace route and a typed local service with transactional SQLite storage. No M0 blockers. The signed statement needs extension for M2.

## Milestone 1 · accepted

- Built the SQLite switch, three institution contexts, seeded fixture generator, account and transfer UI, explorer, signed receipts and single local report selection.
- Shared the signing primitive with the Phase I SDK. Kept the landing motion, single-issuer circuit, contracts and temporary demo. The new route uses the existing typography, local icons and dark glass styles.
- TypeScript passed. Vitest passed 16/16 (seven baseline plus nine sandbox cases). Tests cover three issuer keys, deterministic fixtures, two database connections, replay and conflicting keys, invalid inputs, insufficient funds, rollback on injected credit failure, exact spend, persistence, tampering, reconciliation failure and Phase I proof compatibility. Foundry passed 2/2. Anvil accepted one report and rejected five cases. Next.js production build passed.
- Browser acceptance on seed 42 created a Lumen account and sent ₹12.34 to Fern. The sender retained ₹987.66. Postings were −1,234 and +1,234 paise. Verified the signature, checked the download link and saved the draft. The four accounts, four payments, reconciliation and signature persisted through a server restart. Checked desktop and mobile explorer layouts. HTTP checks rejected foreign Origin with 403 and an unknown bank with 400.
- No M1 blockers. All identities and funds are synthetic. The shared local database is a deliberate simulation boundary. The snapshot is refreshed on demand. No M2 submission, real network, ML classification or review outcome was added.

## Phase I and II integration

The original demo remains independently runnable. The shared Proof Lab uses the selected signed payment for a separate five-signal Groth16 circuit. The local relay restores chain state from SQLite and checks duplicate rejection. Review is pending and the operator can link reports to synthetic payments.

TypeScript passed, Vitest passed 17/17 and Foundry passed 2/2. The original demo accepted one and rejected five cases. Next.js production build passed. Browser testing on isolated seed 92743 confirmed generation, explicit submission and receipt persistence after reload. After restart, HTTP tests confirmed the original empty-body demo and a second selected payment submission with both receipts present. Seed 42 retained the unsubmitted draft.

## Cinematic restoration

Recovery branch recovery/before-motion-6f145cd protects the integrated build. Compared af99363 with 6f145cd and rendered both. The original native Canvas 2D, SVG, CSS and requestAnimationFrame implementation was present. No GSAP, Lenis, Framer Motion or WebGL runtime was part of that reference. The affected tab had untouched server markup, an unsized canvas, no plate variables and a stalled ledger. A reload restored all of them. The initial failure trigger was not recorded. A missing client bundle reproduces the symptoms. The landing page now retries unmounted startup once per tab when session storage is available. Persistent asset failures still require repair. A selected payment also disabled the workflow timer and SVG packet independently. Live progress is now available through the status control and during active operations.

Run npm run test:visual with the production site on localhost port 3001. The checked-in snapshot is the 120 by 490 light-stream crop at (510,140) from af99363 in Chrome at 1280 by 800 with reduced motion. It excludes dynamic text. The mean absolute channel difference was 1.74 of 255 in the restored build. Normal browser runs had no console errors. The separate fault injection test deliberately blocks first-load scripts. Mobile was checked in an emulated viewport. The Next production build, TypeScript, 17 Vitest tests and two Foundry tests passed. The local demo accepted one proof and rejected five invalid or repeated operations.

## Phase III · Cryptographic Kinetics · A and B

Baseline 87b7c9f is protected on recovery/pre-kinetics-87b7c9f. Captured pre-change Playwright screenshots under build/pre-kinetics. The initial visual suite passed. The original animation system uses CSS, SVG, Canvas 2D and native frame callbacks. Reused it without new dependencies or a layout change. Rounded pre-existing SVG diagram coordinates to six decimal places after Chrome development mode reported a server/client trigonometry rounding mismatch.

Stage A introduced a typed, local, one-way event bridge. It filters payloads to stage names and simulated bank codes. It never carries witness data. Future intelligence, risk and sharding events have types only. The render scheduler gates individual canvases with intersection, visibility and reduced-motion settings. It caps DPR at 1.5 and adapts detail and draw cadence using observed frame intervals, viewport size and reported hardware concurrency. Static diagrams wake on state or size changes. Stage A type checking and both unit tests passed before visual integration.

Stage B adds seeded Perlin gradient flow behind the original landing stream, a geometric proof diagram in the selected-payment lab and a three-bank route display next to transfer feedback. Proof progress comes from the local relay with additional witness, proving and verification stage notifications. The success seal depends on a verified result or a previously verified staged proof. Routing visualizes the local operation in this tab, with switch and recipient timing choreographed from the response. The switch does not expose packet-level timestamps. A decline stops the route. The old illustrative hero and Phase I demo remain separate.

Production build, TypeScript, 19 Vitest cases and two Foundry cases passed. The Phase I demo accepted one and rejected five, with 1,345 ms proving time and 276,166 gas for the accepted case. The production visual suite passed, including scene remount, original loader, glass, plates, continuous light, focus reveals, final seal, reduced motion and forced startup recovery. The mean channel difference against the original Phase I crop was 2.35 of 255, under the existing limit of 6.

To reproduce, use the production site on port 3001 for npm run test:visual. Start a separate production server from apps/web on loopback port 3002 with KAVACH_SEED set to 461381. Run npm run test:kinetics at the repository root. This second suite writes synthetic transfers and prepared proofs only to that test seed and checks the seed before edits. Browser screenshots stay under ignored build/. Mobile checks use an emulated viewport in desktop Chrome. Stages C through E are deferred by the requested scope.

The final production kinetics run passed at 1280×800 and 390×844. Both runs observed idle routing, insufficient-funds refusal, settlement and signature, a real proof in progress without a seal, the verified seal and its removal after a concurrent selection change caused the stale submission to fail. No console or page errors occurred. At each size, 90 browser animation frame intervals sampled over approximately 1.5 seconds on the hero had a median of 16.7 ms and p95 of 16.8 ms. These describe browser callback cadence only. Canvas redraws are intentionally throttled. The default seed retained all four transfers and its selected payment.

## Release preparation · browser demo and local lab

Recovery branch recovery/pre-release-81eef6e preserves the pre-release site. A separate static build isolates the hosted simulator per tab and runs actual signing and Groth16 work in short-lived browser workers. No public SQLite, Anvil or proving HTTP endpoints are exported. Browser receipts stay in the session. This substitutes an educational tab registry for a hosted backend. Durable multi-user reporting remains out of scope.

Reduced the initial headline delay, limited Inter to two font subsets, enlarged touch areas, reconciled accessible button names, paginated history and separated Phase I examples from Phase II proof data. The payment workflow exposes selection, verification and explicit submission as distinct actions. Static and local Next builds passed. The public test simulated a decline and a signed payment, verified the receipt, generated and reverified a proof after reload, saved a report and confirmed an independent tab was empty at 1280 and 390 pixels. No API calls or payment uploads occurred. Single local static LCP observations were 888 and 364 ms respectively. These are individual browser measurements.

The local visual suite passed with a mean channel difference of 2.45 against Phase I. Type checking, 19 Vitest cases, two Foundry cases and the original demo passed. The demo accepted one proof and rejected five operations. Fresh builds must compile Solidity before running the integration tests. CI runs on Windows because local contract tooling is platform specific.
The local desktop and mobile kinetics suite also passed transfer refusal, settlement, verified proof, and stale selection rejection.
