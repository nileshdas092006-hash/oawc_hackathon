<div align="center">

# Array · Open Agentic Disclosure

**Privacy-preserving multi-party CVE embargo coordination on the Open Agentic Web — publicly interoperable on Layer 1, cryptographically isolated on Layer 2.**

**Open Agentic Web:** [MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · **Stage 1 Conformance:** `100% PASS (Real Model P2)` · **Browser Guard:** [`oawc-browser-guard` v1.1.0 (`0` deps)](./packages/oawc-browser-guard) · **Layer 2:** `Groth16 ZK | Lattigo FHE | Z3 | AnonCreds` · **License:** [MIT](./packages/oawc-browser-guard/LICENSE)

[Try in 60s (No API Key)](#3-try-it-in-60-seconds) · [Architecture](#4-architecture-overview) · [Conformance](#5-open-agentic-web-mvp-profile-03-conformance) · [`oawc-browser-guard`](./packages/oawc-browser-guard) · [Research & Evidence](#8-anti-weaponization-and-game-theoretic-foundations) · [Verify Locally](#10-local-setup-and-reproducible-verification)

</div>

> **Built for the [Cognizant Open Agentic Web Challenge (OAWC)](https://cognizant-agenticweb.devpost.com/).** Array enables a Maintainer, Bank A, and Fund C to coordinate sensitive vulnerability disclosure dates (e.g., fictional Log4Shell exercise `DD-001`, inspired by [Apache Log4j security advisories](https://logging.apache.org/log4j/2.x/security.html), and `DD-002`) without exposing private internal patch schedules—combining an OAWC-conformant browser agent network, runtime WebCrypto ES256 peer verification, an open-source anti-misuse browser guard library, and live multi-party cryptography.

## 1. Judge Quick-Access

| Resource | Live URL / Repository Path | What to Verify |
| :--- | :--- | :--- |
| **Live Guide Site (Layer 1)** | [array-guide-nd7f2-63l7.onrender.com](https://array-guide-nd7f2-63l7.onrender.com/) | Hero 60s Sandbox (zero API key), CRUSE boundary cards, Guided Demo, auto-provider BYOK chat, optional on-device [Chrome Prompt API (Gemini Nano)](https://developer.chrome.com/docs/ai/prompt-api) |
| **Org Policy Peer Site** | [array-policy-nd7f2-63l7.onrender.com](https://array-policy-nd7f2-63l7.onrender.com/) | Independent cross-origin peer consulted with explicit visitor consent (`/bank.network.json`) |
| **Interactive Guard Playground** | `/playground.html` on the [Live Guide Site](https://array-guide-nd7f2-63l7.onrender.com/) ([source](./public-agent/playground.html)) | Live 3-module security workbench: secret firewall, hallucination/citation verifier presets, & live WebCrypto ES256 passport check |
| **OAWC Manifest & Network** | `/agent-manifest.json` & `/disclosure.network.json` on the [Live Guide Site](https://array-guide-nd7f2-63l7.onrender.com/) | CORS-enabled [MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) manifest & resolved Neuro SAN network JSON |
| **Signed Agent Passports** | `/.well-known/agent-passport.json` on [Guide](https://array-guide-nd7f2-63l7.onrender.com/) & [Peer](https://array-policy-nd7f2-63l7.onrender.com/) | ECDSA P-256 (ES256) signed manifest digests verified in-browser via WebCrypto ([`public-agent/passport.mjs`](./public-agent/passport.mjs)) |
| **Reusable Security Package** | [`packages/oawc-browser-guard/`](./packages/oawc-browser-guard) | Zero-dependency MIT ESM toolkit (`8/8` tests passing, `0.0018–0.0402 ms` avg latency) |
| **2-Minute Video Demo** | [Watch on YouTube (1:56)](https://youtu.be/uvqlO248jck) | Live browser walkthrough of Layer 1, Playground, and Layer 2 cryptographic desks |

![Array Live Guide & 60s Sandbox](./docs/hero-screenshot.png)

## 2. The Problem & Why Two Layers

- **Who it is for:** Security maintainers, enterprise vulnerability coordinators, and downstream institutional responders (banks, funds, infrastructure operators) negotiating coordinated CVE embargo dates.
- **What breaks today:** Coordinated Vulnerability Disclosure (CVD) requires multiple organizations to check whether their private patch-readiness windows overlap without revealing exact internal deadlines prematurely. Standard [Open Agentic Web (MVP Profile 0.3)](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) manifests and prompts are **public by design**—ideal for transparent discovery and public policy checks, but unsafe for confidential negotiation.
- **What Array built:** A clean **two-layer separation of trust**:
  - **Layer 1 (Public OAWC Interoperability):** Runs entirely in the visitor's browser on [Render Static Sites](https://render.com/docs/static-sites), handling public case Q&A (`DD-001`, `DD-002`, custom cases), cross-origin peer consultation with consent, runtime WebCrypto ES256 passport verification, and anti-misuse gating via `oawc-browser-guard`.
  - **Layer 2 (Cryptographic Privacy Desks):** Escalates confidential multi-party date negotiation into isolated browser origins backed by live **Groth16 Zero-Knowledge Proofs**, **Lattigo Threshold FHE WASM**, **Z3 WASM policy solving**, **AnonCreds role admission**, strict `COOP`/`COEP`/`CORP`/`CSP` sandboxing, and `e.isTrusted` human-gesture gates.

## 3. Try It in 60 Seconds

### Path A — Zero API Key (Instant Judge Evaluation)
1. Open the **[Live Guide Site](https://array-guide-nd7f2-63l7.onrender.com/)** and launch the **60-Second Interactive Sandbox** directly from the hero section.
2. Click the **Overlap** and **Conflict** presets to inspect how Array computes the 15-day disclosure delta and CRUSE trust boundaries without leaking private inputs, then export a verifiable `.json` receipt (or run the scripted **Guided Demo**).
3. Open **`/playground.html`** on the [Live Guide Site](https://array-guide-nd7f2-63l7.onrender.com/) to test all three live `oawc-browser-guard` modules:
   - **Module 1 (Secret Firewall):** Redacts or blocks sensitive tokens/PII before any browser `fetch()` leaves the page.
   - **Module 2 (Evidence Verifier):** Click the presets (*Hallucinated day 99*, *Clean verified reply*, *Multiple unverified days*) to watch deterministic citation checking flag fabricated numbers with live latency timestamps.
   - **Module 3 (ES256 Agent Passport):** Click **Verify live passports** to fetch and cryptographically verify the Guide and Org Policy peer manifests in-browser via WebCrypto.

### Path B — Live LLM Chat (Visitor BYOK or On-Device)
- Paste an API key from **[OpenRouter](https://openrouter.ai/docs/quickstart)**, **[Mozilla Otari](https://otari.ai/)** (US or EU gateway), Anthropic, OpenAI, Groq, or Gemini—Array auto-detects the provider from the key prefix (`sk-or-`, `otk_v1_eu_`, `otk_`, `sk-ant-`, `sk-proj-`, `gsk_`, `AIza`), or uses the optional on-device **[Chrome Prompt API (Gemini Nano)](https://developer.chrome.com/docs/ai/prompt-api)** when available.
- Keys stay strictly in the visitor's browser, are never embedded in public artifacts, and are never forwarded to peer sites.

## 4. Architecture Overview

```mermaid
flowchart LR
  User["Visitor Browser"] -->|Zero-Key Sandbox / BYOK| Guide["Layer 1: Guide Origin<br/>agent-manifest.json + disclosure.network.json"]
  Guide -->|oawc-browser-guard<br/>Pre-flight Firewall & Evidence Gate| Router["Visitor LLM Router<br/>(OpenRouter / Otari / On-Device)"]
  Guide -->|Explicit Consent +<br/>WebCrypto ES256 Passport Check| Peer["Layer 1: Org Policy Peer<br/>bank.network.json + agent-passport.json"]
  Guide -.->|Escalate Private Negotiation| Desks["Layer 2: 5 Isolated Desk Origins<br/>COOP / COEP / CORP + Strict CSP + e.isTrusted"]
  Desks -->|Groth16 ZK + Lattigo FHE + Z3 WASM| Relay["WebSocket Relay & AnonCreds Issuer<br/>server.mjs + issuer.mjs + private/anon.py"]
```

- **Public vs. Private Boundary:** Public case facts, manifests, and peer links live on Layer 1 (`public-agent/`). Confidential patch windows never enter an LLM prompt or Layer 1 manifest; they stay inside Layer 2 isolated origins (`site/`, `assets/`, `web/`, `server.mjs`, `render.yaml`).
- **Cryptographic Peer Trust:** Before trusting a peer's manifest or network definition, the Guide verifies its `/.well-known/agent-passport.json` ECDSA P-256 signature and SHA-256 digest in WebCrypto ([`public-agent/passport.mjs`](./public-agent/passport.mjs)).
- **Human-Presence & Origin Isolation:** Every Layer 2 desk runs on its own Render origin with `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy`, and strict `CSP`, while [`organizer.js`](./organizer.js) and [`web/ui.js`](./web/ui.js) reject synthetic non-human clicks (`!e.isTrusted`).

## 5. Open Agentic Web (MVP Profile 0.3) Conformance

Array is built directly on the official **[Cognizant Agentic Web](https://github.com/cognizant-ai-labs/agentic-web)** runtime and **[MVP Profile 0.3 Specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)**.

| Artifact | Published Path / Repo File | Purpose |
| :--- | :--- | :--- |
| **Agent Manifest** | `/agent-manifest.json` ([built output](./public-agent/out/guide/agent-manifest.json)) | Declares network entry point (`coordinator`), CORS-readable metadata, CRUSE cards, peer allowlist, and registered `website_*` actions |
| **Resolved Network** | `/disclosure.network.json` ([built output](./public-agent/out/guide/disclosure.network.json)) | Data-only multi-agent Neuro SAN network JSON (Coordinator, Maintainer, and peer-linked Org Policy) |
| **Peer Link Map** | `/links.json` ([built output](./public-agent/out/guide/links.json)) | Maps named peer references (`bank`) to the live cross-origin Org Policy site |
| **Signed Passport** | `/.well-known/agent-passport.json` ([built output](./public-agent/out/guide/.well-known/agent-passport.json)) | ES256-signed manifest & network SHA-256 digests for runtime tamper detection |
| **Site Actions** | [`public-agent/site-actions.js`](./public-agent/site-actions.js) | Exposes typed read-only site tools (`website_get_array_guide`, `website_get_public_case`, `website_get_runtime_facts`, `website_compare_schedule`) |
| **Guard Playground** | `/playground.html` ([source](./public-agent/playground.html)) | CSP-compliant interactive verification suite for all `oawc-browser-guard` modules |

**Official Stage-1 Conformance Result (`check_site.mjs`):**
- **Status:** **100% PASS** across all published-file checks (`S1`–`R1`) and browser page checks (`P1`–`P6`), including **real-model `P2 page.model PASS`** on Try 1 via OpenRouter (HTTP 200) with explicit permission-card enforcement on cross-origin peer calls.

## 6. Reusable Community Building Block: `oawc-browser-guard` (MIT)

To directly support the broader Open Agentic Web ecosystem, Array extracts its browser-side security layer into a standalone, zero-dependency MIT package at [`packages/oawc-browser-guard/`](./packages/oawc-browser-guard) (v1.1.0), testable live at `/playground.html` on the [Live Guide Site](https://array-guide-nd7f2-63l7.onrender.com/).

- **3-Tier Pre-Flight Secret Firewall & Guarded Fetch (`guard.mjs`):** Wraps `fetch()` via `createGuardedFetch` to block or redact credentials, API keys, and private context before any request reaches an LLM router or peer origin.
- **Client-Side Citation & Hallucination Verifier (`evidence.mjs`):** Checks numeric and date claims in model responses against structured tool evidence, flagging ungrounded claims (e.g., fabricated approval days) deterministically in the browser.
- **WebCrypto ES256 Agent Passport Verifier (`passport.mjs`):** Verifies `/.well-known/agent-passport.json` ECDSA P-256 signatures and SHA-256 manifest digests using native browser WebCrypto with zero external crypto packages.

```js
import { createGuardedFetch, verifyReplyEvidence, verifyAgentPassport } from './packages/oawc-browser-guard/index.mjs';

const safeFetch = createGuardedFetch(fetch, { mode: 'block' });
const audit = verifyReplyEvidence('Bank A approved day 99.', citations); // -> { verified: false, warnings: [...] }
const trust = await verifyAgentPassport('https://array-guide-nd7f2-63l7.onrender.com'); // -> WebCrypto ES256 check
```

| Metric | Verified Result | Source |
| :--- | :--- | :--- |
| **Runtime Dependencies** | `0` (pure ESM + native WebCrypto) | [`packages/oawc-browser-guard/package.json`](./packages/oawc-browser-guard/package.json) |
| **Unit Test Suite** | `8 / 8` PASS | [`packages/oawc-browser-guard/test.mjs`](./packages/oawc-browser-guard/test.mjs) |
| **Measured Avg Latency** | `0.0018 – 0.0402 ms` per check | [`packages/oawc-browser-guard/bench.mjs`](./packages/oawc-browser-guard/bench.mjs) |

## 7. Cryptographic & Privacy-Sandboxing Controls (Live vs. Local-Only)

Every security claim in this repository is explicitly separated between **what runs live on Render today** and **what is bundled under `local/` for local reproducibility**:

| Capability | Primary Source / Standard | Exact Files in This Repo | Deployment Scope |
| :--- | :--- | :--- | :--- |
| **Groth16 Zero-Knowledge Proofs** | [Greco verifiable FHE/ZK paper](https://eprint.iacr.org/2024/594.pdf) | `assets/` & `site/` (`dual-calendar.wasm`/`.zkey`, `release-calendar.wasm`/`.zkey`, `snark.js`) | **Live on Render** |
| **Threshold FHE (Lattigo WASM)** | [Tune Insight Lattigo](https://github.com/tuneinsight/lattigo) | `assets/` & `site/` (`threshold.wasm`, `wasm_exec.js`) | **Live on Render** |
| **Formal Policy Solver (Z3 WASM)** | [Z3 Theorem Prover](https://github.com/Z3Prover/z3) | `assets/` & `site/` (`z3-built.wasm`, `z3-built.js`) | **Live on Render** |
| **AnonCreds Role Admission** | [AnonCreds](https://github.com/anoncreds/anoncreds-rs) · [W3C VC 2.0](https://www.w3.org/TR/vc-data-model-2.0/) | [`private/anon.py`](./private/anon.py), spawned by [`issuer.mjs`](./issuer.mjs) | **Live on Render** |
| **ECDSA P-256 / ES256 Signing** | Native WebCrypto API | [`verification.mjs`](./verification.mjs) (Layer 2) + [`public-agent/passport.mjs`](./public-agent/passport.mjs) (Layer 1) | **Live on Render** |
| **Multi-Origin Privacy Sandboxing** | `COOP` / `COEP` / `CORP` + strict `CSP` | [`server.mjs`](./server.mjs) + all 5 isolated desk origins in [`render.yaml`](./render.yaml) | **Live on Render** |
| **Trusted Human Gesture Gates** | DOM `Event.isTrusted` | [`organizer.js`](./organizer.js), [`web/ui.js`](./web/ui.js) (`joinDesk`, `cancelDesk`, `leave`, action dispatch) | **Live on Render** |
| **WebSocket Relay & Asset Pinning** | 10 MB payload cap, no deflate, SHA-256 pins | [`server.mjs`](./server.mjs), [`pins.json`](./pins.json), [`check.mjs`](./check.mjs) | **Live on Render** |
| **MP-SPDZ MASCOT & OpenFHE Lab** | [MP-SPDZ](https://github.com/data61/MP-SPDZ) · [OpenFHE](https://github.com/openfheorg/openfhe-development) | [`private/mascot/holder.py`](./private/mascot/holder.py), [`local/benchmarks/`](./local/benchmarks) | **Local-only harness** |
| **Tor Onion Lab & Stage 5.5 Suite** | Local 9-relay Tor test network & 3–5 party room | [`local/tests/`](./local/tests), [`local/stage55/`](./local/stage55), [`local/TESTING.md`](./local/TESTING.md) | **Local-only harness** |

## 8. Anti-Weaponization & Game-Theoretic Foundations

Array addresses two structural challenges in open agentic cybersecurity: **preventing dual-use agent misuse** and **solving strategic defection in multi-party vulnerability disclosure**.

### A. Anti-Offensive Weaponization (Dual-Use Defense Model)
Aligned with the **[OWASP Top 10 for Agentic Applications (2026)](https://genai.owasp.org/top-10-for-agentic-applications-2026/)** (Least-Agency & Confused-Deputy mitigations) and **[CISA's Agentic AI Security Guidance](https://labs.cloudsecurityalliance.org/research/csa-research-note-cisa-agentic-ai-guide-enterprise-implement/)** (Privilege, Structural, and Accountability risks):
- **Closed-by-default egress & tool boundaries:** `oawc-browser-guard` (`guard.mjs`) and manifest `allowed_peers` prevent an agent from pivoting to arbitrary origins or exfiltrating visitor secrets.
- **Deterministic hallucination & prompt-injection catch:** `evidence.mjs` blocks fabricated approval dates or ungrounded numeric claims before they influence human or agent decisions.
- **Cryptographic provenance & human-only triggers:** Live ES256 passports (`passport.mjs`), pinned WASM/JS assets (`pins.json`), and `e.isTrusted` gesture enforcement stop spoofed peers and headless automation scripts from abusing disclosure workflows.

### B. Modern Game Theory in Multi-Party CVE Disclosure
- **Why game theory matters here:** Classic vulnerability-disclosure economics models embargo timing as a strategic game where releasing too early creates a *Disclosure Paradox* (exposing unpatched defenders to N-day reverse engineering), while recent AI-era research (**[Landolt et al., 2026, arXiv 2607.05442](https://arxiv.org/html/2607.05442v1)**) demonstrates that frontier AI collapses attacker search costs—making disciplined, verifiable embargo coordination critical for defender welfare.
- **Array as a Cryptographic Mechanism-Design Mediator:** Building on **[Naor's *Cryptography and Mechanism Design*](http://www.tark.org/proceedings/tark_jul8_01/p163-naor.pdf)** and **[Commit-and-Run *Mechanism Design Without Disclosure* (arXiv 2302.05590v3, 2026)](https://arxiv.org/html/2302.05590v3)**, Array replaces a trusted human mediator with cryptographic primitives already live in this repo:
  - **Commit-then-Prove (`dual-calendar` / `release-calendar` Groth16 ZK):** Eliminates first-mover information asymmetry—no party reveals its raw patch date just to test overlap.
  - **Mediator-Free Joint Evaluation (`threshold.wasm` Lattigo FHE):** Computes overlap and voting over encrypted inputs so no single coordinator can inspect a peer's readiness and strategically hold out or leak early.
  - **Zero-Ambiguity Rule Verification (`z3-built.wasm` Z3):** Deterministically validates policy constraints before agreement, closing loopholes that invite strategic gaming.
  - **Sybil-Resistant Entry & Binding Commitment (`private/anon.py` AnonCreds + ECDSA P-256 + `e.isTrusted`):** Ensures only verified roles participate and every release commitment is human-initiated and non-repudiable.

### C. Engineering Trade-Offs
- **Vanilla ESM over heavy frontend frameworks:** Chosen for zero-build auditability, strict CSP compatibility, and instant browser verification; trade-off is manual DOM state management, accepted to keep the trust boundary minimal and inspectable.
- **Live Render vs. Local-Only heavy harnesses:** Groth16 ZK, Lattigo FHE, Z3, AnonCreds, and 5-origin isolation run live on Render, while Docker MP-SPDZ MASCOT and the 9-relay Tor onion test network stay under `local/` so the live public deployment remains reproducible on free-tier hosting.

## 9. Repository Structure

```text
.
├── public-agent/                 # Layer 1 OAWC Guide & Org Policy sites + build/tests
│   ├── app.js, index.html        # Hero 60s sandbox, CRUSE cards, auto-provider BYOK UI
│   ├── playground.html, .js      # Live 3-module interactive oawc-browser-guard workbench
│   ├── passport.mjs, guard.mjs   # Runtime WebCrypto ES256 verifier & browser guard hooks
│   ├── evidence.mjs, site-actions.js
│   ├── build.mjs, render.yaml    # Builds public-agent/out/{guide,policy} + signed passports
│   └── public.test.mjs, guided.test.mjs, qa.test.mjs
├── packages/oawc-browser-guard/  # Standalone MIT zero-dep ESM security library (v1.1.0)
│   ├── index.mjs, guard.mjs, evidence.mjs, passport.mjs
│   └── test.mjs, bench.mjs, README.md, LICENSE
├── assets/ & site/               # Compiled Layer 2 WASM/ZK/FHE/Z3 engines & static desk builds
│   └── dual-calendar.*, release-calendar.*, threshold.wasm, z3-built.wasm, snark.js, party.js
├── web/                          # Layer 2 desk UI, schema, flow, and e.isTrusted gates
├── private/                      # AnonCreds issuer (anon.py) & local MASCOT holder (mascot/holder.py)
├── server.mjs, issuer.mjs        # WebSocket relay (10 MB cap) & AnonCreds issuer process
├── organizer.js, verification.mjs# Desk coordination & ECDSA P-256 verification
├── render.yaml, Dockerfile       # Multi-origin Render blueprint (COOP/COEP/CORP + strict CSP)
├── pins.json, check.mjs          # Asset integrity pinning & verification script
└── local/                        # Bundled R&D harnesses: benchmarks/, docs/, stage55/, tests/, TESTING.md
```

## 10. Local Setup & Reproducible Verification

Requires **Node.js 22+** (and [Playwright](https://playwright.dev/docs/intro) for end-to-end browser tests). All commands run from the repository root:

```bash
# 1. Verify pinned cryptographic & runtime asset integrity
node check.mjs

# 2. Run oawc-browser-guard unit tests (8/8 PASS) and latency benchmark
npm --prefix packages/oawc-browser-guard test
npm --prefix packages/oawc-browser-guard run bench

# 3. Run Layer 1 public-agent & Guided Demo test suites
node --test public-agent/public.test.mjs public-agent/guided.test.mjs

# 4. Run the official Cognizant Stage-1 Conformance Checker against the live site
# (from a sibling checkout of https://github.com/cognizant-ai-labs/agentic-web)
node ../agentic-web/conformance/check_site.mjs https://array-guide-nd7f2-63l7.onrender.com/
```

For full local Layer 2, Stage 5.5, and benchmark instructions, see [`local/TESTING.md`](./local/TESTING.md).

## 11. Future Scope, Attribution & License

### Evidence-Backed Future Roadmap
- **Publish `oawc-browser-guard` to npm & register Array in the OAWC Directory:** Open a PR to [`cognizant-ai-labs/agentic-web`](https://github.com/cognizant-ai-labs/agentic-web) (`docs/agentic_websites.md`) and publish `oawc-browser-guard` so any OAWC site can install it with one command.
- **Anti-Weaponization v2 (Capability Tokens & Offensive-Intent Filtering):** Add short-lived, per-action capability tokens and an adversarial prompt-injection/exploit-synthesis pre-flight filter inside `oawc-browser-guard`, verified against [OWASP Agentic (`ASI01`–`ASI10`)](https://genai.owasp.org/top-10-for-agentic-applications-2026/) red-team fixtures.
- **Game-Theoretic Mechanism v2 (Rational-Adversary & Stackelberg Embargoes):** Extend the current privacy-preserving mediator with signed breach-accountability stakes (incentive-compatible Nash enforcement against early-leak defection) and adaptive Stackelberg embargo-window calculation ($W$ parameterized by fleet patch rate $\rho$ and AI exploitation gap $\Delta\kappa$ per [Landolt et al., 2026](https://arxiv.org/html/2607.05442v1)), benchmarked under [`local/benchmarks/`](./local/benchmarks).
- **Cross-Domain Reusability:** Reuse the same Layer 1 (OAWC + ES256 + `oawc-browser-guard`) + Layer 2 (ZK/FHE/Z3/AnonCreds) blueprint for confidential M&A due diligence, supply-chain compliance audits, and multi-hospital clinical-trial cohort matching.

### Attribution & License
- **Visual Identity:** Background observatory photography courtesy of the [European Southern Observatory (ESO) — ALMA original photograph](https://www.eso.org/public/images/potw1150a/).
- **Upstream & Ecosystem Credits:** Built with the [Cognizant Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) runtime, [OpenRouter](https://openrouter.ai/docs/quickstart), [Mozilla Otari](https://otari.ai/), [Lattigo](https://github.com/tuneinsight/lattigo), [Z3](https://github.com/Z3Prover/z3), [AnonCreds](https://github.com/anoncreds/anoncreds-rs), [MP-SPDZ](https://github.com/data61/MP-SPDZ), and [OpenFHE](https://github.com/openfheorg/openfhe-development). Source repository: [oawc_hackathon](https://github.com/nileshdas092006-hash/oawc_hackathon) (including public Q&A improvements in [commit `99c9d78`](https://github.com/nileshdas092006-hash/oawc_hackathon/commit/99c9d78)).
- **License:** [`packages/oawc-browser-guard/`](./packages/oawc-browser-guard/LICENSE) is released under the **MIT License**. Upstream Agentic Web runtime components remain under [`LICENSE-agentic-web`](./LICENSE-agentic-web).
