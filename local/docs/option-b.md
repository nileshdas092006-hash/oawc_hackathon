# Array security scope and future research

## What runs where

| Workflow | Calendar computation | Readiness and publication |
|---|---|---|
| [Public Render demonstration](https://array-room-nd7f2.onrender.com/) | Browser EMP with calendar proofs and Lattigo | Browser readiness check, separate date and release votes |
| Local `npm.cmd run demo:stage55:mascot` | MP-SPDZ MASCOT with a player per enrolled desk, calendar proofs and browser Lattigo | Same readiness check and human gates on the local sites |
| [Compatibility lab](../work/quorum-lab/INTEGRATION.md) | Generated synthetic cases for component testing | No publication |

The public website does not run MP-SPDZ. The Docker backend is restricted to loopback and one active computation. The local organizer and the Disclosure, Bank A, Fund C, Bank B and Fund D desks use separate HTTPS origins. All containers share the laptop's Docker administrator. These are simulated organizations. Use fictional data only.

## Run the desk integration

Start Docker Desktop with Linux containers. From this prepared Windows checkout, run `npm.cmd run demo:stage55:mascot`. It uses the image pinned in [live-image.json](../private/live-image.json), the built Go WASM and proof artifacts, the existing credential environment, Git OpenSSL and Chrome. The launcher pins the local server's temporary certificate for isolated Chrome processes. It does not install a root certificate. For a separately managed local browser use `npm.cmd run stage55:mascot` with trusted local TLS. The existing browser-only commands remain available.

Choose a case and 3–5 desks. Create invitations and leave all windows open. Match the codes, confirm the roster and sign the rules. Confirm key contributions, edit each calendar privately, then consent on every desk. Review and vote on the proposed date. Run checks and review the exact advisory before a separate publication vote. View the local published result. Close the organizer to finish. If a player fails, restart with a fresh room and approvals. There is no automatic switch to another backend.

## What is protected

1. The room code binds the enrolled desk identities and ephemeral player keys. The local host provisions players over an internal Docker network using individual TLS certificates. Containers run with read-only roots, temporary data, no host volume mounts, dropped capabilities and resource limits.
2. The [browser worker](../stage55/party.js) verifies every Groth16 calendar proof and enforces the existing comparison budget. Each desk sends a signed fixed-size encrypted input to its own [player](../stage55/mascot/player.cjs). The browser sends calendar bits and a blind, not the free-text policy, private cutoff or notes. The generic relay sees metadata and sealed bytes. The trusted host controls the application and player setup.
3. Each player independently checks the peer proofs. [MASCOT](../stage55/mascot/calendar.mpc) checks matching session and roster commitments and each secret calendar's Poseidon opening. It withholds results for narrow overlaps of one to four days for any pair or the full group. This adds a full-group check even for three desks. The output is a hold, no match or the earliest eligible day. The result is authenticated and encrypted back to each desk. Aggregate outcomes may still reveal information.
4. The desks agree on the result before their existing [Lattigo](../stage55/fhe/main.go) N-of-N confirmation. A veto blocks progression. The patch checks still use browser MPC. Approvals, embargo checks and signed publication remain separate. A missing participant can prevent completion.

## Limitations and stretch goals

| Current limit | Future research and acceptance condition |
|---|---|
| No distributed key-generation ZKP for Lattigo | Prove correct public-key and relinearization contributions from the same committed secrets, parameters and required noise. Each peer must reject an invalid contribution before aggregation. |
| No individual Lattigo decryption-share ZKP | Verify each key-switch contribution against the approved ciphertext, participant, key commitment and session before combining. Retain noise protections. A signature authenticates the sender and does not prove the computation. |
| No hardware-backed organizational identity or attested isolation | Evaluate TPM-backed credentials and verified, fresh SEV-SNP or TDX attestations. Bind approval keys to independently controlled player environments. No hardware is required for this exercise. |
| Shared host and demo credential issuer | Use independent organizational custody, trusted enrollment and revocation, mutually authenticated player endpoints and separate administrative domains before real data. Keep witnesses off a central server. |

The [MP-SPDZ security model](https://mp-spdz.readthedocs.io/en/latest/readme.html) applies to its own computation. Neither that model nor passing browser tests establishes full malicious-party security across the application. The calendar proof does not certify honest organizational reporting or the separate BFV operation. Do not claim complete collusion resistance. The [Interfold profile](https://docs.theinterfold.com/learn/cryptography) examined in this project uses a different committee and proof system.

## Evidence

Run `node --test stage55/protocol.test.js stage55/mascot/client.test.mjs` and `npm.cmd run test:stage55:mascot`. The latter uses actual Chrome processes, a local HTTPS server and temporary Docker players. Intentional malformed publication requests produce 403/404 responses. The retry test injects one failed bulletin write. No test publishes to Render.
