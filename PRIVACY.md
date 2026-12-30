# Privacy

The research operator controls the local environment. Phase I keeps witness fields out of public signals but issuers know their own transactions. Sender metadata, timing and reused subject tokens can link events. No anonymity against a relayer, local operator or network observer is promised. Never upload credentials or use real information.

## Milestone 1

The SQLite sandbox is a trusted, single-operator simulation. Any user of this local UI can operate every fictional account, inspect both sides and download credentials. The operator can correlate the payment, draft and credential. Public identifiers have a sim:// prefix and contain no UPI addresses. Sender and recipient digests are deterministic and linkable by anyone with the synthetic account list. Holder openings and bank keys stay on the server. Browser state is in memory except for deliberate file downloads. No analytics or witness logging is implemented. Keep the data folder and downloaded JSON local.

## Merged flow

The switch can recompute the nullifier and correlate every submission. It holds the synthetic holder secret and performs proving on behalf of the user. The contract sees public signals, timing and the simulated relay. It does not receive the sender, transaction reference, amount, signature, path or holder secret. Recipient commitments remain linkable. No client-only custody or operator anonymity is claimed.

## Hosted research demo

The browser session contains simulated bank secrets and test payments in sessionStorage. Normal browsing requests static assets. The demo does not upload ledger records or witnesses. The host may observe IP addresses and asset requests. A duplicated tab may inherit an initial copy of session state. A new independent session generates new keys. Inactive state is discarded on the next operation after the 30-minute timeout. Reset session clears the current tab. Never use real financial data or reuse these keys.
