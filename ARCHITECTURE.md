# Architecture

The local Next.js app serves the cinematic site and a separate sandbox. Phase I uses an isolated CLI process for each proof. Phase II uses one SQLite transaction boundary for the payment switch with institution-scoped ledgers and separate issuer keys. This models three logical institutions within a single trust domain. Separate processes and network consensus are outside this milestone.

## Milestone 1 · local service

The /sandbox page uses /api/sandbox via Next.js Node runtime. The client never connects to SQLite. The command parser in packages/sandbox/types.ts validates discriminated TypeScript commands and rejects unexpected fields. The bank module wraps the same circomlibjs signing primitive as the Phase I SDK. The switch uses Node 24 built-in SQLite. No additional daemon or database package is needed.

- GET with X-Kavach set to synthetic returns balances, transactions, bank-scoped postings, reconciliation status, draft and the 30 most recent events. Snapshot responses exclude keys, openings of holder commitments and signed credentials.
- POST also requires JSON and a matching loopback HTTP Origin. Create uses bank and key. Transfer uses sender, recipient, amount in paise and key. Verify and select use the payment ID. The response includes result and a fresh snapshot. Typed request definitions and response snapshot are in packages/sandbox/types.ts.
- SQLite BEGIN IMMEDIATE serializes writers across connections. Requests store the normalized command and result ID. Identical retries return that ID. Conflicting reuse fails. The UI reuses the pending key on retry until a successful response, within the loaded page. A new request after reload has a new key.
- One bank-scoped entry per payment leg. The balance view sums immutable opening values and signed deltas. A debit trigger rejects overdrafts. Reconciliation checks the two amounts, accounts and banks, zero net change, zero entries on declined payments and nonnegative balances. Any failing write rolls back the receipt, entries, request key and events together.
- The SQLite events table is the shared local event journal. The UI refreshes with each response or manual Refresh. Continuous push, multi-user sessions, separate physical banks and fault-tolerant routing are deferred.
- Fixture derivation hashes a version tag, unsigned 32-bit seed and label. Each fresh seed produces three initial accounts and three deterministic payments at fixed synthetic times. Keys and holder secrets always use operating-system randomness. The generator reproduces the economic dataset, not signatures.

## Integrated payment reporting

Select a settled transaction in the explorer. The lab reads that local selection and requests proving using a transaction ID. The server validates the selection and signature and supplies the witness to a local TypeScript subprocess. The only saved prepared result is public proof material and timing data. Submission rechecks the selection, expected signals and proof, then sends calldata through a local Anvil account. The contract emits Submitted and consumes the nullifier. A separate static call checks that replay reverts. The switch commits the public receipt and Anvil state dump in one version-checked SQLite transaction. If a competing update wins, retry with current state. Each operation starts a loopback-only Anvil process and restores the last committed snapshot. This is local state continuity, not an always-online network. No remote RPC is used.

## Browser-only release

The export step builds a separate Next.js static tree from the UI and omits the API directory. A runtime adapter dispatches commands to a dedicated worker. It shares command validation, issuer signatures, membership construction and circuit artifacts with the local application. Only a verified result can be staged or saved. Verification is repeated on pending-proof restoration and report saving. The browser uses a random session context and records a tab-local receipt with no simulated gas charge. The local application continues using loopback endpoints, SQLite and Anvil.
