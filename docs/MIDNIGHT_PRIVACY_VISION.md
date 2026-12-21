# Midnight Privacy Vision for Parcum

Parks are public places. Presence in them should not become a permanent movement dossier. Midnight lets Parcum prove useful facts — “this explorer is inside Zilker,” “this guest holds a valid invite,” “this host earned Verified Host” — without publishing the underlying trail, social graph, or full history.

## What ships now

- Compact contracts with `ledger`, `circuit`, `witness`, and explicit `disclose()`
- Wallet-free device identity created automatically with Web Crypto, plus optional Passkey backup
- Local ZK proofs for park presence, private admission, and badge disclosure
- DUST sponsorship so users pay nothing and never hold NIGHT or DUST
- A plain-English Privacy Shield, with an optional proof inspector for curious users

External wallets such as Lace, 1AM Wallet, or MetaMask are intentionally absent from the everyday UI. They remain a Phase 2 power-user export path, not an onboarding requirement.

## Invisible blockchain

The park-goer sees: Privacy Shield is active, the visit is protected, and the check-in is free. Under the hood:

1. The phone keeps GPS, invite secrets, and history.
2. The phone proves the Compact circuit.
3. The phone binds a finalized transaction.
4. Parcum’s relayer sponsors the DUST fee.
5. Only the disclosed park fact or badge leaves the device.

## Post-launch possibilities

### Shielded tips and tickets
Park musicians and instructors can receive Midnight shielded payments. A listener tips a busker without exposing a payment graph. A workshop ticket is a private coin redeemed at the pavilion gate.

### Privacy-preserving park analytics
Cities need attendance for grants. Parks can publish aggregate presence counts from visit stamps and epoch counters. Funders see “1,240 verified visits this month” without a map of who walked where.

### ZK-verified instructor credentials
A yoga teacher proves a credential commitment (city permit, first-aid, studio affiliation) without posting license scans. Activity cards show a verified host mark.

### Commit-reveal ARPG quests
Treasure hunts commit a quest root on-chain. Explorers prove they reached a grove without revealing the full route. Rewards unlock after reveal, keeping the hunt fair and the path private.

### Private local stewardship
Neighborhood park councils can vote with shielded ballots. Eligibility is a residency or volunteer credential; the tally is public, the voter is not.

### Phase 2 wallet export
Power users may later export or link an external Midnight wallet such as 1AM Wallet. That path stays optional and out of the default park-goer flow.

## Design principles

1. Default to private witnesses.
2. Disclose only the park fact or badge the product needs.
3. Keep sponsorship invisible: the user authorizes, Parcum pays the fee.
4. Never treat a witness as trusted until the circuit asserts it.
5. Never ask a park-goer to install a wallet to walk a park.
