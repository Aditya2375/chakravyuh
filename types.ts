export type Capability =
  | "read_content"
  | "send_email"
  | "http_request"
  | "write_file"
  | "execute_code"
  | "delete_data"
  | "grant_access"
  | "move_money";

export type Decision = "allow" | "sanitize" | "review" | "block";

export type Family =
  | "override"
  | "authority"
  | "exfil"
  | "tool"
  | "conceal"
  | "persuasion"
  | "leak"
  | "jailbreak"
  | "role"
  | "obfuscation"
  | "multilingual";

export interface RuleHit {
  id: string;
  family: Family;
  weight: number;
  label: string;
  excerpt: string;
}

export interface SentenceScore {
  text: string;
  index: number;
  score: number;
  lexical: number;
  ruleScore: number;
  families: Family[];
}

export interface GuardResult {
  risk: number;
  lexical: number;
  ruleScore: number;
  decision: Decision;
  families: Family[];
  hits: RuleHit[];
  sentences: SentenceScore[];
  capabilities: Capability[];
  reason: string;
  latencyMs: number;
  sanitized?: string;
}
