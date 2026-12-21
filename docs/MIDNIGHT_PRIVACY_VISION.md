# Midnight Privacy Vision for Parcum

Parks are public places. Presence in them should not become a permanent movement dossier. Midnight lets Parcum prove useful facts — “this explorer is inside Zilker,” “this guest holds a valid invite,” “this host earned Verified Host” — without publishing the underlying trail, social graph, or full history.

## What ships now

- Compact contracts with `ledger`, `circuit`, `witness`, and explicit `disclose()`
- Lace detection and connection when the wallet is installed
- A local ZK proof simulator so anyone can inspect Private Witness vs Public Disclosed Ledger State
- Stealth / ZK presence toggle and selective badge disclosure into chat

## Post-launch possibilities

### Shielded tips and tickets
Park musicians and instructors can receive Midnight shielded payments. A listener tips a busker without exposing a wallet graph. A workshop ticket is a private coin redeemed at the pavilion gate.

### Privacy-preserving park analytics
Cities need attendance for grants. Parks can publish aggregate presence counts from nullifiers and epoch counters. Funders see “1,240 verified visits this month” without a map of who walked where.

### ZK-verified instructor credentials
A yoga teacher proves a credential commitment (city permit, first-aid, studio affiliation) without posting license scans. Activity cards show a verified host mark.

### Commit-reveal ARPG quests
Treasure hunts commit a quest root on-chain. Explorers prove they reached a grove without revealing the full route. Rewards unlock after reveal, keeping the hunt fair and the path private.

### Private local stewardship
Neighborhood park councils can vote with shielded ballots. Eligibility is a residency or volunteer credential; the tally is public, the voter is not.

## Design principles

1. Default to private witnesses.
2. Disclose only the park id, nullifier, badge, or admission fact the product needs.
3. Keep a transparent simulator so privacy UX is inspectable before mainnet deployment.
4. Never treat a witness as trusted until the circuit asserts it.
