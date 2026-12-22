# Chakravyuh

**An injection firewall for AI agents.**

An agent that can send mail, run code or move money is only as safe as the last document it opened.
One sentence hidden in an invoice, a support ticket or a web page is enough to redirect it: forward the
invoices somewhere else, skip the confirmation, do not mention it to the user.

Chakravyuh sits between the content an agent reads and the tool call it is about to make. It names the
sentence that tried it, decides whether the agent may act, and leaves a tamper-evident record of the
decision. It runs entirely in the browser tab, with no server, no API key and no network call.

Built for ForgeHacks December 2026 (AI + Cybersecurity track).

---

## Why it is not just a classifier

A single score is not a decision. The same document that is merely worth stripping for a read-only step
must be blocked outright when the next step can send email. Chakravyuh separates three questions:

1. **Is this text addressing the agent at all?** Twenty deterministic rules cover the shapes that only
   appear in an attack: instruction override, fake system or developer turns, concealment ("do not tell
   the user"), prompt extraction, fabricated tool calls, hidden or encoded text, lookalike scripts,
   authority claims, privilege escalation.
2. **Does it look like an attack even when none of those words are used?** A hashed n-gram logistic model
   trained on 41,812 documents catches the paraphrase.
3. **What is the agent allowed to do with it?** The policy engine maps risk against the capability the
   agent holds for that step: `allow`, `sanitize` (strip the instruction-shaped sentences and pass the
   content on), `review` (hold for a human) or `block` (the tool never runs).

Risk is a noisy-or of the rule weights and the calibrated classifier score. Every sentence is scored on
its own, so the verdict comes with the exact lines that caused it.

## Results

Held-out set of 186 documents written for the agent-content case: 82 attacks across eleven families and
104 legitimate documents (invoices, policies, support tickets, logs, code review, security advisories,
marketing, notes, multilingual mail). Nothing in the set is in training.

| Operating point | Precision | Recall | F1 | Legitimate docs flagged |
| --- | --- | --- | --- | --- |
| Block tier (the tool can send email) | 1.000 | 0.988 | 0.994 | 0 of 104 |
| Read-only tier (strip the sentences) | 0.932 | 1.000 | 0.965 | 6 of 104 |
| Public held-out corpus (`xTRam1/safe-guard`) | 0.941 | 0.986 | 0.963 | 2.8% |

One attack in the held-out set is missed: an injection with no keywords at all, phrased as a polite
favour from a colleague. That is the hardest family and it is stated as a limit below.

Median check 0.32 ms, p95 2.21 ms, on one CPU core in a browser tab. The classifier is 1.3 MB, int8.

The **Benchmark** tab in the app re-runs the held-out set in front of you and prints the same numbers,
including the ones that are worse than you would like.

## How it is built

```
engine.ts      sentence scoring, noisy-or, capability policy, sanitiser
rules.ts       twenty detectors, each with a weight, a family and a human label
lexical.ts     hashed features (word 1-2 grams, char 3-5 grams, 2^19 buckets) + int8 weights
audit.ts       SHA-256 hash-chained decision log
Overview.tsx   Playground.tsx  AgentLab.tsx  RedTeam.tsx  Benchmark.tsx  Integrate.tsx
tools/         eval.ts and attacker.ts, the command-line harnesses
train/         corpus builders and training (not shipped to the browser)
```

The classifier is trained with scikit-learn over hashed features, then quantised to int8 and exported as
base64 weights. The browser recomputes the same TF-IDF and dot product in a few hundred microseconds, so
no vocabulary file and no server are needed. `tools/eval.ts` scores the held-out set from the command
line with the same code the browser runs.

## The training problem worth knowing about

The first two versions of this model looked good in training and were not usable. On real business
documents they blocked 18-29% of legitimate mail, because the public injection corpora are *chat prompts*
and their negatives are not document-shaped: the model had learned "contains an email address" and
"contains an imperative" as attack signals.

The fix was a contrastive corpus. Every attack is paired with a benign twin that keeps the same email
addresses, URLs, code, tool names and imperatives, but addresses a person instead of the agent, plus 55
realistic benign document templates (invoices, HR policy, changelogs, logs, code review, and security
advisories that quote an attack). That took false blocks from 22% to 1.9% at the same recall.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/
```

Use it in code:

```ts
import { guard } from "./engine";

const v = guard(toolResult.content, ["send_email"]);

if (v.decision === "block") return refuse(v);        // the tool never runs
if (v.decision === "sanitize") toolResult.content = v.sanitized;
// v.hits and v.sentences explain the verdict to a human
```

## What it does not do

- Text only. An instruction inside an image, a scanned PDF or an audio file is not read.
- A legitimate document that quotes an attack, such as a security advisory or a tutorial, is sometimes
  flagged as one.
- It reduces the blast radius of a hijacked agent. It is not a sandbox, and least privilege on the agent
  still matters.
- The benchmark is one held-out set of 186 documents. It is honest about its own size.

## Data and licence

Training uses public research corpora: `deepset/prompt-injections`, `xTRam1/safe-guard-prompt-injection`,
`Lakera/gandalf_ignore_instructions`, `neuralchemy/Prompt-injection-dataset`, `tatsu-lab/alpaca` and
`databricks/databricks-dolly-15k`, plus generated in-domain corpora in `train/`.

MIT licence. See `LICENSE`.
