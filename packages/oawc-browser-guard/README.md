# oawc-browser-guard

Zero-dependency, browser-native **security & trust toolkit** built for the Open Agentic Web Challenge and released under the **MIT License** for any Open Agentic Web (OAWC) site to reuse.

Any static OAWC website using BYOK (Mozilla Otari US/EU, OpenRouter, OpenAI, Anthropic, Gemini, Groq) or Neuro SAN can drop this pure-ESM package in front of its agent runtime to get:

1. **3-Tier Pre-Flight Secret Firewall (`inspectInput`, `createGuardedFetch`)** — blocks API keys, JWTs, PEM blocks, emails, invite URLs, Luhn payment cards, and labeled high-entropy tokens locally in **<1 ms** with **zero network egress**.
2. **Client-Side Evidence & Hallucination Verifier (`verifyGroundedAnswer`)** — cross-checks LLM replies and numeric claims against retrieved public tool citations.
3. **WebCrypto ECDSA P-256 Agent Passport Verifier (`verifyAgentPassport`, `detectProviderFromKey`)** — cryptographically verifies a peer site's `.well-known/agent-passport.json` (ES256 signature + SHA-256 digest of `agent-manifest.json` and `*.network.json`) without brittle byte-pinning.

## 5-Line Drop-In Integration

```js
import { inspectInput, createGuardedFetch, verifyGroundedAnswer, verifyAgentPassport } from 'oawc-browser-guard'

const check = inspectInput(userPrompt)
if (!check.allowed) throw new Error(check.reason) // Blocked locally in <1ms, zero network egress

window.fetch = createGuardedFetch({ apiKey: visitorByokKey }) // Blocks secret leaks in any POST body

const passportCheck = await verifyAgentPassport(peerPassportJson, peerManifestJson, peerNetworkJson)
const audit = verifyGroundedAnswer(llmReply, retrievedCitations)
```

## Run Tests & Benchmarks

```bash
npm test   # Runs all 8 test suites (firewall, guarded fetch, evidence audit, ES256 passport)
npm run bench  # Runs 1,000-iteration latency benchmark
```

## Live Interactive Playground

Try all three modules live in the browser (zero install) via `/playground.html` on the deployed Array Guide site.

## License

MIT — free to copy, vendor, or extend in any Open Agentic Web site.
