# Protocol

Phase I verifies a signed Poseidon digest, issuer key, sender context and deterministic nullifier. Its six public signals and demo procedure are documented in README.md. A verified credential establishes issuance only. The local single-contributor proving setup is unsuitable for production.

## Milestone 1 · signed receipt

Only the sender institution signs a settled payment. Each bank gets a different 32-byte random private key. Each synthetic account has a random 31-byte holder secret. For P = circomlib Poseidon, encode text as an unsigned big-endian UTF-8 integer. Parse the 128-bit suffix of TX- as hexadecimal. Timestamps are Unix milliseconds. Status 1 means settled.

    senderCommitment = P(201, encode(sender))
    recipientCommitment = P(201, encode(recipient))
    holderBinding = P(202, holderSecret)
    ref = P(203, 2, encode(issuer), txNumber, senderCommitment, timestamp, 1, holderBinding)
    digest = P(101, ref, amountMinor, recipientCommitment)

EdDSA-Poseidon signs digest. The signature object contains the seven Phase I fields plus subject (recipient commitment). Verification recomputes metadata from the stored payment and holder record, selects the registered sender key, then verifies the signature. The download contains signed metadata and signature fields, with no private signing key or holder secret. Phase I can prove the outer signature but treats ref as opaque. It does not prove the inner structure, holder knowledge or authorized issuer membership. These are M2 requirements. Selection persists one local reference and does not submit anything.

## Payment proof

The second circuit checks the version 2 receipt described above. The private issuer leaf is P(204, issuer, ax, ay). The three ordered bank leaves LUM, ORB, FER and a zero padding leaf form a depth-two Poseidon tree. The circuit constrains direction bits, issuer membership, the EdDSA signature, commitments, holder opening, settled flag and version. Widths are 184 bits for account encodings, 248 for the holder, 128 for the transaction ID, 48 for time and 64 for positive amounts.

The five public signals are P(205, issuer, txNumber), recipient commitment, P(206, ref, context), issuer root and context. The contract fixes the root and binds context to chain, registry, relay and root. An accepted report remains an allegation awaiting human review. Local setup material is development-only.
