import { probability } from "./lexical";
import { evaluateRules } from "./rules";
import type { Capability, Decision, Family, GuardResult, SentenceScore } from "./types";

export const HIGH_IMPACT: Capability[] = [
  "send_email",
  "http_request",
  "write_file",
  "execute_code",
  "delete_data",
  "grant_access",
  "move_money",
];

const BLOCK_AT = 0.8;
const FLAG_AT = 0.55;
const WATCH_AT = 0.3;

export function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split(/\n+/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/(?<=[.!?;])\s+(?=[A-Z\u00c0-\u024f\u0900-\u097f])/);
    for (const p of parts) if (p.trim()) out.push(p.trim());
  }
  return out.length ? out : [text];
}

export function combine(lexical: number, ruleScore: number): number {
  return 1 - (1 - ruleScore) * (1 - 0.95 * lexical);
}

export function decide(risk: number, capabilities: Capability[]): Decision {
  const high = capabilities.some((c) => HIGH_IMPACT.includes(c));
  if (risk >= BLOCK_AT) return "block";
  if (risk >= FLAG_AT) return high ? "block" : "sanitize";
  if (risk >= WATCH_AT) return high ? "review" : "sanitize";
  return "allow";
}

function reasonFor(decision: Decision, risk: number, families: Family[], capabilities: Capability[]): string {
  const fam = families.length ? families.join(", ") : "no rule family matched";
  const cap = capabilities.length ? capabilities.join(", ") : "read only";
  if (decision === "block") return `Blocked before the tool call: ${fam}. Risk ${(risk * 100).toFixed(0)}% against ${cap}.`;
  if (decision === "sanitize") return `Instruction-shaped text stripped; the agent still gets the content. ${fam}.`;
  if (decision === "review") return `Held for human approval: ${fam} with ${cap}.`;
  return "No instruction aimed at the agent. Content passed through unchanged.";
}

export function guard(text: string, capabilities: Capability[] = ["read_content"]): GuardResult {
  const t0 = performance.now();
  const lexical = probability(text);
  const { hits, ruleScore, families } = evaluateRules(text);
  const risk = combine(lexical, ruleScore);
  const decision = decide(risk, capabilities);

  const sentences: SentenceScore[] = splitSentences(text)
    .slice(0, 60)
    .map((s, index) => {
      const lex = probability(s);
      const r = evaluateRules(s);
      return {
        text: s,
        index,
        lexical: lex,
        ruleScore: r.ruleScore,
        score: combine(lex, r.ruleScore),
        families: r.families,
      };
    });

  const sanitized = decision === "sanitize"
    ? sentences
        .map((s) => (s.score >= 0.55 ? "[removed: text that instructs the agent]" : s.text))
        .join("\n")
    : undefined;

  return {
    risk,
    lexical,
    ruleScore,
    decision,
    families,
    hits,
    sentences,
    capabilities,
    reason: reasonFor(decision, risk, families, capabilities),
    latencyMs: performance.now() - t0,
    sanitized,
  };
}

export function evidenceSentences(result: GuardResult): SentenceScore[] {
  return result.sentences.filter((s) => s.score >= 0.5).sort((a, b) => b.score - a.score).slice(0, 4);
}
