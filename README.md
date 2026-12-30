# KAVACH-ZK

A research simulator for transaction-backed reporting. Use fictional payments only. A valid proof shows that a transaction credential satisfies the circuit. It does not establish fraud or identify a real bank customer.

## Two ways to run

| | Browser demo | Local research lab |
| --- | --- | --- |
| Payment signing | Three synthetic issuers generated in a worker | Simulated banks on the local server |
| Proving | Groth16 in a dedicated browser worker | SnarkJS on the local host |
| Verification | SnarkJS with the payment verification key | SnarkJS and Solidity on Anvil |
| State | Tab session, checked for expiry after 30 minutes of inactivity | SQLite and restored Anvil state |
| Reports | Session receipts only | Local contract receipts |

The browser demo has no shared authority. Visitors control their own fictional issuers, state and registry. Session receipts are educational and can be reset. No production transactions, real financial data or external reports are supported.

## Public build

On Windows x64 with Node 24 and the repository dependencies installed, run the following from the root.

```powershell
npm.cmd ci
npm.cmd ci --prefix apps/web
npm.cmd run setup
npm.cmd run build:public
npm.cmd run test:public
Get-Content build/public-path.txt
```

Publish only the directory printed by the last command. Its static HTML, CSS, client scripts and public proof artifacts include the payment WASM, public proving parameters and verifier key. The server routes, local simulation data and development setup files stay outside the export. Do not publish the root directory, the complete build directory or a local database. The automated browser test checks transfer refusal, settlement, signature, proof generation and verification, session recovery and isolation.

## Phase III · Cryptographic Kinetics

The visual layer uses Canvas, CSS and SVG. The procedural field sits behind the original optical stream. The payment route and proof diagram consume operation events. Receipts and bank secrets stay outside the drawing functions. See [architecture](ARCHITECTURE.md), [privacy boundaries](PRIVACY.md) and [threat model](THREAT_MODEL.md).

## Phase II · payment sandbox

Open [Payment Sandbox](http://localhost:3001/sandbox) on the running local site. Choose an institution and create a fictional account with ₹1,000.00 in test funds. Select a different bank's recipient, enter an amount, then choose Transfer funds. The explorer shows the debit, credit and receipt. Choose Verify & view credential to validate the issuer signature and download JSON. Select a settled payment and open it in the [Proof Lab](http://localhost:3001/#lab). Generate payment proof runs the new circuit. Inspect the five public signals and choose Submit report to relay the proof. The [registry](http://localhost:3001/#dashboard) retains the receipt. Selection and proof generation alone never submit. The Phase I demo remains a separate control.

The default database uses seed 42. Run `npm.cmd run seed -- 73` from the root to initialize a separate dataset. Set `$env:KAVACH_SEED='73'` in PowerShell before starting the web server to use that dataset. Repeating the seed command preserves existing activity. Use a new seed for a fresh dataset. No live payment network is connected.

See ARCHITECTURE.md, PROTOCOL.md, PRIVACY.md, THREAT_MODEL.md, IMPLEMENTATION_LOG.md, BENCHMARKS.md and ROADMAP.md for scope, evidence and limitations.

## Phase I · separate proof lab

Phase 1 is a local research prototype for transaction-backed allegations. A successful report proves possession of a credential signed by the configured synthetic bank. Fraud, payment settlement and ownership of an account remain unproven.

## Run on Windows x64

Use PowerShell from this directory. The tested environment uses Node 24.19.0 and npm 11.17.0. No global blockchain tools, wallet, credentials, Docker or WSL are needed.

```powershell
npm.cmd ci
npm.cmd run all
```

On the prepared workstation, run `npm.cmd run demo` to reuse the built artifacts. A fresh source archive needs both commands above. Allow several minutes for setup. The first contract build downloads the pinned Windows Solidity 0.8.28 binary and checks SHA-256. Everything else after package installation runs locally.

| Command | Purpose |
| --- | --- |
| npm run setup | Compile Circom 2.2.3 with O2, create a local power-13 ceremony, contribute to both phases, check the zkey and export matching verifier files |
| npm run check | Type-check the SDK, demo and tests |
| npm test | Run Vitest against the actual witness generator and Groth16 prover |
| npm run contracts | Build the registry with Foundry 1.7.1 and run Solidity tests |
| npm run demo | Start loopback Anvil, deploy locally, issue a synthetic credential, prove, verify and submit, check five rejections and stop Anvil |

Each setup creates a fresh key pair and staged artifacts under `build/setup-*`. Keep the wasm, zkey, verification key and compiled contract together. After setup, rebuild contracts before running either workflow. A fresh payment setup produces a different verifier. Use a fresh KAVACH_SEED with regenerated artifacts. An old registry snapshot retains its original verifier. Avoid concurrent setup and proving. Keys and binaries are excluded from the source distribution.

## Run the local website

After the root setup above, install the independent web lockfile and build from the web directory.

```powershell
Set-Location apps/web
npm.cmd ci
node node_modules/next/dist/bin/next build --webpack
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3001
```

Open http://localhost:3001. Keep the server on loopback. Open Sandbox opens the payment sandbox. In Proof Lab, Run Phase I Demo starts the existing synthetic demo with machine-readable progress. The server generates the synthetic credential in memory. The browser receives public proof data and timings. Never enter real transaction information.

The separate Phase I demo panel starts with three recorded runs in apps/web/app/samples.json. Additional successful runs stay in browser memory until reload. Each uses a different local chain and key. The benchmark control selects the latest N samples, with one transaction each. Proof size counts UTF-8 JSON bytes excluding public signals. The hero shows recorded execution stages when a payment is selected. The demo illustration and plates are educational. Issuer membership is enforced for sandbox reports only.

## How a report works

1. The issuer in `packages/sdk/index.ts` creates an ephemeral Baby Jubjub key and assigns a random 248-bit reference per synthetic transaction. Supply the same opaque subject token to group reports about one synthetic recipient. Never derive tokens directly from phone numbers, payment addresses or other guessable identifiers.
2. The bank signs Poseidon(101, reference, amount, subject) with EdDSA-Poseidon. The SDK accepts positive integer amounts in minor units. The circuit enforces an unsigned 64-bit amount. No reporter identity or UPI identifier enters the statement.
3. The holder reads contextFor(submitter) from Reports. It binds the proof to the chain ID, registry and submitting address. The submitter can be a relayer. The demo uses local Anvil accounts.
4. The circuit in `circuits/transaction.circom` verifies the signature with circomlib and generates a BN254 Groth16 proof via SnarkJS. Private inputs are the reference, amount and signature components. Public signals are ordered as follows.

| Index | Value |
| --- | --- |
| 0 | Nullifier = Poseidon(102, issuer X, issuer Y, reference) |
| 1 | Binding = Poseidon(103, reference, context) |
| 2–3 | Issuer public key X and Y |
| 4 | Signed subject token |
| 5 | Context |

5. The registry checks its immutable trusted issuer and sender context, rejects used nullifiers, invokes the generated pairing verifier and records the nullifier. The Allegation event contains only subject and nullifier. Calling verifyProof alone skips registry policy. Off-chain verification alone cannot establish freshness.

## Trust and privacy boundaries

- Synthetic inputs only. The bank must use a valid key and preserve one random reference per transaction across reissues. Duplicate prevention covers one issuer key and registry. A fresh reference or registry creates a separate reporting scope.
- Credentials are transferable bearer secrets. A holder can share them. Protect private inputs locally and never log witnesses. The issuer knows the reference and can correlate its own reports. Repeated subject tokens, nullifiers, transaction senders, network metadata and timing can reveal links. This prototype provides witness privacy without network anonymity.
- The random single-machine setup is for testing only. A verified zkey checks consistency. It cannot establish independent participation or secret destruction. No independent security audit, revocation, production bank integration or real financial data is included.
- The Phase I demo measures a single proof and transaction. Results vary with hardware and calldata. Private queries, interbank sharing, sharding and benchmark suites are outside Phase 1.

## Licensing and references

Original repository code is MIT licensed. Generated SnarkJS verifier code carries its own GPL-3.0 notice. Dependencies retain their respective licenses. See the [SnarkJS workflow](https://github.com/iden3/snarkjs) and [circomlib signature circuit](https://github.com/iden3/circomlib/blob/master/circuits/eddsaposeidon.circom).
Keep the same proving artifacts for an existing registry. After generating new keys and rebuilding the contracts, choose a fresh KAVACH_SEED for a new database and registry.
## Local scam check

Start Unsloth Studio with unsloth/gemma-4-E2B-it-GGUF loaded. Set UNSLOTH_API_KEY in the server process environment only. From apps/web run npm run dev -- --hostname 127.0.0.1 --port 3012 and open http://127.0.0.1:3012/sandbox/#advice. From the repository root run node scripts/bench-advice.mjs with the same environment to measure synthetic cases.

The browser matches six internal research guides by keyword. Only their IDs reach the local route. It retrieves the corresponding guidance and asks Gemma to select one ID. The UI pins critical guides first. Model failures and missing credentials leave the rules available. No chat history, ledger, proof or report is sent. The [public checker](https://kavach-zk.vercel.app/sandbox/#advice) runs only browser rules. The [Qwen training experiment](research/) is separate. Use only synthetic messages. Keyword hits can miss paraphrases and flag warnings or negations. The benchmark is a smoke test, not a fraud detection accuracy estimate.
