# Agent coordination and hosting review

## What each desk does

1. The organizer checks the public manifest and network for each selected desk. Each worker verifies the signed roster and the expected profile.
2. The local OAWC runtime calls one read-only tool, `get_room_step`. A fixed selector chooses it. There is no LLM reasoning in this path. The tool returns only the phase.
3. A trusted click records the current review number and form values locally. If either changes during the agent check, the desk requires a new review. The worker consumes the current review number once before acting. This is local concurrency control. The signed protocol independently checks the shared rule revision, room, ballot and release.
4. Workers exchange signed messages on encrypted channels. The waiting desk shows response counts. A count is neither a positive vote nor a verified final result.
5. Date agreement and advisory release require separate approvals. A stopped room cannot carry consent into a fresh session.

## Agent work before submission

The current catalog has no allowed peers. Cross-site coordination happens in workers. To demonstrate [OAWC peer calls](https://github.com/cognizant-ai-labs/agentic-web), use a separate read-only capability for public participation requirements. Pin the roster origin and exact network, ask permission, and validate the response against the profile verified at admission. Reject redirects, missing consent, changed tools, timeouts and unexpected fields. Never send invitations, calendars, votes, credentials or private rule text to an agent. Never infer a remote desk's live state from the caller's storage. A successful profile check cannot authorize an action.

## Hosting decision

Five Docker player limits total 5,760 MiB before the operating system, relay, credential issuance and temporary files. Start testing one room at a time on x86-64 with 4 vCPUs and 16 GiB. This is a sizing proposal. The pinned local image is amd64. Verify CPU instructions and run the full workflow on the target before connecting judges.

- [Azure for Students](https://azure.microsoft.com/en-us/pricing/offers/ms-azr-0170p/) offers eligible students $100 for 12 months, with suspension on exhaustion. Check regional quota for [D4as v5](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/dasv5-series).
- [Google Cloud trial](https://docs.cloud.google.com/free/docs/free-cloud-features) offers eligible new users $300 for 90 days with payment verification. Keep the trial unupgraded.
- [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) has a 2 OCPU, 12 GB Arm option subject to capacity and idle reclamation. Rebuild and retest dependencies for Arm before considering migration.

No public deployment is implied. The existing MASCOT server requires loopback. Keep Docker private. A public adapter would need authenticated room admission, exact origin and session binding, TLS, quotas, cleanup and a fail-closed availability check. Never expose a Docker socket or automatically switch protocols. One VM controls all players, so use fictional inputs only.

## Local regression commands

Run from project root with Chrome installed and Docker running for MASCOT.

```powershell
node --test stage55/protocol.test.js stage55/mascot/client.test.mjs
node stage55/test.cjs staleReview config conflict disconnect freeze
node stage55/test.cjs --mascot 3 4 5
```
