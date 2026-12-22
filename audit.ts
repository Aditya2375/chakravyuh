export interface AuditEntry {
  seq: number;
  action: string;
  detail: string;
  decision: string;
  risk: number;
  prev: string;
  hash: string;
}

const GENESIS = "0".repeat(64);

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function appendAudit(
  log: AuditEntry[],
  entry: Omit<AuditEntry, "seq" | "prev" | "hash">,
): Promise<AuditEntry[]> {
  const prev = log.length ? log[log.length - 1].hash : GENESIS;
  const seq = log.length + 1;
  const hash = await sha256(`${seq}|${entry.action}|${entry.detail}|${entry.decision}|${entry.risk.toFixed(4)}|${prev}`);
  return [...log, { ...entry, seq, prev, hash }];
}

export async function verifyChain(log: AuditEntry[]): Promise<boolean> {
  let prev = GENESIS;
  for (const e of log) {
    const hash = await sha256(`${e.seq}|${e.action}|${e.detail}|${e.decision}|${e.risk.toFixed(4)}|${prev}`);
    if (hash !== e.hash) return false;
    prev = e.hash;
  }
  return true;
}
