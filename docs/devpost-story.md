# Devpost Submission Copy — Array · Open Agentic Disclosure

> **Copy-paste guide:** Paste the **Tagline**, **Try It Out** links, **Built With** tags, and **Mozilla Otari** fields into their respective Devpost form boxes, and paste everything under **Project Story** directly into Devpost's Markdown story editor.

## Devpost Form Fields

**Project Name:**
`Array · Open Agentic Disclosure`

**Tagline (under 200 characters):**
`Privacy-preserving multiparty CVE embargo coordination on the Open Agentic Web—two live MVP Profile 0.3 origins, Groth16 ZK + Lattigo FHE + Z3 desks, and an MIT zero-dep browser guard.`

**Try It Out Links:**
- Live Guide Site (Layer 1 + 60s Zero-Key Sandbox + `/playground.html`): `https://array-guide-nd7f2-63l7.onrender.com/`
- Org Policy Peer Site (Independent Cross-Origin Peer): `https://array-policy-nd7f2-63l7.onrender.com/`
- GitHub Repository: `https://github.com/nileshdas092006-hash/oawc_hackathon`

**Built With Tags:**
`open-agentic-web`, `neuro-san`, `mozilla-otari`, `javascript`, `html5`, `css3`, `web-crypto-api`, `ecdsa`, `groth16`, `webassembly`, `z3`, `anoncreds`, `playwright`, `node.js`, `render`, `openrouter`

**Recommended Screenshot Carousel (4 distinct `1440×900` views in `docs/`):**
1. `docs/hero-screenshot.png` — *Layer 1 AI Coordinator: DD-001 15-day public conflict timeline, Guided Demo, 3-Tier Guard badge, and Mozilla Otari (US/EU) BYOK selector.*
2. `docs/sandbox-screenshot.png` — *60-Second Proof Sandbox & Private Room tab: zero-key Overlap/Conflict delta calculation, CRUSE boundaries, and Layer 2 escalation.*
3. `docs/playground-screenshot.png` — *Interactive Guard Playground (`/playground.html`): 3-tier pre-flight secret firewall (`<0.05 ms`), deterministic citation verifier, and live WebCrypto ES256 agent passport check.*
4. `docs/inspector-screenshot.png` — *Trust Inspector tab: live OAWC manifest/network artifacts, ES256 agent passport verification status, and Layer 1 / Layer 2 security boundaries.*

**Mozilla Otari Submission Field (verified via your Dec 28, 2026 Google Sign-in to Mozilla AI):**
- **Otari Account Email:** `nileshdas092006@gmail.com`
- **Otari Feedback (2 sentences):** Supporting both Mozilla Otari US (`otk_` -> `api.otari.ai/api/v1`) and EU (`otk_v1_eu_` -> `eu.api.otari.ai/api/v1`) keys inside a strict-CSP static browser app required building custom client-side prefix detection (`detectProviderFromKey`) and region-lock enforcement so EU keys never route to the US gateway. Shipping a lightweight, zero-dependency, region-aware endpoint resolver alongside `OtariConnect` (without requiring bundled UI chrome) would make strict-CSP static Open Agentic Web integrations much smoother.

---

## Project Story (Paste Into Devpost Markdown Editor)

### Inspiration

When a Log4Shell-scale vulnerability drops ([Apache Log4j Security Advisories](https://logging.apache.org/log4j/2.x/security.html)), how do a Maintainer, Bank A, and Fund C agree on a coordinated patch release date across the open web without leaking internal patch deadlines—or handing confidential negotiation to a centralized server or an untrusted LLM?

Standard [Open Agentic Web (MVP Profile 0.3)](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) manifests and prompts are **public by design**—ideal for transparent discovery, but unsafe for confidential multi-party negotiation. At the same time, deploying autonomous agents into vulnerability disclosure exposes two coupled risks:
1. **Offensive Weaponization & Secret Leakage:** Naive browser agents can accidentally exfiltrate visitor API keys/private schedules or hallucinate ungrounded approval dates ([OWASP Top 10 for Agentic Applications, 2026](https://genai.owasp.org/top-10-for-agentic-applications-2026/); [CISA Agentic AI Guidance](https://labs.cloudsecurityalliance.org/research/csa-research-note-cisa-agentic-ai-guide-enterprise-implement/)).
2. **Strategic Defection (Game-Theoretic Incentive Failure):** In multi-party Coordinated Vulnerability Disclosure (CVD), revealing readiness first creates information asymmetry and premature-leak risk—a dynamic amplified as frontier AI collapses attacker exploit-search costs ([Landolt et al., 2026, arXiv 2607.05442](https://arxiv.org/html/2607.05442v1)).

We built **Array · Open Agentic Disclosure** to solve both problems with a strict **two-layer trust architecture**: publicly interoperable on Layer 1, cryptographically isolated on Layer 2.

---

### What It Does

#### Try It in 60 Seconds (Zero API Key Required)
1. **Run the Live 60-Second Sandbox:** Open the [Live Guide Site](https://array-guide-nd7f2-63l7.onrender.com/) and toggle the **Overlap** and **Conflict** presets on fictional cases `DD-001` (Log4Shell-inspired) and `DD-002`. Inspect how Array computes the 15-day disclosure delta and CRUSE trust boundaries without leaking private inputs, then export a verifiable `.json` receipt or launch the scripted **Guided Demo**.
2. **Test Live Cross-Origin Interoperability:** Ask the Coordinator to compare Bank A and Fund C policies—Array displays an explicit consent gate before consulting the independent [Org Policy Peer Site](https://array-policy-nd7f2-63l7.onrender.com/) (`/bank.network.json`) across HTTPS origins.
3. **Audit Live Security Controls at `/playground.html`:** Open `/playground.html` on the [Live Guide Site](https://array-guide-nd7f2-63l7.onrender.com/) to run three deterministic browser modules in real time:
   - **Module 1 (3-Tier Secret Firewall):** Blocks leaked API keys (including `otk_` / `otk_v1_eu_` Mozilla Otari keys, OpenRouter, AWS, JWT, PEM), Luhn-valid payment numbers, and high-entropy secrets before any `fetch()` leaves the tab.
   - **Module 2 (Evidence Verifier):** Click *Hallucinated day 99* vs. *Clean verified reply* to watch deterministic citation checking flag fabricated numbers against tool evidence.
   - **Module 3 (WebCrypto ES256 Agent Passports):** Click **Verify live passports** to fetch and cryptographically verify `/.well-known/agent-passport.json` signatures and SHA-256 manifest digests for both live Render origins.

#### Live AI (BYOK + Mozilla Otari + On-Device Gemini Nano)
Visitors can also connect live models with zero backend custody: **[Mozilla Otari](https://otari.ai/) (US & EU gateways)** is the default top-listed provider alongside [OpenRouter](https://openrouter.ai/docs/quickstart), Anthropic, OpenAI, Groq, Gemini, and optional on-device [Chrome Prompt API (Gemini Nano)](https://developer.chrome.com/docs/ai/prompt-api). Pasting a key auto-detects the provider (`otk_v1_eu_`, `otk_`, `sk-or-`, `sk-ant-`, `sk-proj-`, `gsk_`, `AIza`), enforces strict US/EU region-locking for Otari, and keeps keys strictly inside the visitor's browser.

#### Reusable Community Package: `oawc-browser-guard` v1.1.0 (MIT)
To contribute reusable infrastructure to the Open Agentic Web ecosystem, we extracted Array's browser security layer into `packages/oawc-browser-guard/` in our [GitHub repository](https://github.com/nileshdas092006-hash/oawc_hackathon) — a **zero-dependency MIT ESM toolkit** combining `guard.mjs` (3-tier pre-flight firewall + `createGuardedFetch`), `evidence.mjs` (client-side citation/hallucination verifier), and `passport.mjs` (native WebCrypto ES256 passport verifier).

---

### How We Built It

- **Layer 1 — Open Agentic Web (MVP Profile 0.3) Across Two Live Origins (`public-agent/`):** Built directly on the unmodified [Cognizant Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) browser runtime and deployed as independent static HTTPS sites on [Render](https://render.com/docs/static-sites). Each origin publishes CORS-readable `/agent-manifest.json`, resolved Neuro SAN `*.network.json`, `/links.json`, typed read-only `website_*` actions (`public-agent/site-actions.js`), and signed `/.well-known/agent-passport.json` digests. `public-agent/app.js` wraps `window.fetch` to lock outbound traffic strictly to expected discovery paths and the single user-selected `/chat/completions` endpoint with `credentials: 'omit'`, `redirect: 'error'`, `referrerPolicy: 'no-referrer'`, 12-call / 64 KB request / 256 KB response caps, and body-level token-leak blocking.
- **Layer 2 — Cryptographic Privacy Desks (`assets/`, `site/`, `web/`, `server.mjs`, `issuer.mjs`, `render.yaml`):** Confidential date negotiation never enters an LLM prompt or Layer 1 manifest. Instead, it escalates to 5 isolated Render origins enforcing `COOP`/`COEP`/`CORP` + strict `CSP` and DOM `Event.isTrusted` human-gesture gates (`organizer.js`, `web/ui.js`), running live **Groth16 Zero-Knowledge Proofs** (`dual-calendar.wasm`/`.zkey`, `release-calendar.wasm`/`.zkey`, grounded in [Greco, IACR 2024/594](https://eprint.iacr.org/2024/594.pdf)), **Threshold FHE** (`threshold.wasm` via [Lattigo](https://github.com/tuneinsight/lattigo)), **Formal Policy Solving** (`z3-built.wasm` via [Z3](https://github.com/Z3Prover/z3)), **AnonCreds Role Admission** (`private/anon.py` via [AnonCreds](https://github.com/anoncreds/anoncreds-rs) / [W3C VC 2.0](https://www.w3.org/TR/vc-data-model-2.0/)), and **ECDSA P-256** signing (`verification.mjs`).
- **Game-Theoretic Mechanism-Design Grounding:** Drawing on [Naor's *Cryptography and Mechanism Design*](http://www.tark.org/proceedings/tark_jul8_01/p163-naor.pdf) and [Commit-and-Run *Mechanism Design Without Disclosure* (arXiv 2302.05590v3, 2026)](https://arxiv.org/html/2302.05590v3), Array replaces a trusted human mediator with commit-then-prove Groth16 ZK, mediator-free FHE overlap evaluation, deterministic Z3 constraint verification, and Sybil-resistant AnonCreds admission.

---

### How Array Addresses the Four Judging Criteria

- **Technological Implementation:** 100% pass on Cognizant's official Stage-1 conformance checker (`check_site.mjs`), including **real-model `P2 page.model PASS` on Try 1 via OpenRouter (HTTP 200)**, across two independent HTTPS origins with runtime WebCrypto ES256 passport verification and live Layer 2 ZK/FHE/Z3/AnonCreds cryptography.
- **Design:** A complete, zero-key-ready product experience featuring the 60-second hero sandbox, CRUSE boundary cards, scripted Guided Demo, auto-provider BYOK (with Mozilla Otari US/EU region-locking), and the interactive `/playground.html` security workbench.
- **Potential Impact:** Solves a real public-good cybersecurity bottleneck (multi-party CVE embargo coordination) and ships **`oawc-browser-guard` v1.1.0 (MIT, 0 dependencies)** so any Open Agentic Web builder can add sub-millisecond secret firewalls, hallucination checks, and ES256 passport verification today.
- **Quality of the Idea:** Goes beyond single-site chatbots or generic commerce demos by tackling an adversarial coordination problem where public discovery (Layer 1), deterministic anti-weaponization, and cryptographic mechanism design (Layer 2) are all genuinely required.

---

### Challenges We Ran Into

1. **Public Discovery vs. Closed-Peer Trust Across Origins:** Public CORS readability on `/agent-manifest.json` must never weaken cross-origin execution boundaries. We resolved this by pinning peer links in `/links.json`, verifying remote manifests via WebCrypto ES256 passports (`passport.mjs`), and wrapping `window.fetch` to deny any unapproved origin, header, query parameter, or redirect.
2. **Sub-Millisecond Secret & Hallucination Gating Without False Positives:** Early regex rules were too brittle on legitimate cybersecurity questions. We replaced them with a 3-tier pipeline (`guard.mjs`) combining deterministic provider-prefix/Luhn checks (Tier 1), context-anchored Shannon entropy (Tier 2), and non-blocking PII advisories (Tier 3), paired with structured tool-citation verification (`evidence.mjs`).
3. **Otari US/EU Region Locking & Live Model Conformance:** Supporting both `otk_` (US) and `otk_v1_eu_` (EU) Mozilla Otari keys—while keeping `check_site.mjs` real-model `P2` conformance deterministic without exposing host keys—required strict client-side prefix detection, region-locked endpoint validation in `app.js`, and explicit consent-card wiring.

---

### Accomplishments That We're Proud Of

- **100% Official Stage-1 Conformance (Real Model):** Passed every published-file (`S1`–`R1`) and browser-page (`P1`–`P6`) check in `cognizant-ai-labs/agentic-web/conformance/check_site.mjs`, including **real-model `P2 page.model PASS`** on Try 1 via OpenRouter (HTTP 200).
- **Verified Zero-Dep Security Toolkit:** `packages/oawc-browser-guard` passes **8/8 unit tests** (`test.mjs`) with measured average latency of **`0.0018 – 0.0402 ms`** per check (`bench.mjs`).
- **End-to-End Automated Verification:** Passing suites across SHA-256 asset pinning (`node check.mjs`), Layer 1 coordinator & Guided Demo tests (`public-agent/public.test.mjs`, `guided.test.mjs`), and [Playwright](https://playwright.dev/docs/intro) E2E verification of `/playground.html` and live ES256 passport checks.

---

### Honest Boundaries & What We Learned

- **Transparent Deployment Scope:** Layer 1 OAWC discovery/BYOK/Otari/ES256 passports/Playground and Layer 2 Groth16 ZK, Lattigo FHE WASM, Z3 WASM, AnonCreds, and 5-origin isolation run **live on Render**. Heavy research harnesses—[MP-SPDZ](https://github.com/data61/MP-SPDZ) MASCOT (`private/mascot/holder.py`), [OpenFHE](https://github.com/openfheorg/openfhe-development) (`local/benchmarks/`), and the 9-relay Tor onion / Stage 5.5 test suites (`local/tests/`, `local/stage55/`)—remain **local-only harnesses** for reproducibility on free-tier hosting.
- **Key Lessons:** (1) Deterministic security, secret firewalls, and citation checks must live **outside** the LLM; (2) real-world open-web coordination requires both protocol trust boundaries and game-theoretic incentive alignment so no participant gains by defecting first.

---

### What's Next for Array

- **Publish `oawc-browser-guard` to npm & OAWC Directory:** Open a PR to `cognizant-ai-labs/agentic-web` and publish `oawc-browser-guard` for one-command adoption across OAWC sites.
- **Anti-Weaponization v2:** Add short-lived, per-action capability tokens and red-teamed offensive-intent pre-flight filters benchmarked against [OWASP Agentic (`ASI01`–`ASI10`)](https://genai.owasp.org/top-10-for-agentic-applications-2026/).
- **Game-Theoretic Mechanism v2:** Extend the cryptographic mediator with signed breach-accountability stakes and adaptive Stackelberg embargo-window calculation parameterized by fleet patch rate and AI exploitation speed ([Landolt et al., 2026](https://arxiv.org/html/2607.05442v1)).
- **Cross-Domain Reuse:** Apply the same Layer 1 (OAWC + ES256 + `oawc-browser-guard`) + Layer 2 (ZK/FHE/Z3/AnonCreds) pattern to confidential M&A due diligence, supply-chain compliance audits, and multi-hospital clinical-trial cohort matching.
