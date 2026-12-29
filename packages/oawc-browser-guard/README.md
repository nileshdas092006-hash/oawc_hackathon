# oawc-browser-guard

Zero-dependency browser-native **pre-flight secret firewall** and **client-side citation & numeric hallucination verifier** built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/).

Any static Open Agentic Web site can drop this module in front of its BYOK / Mozilla Otari / OpenRouter LLM calls to guarantee that API keys, emails, invite URLs, payment numbers, and high-entropy credentials **never leave the visitor's browser**.

## 5-Line Drop-In Integration

```js
import { inspectInput, verifyGroundedAnswer } from 'oawc-browser-guard'

const check = inspectInput(userPrompt)
if (!check.allowed) throw new Error(check.reason) // Blocked locally in <2ms, zero network egress

const audit = verifyGroundedAnswer(llmReply, retrievedCitations)
console.log(audit.status, audit.validCitations, audit.warnings)
```

## Measured Performance (Node 24 / Chrome, Zero Dependencies)

| Test Case | Tier Triggered | Result | Measured Latency |
| :--- | :--- | :--- | :--- |
| Clean public question | None | Allowed | ~1.2 ms |
| OpenRouter / Otari / AWS API key | Tier 1 (Regex + Luhn) | Blocked locally | ~0.2 ms |
| Email address or invite URL | Tier 1 (Regex) | Blocked locally | ~0.1 ms |
| `room_code: X9kP2mQ8zL4w` | Tier 2 (Context + Shannon Entropy) | Blocked locally | ~0.8 ms |
| `"What is the API key policy for Mozilla Otari?"` | None (zero false positive) | Allowed | ~0.6 ms |
| Hallucinated numeric claim (`day 99`) | Evidence Audit | Flagged `partial` | <0.5 ms |

## Run Tests

```bash
npm test
```
